import { TriageAssessment } from './chatbotTypes';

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

export async function analyzeUserMessage(rawInput: string): Promise<TriageAssessment> {
  // Simulate brief NLP inference delay
  await new Promise((resolve) => setTimeout(resolve, 350));

  const normalized = rawInput.toLowerCase().trim();

  // Level 5: Critical / Life-Threatening Emergency
  if (containsAny(normalized, LEVEL_5_KEYWORDS)) {
    return {
      urgencyLevel: 5,
      riskLabel: 'CRITICAL THREAT',
      detectedCategory: 'Immediate Physical Danger / Self-Harm Crisis',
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

  // Level 4: High Risk / Active Threat or Stalking
  if (containsAny(normalized, LEVEL_4_KEYWORDS)) {
    return {
      urgencyLevel: 4,
      riskLabel: 'HIGH RISK',
      detectedCategory: 'Physical Intimidation / Stalking / Coercion',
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

  // Level 3: Moderate Risk / Ongoing Harassment & Evidence Preservation
  if (containsAny(normalized, LEVEL_3_KEYWORDS)) {
    return {
      urgencyLevel: 3,
      riskLabel: 'MODERATE RISK',
      detectedCategory: 'Verbal Harassment / Cyberbullying / Bullying',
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

  // Level 2: Elevated Emotional Distress
  if (containsAny(normalized, LEVEL_2_KEYWORDS)) {
    return {
      urgencyLevel: 2,
      riskLabel: 'EMOTIONAL DISTRESS',
      detectedCategory: 'Psychological Stress / Wellbeing Support',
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

  // Level 1: Low Risk / General Guidance & Information
  return {
    urgencyLevel: 1,
    riskLabel: 'LOW RISK / GUIDANCE',
    detectedCategory: 'General Inquiry / Preventive Safety',
    botReply:
      'I am here 24/7 whenever you want to talk, ask about campus safety procedures, or figure out your next steps. You can share more details about what happened or explore our reporting and support options below.',
    actionType: 'INCIDENT_REPORT',
    actionTitle: 'Explore SafeSpace Reporting & Support',
    actionDescription:
      'If you wish to log a concern or review your submitted cases, you can open the Incident Reporting module anytime.',
    primaryButtonLabel: '📋 Open Incident Reporting',
    targetRoute: '/reports',
  };
}