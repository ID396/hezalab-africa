/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Locale } from '../types';

export const SUPPORTED_LOCALES: Array<{
  code: Locale;
  label: string;
  nativeLabel: string;
  curriculumRole: string;
}> = [
  { code: 'en', label: 'English', nativeLabel: 'English', curriculumRole: 'Primary STEM instruction (REB S1–S6)' },
  { code: 'rw', label: 'Kinyarwanda', nativeLabel: 'Ikinyarwanda', curriculumRole: 'National language & guardian/community bridge' },
  { code: 'fr', label: 'French', nativeLabel: 'Français', curriculumRole: 'Official language & bilingual STEM glossary' },
  { code: 'sw', label: 'Kiswahili', nativeLabel: 'Kiswahili', curriculumRole: 'Regional EAC & Rwanda official language' }
];

const MESSAGES: Record<Locale, Record<string, string>> = {
  en: {
    skipToContent: 'Skip to main content',
    navOverview: 'Overview',
    navVirtualLab: 'Virtual Lab',
    navHezaAi: 'Heza AI',
    navExperiments: 'Experiments',
    navImmersive: 'VR & AR',
    navOffline: 'Offline',
    navTrust: 'Safety & Privacy',
    signIn: 'Sign in',
    signOut: 'Sign out',
    heroBadge: 'Pan-African EdTech · REB Curriculum Aligned',
    heroTitlePrefix: 'Every Student Deserves a',
    heroTitleHighlight: 'Laboratory.',
    heroSubtitle:
      'Bringing accessible, practical science education to every African classroom through interactive physics, chemistry, and biology simulations designed for low-bandwidth schools.',
    exploreLab: 'Explore Virtual Lab',
    discoverHezaLab: 'Discover HezaLab',
    footerPrivacyLink: 'Safety, Accessibility & Privacy Policy',
    accessibilityMenu: 'Accessibility & Language',
    highContrast: 'High Contrast',
    largeText: 'Large Text',
    reducedMotion: 'Reduced Motion',
    lowBandwidth: 'Low-Bandwidth Mode',
    safetyDisclaimerTitle: 'Educational Simulation & Physical Lab Safety Disclaimer',
    dataExportTitle: 'Export My Data (JSON)',
    deleteAccountTitle: 'Delete My Account'
  },
  rw: {
    skipToContent: 'Simbukira ku biri mu rubuga',
    navOverview: 'Incamake',
    navVirtualLab: 'Laboratwari',
    navHezaAi: 'Heza AI',
    navExperiments: 'Ubushakashatsi',
    navImmersive: 'VR & AR',
    navOffline: 'Nta Murandasi',
    navTrust: 'Umutekano n’Ibanga',
    signIn: 'Injira',
    signOut: 'Sohoka',
    heroBadge: 'Ikoranabuhanga mu Burezi · Bihuye na gahunda ya REB',
    heroTitlePrefix: 'Buri Munyeshuri Akwiye',
    heroTitleHighlight: 'Laboratwari.',
    heroSubtitle:
      'Kugeza isomo ry’ubumenyi mu ngiro ku banyeshuri bose muri Afurika binyuze mu masomo ya fiziki, shimi n’ibinyabuzima akora no mu gihe umuyoboro wa interineti ari muke.',
    exploreLab: 'Fungura Laboratwari',
    discoverHezaLab: 'Menya HezaLab',
    footerPrivacyLink: 'Umutekano, Uburenganzira n’Ibanga ry’Amakuru',
    accessibilityMenu: 'Ubufasha n’Ururimi',
    highContrast: 'Ibara Rigaragara Cyane',
    largeText: 'Inyandiko Nini',
    reducedMotion: 'Kugabanya Ibihinduka',
    lowBandwidth: 'Uburyo bwa Interineti Nke',
    safetyDisclaimerTitle: 'Itangazo ry’Umutekano mu Masomo ya Laboratwari',
    dataExportTitle: 'Kuramo Amakuru Yanjye (JSON)',
    deleteAccountTitle: 'Siba Konti Yanjye'
  },
  fr: {
    skipToContent: 'Aller au contenu principal',
    navOverview: 'Accueil',
    navVirtualLab: 'Labo Virtuel',
    navHezaAi: 'Heza AI',
    navExperiments: 'Expériences',
    navImmersive: 'VR & AR',
    navOffline: 'Hors ligne',
    navTrust: 'Sécurité & Confidentialité',
    signIn: 'Connexion',
    signOut: 'Déconnexion',
    heroBadge: 'EdTech Panafricaine · Aligné sur le programme REB',
    heroTitlePrefix: 'Chaque Élève Mérite un',
    heroTitleHighlight: 'Laboratoire.',
    heroSubtitle:
      'Apporter la pratique scientifique dans chaque classe grâce à des simulations interactives de physique, chimie et biologie optimisées pour les connexions à faible débit.',
    exploreLab: 'Explorer le Labo Virtuel',
    discoverHezaLab: 'Découvrir HezaLab',
    footerPrivacyLink: 'Politique de sécurité, accessibilité et confidentialité',
    accessibilityMenu: 'Accessibilité et Langue',
    highContrast: 'Contraste Élevé',
    largeText: 'Grand Texte',
    reducedMotion: 'Mouvement Réduit',
    lowBandwidth: 'Mode Faible Débit',
    safetyDisclaimerTitle: 'Avertissement sur les simulations éducatives et la sécurité au laboratoire',
    dataExportTitle: 'Exporter mes données (JSON)',
    deleteAccountTitle: 'Supprimer mon compte'
  },
  sw: {
    skipToContent: 'Ruka hadi maudhui makuu',
    navOverview: 'Muhtasari',
    navVirtualLab: 'Maabara Pepe',
    navHezaAi: 'Heza AI',
    navExperiments: 'Majaribio',
    navImmersive: 'VR & AR',
    navOffline: 'Nje ya Mtandao',
    navTrust: 'Usalama na Faragha',
    signIn: 'Ingia',
    signOut: 'Ondoka',
    heroBadge: 'EdTech ya Afrika · Mtaala wa REB',
    heroTitlePrefix: 'Kila Mwanafunzi Anastahili',
    heroTitleHighlight: 'Maabara.',
    heroSubtitle:
      'Kuleta masomo ya vitendo ya sayansi darasani kupitia majaribio ya fizikia, kemia, na biolojia yanayofanya kazi hata kwenye intaneti yenye kasi ndogo.',
    exploreLab: 'Fungua Maabara Pepe',
    discoverHezaLab: 'Gundua HezaLab',
    footerPrivacyLink: 'Sera ya Usalama, Ufikivu na Faragha',
    accessibilityMenu: 'Ufikivu na Lugha',
    highContrast: 'Utofautishaji Mkubwa',
    largeText: 'Maandishi Makubwa',
    reducedMotion: 'Punguza Mwendo',
    lowBandwidth: 'Hali ya Intaneti Ndogo',
    safetyDisclaimerTitle: 'Ilani ya Usalama wa Maabara na Majaribio ya Mtandaoni',
    dataExportTitle: 'Pakua Data Yangu (JSON)',
    deleteAccountTitle: 'Futa Akaunti Yangu'
  }
};

export function translate(locale: Locale, key: keyof typeof MESSAGES.en): string {
  return MESSAGES[locale]?.[key] ?? MESSAGES.en[key] ?? String(key);
}

export const RWANDA_LOCALIZATION_REQUIREMENTS = [
  {
    language: 'Ikinyarwanda (rw)',
    status: 'UI Chrome, Navigation & Guardian Consent Notices Supported',
    requirement:
      'Essential for parent/guardian consent flows, rural community onboarding, and equitable access for learners transitioning into English STEM instruction.'
  },
  {
    language: 'English (en)',
    status: 'Full Curriculum Content, Apparatus & Assessments',
    requirement:
      'Primary language of instruction across Rwanda Basic Education Board (REB) Secondary STEM (S1–S6) national examinations.'
  },
  {
    language: 'Français (fr) & Kiswahili (sw)',
    status: 'UI Chrome & Official Regional Language Switcher',
    requirement:
      'Required official languages of Rwanda and the East African Community; full translation of all 9 experiment manuals and quizzes is tracked as ongoing content localization.'
  }
] as const;
