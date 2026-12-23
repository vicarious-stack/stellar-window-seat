# Window Seat — DoraHacks submission draft

Ready to paste. The entrant signs in, checks the team fields and presses Submit; none of that has been done. Deadline 2026-12-29 20:00 UTC.

| Field | Value |
| --- | --- |
| Project name | Window Seat |
| One-line summary | See when a Stellar claimable balance can be claimed, and explain why, down to the exact second. |
| Repository | https://github.com/vicarious-stack/stellar-window-seat |
| Network | Stellar Testnet |
| Account (claimable balances) | GC42D42J4I56SSJRHUISFZDPC3CLN3KIR7W55NB4CTI5X7GKDJYKIWPF |
| Transaction hash (six balances) | e301ca685a1943386bf2cddfb0b85e7db4f8503b25ab1ed46c3ed2c10420ded0 |
| Transaction hash (claim refused at the exact deadline) | d0824b7f92a0b888f97614c6bf743f078c340181ab2ced55d78fcc8c9467de2c |
| Transaction hash (claim accepted at the exact opening) | 493c0ef3b511d3c11e6ada00bfde28c1bb046d19a023c7c22dd06186bc04c975 |
| Stack | Strict TypeScript, Vite, Horizon; Stellar JavaScript SDK 17.4.0 for the Testnet scripts |
| License | MIT |
| Demo video | [Captioned demo video](https://github.com/vicarious-stack/stellar-window-seat/releases/tag/demo-walkthrough) |
| Team | Fill from the entrant's profile |

## Description (paste below)

**The problem.** A Stellar claimable balance carries time rules combined with AND, OR and NOT, with deadlines that may be relative to creation. Answering "why can't I claim this yet?" means working that nesting out by hand, and the endpoints are easy to get wrong.

**What it does.** Window Seat takes the predicate as Horizon returns it and shows every window and gap, clipped at creation, the answer at any ledger close time you suppose, and the same windows for each nested rule. It keeps "the time window is open" separate from "the funds are there": it also shows whether the balance still exists. It is for support staff, integrators and people learning claim predicates.

**Checked against the network.** Nine Testnet transactions each create a balance and claim it in the same ledger, which tests the exact endpoint second. `npm run verify:testnet` decodes every rule from the chain, predicts the outcome and compares it with what the network did.

**Try it.** `npm ci`, then `npm run dev`, open http://127.0.0.1:5173. The first worked example is already answered. Choose "This project's Testnet balances" to read six live balances and one that was already claimed. No wallet or environment variables are needed.

**Limits.** Time rules only, Testnet only, Horizon JSON input. Worked examples are invented. This is a new build of an earlier concept whose first attempt was lost before it ran.

## Links

- Source and run instructions: https://github.com/vicarious-stack/stellar-window-seat
- Account: https://stellar.expert/explorer/testnet/account/GC42D42J4I56SSJRHUISFZDPC3CLN3KIR7W55NB4CTI5X7GKDJYKIWPF
- Balances transaction: https://stellar.expert/explorer/testnet/tx/e301ca685a1943386bf2cddfb0b85e7db4f8503b25ab1ed46c3ed2c10420ded0
- Refused at the deadline second: https://stellar.expert/explorer/testnet/tx/d0824b7f92a0b888f97614c6bf743f078c340181ab2ced55d78fcc8c9467de2c
- Claimed at the opening second: https://stellar.expert/explorer/testnet/tx/493c0ef3b511d3c11e6ada00bfde28c1bb046d19a023c7c22dd06186bc04c975
- Recorded evidence: [testnet/record.json](../../testnet/record.json)

Official requirements: https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail
