# Frontend corrections — 25 October 2026

The changes are prepared in a separate working copy. This chat has not edited the XAMPP project because filesystem write access has not been granted.

## Changes

- Admin date inputs apply automatically without replacing the active date picker or search field. The applied period and order count are visible. Invalid ranges receive an inline error; clearing and Reset restore results.
- Dashboard links retain dates in Order oversight. Filters survive reload and Back/Forward. Undated orders stay out of dated results; date-only records no longer display an invented time.
- Dashboard cards keep their natural heights. Expanding daily figures leaves the neighboring card unchanged. Disclosure state survives filter updates, with clearer indicators, keyboard focus and touch targets.
- Update feedback respects reduced motion, and metric entrances do not replay on every keystroke. Workspace navigation removes its old global listeners before mounting again.
- All 21 page entries preload their actual module dependencies. Existing asset versions remain. A cold-load trace showed a 39-second font delivery delaying essential modules; font reading/compression itself took milliseconds. No artificial loading delay or font conversion was added.
- The newer shell-mounted event from the original project was preserved alongside the existing styling. Fixed 700ms/220ms display delays remain removed.
- The latest original maker-control binding changes and cache version 4 were merged without restoring artificial delays. Search, submission, reload, Clear search, empty results, reset, location, sorting, profile links and material filtering were checked in the browser.

## Current verification

- 52 logic checks passed in artifacts/frontend-logic-20261024.log. The 16 order/reporting cases were rerun with missing-date assertions and all passed in frontend-dates-logic-20261025.log.
- PHP fixtures passed. The backend run passed 43 HTTP checks, then its security parent hit the 120-second limit and cancelled the final subtest. The isolated security rerun passed all 11 checks in about 10 seconds with that same limit. All 45 unique HTTP checks therefore passed across runs; the original incomplete result is retained.
- Both new Admin browser scenarios passed in browser-admin-preload-20261025.log, 2.7 minutes total. They cover automatic totals, dates, Order links, reload/history, empty and reversed ranges, Reset, independent panel heights, disclosure persistence, mobile overflow, dark theme, keyboard use and reduced motion.
- Static asset checks passed after the preload changes.
- After the user closed unused applications and fully quit VS Code/Antigravity, the focused catalog check passed in browser-resume-catalog-20261025.log. The resumed batch then completed 30 of 31 scenarios in 17.2 minutes in browser-resumed-20261025.log. Its sole failure compared a captured innerText heading with the default textContent matcher, which treats the heading's explicit line break differently. The check now consistently uses innerText. Its corrected rerun passed in browser-static-corrected-20261025.log (39.7 seconds). The failing log, screenshot and trace are preserved.
- Together with the two Admin scenarios and the separate catalog check, all 34 unique browser scenarios have passed across four completed runs. This is not one clean 34-case run. Coverage includes connection updates/recovery, loading states, form readiness, dialogs/drawers/focus, reduced motion, seller operations, Admin reviews, registration/login, wishlist, bag merging, checkout, access guards, appearance, mobile navigation and retained archive/history workflows. Assertions and existing deadlines were retained.
- Five additional maker-control groups passed in maker-controls-20261025.log and maker-controls-20261025.json. This was a separate read-only browser check on the isolated testing origin, not five additional formal Playwright scenarios.
- Current post-change catalog measurements completed in artifacts/performance-local.json. Both viewports had no horizontal overflow or remaining loading placeholders. These are individual same-host Edge samples in fresh browser contexts with no network throttling; they are not production or public-tunnel benchmarks.

| Catalog viewport | Layout shift (CLS) | Largest contentful paint | Data ready |
| --- | ---: | ---: | ---: |
| Desktop 1280 × 800 | 0.00026 | 748 ms | 1532 ms |
| Mobile 375 × 667 | 0.00538 | 3840 ms | 3922 ms |

The earlier port-4183 refusal, cold-load failure, interrupted runs, traces and screenshots remain under their original artifact names. They are not relabeled as passes. Earlier stalls coincided with heavy memory paging on this 4 GB machine; they are not proof that every failure was environmental. Browser testing used optional port 4185; the default remains 4183. The user confirmed Copilot had stopped testing before Codex resumed the shared isolated database. Copilot's original server was not stopped by this chat. The resumed browser runs and their owned servers have finished.

Only APP_ENV=testing and bagoliya_test_db were used for mutation checks. No development database, credentials, deployment, commit or push was changed. These are same-host checks, not a public-network or independent-machine certification.

## Installation

The original XAMPP project remains unchanged by this chat. Filesystem access requests granted no additional permissions. The source changes are delivered as a reviewed patch package with a hash-checking installer; applying it to C:/xampp/htdocs/Bag_Oliya_Web still requires write access. The earlier packages remain historical snapshots; use the latest delivery named in the accompanying status report.

The installer rehearsal of the v2 delivery stopped at its read-only stage because the current Windows PowerShell execution policy disables scripts. The installer did not copy any files. That policy was left unchanged. The final package contains the same installer and manual-copy guidance; successful execution of this installer on this machine is not claimed. Archive and original-file hash verification are recorded separately in the accompanying delivery report.
