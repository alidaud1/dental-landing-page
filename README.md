# Jaskani Dental Care

A responsive dental website with a locally authored interactive 3D tooth, treatment explorer, dentist selection, and three ways to contact the clinic: phone, WhatsApp and appointment form.

The current Google Maps destination is the clinic-provided link: https://maps.app.goo.gl/6Mppky9PFgNH1QDF7.

## Run locally

Requires Node 22.16+ and npm. Install dependencies with `npm ci`.

```bash
npm run build
npm start
# http://localhost:8080
```

For frontend development, run `npm start` for the API and `npm run dev` in another terminal. Vite proxies `/api` and `/media` to port 8080. Set `DEV_ORIGINS=http://localhost:5173,http://127.0.0.1:5173` in `.env.local` for same-origin write checks.

| Command | Purpose |
|---|---|
| `npm run dev` | Vite development server |
| `npm run build` | Type-check, client build and HTML prerender |
| `npm start` | Website and optional clinic operations API |
| `npm run lint` | Source checks |
| `npm test` | API integration tests with temporary records and no email |
| `npm run test:browser` | Chromium regression tests with an isolated test server |
| `npm run format` | Format source code |

For browser tests, run `npx playwright install chromium` once, or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to an installed Chromium binary. Tests use port 4174 and synthetic patient details. They never deliver clinic email. Screenshots are written under `/tmp/jaskani-redesign`.

## Booking behavior

- **Call:** opens `tel:+923151932127`.
- **WhatsApp:** opens the clinic number with an optional treatment/request message. The visitor reviews it and presses Send.
- **Form:** requests a callback. It does not promise an appointment until the clinic agrees a time.

Delivery selection is explicit:

1. `VITE_APPOINTMENT_ENDPOINT`, if set, receives the JSON request.
2. Otherwise, an enabled local operations server saves the request to its protected inbox. The browser then sends an email notification directly through Web3Forms using the public form key configured in `WEB3FORMS_KEY` or `VITE_WEB3FORMS_KEY`, and reports its outcome separately.
3. Otherwise, the existing `VITE_WEB3FORMS_KEY` sends directly to Web3Forms.
4. With neither route available, the form clearly states that nothing was sent and offers calling/WhatsApp.

The form validates names, Pakistani phone formats, consent and preferences. It preserves input after failure, aborts requests that take too long, and uses an idempotency key for retries through the included backend. Web3Forms direct mode does not guarantee duplicate prevention after an ambiguous network timeout.

`VITE_*` settings are public build-time values. Never place an SMTP password or staff credential in one. Changing those values requires a rebuild. Server-only settings are read at startup.

## Staff workspace

The client can manage doctors, services and categories, multiple gallery photos, FAQs, page copy, section order and visibility, contact details, booking wording, privacy text, branding and search metadata. Collections support add, edit, hide, reorder and delete. Preview does not publish or submit bookings. Fifteen earlier content versions are kept, with restore-as-draft and JSON import/export. Account settings support password changes and public Web3Forms key updates.

See [CLIENT_GUIDE.md](CLIENT_GUIDE.md) for the client’s everyday instructions.

Visit `/admin`. It remains disabled until `ADMIN_PASSWORD_HASH` is configured. There is no default password. See [OPERATIONS.md](OPERATIONS.md) for setup, security boundaries, backups and deployment.

The workspace supports:

- New/contacted/confirmed/cancelled appointment requests.
- Clinician, agreed time and duration, with overlap checks.
- Staff notes, phone/WhatsApp follow-up and permanent deletion.
- Email-notification status separate from receipt in the inbox.
- Editable clinic information, treatments, dentist biographies, FAQs and clinic-gallery text.
- PNG/JPEG/WebP photo uploads for the clinic and existing dentist profiles.
- Daily totals of selected contact/booking interactions, with no form details in analytics.

Patient follow-up is manual. Marking a request confirmed does not send a patient message. Automatic reminders, live third-party diary synchronization and public instant booking require the clinic's operational choices and are not enabled.

## Content and rendering

`shared/content.json` is the common default for React, server validation, metadata and the staff editor. Operational edits are saved separately in the data directory. The server renders published content into initial HTML, so updates are visible before JavaScript executes. Static-only hosting uses the built content snapshot and direct form delivery, without the staff API.

Only the actual clinic photograph is used in the clinic-tour section. No invented reviews, credentials, fees or opening times are shown. Hours and clinician qualifications remain editable for confirmed details. The clinic's supplied Maps link is used directly.

The 3D model is authored procedurally in `src/lib/toothScene.ts` and is illustrative, not an anatomical diagnostic tool. It has no external model/texture dependency. The renderer is loaded separately when needed, renders on demand, pauses off-screen and respects reduced motion. A static SVG remains available if WebGL cannot initialize or its context is lost.

The core content, form logic and contact routes are available independently of WebGL. Build output includes prerendered homepage/privacy/staff entry pages and structured data generated from all twelve treatments.

## Preserved version

- Git tag: `backup/legacy-2026-12-12`, source revision `a1882e1`.
- Work branch: `redesign/modern-dental`.
- Local archives: `backups/legacy-2026-12-12/source.tar.gz` and `production-build.tar.gz`.

The source archive excludes local environment values. The compiled old build is preserved as a working static snapshot. These archives are ignored by Git; retain a separate copy if needed. See [OPERATIONS.md](OPERATIONS.md) before deployment or restoration.
