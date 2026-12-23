<!-- readme-schema: R1-web-app v1 + event-overlay -->
# Window Seat

See when a Stellar claimable balance can be claimed, and explain why.

## What it does

A claimable balance carries a *claim predicate*: time rules combined with AND, OR and NOT. Reading `{"or":[{"and":[{"not":{"rel_before":"86400"}},{"rel_before":"604800"}]},{"not":{"abs_before":"2027-03-01T00:00:00Z"}}]}` and telling a customer whether they can claim today is slow and easy to get wrong.

Window Seat takes that JSON, exactly as Horizon returns it, and shows:

- every window in which the rule passes and every gap between them, clipped at the balance's creation;
- which second belongs to which side: windows include their first second and exclude their end;
- the answer at any close time you suppose, with one-click jumps to just before and exactly at each endpoint;
- the same windows for every nested rule, so the result can be explained step by step;
- separately, whether the balance still exists. An open window does not mean funds are available.

The clock is always the close time of the ledger that would include the claim, never the reader's wall clock. For a loaded balance the input starts at your computer's time as a convenience.

## Who it is for

Support staff and integrators who get asked "why can't I claim this?", and people learning how claim predicates compose. It explains; it does not sign, claim or create anything.

## How to run

Requires Node 22.12 or later. No environment variables, wallet or credentials.

```sh
npm ci
npm run dev
```

`npm run dev` starts the demo at http://127.0.0.1:5173. In Windows PowerShell, use `npm.cmd` if your script settings block the npm shim.

## Demo

[Watch the demo video](https://github.com/vicarious-stack/stellar-window-seat/releases/tag/demo-walkthrough) (2:02, captioned MP4).

1. The first worked example opens answered: **Time window closed**, opening 8 January. Select **at 2027-01-08T00:00:00Z** under "Try an endpoint", then **1 s before**.
2. Under **Example**, choose **Two windows and a gap** or **Rules that never overlap** and read "Windows and gaps" and "Rule by rule".
3. Set **Source** to **This project's Testnet balances**. These are read live from Testnet.
4. Choose **Already claimed**: the time window is still open, and the balance is gone.
5. Set **Source** to **Any Testnet balance ID** to explain someone else's balance.

## Testnet evidence

Account: [`GC42D42J4I56SSJRHUISFZDPC3CLN3KIR7W55NB4CTI5X7GKDJYKIWPF`](https://stellar.expert/explorer/testnet/account/GC42D42J4I56SSJRHUISFZDPC3CLN3KIR7W55NB4CTI5X7GKDJYKIWPF)

```sh
npm run verify:testnet
```

The command reads public Horizon data and needs no key. It checks two things.

**Six live balances** created in [`e301ca68…`](https://stellar.expert/explorer/testnet/tx/e301ca685a1943386bf2cddfb0b85e7db4f8503b25ab1ed46c3ed2c10420ded0): the windows of what the network stores must equal the windows of the rule that was asked for, including relative durations that the network rewrote into fixed deadlines.

**Nine boundary checks.** Each transaction creates a balance and claims it at once, so both happen at the same ledger close time. A duration of zero therefore tests the exact endpoint second. The command decodes each rule from the transaction itself, predicts the result and compares it with what the network did.

| Check | Network result |
| --- | --- |
| [Deadline at this very second](https://stellar.expert/explorer/testnet/tx/d0824b7f92a0b888f97614c6bf743f078c340181ab2ced55d78fcc8c9467de2c) | refused |
| [Opening at this very second](https://stellar.expert/explorer/testnet/tx/493c0ef3b511d3c11e6ada00bfde28c1bb046d19a023c7c22dd06186bc04c975) | claimed |
| [One second before the deadline](https://stellar.expert/explorer/testnet/tx/aa578026e210fec1b86d858b8c3b6318928932866230b1b5fb995df6f2c6fc8b) | claimed |
| [One second before the opening](https://stellar.expert/explorer/testnet/tx/4afc8292a9e7dad5b49cfff5b05255cd5bdf82d56b8288049d8f4589619c8a58) | refused |
| [Opening and closing at the same second](https://stellar.expert/explorer/testnet/tx/185cae4ad3096c73ee6aa92eada5121b3ec1e1273e0d724d311624d237f48ac3) | refused |
| [Closing and reopening at the same second](https://stellar.expert/explorer/testnet/tx/8f8934560340bd8285279fd4d1d99d473d88abd21ccd11f997c712d91a0f80df) | claimed |
| [Four levels of nesting at the endpoint](https://stellar.expert/explorer/testnet/tx/970b11516236944554697697d8ea97eb7039fa9cab6093e851f1be3d35b21ab8) | claimed |
| [Fixed deadline still ahead](https://stellar.expert/explorer/testnet/tx/548591e7c8a51d10d76f68f0f154227088eb1d07fc54f5f2f2e774f25e6d6416) | claimed |
| [Fixed opening still ahead](https://stellar.expert/explorer/testnet/tx/e313bb67f70de0065d79697481db9fd27c835c89230cd6a70701dde7a32dfadc) | refused |

A refused claim is the expected result there: the transaction is recorded on the ledger with `claim_claimable_balance: cannot_claim`. The full record is [testnet/record.json](testnet/record.json), built from [testnet/plan.json](testnet/plan.json) by [scripts/seed-testnet.mjs](scripts/seed-testnet.mjs).

## Checks

```sh
npm run check
npm run build
npm run test:browser
```

These run TypeScript, the unit tests (including 2,000 random nested rules where the interval arithmetic must agree with direct evaluation), a production build and a Chromium pass at mobile width. The browser check uses Playwright Chromium or installed Chrome; `npm exec -- playwright install chromium` installs the former. `npm run test:browser -- --live` also reads the real Testnet balances.

## How it works

`src/predicate.ts` parses the predicate and computes its windows as half-open intervals of whole seconds; AND is intersection, OR is union and NOT is the complement from creation onwards. `src/horizon.ts` reads a balance and its creating operation from Testnet Horizon. The app has no runtime dependency and only sends GET requests. Stellar JavaScript SDK 17.4.0 is used by the seed and verify scripts.

## Limits

- Worked examples are invented cases with invented dates; no balance exists for them.
- Testnet only. A Testnet reset would remove the balances and history used above.
- Exact-second behaviour was observed on chain through relative rules, which the network stores as fixed deadlines.
- A window a few seconds wide may contain no ledger close; the app warns but cannot predict close times.
- Time rules only. Trustlines, authorization, fees and claimant signatures are not checked.
- Input is Horizon JSON; XDR is not accepted.
- Screen-reader speech has not been tested.

## Built at Stellar Hacks: Full Orbit

Built for the open prize pool during the event. An earlier Window Seat attempt stopped before any runnable build and its source files were lost ([stop report](docs/history/2026-12-22-STOP-REPORT.md)). This is a new, small build of the same recorded concept, made on 2026-12-23. It does not rely on, or claim, the earlier attempt's audits or test results. The project owner defined the concept; Claude Code designed, implemented and verified this build.

## License

[MIT](LICENSE).
