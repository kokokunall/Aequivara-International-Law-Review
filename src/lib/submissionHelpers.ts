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
