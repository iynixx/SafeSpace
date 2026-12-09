import { ReportCategoryOption, TriageAssessment } from './chatbotTypes';

const LEVEL_5_PATTERNS: RegExp[] = [
  /\bkill(s|ed|ing)?\b/i,
  /\bweapon[a-z]*\b/i,
  /\bknif[a-z]*\b|\bknives\b/i,
  /\bbeat(s|en|ing)?\b/i,
  /\bbleed(s|ing)?\b|\bblood\b/i,
  /\battack[a-z]*\b/i,
  /\bchok[a-z]*\b|\bstrangl[a-z]*\b/i,
  /\bkidnap[a-z]*\b|\babduct[a-z]*\b/i,
  /\bsuicid[a-z]*\b/i,
  /\bhurt(ing)?\s+myself\b|\bself[\s-]?harm\b|\bend\s+my\s+life\b|\bwant\s+to\s+die\b/i,
  /\btrapped\b/i,
  /\bassault[a-z]*\b/i,
  /\brape[ds]?\b|\braping\b/i,
  /\bemergency\b|\bhelp\s+me\s+now\b|\bdanger\s+right\s+now\b/i,
  // Bahasa Malaysia
  /\bbunuh(\s+diri)?\b|\bmembunuh\b/i,
  /\bsenjata\b|\bpisau\b|\b(mem)?pukul[a-z]*\b|\bberdarah\b|\b(meny)?erang[a-z]*\b/i,
  /\b(men)?cekik\b|\b(men)?culik\b|\bcederakan\s+diri\b|\bterperangkap\b|\b(me)?rogol\b/i,
  /\bkecemasan\b|\btolong\s+sekarang\b/i,
];

const LEVEL_4_PATTERNS: RegExp[] = [
  /\bfollow(s|ed|ing)?(\s+me)?\b/i,
  /\bstalk[a-z]*\b/i,
  /\bthreat[a-z]*\b/i,
  /\bcorner(ed|ing)?\b/i,
  /\bunsafe\b|\bnot\s+safe\b|\bscared\s+to\s+walk\b|\bwaiting\s+outside\b/i,
  /\bhit(s|ting)?\b|\bslap(s|ped|ping)?\b|\bpunch(es|ed|ing)?\b|\bkick(s|ed|ing)?\b/i,
  /\bpush(es|ed|ing)?\b|\bgrab(s|bed|bing)?\b/i,
  /\bextort[a-z]*\b|\bblackmail[a-z]*\b|\bviolen[a-z]*\b|\bhazing\b/i,
  // Bahasa Malaysia
  /\b(meng)?ekor[a-z]*\b|\b(meng)?ikut[a-z]*\b|\b(meng)?intip[a-z]*\b|\b(meng)?ugut[a-z]*\b/i,
  /\b(tidak|tak)\s+selamat\b|\btakut\s+balik\b|\btunggu\s+di\s+luar\b|\bperas\s+ugut\b|\bkeganasan\b/i,
];

const LEVEL_3_PATTERNS: RegExp[] = [
  /\bbull(y|ies|ied|ying)\b/i,
  /\bcyber[\s-]?bull(y|ies|ied|ying)\b/i,
  /\bharass[a-z]*\b/i,
  /\bintimidat[a-z]*\b|\bcoerc[a-z]*\b/i,
  /\bscreenshot[a-z]*\b|\bgroup\s+chat\b|\brumou?r[a-z]*\b/i,
  /\bspread(ing)?\s+(rumou?rs?|lies|photos?|videos?)\b/i,
  /\binsult[a-z]*\b|\bmock(s|ed|ing)?\b|\bhumiliat[a-z]*\b|\bdefam[a-z]*\b/i,
  /\b(preserve|collect|save|record)\s+(proof|evidence)\b|\bevidence\b|\bproof\b/i,
  // Bahasa Malaysia
  /\bbuli(\s+siber)?\b|\bmembuli\b|\b(meng)?ganggu[a-z]*\b|\bgangguan\b/i,
  /\btangkapan\s+layar\b|\bfitnah\b|\bsebarkan\b|\b(meng)?hina[a-z]*\b|\b(meng)?ejek[a-z]*\b|\bbukti\b/i,
];

const LEVEL_2_PATTERNS: RegExp[] = [
  /\bdepress[a-z]*\b/i,
  /\banxi[a-z]*\b/i,
  /\bstress[a-z]*\b/i,
  /\bpanick?[a-z]*\b/i,
  /\blonel[a-z]*\b|\bisolat[a-z]*\b|\boverwhelm[a-z]*\b/i,
  /\bcry(ing)?\b|\bcrie[ds]\b|\bbreak(ing)?\s+down\b/i,
  /\bafraid\b|\bworri[a-z]*\b|\bscared\b|\bhopeless[a-z]*\b|\bhelpless[a-z]*\b|\bsad(ness)?\b/i,
  /\bcounsel[a-z]*\b|\btherap[a-z]*\b/i,
  /\bcan'?t\s+sleep\b|\bcannot\s+sleep\b|\binsomnia\b/i,
  // Bahasa Malaysia
  /\brisau[a-z]*\b|\bcemas[a-z]*\b|\btertekan\b|\btekanan\b|\bstres[a-z]*\b/i,
  /\b(ke)?murung[a-z]*\b|\b(ke)?sunyi[a-z]*\b|\bmenangis\b|\bpanik\b|\btakut\b|\bkaunseling\b/i,
  /\b(tidak|tak)\s+boleh\s+tidur\b|\bsedih\b/i,
];

const BM_MARKERS = [
  'saya', 'aku', 'tolong', 'takut', 'buli', 'ugut', 'ikut', 'ganggu',
  'tidak', 'tak', 'boleh', 'sedang', 'kawan', 'asrama', 'kampus', 'risau', 'tertekan', 'murung', 'sedih',
];

function matchesAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

function isBahasaMelayu(normalized: string): boolean {
  return BM_MARKERS.some((word) => new RegExp(`\\b${word}\\b`, 'i').test(normalized));
}

function inferReportCategory(normalized: string): ReportCategoryOption {
  if (matchesAny(normalized, [/\bcyber[\s-]?bull[a-z]*\b/i, /\bbuli\s+siber\b/i, /\bgroup\s+chat\b/i, /\bonline\b/i, /\bscreenshot[a-z]*\b/i, /\bsocial\s+media\b/i])) {
    return 'Cyberbullying';
  }
  if (matchesAny(normalized, [/\bfollow[a-z]*\b/i, /\bstalk[a-z]*\b/i, /\b(meng)?ikut[a-z]*\b/i, /\b(meng)?ekor[a-z]*\b/i, /\b(meng)?intip[a-z]*\b/i])) {
    return 'Stalking / Following';
  }
  if (matchesAny(normalized, [/\blocker[a-z]*\b/i, /\bproperty\b/i, /\bdamag[a-z]*\b/i, /\bsteal[a-z]*\b|\bstole[n]?\b/i, /\btamper[a-z]*\b/i, /\brosak\b/i, /\bcuri\b/i])) {
    return 'Property Tampering';
  }
  if (matchesAny(normalized, [/\bhit(s|ting)?\b/i, /\bpush[a-z]*\b/i, /\bgrab[a-z]*\b/i, /\bbeat(s|en|ing)?\b/i, /\bweapon[a-z]*\b/i, /\battack[a-z]*\b/i, /\bphysical\b/i, /\bpukul[a-z]*\b/i, /\bserang[a-z]*\b/i, /\bpisau\b/i])) {
    return 'Physical Intimidation';
  }
  if (matchesAny(normalized, [/\bharass[a-z]*\b/i, /\bbull(y|ies|ied|ying)\b/i, /\binsult[a-z]*\b/i, /\bmock[a-z]*\b/i, /\brumou?r[a-z]*\b/i, /\bthreat[a-z]*\b/i, /\bbuli\b/i, /\bganggu[a-z]*\b/i, /\bugut[a-z]*\b/i, /\bhina[a-z]*\b/i])) {
    return 'Verbal Harassment';
  }
  return 'Other';
}

export async function analyzeUserMessage(rawInput: string): Promise<TriageAssessment> {
  await new Promise((resolve) => setTimeout(resolve, 350));

  const cleaned = rawInput.trim();
  const normalized = cleaned.toLowerCase().replace(/[\u2018\u2019]/g, "'");
  const isBM = isBahasaMelayu(normalized);
  const reportCategory = inferReportCategory(normalized);

  if (matchesAny(normalized, LEVEL_5_PATTERNS)) {
    return {
      urgencyLevel: 5,
      riskLabel: 'CRITICAL THREAT',
      detectedCategory: isBM
        ? 'Bahaya Fizikal Segera / Krisis Kecemasan'
        : 'Immediate Physical Danger / Self-Harm Crisis',
      reportCategory: 'Physical Intimidation',
      reportSummary: `Critical safety incident reported via SafeSpace Chatbot: "${cleaned}"`,
      botReply: isBM
        ? 'Keselamatan anda adalah keutamaan kami. Situasi ini merupakan kecemasan kritikal. Sila aktifkan SOS dengan segera atau hubungi 999 supaya keselamatan kampus dapat membantu anda sekarang.'
        : 'Your immediate safety comes first. Based on what you shared, this is a critical emergency. Please trigger SOS immediately or call emergency services so campus security and responders can locate you right away.',
      actionType: 'SOS_EMERGENCY',
      actionTitle: isBM ? 'Tindakan Kecemasan Segera Diperlukan' : 'Immediate Emergency Intervention Required',
      actionDescription: isBM
        ? 'Aktifkan laluan GPS SOS untuk memaklumkan Keselamatan Kampus dan kenalan dipercayai, atau dail 999 segera.'
        : 'Activate live GPS SOS routing to notify Campus Security and trusted contacts, or dial 999 immediately.',
      primaryButtonLabel: isBM ? 'Buka SOS & Laluan Kecemasan' : 'Open SOS & Emergency Routing',
      targetRoute: '/sos',
      helplineNumber: '999',
    };
  }

  if (matchesAny(normalized, LEVEL_4_PATTERNS)) {
    return {
      urgencyLevel: 4,
      riskLabel: 'HIGH RISK',
      detectedCategory: isBM
        ? 'Ugutan Fizikal / Mengekori / Paksaan'
        : 'Physical Intimidation / Stalking / Coercion',
      reportCategory,
      reportSummary: `High-risk safety concern reported via SafeSpace Chatbot: "${cleaned}"`,
      botReply: isBM
        ? 'Saya faham situasi anda dan anda tidak bersendirian. Sila bergerak ke kawasan awam yang terang atau zon selamat kampus. Jika anda rasa terancam, aktifkan SOS sekarang.'
        : 'I hear you, and you do not have to handle this alone. Move to a well-lit public area or verified campus safe zone. If you feel in immediate danger, activate SOS or start background evidence recording discreetly.',
      actionType: 'SOS_EMERGENCY',
      actionTitle: isBM ? 'Tindakan Keselamatan Keutamaan Tinggi' : 'High-Priority Safety Action',
      actionDescription: isBM
        ? 'Gunakan Mod Kecemasan SOS untuk ke zon selamat terdekat atau maklumkan kenalan dipercayai.'
        : 'Use SOS Escape Mode to navigate to the nearest safe haven or alert your trusted contacts.',
      primaryButtonLabel: isBM ? 'Pergi ke Laluan Selamat SOS' : 'Go to SOS Safe Routing',
      targetRoute: '/sos',
    };
  }

  if (matchesAny(normalized, LEVEL_3_PATTERNS)) {
    return {
      urgencyLevel: 3,
      riskLabel: 'MODERATE RISK',
      detectedCategory: isBM
        ? 'Gangguan Lisan / Buli Siber / Buli'
        : 'Verbal Harassment / Cyberbullying / Bullying',
      reportCategory,
      reportSummary: `Harassment/bullying incident reported via SafeSpace Chatbot: "${cleaned}"`,
      botReply: isBM
        ? 'Terima kasih kerana berkongsi perkara ini. Apa yang anda alami adalah serius dan menyimpan bukti sahih amat penting. Anda boleh merakam bukti dengan pengesahan SHA-256 atau menghantar laporan rasmi.'
        : 'Thank you for speaking up. What you are experiencing is serious, and preserving unedited proof is important. You can capture audio/video with SHA-256 verification or submit a confidential Digital Record to university authorities.',
      actionType: 'EVIDENCE_CAPTURE',
      actionTitle: isBM ? 'Simpan Bukti & Dokumentasikan Insiden' : 'Preserve Proof & Document Incident',
      actionDescription: isBM
        ? 'Rakam audio/video kalis gangguan atau simpan bukti untuk laporan rasmi universiti.'
        : 'Record tamper-evident audio/video or compile screenshots into a formal Digital Record.',
      primaryButtonLabel: isBM ? 'Rakam Bukti Kalis Gangguan' : 'Capture Tamper-Proof Evidence',
      targetRoute: '/evidence',
    };
  }

  if (matchesAny(normalized, LEVEL_2_PATTERNS)) {
    return {
      urgencyLevel: 2,
      riskLabel: 'EMOTIONAL DISTRESS',
      detectedCategory: isBM
        ? 'Tekanan Emosi / Sokongan Kesejahteraan'
        : 'Psychological Stress / Wellbeing Support',
      reportCategory: 'Other',
      reportSummary: `Wellbeing / distress support inquiry: "${cleaned}"`,
      botReply: isBM
        ? 'Perasaan tertekan atau cemas adalah perkara biasa. Tarik nafas perlahan—anda berada di ruang yang selamat. Anda boleh hubungi Befrienders KL (24/7), WhatsApp MIASA (24/7) jika lebih selesa menaip, atau hubungi Unit Kaunseling USM.'
        : 'It is completely understandable to feel overwhelmed right now. Take a slow breath—you are in a safe space. You can call Befrienders KL (24/7), message MIASA (24/7) on WhatsApp if you prefer texting, or contact USM Unit Kaunseling.',
      actionType: 'COUNSELING_SUPPORT',
      actionTitle: isBM
        ? 'Talian Sokongan Psikososial & Kaunseling'
        : 'Psychosocial & Counseling Support Helplines',
      actionDescription: isBM
        ? 'Hubungi talian bantuan 24/7, mesej WhatsApp MIASA, atau hubungi Unit Kaunseling USM.'
        : 'Call a 24/7 helpline, text MIASA on WhatsApp, or contact USM Unit Kaunseling.',
      primaryButtonLabel: isBM
        ? 'Befrienders KL 24/7 (03-76272929)'
        : 'Call Befrienders KL 24/7 (03-76272929)',
      helplineNumber: '03-76272929',
      whatsappButtonLabel: isBM
        ? 'WhatsApp MIASA 24/7 (03-97656088)'
        : 'WhatsApp MIASA 24/7 (03-97656088)',
      whatsappNumber: '60397656088',
      secondaryButtonLabel: isBM
        ? 'Unit Kaunseling USM (04-6535836)'
        : 'Call USM Unit Kaunseling (04-6535836)',
      secondaryHelplineNumber: '04-6535836',
    };
  }

  return {
    urgencyLevel: 1,
    riskLabel: 'LOW RISK / GUIDANCE',
    detectedCategory: isBM
      ? 'Pertanyaan Umum / Pencegahan Keselamatan'
      : 'General Inquiry / Preventive Safety',
    reportCategory,
    reportSummary: cleaned.length >= 15 ? cleaned : `Student inquiry logged via SafeSpace Chatbot: "${cleaned}"`,
    botReply: isBM
      ? 'Saya sedia membantu 24/7 jika anda ingin berbincang, bertanya tentang prosedur keselamatan kampus, atau membuat laporan insiden.'
      : 'I am here 24/7 whenever you want to talk, ask about campus safety procedures, or figure out your next steps. You can share more details about what happened or explore our reporting and support options below.',
    actionType: 'INCIDENT_REPORT',
    actionTitle: isBM ? 'Terokai Pelaporan & Sokongan SafeSpace' : 'Explore SafeSpace Reporting & Support',
    actionDescription: isBM
      ? 'Jika anda ingin merekodkan aduan, anda boleh membuka modul Pelaporan Insiden pada bila-bila masa.'
      : 'If you wish to log a concern or review your submitted cases, you can open the Incident Reporting module anytime.',
    primaryButtonLabel: isBM ? 'Buka Borang Laporan Pra-Isi' : 'Open Pre-Filled Incident Report',
  };
}