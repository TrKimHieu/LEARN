# LEARN mobile

Expo app in the LEARN monorepo. API types and schemas come from the workspace package `@learn/contracts` (`packages/contracts`).

Setup: `npm ci` at the repository root, then in this directory: npm run lint, npm run typecheck, npm test, npm run export. Adding dependencies: see [docs/dependencies.md](docs/dependencies.md).

Copy .env.example to .env and set an explicit EXPO_PUBLIC_API_URL origin. Set APP_ENV to development, preview or production. Preview and production require remote HTTPS; API paths already include /api/v1. The example API is a build placeholder. No Metro/LAN origin is inferred.

Run `npm run test:tooling` alongside the checks above, and typecheck plus mock tests after every contract change. `npm run mock` runs under `tsx` because the mock API loads contracts as TypeScript source. EAS builds from this directory upload the whole repository and install from the root lockfile.

New original-file imports are temporarily locked while the on-device text-only pipeline is prepared. Existing documents and lessons remain readable.

EAS channels are development/preview/production. All three profiles point to the backend `https://learnwebsite.id.vn` (backend `APP_URL`) via `eas.json` env; cloud builds do not read the local `.env`; change it there when the domain changes. Verify the configured Expo project/owner before building. Development client dependencies and signing still need setup. Native dependency changes need a new binary; runtime uses fingerprint policy. APK: `npm run build:apk`; web export does not validate a native binary.

See [store readiness roadmap](docs/STORE_READINESS_ROADMAP.md).

## Working offline

After one sign-in, the app works without a network. Data lives in one SQLite database per account and is removed on sign-out.

- The download icon next to **Học khoá này** on a course saves its lessons, exercises and answer keys. Lessons, practice and mistakes are then graded on the device; the server grades again when the attempt is sent.
- Decks and cards are cached whenever the app is online. They can be created, edited, deleted and reviewed offline.
- Changes wait in an outbox and are sent in order when the network returns. Repeated sends do not duplicate data.
- First sign-in, AI generation, uploads, sharing and credits need a network.

## Running without a backend

Run `npm run mock` for a local API with sample data (see `mock-api/README.md`).

For Android without QR scanning, start an Android Studio virtual device and run `npm run android`. This requires Android SDK Platform-Tools (`adb`) and Android Emulator, with `ANDROID_HOME` pointing to the installed SDK. If native dependencies are not present in the installed client, use a matching development build. `npm run web` provides a quick browser preview; it does not verify native OCR or SQLite behavior.
