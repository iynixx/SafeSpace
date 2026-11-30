import { ReportCategoryOption, TriageAssessment } from './chatbotTypes';

const LEVEL_5_KEYWORDS = [
  'kill', 'weapon', 'knife', 'beat', 'beating', 'bleeding', 'attack',
  'attacking', 'choke', 'kidnap', 'suicide', 'hurt myself', 'end my life',
  'trapped', 'assault', 'rape', 'emergency', 'help me now', 'danger right now',
];

const LEVEL_4_KEYWORDS = [
  'follow', 'following me', 'stalk', 'stalking', 'threat', 'threaten',
  'cornered', 'unsafe', 'scared to walk', 'waiting outside', 'hit',
  'push', 'grab', 'extort', 'blackmail', 'violence', 'hazing',
];

const LEVEL_3_KEYWORDS = [
  'bully', 'bullying', 'cyberbully', 'harass', 'harassment', 'screenshot',
  'message', 'group chat', 'rumor', 'spread', 'insult', 'mock', 'evidence',
  'record', 'proof', 'report', 'intimidat', 'coerce',
];

const LEVEL_2_KEYWORDS = [
  'anxious', 'anxiety', 'stress', 'stressed', 'depressed', 'lonely',
  'isolated', 'cry', 'crying', 'panic', 'overwhelmed', 'afraid', 'worried',
  'counsel', 'cant sleep', "can't sleep",
];

function containsAny(text: string, keywords: string[]): boolean {
  return keywords.some((kw) => text.includes(kw));
}

function inferReportCategory(normalized: string): ReportCategoryOption {
  if (containsAny(normalized, ['cyberbully', 'group chat', 'online', 'screenshot', 'social media'])) {
    return 'Cyberbullying';
  }
  if (containsAny(normalized, ['follow', 'stalk'])) {
    return 'Stalking / Following';
  }
  if (containsAny(normalized, ['locker', 'property', 'damage', 'steal', 'tamper'])) {
    return 'Property Tampering';
  }
  if (containsAny(normalized, ['hit', 'push', 'grab', 'beat', 'weapon', 'attack', 'physical'])) {
    return 'Physical Intimidation';
  }
  if (containsAny(normalized, ['harass', 'bully', 'insult', 'mock', 'rumor', 'threat'])) {
    return 'Verbal Harassment';
  }
  return 'Other';
}

export async function analyzeUserMessage(rawInput: string): Promise<TriageAssessment> {
  await new Promise((resolve) => setTimeout(resolve, 350));

  const cleaned = rawInput.trim();
  const normalized = cleaned.toLowerCase();
  const reportCategory = inferReportCategory(normalized);

  if (containsAny(normalized, LEVEL_5_KEYWORDS)) {
    return {
      urgencyLevel: 5,
      riskLabel: 'CRITICAL THREAT',
      detectedCategory: 'Immediate Physical Danger / Self-Harm Crisis',
      reportCategory: 'Physical Intimidation',
      reportSummary: `Critical safety incident reported via SafeSpace Chatbot: "${cleaned}"`,
      botReply:
        'Your immediate safety comes first. Based on what you shared, this is a critical emergency. Please trigger SOS immediately or call emergency services so campus security and responders can locate you right away.',
      actionType: 'SOS_EMERGENCY',
      actionTitle: 'Immediate Emergency Intervention Required',
      actionDescription:
        'Activate live GPS SOS routing to notify Campus Security and trusted contacts, or dial 999 immediately.',
      primaryButtonLabel: '🚨 Open SOS & Emergency Routing',
      targetRoute: '/sos',
      helplineNumber: '999',
    };
  }

  if (containsAny(normalized, LEVEL_4_KEYWORDS)) {
    return {
      urgencyLevel: 4,
      riskLabel: 'HIGH RISK',
      detectedCategory: 'Physical Intimidation / Stalking / Coercion',
      reportCategory,
      reportSummary: `High-risk safety concern reported via SafeSpace Chatbot: "${cleaned}"`,
      botReply:
        'I hear you, and you do not have to handle this alone. Move to a well-lit public area or verified campus safe zone. If you feel in immediate danger, activate SOS or start background evidence recording discreetly.',
      actionType: 'SOS_EMERGENCY',
      actionTitle: 'High-Priority Safety Action',
      actionDescription:
        'Use SOS Escape Mode to navigate to the nearest safe haven or alert your trusted contacts.',
      primaryButtonLabel: '🛡️ Go to SOS Safe Routing',
      targetRoute: '/sos',
    };
  }

  if (containsAny(normalized, LEVEL_3_KEYWORDS)) {
    return {
      urgencyLevel: 3,
      riskLabel: 'MODERATE RISK',
      detectedCategory: 'Verbal Harassment / Cyberbullying / Bullying',
      reportCategory,
      reportSummary: `Harassment/bullying incident reported via SafeSpace Chatbot: "${cleaned}"`,
      botReply:
        'Thank you for speaking up. What you are experiencing is serious, and preserving unedited proof is important. You can capture audio/video with SHA-256 verification or submit a confidential Digital Record to university authorities.',
      actionType: 'EVIDENCE_CAPTURE',
      actionTitle: 'Preserve Proof & Document Incident',
      actionDescription:
        'Record tamper-evident audio/video or compile screenshots into a formal Digital Record.',
      primaryButtonLabel: '🎙️ Capture Tamper-Proof Evidence',
      targetRoute: '/evidence',
    };
  }

  if (containsAny(normalized, LEVEL_2_KEYWORDS)) {
    return {
      urgencyLevel: 2,
      riskLabel: 'EMOTIONAL DISTRESS',
      detectedCategory: 'Psychological Stress / Wellbeing Support',
      reportCategory: 'Other',
      reportSummary: `Wellbeing / distress support inquiry: "${cleaned}"`,
      botReply:
        'It is completely understandable to feel overwhelmed right now. Take a slow breath—you are in a safe, confidential space. Speaking with a trained campus counselor can help you process this with proper support.',
      actionType: 'COUNSELING_SUPPORT',
      actionTitle: 'USM Student Counseling & Wellbeing Support',
      actionDescription:
        'Connect confidentially with Bahagian Hal Ehwal Pembangunan Pelajar & Alumni (BHEPA) counseling services or Befrienders.',
      primaryButtonLabel: '📞 Call Befrienders 24/7 Helpline',
      helplineNumber: '03-76272929',
    };
  }

  return {
    urgencyLevel: 1,
    riskLabel: 'LOW RISK / GUIDANCE',
    detectedCategory: 'General Inquiry / Preventive Safety',
    reportCategory,
    reportSummary: cleaned.length >= 15 ? cleaned : `Student inquiry logged via SafeSpace Chatbot: "${cleaned}"`,
    botReply:
      'I am here 24/7 whenever you want to talk, ask about campus safety procedures, or figure out your next steps. You can share more details about what happened or explore our reporting and support options below.',
    actionType: 'INCIDENT_REPORT',
    actionTitle: 'Explore SafeSpace Reporting & Support',
    actionDescription:
      'If you wish to log a concern or review your submitted cases, you can open the Incident Reporting module anytime.',
    primaryButtonLabel: '📋 Open Pre-Filled Incident Report',
    targetRoute: '/reports',
  };
}