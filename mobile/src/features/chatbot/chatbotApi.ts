import { Platform } from 'react-native';
import { TriageAssessment } from './chatbotTypes';
import { analyzeUserMessage } from './triageEngine';

const HOST = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
const CHATBOT_API_BASE_URL = 'http://localhost:8000/api/chatbot';

export interface TriageResponse {
  assessment: TriageAssessment;
  source: 'LIVE_AI' | 'LOCAL_FALLBACK';
}

export async function evaluateDistressMessage(
  message: string,
  studentId: string = 'USR-STUDENT-01'
): Promise<TriageResponse> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    const response = await fetch(`${CHATBOT_API_BASE_URL}/triage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId, message }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.ok) {
      const data = (await response.json()) as TriageAssessment;
      if (data && data.urgencyLevel && data.botReply) {
        return { assessment: data, source: 'LIVE_AI' };
      }
    }
  } catch {
    // Backend server not running yet — fall back seamlessly to local engine
  }

  const localAssessment = await analyzeUserMessage(message);
  return {
    assessment: localAssessment,
    source: 'LOCAL_FALLBACK',
  };
}