# [EXPERIMENTAL PROTOTYPE] DOT Capacitor WebView Wrapper — Reference Notes

> **Important Direction Notice:** This Capacitor WebView wrapper (`android/`, `capacitor.config.ts`, `mobile-shell/`) is preserved strictly as an **experimental prototype** for reference (deep-link schemes, bundle identifiers, Gradle setup, and visual assets). **Do not distribute the Capacitor WebView APK as the final DOT Mobile application.**
>
> **Active Native Mobile Application:** DOT's shipping native mobile application is built with **React Native + Expo + Expo Router** in `apps/mobile/`, documented in [docs/dot-mobile-native-architecture.md](./dot-mobile-native-architecture.md).

## 1. Architecture Summary & Remote-Server Trade-Offs (Experimental Prototype)

DOT uses **Capacitor** on top of the existing TanStack Start + React 19 + Vite + Supabase + Vercel platform — zero duplicate mobile backends, zero separate user identities, and zero competing venture or programme tables.

- **Application Name:** `BUILD` (`BUILD by DOT`)
- **Android Application ID / iOS Bundle ID:** `cv.dotlive.app`
- **Native Shell Entry (`webDir`):** `mobile-shell/` (bundled branded offline/connectivity recovery page configured as `server.errorPath`)
- **Remote Server Origin (`server.url`):** Configurable via `CAPACITOR_SERVER_URL` (defaults to `https://www.dotlive.cv`, avoiding apex `308` redirect hops)

### Documented Limitations of the Remote-Server Capacitor Approach
Because DOT's TanStack Start runtime executes server-side functions (`createServerFn` via `/_serverFn/*`) and API routes (`/api/v1/ping/*`, `/api/public/webhooks/*`) on Nitro/Vercel rather than as a pure static SPA:
1. **Active network required for live screens & mutations:** When the device launches completely offline, Capacitor renders `mobile-shell/index.html` with automatic network recovery instead of a cached full offline React bundle.
2. **Server deployment synchronization:** UI changes pushed to `feat/dot-unified-platform` appear inside the mobile app once the Vercel preview deployment (when `CAPACITOR_SERVER_URL` targets the preview URL) or production domain (`https://dotlive.cv`) is updated.
3. **Google OAuth inside Android WebView:** Google blocks OAuth inside embedded WebViews (`403 disallowed_useragent`). DOT handles this natively in `src/routes/auth.tsx` by opening Supabase Google OAuth via Chrome Custom Tabs (`@capacitor/browser`) and returning via the registered `cv.dotlive.app://auth-callback` scheme (requires `cv.dotlive.app://auth-callback` to be listed in Supabase Auth → URL Configuration → Redirect URLs). Email/Password and 6-digit Email OTP work natively in-app immediately.
4. **Live FCM push delivery:** Android 13+ notification permissions (`POST_NOTIFICATIONS`) and `@capacitor/push-notifications` registration hooks are wired, but sending remote push payloads requires adding an owner-owned Firebase `android/app/google-services.json` (gitignored, never committed).

---

## 2. Prerequisites & Local Environment

- **Node.js:** v20+ (verified on v24.14.1)
- **JDK:** OpenJDK 21 (`JAVA_HOME` configured)
- **Android SDK:** Platforms API 36+ & Build Tools 35/36 (`ANDROID_HOME` or `android/local.properties`)

Create `android/local.properties` (gitignored) pointing to your SDK if `ANDROID_HOME` is not globally exported:
```properties
sdk.dir=C\:\\Users\\Admin\\AppData\\Local\\Android\\Sdk
```

---

## 3. Sync & Build Commands

### Target a specific Vercel Preview or Staging URL (optional)
```powershell
$env:CAPACITOR_SERVER_URL = "https://<your-vercel-preview-url>.vercel.app"
npx cap sync android
```

### Build Debug APK (Direct Device Testing)
```powershell
npm run mobile:android:sync
npm run mobile:android:apk-debug
```
Output APK path:
`android/app/build/outputs/apk/debug/app-debug.apk`

### Install Debug APK on a Physical Android Device
**Option A — USB via ADB:**
```powershell
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```
**Option B — Direct Sideload:**
1. Transfer `app-debug.apk` to the Android device.
2. Open the file and allow installation from the chosen file manager / browser when prompted.
3. Launch **DOT** from the app drawer.

---

## 4. Release Signing (APK & Google Play AAB — Zero Secrets in Git)

Never commit `.keystore`, `.jks`, or `android/keystore.properties` files.

### Generate an upload keystore (one-time, stored securely outside the repo)
```powershell
keytool -genkeypair -v -storetype PKCS12 -keystore dot-upload.keystore -alias dot-release -keyalg RSA -keysize 2048 -validity 10000
```

### Configure signing via untracked `android/keystore.properties` OR environment variables
Create `android/keystore.properties` (gitignored):
```properties
storeFile=/absolute/path/to/dot-upload.keystore
storePassword=YOUR_STORE_PASSWORD
keyAlias=dot-release
keyPassword=YOUR_KEY_PASSWORD
```
(Or export `DOT_ANDROID_KEYSTORE_PATH`, `DOT_ANDROID_KEYSTORE_PASSWORD`, `DOT_ANDROID_KEY_ALIAS`, `DOT_ANDROID_KEY_PASSWORD` in CI.)

### Build Signed Release APK & Play Store AAB
```powershell
npm run mobile:android:apk-release
npm run mobile:android:aab-release
```
Outputs:
- Release APK: `android/app/build/outputs/apk/release/app-release.apk`
- Google Play Bundle (AAB): `android/app/build/outputs/bundle/release/app-release.aab`

---

## 5. Physical Android Device QA Checklist

Complete every check on a physical Android device before uploading to Google Play Internal Testing:

1. **Cold Launch & Branding:** DOT launcher icon renders cleanly (adaptive + round); dark emerald splash screen displays and hides smoothly; status bar matches dark/light theme without overlapping header content.
2. **Sign-In & Registration:** Email/Password sign-in, Email OTP sign-in, sign-up, and session persistence across app restart. Verify Google OAuth opens Chrome Custom Tabs and returns via `cv.dotlive.app://auth-callback` (once added to Supabase Redirect URLs).
3. **Hardware Back Button:** Navigates backward through DOT screens (`/dashboard` → `/build` → `/dot-build-programme`) and minimizes cleanly from root screens instead of unexpectedly crashing.
4. **Deep Links:** Verify `adb shell am start -W -a android.intent.action.VIEW -d "dot://dot-build-programme" cv.dotlive.app` and `https://dotlive.cv/scholarship` open DOT directly to the expected screen.
5. **DOT BUILD 2027 Flows:** Browse the `$100,000` package breakdown on `/scholarship`, submit a Route A or Route B waitlist entry, open `/dot-build-programme`, update skills, test mutual-consent team matching, and inspect resource entitlements.
6. **File Uploads & Camera Capture:** Upload a PDF/image and capture a live photo via the Camera button on `/dot-build-programme` 90-day deliverable evidence uploader.
7. **Core DOT Workspaces:** Verify mobile bottom dock across `Home`, `Build`, `FINDR`, `Invest`, and `Wallet` (including 5-destination Wallet navigation), plus Communities, Notifications drawer, and Profile settings.
8. **Offline & Recovery Handling:** Toggle Airplane Mode while in-app → confirm top offline banner appears cleanly; launch app while offline → confirm `mobile-shell/index.html` recovery UI loads and reconnects automatically when signal returns.
9. **Notifications Permission:** Open Notifications drawer → tap **Enable** → confirm Android 13+ notification runtime permission prompt appears cleanly.

---

## 6. Google Play Console Preparation (Internal Testing → Production)

1. Enroll in **Play App Signing** in Google Play Console and upload `app-release.aab` to the **Internal testing** track first.
2. Configure **App Links** verification by hosting `/.well-known/assetlinks.json` on `https://dotlive.cv` with the Play App Signing SHA-256 certificate fingerprint.
3. Prepare store listing assets:
   - App Name: `DOT — Venture Building & Capital`
   - Short Description (≤80 chars): `Build AI ventures, join DOT BUILD 2027, access FINDR & manage your DOT workspace.`
   - Full Description: Highlight DOT Build, DOT BUILD 2027 ($100,000 stated builder development package — not a fee), FINDR discovery, Communities, and DOT Wallet.
   - Privacy Policy URL (`https://dotlive.cv`), Data Safety form (Account info, optional documents/photos uploaded by user, analytics), Content Rating questionnaire, and 1080×1920 phone screenshots.
4. Complete closed/internal QA across Android 11–16 devices before promoting to Production (requires separate approval).

---

## 7. iOS Readiness (Requires macOS + Xcode)

> **Build Environment Disclosure:** This repository was prepared on Windows, where Xcode and iOS build toolchains are unavailable. No iOS `.ipa` or Simulator build has been claimed or generated here.

To initialize and build iOS on macOS with Xcode 16+ and CocoaPods:
1. Install the iOS platform package and generate the Xcode project:
   ```bash
   npm install @capacitor/ios
   npx cap add ios
   npx cap sync ios
   ```
2. Open `ios/App/App.xcworkspace` in Xcode:
   - Set **Bundle Identifier** to `cv.dotlive.app` and select your Apple Developer Team.
   - Add Associated Domains (`applinks:dotlive.cv`) and custom URL schemes (`dot`, `cv.dotlive.app`).
   - Add `NSCameraUsageDescription` and `NSPhotoLibraryUsageDescription` to `Info.plist`.
   - Enable Push Notifications capability if APNs is provisioned.
3. Archive in Xcode (`Product → Archive`) and upload to **App Store Connect → TestFlight** for internal testing before App Store submission.
