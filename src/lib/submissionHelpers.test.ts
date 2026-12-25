import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContactEmailLinks,
  validateContactForm,
} from './submissionHelpers';

test('validateContactForm rejects empty or whitespace fields and invalid email addresses', () => {
  assert.equal(
    validateContactForm({
      name: '   ',
      email: 'reader@example.com',
      subject: 'Hello',
      message: 'Body text',
    }).ok,
    false
  );
  assert.equal(
    validateContactForm({
      name: 'Aarav',
      email: 'not-an-email',
      subject: 'Hello',
      message: 'Body text',
    }).ok,
    false
  );
  assert.equal(
    validateContactForm({
      name: 'Aarav',
      email: 'reader@example.com',
      subject: '   ',
      message: 'Body text',
    }).ok,
    false
  );
  assert.equal(
    validateContactForm({
      name: 'Aarav',
      email: 'reader@example.com',
      subject: 'Hello',
      message: '',
    }).ok,
    false
  );

  const valid = validateContactForm({
    name: ' Aarav Sharma ',
    email: ' aarav@example.com ',
    subject: ' Editorial Inquiry ',
    message: ' Question about Volume 1. ',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.deepEqual(valid.data, {
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      subject: 'Editorial Inquiry',
      message: 'Question about Volume 1.',
    });
  }
});

test('buildContactEmailLinks produces properly encoded Gmail compose and mailto fallback URLs', () => {
  const links = buildContactEmailLinks({
    recipientEmail: 'editor.aequivara@gmail.com',
    name: 'Meera & Co.',
    email: 'meera@law.edu',
    subject: 'Inquiry: Volume 1, Issue 2',
    message: 'Hello,\nI would like to ask about publication guidelines & timelines.',
  });

  const gmail = new URL(links.gmailUrl);
  assert.equal(gmail.origin, 'https://mail.google.com');
  assert.equal(gmail.pathname, '/mail/');
  assert.equal(gmail.searchParams.get('view'), 'cm');
  assert.equal(gmail.searchParams.get('fs'), '1');
  assert.equal(gmail.searchParams.get('to'), 'editor.aequivara@gmail.com');
  assert.equal(gmail.searchParams.get('su'), 'Inquiry: Volume 1, Issue 2');

  const body = gmail.searchParams.get('body') || '';
  assert.ok(body.includes('Full Name: Meera & Co.'));
  assert.ok(body.includes('Email Address: meera@law.edu'));
  assert.ok(body.includes('I would like to ask about publication guidelines & timelines.'));

  assert.ok(links.mailtoUrl.startsWith('mailto:editor.aequivara%40gmail.com?'));
  assert.ok(links.mailtoUrl.includes('subject=Inquiry%3A%20Volume%201%2C%20Issue%202'));
  assert.ok(links.mailtoUrl.includes(encodeURIComponent('Full Name: Meera & Co.')));
});

test('buildEditorialApplicationEmailLinks encodes official editorial subject, fields, and PDF CV reminder', async () => {
  const { EDITORIAL_BOARD_EMAIL_SUBJECT, buildEditorialApplicationEmailLinks } = await import(
    './submissionHelpers'
  );
  const links = buildEditorialApplicationEmailLinks({
    editorialEmail: 'editor.aequivara@gmail.com',
    applicantName: 'Dr. Kavya Rao',
    qualifications: 'Ph.D. in Law, LL.M.',
    specialization: 'Public International Law',
    desiredPosition: 'Associate Editor',
    institution: 'National Law University, Delhi',
    contactEmail: 'kavya.rao@nludelhi.ac.in',
  });

  assert.equal(
    EDITORIAL_BOARD_EMAIL_SUBJECT,
    'Editorial Board Application – Aequivara International Law Review'
  );
  const gmail = new URL(links.gmailUrl);
  assert.equal(gmail.searchParams.get('to'), 'editor.aequivara@gmail.com');
  assert.equal(gmail.searchParams.get('su'), EDITORIAL_BOARD_EMAIL_SUBJECT);
  const body = gmail.searchParams.get('body') || '';
  assert.ok(body.includes('Dr. Kavya Rao'));
  assert.ok(body.includes('Ph.D. in Law, LL.M.'));
  assert.ok(body.includes('Public International Law'));
  assert.ok(body.includes('Associate Editor'));
  assert.ok(body.includes('PDF format'));
  assert.ok(links.mailtoUrl.startsWith('mailto:editor.aequivara%40gmail.com?'));
});
