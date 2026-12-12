export interface AppointmentDraft {
  name: string;
  phone: string;
  service: string;
  dentist?: string;
  preferredDate?: string;
  preferredTime: string;
  message: string;
  consent: boolean;
  botcheck?: string;
}
export type AppointmentErrors = Partial<Record<keyof AppointmentDraft, string>>;
export function isValidPakistaniPhone(raw: string): boolean {
  const digits = raw.replace(/[\s\-().]/g, "");
  if (!/^\+?\d+$/.test(digits)) return false;
  const normalised = digits
    .replace(/^\+/, "")
    .replace(/^0092/, "92")
    .replace(/^92/, "0");
  return /^03\d{9}$/.test(normalised) || /^0\d{9,10}$/.test(normalised);
}
export function pakistanToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function validateAppointment(
  draft: AppointmentDraft,
): AppointmentErrors {
  const errors: AppointmentErrors = {};
  if (draft.name.trim().length < 2 || draft.name.length > 100)
    errors.name = "Please enter your name (2–100 characters).";
  if (!isValidPakistaniPhone(draft.phone))
    errors.phone = "Enter a valid phone number, such as 0300 1234567.";
  if (!draft.service)
    errors.service = "Choose a treatment, or select “Not sure yet”.";
  if (
    draft.preferredDate &&
    (draft.preferredDate < pakistanToday() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(draft.preferredDate))
  )
    errors.preferredDate = "Choose today or a future date.";
  if (draft.message.length > 1000)
    errors.message = "Please keep your message under 1,000 characters.";
  if (!draft.consent)
    errors.consent =
      "Please confirm that we may contact you about your request.";
  return errors;
}
