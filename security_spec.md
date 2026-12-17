# JurisNova Workspace Security Specification

## 1. Core Security Invariants
- **Strict Tenant Isolation**: Every document under `users/{uid}` and its subcollections (`folders`, `files`, `notes`, `teamMembers`) is strictly private to `request.auth != null && request.auth.uid == uid`. Cross-UID reads, queries, updates, or deletes are denied by default.
- **No Client Role Escalation**:
  - `users/{uid}` strictly whitelists `['uid', 'displayName', 'email', 'plan', 'createdAt', 'updatedAt']` and forbids any client-supplied `role`, `isAdmin`, or `permissions` shadow attribute. `plan` is locked to `'free'` on creation and immutable on client update.
  - `users/{uid}/teamMembers/{memberId}` forbids assigning `role == 'Owner'` or `role == 'Admin'` from client writes (`role in ['Editor', 'Viewer']`), forbids self-invitation (`email == request.auth.token.email`), and forces new invitations to start with `status == 'pending'`.
- **No Orphaned Metadata Without Storage**:
  - `users/{uid}/files/{fileId}` requires a positive integer `size` (`<= 10 MB`) and an `https://` `downloadURL` produced by Firebase Storage. Binary upload failures never create metadata documents.
- **Immutable Audit Fields**: `uid`, `createdAt`, `invitedAt`, and `originalName` / `mimeType` / `size` are immutable once created.

## 2. Attack Vectors Tested
1. Unauthenticated read/write to `users/{uid}` or any subcollection -> Denied (`request.auth == null`).
2. User B reading/writing `users/{userA_uid}/files`, `notes`, `folders`, or `teamMembers` -> Denied (`auth.uid != uid`).
3. Client forging `role: "Owner"` or `role: "Admin"` on `users/{uid}` or `teamMembers/{id}` -> Denied.
4. Client attempting self-invitation (`email === auth.token.email`) or forging `status: "active"` on creation -> Denied.
5. Client writing fake file metadata without a valid `https://` `downloadURL` or with `size <= 0` / `size > 10MB` -> Denied.
6. Client injecting extra fields (`hasOnly` bypass attempt) -> Denied.
7. Storage upload from unauthenticated user, cross-UID path, oversized binary (`> 10MB`), or disallowed executable MIME -> Denied in `storage.rules`.
