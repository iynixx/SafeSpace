import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { ChatSession } from './chatbotTypes';

function getStorageKey(userId: string): string {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `safespace_chat_sessions_${safeId}`;
}

function getNativeFileUri(userId: string): string {
  return `${FileSystem.documentDirectory}${getStorageKey(userId)}.json`;
}

export async function loadChatSessions(userId: string): Promise<ChatSession[]> {
  try {
    if (Platform.OS === 'web') {
      const raw = globalThis.localStorage?.getItem(getStorageKey(userId));
      return raw ? (JSON.parse(raw) as ChatSession[]) : [];
    }

    const fileUri = getNativeFileUri(userId);
    const info = await FileSystem.getInfoAsync(fileUri);
    if (!info.exists) return [];

    const raw = await FileSystem.readAsStringAsync(fileUri);
    return raw ? (JSON.parse(raw) as ChatSession[]) : [];
  } catch {
    return [];
  }
}

export async function saveChatSessions(
  userId: string,
  sessions: ChatSession[]
): Promise<void> {
  try {
    const serialized = JSON.stringify(sessions);
    if (Platform.OS === 'web') {
      globalThis.localStorage?.setItem(getStorageKey(userId), serialized);
      return;
    }

    await FileSystem.writeAsStringAsync(getNativeFileUri(userId), serialized);
  } catch {
    // Fail silently if storage is restricted
  }
}