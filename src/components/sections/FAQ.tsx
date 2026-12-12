import { useContent } from "../../lib/siteContent";
import { Accordion } from "../ui/Accordion";
export function FAQ() {
  const {
    faqs,
    copy: { faqs: copy },
  } = useContent();
  return (
    <section id="faqs" className="section-space faq-new">
      <div className="page-shell faq-layout">
        <div>
          <p className="eyebrow">{copy.eyebrow}</p>
          <h2>
            {copy.title}
            <br />
            <em>{copy.titleAccent}</em>
          </h2>
          <p className="preserve-lines">{copy.description}</p>
        </div>
        <Accordion items={faqs.filter((f) => f.visible)} />
      </div>
    </section>
  );
}
