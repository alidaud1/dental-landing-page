import { ArrowUpRight } from "lucide-react";
import { useClinic, useContent } from "../../lib/siteContent";
export function Team({ onChoose }: { onChoose?: (name: string) => void }) {
  const content = useContent();
  const dentists = content.dentists.filter((d) => d.visible);
  const copy = content.copy.team;
  const clinic = useClinic();
  return (
    <section id="team" className="section-space team-new">
      <div className="page-shell">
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
        <div className="dentist-grid">
          {dentists.map((d) => {
            return (
              <article key={d.id} className="dentist-card">
                <div className="dentist-photo">
                  {d.imageUrl ? (
                    <img
                      src={d.imageUrl}
                      sizes="(min-width:1024px) 30vw, (min-width:640px) 45vw, 90vw"
                      alt={d.imageAlt || `Portrait of ${d.name}`}
                      width={640}
                      height={800}
                      loading="lazy"
                    />
                  ) : (
                    <div className="doctor-placeholder" aria-label={d.name}>
                      {d.name
                        .split(" ")
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join("")}
                    </div>
                  )}
                  <span className="dentist-role">{d.role}</span>
                </div>
                <div className="dentist-info">
                  <div>
                    <h3>{d.name}</h3>
                    {d.qualifications && (
                      <p className="credentials">{d.qualifications}</p>
                    )}
                  </div>
                  <button
                    onClick={() => onChoose?.(d.name)}
                    aria-label={`Request an appointment with ${d.name}`}
                  >
                    <ArrowUpRight size={22} />
                  </button>
                </div>
                <p className="dentist-bio">{d.bio}</p>
              </article>
            );
          })}
        </div>
        {clinic.reviewUrl && (
          <a
            className="action-text"
            href={clinic.reviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{ marginTop: 24 }}
          >
            {copy.reviewButton} <ArrowUpRight size={16} />
          </a>
        )}
      </div>
    </section>
  );
}
