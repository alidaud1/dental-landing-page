import type { AppointmentDraft } from "./validation";
const web3formsKey = import.meta.env.VITE_WEB3FORMS_KEY as string | undefined;
const customEndpoint = import.meta.env.VITE_APPOINTMENT_ENDPOINT as
  string | undefined;
export const appointmentMode = customEndpoint
  ? "endpoint"
  : web3formsKey
    ? "web3forms"
    : "demo";
export type SubmitResult =
  | { status: "sent"; reference?: string }
  | { status: "demo" }
  | { status: "error"; message: string };
export function formatAppointmentMessage(
  draft: AppointmentDraft,
  clinicName = "Jaskani Dental Care",
): string {
  return [
    `Appointment request — ${clinicName}`,
    draft.name && `Name: ${draft.name.trim()}`,
    draft.phone && `Phone: ${draft.phone.trim()}`,
    draft.service && `Treatment: ${draft.service}`,
    draft.dentist && `Dentist preference: ${draft.dentist}`,
    draft.preferredDate && `Preferred date: ${draft.preferredDate}`,
    draft.preferredTime && `Preferred time: ${draft.preferredTime}`,
    draft.message && `Note: ${draft.message.trim()}`,
  ]
    .filter(Boolean)
    .join("\n");
}
type EmailOutcome = "accepted" | "failed" | "unknown";
// Keep a confirmed/ambiguous attempt from being repeated on an inbox retry in
// this tab. Web3Forms does not provide public-endpoint idempotency guarantees.
const emailAttempts = new Map<string, Promise<EmailOutcome>>();
function sendEmail(
  draft: AppointmentDraft,
  key: string,
  requestId: string,
  reference?: string,
  clinicName = "Jaskani Dental Care",
): Promise<EmailOutcome> {
  const previous = emailAttempts.get(requestId);
  if (previous) return previous;
  const attempt = (async (): Promise<EmailOutcome> => {
    try {
      const body = new FormData();
      Object.entries({
        access_key: key,
        subject: `Appointment request — ${draft.name.trim()}`,
        from_name: clinicName,
        Name: draft.name.trim(),
        Phone: draft.phone.trim(),
        Treatment: draft.service,
        "Dentist preference": draft.dentist || "No preference",
        "Preferred date": draft.preferredDate || "Flexible",
        "Preferred time": draft.preferredTime || "Flexible",
        Message: draft.message.trim(),
        Consent: draft.consent ? "Yes" : "No",
        botcheck: draft.botcheck || "",
        "Request ID": requestId,
        ...(reference ? { Reference: reference } : {}),
      }).forEach(([field, value]) => body.append(field, value));
      // Preserve the legacy browser FormData flow: no JSON content-type or
      // server forwarding to the browser-oriented public endpoint.
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { Accept: "application/json" },
        body,
        signal: AbortSignal.timeout(12000),
      });
      const result = await response.json().catch(() => null);
      if (response.ok && result?.success === true) return "accepted";
      return result?.success === false || !response.ok ? "failed" : "unknown";
    } catch {
      return "unknown";
    }
  })();
  emailAttempts.set(requestId, attempt);
  // Definite rejections may be retried; ambiguous sends must not be repeated
  // automatically, since the provider may have accepted the first request.
  void attempt.then((outcome) => {
    if (outcome === "failed") emailAttempts.delete(requestId);
  });
  return attempt;
}
export async function submitAppointment(
  draft: AppointmentDraft,
  requestId = crypto.randomUUID(),
  clinicName = "Jaskani Dental Care",
): Promise<SubmitResult> {
  if (draft.botcheck)
    return {
      status: "error",
      message:
        "We could not send this request. Please call or message the clinic.",
    };
  try {
    let inbox = false;
    if (!customEndpoint) {
      try {
        const response = await fetch("/api/status", {
          signal: AbortSignal.timeout(2000),
        });
        if (response.ok)
          inbox = Boolean((await response.json()).appointmentsEnabled);
      } catch {
        /* static hosting */
      }
    }
    const endpoint =
      customEndpoint || (inbox ? "/api/appointments" : undefined);
    if (!endpoint && !web3formsKey) return { status: "demo" };
    if (endpoint) {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": requestId,
        },
        body: JSON.stringify({
          ...draft,
          requestId,
          source: "jaskani-website",
        }),
        signal: AbortSignal.timeout(12000),
      });
      const result = await response.json().catch(() => null);
      if (
        !response.ok ||
        result?.success === false ||
        (inbox && result?.success !== true)
      )
        return {
          status: "error",
          message:
            "Your request could not be sent. Your details are still here—please try again, call, or send them on WhatsApp.",
        };
      const reference =
        typeof result?.reference === "string" ? result.reference : undefined;
      if (
        inbox &&
        result?.email?.required &&
        result.email.key &&
        result.email.token &&
        reference
      ) {
        const outcome = await sendEmail(
          draft,
          result.email.key,
          requestId,
          reference,
          clinicName,
        );
        try {
          await fetch("/api/appointments/notification", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              reference,
              token: result.email.token,
              outcome,
            }),
            signal: AbortSignal.timeout(3000),
          });
        } catch {
          // The saved request remains valid. Staff see "awaiting browser" if
          // the browser cannot report the separate email outcome.
        }
      }
      return { status: "sent", reference };
    }
    const outcome = await sendEmail(
      draft,
      web3formsKey!,
      requestId,
      undefined,
      clinicName,
    );
    if (outcome === "accepted") return { status: "sent" };
    return {
      status: "error",
      message:
        outcome === "failed"
          ? "Your request could not be sent. Your details are still here—please try again, call, or send them on WhatsApp."
          : "We could not confirm email delivery. Please call or send your details on WhatsApp and mention this attempt.",
    };
  } catch {
    return {
      status: "error",
      message:
        "We could not confirm delivery. Your details are saved in this form. Please try again or contact us directly; mention the earlier attempt if you call.",
    };
  }
}
