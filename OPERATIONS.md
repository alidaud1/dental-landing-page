# Clinic operations and deployment

The redesign is prepared locally. Production must be configured and verified independently; a local working inbox does not prove delivery in the clinic's deployed environment.

## Enable the staff workspace

Choose a strong unique password and store it in a password manager. Generate its salted scrypt hash without putting the password in shell history:

```bash
read -rs -p 'New staff password: ' clinic_password
printf '%s' "$clinic_password" | node scripts/admin-password.mjs
unset clinic_password
```

Place the output in the server's private environment as `ADMIN_PASSWORD_HASH`. Do not prefix it with `VITE_`. Restart the server. Sessions use HttpOnly, SameSite=Strict cookies and expire after eight hours; HTTPS origins also get Secure cookies. Restarting invalidates sessions.

Use a full `SITE_ORIGIN`, e.g. `https://jaskanidentalcare.com`. For local testing use `http://localhost:8080`. `DEV_ORIGINS` is a comma-separated list for explicitly allowed local frontend origins; leave it empty in production. Mutation requests require an allowed Origin and JSON content type. Login and public request endpoints are rate limited.

For local setup, `npm start` loads `.env.local`. The app has no default admin credentials. Staff can change their password under Account & email. A changed password is stored as a salted hash in the private data file and takes precedence over the bootstrap environment value. There is no email-based password recovery. For administrator recovery, stop the service, back up the private data file, replace its `adminPasswordHash` with a new hash from the password script, then restart. Never edit the file while the service is running.

## Delivery and staff routine

When the staff server is configured, it saves requests before acknowledging them. A successful response means that the request is in the inbox, even if the optional email notification fails. Staff should monitor the inbox, not rely exclusively on email.

Set `WEB3FORMS_KEY` to the public Web3Forms form access key to enable email notifications, or use Account & email in the staff workspace. A saved admin setting takes precedence over environment values; saving an empty key disables notifications. Local startup can also reuse `VITE_WEB3FORMS_KEY`. After saving the request, the server returns this public key and a request-specific reporting token to the submitting browser. The browser sends FormData directly to Web3Forms, preserving the original website’s delivery route, then reports the outcome to the inbox. The server does not forward submissions to the public Web3Forms endpoint. Never put a private API token in either key setting; only UUID-format public form keys are accepted.

Docker needs the public key supplied at runtime; a key baked into the browser bundle is not automatically a server environment variable. Direct browser Web3Forms delivery remains available when the staff inbox is disabled. Notification states are `awaiting browser`, `accepted (browser reported)`, `failed (browser reported)`, or `unknown (browser reported)`. Acceptance is not proof of mailbox delivery. If the tab closes before reporting, the inbox retains the request and shows `awaiting browser`. Reported terminal outcomes are not automatically resent on retries.

Staff contact the patient, agree a clinician/time/duration, then mark the request confirmed. The server blocks overlapping confirmed appointments for the same clinician. This is a single-clinic manual workflow, not an integration with an external scheduling product. Confirmations and WhatsApp follow-up require a staff action; no automatic message is sent to patients. Appointment times are displayed/entered in Pakistan time.

The public form has an optional preferred day/time, not fabricated availability. Real public slot booking, automated reminders and rescheduling links should only be activated after the clinic provides its scheduling rules and delivery integrations.

## Storage and backups

Default local data directory: `.clinic-data/`. Production Docker directory: `/app/data`, backed by the `clinic-data` named volume. The private `clinic.json` contains content, appointment records and aggregate metrics; `media/` holds uploaded clinic/profile photographs. Neither the data file nor credentials are served publicly. Uploaded photos are intentionally public once their URL is known; do not upload patient records or private documents.

The server is designed for one process with a persistent local volume. Do not start multiple writers against the same data file. Writes use a temporary file and atomic rename; a failed write rolls the in-memory state back. Requests use idempotency identifiers to avoid duplicating a retried submission. For a multi-instance or higher-volume deployment, migrate persistence to a transactional database before scaling.

Back up the data file and media directory together using the host's encrypted backup system. Restrict host/volume access. Protect backups as patient data. The application does not encrypt the data file itself; use host/disk encryption and appropriate access controls. The clinic must choose a retention policy. Staff can delete requests, and historic backups should follow the same policy. A site-code rollback does not restore or erase patient data.

Content publishing checks revision numbers so one editor cannot silently overwrite another editor's changes. The last 15 content versions are stored privately. The client can restore any of these as a draft, inspect it in a same-origin preview, and explicitly publish. Imported content is normalized and validated before editing. Preview forms are disabled and preview mode does not record analytics. Drafts in the editor are not persisted until Publish is selected. Image upload happens immediately; publishing associates the new image with the public content. Previous images remain in the media directory until deliberately removed during maintenance.

Analytics retain only 90 days of daily event totals, without form fields, session identifiers or stored IP addresses. Counts are actions, not unique people or proven bookings. Set `ANALYTICS_ENABLED=false` to disable collection. Browser Do Not Track is respected.

## Content schema and editing

The server upgrades legacy content to schema version 2 in memory while preserving clinic edits and uploaded photos; the upgraded data is persisted on the next successful mutation. Empty lists stay empty. Deleted or hidden doctors/services disappear from public cards and booking choices; existing appointment history remains. Renaming a doctor updates active assignment names to preserve conflict checks. The initial built-in photographs now live under `/images/`, while uploads remain under `/media/`.

All public page headings, descriptions, navigation labels, hero/section copy, appointment form wording, privacy sections, multiple gallery images, logo, colours, search title/description and share image are managed in Website content. This is a structured editor: layout code, integrations outside this server and hosting are not editable as arbitrary code. Contact and welcome sections remain available. See CLIENT_GUIDE.md for client instructions.

## Production container migration

The old image used nginx for static files. The new image serves the website and API with Node on the same port 8080. Host nginx continues to terminate TLS and proxy traffic to it.

Before deploying the new image:

1. Preserve the exact current production image tag and existing configuration. The local legacy tag does not by itself identify the deployed image.
2. Update the VPS's `/opt/jaskani/docker-compose.yml` to the version in this repository. The deployment workflow does not automatically copy this file.
3. Ensure the new `clinic-data:/app/data` persistent volume is present. The rest of the container stays read-only and runs as the unprivileged `node` user.
4. Set `SITE_ORIGIN`, `ADMIN_PASSWORD_HASH` and, if wanted, `WEB3FORMS_KEY` in the VPS environment/Compose `.env`. Never commit them.
5. Keep host nginx's `X-Real-IP` override if `TRUST_PROXY=1` is used. The container's published port stays loopback-only. Disable `TRUST_PROXY` if another untrusted path can reach the container.
6. Update the existing host nginx site to `client_max_body_size 6m;`, validate with `nginx -t`, and reload nginx. The legacy setup used 1 MB, which rejects larger admin photo uploads; the API still limits decoded images to 3 MB. The bootstrap script now uses 6 MB for fresh installations.
7. Deploy the reviewed image, verify `/healthz` locally on the VPS (the host proxy blocks public access), `/api/status`, the public site and staff login. Test photo upload and perform a coordinated real booking/email delivery check with the clinic.

The Dockerfile copies the prerender renderer and the small set of React runtime dependencies needed for published content to render into HTML. The full frontend toolchain is excluded from the runtime image. Existing host security/HTTPS configuration should remain in place. Unknown paths return 404; admin entry pages carry noindex headers/metadata.

Existing GitHub deployment still runs on pushes to `main`. Development remains on `redesign/modern-dental`; no production deployment was performed for this update.

## Restore the previous design

Source revision `a1882e1` is tagged `backup/legacy-2026-12-12`. Local source/build archives are under `backups/legacy-2026-12-12/` and are excluded from source control. Archive contents have been kept separate from the new application and its data.

For production, use the retained previous image tag following `DEPLOYMENT.md`. Preserve the new data volume even if rolling back to a static image. A copy of the legacy built site can be extracted to a separate directory and served for comparison without replacing current work. Never extract a backup over a working tree with uncommitted changes.

Before releasing, verify that the exact old production image still exists. The local archives validate the local baseline; they are not evidence that a remote registry image remains available.
