/**
 * Vẽ mascot tĩnh cho widget Android từ chính dữ liệu mặt của app (`circle-data.ts`).
 * Chạy lại khi mascot đổi: `npx tsx scripts/gen-widget-mascot.ts`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BODY_R,
  DEFAULT_GAZE,
  EXPRESSIONS,
  FACE_BOX,
  GAZE,
  GAZE_TRAVEL,
  LOOK_AROUND,
  MOTION,
  MOUTHS,
  MOUTH_STROKE,
  POOLS,
  mouthFrame,
  mouthPath,
  toPath,
  type CircleState,
  type Ring,
} from '../src/components/mascot/circle-data';

const STATES: CircleState[] = ['excited', 'listening', 'angry', 'sad'];
const out = join(__dirname, '../modules/learn-widget/android/src/main/res/drawable');
mkdirSync(out, { recursive: true });

for (const state of STATES) {
  const i = POOLS[state][0]!;
  const dx = GAZE[i]![0] * LOOK_AROUND + DEFAULT_GAZE.x * GAZE_TRAVEL.x;
  const dy = GAZE[i]![1] * LOOK_AROUND + DEFAULT_GAZE.y * GAZE_TRAVEL.y;
  const rings = EXPRESSIONS[i]!.map((r) => r.map((p) => [p[0] + dx, p[1] + dy]) as Ring);
  const r = BODY_R;
  writeFileSync(
    join(out, `learn_widget_mascot_${state}.xml`),
    `<!-- Sinh từ scripts/gen-widget-mascot.ts, không sửa tay. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="200dp"
  android:height="200dp"
  android:viewportWidth="${FACE_BOX}"
  android:viewportHeight="${FACE_BOX}">
  <group android:pivotX="${r}" android:pivotY="${r}" android:rotation="${MOTION[state].tilt ?? 0}">
    <path android:fillColor="#1E2233" android:pathData="M0,${r}a${r},${r} 0,1 1,${2 * r} 0a${r},${r} 0,1 1,${-2 * r} 0Z" />
${rings.map((ring) => `    <path android:fillColor="#FAF8F5" android:pathData="${toPath(ring)}" />`).join('\n')}
    <path android:strokeColor="#FAF8F5" android:strokeWidth="${MOUTH_STROKE}" android:strokeLineCap="round" android:pathData="${mouthPath(mouthFrame(rings, MOUTHS[i]!), MOUTHS[i]!)}" />
  </group>
</vector>
`,
  );
}
