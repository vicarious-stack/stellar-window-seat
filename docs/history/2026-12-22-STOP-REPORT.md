> **Historical record. It does not describe the current repository.** It reports an earlier attempt whose source was lost before any runnable build. The app in this repository is a new build made on 2026-12-23. For the current state see the [README](../../README.md).

# P08 Window Seat — stop report

**Status: FAILED — the original project repository and audit handoff could not be recovered after the workspace interruption. This was not a timeout.**

## Clock

The exact first-episode start and original active stop time are unknown: the original run's committed clock records are unavailable. The last retained activity places the Step 1 conformance audit in flight around 2026-12-22 01:51 UTC, with lead sessions reported interrupted around 01:54 UTC. These are historical observation times, not measured active-stop times. The recovery close-out was recorded separately on 2026-12-22. The retained historical clock has 1,765 seconds (29m25s) of Step 0 work; Step 1 used additional time, but the total through interruption cannot be certified. Do not count the cloud outage, the session limit, or hub wait as project work. Cap: 3 hours of active time. The separate recovery runsheet's Timing section holds the particulars.

## Time by step

| Step | Start (UTC) | End (UTC) | Active duration | Retries / waits |
|---|---|---|---|---|
| 0a — resource extraction | — | — | 0 newly measured | Reused the campaign's matching event pack |
| 0 — idea | Not available | Not available | 1,765s historically recorded | Original retry timings unavailable |
| 1 — architecture | 2026-12-22 01:31:20 (retained episode start) | No independent audit return observed by 01:51:55; session interruption reported around 01:54 | Unknown | One plan repair and a fresh plan review are reported; their individual timings are unavailable |
| 2 — build | Not started | — | 0 confirmed | Blocked before dispatch |
| 2.5/3 — video and closing | Outside authorized fallback | — | — | No recording or submission work |
| Recovery stop report | See runsheet | See runsheet | Separately measured | Documentation only, not resumed project work |

## Where the time went

1. Idea evaluation took 1,765 seconds of documented active time. The accepted Step 0 snapshot was reported as main `04030aafa27090c3977c100c032c7cdb29798798`, bundle SHA-256 `f707aaf85d5e34af7a5c749871fbbfe4f173a56ab5c052f453b260e65b820ebf`.
2. Architecture work included a plan repair covering 21 signatures at consuming steps, omission of unterminated input, and a cold offline restore from a disposable root. Its duration and dispatch/collection intervals cannot be reconstructed from the surviving receipts. Reported repaired plan SHA-256: `6f58dc10ba1d19c712f98f4e59700ac438b1eb4a410aa1661542cbefa711a5e7`. Six-task Stage 4 validation was reported complete, including 21 exact dependency signatures and no human gates.
3. An independent Step 1 conformance audit was dispatched against main `6299ea8eb5ecb3b16381862f663f8798dfe99ad6`, audit-input bundle SHA-256 `2453446177d0a85867fbb6a7e5f7cffd1c12f310a47362c73c1de33c8a44751a`. The session hit a limit before a verified return reached the campaign. The hub's bounded cloud, Library, original-return, and desktop staging checks found no matching P08 bundle. This missing evidence, not the time cap or a failed product test, prevents a conformant next build episode.

## Kit conformance

The last retained episode record reports Step 0 PASS and independent approvals from the design/spec/plan reviews, including the corrected plan. No P08 audit or test output was re-run in this recovery stop episode. Stage 4 validation and approval are not the independent Step 1 conformance verdict: no final Step 1 PASS or DEVIATIONS receipt was observed. No concrete Step 1 conformance deviation can be asserted without that audit. Missing canonical runsheet/tollgate/plan/audit bytes prevent verification under Lead Doctrine §0g and §3, Guide “Before Step 1” / “Before Step 2”, and Autopilot “Resumability”. No substitute brief, audit, original clock, or prior commit history was fabricated.

## Done vs left

Historically approved idea and architecture work described a support-clerk rehearsal for exact claim-time openings, closings, endpoints and gaps in synthetic local examples. The examples clipped windows at the hypothetical creation ledger and distinguished an open window from available funds. The historical SDK probe was a primitive check, not a product, market-fit, live eligibility, or funds claim. No runnable product or Step 2 task commit is established. No deployment, signing, release, public repo, or DoraHacks action took place in this stop episode.

## To finish it

**START AT architect — Step 1 conformance audit**, only after restoring the original frozen audit bundle. Check the exact SHA-256 and main ref above, run Git bundle verification, and verify the original locked contract, brief, plans, manifest, clock, runsheet, and audit input at their committed paths. Obtain the actual independent verdict or commission a fresh independent audit of those same bytes. Resolve any deviations within the kit's bounds; only after PASS and the Step 2 tollgate may the build start. If only the original Step 0 bundle is found, verify it and resume architect from that committed baton, with the original clock accounting; do not infer Step 1 from the chat record. If neither can be restored, this original episode cannot be resumed conformantly. The separate recovery runsheet and this report were newly committed as recovery documents, not a replacement for the original repository.
