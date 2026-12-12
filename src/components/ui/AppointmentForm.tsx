import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Loader2,
  MessageCircle,
  Phone,
} from "lucide-react";
import type { Enquiry } from "../../lib/enquiry";
import {
  formatAppointmentMessage,
  submitAppointment,
} from "../../lib/appointmentService";
import {
  pakistanToday,
  validateAppointment,
  type AppointmentDraft,
  type AppointmentErrors,
} from "../../lib/validation";
import { track, useClinic, useContent } from "../../lib/siteContent";
const empty: AppointmentDraft = {
  name: "",
  phone: "",
  service: "",
  dentist: "",
  preferredDate: "",
  preferredTime: "",
  message: "",
  consent: false,
  botcheck: "",
};
export function AppointmentForm({ enquiry }: { enquiry?: Enquiry }) {
  const clinic = useClinic();
  const preview =
    typeof window !== "undefined" &&
    new URLSearchParams(location.search).get("preview") === "1" &&
    window.parent !== window;
  const content = useContent();
  const services = content.services.filter((s) => s.visible);
  const dentists = content.dentists.filter((d) => d.visible);
  const copy = content.copy.booking;
  const [draft, setDraft] = useState(empty);
  const [errors, setErrors] = useState<AppointmentErrors>({});
  const [status, setStatus] = useState<
    "idle" | "sending" | "sent" | "error" | "demo"
  >("idle");
  const [notice, setNotice] = useState("");
  const [reference, setReference] = useState("");
  const [optional, setOptional] = useState(false);
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const requestId = useRef(crypto.randomUUID());
  const seen = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!enquiry || enquiry.nonce === seen.current) return;
    seen.current = enquiry.nonce;
    setDraft((d) => ({
      ...d,
      ...(enquiry.service ? { service: enquiry.service } : {}),
      ...(enquiry.dentist ? { dentist: enquiry.dentist } : {}),
    }));
    setStatus("idle");
    setErrors({});
    requestId.current = crypto.randomUUID();
    const timer = setTimeout(
      () =>
        form.current
          ?.querySelector<HTMLInputElement>("[name=name]")
          ?.focus({ preventScroll: true }),
      800,
    );
    return () => clearTimeout(timer);
  }, [enquiry]);
  const update = <K extends keyof AppointmentDraft>(
    key: K,
    value: AppointmentDraft[K],
  ) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    if (status === "sent") setStatus("idle");
    requestId.current = crypto.randomUUID();
  };
  const props = (key: keyof AppointmentDraft) => ({
    id: `${id}-${key}`,
    name: key,
    "aria-invalid": Boolean(errors[key]),
    "aria-describedby": errors[key] ? `${id}-${key}-error` : undefined,
  });
  const error = (key: keyof AppointmentDraft) =>
    errors[key] ? (
      <span id={`${id}-${key}-error`} className="field-error">
        {errors[key]}
      </span>
    ) : null;
  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (status === "sending" || preview) return;
    const found = validateAppointment(draft);
    setErrors(found);
    if (Object.keys(found).length) {
      if (found.preferredDate || found.message) setOptional(true);
      requestAnimationFrame(() =>
        form.current
          ?.querySelector<HTMLElement>(`[name="${Object.keys(found)[0]}"]`)
          ?.focus(),
      );
      return;
    }
    setStatus("sending");
    const result = await submitAppointment(
      draft,
      requestId.current,
      clinic.name,
    );
    if (result.status === "sent") {
      setStatus("sent");
      setReference(result.reference || "");
      setDraft(empty);
      requestId.current = crypto.randomUUID();
      track("appointment_sent");
    } else if (result.status === "demo") {
      setStatus("demo");
      setNotice(
        "Online requests are not available right now. Your request has not been sent. Please call or send your details on WhatsApp below.",
      );
    } else {
      setStatus("error");
      setNotice(result.message);
    }
  }
  return (
    <form
      ref={form}
      id="appointment"
      className="appointment-form"
      action="/api/appointments"
      method="post"
      onSubmit={send}
      noValidate
    >
      <div className="form-heading">
        <span className="eyebrow">{copy.eyebrow}</span>
        <h3>{copy.title}</h3>
        <p>{clinic.responseNote}</p>
      </div>
      <fieldset disabled={status === "sending" || preview}>
        <div className="form-grid">
          <label htmlFor={`${id}-name`}>
            {copy.nameLabel} <span>*</span>
            <input
              {...props("name")}
              value={draft.name}
              onChange={(e) => update("name", e.target.value)}
              autoComplete="name"
              maxLength={100}
              placeholder={copy.namePlaceholder}
              required
            />
            {error("name")}
          </label>
          <label htmlFor={`${id}-phone`}>
            {copy.phoneLabel} <span>*</span>
            <input
              {...props("phone")}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={draft.phone}
              onChange={(e) => update("phone", e.target.value)}
              maxLength={25}
              placeholder={copy.phonePlaceholder}
              required
            />
            {error("phone")}
          </label>
          <label htmlFor={`${id}-service`}>
            {copy.serviceLabel} <span>*</span>
            <select
              {...props("service")}
              value={draft.service}
              onChange={(e) => update("service", e.target.value)}
              required
            >
              <option value="">{copy.servicePlaceholder}</option>
              <option value="Not sure yet">{copy.unsureOption}</option>
              {services.map((s) => (
                <option key={s.id}>{s.name}</option>
              ))}
            </select>
            {error("service")}
          </label>
          <label htmlFor={`${id}-dentist`}>
            {copy.dentistLabel}{" "}
            <span className="optional-label">{copy.optionalLabel}</span>
            <select
              {...props("dentist")}
              value={draft.dentist}
              onChange={(e) => update("dentist", e.target.value)}
            >
              <option value="">{copy.noPreferenceOption}</option>
              {dentists.map((d) => (
                <option key={d.id}>{d.name}</option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          className="optional-toggle"
          aria-expanded={optional}
          aria-controls={`${id}-details`}
          onClick={() => setOptional((v) => !v)}
        >
          {copy.detailsButton}{" "}
          <ChevronDown size={17} className={optional ? "rotate-180" : ""} />
        </button>
        <div id={`${id}-details`} hidden={!optional}>
          <div className="form-grid">
            <label htmlFor={`${id}-preferredDate`}>
              {copy.dateLabel}
              <input
                {...props("preferredDate")}
                type="date"
                min={pakistanToday()}
                value={draft.preferredDate}
                onChange={(e) => update("preferredDate", e.target.value)}
              />
              {error("preferredDate")}
            </label>
            <label htmlFor={`${id}-preferredTime`}>
              {copy.timeLabel}
              <input
                {...props("preferredTime")}
                value={draft.preferredTime}
                onChange={(e) => update("preferredTime", e.target.value)}
                maxLength={100}
                placeholder={copy.timePlaceholder}
              />
            </label>
          </div>
          <p className="form-hint">{copy.preferencesNote}</p>
          <label htmlFor={`${id}-message`} className="message-label">
            {copy.messageLabel}
            <textarea
              {...props("message")}
              value={draft.message}
              onChange={(e) => update("message", e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder={copy.messagePlaceholder}
            />
            {error("message")}
          </label>
        </div>
        <div className="honeypot" aria-hidden="true">
          <label>
            Leave this field empty
            <input
              name="botcheck"
              tabIndex={-1}
              autoComplete="off"
              value={draft.botcheck}
              onChange={(e) => update("botcheck", e.target.value)}
            />
          </label>
        </div>
        <label className="consent-label" htmlFor={`${id}-consent`}>
          <input
            {...props("consent")}
            type="checkbox"
            checked={draft.consent}
            onChange={(e) => update("consent", e.target.checked)}
            required
          />
          <span>
            {copy.consentText}{" "}
            <a href="/privacy" target="_blank" rel="noopener noreferrer">
              {content.copy.navigation.privacyLabel}
            </a>
          </span>
        </label>
        {error("consent")}
        <button type="submit" className="action-primary submit-button">
          {status === "sending" ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              {copy.sendingText}
            </>
          ) : (
            <>
              {copy.submitButton} <ArrowUpRight size={19} />
            </>
          )}
        </button>
      </fieldset>
      <div aria-live="polite" aria-atomic="true">
        {status === "sent" && (
          <div className="form-notice success">
            <CheckCircle2 size={23} />
            <div>
              <strong>{copy.successTitle}</strong>
              <p>{copy.successText}</p>
              {reference && <p>Reference: {reference}</p>}
            </div>
          </div>
        )}
        {(status === "error" || status === "demo") && (
          <div className="form-notice error">
            <div>
              <strong>
                {status === "demo"
                  ? "Please contact us directly"
                  : "We couldn’t confirm delivery"}
              </strong>
              <p>{notice}</p>
              <div className="recovery-links">
                <a href={clinic.phoneHref}>
                  <Phone size={16} />
                  Call the clinic
                </a>
                {clinic.whatsappEnabled && (
                  <a
                    href={`${clinic.whatsappHref}?text=${encodeURIComponent(formatAppointmentMessage(draft, clinic.name))}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle size={16} />
                    Send on WhatsApp
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      <p className="form-footnote">
        {copy.footnote}{" "}
        <a href={clinic.phoneHref}>Call {clinic.phoneDisplay}</a>.
      </p>
    </form>
  );
}
