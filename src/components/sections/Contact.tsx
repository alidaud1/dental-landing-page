import {
  ArrowUpRight,
  Clock3,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import type { Enquiry } from "../../lib/enquiry";
import { track, useClinic, useContent } from "../../lib/siteContent";
import { AppointmentForm } from "../ui/AppointmentForm";
export function Contact({ enquiry }: { enquiry?: Enquiry }) {
  const clinic = useClinic();
  const copy = useContent().copy.contact;
  return (
    <section id="contact" className="section-space contact-new">
      <div className="page-shell contact-layout">
        <div className="contact-copy">
          <p className="eyebrow">{copy.eyebrow}</p>
          <h2>
            {copy.title}
            <br />
            <em>{copy.titleAccent}</em>
          </h2>
          <p>{copy.description}</p>
          <div className="contact-methods">
            <a href={clinic.phoneHref} onClick={() => track("call")}>
              <span>
                <Phone size={21} />
              </span>
              <div>
                <small>{copy.callLabel}</small>
                <strong>{clinic.phoneDisplay}</strong>
              </div>
              <ArrowUpRight size={20} />
            </a>
            {clinic.whatsappEnabled && (
              <a
                href={`${clinic.whatsappHref}?text=${encodeURIComponent(clinic.whatsappMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track("whatsapp")}
              >
                <span>
                  <MessageCircle size={21} />
                </span>
                <div>
                  <small>{copy.whatsappLabel}</small>
                  <strong>{copy.whatsappButton}</strong>
                </div>
                <ArrowUpRight size={20} />
              </a>
            )}
            <a
              href={clinic.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track("directions")}
            >
              <span>
                <MapPin size={21} />
              </span>
              <div>
                <small>{copy.addressLabel}</small>
                <strong>{clinic.address}</strong>
              </div>
              <ArrowUpRight size={20} />
            </a>
          </div>
          {clinic.email && (
            <a className="action-text" href={`mailto:${clinic.email}`}>
              {clinic.email}
            </a>
          )}
          <div className="hours-note">
            <Clock3 size={18} />
            <div>
              <strong>{clinic.hours}</strong>
              <p>{clinic.hoursNote}</p>
              <p>{clinic.feesNote}</p>
            </div>
          </div>
        </div>
        <AppointmentForm enquiry={enquiry} />
      </div>
    </section>
  );
}
