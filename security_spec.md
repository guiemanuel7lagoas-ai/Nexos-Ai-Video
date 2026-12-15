# Security Specification — NEXOS VIDEO AI (Phase 1)

## 1. Data Invariants
1. **User Profile Isolation**: `/users/{userId}` contains user PII (`email`) and personal usage counters; only the authenticated, email-verified user with `request.auth.uid == userId` may `get`, `create`, or `update` their document. `list` and `delete` are denied.
2. **Project Ownership**: Every document in `/projects/{projectId}` must carry `ownerId == request.auth.uid` on creation, and `ownerId` and `createdAt` are immutable thereafter. Only the owner may `get`, `list` (enforced via `existing().ownerId == request.auth.uid`), `update`, or `delete`.
3. **Scene Relational Integrity (Master Gate)**: Every document in `/projects/{projectId}/scenes/{sceneId}` must belong to an existing parent project whose `ownerId == request.auth.uid`, must match `incoming().projectId == projectId`, and must set `ownerId == request.auth.uid`. Editing or deleting one scene never mutates sibling scenes unless explicitly batched.
4. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on updates with `createdAt` unchanged.
5. **Path & Payload Bounds**: All document IDs (`userId`, `projectId`, `sceneId`) are validated against `^[a-zA-Z0-9_\-]+$` (max 128 chars), and all strings/lists enforce explicit upper bounds.

## 2. Dirty Dozen Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated read/write** on `/projects/proj_1` -> Denied (`isSignedIn()` fails).
2. **Unverified email write** (`email_verified: false`) on `/projects/proj_1` -> Denied (`isEmailVerified()` fails).
3. **Cross-user profile read (`get`)** by User B on `/users/userA` -> Denied (`request.auth.uid == userId` fails).
4. **Profile collection scraping (`list`)** on `/users` -> Denied (`allow list: if false`).
5. **Owner spoofing on project create** (`ownerId: "victim_uid"` while authenticated as attacker) -> Denied (`data.ownerId == request.auth.uid`).
6. **Shadow/ghost field injection on project create** (`{ ..., isAdmin: true }`) -> Denied (`data.keys().hasOnly(...)`).
7. **Shadow field injection on project update** (`affectedKeys` includes `ownerId` or `unknownField`) -> Denied (`affectedKeys().hasOnly(...)`).
8. **Type/value poisoning on update** (`targetDurationSec: "not-a-number"` or 5000) -> Denied (`isValidProject` fails).
9. **Path ID poisoning** (`/projects/../../../etc/passwd` or 500-char ID) -> Denied (`isValidId` fails).
10. **Forged client timestamp** (`createdAt: Timestamp(2020-01-01)`) -> Denied (`incoming().createdAt == request.time`).
11. **Orphaned scene creation** under non-existent or another user's `/projects/otherProj/scenes/s1` -> Denied (`get(parent).data.ownerId == request.auth.uid`).
12. **Unscoped project list query** (`collection('projects')` without `where('ownerId', '==', uid)`) -> Denied (`existing().ownerId == request.auth.uid`).
