/** Shared by the admin fill-from-Excel upload (server) and its in-browser file reader. */
/** Which column holds what, by header text (the admin Excel / CSV downloads use these headers). */
export const FIELDS = {
  reg: /^reg ?no/i, mobile: /^mobile/i, name: /^name$/i, email: /^e-?mail/i, dob: /^dob|date of birth/i, district: /^district/i, venue: /^coaching venue/i,
  g4app: /group 4 application/i, g4ht: /group 4 hall ticket/i, g2app: /group 2.*application/i, g2ht: /group 2.*hall ticket/i,
};
export const FILL_LABEL = { name: 'பெயர்', email: 'மின்னஞ்சல்', dob: 'பிறந்த தேதி', district: 'மாவட்டம்', venue: 'பயிற்சி இடம்', g4app: 'குரூப் 4 விண்ணப்ப எண்', g4ht: 'குரூப் 4 நுழைவுச் சீட்டு எண்', g2app: 'குரூப் 2/2A விண்ணப்ப எண்', g2ht: 'குரூப் 2/2A நுழைவுச் சீட்டு எண்' };
