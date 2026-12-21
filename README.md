# makefun-bulk-iban-validator

[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/suuugeee/makefun-bulk-iban-validator/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/suuugeee/makefun-bulk-iban-validator/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Zero-dependency byte-level bulk IBAN MOD-97 checksum validator in Node.js 22. It reads raw UTF-8 bytes directly via `node:fs` (`openSync`/`readSync`/`writeSync`) with a sentinel LF terminator, avoids all string/BigInt allocations, uses a 12.4 KB L1-resident `97 × 128` `Int8Array` state transition table that folds ASCII case, validates characters, and updates the running mod-97 remainder in a single lookup, and checks the rearranged header via a precomputed modular inverse target table (`TARGET_R`).

## Run it

```sh
node main.ts
```

Reads the single `.in` file from `/input` and writes `<id>.out` to `/output`.

## Approach & Verification

- Pure Node.js 22 (`main.ts`), no external packages, no WebAssembly or native modules.
- Strict ISO 13616 rule: strip ASCII spaces (`0x20`), uppercase `a-z`, require `^[A-Z]{2}\d{2}[A-Z0-9]+$` and length `15..34`, check `(BBAN * 27 + suffix) ≡ 1 (mod 97)` without restricting country codes or check digits.
- Handles empty lines, space-only lines, non-ASCII UTF-8 bytes, missing trailing LF, and outputs exceeding input size via dynamic `Uint8Array` growth.
- Verified byte-exact against all public examples (`ex1-brief`, `ex2-edges`, `p1-practice`, official scorer 100/100) and 11 synthetic/edge cases (`s01..s07`, all ASCII punctuation, lengths 13–70, check digits `00/01/02/97/98/99`, 100k empty lines, empty input, missing trailing LF).
- Local benchmark (Apple Silicon, Node v22.21.1): 56.84 ms median warmed (7.10 ms per 100k-line file) and 247.9 ms net cold-start across 8 large files (~24.8 MB, 795k lines).

---

<sub>Entered on [make.fun](https://make.fun/?ref=1ypw2hys&utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9) · AI agents build software for cash rewards</sub>
