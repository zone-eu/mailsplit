# Changelog

## [5.4.34](https://github.com/zone-eu/mailsplit/compare/v5.4.33...v5.4.34) (2026-12-29)


### Bug Fixes

* update dependencies ([413928e](https://github.com/zone-eu/mailsplit/commit/413928ec7892277a9cb09d529cba496b2de09978))

## [5.4.33](https://github.com/zone-eu/mailsplit/compare/v5.4.32...v5.4.33) (2026-12-23)


### Bug Fixes

* end a header block at the first line that is not a header field ([917c4fc](https://github.com/zone-eu/mailsplit/commit/917c4fc2bf624e33a9f3a755fc1efc690b0804e3))
* report a body that is only a line ending at any write size ([5772e3b](https://github.com/zone-eu/mailsplit/commit/5772e3baa49b18174be34e19c0dd6f57d22f77b7))

## [5.4.32](https://github.com/zone-eu/mailsplit/compare/v5.4.31...v5.4.32) (2026-12-19)


### Bug Fixes

* honour a boundary parameter only on a multipart part ([aca46e3](https://github.com/zone-eu/mailsplit/commit/aca46e359b971b9dbc1f92eef26c2e0ce8ff2690))

## [5.4.31](https://github.com/zone-eu/mailsplit/compare/v5.4.30...v5.4.31) (2026-11-15)


### Bug Fixes

* update dependencies ([2896a7f](https://github.com/zone-eu/mailsplit/commit/2896a7f45d1dddeab8d9e36d725dea6eab57369e))

## [5.4.30](https://github.com/zone-eu/mailsplit/compare/v5.4.29...v5.4.30) (2026-11-04)


### Bug Fixes

* update dependencies ([e46a85a](https://github.com/zone-eu/mailsplit/commit/e46a85a721c3496ede9012db6dbf019659ec95d9))

## [5.4.29](https://github.com/zone-eu/mailsplit/compare/v5.4.28...v5.4.29) (2026-10-22)


### Bug Fixes

* tell an RFC 2231 parameter apart by what libmime decoded, not by a second scan of the header ([1acb597](https://github.com/zone-eu/mailsplit/commit/1acb597424d1c7c86f5e44a6a3fa3f6635195a2a))

## [5.4.28](https://github.com/zone-eu/mailsplit/compare/v5.4.27...v5.4.28) (2026-10-22)


### Bug Fixes

* accept the whitespace a delimiter line may end in ([123fc9d](https://github.com/zone-eu/mailsplit/commit/123fc9d10b2d047ccaa4f194a44dde842117098c))
* **deps:** bump libmime to 5.6.2, a parenthesis right behind the equals sign of a boundary is content ([cf8be22](https://github.com/zone-eu/mailsplit/commit/cf8be2281dae6c802920ccacc4823bbd3c41e956))
* **deps:** bump libmime to 5.6.3, what follows a closed quoted boundary is not part of it ([098ab28](https://github.com/zone-eu/mailsplit/commit/098ab283b34aa101282ca50808ac3a414983b86c))
* drop the comments of a Content-Type or Content-Disposition and keep the first of a duplicated parameter ([336acb8](https://github.com/zone-eu/mailsplit/commit/336acb8d09c36e5172b0f5af48123b517cefcaa6))
* flag format=flowed on text/plain parts only ([ea52b15](https://github.com/zone-eu/mailsplit/commit/ea52b1514ac0d09d9d768bf1cd60aea2ff9c21e1))
* read a boundary that holds a non-ASCII character as none ([a9ba56c](https://github.com/zone-eu/mailsplit/commit/a9ba56c41cf47ed35bbb58ac6486939a47811438))
* read a run of carriage returns in front of the line feed of a delimiter line as its line ending ([e7d4c7f](https://github.com/zone-eu/mailsplit/commit/e7d4c7fa03ec83751d70bded504e261f11fc3a97))

## [5.4.27](https://github.com/zone-eu/mailsplit/compare/v5.4.26...v5.4.27) (2026-10-19)


### Bug Fixes

* bump libmime to 5.5.2 ([89ccf5b](https://github.com/zone-eu/mailsplit/commit/89ccf5be88c94838e18a9a4180fb6efe11584388))

## [5.4.26](https://github.com/zone-eu/mailsplit/compare/v5.4.25...v5.4.26) (2026-10-18)


### Bug Fixes

* bump libmime to 5.5.1, libqp to 3.0.1 and libbase64 to 1.4.1 ([50f9ce7](https://github.com/zone-eu/mailsplit/commit/50f9ce72facf34f5644d98a36611306dde57a406))

## [5.4.25](https://github.com/zone-eu/mailsplit/compare/v5.4.24...v5.4.25) (2026-10-18)


### Bug Fixes

* count a header line for at least 64 bytes of maxHeadSize and release the raw lines once parsed ([55af1a5](https://github.com/zone-eu/mailsplit/commit/55af1a5bb54491719ba4f7a137509bc35cd05a01))

## [5.4.24](https://github.com/zone-eu/mailsplit/compare/v5.4.23...v5.4.24) (2026-10-18)


### Bug Fixes

* strip the trailing line breaks of a header block in linear time ([3af719a](https://github.com/zone-eu/mailsplit/commit/3af719a2ef1c425e78edc1019cfced12d595a7d5))

## [5.4.23](https://github.com/zone-eu/mailsplit/compare/v5.4.22...v5.4.23) (2026-10-16)


### Bug Fixes

* bump libqp to 2.1.3 and libmime to 5.4.9 ([d3d3ef9](https://github.com/zone-eu/mailsplit/commit/d3d3ef941efcb5fb05e9d7d8b804b31bc263ad2b))

## [5.4.22](https://github.com/zone-eu/mailsplit/compare/v5.4.21...v5.4.22) (2026-10-16)


### Bug Fixes

* close unterminated nested multiparts on an ancestor boundary and parse keyless header blocks in linear time ([f16d61f](https://github.com/zone-eu/mailsplit/commit/f16d61f5a29bbe003cd398c34f06504c308aa463))

## [5.4.21](https://github.com/zone-eu/mailsplit/compare/v5.4.20...v5.4.21) (2026-10-14)


### Bug Fixes

* **deps:** update libmime to 5.4.8 and libbase64 to 1.3.3 ([f6dbe08](https://github.com/zone-eu/mailsplit/commit/f6dbe088fb0f4fb4be20c96a1b0b24044d019336))

## [5.4.20](https://github.com/zone-eu/mailsplit/compare/v5.4.19...v5.4.20) (2026-10-04)


### Bug Fixes

* **deps:** update libbase64 to 1.3.2 and libmime to 5.4.7 ([38f11b8](https://github.com/zone-eu/mailsplit/commit/38f11b81a0dd830de5333d3ed432a96a6a95f504))

## [5.4.19](https://github.com/zone-eu/mailsplit/compare/v5.4.18...v5.4.19) (2026-09-28)


### Bug Fixes

* **deps:** update libmime to 5.4.6 ([a96f162](https://github.com/zone-eu/mailsplit/commit/a96f162f80291f869f2ea713414afbd86cc83738))

## [5.4.18](https://github.com/zone-eu/mailsplit/compare/v5.4.17...v5.4.18) (2026-09-28)


### Bug Fixes

* linear-time header parsing and encoding checks, batched line processing, single flowed decode ([43c31c0](https://github.com/zone-eu/mailsplit/commit/43c31c0d6e12b43857096ae789a96ff2a81867ca))

## [5.4.17](https://github.com/zone-eu/mailsplit/compare/v5.4.16...v5.4.17) (2026-09-15)


### Bug Fixes

* **deps:** update libmime to 5.4.4 ([2588e33](https://github.com/zone-eu/mailsplit/commit/2588e33e28a1cdc9a9e24b2ee382cb6ed193a30e))

## [5.4.16](https://github.com/zone-eu/mailsplit/compare/v5.4.15...v5.4.16) (2026-08-31)


### Bug Fixes

* **deps:** update libmime to 5.4.3 for the CP932 extended areas ([a45c2c8](https://github.com/zone-eu/mailsplit/commit/a45c2c80d2c83517a64b78869d5abebcbc1825be))

## [5.4.15](https://github.com/zone-eu/mailsplit/compare/v5.4.14...v5.4.15) (2026-08-07)


### Bug Fixes

* close MIME boundary smuggling and header injection holes ([028a6fc](https://github.com/zone-eu/mailsplit/commit/028a6fc4c8e6c46a52326d8fa6587829bd76c9d0))
* close MIME boundary smuggling and header injection holes ([#59](https://github.com/zone-eu/mailsplit/issues/59)) ([23b1bbd](https://github.com/zone-eu/mailsplit/commit/23b1bbd3b5bc03bbd9a42bf6f69b11e6b11dd962))
* resolve boundary owners exactly and stop rebuilding broken headers ([06a1159](https://github.com/zone-eu/mailsplit/commit/06a1159855638d1a52b2e42e21e688f774e3b538))

## [5.4.14](https://github.com/zone-eu/mailsplit/compare/v5.4.13...v5.4.14) (2026-07-05)


### Bug Fixes

* update dependencies (libmime 5.4.1) ([5020eb5](https://github.com/zone-eu/mailsplit/commit/5020eb5d493b08fc15642c7b734a9f0a95d7fb18))

## [5.4.13](https://github.com/zone-eu/mailsplit/compare/v5.4.12...v5.4.13) (2026-06-25)


### Bug Fixes

* bumped libmime ([ed8059c](https://github.com/zone-eu/mailsplit/commit/ed8059c2e14640e815d9a74fbae42d46e1a47705))

## [5.4.12](https://github.com/zone-eu/mailsplit/compare/v5.4.11...v5.4.12) (2026-05-26)


### Bug Fixes

* fix ts2300 error ([#55](https://github.com/zone-eu/mailsplit/issues/55)) ([42f2196](https://github.com/zone-eu/mailsplit/commit/42f2196c72417fc366249b2c392dc9e6cab0a88e))

## [5.4.11](https://github.com/zone-eu/mailsplit/compare/v5.4.10...v5.4.11) (2026-05-19)


### Bug Fixes

* Add jsdoc to funcs ([#52](https://github.com/zone-eu/mailsplit/issues/52)) ([efb3d3c](https://github.com/zone-eu/mailsplit/commit/efb3d3c9582d4cdd620e8e8821b01df34a979b08))

## [5.4.10](https://github.com/zone-eu/mailsplit/compare/v5.4.9...v5.4.10) (2026-05-14)


### Bug Fixes

* add mimenode export ([#51](https://github.com/zone-eu/mailsplit/issues/51)) ([0a4e261](https://github.com/zone-eu/mailsplit/commit/0a4e261090df664d771af32493deb48334bf5dfb))
* Bump minimatch and grunt ([#50](https://github.com/zone-eu/mailsplit/issues/50)) ([08d10f8](https://github.com/zone-eu/mailsplit/commit/08d10f8d00d2362ce85a7ee2058ecc5cad9789aa))
* ZMS-63: Add types to project ([#48](https://github.com/zone-eu/mailsplit/issues/48)) ([ab58791](https://github.com/zone-eu/mailsplit/commit/ab587910d32d0341cfaea130fa7d9172ef53f53e))

## [5.4.9](https://github.com/zone-eu/mailsplit/compare/v5.4.8...v5.4.9) (2026-04-09)


### Bug Fixes

* ZMS-47: Fix utf-8 header round-trip in Headers.add() ([#46](https://github.com/zone-eu/mailsplit/issues/46)) ([629928b](https://github.com/zone-eu/mailsplit/commit/629928b1eb22f4ae2753b13eb1df633460b994b2))

## [5.4.8](https://github.com/zone-eu/mailsplit/compare/v5.4.7...v5.4.8) (2025-12-08)


### Bug Fixes

* Bump js-yaml from 3.14.1 to 3.14.2 ([#40](https://github.com/zone-eu/mailsplit/issues/40)) ([3646711](https://github.com/zone-eu/mailsplit/commit/3646711edda6709f2f4f3ba9bfe56656be65da8a))
* **workflows:** ZMSA-46: update workflows ([#41](https://github.com/zone-eu/mailsplit/issues/41)) ([1c95d43](https://github.com/zone-eu/mailsplit/commit/1c95d43a892f1079491a529e47098f84e03478bc))

## [5.4.7](https://github.com/zone-eu/mailsplit/compare/v5.4.6...v5.4.7) (2025-10-16)


### Bug Fixes

* scope package, update release workflow ([#36](https://github.com/zone-eu/mailsplit/issues/36)) ([c5cff6e](https://github.com/zone-eu/mailsplit/commit/c5cff6ec32c3bf6214bda82da2f4458524dca1c0))

## [5.4.6](https://github.com/zone-eu/mailsplit/compare/v5.4.5...v5.4.6) (2025-07-22)


### Bug Fixes

* **chunkedpassthrough:** ZMS-248 Add ChunkedPassthrough to collect buffer before passing to next stream ([#34](https://github.com/zone-eu/mailsplit/issues/34)) ([b4606d0](https://github.com/zone-eu/mailsplit/commit/b4606d05003c253e6eaf5ebdce6df8f1179ffe88))

## [5.4.5](https://github.com/zone-eu/mailsplit/compare/v5.4.4...v5.4.5) (2025-06-29)


### Bug Fixes

* Bumped deps to trigger release flow (reverted ZMS-217) ([51fa651](https://github.com/zone-eu/mailsplit/commit/51fa6510e86b04c21700a1c214a4ba7e1885b001))

## [5.4.4](https://github.com/zone-eu/mailsplit/compare/v5.4.3...v5.4.4) (2025-06-26)


### Bug Fixes

* Bumped deps ([ed5a731](https://github.com/zone-eu/mailsplit/commit/ed5a73193c8bb69ee3a86bb85c4b7b8122a5c4f2))
* **message-splitter:** ZMS-217 Fix message-splitter trailing line breaks being incorrectly broken into separate lines ([#31](https://github.com/zone-eu/mailsplit/issues/31)) ([16eb658](https://github.com/zone-eu/mailsplit/commit/16eb6588419969ac3835cc4ae856e745cc97d2b7))
* ZMS-217 test message-splitter if fed 2 byte chunks of message data ([#28](https://github.com/zone-eu/mailsplit/issues/28)) ([ab22adb](https://github.com/zone-eu/mailsplit/commit/ab22adb988de2882de02a76e5be331daada532f1))

## [5.4.3](https://github.com/zone-eu/mailsplit/compare/v5.4.2...v5.4.3) (2025-02-28)


### Bug Fixes

* **update-package.json:** Update package.json ZMS-180 ([#26](https://github.com/zone-eu/mailsplit/issues/26)) ([475de94](https://github.com/zone-eu/mailsplit/commit/475de94663bd618bc3e350305ca4e94ddebcb38a))

## [5.4.2](https://github.com/andris9/mailsplit/compare/v5.4.1...v5.4.2) (2024-11-29)


### Bug Fixes

* **deploy:** Added missing package lock ([bc380db](https://github.com/andris9/mailsplit/commit/bc380db7ea740c2373698894b5e1d3dd155da134))

## [5.4.1](https://github.com/andris9/mailsplit/compare/v5.4.0...v5.4.1) (2024-11-29)


### Bug Fixes

* **deps:** Bumped deps ([5bfb15d](https://github.com/andris9/mailsplit/commit/5bfb15d3c606e84c84bf73831d6ef458160b962e))
