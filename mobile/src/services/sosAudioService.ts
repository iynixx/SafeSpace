import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';
import { AppState, AppStateStatus } from 'react-native';

export type AlarmPlaybackStatus = 'idle' | 'playing' | 'muted' | 'interrupted' | 'error';

export interface AlarmStateSnapshot {
  status: AlarmPlaybackStatus;
  volumePercent: number;
  message: string | null;
}

const SAMPLE_RATE = 22050;
const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function uint8ToBase64(bytes: Uint8Array): string {
  let output = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;

    const enc1 = b0 >> 2;
    const enc2 = ((b0 & 3) << 4) | (b1 >> 4);
    const enc3 = ((b1 & 15) << 2) | (b2 >> 6);
    const enc4 = b2 & 63;

    output += BASE64_CHARS[enc1];
    output += BASE64_CHARS[enc2];
    output += hasB1 ? BASE64_CHARS[enc3] : '=';
    output += hasB2 ? BASE64_CHARS[enc4] : '=';
  }
  return output;
}

function writeAscii(view: DataView, offset: number, text: string) {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

function buildPcmWavBase64(
  durationMs: number,
  sampleGenerator: (tSec: number, progress: number) => number
): string {
  const numSamples = Math.max(1, Math.floor((SAMPLE_RATE * durationMs) / 1000));
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  for (let i = 0; i < numSamples; i += 1) {
    const tSec = i / SAMPLE_RATE;
    const progress = i / numSamples;
    const raw = sampleGenerator(tSec, progress);
    const clamped = Math.max(-1, Math.min(1, raw));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  return uint8ToBase64(new Uint8Array(buffer));
}

function envelopeGain(progress: number, fadeRatio = 0.08): number {
  if (progress < fadeRatio) {
    return progress / fadeRatio;
  }
  if (progress > 1 - fadeRatio) {
    return (1 - progress) / fadeRatio;
  }
  return 1;
}

class SOSAudioService {
  private countdownUri: string | null = null;
  private alarmUri: string | null = null;
  private countdownPlayer: AudioPlayer | null = null;
  private alarmPlayer: AudioPlayer | null = null;
  private alarmRampTimer: ReturnType<typeof setInterval> | null = null;
  private alarmMaxTimer: ReturnType<typeof setTimeout> | null = null;
  private alarmSubscription: { remove: () => void } | null = null;
  private appStateSubscription: { remove: () => void } | null = null;
  private listeners = new Set<(snapshot: AlarmStateSnapshot) => void>();

  private snapshot: AlarmStateSnapshot = {
    status: 'idle',
    volumePercent: 0,
    message: null,
  };

  subscribeAlarmState(listener: (snapshot: AlarmStateSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener({ ...this.snapshot });
    return () => {
      this.listeners.delete(listener);
    };
  }

  getAlarmSnapshot(): AlarmStateSnapshot {
    return { ...this.snapshot };
  }

  private emit(next: AlarmStateSnapshot) {
    this.snapshot = next;
    this.listeners.forEach((cb) => cb({ ...next }));
  }

  private async ensureToneFiles(): Promise<{ countdownUri: string; alarmUri: string }> {
    const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
    if (!baseDir) {
      throw new Error('Local audio cache directory is unavailable.');
    }

    if (!this.countdownUri) {
      const target = `${baseDir}safespace_countdown_beep_v1.wav`;
      const info = await FileSystem.getInfoAsync(target);
      if (!info.exists) {
        const wavBase64 = buildPcmWavBase64(130, (tSec, progress) => {
          return Math.sin(2 * Math.PI * 660 * tSec) * 0.45 * envelopeGain(progress, 0.15);
        });
        await FileSystem.writeAsStringAsync(target, wavBase64, {
          encoding: FileSystem.EncodingType.Base64,
        });
      }
      this.countdownUri = target;
    }

    if (!this.alarmUri) {
      const target = `${baseDir}safespace_sos_alarm_v1.wav`;
      const info = await FileSystem.getInfoAsync(target);
      if (!info.exists) {
        const wavBase64 = buildPcmWavBase64(640, (tSec, progress) => {
          if (progress > 0.88) {
            return 0;
          }
          const freq = progress < 0.44 ? 940 : 720;
          return Math.sin(2 * Math.PI * freq * tSec) * 0.85 * envelopeGain(progress / 0.88, 0.05);
        });
        await FileSystem.writeAsStringAsync(target, wavBase64, {
          encoding: FileSystem.EncodingType.Base64,
        });
      }
      this.alarmUri = target;
    }

    return { countdownUri: this.countdownUri, alarmUri: this.alarmUri };
  }

  private async configureAudioSession() {
    await setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'duckOthers',
      allowsRecording: true,
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
    });
  }

  async playCountdownBeep(): Promise<void> {
    try {
      await this.configureAudioSession();
      const { countdownUri } = await this.ensureToneFiles();

      if (!this.countdownPlayer) {
        this.countdownPlayer = createAudioPlayer(countdownUri, { updateInterval: 250 });
        this.countdownPlayer.loop = false;
      } else {
        await this.countdownPlayer.seekTo(0);
      }

      this.countdownPlayer.volume = 0.35;
      this.countdownPlayer.play();
    } catch (error) {
      console.warn('[SOSAudio] Countdown beep unavailable:', error);
    }
  }

  stopCountdownBeep(): void {
    try {
      if (this.countdownPlayer) {
        this.countdownPlayer.pause();
        this.countdownPlayer.remove();
        this.countdownPlayer = null;
      }
    } catch (error) {
      console.warn('[SOSAudio] Error stopping countdown beep:', error);
      this.countdownPlayer = null;
    }
  }

  async startAlarm(): Promise<void> {
    this.stopCountdownBeep();
    this.stopAlarmInternal('idle', null);

    try {
      await this.configureAudioSession();
      const { alarmUri } = await this.ensureToneFiles();

      const volumeSteps = [0.25, 0.5, 0.75, 1.0];
      let stepIndex = 0;

      const player = createAudioPlayer(alarmUri, { updateInterval: 500 });
      player.loop = true;
      player.volume = volumeSteps[0];
      this.alarmPlayer = player;

      let playbackStarted = false;

      this.alarmSubscription = player.addListener('playbackStatusUpdate', (status) => {
        if (status.playing) {
          playbackStarted = true;
          return;
        }
        if (playbackStarted && !status.playing && this.snapshot.status === 'playing') {
          this.emit({
            status: 'interrupted',
            volumePercent: Math.round((player.volume ?? 0) * 100),
            message: 'Alarm paused by device audio focus or system interruption.',
          });
        }
      });

      this.appStateSubscription = AppState.addEventListener(
        'change',
        (nextState: AppStateStatus) => {
          if (nextState === 'active' && this.alarmPlayer && this.snapshot.status === 'interrupted') {
            try {
              this.alarmPlayer.play();
              this.emit({
                status: 'playing',
                volumePercent: Math.round((this.alarmPlayer.volume ?? 1) * 100),
                message: 'SOS alarm active and ramping volume.',
              });
            } catch {
              // Keep interrupted state if resume fails.
            }
          }
        }
      );

      player.play();
      this.emit({
        status: 'playing',
        volumePercent: 25,
        message: 'SOS alarm active (ramping gradually: 25%).',
      });

      this.alarmRampTimer = setInterval(() => {
        if (!this.alarmPlayer || this.snapshot.status === 'muted') {
          return;
        }
        if (stepIndex < volumeSteps.length - 1) {
          stepIndex += 1;
          const nextVol = volumeSteps[stepIndex];
          this.alarmPlayer.volume = nextVol;
          const pct = Math.round(nextVol * 100);
          this.emit({
            status: this.snapshot.status === 'interrupted' ? 'interrupted' : 'playing',
            volumePercent: pct,
            message:
              this.snapshot.status === 'interrupted'
                ? 'Alarm paused by device interruption.'
                : `SOS alarm active (${pct}% volume).`,
          });
        } else if (this.alarmRampTimer) {
          clearInterval(this.alarmRampTimer);
          this.alarmRampTimer = null;
        }
      }, 3000);

      // Bounded playback guard: automatically silence after 3 minutes if left unattended.
      this.alarmMaxTimer = setTimeout(() => {
        this.stopAlarmInternal('muted', 'SOS alarm auto-silenced after 3 minutes.');
      }, 180000);
    } catch (error) {
      console.warn('[SOSAudio] Failed to start alarm:', error);
      this.emit({
        status: 'error',
        volumePercent: 0,
        message: 'Alarm audio could not start on this device.',
      });
    }
  }

  muteAlarm(): void {
    this.stopAlarmInternal('muted', 'SOS alarm silenced (emergency remains active).');
  }

  stopAlarm(): void {
    this.stopCountdownBeep();
    this.stopAlarmInternal('idle', null);
  }

  private stopAlarmInternal(nextStatus: AlarmPlaybackStatus, message: string | null) {
    if (this.alarmRampTimer) {
      clearInterval(this.alarmRampTimer);
      this.alarmRampTimer = null;
    }

    if (this.alarmMaxTimer) {
      clearTimeout(this.alarmMaxTimer);
      this.alarmMaxTimer = null;
    }

    if (this.alarmSubscription) {
      this.alarmSubscription.remove();
      this.alarmSubscription = null;
    }

    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }

    if (this.alarmPlayer) {
      try {
        this.alarmPlayer.volume = 0;
        this.alarmPlayer.pause();
        this.alarmPlayer.remove();
      } catch (error) {
        console.warn('[SOSAudio] Error releasing alarm player:', error);
      }
      this.alarmPlayer = null;
    }

    this.emit({
      status: nextStatus,
      volumePercent: 0,
      message,
    });
  }
}

export const sosAudioService = new SOSAudioService();
