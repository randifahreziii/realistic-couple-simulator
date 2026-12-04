# Security Specification: Realistic Couple Simulator

## 1. Data Invariants
1. **Owner-Only User Profile (`/users/{userId}`)**: Only the authenticated, email-verified user matching `userId` can read or write their profile. `uid` and `createdAt` are immutable. Once `coupleId` is non-empty and the couple room is `active`, a user cannot overwrite `coupleId` or `partnerUid` to pair with someone else (anti-selingkuh lock).
2. **Lookup-Only Pair Codes (`/pairCodes/{code}`)**: Contains no PII. `list` queries are forbidden to prevent scraping. `get` is permitted for verified users to look up an exact code. Once `isPaired == true`, it cannot be re-paired while the active couple exists.
3. **Couple Room Membership (`/couples/{coupleId}`)**: Only `userA` and `userB` (where `userA != userB`) can `get`, `list` (enforced via `resource.data.userA == request.auth.uid || resource.data.userB == request.auth.uid`), or `update` the couple room. Terminal state `'broken'` locks all future updates.
4. **Master Gate on Subcollections (`/couples/{coupleId}/members|messages|events`)**: Every read/write verifies membership on the parent `/couples/{coupleId}` document via `get()`. Messages require `senderUid == request.auth.uid` and cannot be modified. Events require `fromUid == request.auth.uid` on create and `toUid == request.auth.uid` (or `fromUid`) on status resolution.
5. **Server Timestamps & Bounded Strings**: Every `createdAt` / `updatedAt` equals `request.time`. Every string field has strict `.size()` bounds.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/uid1`.
2. Verified user A reading `/users/uidB` (PII isolation).
3. Creating `/users/uidA` with `uid: "uidB"` (identity spoofing).
4. Creating `/users/uidA` with shadow field `isAdmin: true` (shadow field injection).
5. Updating `/users/uidA` with client-forged `createdAt` or modified `uid` (immortal field tampering).
6. Listing `/pairCodes` collection (scraping prevention).
7. Pairing `/pairCodes/CODE1` when `isPaired` is already `true` (anti-selingkuh bypass).
8. Creating `/couples/c1` with `userA == userB` or `status: "broken"` on create.
9. Non-member user C reading or updating `/couples/c1`.
10. Updating `/couples/c1` after `status == "broken"` (terminal state lock bypass).
11. Sending `/couples/c1/messages/m1` with `senderUid` set to partner's UID (impersonation) or 10KB text string (resource poisoning).
12. Updating `/couples/c1/events/e1` to change `amount` or `fromUid` during status resolution.
