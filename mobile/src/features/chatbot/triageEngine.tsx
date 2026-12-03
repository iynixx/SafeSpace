import { ReportCategoryOption, TriageAssessment } from './chatbotTypes';

const LEVEL_5_KEYWORDS = [
  'kill', 'weapon', 'knife', 'beat', 'beating', 'bleeding', 'attack',
  'attacking', 'choke', 'kidnap', 'suicide', 'hurt myself', 'end my life',
  'trapped', 'assault', 'rape', 'emergency', 'help me now', 'danger right now',
  // Bahasa Malaysia
  'bunuh', 'senjata', 'pisau', 'pukul', 'berdarah', 'serang', 'cekik',
  'culik', 'bunuh diri', 'cederakan diri', 'terperangkap', 'rogol', 'kecemasan', 'tolong sekarang',
];

const LEVEL_4_KEYWORDS = [
  'follow', 'following me', 'stalk', 'stalking', 'threat', 'threaten',
  'cornered', 'unsafe', 'scared to walk', 'waiting outside', 'hit',
  'push', 'grab', 'extort', 'blackmail', 'violence', 'hazing',
  // Bahasa Malaysia
  'ikut', 'mengekori', 'intip', 'mengintip', 'ugut', 'ugutan', 'mengugut',
  'tidak selamat', 'tak selamat', 'takut balik', 'tunggu di luar', 'peras ugut', 'keganasan',
];

const LEVEL_3_KEYWORDS = [
  'bully', 'bullied', 'bullying', 'cyberbully', 'cyberbullied', 'harass', 'harassed', 'harassment',
  'screenshot', 'message', 'group chat', 'rumor', 'spread', 'insult', 'mock', 'evidence',
  'record', 'proof', 'report', 'intimidat', 'coerce',
  // Bahasa Malaysia
  'buli', 'buli siber', 'ganggu', 'gangguan', 'tangkapan layar', 'fitnah',
  'sebarkan', 'hina', 'ejek', 'bukti', 'rakam', 'lapor', 'laporan',
];

const LEVEL_2_KEYWORDS = [
  'anxious', 'anxiety', 'stress', 'stressed', 'depressed', 'lonely',
  'isolated', 'cry', 'crying', 'panic', 'overwhelmed', 'afraid', 'worried',
  'counsel', 'cant sleep', "can't sleep",
  // Bahasa Malaysia
  'risau', 'cemas', 'tertekan', 'stres', 'murung', 'sunyi', 'menangis',
  'panik', 'takut', 'kaunseling', 'tidak boleh tidur', 'tak boleh tidur',
];

const BM_MARKERS = [
  'saya', 'aku', 'tolong', 'takut', 'buli', 'ugut', 'ikut', 'ganggu',
  'tidak', 'tak', 'boleh', 'sedang', 'kawan', 'asrama', 'kampus', 'risau', 'tertekan',
];

function containsAny(text: string, keywords: string[]): boolean {
  return keywords.some((kw) => text.includes(kw));
}

function isBahasaMelayu(normalized: string): boolean {
  return BM_MARKERS.some((word) => new RegExp(`\\b${word}\\b`, 'i').test(normalized));
}

function inferReportCategory(normalized: string): ReportCategoryOption {
  if (containsAny(normalized, ['cyberbully', 'cyberbullied', 'buli siber', 'group chat', 'online', 'screenshot', 'social media'])) {
    return 'Cyberbullying';
  }
  if (containsAny(normalized, ['follow', 'stalk', 'ikut', 'mengekori', 'intip'])) {
    return 'Stalking / Following';
  }
  if (containsAny(normalized, ['locker', 'property', 'damage', 'steal', 'tamper', 'rosak', 'curi'])) {
    return 'Property Tampering';
  }
  if (containsAny(normalized, ['hit', 'push', 'grab', 'beat', 'weapon', 'attack', 'physical', 'pukul', 'serang', 'pisau'])) {
    return 'Physical Intimidation';
  }
  if (containsAny(normalized, ['harass', 'bully', 'insult', 'mock', 'rumor', 'threat', 'buli', 'ganggu', 'ugut', 'hina'])) {
    return 'Verbal Harassment';
  }
  return 'Other';
}

export async function analyzeUserMessage(rawInput: string): Promise<TriageAssessment> {
  await new Promise((resolve) => setTimeout(resolve, 350));

  const cleaned = rawInput.trim();
  const normalized = cleaned.toLowerCase();
  const isBM = isBahasaMelayu(normalized);
  const reportCategory = inferReportCategory(normalized);

  if (containsAny(normalized, LEVEL_5_KEYWORDS)) {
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
      primaryButtonLabel: isBM ? '🚨 Buka SOS & Laluan Kecemasan' : '🚨 Open SOS & Emergency Routing',
      targetRoute: '/sos',
      helplineNumber: '999',
    };
  }

  if (containsAny(normalized, LEVEL_4_KEYWORDS)) {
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
      primaryButtonLabel: isBM ? '🛡️ Pergi ke Laluan Selamat SOS' : '🛡️ Go to SOS Safe Routing',
      targetRoute: '/sos',
    };
  }

  if (containsAny(normalized, LEVEL_3_KEYWORDS)) {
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
      primaryButtonLabel: isBM ? '🎙️ Rakam Bukti Kalis Gangguan' : '🎙️ Capture Tamper-Proof Evidence',
      targetRoute: '/evidence',
    };
  }

  if (containsAny(normalized, LEVEL_2_KEYWORDS)) {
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
        ? '📞 Befrienders KL 24/7 (03-76272929)'
        : '📞 Call Befrienders KL 24/7 (03-76272929)',
      helplineNumber: '03-76272929',
      whatsappButtonLabel: isBM
        ? '💬 WhatsApp MIASA 24/7 (03-97656088)'
        : '💬 WhatsApp MIASA 24/7 (03-97656088)',
      whatsappNumber: '60397656088',
      secondaryButtonLabel: isBM
        ? '🏫 Unit Kaunseling USM (04-6535836)'
        : '🏫 Call USM Unit Kaunseling (04-6535836)',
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
    primaryButtonLabel: isBM ? '📋 Buka Borang Laporan Pra-Isi' : '📋 Open Pre-Filled Incident Report',
  };
}