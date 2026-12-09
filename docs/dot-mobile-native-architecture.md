# BUILD by DOT Mobile — Native Application Architecture & Design System Specification

> **Status:** Phase A & Phase B Active Implementation (React Native + Expo SDK 58 + Expo Router)
> **Product Identity:** **BUILD** (`BUILD by DOT`), within the **DOT** ecosystem operated by **Avantage Group**. Internal folder, package (`@dot/mobile-shared`), slug (`dot-mobile`), and bundle ID (`cv.dotlive.app`) identifiers are preserved for backward compatibility.
> **Scope:** Independent native Android & iOS builder application consuming BUILD's canonical Supabase identity and versioned REST backend.

---

## 1. Executive Architecture Decision

DOT Mobile is a **genuinely native React Native + Expo application** located at `apps/mobile/`, backed by shared pure-TypeScript contracts and design tokens in `packages/dot-mobile-shared/` and versioned mobile REST endpoints at `src/routes/api/v1/mobile/*`.

### Why this repository structure (preserving root web app)
The existing DOT web application (`src/`, `vite.config.ts`, `package.json`) is a Lovable + Vercel TanStack Start v1 (`vite@8`, `react@19.2`, Nitro Vercel preset) project whose deployment root is the repository root. Moving `src/` into `apps/web/` would break Vercel root builds, Lovable synchronization, and Drizzle paths.

Instead, DOT uses a **safe hybrid monorepo architecture**:

```text
dotlive/                                 ← Canonical DOT Web App & Backend API (root preserved for Vercel/Lovable)
├── src/
│   ├── lib/mobile/api-auth.server.ts    ← Bearer JWT verification + RLS-scoped Supabase client for mobile REST
│   ├── lib/mobile/griot.server.ts       ← Server-side GRIOT integration evaluator & context proxy
│   └── routes/api/v1/mobile/            ← Versioned authenticated mobile REST endpoints
│       ├── bootstrap.ts                 ← Startup identity, roles, feature flags, stats
│       ├── home.ts                      ← Role-adaptive Home Command Centre payload
│       ├── onboarding.ts                ← Progressive builder onboarding & role update (SEC-01)
│       ├── ventures.ts                  ← List user ventures + create venture draft RPC
│       ├── network.ts                   ← Builder/venture/community discovery + Ping handoff
│       ├── learn.ts                     ← Builder learning paths, academy progress & DOT BUILD track
│       ├── profile.ts                   ← Unified builder identity read/update + entitlements
│       └── griot.ts                     ← Contextual GRIOT AI companion status & prompt bridge
├── packages/
│   └── dot-mobile-shared/               ← Zero-DOM, zero-Node shared TypeScript package
│       ├── src/tokens.ts                ← Canonical DOT Dark Ink & Light Alabaster design tokens
│       ├── src/contracts.ts             ← Shared Zod schemas, API DTOs, onboarding options, deep-link mapper
│       └── src/index.ts
├── apps/
│   └── mobile/                          ← Native Expo + React Native + Expo Router mobile app
│       ├── app/                         ← File-based native navigation (Auth, Onboarding, Tabs, Modals)
│       ├── src/                         ← Native design primitives, theme provider, SecureStore auth, API client
│       ├── assets/                      ← Native app icons, adaptive icon, splash screen
│       ├── app.config.ts                ← Environment-isolated Expo config (dev / staging / prod)
│       ├── metro.config.js              ← Monorepo-aware Metro resolver for packages/dot-mobile-shared
│       └── package.json                 ← Isolated React Native dependency tree (no Vite/React DOM collision)
├── android/                             ← [EXPERIMENTAL PROTOTYPE — DO NOT DISTRIBUTE AS FINAL APP]
├── capacitor.config.ts                  ← [EXPERIMENTAL PROTOTYPE — Capacitor WebView wrapper]
└── mobile-shell/                        ← [EXPERIMENTAL PROTOTYPE — Capacitor offline shell]
```

### Distinction from the Experimental Capacitor Prototype
| Dimension | Experimental Capacitor Prototype (`android/`, `capacitor.config.ts`) | DOT Native Mobile (`apps/mobile/`) |
| --- | --- | --- |
| Rendering | Embedded Android WebView loading `https://www.dotlive.cv` | Real native Android & iOS views (React Native New Architecture / Fabric) |
| Navigation | Browser history & web routes | Native Stack, Bottom Tabs, and Modal Sheets via Expo Router |
| Auth & Storage | WebView localStorage / cookies | Native `expo-secure-store` (Android Keystore / iOS Keychain) + PKCE OAuth |
| Offline UX | Static offline fallback HTML page only | Native UI shell + cached read-only state via local storage + live reconnect banner |
| Status | Preserved for reference (assets, deep-link schemes, Gradle findings). **Not** the shipping DOT product. | Primary native mobile application for Android APK/AAB & iOS TestFlight/App Store. |

---

## 2. How DOT Mobile Consumes Existing DOT Services

DOT Mobile creates **zero duplicate databases, zero duplicate user identities, and zero duplicate venture records**:

1. **Unified DOT Identity (Supabase Auth + `public.profiles` + `public.user_roles`):**
   - Mobile authenticates directly against the same Supabase Auth project using `@supabase/supabase-js` with an `expo-secure-store` adapter (`autoRefreshToken: true`, `persistSession: true`, `detectSessionInUrl: false`).
   - Supports Email + Password sign-in/sign-up, Email OTP verification (`signInWithOtp` / `verifyOtp`), Password Reset, and Google OAuth via native system browser (`expo-web-browser` + `expo-auth-session` PKCE returning to `dot://auth-callback`).
   - A builder who signs up on mobile can immediately sign in on web (and vice versa) with the exact same `auth.users.id`, `dot_id`, roles, ventures, and DOT BUILD 2027 records.
2. **Versioned Authenticated REST API (`/api/v1/mobile/*`):**
   - TanStack Start's internal `/_serverFn/*` RPC protocol relies on compiler-generated web bundle hashes and browser adapters; React Native must not import browser modules or depend on private RPC hashes.
   - Every `/api/v1/mobile/*` route verifies the `Authorization: Bearer <jwt>` token server-side via `supabase.auth.getClaims(token)` and instantiates a **RLS-scoped Supabase client** bound to that token.
   - Sensitive mutations reuse DOT's canonical server-side guards:
     - **SEC-01 Role Safety:** `resolveSelfAssignableRoleUpdate()` prevents self-assigning `admin`, `super_admin`, `moderator`, `investor`, or `capital_partner`.
     - **Canonical Ventures:** Venture creation invokes the existing `create_venture_draft` RPC against `public.ventures` and `public.venture_members`.
     - **DOT BUILD 2027 Isolation:** Reads `dot_build_*` tables safely (handling environments where migration `0013` is pending) and stays strictly isolated from legacy `challenge_*` and `wallets`/`ledger_entries`.
3. **Ping Integration (Separate Communication Platform):**
   - DOT Mobile does **not** rebuild Ping messaging. It reads `ping_identity_links` and launches Ping conversations/channels via validated deep links (`buildPingDeepLink`).
4. **GRIOT AI Integration (External Companion Service):**
   - Governed by the `griot_enabled` feature flag and server-side `GRIOT_API_BASE_URL` / `GRIOT_API_KEY` env vars.
   - Never exposes AI provider keys in the mobile binary and never fabricates responses when GRIOT backend credentials are unconfigured.

---

## 3. Environment & Account Isolation

`apps/mobile/app.config.ts` supports three isolated build variants controlled by `EXPO_PUBLIC_APP_ENV` (`development`, `staging`, `production`):
- **Android Application ID / iOS Bundle ID:**
  - Production: `cv.dotlive.app` (`DOT`)
  - Staging: `cv.dotlive.app.staging` (`DOT Staging`)
  - Development: `cv.dotlive.app.dev` (`DOT Dev`)
- **SecureStore Namespace Prefix:** `dot_auth_${appEnv}_*` — prevents staging and production tokens or accounts from ever colliding on the same device.
- **API Base URL:** Configured exclusively via `EXPO_PUBLIC_DOT_API_URL` (no silent fallback from staging to production).

---

## 4. Mobile Information Architecture & Screen Map

```text
app/
├── _layout.tsx                       ← Root Provider Stack (Theme, QueryClient, Auth, Deep-Link Listener)
├── index.tsx                         ← Smart Entry Gate (Unauthenticated → /(auth)/welcome | Needs Onboarding → /(onboarding) | Ready → /(tabs))
├── (auth)/
│   ├── _layout.tsx                   ← Native dark-ink Auth stack
│   ├── welcome.tsx                   ← Editorial Welcome & Product Value Proposition (universal builder positioning)
│   ├── sign-in.tsx                   ← Email/Password, Email OTP Code, Google OAuth (PKCE), Password Reset
│   └── sign-up.tsx                   ← Create DOT Account + Email Verification state
├── (onboarding)/
│   ├── _layout.tsx                   ← Progressive, skippable onboarding stack
│   └── index.tsx                     ← 4-step mobile-first flow:
│                                        1) Name, username & location
│                                        2) Builder role & primary objective (Create / Join / Learn / Explore)
│                                        3) Industry focus, experience level & core skills
│                                        4) Personalised Home preview & Enter DOT
├── (tabs)/                           ← Native 5-Destination Bottom Tab Bar + Contextual GRIOT FAB
│   ├── _layout.tsx                   ← Custom tactile DOT Tab Bar (safe-area aware, haptic feedback)
│   ├── index.tsx                     ← HOME: Personalised Builder Command Centre
│   ├── build.tsx                     ← BUILD: Ventures portfolio, Create Venture sheet, Milestones, DOT BUILD 2027 module card
│   ├── network.tsx                   ← NETWORK: Discover Builders, Cofounders, Ventures, Communities + Ping handoff
│   ├── learn.tsx                     ← LEARN: Practical Builder Paths, Academy Progress, Stage-recommended Courses & DOT BUILD Education
│   └── profile.tsx                   ← PROFILE: Unified Builder Identity, DOT ID, Skills, Ventures, Verification, Theme, Settings
├── griot.tsx                         ← Modal Sheet: Contextual GRIOT AI Builder Companion
├── venture/
│   └── new.tsx                       ← Native Modal: Create Venture Draft (writes to canonical public.ventures)
└── programme/
    └── dot-build-2027.tsx            ← Native Module Screen: DOT BUILD 2027 ($100K Builder Package, Route A/B status, Milestones, Entitlements)
```

---

## 5. Mobile Design System Specification

Derived directly from DOT's OKLCH web system (`src/styles.css`), translated to precision sRGB hex/rgba tokens for React Native with **Dark Ink as default** and **Architectural Alabaster Light Mode** parity (all text contrast ≥ 4.5:1 WCAG AA):

### Color Architecture (`packages/dot-mobile-shared/src/tokens.ts`)
| Token | Dark Ink (Default) | Architectural Alabaster (Light) | Role |
| --- | --- | --- | --- |
| `canvas` | `#07120E` | `#F5F7F6` | Root screen background |
| `surface` | `#0D1C16` | `#FFFFFF` | Primary cards & sheets |
| `surfaceElevated` | `#13261F` | `#EDF2EF` | Elevated controls, inputs, chips |
| `surfaceMuted` | `#193027` | `#E3EBE6` | Subtle progress tracks & separators |
| `heroInk` | `#0A1913` | `#0A1913` | Signature dark-emerald command hero (preserved in both themes) |
| `ink` | `#F3F7F5` | `#111E19` | Primary typography |
| `inkSecondary` | `#A7B8B0` | `#4E625A` | Secondary copy & labels |
| `inkMuted` | `#748A80` | `#6D8078` | Captions & metadata |
| `emerald` | `#3CC48A` | `#1B7A54` | Primary action, progress, live indicator |
| `emeraldSoft` | `rgba(60, 196, 138, 0.14)` | `rgba(27, 122, 84, 0.10)` | Tinted emerald surfaces |
| `gold` | `#DFB35C` | `#9A7222` | Restrained milestone/achievement/premium accent |
| `goldSoft` | `rgba(223, 179, 92, 0.14)` | `rgba(154, 114, 34, 0.10)` | Tinted gold surfaces |
| `danger` | `#E65C4F` | `#C8372D` | Destructive actions & validation errors |
| `border` | `rgba(243, 247, 245, 0.10)` | `rgba(17, 30, 25, 0.10)` | Hairline structural strokes |

### Typography, Geometry & Interaction Rules
- **Typefaces:** Display headlines (`Bricolage Grotesque` / geometric fallback), UI body (`Plus Jakarta Sans` / system sans), metrics & DOT IDs (`JetBrains Mono` / tabular numerals). Dynamic font scaling supported (`allowFontScaling: true`, capped cleanly via `maxFontSizeMultiplier`).
- **Nested Corner-Radius Math:** Outer card `20px`, inner block at `12px` padding = `8px`; Hero card `24px`, inner tile at `12px` padding = `12px`; Pill CTA `999px`.
- **Spacing Scale:** 4pt base rhythm (`4, 8, 12, 16, 20, 24, 32, 40`). Minimum touch target `44x44pt`.
- **Haptics:** Subtle tactile feedback (`expo-haptics`: `selectionAsync` on tab/chip switches, `impactAsync(Light)` on primary actions, `notificationAsync(Success)` on saved profile/venture).
- **Anti-Slop Constraints:** No gratuitous neon glows, no stacked glass blur layers, no fabricated vanity metrics, no crammed desktop tables. Every card has one primary focus and clean vertical rhythm.

---

## 6. Phased Delivery Plan

- **Phase A (Completed now):** Architecture audit, hybrid monorepo design, Capacitor prototype separation, shared contracts & tokens (`packages/dot-mobile-shared`), versioned authenticated Mobile REST API (`src/routes/api/v1/mobile/*`), and Expo SDK 58 native scaffold (`apps/mobile/`).
- **Phase B (Completed now):** Full mobile design system primitives, Dark/Light theme engine, 5-destination native tab navigation + GRIOT modal, genuinely native Onboarding & Auth (Email/Password, Email OTP, Google PKCE, SecureStore), live Home Command Centre, and functioning Build, Network, Learn, Profile, Create Venture, and DOT BUILD 2027 native screens.
- **Phase C–E (Next iterations):** Deep Venture Workspace (milestones, team invites, native camera/document uploads to Supabase Storage), full Network collaboration requests & Ping OAuth link, interactive Learn module player, push notification token registration (FCM/APNs), and offline-first query persistence.
- **Phase F (Release):** Physical Android/iOS QA, EAS/Gradle signed APK + Play Store AAB, TestFlight/App Store submission, and official DOT website download page.

---

## 7. Store-Readiness & Release Gate Matrix (Honest Status)

### Completed in Repository (Verified)
- **Opaque RGB iOS App Icon (`apps/mobile/assets/icon.png`):** Re-encoded as 1024×1024 24-bit RGB (PNG `colorType = 2`, zero alpha channel) via `apps/mobile/scripts/generate-assets.mjs`, eliminating Apple App Store Connect `ITMS-90717` / `ITMS-90705` rejection.
- **Environment-Isolated App Identity & URL Schemes (`apps/mobile/app.config.ts`):** Separate package/bundle IDs (`cv.dotlive.app`, `.staging`, `.dev`), separate SecureStore namespaces, and environment-distinct custom schemes (`dot`, `dot-staging`, `dot-dev`) preventing intent collisions on multi-env test devices.
- **Android Manifest & Permission Hardening:** `allowBackup: false`, explicit `blockedPermissions` (`RECORD_AUDIO`, `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`), and production-only `autoVerify` App Links intent filters.
- **iOS Compliance Metadata:** Explicit `ios.buildNumber`, `ITSAppUsesNonExemptEncryption: false`, camera & photo-library usage strings, and production-only `associatedDomains`.
- **Cold-Launch Auth & Deep-Link Hardening:** `DeepLinkBridge.tsx` exchanges PKCE `?code=` / `#access_token` tokens on cold-start `auth-callback` links; `resolveNativeDeepLinkPath` supports `/build/ventures/<uuid>`, `/reset-password`, and all environment schemes; `AuthProvider` uses `MOBILE_ENV.apiBaseUrl` for password resets.
- **Offline Cache & Storage Isolation:** `clearMobileCacheForUser` purges all dynamic per-user cache keys (including `venture_*`) via `AsyncStorage.getAllKeys()` on sign-out; mobile venture uploads target canonical `venture-documents/ventures/<ventureId>/...` backed by migration `0015` RLS policies, and attached documents open via short-lived signed URLs.
- **Universal Links & App Links Templates:** `public/.well-known/assetlinks.json` and `public/.well-known/apple-app-site-association` templates added in `public/.well-known/`.
- **Public Legal Routes:** `/privacy` (`https://dotlive.cv/privacy`) and `/terms` (`https://dotlive.cv/terms`) published for Google Play & App Store Connect metadata requirements.

### External Owner / Store-Account Blockers (Not Claimed as Complete)
The following require owner-controlled store accounts, signing credentials, or macOS/EAS cloud infrastructure outside this repository:
1. **Google Play Console & Release Signing:** Owner Play Console account, upload keystore, Play App Signing enrollment, and replacing `REPLACE_WITH_GOOGLE_PLAY_APP_SIGNING_SHA256_FINGERPRINT` in `public/.well-known/assetlinks.json`.
2. **Apple Developer Program & iOS Build Toolchain:** Owner Apple Developer Team ID (replacing `REPLACE_WITH_APPLE_TEAM_ID` in `public/.well-known/apple-app-site-association`), App Store Connect app record, and macOS + Xcode or EAS Build (`EAS_PROJECT_ID`) to compile and upload an `.ipa` to TestFlight.
3. **Push Notification Credentials:** Owner Firebase project (`google-services.json` for FCM) and Apple APNs key for remote push delivery.
4. **Supabase Auth Redirect Allowlist:** Add `dot://auth-callback`, `dot-staging://auth-callback`, and `dot-dev://auth-callback` in each Supabase environment's Auth → URL Configuration → Redirect URLs.
5. **Physical Device QA & Store Assets:** End-to-end verification on physical Android and iOS devices plus App Store / Play Store screenshots, Data Safety form, and Privacy Nutrition Labels before public submission.
