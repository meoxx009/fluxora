# FLUXORA Authentication & OAuth Guide

This guide documents the **actual implemented authentication flow** (`apps/web`), rate-limit handling, and the **remaining external Dashboard setup** required for Google OAuth and custom SMTP.

## 1. Current Status (Honest)

| Item | Status |
|---|---|
| Supabase project ref parity (local web, local API, Vercel prod) | **Verified** (`skunnsphwhvxsolmohft`) |
| Email/Password Signup, Login, Sign out, Forgot/Reset Password | **Implemented & verified** |
| PKCE + `token_hash` `/auth/callback` route with open-redirect guard | **Implemented & verified** |
| In-flight double-submit guards + rate-limit error separation | **Implemented & verified** |
| `GoogleAuthButton` + OAuth PKCE client flow (18+ & consent gated) | **Code complete — Dashboard config pending** |
| Hosted Google OAuth provider (`google_enabled`) | **Pending owner setup (`false`)** |
| Hosted Confirm Email (`mailer_autoconfirm`) | **`true` (OFF — updated live in V9 via `supabase config push`)** |
| Hosted `site_url` & `additional_redirect_urls` | **Updated live** (`https://fluxora-web-three.vercel.app` + `/auth/callback` prod & local) |
| Custom SMTP provider (Resend / Brevo) | **Pending owner setup (needed only for password-reset emails)** |

## 2. Why `"Too many attempts"` Occurs

Audit of all auth call sites (`apps/web`) confirmed there are **zero** `useEffect`-driven auth calls and **zero** automatic retry loops. The `429` error comes directly from Supabase Auth:

- Supabase's built-in email provider enforces a strict **project-wide email send limit** (~2 confirmation/recovery emails per hour) when `mailer_autoconfirm` is `false`.
- Individual forms now use synchronous `inFlightRef` guards so one click sends at most **one** request.
- Error mapping (`apps/web/lib/auth-errors.ts`) separates:
  - `over_email_send_rate_limit` → *"Confirmation email limit reached. Please try again later or contact support."*
  - `over_request_rate_limit` / `over_sms_send_rate_limit` → *"Too many attempts. Please try again after the indicated cooldown."*
  - `email_not_confirmed` → *"Please verify your email before continuing."* (+ inline Resend button)
  - `invalid_credentials` → *"Email or password is incorrect."* (+ Forgot password link)
  - `provider_disabled` → *"Google sign-in is not enabled on this Supabase project yet..."*
  - `network_error` → *"Unable to connect. Check your internet connection and try again."*
- `useAuthCooldown` shows a live countdown **only** when the server returns a real `Retry-After` header (never fabricates a reset time).

## 3. Manual Setup: Google Cloud OAuth

1. Open **Google Cloud Console** → create/select your project.
2. Configure the **OAuth consent screen** (External or Internal, app name `FLUXORA`).
3. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
4. Application type: **Web application**.
5. **Authorized JavaScript origins:**
   - `https://fluxora-web-three.vercel.app`
   - `http://localhost:3000`
6. **Authorized redirect URI (exact Supabase callback):**
   - `https://skunnsphwhvxsolmohft.supabase.co/auth/v1/callback`
7. Copy the generated **Client ID** and **Client Secret**. Never commit or place the Client Secret in `apps/web`.

## 4. Manual Setup: Supabase Dashboard

### A. Enable Google Provider
**Authentication → Sign In / Providers → Google**
- Enable **Google**
- Paste **Client ID** and **Client Secret**
- Save

### B. Configure URL Configuration
**Authentication → URL Configuration**
- **Site URL:** `https://fluxora-web-three.vercel.app`
- **Redirect URLs:**
  - `https://fluxora-web-three.vercel.app/auth/callback`
  - `http://localhost:3000/auth/callback`

### C. Custom SMTP (recommended if keeping Confirm Email ON)
**Project Settings → Authentication → SMTP Settings**
- Configure Resend or Brevo (free tier) to lift Supabase's built-in email send limit for signup confirmation, password reset, and resend links.
- Never store SMTP credentials in frontend code.

### D. Confirm Email (Updated in V9)
- **Hosted setting is now OFF (`mailer_autoconfirm: true`, `enable_confirmations = false`).**
- Ordinary Email/Password signup returns a real active session immediately, records policy `v1.0` consent with the real user ID, refreshes SSR cookies, and redirects straight into `/app`.
- **No `"Verify your email to continue"` screen** is shown during normal signup. If a missing session ever occurs unexpectedly, `SignupForm` shows a configuration error instead of faking authentication.
- **Legacy unconfirmed accounts** created before V9 can be confirmed manually in Supabase Dashboard → Authentication → Users (existing data is preserved).

## 5. Consent & Age Attestation (V8 Update)

- **Email Signup:** Both checkboxes (*"I confirm that I am 18 years of age or older."* and Privacy/Terms acceptance) remain unchecked by default and strictly required before submission.
- **Google OAuth (Login & Signup):** Clicking **"Continue with Google"** or **"Sign up with Google"** immediately starts Supabase PKCE OAuth with **zero** checkbox or email/password form gating. A compact disclosure near the Google button keeps Terms & Privacy Policy visible without claiming Google verifies age or fabricating any `age_confirmed_18_plus` / `consents` record.
- **Server-Side Consent Gate:** On callback, FLUXORA never inserts a fake consent row for OAuth users. Existing Google users with a saved `public.consents` row enter `/app` directly. First-time OAuth users remain behind the server-side `ConsentGate` (`apps/web/app/app/layout.tsx`) to keep the project's explicit consent policy intact until they explicitly confirm policy acceptance (or until the owner chooses to alter that backend policy).
