import {
  ArrowDown,
  ArrowUpRight,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
} from "lucide-react";
import {
  sectionAvailable,
  track,
  useClinic,
  useContent,
} from "../../lib/siteContent";
import { ToothVisual } from "../ui/ToothVisual";
export function Hero() {
  const clinic = useClinic();
  const content = useContent();
  const copy = content.copy.hero;
  return (
    <section id="home" className="hero-new">
      <div className="page-shell hero-layout">
        <div className="hero-copy">
          <a
            className="location-pill"
            href={clinic.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("directions")}
          >
            <span className="status-dot" />
            {copy.locationLabel}
            <span className="pill-location"> · {copy.locationDetail}</span>
            <ArrowUpRight size={14} />
          </a>
          <h1 className="preserve-lines">
            {copy.title}
            <br />
            <span className="serif-accent">{copy.titleAccent}</span>
          </h1>
          <p className="hero-description">{copy.description}</p>
          <div className="hero-actions">
            <a
              href="#appointment"
              className="action-primary"
              onClick={() => track("appointment_start")}
            >
              {copy.appointmentButton}
              <ArrowUpRight size={19} />
            </a>
            {clinic.whatsappEnabled && (
              <a
                href={`${clinic.whatsappHref}?text=${encodeURIComponent(clinic.whatsappMessage)}`}
                className="action-text"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track("whatsapp")}
              >
                <MessageCircle size={18} />
                {copy.whatsappButton}
              </a>
            )}
          </div>
          <a
            className="hero-phone"
            href={clinic.phoneHref}
            onClick={() => track("call")}
          >
            <Phone size={14} />
            {copy.callLabel} <strong>{clinic.phoneDisplay}</strong>
          </a>
          {sectionAvailable(content, "team") && (
            <div className="hero-people">
              <div className="avatar-stack">
                {content.dentists
                  .filter((d) => d.visible && d.imageUrl)
                  .slice(0, 5)
                  .map((d) => (
                    <img
                      key={d.id}
                      src={d.imageUrl}
                      alt=""
                      width="42"
                      height="42"
                    />
                  ))}
              </div>
              <div>
                <strong>{copy.teamCaption}</strong>
                <a href="#team">
                  {copy.teamButton}
                  <ArrowUpRight size={13} />
                </a>
              </div>
            </div>
          )}
        </div>
        <div className="hero-art">
          <div className="art-topline">
            <span>{copy.artEyebrow}</span>
            <Sparkles size={19} />
          </div>
          <ToothVisual />
          <div className="floating-note">
            <span className="note-icon">
              <Sparkles size={20} />
            </span>
            <div>
              <strong>{copy.artTitle}</strong>
              <span>{copy.artSubtitle}</span>
            </div>
          </div>
          <div className="art-footer">
            <span>{clinic.tagline}</span>
          </div>
        </div>
      </div>
      <div className="page-shell hero-bottom">
        {sectionAvailable(content, "services") && (
          <a href="#services">
            <ArrowDown size={16} />
            {copy.servicesButton}
          </a>
        )}
        <a href={clinic.mapsUrl} target="_blank" rel="noopener noreferrer">
          <MapPin size={15} />
          {clinic.address}
          <ArrowUpRight size={13} />
        </a>
      </div>
    </section>
  );
}
