import { Easing } from 'react-native-reanimated';

/** Một đường cong giảm tốc cho mọi cử chỉ: trượt vào chỗ rồi dừng, không nảy. */
const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);

export const TIMING = {
  /** Phản hồi nhỏ, hoặc thứ đang rời màn. */
  fast: { duration: 180, easing: EASE_OUT },
  /** Thứ đi vào hoặc về chỗ cũ. */
  base: { duration: 280, easing: EASE_OUT },
} as const;
