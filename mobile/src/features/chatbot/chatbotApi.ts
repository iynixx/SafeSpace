import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { ChatMessage, TriageAssessment } from './chatbotTypes';
import { analyzeUserMessage } from './triageEngine';

function extractHost(uri?: string | null): string | null {
  if (!uri) return null;
  const withoutProtocol = uri.includes('://') ? uri.split('://')[1] : uri;
  const hostPort = withoutProtocol.split('/')[0];
  const host = hostPort.split(':')[0];
  return host && host !== 'localhost' && host !== '127.0.0.1' ? host : null;
}

function getBackendBaseUrl(): string {
  const envChatbotUrl = process.env.EXPO_PUBLIC_CHATBOT_URL?.trim().replace(/\/$/, '');
  if (envChatbotUrl) {
    return envChatbotUrl;
  }

  // 1. Reuse the host from EXPO_PUBLIC_API_URL (set automatically by the .bat scripts)
  const apiHost = extractHost(process.env.EXPO_PUBLIC_API_URL);
  if (apiHost) {
    return `http://${apiHost}:8000/api/chatbot`;
  }

  // 2. Web fallback
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    return `http://${window.location.hostname}:8000/api/chatbot`;
  }

  // 3. Expo hostUri / debuggerHost fallback (LAN IP when running on a physical device)
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as any).manifest?.debuggerHost ||
    Constants.expoGoConfig?.debuggerHost;

  const hostUriHost = extractHost(hostUri);
  if (hostUriHost) {
    return `http://${hostUriHost}:8000/api/chatbot`;
  }

  // 4. Emulator / local fallback (or replace with your PC's Wi-Fi IPv4, e.g. '192.168.1.25')
  const fallbackIp = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
  return `http://${fallbackIp}:8000/api/chatbot`;
}

export interface TriageResponse {
  assessment: TriageAssessment;
  source: 'LIVE_AI' | 'LOCAL_FALLBACK';
}

export async function evaluateDistressMessage(
  message: string,
  studentId: string = 'USR-STUDENT-01',
  recentMessages: ChatMessage[] = []
): Promise<TriageResponse> {
  const baseUrl = getBackendBaseUrl();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const historyPayload = recentMessages
      .filter((msg) => !msg.id.startsWith('welcome-'))
      .slice(-6)
      .map((msg) => ({
        sender: msg.sender,
        text: msg.text,
      }));

    console.log('[ChatbotAPI] POST', `${baseUrl}/triage`);

    const response = await fetch(`${baseUrl}/triage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId,
        message,
        history: historyPayload,
      }),
      signal: controller.signal,
    });

    if (response.ok) {
      const data = (await response.json()) as TriageAssessment;
      if (data && data.urgencyLevel && data.botReply) {
        return { assessment: data, source: 'LIVE_AI' };
      }
    } else {
      const errorText = await response.text().catch(() => '');
      console.warn(`[ChatbotAPI] HTTP ${response.status}:`, errorText);
    }
  } catch (err) {
    console.warn(`[ChatbotAPI] Request to ${baseUrl}/triage failed:`, err);
  } finally {
    clearTimeout(timeoutId);
  }

  const localAssessment = await analyzeUserMessage(message);
  return {
    assessment: localAssessment,
    source: 'LOCAL_FALLBACK',
  };
}