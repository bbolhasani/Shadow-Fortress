# Security Specification — دژ سایه‌ها (Firestore Rules TDD)

## Data Invariants
1. **Default Deny**: All unmatched paths deny read and write (`allow read, write: if false`).
2. **Owner Isolation (`/users/{userId}`)**: A player can only read, create, or update their own document (`request.auth.uid == userId`), and must have a verified email (`request.auth.token.email_verified == true`). No `list` or `delete` allowed on `/users`.
3. **Zero PII**: Neither `/users/{userId}` nor `/leaderboard/{userId}` stores email, phone, or address fields.
4. **Immutable Identity & Timestamps**: `uid` must equal `request.auth.uid` and `userId`, and cannot change on update. `createdAt` must equal `request.time` on create and cannot change on update. `updatedAt` must equal `request.time` on create and update.
5. **Bounded Arrays & Numbers**:
   - `unlockedHeroes`: list, `size() >= 1 && size() <= 8`, first element is string, `hasOnly(validHeroIds)`.
   - `topScores`: list, `size() <= 5`.
   - `claimedQuests`: list, `size() <= 10`.
   - `claimedAchievements`: list, `size() <= 20`.
   - `walletCoins`, `bestScore`, `totalKills`, `totalRuns`: non-negative integers within strict caps.
6. **Public Leaderboard (`/leaderboard/{userId}`)**:
   - Anyone signed in or viewing the app can read non-PII leaderboard rows (`bestScore >= 0`).
   - Only the owning verified user (`request.auth.uid == userId`) can create or update their own row, and `bestScore` can only stay equal or increase on update.

## Dirty Dozen Payloads (Must All Return `PERMISSION_DENIED`)
1. **Cross-user profile read**: User B attempts `get /users/userA`.
2. **Profile list scraping**: User B attempts `list /users`.
3. **Unverified email write**: User with `email_verified: false` writes `/users/userA`.
4. **UID spoofing on create**: User A creates `/users/userA` with `{ uid: "userB", ... }`.
5. **Shadow/ghost field injection**: User A updates `/users/userA` adding `{ isAdmin: true }`.
6. **Client-forged timestamp**: User A creates `/users/userA` with `createdAt: "2020-01-01T00:00:00Z"`.
7. **Immutable field tampering**: User A updates `/users/userA` changing `createdAt` or `uid`.
8. **Negative/overflow walletCoins**: User A sets `walletCoins: -500` or `walletCoins: 999999999`.
9. **Unbounded unlockedHeroes array**: User A writes 25 items into `unlockedHeroes`.
10. **Oversized displayName / ID poisoning**: User A uses a 300-character doc ID or 200-char `displayName`.
11. **Leaderboard hijack**: User B updates `/leaderboard/userA`.
12. **Leaderboard score regression / invalid heroId**: User A updates `/leaderboard/userA` with `bestScore` lower than existing or `heroId: "godmode"`.
