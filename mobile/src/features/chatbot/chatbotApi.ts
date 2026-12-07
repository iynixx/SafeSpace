import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { ChatMessage, TriageAssessment } from './chatbotTypes';
import { analyzeUserMessage } from './triageEngine';

function getBackendBaseUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    return `http://${window.location.hostname}:8000/api/chatbot`;
  }
  const debuggerHost = Constants.expoConfig?.hostUri;
  const lanIp = debuggerHost ? debuggerHost.split(':')[0] : '10.0.2.2';
  return `http://${lanIp}:8000/api/chatbot`;
}

const CHATBOT_API_BASE_URL = getBackendBaseUrl();

export interface TriageResponse {
  assessment: TriageAssessment;
  source: 'LIVE_AI' | 'LOCAL_FALLBACK';
}

export async function evaluateDistressMessage(
  message: string,
  studentId: string = 'USR-STUDENT-01',
  recentMessages: ChatMessage[] = []
): Promise<TriageResponse> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    const historyPayload = recentMessages
      .filter((msg) => !msg.id.startsWith('welcome-'))
      .slice(-6)
      .map((msg) => ({
        sender: msg.sender,
        text: msg.text,
      }));

    const response = await fetch(`${CHATBOT_API_BASE_URL}/triage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId,
        message,
        history: historyPayload,
      }),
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