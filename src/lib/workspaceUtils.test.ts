import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeWorkspaceStats,
  countWordsAndChars,
  filterAndSortFiles,
  filterNotes,
  formatFileSize,
  isDuplicateFolderName,
  MAX_WORKSPACE_FILE_SIZE_BYTES,
  validateTeamMemberInput,
  validateUploadFile,
} from './workspaceUtils';
import type {
  WorkspaceFile,
  WorkspaceFolder,
  WorkspaceNote,
  WorkspaceTeamMember,
} from './workspaceTypes';

test('validateUploadFile accepts valid PDF/DOCX/Image and rejects empty, oversized, or executable files', () => {
  const okPdf = validateUploadFile({
    name: 'constitutional-review.pdf',
    type: 'application/pdf',
    size: 2048,
  });
  assert.equal(okPdf.ok, true);
  if (okPdf.ok) {
    assert.equal(okPdf.fileType, 'PDF');
  }

  const empty = validateUploadFile({ name: 'empty.txt', type: 'text/plain', size: 0 });
  assert.equal(empty.ok, false);

  const oversized = validateUploadFile({
    name: 'giant.pdf',
    type: 'application/pdf',
    size: MAX_WORKSPACE_FILE_SIZE_BYTES + 1,
  });
  assert.equal(oversized.ok, false);

  const exe = validateUploadFile({
    name: 'payload.exe',
    type: 'application/x-msdownload',
    size: 512,
  });
  assert.equal(exe.ok, false);
});

test('formatFileSize and countWordsAndChars calculate accurately', () => {
  assert.equal(formatFileSize(0), '0 B');
  assert.equal(formatFileSize(500), '500 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.00 MB');

  assert.deepEqual(countWordsAndChars('Article 21   guarantees liberty.\n'), {
    words: 4,
    chars: 33,
  });
});

test('isDuplicateFolderName performs case-insensitive trimmed collision detection', () => {
  const folders: WorkspaceFolder[] = [
    { id: 'f1', name: 'Constitutional Briefs', description: '', color: 'navy', createdAt: null, updatedAt: null },
  ];
  assert.equal(isDuplicateFolderName('  constitutional briefs ', folders), true);
  assert.equal(isDuplicateFolderName('constitutional briefs', folders, 'f1'), false);
  assert.equal(isDuplicateFolderName('Tax Research', folders), false);
});

test('validateTeamMemberInput blocks self-invite, duplicate emails, and Owner/Admin escalation', () => {
  const existing: WorkspaceTeamMember[] = [
    {
      id: 'm1',
      name: 'Existing Editor',
      email: 'editor@jurisnova.org',
      role: 'Editor',
      status: 'pending',
      invitedAt: null,
      updatedAt: null,
    },
  ];

  const selfInvite = validateTeamMemberInput(
    { name: 'Self', email: 'author@example.com', role: 'Editor' },
    'author@example.com',
    existing
  );
  assert.equal(selfInvite.ok, false);

  const ownerEscalation = validateTeamMemberInput(
    { name: 'Sneaky', email: 'other@example.com', role: 'Owner' },
    'author@example.com',
    existing
  );
  assert.equal(ownerEscalation.ok, false);

  const adminEscalation = validateTeamMemberInput(
    { name: 'Sneaky Admin', email: 'other@example.com', role: 'Admin' },
    'author@example.com',
    existing
  );
  assert.equal(adminEscalation.ok, false);

  const duplicate = validateTeamMemberInput(
    { name: 'Dup', email: 'EDITOR@jurisnova.org', role: 'Viewer' },
    'author@example.com',
    existing
  );
  assert.equal(duplicate.ok, false);

  const valid = validateTeamMemberInput(
    { name: 'Dr. Rao', email: 'rao@law.edu', role: 'Editor' },
    'author@example.com',
    existing
  );
  assert.equal(valid.ok, true);
});

test('filterAndSortFiles, filterNotes, and computeWorkspaceStats derive exact totals', () => {
  const folders: WorkspaceFolder[] = [
    { id: 'f1', name: 'Drafts', description: '', color: 'navy', createdAt: new Date(1000), updatedAt: null },
  ];
  const files: WorkspaceFile[] = [
    {
      id: 'file1',
      name: 'Alpha.pdf',
      originalName: 'Alpha.pdf',
      fileType: 'PDF',
      mimeType: 'application/pdf',
      size: 1000,
      folderId: 'f1',
      downloadURL: 'https://example.com/a.pdf',
      storagePath: 'users/u/files/a.pdf',
      createdAt: new Date(1000),
      updatedAt: null,
    },
    {
      id: 'file2',
      name: 'Beta.png',
      originalName: 'Beta.png',
      fileType: 'Image',
      mimeType: 'image/png',
      size: 4000,
      folderId: null,
      downloadURL: 'https://example.com/b.png',
      storagePath: 'users/u/files/b.png',
      createdAt: new Date(2000),
      updatedAt: null,
    },
  ];
  const notes: WorkspaceNote[] = [
    {
      id: 'n1',
      title: 'Unpinned Recent',
      content: 'body',
      color: 'ivory',
      isPinned: false,
      folderId: null,
      createdAt: new Date(3000),
      updatedAt: new Date(3000),
    },
    {
      id: 'n2',
      title: 'Pinned Older',
      content: 'body',
      color: 'amber',
      isPinned: true,
      folderId: 'f1',
      createdAt: new Date(1000),
      updatedAt: new Date(1000),
    },
  ];
  const members: WorkspaceTeamMember[] = [
    {
      id: 'm1',
      name: 'Colleague',
      email: 'c@law.edu',
      role: 'Viewer',
      status: 'pending',
      invitedAt: null,
      updatedAt: null,
    },
  ];

  const sortedBySize = filterAndSortFiles(files, { sort: 'size' });
  assert.equal(sortedBySize[0].id, 'file2');

  const sortedNotes = filterNotes(notes, {});
  assert.equal(sortedNotes[0].id, 'n2');

  const stats = computeWorkspaceStats({ folders, files, notes, members });
  assert.equal(stats.totalFiles, 2);
  assert.equal(stats.totalFolders, 1);
  assert.equal(stats.totalBytesUsed, 5000);
  assert.equal(stats.pinnedNotes, 1);
  assert.equal(stats.pendingInvitations, 1);
  assert.equal(stats.fileCountByFolder['f1'], 1);
});
