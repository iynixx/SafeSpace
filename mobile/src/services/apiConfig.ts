import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Resolves the Spring Boot backend URL automatically:
 * 1. EXPO_PUBLIC_API_URL env override if provided.
 * 2. When running on a physical phone via `npx expo start`, Expo provides the PC's
 *    Wi-Fi/LAN IP in `Constants.expoConfig?.hostUri` (e.g. "192.168.1.15:8081"),
 *    so the app automatically targets `http://<PC-IP>:8080/api/v1`.
 * 3. When running on Android Emulator via `--localhost`, falls back to `http://10.0.2.2:8080/api/v1`.
 */
function resolveBackendHost(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/$/, '');
  if (envUrl) {
    return envUrl;
  }

  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as any).manifest?.debuggerHost;

  if (typeof hostUri === 'string' && hostUri.length > 0) {
    const hostIp = hostUri.split(':')[0];
    if (hostIp && hostIp !== 'localhost' && hostIp !== '127.0.0.1') {
      return `http://${hostIp}:8080`;
    }
  }

  return Platform.OS === 'android' ? 'http://10.0.2.2:8080' : 'http://localhost:8080';
}

export const API_BASE_URL = `${resolveBackendHost()}/api/v1`;
