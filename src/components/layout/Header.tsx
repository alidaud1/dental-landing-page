import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Menu, Phone, X } from "lucide-react";
import { useOverlay } from "../../hooks/useOverlay";
import {
  track,
  useClinic,
  useContent,
  sectionAvailable,
} from "../../lib/siteContent";
import { Logo } from "./Logo";
export function Header() {
  const clinic = useClinic();
  const content = useContent();
  const copy = content.copy.navigation;
  const links = [
    ...content.sections
      .filter((s) => s.inMenu && sectionAvailable(content, s.id))
      .map((s) => ({ label: s.label, href: `#${s.id}` })),
    { label: copy.contactLabel, href: "#contact" },
  ];
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useOverlay(open, close, panel);
  useEffect(() => {
    const media = matchMedia("(min-width: 1024px)");
    const resize = () => {
      if (media.matches) close();
    };
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, [close]);
  return (
    <>
      {clinic.holidayNotice && (
        <div className="holiday-notice">{clinic.holidayNotice}</div>
      )}
      <header className="site-header">
        <div className="page-shell header-inner">
          <Logo />
          <nav aria-label="Primary" className="desktop-nav">
            {links.map((l) => (
              <a key={l.href} href={l.href}>
                {l.label}
              </a>
            ))}
          </nav>
          <div className="header-actions">
            <a
              className="header-call"
              href={clinic.phoneHref}
              onClick={() => track("call")}
              aria-label={`Call ${clinic.phoneDisplay}`}
            >
              <Phone size={17} />
              <span>{clinic.phoneDisplay}</span>
            </a>
            <a href="#appointment" className="action-primary header-book">
              {copy.appointmentButton} <ArrowUpRight size={17} />
            </a>
            <button
              className="menu-button"
              aria-label="Open menu"
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen(true)}
            >
              <Menu size={21} />
            </button>
          </div>
        </div>
      </header>
      {open && (
        <div className="mobile-menu-backdrop">
          <button
            className="menu-scrim"
            onClick={close}
            aria-label="Close menu"
            tabIndex={-1}
          />
          <div
            ref={panel}
            id="mobile-menu"
            className="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
          >
            <div className="menu-top">
              <Logo />
              <button
                className="menu-button"
                onClick={close}
                aria-label="Close menu"
              >
                <X />
              </button>
            </div>
            <nav aria-label="Mobile">
              {links.map((l) => (
                <a key={l.href} href={l.href} onClick={close}>
                  {l.label}
                  <ArrowUpRight size={20} />
                </a>
              ))}
            </nav>
            <a href="#appointment" className="action-primary" onClick={close}>
              {content.copy.hero.appointmentButton} <ArrowUpRight size={18} />
            </a>
            <p>{clinic.address}</p>
          </div>
        </div>
      )}
    </>
  );
}
