export type UrgencyLevel = 1 | 2 | 3 | 4 | 5;

export type RecommendedActionType =
  | 'COUNSELING_SUPPORT'
  | 'EVIDENCE_CAPTURE'
  | 'INCIDENT_REPORT'
  | 'SOS_EMERGENCY';

export interface TriageAssessment {
  urgencyLevel: UrgencyLevel;
  riskLabel: string;
  detectedCategory: string;
  botReply: string;
  actionType: RecommendedActionType;
  actionTitle: string;
  actionDescription: string;
  primaryButtonLabel: string;
  targetRoute?: '/sos' | '/evidence' | '/reports';
  helplineNumber?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  assessment?: TriageAssessment;
}