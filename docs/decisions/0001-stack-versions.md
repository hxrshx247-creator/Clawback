# 0001 Stack versions

24 December 2026

**Decision:** use TypeScript 6.0.3 instead of the 7.1 named in the contract.

**Reason:** typescript-eslint 8.77 supports TypeScript below 6.1 only. The contract says to use the
newest compatible pair when two versions conflict, and lint is a required check.

All other versions match the contract. They are pinned exactly in `package-lock.json`.
