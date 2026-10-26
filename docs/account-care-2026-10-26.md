# Account recovery, review moderation, and delivery updates

## Password recovery

The sign-in page now links to `forgot-password.php`. An account holder enters their email, then contacts an administrator. Public feedback is identical for unknown, disabled, and active accounts.

In **Administration → Password recovery**, an administrator verifies the account holder's identity and generates a reset link. The link is shown only in the issuing response, expires after 30 minutes, and works once. Generating a replacement invalidates the previous link. Only the token hash is stored; the token travels in the URL fragment and the reset page removes that fragment before loading account data.

The account holder chooses a new password using the existing eye-icon controls. The reset signs that account out of earlier sessions, including sessions created before this upgrade. Normal password changes and administrator password edits also invalidate outstanding reset links. Recovery has its own abuse limits and does not consume sign-in attempts.

As requested, administrators issue links manually. This local site does not send recovery email automatically. No recovery messages were sent to anyone during implementation.

## Review moderation

**Administration → Review moderation** lists real customer reviews. Administrators can hide or restore a review with a 10–500 character reason. Each decision retains the original rating/text snapshot, administrator, reason, and timestamp.

Hidden reviews do not appear publicly or count toward public ratings. Their authors can see the reason and edit their feedback; editing does not restore public visibility. Only an administrator can restore a review. Account deletion is blocked when recovery or moderation history would otherwise be lost; disabling the account remains available.

## Delivery updates

The storefront bell and **My account → Notifications** open `notifications.php`. Actual changes to existing order items create private updates for their buyer when the item becomes Packed, Shipped, Delivered, or Cancelled. Existing seeded statuses do not create historical notifications. Duplicate transitions do not duplicate notices.

The inbox shows the latest 100 updates, links to the corresponding order, and saves read/unread status. Mark-all affects only the signed-in account. These are in-app notifications, with no external email, SMS, or push delivery.

## Data and verification

- Four tables were added through the non-destructive schema setup.
- All 14 pre-existing table content fingerprints matched immediately before and after setup. No development accounts, passwords, or order records were reset.
- Existing source versions were backed up in `artifacts/account-tools-backup-20261026-102138` before integration.
- Verification uses only `bagoliya_test_db` and a separately owned local PHP test origin. The maintained package runners are used because the older skill runner references missing schema/seed files.
- The 57 JavaScript unit checks, PHP fixtures, backend suites, and five focused browser scenarios passed. All 44 distinct browser scenarios passed across the full regression and corrected loading rerun. One initial loading measurement ran before CSS/fonts finished; its trace is retained, and all five loading tests passed after fixing test readiness. Details are in `artifacts/account-tools-2026-10-26/verification.txt`.
