export type UrgencyLevel = 1 | 2 | 3 | 4 | 5;

export type RecommendedActionType =
  | 'COUNSELING_SUPPORT'
  | 'EVIDENCE_CAPTURE'
  | 'INCIDENT_REPORT'
  | 'SOS_EMERGENCY';

export type ReportCategoryOption =
  | 'Verbal Harassment'
  | 'Cyberbullying'
  | 'Physical Intimidation'
  | 'Stalking / Following'
  | 'Property Tampering'
  | 'Other';

export interface TriageAssessment {
  urgencyLevel: UrgencyLevel;
  riskLabel: string;
  detectedCategory: string;
  reportCategory?: ReportCategoryOption;
  reportSummary?: string;
  botReply: string;
  actionType: RecommendedActionType;
  actionTitle: string;
  actionDescription: string;
  primaryButtonLabel: string;
  targetRoute?: '/sos' | '/evidence' | '/reports';
  helplineNumber?: string;
  whatsappButtonLabel?: string;
  whatsappNumber?: string;
  secondaryButtonLabel?: string;
  secondaryHelplineNumber?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  assessment?: TriageAssessment;
}

export interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
  highestUrgency?: UrgencyLevel;
  messages: ChatMessage[];
}