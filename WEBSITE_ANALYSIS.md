> Historical assessment before implementation. The redesign, backups and clinic workspace have since been implemented. See `IMPLEMENTATION_NOTES.md` and `OPERATIONS.md` for the current state.

Website review and proposed redesign — Jaskani Dental Care

The website can become substantially more distinctive and easier to use while retaining its existing React components, content structure and appointment integration. My recommendation is a shorter patient journey, stronger emphasis on the real dentists, and one carefully designed 3D tooth experience. Preserve the current release before implementing that redesign.

This is an assessment and proposal, not an implemented redesign. Application source files were not changed. No backup tag, production deployment or live appointment submission was made.

**Scope and evidence.** Reviewed the page composition, all section components, clinic/service/team/FAQ/gallery/review data, navigation, appointment adapter and validation, overlay behavior, animation hooks, styles, metadata and deployment rollback documentation. Built the local production bundle and tested it in Chromium at widths from 320px to 1440px. The production URL could not be retrieved through the web tool; findings describe this checkout, not a verified production deployment. Local baseline commit: `a1882e1`.

`npm run build` and `npm run lint` passed. No browser JavaScript exceptions occurred during the exercised flows. Tests covered service selection, invalid form input, mocked submission success/failure, FAQ expansion, gallery navigation/Escape, mobile menu opening/Escape, anchor targets and a reduced-motion reload. This is not a comprehensive accessibility or cross-browser certification. Real email receipt, staff response, WhatsApp ownership, Maps accuracy and real-device performance remain unverified.

Temporary audit evidence: [desktop screenshot](/tmp/jaskani-audit/desktop.png), [mobile screenshot](/tmp/jaskani-audit/mobile.png), [mobile enquiry landing](/tmp/jaskani-audit/mobile-enquiry.png), [browser results](/tmp/jaskani-audit/results.json). The full-page screenshots load lazy images before capture so they show the complete layout; they are not loading-performance measurements.

**Current flow.** Header → hero → trust strip → patient concerns → why choose us → services → treatment journey → dentists → gallery → reviews placeholder → contact/appointment → FAQs → final call to action → footer.

The main actions are phone calls, WhatsApp, Google Maps search and appointment requests. “Enquire” correctly transfers a chosen service into the form. The form requests a callback; it does not reserve a calendar slot. There are twelve visible services, three dentist profiles and eight FAQs. The tooth graphics are SVG illustrations, with CSS/pointer/scroll motion elsewhere; there is no actual 3D model renderer.

**What to retain.** The teal identity, readable typography, real dentist portraits, central content files, responsive WebP images, explicit appointment-request wording inside the form, field-level validation, consent control, working enquiry prefill, gallery keyboard controls, and reduced-motion support are valuable foundations. Canonical metadata, social sharing tags, Dentist structured data, robots.txt and a sitemap already exist. A redesign does not require discarding this work.

| Area | Finding | Recommended change |
|---|---|---|
| Mobile booking | The `appointment` anchor belongs to a wrapper containing contact information before the form. At 390×844, after scrolling settled, the form began 738px below the viewport top and the focused name input was at 923px, below the screen. | Target the form itself. Give mobile visitors direct access through a persistent appointment action and place the form first within the booking section. |
| Small-screen header | At a 320px viewport, document width was 325px and the header overflowed. Widths 375, 390, 768, 1024, 1280 and 1440 did not show document overflow. | Adjust logo/action spacing and test the smallest supported width. Do not simply hide overflow. |
| Page length | Approximately 11,795px tall at desktop and 19,389px at 390px wide. Services start around 2,703px down the desktop page; dentists around 5,985px. | Introduce services and dentists earlier. Combine repeated reassurance sections and reduce the service section's scrolling requirement. |
| Reviews | There are no published testimonials and no verified review-profile URL. A large section discusses why reviews cannot be verified. | Remove the placeholder section and its navigation item until useful feedback or a verified profile is available. |
| Gallery | Two stock illustrations/photos appear within a section presented as a look inside the clinic. Its statement that no image on the page shows staff conflicts with the team portraits. | Use actual clinic photographs for the clinic tour; clearly distinguish any illustrative assets and correct the copy. |
| Dentist choice | Copy invites patients to ask for a dentist, but the form has no dentist preference field. | Add an optional preference with “No preference,” or explain how to request one. Confirm biographies and qualifications with the clinic. |
| Location and hours | Maps opens a search, not a verified place pin. Opening time is missing; the source flags closing hours and WhatsApp availability for confirmation. | Confirm operational details, use the actual place link, and display a complete timetable. |
| Booking language | Prominent buttons say “Book Appointment,” while completion only sends a request. | Prefer “Request an appointment,” or clearly explain callback confirmation immediately beside the action. |
| Content duplication | Concerns, six trust cards, the journey, FAQs and repeated CTAs revisit similar promises. | Keep one concise reassurance section and let FAQs carry detailed objections. |
| Treatment navigation | Footer treatment links all lead to the top of the service section. | Link to the actual treatment entry or a dedicated detail page. |

**Content improvements.** Use patient vocabulary in primary navigation: “Check-up & cleaning,” “Repair a tooth,” and “Improve my smile,” with the clinical terminology in the details. Have the clinic explain the distinction between scaling/polishing and oral prophylaxis, and between consultation and RCT consultation. Keep all confirmed services accessible without making visitors read twelve large cards to find one treatment.

The hero could lead with “Dental care that puts you at ease.” Supporting copy should immediately identify Jaskani Dental Care and G-13, Islamabad, followed by a clear appointment-request action and phone alternative. This is proposed positioning, subject to clinic review. Replace awkward wording such as “the dentists who will actually see you” with “Meet your dentists.” Remove speculative availability language such as “there is usually an evening slot that works.”

Useful missing information includes confirmed clinician qualifications and registration details, consultation fees or a clear explanation of how quotations work, appointment response expectations, payment methods, parking/entrance information and accessibility details. Publish these only when supplied or confirmed. A privacy notice should explain how appointment details are used and which form provider receives them; the existing contact-consent checkbox does not explain that processing.

**Recommended visual direction.** Retain deep teal as the recognizable brand color, introduce warm white backgrounds and restrained mint accents, and give photography and a pearlescent tooth model more prominence. Reduce decorative measurement labels, grid textures and repeated bordered cards. Use a few distinct compositions: an expressive hero, compact treatment selector, authentic clinician portraits, a brief clinic tour and a simple booking panel. Standardize portrait crops and backgrounds where practical while preserving the real people.

Suggested structure: hero with direct booking access → compact trust facts and dentist introduction → treatment explorer → combined reassurance/first-visit steps → real clinic photographs and verified feedback if available → short FAQs → appointment/contact section → footer. Keep the full dentist profiles near the top if they fit; otherwise show a compact preview linking to them.

Simplify desktop navigation to Treatments, Dentists, Our Clinic and Contact, alongside the appointment action. On mobile, use a compact Call / WhatsApp / Appointment action bar, with adequate space above it so it cannot cover content or clash with the software keyboard. Only include WhatsApp once the clinic confirms the number.

**3D options and their value.**

| Concept | Purpose and behavior | Priority |
|---|---|---|
| Pearlescent 3D tooth | A large hero visual with soft lighting, a brief settling animation and subtle pointer response. Keep the message, CTA and a real clinician/clinic cue prominent. | Best first investment |
| Interactive treatment explorer | Accessible buttons switch a tooth illustration/model between cleaning, filling and crown explanations; selection carries into the appointment request. | Strong second step |
| Dental mirror or instrument composition | A small, elegant visual beside hygiene or clinic information. Avoid making sharp instruments the dominant first impression. | Optional |
| Anatomy cross-section | Optional enamel/dentin/pulp labels with matching text, reviewed by a dentist. | Useful if education is a goal |
| Before/after slider | An interactive presentation of genuine, consented case photographs. It is not itself 3D. | Only when authentic material is available |

Do not introduce treatments such as implants or aligners merely because attractive 3D models exist; they are not in the current confirmed service list. Educational visuals should explain treatments, not diagnose a visitor or imply a guaranteed result.

A suitable implementation is React Three Fiber/Three.js with an authored or properly licensed compressed model, loaded separately from the critical page content. First show a static poster, then enhance it when the model is ready. Stop rendering when the scene is idle or off-screen, cap rendering quality for weaker devices, handle WebGL failure, and respect reduced motion. Keep all controls and explanations available outside the canvas. React Three Fiber documents on-demand rendering specifically to reduce unnecessary GPU/battery use: [scaling performance](https://r3f.docs.pmnd.rs/advanced/scaling-performance).

The lower-cost alternative is a high-quality rendered tooth image with subtle CSS movement. It creates depth without a full interactive 3D engine. Prototype the hero with a poster first, then judge whether true rotation and treatment states justify the extra complexity. Keep booking buttons stationary; the current magnetic hover effect offers little value for that task.

**Making the site dynamic.** Distinguish visual interaction from operational functionality. The current site already has interaction; its content remains code-managed and it has no scheduling system or staff dashboard.

| Stage | Addition | Dependency |
|---|---|---|
| Initial redesign | Treatment selector, direct mobile booking, optional dentist preference, contextual WhatsApp message | Existing content and form integration |
| Content management | Staff editing of hours, holidays, dentists, services, photographs and FAQs with draft/publish controls | A maintained content system and access controls |
| Request management | A staff inbox with new/contacted/confirmed/cancelled statuses, request IDs and delivery-failure visibility | Backend storage, authentication and clinic ownership of the workflow |
| Real scheduling | Genuine available times, clinician schedules, conflict prevention, confirmations and rescheduling | Integration with how the clinic actually manages its diary |
| Measurement | Track service selection, appointment starts/completions and Call/WhatsApp/Directions clicks | Analytics configuration; exclude names, numbers and symptom text |

Avoid displaying invented availability. Until the diary is integrated, keep callback requests. Prefer an optional preferred date/time over pretending that selection creates a booking. An Urdu version could help if the clinic serves patients who prefer it, but should be translated and reviewed properly.

**Technical findings and priorities.**

- The local environment selects Web3Forms mode, contradicting older README statements that the key is absent. Production configuration and actual receipt are separate checks. Browser submission tests used mocked network responses only.
- The hidden honeypot input is not passed into submission state; the adapter always sends `botcheck: ''`. The local honeypot therefore cannot reflect a filled trap field. Wire it correctly and review server/provider spam controls.
- Submission has no explicit timeout. Add an abort timeout and a recoverable error state that preserves entered details. Current failure UI offers a call; a context-preserving WhatsApp alternative could also help once verified.
- Structured data lists eleven services while the UI lists twelve; RCT Consultation is omitted. This is a consistency issue, not proof of a ranking penalty. Derive metadata and visible content from shared data where practical.
- The initial HTML contains an empty React root. Google can render JavaScript, but prerendering the main content and future treatment pages improves resilience for users and crawlers. A complete framework migration is not required just to change the design. See [Google's JavaScript SEO guidance](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics).
- Current production output is approximately 93.4kB gzipped JavaScript and 9.5kB gzipped CSS, excluding fonts and images. These are bundle sizes, not measured Core Web Vitals. Preserve a lightweight initial load when adding 3D; measure on a mid-range phone and a constrained connection.
- Three external font families are requested. Consider reducing families/weights and self-hosting the chosen assets.
- The reveal safety timer reveals all targets after 2.5 seconds and disconnects the observer, so later sections generally will not animate on entry. If staged reveals remain in the redesign, use a fallback that preserves their intended behavior without hiding content indefinitely.
- Keep meaningful regression checks for mobile booking position, form validation, submission failure, menu focus behavior, and treatment prefill. No committed test suite currently exists.

**Preserving the current design.** Before implementation, record the exact current source revision and identify the actual production revision independently. Create a named legacy Git tag/branch, save the production build or retain its immutable container image, and preserve the corresponding configuration securely. Do not commit local environment secrets. Develop the redesign on a separate branch/preview so both versions can be compared.

The repository already documents deployment rollback by commit-tagged container image in `DEPLOYMENT.md`. Verify that the intended old image remains available and test the restore procedure; a source tag alone does not prove that production can be restored. Keep the old deployment until the redesigned version has passed acceptance checks. A public legacy page is unnecessary; if an online comparison is useful, use a private preview or prevent the comparison copy from being indexed.

**Suggested implementation order.** First fix direct mobile booking, 320px overflow, review/gallery copy, form reliability and clinic-detail accuracy. Then create and review the new hero, shortened homepage and mobile action bar. Add the 3D enhancement once that underlying page works well. Finally add staff content editing, useful treatment detail pages and scheduling features according to the clinic's needs.

Acceptance should include a visible name field after every appointment action, no horizontal overflow at supported widths, keyboard access to all controls, accessible static alternatives to 3D, working failure/retry paths, confirmed content, verified production delivery and a tested rollback. Track request completion after launch to determine whether the changes actually help patients.
