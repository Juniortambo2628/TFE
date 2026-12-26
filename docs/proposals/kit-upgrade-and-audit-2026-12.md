# Kit upgrade and audit plan (Dec 2026)

Reviewed on 26 Dec 2026 against TFE `main` at a577b87 and the OKJT kit at its
latest release. This is a plan: no application code has changed yet.

This repository is public, so the open security findings are not described
here. They are in a private note given to the owner, and they are PR 1 to
PR 3 below.

## 1. The kit upgrade

| Package | TFE has | Latest |
|---|---|---|
| `@okjt/ui` | 0.6.0 | **0.16.0** |
| `@okjt/dashboard` | 0.11.0 | **0.34.0** (needs ui 0.16) |
| `@okjt/inertia` | 0.1.0 | 0.1.0 (already current) |
| `okjt/laravel-kit` | 0.11.0 | **0.51.0** |
| `@okjt/site` | not used | 0.15.0 (phase 5 of the migration) |

**The bump is safe to make in one small PR.** It was tried on a copy of TFE:

| Check | TFE now | With the latest kit |
|---|---|---|
| Production build | passes | passes (kit shell chunk 28.8 → 32.4 KB gzip) |
| PHPUnit | 638 pass | 638 pass |
| JS tests | 261 pass | 261 pass |
| Playwright (desktop + phone) | 84 pass, 14 skipped | 83 pass, 14 skipped, 1 intermittent failure (*) |
| Theme file | current | regenerated, 2 new lines |
| 304 page visits, every role, 1440 and 390 px | baseline | same findings |
| Screenshots, institution + partner, 30 pages | baseline | 27 identical; one 0.04% change; two (Security) differ in height, most likely from extra test sign-ins in the login history |

(*) "Planner to paid booking" on a phone. It is not the kit: repeated six
times, it failed once on today's version and twice on the upgraded one. The
cause is the first bug in section 2.

No migration is needed, and nothing new turns on until TFE uses it.

### What arrives with the bump

- One current item in the sidebar. A ticketing partner's Sales page no longer
  marks Tickets too (TFE reported this one).
- One look for every kit dialog, no card shadows, sentence-case labels.
- Accessibility fixes: the account button's name, keyboard scrolling in the
  side panel, toolbar words kept on phones.
- `onAccent` and `accentOnFill` colours. They do in the kit what TFE's "no
  white text on amber, teal or blue" rule does by hand.

### What it does not fix

- The kit's contrast check cannot read TFE's theme: `accent` and `muted` are
  `hsl(var(--…))` because shadcn uses the same names. Give the base theme
  literal colours, then add `--check-contrast` to CI.
- Still missing in the kit, to raise there: a count badge per sidebar item, an
  option to leave out the current-item dot, and a page skeleton that sees an
  Inertia visit.

### TFE code the kit can now replace

One PR each, deleting TFE's copy in the same PR. Most of these were built in
TFE first. TFE's own tests for each stay and must still pass.

| Order | Kit piece | Replaces | Watch for |
|---|---|---|---|
| 1 | Stale-cookie middleware | `ForgetShadowedCookies` | same behaviour |
| 2 | Client error log | `ClientErrorController`, `lib/errorReporter` | keep the savings pages excluded |
| 3 | Health check and panel | nothing today | add the queue and scheduler |
| 4 | Page tags + sitemap | nothing today | built for single-page apps; the Blade layout needs an adapter |
| 5 | Media library | `MediaLibraryService`, `MediaPicker` | after PR 1, and after the kit has the matching change |
| 6 | Contact messages, FAQs | `ContactMessage` | one-off copy of rows |
| 7 | Privacy: export, erasure, retention | nothing today | decide the retention periods first |
| 8 | Site settings, page copy | `LandingContent` | move the `landing_v2_*` rows |
| 9 | M-Pesa, SMS, WhatsApp | `MpesaService`, `SmsService` | compare line by line; keep TFE's callback tests |
| 10 | Backups | nothing found in the repo | check what the VPS already does |

Web push has no kit equivalent; TFE keeps its own. Auth stays TFE's own, as
decided in `okjt-kit-migration.md`.

A new section in `config/okjt.php` replaces the kit's whole section, so copy
the full array when adding one.

## 2. Audit

How it was checked: every test suite; a crawl of 304 page visits as every role
at two widths with axe; probing tests on a copy; reading the controllers;
dependency audits; and read-only requests to the live site. No page
failed to load, threw a server or script error, ran off the screen or took
longer than 2.5 s.

Not checked: the production `.env`, server, logs and database; real Paystack,
M-Pesa and SMS; real phones; load.

### Dependencies

- Composer: 109 advisories in 16 packages. npm: 21, of which 6 are in
  production packages. The fixes are mostly patch releases.
- Nothing in CI looks for them, and Dependabot is off.
- `laragear/webauthn` (passkeys) is abandoned; its suggested replacement is
  `laravel/passkeys`, which the kit also uses.

### Bugs

| Finding | Where |
|---|---|
| **A visitor's trip can be lost at sign-up.** The planner sends an analytics request and the booking hand-off at the same moment; both save the session and the last one wins. When analytics wins, the visitor signs up and lands on an empty dashboard. Measured locally: lost 9 times in 28; without the analytics request, 0 in 24 | `TripPlannerDialog.jsx:217`, `POST /analytics/track` |
| Tribe links on the fan profile are 404 (they use the slug, the route wants the id) | `Fan/Profile.jsx:278` |
| The Terms link does nothing | `Auth/CompleteProfile.jsx:91` |
| Institution pages load the landing stylesheet and not the dashboard's. Every role does after signing in, until a refresh | `resources/views/app.blade.php` |
| A partner can attach a quote document, but no screen shows it to the fan | `Partner/DashboardController` |
| Two different payments landing at once on one booking can leave the paid total wrong: `BookingSettlement` takes no lock, where `TicketSettlement` does | `BookingSettlement` |
| Two-factor recovery codes are created but never shown or accepted, so a lost phone means a locked account | `TwoFactorService` |
| After the two-factor step everyone lands on the fan dashboard unless they were already heading somewhere, whatever their role | `TwoFactorChallengeController` |

### Accessibility

The existing axe test covers a few main pages; the crawl found more:

- Fields without labels: `/register`, a partner's request, an admin's partner
  page, the filter on `/admin/users`.
- Text too faint: Wallet, Savings Goals, a tribe's page, partner messages, the
  admin's partner page, the green line on a school partner's public hub.
- `/admin/content` has two main headings.

### House rules that have slipped

- Browser `confirm()` boxes: `Partner/Listings`, `Admin/ListingApprovals`,
  `Fan/LoanApplications`.
- About 27 bare `toLocaleDateString()` calls.
- Uploads outside `MediaLibraryService` in six controllers, so those files are
  neither compressed nor in the library.

### Missing

- No sitemap, and no title, picture or description when a page is shared on
  WhatsApp or social media.
- No way for a person to delete their account or download their data.
- No backup set up in the repo. The server may have its own.
- The content security policy is report-only and reports to nowhere, so it
  protects nothing and teaches nothing. Google Translate breaks it on every
  page.

### Weight and scale

- `public/` is 316 MB, including unoptimised stadium photos of 5 to 18 MB.
- Most lists load every row: 99 `get()`/`all()` calls against 12 paginated in
  the controllers. Fine with demo data; not measured with real volumes.

## 3. The work, in order

Every PR: Pint, PHPUnit, JS tests and Playwright green, plus a test that fails
without the change.

| PR | What | Done when | Size |
|---|---|---|---|
| **1** | Security, part 1 (private note) | its tests pass; the server's stored files are checked | M |
| **2** | Security, part 2 (private note) | its tests pass | M |
| **3** | Dependency patches; `composer audit` and `npm audit` in CI; Dependabot on | no high or critical advisory in production packages | M |
| **4** | **Kit bump** to ui 0.16.0, dashboard 0.34.0, laravel-kit 0.51.0, theme regenerated | the results in section 1 repeat in CI | S |
| **5** | The bugs above, the lost trip first: take the analytics route out of the session | each has a test; the booking test passes 20 times in a row | M |
| **6** | Accessibility, and the axe test extended to every role's pages | zero serious findings on all of them | M |
| **7** | House rules; tests that fail on `confirm()` and bare date formatting | tests in place | S |
| **8+** | Kit replacements, in the order of the table in section 1 | TFE's copy deleted | S each |
| **9** | Security policy: self-host or drop Google Translate, collect reports, then enforce | a week without reports, then enforced | M |
| **10** | Kit migration phase 4: partner pages, then the admin shell, then the fan shell | as in `okjt-kit-migration.md` | L |
| **11** | Long lists paginated, starting with the feed, stories and the admin lists; images re-encoded | pages measured with a large seed | M |
| **12** | Major versions, one at a time: passkeys package first, then Laravel 13, Inertia 3, Vite 8, and the rest | full suite each time | L |

PRs 1 to 3 come first. PR 4 is independent of them, and so is the lost-trip fix, which can go out at
once because it costs bookings. Anything touching sign-in, payments or security
headers gets Kevin's review, as the migration plan says.

## 4. Decisions for the owner

1. **Google Translate**: keep it (and allow it in the policy) or drop it. It
   loads on every page, savings included. Recommended: drop it.
2. **Retention**: how long to keep contact messages, closed accounts and
   analytics rows.
3. **Payments**: tickets cannot be sold in production until the Paystack or
   M-Pesa keys are set, and M-Pesa is sandbox until Go Live.
4. **The fan Store**: checkout says "coming soon". Finish it or hide it.
