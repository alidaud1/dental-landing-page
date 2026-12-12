import { CalendarDays, MessageCircle, Phone } from "lucide-react";
import { useEffect, useState } from "react";
import { track, useClinic, useContent } from "../../lib/siteContent";
export function MobileActions() {
  const clinic = useClinic();
  const copy = useContent().copy.navigation;
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    let pointerDown = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      // Do not reveal a fixed bar between pointerdown and click: it can cover
      // the doctor/treatment button the visitor is in the middle of pressing.
      if (pointerDown) return;
      setEditing(
        document.activeElement?.matches("input, textarea, select") ?? false,
      );
    };
    const down = () => {
      pointerDown = true;
    };
    const up = () => {
      pointerDown = false;
      clearTimeout(timer);
      timer = setTimeout(check, 0);
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointerup", up, true);
    document.addEventListener("pointercancel", up, true);
    document.addEventListener("focusin", check);
    document.addEventListener("focusout", check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", up, true);
      document.removeEventListener("focusin", check);
      document.removeEventListener("focusout", check);
    };
  }, []);
  return (
    <nav
      aria-label="Quick contact"
      className={`mobile-actions ${editing ? "is-editing" : ""}`}
    >
      <a href={clinic.phoneHref} onClick={() => track("call")}>
        <Phone size={19} />
        {copy.callLabel}
      </a>
      {clinic.whatsappEnabled && (
        <a
          href={`${clinic.whatsappHref}?text=${encodeURIComponent(clinic.whatsappMessage)}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track("whatsapp")}
        >
          <MessageCircle size={19} />
          {copy.whatsappLabel}
        </a>
      )}
      <a href="#appointment" onClick={() => track("appointment_start")}>
        <CalendarDays size={19} />
        {copy.mobileAppointmentLabel}
      </a>
    </nav>
  );
}
