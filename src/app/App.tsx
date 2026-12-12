import { lazy, Suspense, useCallback, useState } from "react";
import { Footer } from "../components/layout/Footer";
import { Header } from "../components/layout/Header";
import { MobileActions } from "../components/layout/MobileActions";
import { Contact } from "../components/sections/Contact";
import { FAQ } from "../components/sections/FAQ";
import { Gallery } from "../components/sections/Gallery";
import { Hero } from "../components/sections/Hero";
import { Services } from "../components/sections/Services";
import { Team } from "../components/sections/Team";
import { TreatmentJourney } from "../components/sections/TreatmentJourney";
import type { Service } from "../data/services";
import type { Enquiry } from "../lib/enquiry";
import {
  track,
  useContent,
  sectionAvailable,
  type SiteContent,
} from "../lib/siteContent";
import { ContentProvider } from "../lib/ContentProvider";
const Admin = lazy(() => import("./Admin"));
const Privacy = lazy(() => import("./Privacy"));
export function App({ initialContent }: { initialContent?: SiteContent }) {
  const [enquiry, setEnquiry] = useState<Enquiry>();
  const enquire = useCallback((selection: Omit<Enquiry, "nonce">) => {
    setEnquiry((current) => ({
      ...selection,
      nonce: (current?.nonce ?? 0) + 1,
    }));
    track("appointment_start");
    document.getElementById("appointment")?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
      block: "start",
    });
  }, []);
  const service = useCallback(
    (s: Service) => enquire({ service: s.name }),
    [enquire],
  );
  const path =
    typeof window === "undefined" ? "" : location.pathname.replace(/\/$/, "");
  return (
    <ContentProvider initialContent={initialContent}>
      {path === "/admin" ? (
        <Suspense
          fallback={<p className="page-shell">Loading clinic workspace…</p>}
        >
          <Admin />
        </Suspense>
      ) : path === "/privacy" ? (
        <Suspense
          fallback={<p className="page-shell">Loading privacy notice…</p>}
        >
          <Privacy />
        </Suspense>
      ) : (
        <Homepage
          enquiry={enquiry}
          onService={service}
          onDentist={(dentist) => enquire({ dentist })}
        />
      )}
    </ContentProvider>
  );
}

function Homepage({
  enquiry,
  onService,
  onDentist,
}: {
  enquiry?: Enquiry;
  onService: (s: Service) => void;
  onDentist: (name: string) => void;
}) {
  const content = useContent();
  const sections: Record<string, React.ReactNode> = {
    services: <Services onEnquire={onService} />,
    team: <Team onChoose={onDentist} />,
    journey: <TreatmentJourney />,
    gallery: <Gallery />,
    faqs: <FAQ />,
  };
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Hero />
        {content.carePoints.length > 0 && (
          <div className="care-strip">
            <div className="page-shell">
              {content.carePoints.map((p) => (
                <span key={p.id}>{p.text}</span>
              ))}
            </div>
          </div>
        )}
        {content.sections
          .filter((s) => sectionAvailable(content, s.id))
          .map((s) => (
            <div key={s.id}>{sections[s.id]}</div>
          ))}
        <Contact enquiry={enquiry} />
      </main>
      <Footer />
      <MobileActions />
    </>
  );
}
