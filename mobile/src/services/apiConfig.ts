import { Platform } from 'react-native';

/**
 * Android Emulator uses 10.0.2.2 to reach host PC localhost.
 * Web and iOS use localhost.
 * If testing on a physical Android phone, change this to your PC's Wi-Fi IP (e.g., http://192.168.1.15:8080/api/v1).
 */
const DEFAULT_HOST = Platform.OS === 'android' ? 'http://10.0.2.2:8080' : 'http://localhost:8080';

export const API_BASE_URL = `${DEFAULT_HOST}/api/v1`;