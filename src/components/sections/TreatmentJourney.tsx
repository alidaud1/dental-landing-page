import {
  ArrowUpRight,
  HeartHandshake,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import { useContent } from "../../lib/siteContent";
export function TreatmentJourney() {
  const {
    journeySteps: steps,
    copy: { journey: copy },
  } = useContent();
  const icons = [MessageCircle, HeartHandshake, Sparkles];
  return (
    <section id="journey" className="journey-new section-space">
      <div className="page-shell">
        <div className="journey-heading">
          <p className="eyebrow">{copy.eyebrow}</p>
          <h2>
            {copy.title}
            <br />
            <em>{copy.titleAccent}</em>
          </h2>
          <a href="#appointment" className="action-light">
            {copy.appointmentButton} <ArrowUpRight size={18} />
          </a>
        </div>
        <div className="journey-steps">
          {steps.map((s, i) => {
            const Icon = icons[i % icons.length];
            return (
              <article key={s.id}>
                <div className="step-top">
                  <Icon size={24} />
                  <span>0{i + 1}</span>
                </div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
