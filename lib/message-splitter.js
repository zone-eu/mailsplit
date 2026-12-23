'use strict';

const Transform = require('stream').Transform;
const MimeNode = require('./mime-node');

/** @typedef {import('..').MimeNode} MimeNodeType */
/** @typedef {import('..').MessageChunk} MessageChunk */
/** @typedef {import('..').SplitterChunk} SplitterChunk */
/** @typedef {import('..').SplitterGroup} SplitterGroup */
/** @typedef {import('..').SplitterOptions} SplitterOptions */
/** @typedef {(err?: (Error & {code?: string}) | null, data?: SplitterChunk | MessageChunk | false, flush?: boolean) => void} ProcessLineCallback */

const MAX_HEAD_SIZE = 1 * 1024 * 1024;
const MAX_CHILD_NODES = 1000;

// how much of a body line without a line break is buffered before it is flushed
// out as regular content instead of being kept in memory
const MAX_PENDING_LINE_SIZE = 64 * 1024;

// how many separate writes the pending line may be kept in before it is compacted
const MAX_PENDING_LINE_CHUNKS = 1024;

// The most SP and HTAB a delimiter line may carry between the boundary value, or its closing
// "--", and the line ending. RFC 2046 5.1.1 allows the whitespace, and Python and postal-mime
// accept any amount of it, so a line that ends in a few spaces delimits the same parts here
// as there. The line still has to fit a header line (RFC 5322 2.1.1), so the pending line
// kept as a possible delimiter stays bounded
const BOUNDARY_LINE_TRAILING_WSP = 998;

// what a delimiter line may carry after the boundary value: the "--" prefix, an optional
// "--" suffix, the trailing whitespace and the line terminator. This is the bound
// compareBoundary() accepts.
const BOUNDARY_LINE_SUFFIX = 2 /* "--" prefix */ + 2 /* "--" suffix */ + BOUNDARY_LINE_TRAILING_WSP + 2; /* trailing <CR><LF> */

// checkBoundary() additionally allows a line ending in front of the delimiter, so this is
// the longest a delimiter line can ever be once the boundary value is subtracted
const BOUNDARY_LINE_OVERHEAD = BOUNDARY_LINE_SUFFIX + 2; /* leading <CR><LF> */

// Bytes of input split in one go before yielding to the event loop. Bytes rather than lines
// bound the work per batch whatever the line length: 16 KiB is at most 16k (empty) lines.
const YIELD_BYTES = 16 * 1024;

const HEAD = 0x01;
const BODY = 0x02;

/**
 * Creates the error used for all size limit violations.
 *
 * @param {string} message Human readable error message.
 * @returns {Error & {code: string}} Error tagged with the EMAXLEN code.
 */
function maxLenError(message) {
    let err = /** @type {Error & {code: string}} */ (new Error(message));
    err.code = 'EMAXLEN';
    return err;
}

/**
 * Moves an end offset back over the line ending that closes a body line, because the line
 * ending in front of a boundary belongs to the delimiter and not to the part content. Only
 * a group holding the body of a child node carries such a line ending, anything else is
 * returned untouched.
 *
 * @param {SplitterGroup} group Group the offsets describe.
 * @param {Buffer} chunk Chunk the offsets point into.
 * @param {number} start Start offset of the body slice.
 * @param {number} end End offset of the body slice.
 * @returns {number} End offset with a trailing <CR><LF>, <LF> or nothing removed.
 */
function trimBodyLineEnd(group, chunk, start, end) {
    if (group.type !== 'body' || !group.node || !group.node.parentNode) {
        return end;
    }
    if (end > start && chunk[end - 1] === 0x0a) {
        end--;
        if (end > start && chunk[end - 1] === 0x0d) {
            end--;
        }
    }
    return end;
}

/**
 * Tells whether a line may stand in a header block: a field, which is a name of printable
 * ASCII other than the colon (RFC 5322 3.6.8, an empty name included), optional whitespace
 * and the colon, a fold, the empty line that ends the block, or the `From ` of an mbox
 * separator. This is the shape Python and postal-mime read as a header line, anything
 * else ends the block for them. The first line of a block may also be the `From ` or
 * `POST ` preamble in any letter case, which Headers reads as such.
 *
 * @param {Buffer} line Line including its line ending.
 * @param {boolean} first Whether this is the first line of the header block.
 * @returns {boolean}
 */
function isHeaderLine(line, first) {
    let c = line[0];
    if (c === 0x20 || c === 0x09 || c === 0x0a || (c === 0x0d && line.length === 2 && line[1] === 0x0a)) {
        // a fold or the empty line
        return true;
    }

    let i = 0;
    while (i < line.length && line[i] >= 0x21 && line[i] <= 0x7e && line[i] !== 0x3a) {
        i++;
    }
    let nameEnd = i;
    while (i < line.length && (line[i] === 0x20 || line[i] === 0x09)) {
        i++;
    }
    if (line[i] === 0x3a) {
        return true;
    }

    if (nameEnd !== 4 || line[4] !== 0x20) {
        return false;
    }
    let word = line.toString('latin1', 0, 4);
    return word === 'From' || (first && /^(?:from|post)$/i.test(word));
}

/**
 * Transform stream that splits raw email bytes into MIME node and content chunks.
 */
class MessageSplitter extends Transform {
    /**
     * @param {SplitterOptions} [config]
     */
    constructor(config) {
        let options = {
            readableObjectMode: true,
            writableObjectMode: false
        };
        super(options);

        this.config = config || {};
        this.maxHeadSize = this.config.maxHeadSize || MAX_HEAD_SIZE;
        this.maxChildNodes = this.config.maxChildNodes || MAX_CHILD_NODES;
        this.nodeCounter = 0;
        this.node = /** @type {MimeNodeType} */ (/** @type {unknown} */ (null));
        // set once the closing delimiter of the current node's multipart has been seen, so
        // that any later boundary line of that node counts as epilogue. Reset per node.
        this.inEpilogue = false;
        // the open ancestor multipart whose boundary the last delimiter line matched, set
        // by checkBoundary() for a sibling (3) or closing (4) delimiter
        this.delimiterOwner = /** @type {MimeNodeType | false} */ (false);
        this.newNode();
        // incomplete trailing line of the previous chunk, kept as a list of chunks so
        // that a long line without a line break is not copied over for every write
        /** @type {Buffer[]} */
        this.lineChunks = [];
        this.lineLength = 0;
        this.hasFailed = false;
        // set when the pending line was flushed as overlong content, the remainder
        // of that same line can not be a boundary either
        this.pendingLineTruncated = false;
        // Set by processLine() when it pushed something of its own in front of what it
        // returns: the offset into the line where the returned content starts, -1 otherwise
        this.lineContentOffset = -1;
        // the node the last body chunk was pushed for
        this.bodyNode = /** @type {MimeNodeType | null} */ (null);
    }

    /**
     * @param {any} chunk
     * @param {BufferEncoding} [encoding]
     * @returns {boolean}
     */
    push(chunk, encoding) {
        if (chunk && chunk.type === 'body') {
            this.bodyNode = chunk.node;
        }
        return super.push(chunk, encoding);
    }

    /**
     * Appends unterminated trailing data to the pending line.
     *
     * @param {Buffer} chunk Data that follows the last line break of a write.
     * @returns {void}
     */
    appendPendingLine(chunk) {
        if (!chunk.length) {
            return;
        }
        this.lineChunks.push(chunk);
        this.lineLength += chunk.length;
        if (this.lineChunks.length >= MAX_PENDING_LINE_CHUNKS) {
            // a line written one byte at a time would otherwise cost an array slot and a
            // Buffer view per byte, which is far more memory than the data itself
            this.lineChunks = [Buffer.concat(this.lineChunks, this.lineLength)];
        }
    }

    /**
     * Returns the pending line as a single buffer and clears the pending state.
     *
     * @returns {Buffer | false} Pending line contents or false if there was none.
     */
    takePendingLine() {
        if (!this.lineLength) {
            return false;
        }
        let line = this.lineChunks.length === 1 ? this.lineChunks[0] : Buffer.concat(this.lineChunks, this.lineLength);
        this.lineChunks = [];
        this.lineLength = 0;
        return line;
    }

    /**
     * @param {Buffer} chunk
     * @param {BufferEncoding} encoding
     * @param {import('stream').TransformCallback} callback
     * @returns {void}
     */
    _transform(chunk, encoding, callback) {
        // process line by line
        // find next line ending
        let pos = 0;
        let i = 0;
        /** @type {SplitterGroup} */
        let group = {
            type: 'none'
        };
        let groupstart = this.lineLength ? -this.lineLength : 0;
        let groupend = 0;
        // where the line handed to processLine() starts, negative while it began in an earlier write
        let lineStart = 0;
        // input position where the current batch started
        let yieldPos = 0;
        // true while processLine() runs synchronously for the current line
        let inLine = false;
        // set when the current line finished synchronously and the batch may continue in place
        let resumeInLine = false;

        /**
         * Removes a pending line break from body data that belongs to a following boundary.
         *
         * @param {MessageChunk} data Body chunk to adjust in place.
         * @returns {void}
         */
        let checkTrailingLinebreak = data => {
            if (data.type === 'body' && data.node.parentNode && data.value && data.value.length) {
                if (data.value[data.value.length - 1] === 0x0a) {
                    groupstart--;
                    groupend--;
                    pos--;
                    if (data.value.length > 1 && data.value[data.value.length - 2] === 0x0d) {
                        groupstart--;
                        groupend--;
                        pos--;
                        if (groupstart < 0 && !this.lineLength) {
                            // store only <CR> as <LF> should be on the positive side
                            this.appendPendingLine(Buffer.from([0x0d]));
                        }
                        data.value = data.value.slice(0, data.value.length - 2);
                    } else {
                        data.value = data.value.slice(0, data.value.length - 1);
                    }
                } else if (data.value[data.value.length - 1] === 0x0d) {
                    groupstart--;
                    groupend--;
                    pos--;
                    data.value = data.value.slice(0, data.value.length - 1);
                }
            }
        };

        // assigned below, the line handlers and the batch loop call each other
        /** @type {() => void} */
        let iterateData;

        /**
         * Continues with the next line. Lines are processed in place and the event loop is
         * only yielded to every YIELD_BYTES of input, a setImmediate per line made line-dense
         * input very slow to split. A line that completed asynchronously always reschedules.
         *
         * @returns {void}
         */
        let nextLine = () => {
            if (inLine && i - yieldPos < YIELD_BYTES) {
                resumeInLine = true;
                return;
            }
            setImmediate(iterateData);
        };

        /**
         * Handles the result of processLine() for the line that ends at `i`. Defined once per
         * write rather than once per line.
         *
         * @type {ProcessLineCallback}
         */
        let onLine = (err, data, flush) => {
            if (err) {
                this.hasFailed = true;
                return setImmediate(() => callback(err));
            }

            if (this.lineContentOffset >= 0) {
                // a node or a body went out in front of what this line returns, so the
                // content starts inside the line and not where the last group ended
                groupstart = groupend = lineStart + this.lineContentOffset;
                this.lineContentOffset = -1;
            }

            if (!data) {
                return nextLine();
            }

            if (flush) {
                if (group && group.type !== 'none') {
                    // do not include the last line ending for body
                    groupend = trimBodyLineEnd(group, chunk, groupstart, groupend);
                    if (groupstart < groupend) {
                        // re-slice, the value the line was emitted with may
                        // still include the line ending we just trimmed
                        group.value = chunk.slice(groupstart, groupend);
                        if (groupend < i && 'value' in data) {
                            // the trimmed line ending belongs to the boundary line
                            data.value = chunk.slice(groupend, i);
                        }
                    }
                    // the group is pushed even when nothing is left of it, so that a
                    // part whose whole body is a line ending still reports a body
                    this.push(group);
                    group = {
                        type: 'none'
                    };
                    groupstart = groupend = i;
                }
                this.push(data);
                groupend = i;
                return nextLine();
            }

            if (data.type === group.type) {
                // shift slice end position forward
                groupend = i;
            } else {
                // do not include the last line ending for body
                let trimmedEnd = trimBodyLineEnd(group, chunk, groupstart, groupend);

                if (trimmedEnd === groupstart && groupend > groupstart && this.bodyNode !== group.node) {
                    // the whole body is a line ending, which is reported as the body in
                    // front of a closing delimiter the same as in front of the next part
                    this.push(group);
                    group = {
                        type: 'none'
                    };
                    groupstart = groupend;
                } else {
                    groupend = trimmedEnd;
                }

                if (group.type !== 'none' && group.type !== 'node') {
                    // we have a previous data/body chunk to output
                    if (groupstart !== groupend) {
                        group.value = chunk.slice(groupstart, groupend);
                        if (group.value && group.value.length) {
                            this.push(group);
                            group = {
                                type: 'none'
                            };
                        }
                    }
                }

                if (data.type === 'node') {
                    this.push(data);
                    groupstart = i;
                    groupend = i;
                } else if (groupstart < 0) {
                    groupstart = i;
                    groupend = i;
                    checkTrailingLinebreak(data);
                    if (data.value && data.value.length) {
                        this.push(data);
                    }
                } else {
                    // start new body/data chunk
                    group = data;
                    groupstart = groupend;
                    groupend = i;
                }
            }
            return nextLine();
        };

        /**
         * Iterates the current input chunk line by line and emits parsed groups.
         *
         * @returns {void}
         */
        iterateData = () => {
            yieldPos = i;
            while (i < chunk.length) {
                // find next <LF>
                if (chunk[i] !== 0x0a) {
                    i++;
                    continue;
                }

                // line end
                let start = Math.max(pos, 0);
                pos = ++i;

                lineStart = this.lineLength ? -this.lineLength : start;
                inLine = true;
                resumeInLine = false;
                this.processLine(chunk.slice(start, i), false, onLine);
                inLine = false;
                if (!resumeInLine) {
                    // an error or a scheduled continuation takes over from here
                    return;
                }
            }

            // skip last linebreak for body
            pos = trimBodyLineEnd(group, chunk, groupstart, pos);

            if (group.type !== 'none' && group.type !== 'node' && pos > groupstart) {
                // we have a leftover data/body chunk to push out
                group.value = chunk.slice(groupstart, pos);

                if (group.value && group.value.length) {
                    this.push(group);
                    group = {
                        type: 'none'
                    };
                }
            }

            if (pos < chunk.length) {
                // checkTrailingLinebreak can push pos before the start of this write when a
                // line ending straddles it. A negative start would make slice() count from
                // the END of the buffer and hand over the wrong bytes entirely.
                this.appendPendingLine(chunk.slice(Math.max(pos, 0)));
            }

            let pendingLineError = this.enforcePendingLineLimit();
            if (pendingLineError) {
                this.hasFailed = true;
                return callback(pendingLineError);
            }
            callback();
        };

        setImmediate(iterateData);
    }

    /**
     * @param {import('stream').TransformCallback} callback
     * @returns {void}
     */
    _flush(callback) {
        if (this.hasFailed) {
            return callback();
        }
        this.processLine(false, true, (err, data) => {
            if (err) {
                return setImmediate(() => callback(err));
            }
            if (data && (data.type === 'node' || (data.value && data.value.length))) {
                this.push(data);
            }
            callback();
        });
    }

    /**
     * @param {Buffer} line
     * @param {number} startpos
     * @param {Buffer} boundary
     * @returns {1 | 2 | false}
     */
    compareBoundary(line, startpos, boundary) {
        // --{boundary}\r\n or --{boundary}--\r\n, with SP and HTAB allowed in front of the
        // line ending (RFC 2046 5.1.1), where Python and postal-mime accept them as well
        if (line.length < boundary.length + 3 + startpos || line.length > boundary.length + BOUNDARY_LINE_SUFFIX + startpos) {
            return false;
        }
        for (let i = 0; i < boundary.length; i++) {
            if (line[i + 2 + startpos] !== boundary[i]) {
                return false;
            }
        }

        let i = boundary.length + 2 + startpos;
        // 1: next node, 2: multipart end
        let result = /** @type {1 | 2} */ (1);
        if (line[i] === 0x2d) {
            if (line[i + 1] !== 0x2d) {
                // expecting "--"
                return false;
            }
            result = 2;
            i += 2;
        }

        while (i < line.length && (line[i] === 0x20 || line[i] === 0x09)) {
            i++;
        }

        if (i === line.length) {
            // only the closing delimiter may end the input without a line ending
            return result === 2 ? 2 : false;
        }

        // expecting the line terminator and nothing after it: <CR><LF>, <CR> or <LF>, where
        // the <CR> may be a run of them, the artifact of a second CR to CRLF conversion,
        // which postal-mime reads as the line ending as well
        while (i < line.length && line[i] === 0x0d) {
            i++;
        }
        if (i < line.length && line[i] === 0x0a) {
            i++;
        }
        return i === line.length ? result : false;
    }

    /**
     * @param {Buffer} line
     * @returns {1 | 2 | 3 | 4 | false}
     */
    checkBoundary(line) {
        let startpos = 0;
        if (line.length >= 1 && (line[0] === 0x0d || line[0] === 0x0a)) {
            startpos++;
            if (line.length >= 2 && line[0] === 0x0d && line[1] === 0x0a) {
                // only <CR><LF> is two bytes, a lone <CR> in front of a delimiter is one
                startpos++;
            }
        }
        if (line.length < 4 || line[startpos] !== 0x2d || line[startpos + 1] !== 0x2d) {
            // defnitely not a boundary
            return false;
        }

        /** @type {1 | 2 | false} */
        let boundary;
        if (!this.inEpilogue && this.node._boundary && (boundary = this.compareBoundary(line, startpos, this.node._boundary))) {
            // 1: next child
            // 2: multipart end
            return boundary;
        }

        // A delimiter of any open ancestor multipart, not only the parent, ends everything
        // below it. An inner multipart that is never closed would otherwise swallow the
        // rest of the message as body text of its last part, while other parsers and mail
        // clients show the parts that follow the outer delimiter
        for (let owner = this.node._parentBoundaryOwner; owner; owner = owner._parentBoundaryOwner) {
            if (owner._boundary && (boundary = this.compareBoundary(line, startpos, owner._boundary))) {
                // 3: next sibling under the owner
                // 4: the owner's multipart ends
                this.delimiterOwner = owner;
                return /** @type {3 | 4} */ (boundary + 2);
            }
        }

        return false;
    }

    /**
     * Longest boundary a delimiter line on the current node could carry: the node's own
     * boundary or that of any open ancestor multipart.
     *
     * @returns {number} Boundary length in bytes, 0 when no boundary applies.
     */
    maxBoundaryLength() {
        let max = this.node._boundary ? this.node._boundary.length : 0;
        for (let owner = this.node._parentBoundaryOwner; owner; owner = owner._parentBoundaryOwner) {
            if (owner._boundary && owner._boundary.length > max) {
                max = owner._boundary.length;
            }
        }
        return max;
    }

    /**
     * Checks the header bytes collected for the current node against maxHeadSize. See
     * MimeNode#headerCost.
     *
     * @param {number} [extra] Bytes that belong to the header block but are not stored yet.
     * @returns {(Error & {code?: string}) | null} Error object if the limit was exceeded.
     */
    checkHeadSize(extra) {
        if (this.node.headerCost(extra) > this.maxHeadSize) {
            return maxLenError('Max header size for a MIME node exceeded');
        }
        return null;
    }

    /**
     * Enforces the limits on the pending line so that it can not grow without bound.
     * A line that is still short enough to become a boundary delimiter is always kept.
     * Past that length it is a header line and counts against maxHeadSize, or it is
     * body content, in which case it is pushed out rather than held in memory. Flushing
     * marks the pending line truncated, so the tail of it is not tested as a delimiter.
     *
     * @returns {(Error & {code?: string}) | null} Error object if a limit was exceeded.
     */
    enforcePendingLineLimit() {
        if (!this.lineLength) {
            return null;
        }

        if (this.lineLength <= this.maxBoundaryLength() + BOUNDARY_LINE_OVERHEAD) {
            // might still turn out to be a boundary delimiter line
            return null;
        }

        if (this.state === HEAD) {
            // not a boundary line, so it is a header line and counts against the
            // header size limit even though it has not been stored on the node yet
            return this.checkHeadSize(this.lineLength);
        }

        if (this.lineLength < MAX_PENDING_LINE_SIZE) {
            return null;
        }

        let value = /** @type {Buffer} */ (this.takePendingLine());
        if (value[value.length - 1] === 0x0d) {
            // a trailing <CR> may still turn out to be the first half of the line ending
            // that closes this line, and a line ending in front of a boundary belongs to
            // the delimiter. Keep it pending so the normal trimming can decide. Copy it
            // rather than slicing, a view would pin the whole flushed buffer.
            this.appendPendingLine(Buffer.from([0x0d]));
            value = value.slice(0, value.length - 1);
        }

        this.push({
            node: this.node,
            type: this.node.multipart ? 'data' : 'body',
            value
        });
        // whatever follows continues an overlong line, so the tail of it
        // can not be a boundary line either
        this.pendingLineTruncated = true;

        return null;
    }

    /**
     * @param {Buffer | false} line
     * @param {boolean} final
     * @param {ProcessLineCallback} next
     * @returns {void}
     */
    processLine(line, final, next) {
        let flush = false;

        // consumed here so that no later branch can leak it into the next line
        let truncatedLine = this.pendingLineTruncated;
        this.pendingLineTruncated = false;

        let pending = this.takePendingLine();
        if (pending) {
            line = line ? Buffer.concat([pending, line]) : pending;
        }

        if (!line) {
            line = Buffer.alloc(0);
        }

        if (this.nodeCounter > this.maxChildNodes) {
            return next(maxLenError('Max allowed child nodes exceeded'));
        }

        // we check boundary outside the HEAD/BODY scope as it may appear anywhere
        // unless the line is the remainder of an already flushed overlong line
        let boundary = truncatedLine ? false : this.checkBoundary(line);

        // A header block ends at the first line that can be neither a header field nor a
        // fold, even without the empty line, the way Python and postal-mime read it. Kept
        // as header lines, the content of a part written without the empty line stayed
        // hidden here while both of them showed it. An inlined message/rfc822 opens a
        // node of its own, which the same line may end again right away
        while (!boundary && this.state === HEAD && line.length && !isHeaderLine(line, !this.node._headerlen)) {
            let endedNode = this.node;
            this.finishHead(endedNode);
            this.push(endedNode);
            this.lineContentOffset = 0;
            // the line may be the first delimiter of a multipart that only now has a boundary
            boundary = this.checkBoundary(line);
        }

        if (boundary) {
            line = this.pushLineEndingBody(line);

            // reached boundary, switch context
            switch (boundary) {
                case 1:
                    // next child
                    this.newNode(this.node);
                    flush = true;
                    break;
                case 2:
                    // reached end of children, keep current node
                    break;
                case 3: {
                    this.pushHeaderOnlyNode();
                    // next sibling under the multipart that owns the matched boundary
                    this.newNode(this.delimiterOwner);
                    flush = true;
                    break;
                }
                case 4: {
                    if (this.pushHeaderOnlyNode()) {
                        // the delimiter line may not be grouped with what came before the
                        // node, its header lines would go out a second time as data
                        flush = true;
                    }
                    // move up to the multipart node this closing delimiter belongs to
                    let parentNode = this.delimiterOwner;
                    if (parentNode) {
                        this.node = parentNode;
                        // the closing delimiter of this multipart was just processed, so any
                        // later boundary line of this node belongs to the epilogue. A closing
                        // delimiter seen in the preamble (case 2) deliberately does not count.
                        this.inEpilogue = true;
                    }
                    this.state = BODY;
                    break;
                }
            }

            return next(
                null,
                {
                    node: this.node,
                    type: 'data',
                    value: line
                },
                flush
            );
        }

        switch (this.state) {
            case HEAD: {
                let endsBlock = this.node.addHeaderChunk(line);
                let headSizeError = this.checkHeadSize();
                if (headSizeError) {
                    return next(headSizeError);
                }
                if (final || endsBlock) {
                    let currentNode = this.node;
                    this.finishHead(currentNode);
                    return next(null, currentNode, flush);
                }

                return next();
            }
            case BODY: {
                return next(
                    null,
                    {
                        node: this.node,
                        type: this.node.multipart ? 'data' : 'body',
                        value: line
                    },
                    flush
                );
            }
        }

        next(null, false);
    }

    /**
     * Parses the collected header block of a node and moves on to what follows it: the
     * headers of the message inside an inlined message/rfc822, the body of anything else.
     *
     * @param {MimeNodeType} currentNode Node whose header block is complete.
     * @returns {void}
     */
    finishHead(currentNode) {
        currentNode.parseHeaders();

        // if the content is attached message then just continue
        if (
            currentNode.contentType === 'message/rfc822' &&
            !this.config.ignoreEmbedded &&
            (!currentNode.encoding || ['7bit', '8bit', 'binary'].includes(currentNode.encoding)) &&
            (this.config.defaultInlineEmbedded ? currentNode.disposition !== 'attachment' : currentNode.disposition === 'inline')
        ) {
            currentNode.messageNode = true;
            this.newNode(currentNode);
            if (currentNode.parentNode) {
                // the embedded message continues inside its container, so a
                // delimiter of the container's own parent still applies here
                this.node._parentBoundary = currentNode.parentNode._boundary;
                this.node._parentBoundaryOwner = currentNode.parentNode;
            }
            return;
        }

        if (currentNode.contentType === 'message/rfc822') {
            currentNode.messageNode = false;
        }
        this.state = BODY;
    }

    /**
     * The line ending in front of a delimiter belongs to the delimiter, but a part whose
     * whole body is that line ending reports it as its body, see the flush in _transform().
     * When the line ending was held back as the pending line it arrives glued to the front
     * of the delimiter line instead, and the body has to be split off here, or whether the
     * part reports a body would depend on where the writes fall.
     *
     * @param {Buffer} line Delimiter line, possibly with a line ending in front.
     * @returns {Buffer} The delimiter line without a line ending that went out as body.
     */
    pushLineEndingBody(line) {
        let node = this.node;
        if (this.state !== BODY || node.multipart || !node.parentNode || this.bodyNode === node) {
            return line;
        }
        let size = line[0] === 0x0d && line[1] === 0x0a ? 2 : line[0] === 0x0d || line[0] === 0x0a ? 1 : 0;
        if (!size) {
            return line;
        }
        this.push({
            node,
            type: 'body',
            value: line.slice(0, size)
        });
        this.lineContentOffset = size;
        return line.slice(size);
    }

    /**
     * Pushes the current node if a delimiter line arrived while its header block was still
     * open, a part that is nothing but headers. Replaced by the next node unseen, the part
     * was missing from the output and from the joined message.
     *
     * @returns {boolean} Whether the node was pushed.
     */
    pushHeaderOnlyNode() {
        if (!this.node || !this.node._headerlen || this.node.headers) {
            return false;
        }
        this.node.parseHeaders();
        this.push(this.node);
        return true;
    }

    /**
     * @param {MimeNodeType | false} [parent]
     * @returns {void}
     */
    newNode(parent) {
        this.node = /** @type {MimeNodeType} */ (new MimeNode(parent || false, this.config));
        this.state = HEAD;
        this.nodeCounter++;
        // a fresh node starts before its own content, never in an epilogue
        this.inEpilogue = false;
    }
}

module.exports = MessageSplitter;
