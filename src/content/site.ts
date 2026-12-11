// Static copy carried over from the old site (see inventory doc).
// This is the single place to review/edit public copy.
export const SITE = {
  name: 'Polytechnic University of the Philippines',
  campus: 'Unisan Campus',
  motto: 'Tanglaw ng Bayan',
  mottoTranslation: 'Light of the Nation',
  established: 1987,
  email: 'unisan@pup.edu.ph',
  addressHome: 'Brgy. Kalilayan Ibaba, Unisan, Quezon',
  addressContact: 'Brgy. Ibabang Kalilayan Unisan, QUEZON',
  // NOTE: address is inconsistent in the old site — Home vs Contact.
  // Confirm which is correct before launch; do not guess.
  vision: 'A Leading Comprehensive Polytechnic University in Asia.',
  mission:
    'Advance an Inclusive, Equitable, and Globally Relevant Polytechnic Education Towards National Development.',
  history:
    'PUP Unisan was established in 1987, originally conceived by local officials as a contribution to the welfare of out-of-school youth in the area. It began as a vocational-technical school before growing into a full satellite campus of the Polytechnic University of the Philippines, now offering undergraduate degree programs to students across the Unisan area and neighboring towns.',
  about:
    'The Polytechnic University of the Philippines – Unisan Campus has served the youth of Unisan, Quezon since 1987, offering accessible, quality higher education rooted in PUP\u2019s mission of national development.',
  campusVideoId: 'pWxb2jucaRg',
  mapEmbedCid: '7610786277318027799',
} as const

export const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/programs', label: 'Academic Programs' },
  { to: '/announcements', label: 'Announcements' },
  { to: '/articles', label: 'Articles' },
  { to: '/students', label: 'Students' },
  { to: '/admission', label: 'Admissions' },
  { to: '/faculty', label: 'Faculty' },
  { to: '/contact', label: 'Contact' },
] as const
