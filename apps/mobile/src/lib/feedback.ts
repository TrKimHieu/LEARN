import AsyncStorage from '@react-native-async-storage/async-storage';
import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/** Sinh bằng `npm run sounds`. */
const SOUNDS = {
  correct: require('../../assets/sounds/correct.wav') as number,
  wrong: require('../../assets/sounds/wrong.wav') as number,
  streak: require('../../assets/sounds/streak.wav') as number,
  finish: require('../../assets/sounds/finish.wav') as number,
};
type SoundName = keyof typeof SOUNDS;
export type FeedbackKind = 'select' | SoundName;

const KEY = 'learn.sound';
let soundOn = true;
const listeners = new Set<() => void>();

function apply(on: boolean) {
  soundOn = on;
  listeners.forEach((l) => l());
}
AsyncStorage.getItem(KEY)
  .then((v) => v === 'off' && apply(false))
  .catch(() => undefined);

export function setSoundOn(on: boolean) {
  apply(on);
  AsyncStorage.setItem(KEY, on ? 'on' : 'off').catch(() => undefined);
}

export function useSoundOn(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => soundOn,
    () => soundOn,
  );
}

const players = new Map<SoundName, AudioPlayer>();

function playerOf(name: SoundName): AudioPlayer {
  let player = players.get(name);
  if (!player) {
    if (players.size === 0) {
      // Theo nút gạt im lặng của máy, và không ngắt nhạc người dùng đang nghe.
      void setAudioModeAsync({
        playsInSilentMode: false,
        interruptionMode: 'mixWithOthers',
      }).catch(() => undefined);
    }
    player = createAudioPlayer(SOUNDS[name]);
    players.set(name, player);
  }
  return player;
}

let warmed = false;

/**
 * Tạo trình phát đầu tiên chặn app ~200 ms: làm sẵn khi vào phiên học, sau lúc màn trượt vào và mỗi
 * lần một tiếng, để khoảnh khắc đúng/sai không khựng.
 */
export function warmSounds() {
  if (warmed || !soundOn) return;
  warmed = true;
  (Object.keys(SOUNDS) as SoundName[]).forEach((name, i) =>
    setTimeout(
      () => {
        try {
          playerOf(name);
        } catch {
          // Lúc phát sẽ thử lại.
        }
      },
      600 + i * 150,
    ),
  );
}

function playSound(name: SoundName) {
  try {
    const player = playerOf(name);
    // Player dừng ở cuối sau lần phát trước, phải tua về đầu.
    void player.seekTo(0).catch(() => undefined);
    player.play();
  } catch {
    // Âm thanh chỉ là phụ hoạ: máy không phát được thì vẫn học tiếp.
  }
}

const thud = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

function vibrate(kind: FeedbackKind): Promise<void> {
  if (kind === 'select') return Haptics.selectionAsync();
  if (kind === 'wrong') {
    // Ba nhịp mạnh thay cho lắc màn hình: cảm được ngay cả khi không nhìn.
    for (const ms of [90, 180]) setTimeout(() => void thud().catch(() => undefined), ms);
    return thud();
  }
  if (kind === 'streak') return thud();
  return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

/** Rung + tiếng cho một khoảnh khắc khi học. Tắt âm thanh trong tab Hồ sơ thì vẫn còn rung. */
export function playFeedback(kind: FeedbackKind) {
  if (Platform.OS !== 'web') void vibrate(kind).catch(() => undefined);
  if (kind !== 'select' && soundOn) playSound(kind);
}
