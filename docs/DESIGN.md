# DESIGN.md: UI redesign spec v2 (Task 2c), light-only, premium

Save as `docs/DESIGN.md`. This replaces the earlier version. Read `docs/PLAN.md` first (section 19 overrides earlier sections). All values are **provisional** and live in one place (`src/styles/tokens.css` and `src/config/brand.ts`).

## 0. How Antigravity must work

- Show a plan first and **wait for my approval** before writing code.
- UI only. Do NOT touch `supabase/migrations`, RLS policies or grants.
- Explain each step briefly. I am a beginner. Use `npm.cmd` on Windows.

## 1. Goal and direction

The app should feel premium and quietly luxurious, like a private-bank or high-end editorial product: calm, spacious, precise. **Light theme only. No dark mode, no theme toggle, no ThemeContext.**

Luxury comes from restraint, not decoration:
- Generous whitespace (page max-width 1120px, 96px between landing sections, 32 to 40px between dashboard sections).
- A serif display font for headlines, a clean sans for everything else.
- Warm ivory paper, crisp deep-navy ink, and one gold detail used sparingly.
- Hairline borders, very soft shadows, slow subtle motion.

**Never use:** gradients, glassmorphism, neon, emoji, confetti, stock-photo clutter, or fake content. Never invent numbers, testimonials, user counts, company logos or "X students joined". Empty states are honest. No fake urgency, no guilt copy, no hidden opt-outs. Tone is understated and confident.

## 2. Design principles (psychology applied honestly)

| Principle | Where it shows up |
| --- | --- |
| Aesthetic-usability effect | Refined type, spacing and states make the app feel trustworthy |
| Hick's law | Few choices per screen; one primary action |
| Jakob's law | Familiar sidebar, tab bar, account menu |
| Goal-gradient, Zeigarnik | "Getting started" checklist with visible progress |
| Von Restorff | The navy primary button is the only filled button on a screen |
| Progressive disclosure | Locked cards explain how to unlock them |
| Supportive tone | Mistakes are information, never shaming |

## 3. Tokens (light only)

```css
:root {
  color-scheme: light;
  --color-bg: #FAF8F4;          /* ivory paper */
  --color-surface-2: #F3EFE6;   /* sidebar, quiet panels */
  --color-card: #FFFFFF;
  --color-ink: #14161F;
  --color-muted: #5B5F6B;
  --color-border: #E7E1D3;
  --color-primary: #0F1B3D;     /* deep navy: main buttons, active nav */
  --color-primary-hover: #1B2B5E;
  --color-gold: #B08D57;        /* DECORATIVE ONLY: hairlines, small marks, never text */
  --color-gold-ink: #7A5C26;    /* gold for text on ivory/white, 4.5:1 or better */
  --color-success: #1F7A5A;
  --color-warning: #B45309;
  --color-danger: #B42318;
  /* Mistake DNA: always paired with an icon and a text label */
  --dna-formula: #6D4BC4;       /* wrong formula */
  --dna-slip: #A15C07;          /* calculation slip */
  --dna-misread: #0B6A94;       /* misread */
  --dna-trap: #B0214A;          /* trap */
  --radius: 10px;
  --shadow-soft: 0 1px 2px rgba(20,22,31,.04), 0 8px 24px rgba(20,22,31,.06);
}
```

- **Fonts (self-hosted, free, no CDN):** `@fontsource-variable/fraunces` for headings and large numerals (weight 500 to 600), `@fontsource-variable/inter` for body and UI. Remove Geist.
- **Type scale:** 12 / 14 / 16 / 20 / 28 / 40 / 56 px. Headings in Fraunces with slightly tight tracking. Small uppercase labels in Inter, 12px, letter-spacing 0.08em, colour `--color-gold-ink`. Numbers use `font-variant-numeric: tabular-nums`.
- **Spacing:** 8px grid.
- **Shape:** 10px radius, 1px `--color-border` borders, `--shadow-soft` only on raised or hover elements.
- **Gold rule:** a 1px or 2px gold hairline (for example 48px wide under a section title) is the signature detail. Use it sparingly, never for text or buttons.
- **Icons:** `lucide-react`, 1.5px stroke.
- **Motion:** 200 to 300 ms ease-out, fades and small translateY only. Respect `prefers-reduced-motion`.
- **Focus ring:** 2px `--color-primary` with 2px offset, visible on every interactive element.

## 4. Components

Use shadcn/ui. Add through the CLI: `sidebar, card, tabs, progress, skeleton, tooltip, dropdown-menu, avatar, sheet, dialog, sonner, badge, separator, input, label`.

- Do **not** add `next-themes`. Configure `sonner` without it (light only).
- Restyle shadcn defaults to the tokens above; remove any `.dark` classes the CLI generates.

Build these reusable pieces in `src/components/ui-kit/`: `PageHeader`, `StatCard`, `EmptyState`, `LockedFeatureCard`, `RoundCard`, `ErrorState` (with retry), `ProgressChecklist`.

## 5. Screens

### 5.1 Landing `/`
Sticky quiet header (wordmark, section links, a "Sign in" link). Hero: Fraunces headline about finding why you lose marks and fixing it, one supporting sentence, and one navy "Continue with Google" button ("Go to dashboard" when signed in). Right side: a code-built diagnostic preview card showing the four Mistake DNA categories with honest `0/10` bars (no fake stats). Then "How it works" (3 numbered steps), four feature cards (Mistake DNA, Revenge queue, 20-second skip-or-solve, Marks-lost replay), a "Rounds coming soon" strip, a short FAQ, and a footer: "Practice only. Not affiliated with any company or recruiter." with a link to `/privacy`.

### 5.2 Login `/login`
Split layout. Left: calm explanation of the free aptitude workspace, no fake user counts. Right: sign-in card with a Google button. Under it: "We only read your name, email and photo." with a link to `/privacy`. Also loading, redirecting, mapped-error and unconfigured-env states.

### 5.3 Privacy `/privacy`
Simple placeholder notice: what Google profile data is used, no third-party analytics or trackers, back link.

### 5.4 App shell
- **Desktop:** collapsible left sidebar on `--color-surface-2` (light, not dark), active item in navy with white text. Learn: Dashboard, Practice, Mock test (Soon), Revenge queue (Soon). Rounds. Account menu at the bottom (Profile, Sign out). No theme switcher.
- **Phone:** bottom tab bar (Dashboard, Practice, Rounds, Profile), 44px+ touch targets, safe-area padding.
- Top bar: current page title.

### 5.5 Dashboard
Calm greeting with first name in Fraunces. `ProgressChecklist` (signed in done, complete profile, first practice set "Opens soon"). Four diagnostic cards, one per question: "Where am I losing marks?", "What's due for revenge?", "Which questions should I skip?", "Where did my time go?". Each shows an honest locked state such as "Answer 10 questions to unlock" with a `0/10` progress bar. The first card shows the four Mistake DNA chips (icon + label + colour). **No fake data.**

### 5.6 Practice
Tabs (All, Quantitative, Logical, Verbal). Topic cards with "Coming in the next update" and skeletons. No fake question counts.

### 5.7 Rounds
Grid of locked `RoundCard`s (Technical MCQ, Coding, Communication, HR Interview, Group Discussion, System Design). "Notify me" is **disabled** with the tooltip "Voting opens soon". No fake vote action.

### 5.8 Profile
Name, graduation year and target role, all required. Zod validation (name 1 to 80 characters, grad year 2000 to 2100, target role from an allow-list), inline errors on blur, save state, toast on success. Role and plan are read-only with a lock icon and the tooltip "Managed by the server".

## 6. States (every screen)

Loading (skeletons in the real layout), empty, error with retry, first use, very long text (truncate or wrap), and no permission.

## 7. Accessibility

- WCAG AA: text contrast at least 4.5:1, including gold text (use `--color-gold-ink`) and the Mistake DNA colours on their tinted backgrounds. Check these.
- Visible focus rings, skip-to-content link, semantic landmarks, full keyboard use.
- 44px touch targets. `aria-live` for toasts. Correct `html lang`.
- Colour is never the only signal.
- Disabled "Soon" nav items use `aria-disabled` and must not trap keyboard focus.

## 8. Performance

Route-level code splitting with `React.lazy`. No heavy new dependencies (no `react-hook-form`; use Zod with Input and Label). Use SVG or CSS instead of images. Fonts are self-hosted with `font-display: swap`. Report first-load bundle size before and after (baseline about 548 kB).

## 9. Security

- No secrets. No service/secret key in the frontend. Only the Supabase publishable key.
- No third-party scripts, analytics, fonts or CDNs. **No inline scripts** (CSP uses `script-src 'self'`).
- Never use `dangerouslySetInnerHTML`. Render Google-provided name and email as plain text. Google avatar `<img>` uses `referrerPolicy="no-referrer"`.
- Validate the profile form with Zod. Database limits stay the real enforcement.
- Validate any post-login redirect target: same-origin relative paths only, with a test.
- Client-side checks are never security. Role and plan are read-only; privileged UI depends on server data only.
- Do not log tokens or user data. Do not store auth tokens manually.
- Add `public/_headers` for Cloudflare Pages:

```
/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://lh3.googleusercontent.com; font-src 'self'; connect-src 'self' https://YOUR_PROJECT_REF.supabase.co wss://YOUR_PROJECT_REF.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
```

  Leave `YOUR_PROJECT_REF` as a clearly marked placeholder and tell me where to replace it. Check that Google sign-in still works after deploy.
- Run `npm.cmd audit` and report high or critical issues. Do not use `--force`.

## 10. Verification (do not claim a check you did not run)

- Render and check at 1440, 1280, 768 and 375 px (light only), keyboard-only navigation, and every state in section 6.
- If you cannot open a browser, say exactly which checks you could not run.
- Update Vitest tests for changed components. Run `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test` and `npm.cmd run build`, and report failures.

## 11. Out of scope

Dark mode, database changes, real "Notify me" voting, charts with real data, payments, AI features, and any new paid service.