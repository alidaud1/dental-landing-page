import { ArrowUpRight, MapPin, Phone } from "lucide-react";
import { useClinic, useContent, sectionAvailable } from "../../lib/siteContent";
import { Logo } from "./Logo";
const currentYear = new Date().getFullYear();
export function Footer() {
  const clinic = useClinic();
  const content = useContent();
  const services = content.services.filter((s) => s.visible);
  const copy = content.copy.footer;
  return (
    <footer className="footer-new">
      <div className="page-shell">
        <div className="footer-top">
          <div>
            <p className="eyebrow">{copy.eyebrow}</p>
            <h2>
              {copy.title}
              <br />
              <em>{copy.titleAccent}</em>
            </h2>
          </div>
          <a
            href="#appointment"
            className="footer-circle"
            aria-label="Request an appointment"
          >
            <ArrowUpRight size={40} />
          </a>
        </div>
        <div className="footer-grid">
          <div>
            <Logo tone="dark" />
            <p className="preserve-lines">{copy.description}</p>
            {content.socialLinks.map((link) => (
              <a
                className="social-link"
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {link.label} <ArrowUpRight size={14} />
              </a>
            ))}
          </div>
          <nav aria-label="Footer">
            <strong>{copy.exploreLabel}</strong>
            {content.sections
              .filter((s) => sectionAvailable(content, s.id))
              .map((s) => (
                <a key={s.id} href={`#${s.id}`}>
                  {s.label}
                </a>
              ))}
            <a href="/privacy">{content.copy.navigation.privacyLabel}</a>
          </nav>
          <nav aria-label="Treatments">
            <strong>{copy.servicesLabel}</strong>
            {services.slice(0, 4).map((s) => (
              <a
                href={
                  sectionAvailable(content, "services")
                    ? `#${s.id}`
                    : "#appointment"
                }
                key={s.id}
              >
                {s.name}
              </a>
            ))}
          </nav>
          <div className="footer-contact">
            <strong>{copy.contactLabel}</strong>
            <a href={clinic.phoneHref}>
              <Phone size={15} />
              {clinic.phoneDisplay}
            </a>
            <a href={clinic.mapsUrl} target="_blank" rel="noopener noreferrer">
              <MapPin size={15} />
              {clinic.address}
            </a>
            <p>{clinic.hours}</p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {currentYear} {clinic.name}
          </span>
          <span>{copy.note}</span>
        </div>
      </div>
    </footer>
  );
}
