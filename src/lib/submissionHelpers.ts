export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export const EMAIL_SUBMISSION_SUBJECT =
  'Manuscript Submission – Aequivara International Law Review';

export function buildManuscriptEmailLinks(params: {
  editorialEmail: string;
  authorName?: string;
  paperTitle?: string;
  researchArea?: string;
  contactEmail?: string;
}): { gmailUrl: string; mailtoUrl: string } {
  const {
    editorialEmail,
    authorName = '',
    paperTitle = '',
    researchArea = '',
    contactEmail = '',
  } = params;

  const bodyLines = [
    'Dear Editorial Team,',
    '',
    'Please find my completed manuscript attached for submission to Aequivara International Law Review.',
    '',
    `Author Name: ${authorName.trim() || '[Enter your full name]'}`,
    `Manuscript Title: ${paperTitle.trim() || '[Enter your manuscript title]'}`,
    `Research Area: ${researchArea.trim() || '[Enter your research area]'}`,
    `Contact Email: ${contactEmail.trim() || '[Enter your contact email]'}`,
    'Short Submission Message: [Write a brief note about your manuscript]',
    '',
    'Note: I have attached my completed manuscript file to this email.',
    '',
    'Regards,',
    authorName.trim() || '[Your Name]',
  ];

  const body = bodyLines.join('\n');
  const encodedTo = encodeURIComponent(editorialEmail);
  const encodedSubject = encodeURIComponent(EMAIL_SUBMISSION_SUBJECT);
  const encodedBody = encodeURIComponent(body);

  return {
    gmailUrl: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodedTo}&su=${encodedSubject}&body=${encodedBody}`,
    mailtoUrl: `mailto:${encodedTo}?subject=${encodedSubject}&body=${encodedBody}`,
  };
}

export interface ContactFormInput {
  name: string;
  email: string;
  subject: string;
  message: string;
}

const SIMPLE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateContactForm(
  input: ContactFormInput
): { ok: true; data: ContactFormInput } | { ok: false; error: string } {
  const name = (input.name || '').trim();
  const email = (input.email || '').trim();
  const subject = (input.subject || '').trim();
  const message = (input.message || '').trim();

  if (!name) {
    return { ok: false, error: 'Please enter your full name.' };
  }
  if (!email || !SIMPLE_EMAIL_PATTERN.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (!subject) {
    return { ok: false, error: 'Please enter a subject for your message.' };
  }
  if (!message) {
    return { ok: false, error: 'Please enter your message before opening email.' };
  }

  return { ok: true, data: { name, email, subject, message } };
}

export function buildContactEmailLinks(
  params: ContactFormInput & { recipientEmail: string }
): { gmailUrl: string; mailtoUrl: string; subject: string; body: string } {
  const recipientEmail = (params.recipientEmail || '').trim();
  const name = (params.name || '').trim();
  const email = (params.email || '').trim();
  const subject = (params.subject || '').trim();
  const message = (params.message || '').trim();

  const bodyLines = [
    'Dear Aequivara International Law Review Editorial Office,',
    '',
    `Full Name: ${name}`,
    `Email Address: ${email}`,
    '',
    'Message:',
    message,
    '',
    'Regards,',
    name,
  ];

  const body = bodyLines.join('\n');
  const encodedTo = encodeURIComponent(recipientEmail);
  const encodedSubject = encodeURIComponent(subject);
  const encodedBody = encodeURIComponent(body);

  return {
    gmailUrl: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodedTo}&su=${encodedSubject}&body=${encodedBody}`,
    mailtoUrl: `mailto:${encodedTo}?subject=${encodedSubject}&body=${encodedBody}`,
    subject,
    body,
  };
}

export const EDITORIAL_BOARD_EMAIL_SUBJECT =
  'Editorial Board Application – Aequivara International Law Review';

export function buildEditorialApplicationEmailLinks(params: {
  editorialEmail: string;
  applicantName?: string;
  qualifications?: string;
  specialization?: string;
  desiredPosition?: string;
  institution?: string;
  contactEmail?: string;
}): { gmailUrl: string; mailtoUrl: string; subject: string; body: string } {
  const editorialEmail = (params.editorialEmail || '').trim();
  const applicantName = (params.applicantName || '').trim();
  const qualifications = (params.qualifications || '').trim();
  const specialization = (params.specialization || '').trim();
  const desiredPosition = (params.desiredPosition || '').trim();
  const institution = (params.institution || '').trim();
  const contactEmail = (params.contactEmail || '').trim();

  const bodyLines = [
    'Dear Editorial Team,',
    '',
    'I am submitting my application and curriculum vitae for consideration to join the Editorial Board of Aequivara International Law Review.',
    '',
    `Full Name: ${applicantName || '[Enter your full name]'}`,
    `Desired Editorial Position: ${desiredPosition || '[e.g., Editor-in-Chief, Managing Editor, Associate Editor, Assistant Editor, Editorial Board Member, Legal Research Editor, Academic Reviewer]'}`,
    `Academic Qualifications: ${qualifications || '[Enter your highest qualifications, e.g., Ph.D. in Law, LL.M.]'}`,
    `University / Institution: ${institution || '[Enter your university or institution]'}`,
    `Area of Legal Specialization: ${specialization || '[Enter your area of legal specialization]'}`,
    `Professional Email: ${contactEmail || '[Enter your professional email address]'}`,
    '',
    'Important Reminder: Please attach your professional CV / Resume in PDF format to this email before sending.',
    '',
    'I look forward to your review.',
    '',
    'Regards,',
    applicantName || '[Your Name]',
  ];

  const body = bodyLines.join('\n');
  const encodedTo = encodeURIComponent(editorialEmail);
  const encodedSubject = encodeURIComponent(EDITORIAL_BOARD_EMAIL_SUBJECT);
  const encodedBody = encodeURIComponent(body);

  return {
    gmailUrl: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodedTo}&su=${encodedSubject}&body=${encodedBody}`,
    mailtoUrl: `mailto:${encodedTo}?subject=${encodedSubject}&body=${encodedBody}`,
    subject: EDITORIAL_BOARD_EMAIL_SUBJECT,
    body,
  };
}
