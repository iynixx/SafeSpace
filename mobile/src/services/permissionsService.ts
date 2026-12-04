import * as Location from 'expo-location';
import { Camera } from 'expo-camera';
import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from 'expo-audio';

let promptedThisSession = false;

export async function requestAppPermissionsOnce(): Promise<void> {
  if (promptedThisSession) return;
  promptedThisSession = true;

  // 1. Location (SOS & Reports)
  try {
    const locStatus = await Location.getForegroundPermissionsAsync();
    if (!locStatus.granted && locStatus.canAskAgain) {
      await Location.requestForegroundPermissionsAsync();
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
