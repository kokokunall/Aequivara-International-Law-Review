# JurisNova Workspace & Founder Governance Security Specification

## 1. Core Security Invariants
- **Exclusive Founder Verification (`isFounder()`)**:
  - Requires `request.auth != null`, `request.auth.token.email_verified == true`, `request.auth.token.founder == true`, and `request.auth.token.email.lower() == 'kunal2005singhh@gmail.com'`.
  - Custom claim `founder: true` is assigned exclusively by server-side Firebase Admin SDK (`scripts/provision-founder.ts` via ADC or `/api/founder/admin/bootstrap-claim` with `FOUNDER_CONSOLE_PASSWORD`).
- **Strict Tenant Isolation (`users/{uid}`)**:
  - Personal workspace subcollections (`users/{uid}/folders`, `files`, `notes`, `teamMembers`) remain strictly scoped to `request.auth.uid == uid`. Cross-UID client access is denied.
- **No Client Role Escalation**:
  - `admins/{uid}` and `auditLogs/{logId}` deny ALL client writes (`allow write: if false;`).
  - `userGovernance/{uid}` allows read by the account owner or Founder and denies ALL client writes (`allow write: if false;`), so users can never elevate themselves to `founder` or `managing_editor`.
  - `users/{uid}` strictly whitelists `['uid', 'displayName', 'email', 'plan', 'createdAt', 'updatedAt']` on client writes; `plan` is locked to `'free'`.
  - `users/{uid}/teamMembers/{memberId}` forbids assigning `Owner` or `Admin` roles and forbids self-invitation.
  - Top-level `teamMembers/{memberId}` allows Founder writes only for subordinate editorial roles (`Managing Editor`, `Section Editor`, `Peer Reviewer`, `Editorial Assistant`) and blocks the Founder email.
- **Publication & Manuscript Integrity**:
  - `articles/{articleId}` permits public read only when `status == 'published'` (or Founder); writes are restricted strictly to `isFounder()`.
  - `platformSettings/{settingId}` allows public read of published site configuration and restricts writes strictly to `isFounder()`.
  - `manuscripts/{manuscriptId}` permits authenticated authors to read/create/revise only their own `authorUid` records while restricting status decisions (`accepted`, `rejected`, `published`) and deletion to `isFounder()`.

## 2. Attack Vectors Tested
1. Unauthenticated read/write to `users/{uid}`, `admins`, `userGovernance`, `manuscripts`, `auditLogs` -> Denied.
2. User B reading/writing `users/{userA_uid}/files`, `notes`, `folders`, or `teamMembers` -> Denied (`auth.uid != uid`).
3. Non-founder claiming `founder: true` or forged role inside `users/{uid}`, `userGovernance/{uid}`, or `admins/{uid}` -> Denied.
4. Client writing to `auditLogs` or modifying `admins` -> Denied (`allow write: if false;`).
5. Client attempting to assign `Founder` or `Owner` inside `teamMembers` -> Denied.
6. Storage upload from unauthenticated user, cross-UID path, oversized binary (`> 10MB`), or disallowed MIME -> Denied in `storage.rules`.
