import { ArrowLeft } from "lucide-react";
import { useClinic, useContent } from "../lib/siteContent";
export default function Privacy() {
  const clinic = useClinic();
  const { privacy } = useContent();
  const text = (value: string) =>
    value
      .replaceAll("{clinicName}", clinic.name)
      .replaceAll("{privacyRetention}", clinic.privacyRetention);
  return (
    <main className="policy-page page-shell">
      <a href="/" className="action-text">
        <ArrowLeft size={17} />
        {clinic.name}
      </a>
      <p className="eyebrow">{privacy.eyebrow}</p>
      <h1>{privacy.title}</h1>
      <p className="preserve-lines">{text(privacy.intro)}</p>
      {privacy.sections.map((s) => (
        <section key={s.id}>
          <h2>{s.title}</h2>
          <p className="preserve-lines">{text(s.body)}</p>
        </section>
      ))}
      <h2>{privacy.contactTitle}</h2>
      <p>
        {privacy.contactText}{" "}
        <a href={clinic.phoneHref}>{clinic.phoneDisplay}</a> · {clinic.address}
      </p>
    </main>
  );
}
