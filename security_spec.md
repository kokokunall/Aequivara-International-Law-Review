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
  - `teamInvitations/{invitationId}` restricts read (`get`, `list`) strictly to `ownerUid == request.auth.uid`, the matching authenticated `inviteeEmail == request.auth.token.email.lower()`, or `isFounder()`; enforces immutable `ownerUid`, `inviteeEmail`, `token`, `role`, `expiresAt`, `createdAt`; restricts invitee updates to `pending -> accepted/rejected` (requiring `request.time < expiresAt` and `acceptedByUid == request.auth.uid`); and never opens owner's private `files`/`notes` to invitees.
  - Top-level `teamMembers/{memberId}` allows Founder writes only for subordinate editorial roles (`Managing Editor`, `Section Editor`, `Peer Reviewer`, `Editorial Assistant`) and blocks the Founder email.
- **Publication, Editorial Onboarding & Manuscript Integrity**:
  - `articles/{articleId}` permits public read only when `status == 'published'` (or Founder); writes are restricted strictly to `isFounder()`.
  - `platformSettings/{settingId}` allows public read of published site configuration and restricts writes strictly to `isFounder()`.
  - `manuscripts/{manuscriptId}` permits authenticated authors to read/create/save `draft` records or submit/revise their own `authorUid` manuscripts (requiring `declarationOfOriginality == true` and non-empty `manuscriptContent` on submission), permits active Editors (`isActiveEditor()`) to read/review ONLY manuscripts where `assignedEditorUid == request.auth.uid` (without publishing/rejecting), and restricts `accept`, `reject`, `publish`, and `delete` to `isFounder()`.
  - `manuscripts/{manuscriptId}/internalNotes/{noteId}` isolates confidential review comments exclusively to `isFounder()` and the assigned active Editor — authors can NEVER read internal editorial notes.
  - `editorApplications/{applicationId}` permits applicants to save `draft` structured CV applications or submit `pending` applications (without requiring `cvPath` or allowing `assignedRole`) and respond when `additional_info_required`; only `isFounder()` may accept/reject/request info, `internalNotes` are Founder-only, and `allow delete: if false;` preserves rejected applications permanently.
  - `notifications/{notificationId}` restricts read and mark-as-read (`read == true` only) to `recipientUid == request.auth.uid` or `isFounder()`.

## 2. Attack Vectors Tested
1. Unauthenticated read/write to `users/{uid}`, `admins`, `userGovernance`, `manuscripts`, `editorApplications`, `notifications`, `auditLogs`, `teamInvitations` -> Denied.
2. User B reading/writing `users/{userA_uid}/files`, `notes`, `folders`, or `teamMembers` -> Denied (`auth.uid != uid`).
3. Non-founder claiming `founder: true` or forged role inside `users/{uid}`, `userGovernance/{uid}`, or `admins/{uid}` -> Denied.
4. Client writing to `auditLogs` or modifying `admins` -> Denied (`allow write: if false;`).
5. Client attempting to assign `Founder` or `Owner` inside `teamMembers` or approve their own `editorApplications` -> Denied.
6. Authors attempting to read `manuscripts/{id}/internalNotes` or unassigned Editors attempting to read `manuscripts` -> Denied.
7. Storage upload from unauthenticated user, cross-UID path (`users/{uid}/files/{fileId}/{fileName}`), oversized binary (`> 10MB` workspace/CV, `> 15MB` manuscript), or disallowed MIME -> Denied in `storage.rules`.
8. Third-party user C reading or accepting a `teamInvitations/{id}` addressed to User B -> Denied (`inviteeEmail != auth.token.email.lower()`).
9. Invitee modifying `role`, `token`, `ownerUid`, or accepting an expired/revoked invitation -> Denied (`request.time < resource.data.expiresAt` & immutable fields check).
10. Owner attempting to self-invite or bypass `teamInvitations` status/field whitelist -> Denied.
