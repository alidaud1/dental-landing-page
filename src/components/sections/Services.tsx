import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  MessageCircle,
  Plus,
} from "lucide-react";
import type { Service } from "../../data/services";
import { track, useClinic, useContent } from "../../lib/siteContent";
import { ToothVisual, type ToothMode } from "../ui/ToothVisual";
export function Services({
  onEnquire,
}: {
  onEnquire: (service: Service) => void;
}) {
  const content = useContent();
  const services = content.services.filter((s) => s.visible);
  const groups = content.categories.filter((g) =>
    services.some((s) => s.group === g.id),
  );
  const copy = content.copy.services;
  const clinic = useClinic();
  const [group, setGroup] = useState("Preventive");
  const [selectedId, setSelectedId] = useState("dental-consultation");
  const detail = groups.find((g) => g.id === group) ?? groups[0];
  const activeGroup = detail?.id;
  const selected =
    services.find((s) => s.id === selectedId && s.group === activeGroup) ??
    services.find((s) => s.group === activeGroup);
  useEffect(() => {
    const navigate = () => {
      const service = services.find((s) => s.id === location.hash.slice(1));
      if (service) {
        setGroup(service.group);
        setSelectedId(service.id);
        requestAnimationFrame(() =>
          document.getElementById("services")?.scrollIntoView(),
        );
      }
    };
    navigate();
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, [services]);
  const choose = (id: string) => {
    setSelectedId(id);
    track("treatment_select", id);
  };
  if (!detail || !selected) return null;
  const mode = selected.mode as ToothMode;
  return (
    <section id="services" className="section-space services-new">
      <div className="page-shell">
        <div className="service-anchors" aria-hidden="true">
          {services.map((s) => (
            <span id={s.id} key={s.id} />
          ))}
        </div>
        <div className="section-intro">
          <div>
            <p className="eyebrow">{copy.eyebrow}</p>
            <h2>
              {copy.title}
              <br />
              <em>{copy.titleAccent}</em>
            </h2>
          </div>
          <p>{copy.description}</p>
        </div>
        <div
          className="treatment-tabs"
          role="tablist"
          aria-label="Treatment categories"
        >
          {groups.map((g, i) => (
            <button
              key={g.id}
              id={`tab-${g.id}`}
              role="tab"
              aria-selected={g.id === activeGroup}
              aria-controls={`panel-${activeGroup}`}
              tabIndex={g.id === activeGroup ? 0 : -1}
              onKeyDown={(e) => {
                const delta =
                  e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                if (delta) {
                  e.preventDefault();
                  const next =
                    groups[(i + delta + groups.length) % groups.length];
                  setGroup(next.id);
                  choose(services.find((s) => s.group === next.id)!.id);
                  document.getElementById(`tab-${next.id}`)?.focus();
                }
              }}
              onClick={() => {
                setGroup(g.id);
                choose(services.find((s) => s.group === g.id)!.id);
              }}
            >
              <span>0{i + 1}</span>
              {g.label}
              <ArrowUpRight size={18} />
            </button>
          ))}
        </div>
        <div
          className="treatment-panel"
          id={`panel-${activeGroup}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeGroup}`}
        >
          <div className="treatment-art">
            <span className="tiny-label">{copy.artEyebrow}</span>
            {selected.imageUrl ? (
              <img
                className="service-image"
                src={selected.imageUrl}
                alt={selected.name}
                loading="lazy"
              />
            ) : (
              <ToothVisual mode={mode} interactive />
            )}
            <div className="model-caption">
              <span className="status-dot" /> {copy.artCaption}
            </div>
          </div>
          <div className="treatment-content">
            <p className="eyebrow">{detail.label}</p>
            <h3>{detail.note}</h3>
            <div className="treatment-options">
              {services
                .filter((s) => s.group === activeGroup)
                .map((service) => (
                  <button
                    key={service.id}
                    className={selected.id === service.id ? "selected" : ""}
                    aria-pressed={selected.id === service.id}
                    onClick={() => choose(service.id)}
                  >
                    {service.name}
                    {selected.id === service.id ? (
                      <Check size={17} />
                    ) : (
                      <Plus size={17} />
                    )}
                  </button>
                ))}
            </div>
            {selected && (
              <div className="treatment-detail" aria-live="polite">
                <h4>{selected.name}</h4>
                <p>{selected.description}</p>
                <div className="treatment-links">
                  <button
                    className="action-text"
                    onClick={() => onEnquire(selected as Service)}
                  >
                    {copy.enquireButton} <ArrowRight size={17} />
                  </button>
                  {clinic.whatsappEnabled && (
                    <a
                      aria-label={`Ask about ${selected.name} on WhatsApp`}
                      href={`${clinic.whatsappHref}?text=${encodeURIComponent(`Hello ${clinic.name}, I would like to ask about ${selected.name}.`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => track("whatsapp", selected.id)}
                    >
                      <MessageCircle size={20} />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        <p className="section-footnote">
          {copy.helpText}{" "}
          <button onClick={() => onEnquire(services[0] as Service)}>
            {copy.helpButton} <ArrowUpRight size={14} />
          </button>
        </p>
      </div>
    </section>
  );
}
