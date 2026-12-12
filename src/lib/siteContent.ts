import { createContext, useContext } from "react";
import defaults from "../../shared/content.json";

export type SiteContent = Omit<typeof defaults, "socialLinks"> & {
  socialLinks: { id: string; label: string; url: string }[];
};
export const ContentContext = createContext<SiteContent>(defaults);
export const useContent = () => useContext(ContentContext);
export function useClinic() {
  const { clinic } = useContent();
  return {
    ...clinic,
    phoneHref: `tel:${clinic.phone}`,
    whatsappHref: `https://wa.me/${(clinic.whatsappPhone || clinic.phone).replace(/\D/g, "")}`,
    address: `${clinic.street}, ${clinic.locality}`,
  };
}
export function sectionAvailable(content: SiteContent, id: string) {
  const section = content.sections.find((s) => s.id === id);
  if (!section?.visible) return false;
  if (id === "services") return content.services.some((s) => s.visible);
  if (id === "team") return content.dentists.some((d) => d.visible);
  if (id === "faqs") return content.faqs.some((f) => f.visible);
  if (id === "gallery") return content.gallery.images.some((i) => i.visible);
  if (id === "journey") return content.journeySteps.length > 0;
  return false;
}

let metricsEnabled = false;
export function enableMetrics(enabled: boolean) {
  metricsEnabled = enabled;
}

/** Event names and treatment identifiers only. Never send form contents. */
export function track(event: string, treatment?: string) {
  if (navigator.doNotTrack === "1") return;
  const allowed = [
    "call",
    "whatsapp",
    "directions",
    "appointment_start",
    "appointment_sent",
    "treatment_select",
  ];
  if (!allowed.includes(event)) return;
  if (metricsEnabled)
    void fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, treatment }),
      keepalive: true,
    }).catch(() => {});
  window.dispatchEvent(
    new CustomEvent("clinic:interaction", { detail: { event, treatment } }),
  );
}
