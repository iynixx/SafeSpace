import * as Location from 'expo-location';
import { Camera } from 'expo-camera';
import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from 'expo-audio';
import { ensureLocationServicesEnabledAndroid } from './locationService';

let promptedThisSession = false;

export async function requestAppPermissionsOnce(): Promise<void> {
  if (promptedThisSession) return;
  promptedThisSession = true;

  // 1. Location (SOS & Reports) + prompt Android system GPS enable dialog if off
  try {
    let locStatus = await Location.getForegroundPermissionsAsync();
    if (!locStatus.granted && locStatus.canAskAgain) {
      locStatus = await Location.requestForegroundPermissionsAsync();
    }
    if (locStatus.granted) {
      await ensureLocationServicesEnabledAndroid(true);
    }
  } catch (err) {
    console.warn('Location permission request failed:', err);
  }

  // 2. Camera (Evidence)
  try {
    const camStatus = await Camera.getCameraPermissionsAsync();
    if (!camStatus.granted && camStatus.canAskAgain) {
      await Camera.requestCameraPermissionsAsync();
    }
  } catch (err) {
    console.warn('Camera permission request failed:', err);
  }

  // 3. Microphone (Evidence audio)
  try {
    const micStatus = await getRecordingPermissionsAsync();
    if (!micStatus.granted && micStatus.canAskAgain) {
      await requestRecordingPermissionsAsync();
    }
  } catch (err) {
    console.warn('Microphone permission request failed:', err);
  }
}
