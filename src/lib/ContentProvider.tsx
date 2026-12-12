import { useEffect, useState, type ReactNode } from "react";
import defaults from "../../shared/content.json";
import { ContentContext, enableMetrics, type SiteContent } from "./siteContent";
export function ContentProvider({
  children,
  initialContent,
}: {
  children: ReactNode;
  initialContent?: SiteContent;
}) {
  const [content, setContent] = useState(() => {
    if (initialContent) return initialContent;
    if (typeof document !== "undefined") {
      try {
        const data = JSON.parse(
          document.getElementById("site-content")?.textContent || "null",
        );
        if (data?.clinic?.name && Array.isArray(data.services))
          return data as SiteContent;
      } catch {
        /* built-in defaults */
      }
    }
    return defaults;
  });
  const preview =
    typeof window !== "undefined" &&
    new URLSearchParams(location.search).get("preview") === "1" &&
    window.parent !== window;
  useEffect(() => {
    if (!preview) return;
    const receive = (event: MessageEvent) => {
      if (
        event.origin === location.origin &&
        event.source === window.parent &&
        event.data?.type === "clinic-preview"
      )
        setContent(event.data.content);
    };
    window.addEventListener("message", receive);
    window.parent.postMessage(
      { type: "clinic-preview-ready" },
      location.origin,
    );
    return () => window.removeEventListener("message", receive);
  }, [preview]);
  useEffect(() => {
    if (preview) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);
    fetch("/api/content", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.clinic?.name && Array.isArray(data.services))
          setContent(data);
      })
      .catch(() => {})
      .finally(() => clearTimeout(timer));
    fetch("/api/status", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => enableMetrics(Boolean(data?.analyticsEnabled)))
      .catch(() => {});
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [preview]);
  return (
    <ContentContext.Provider value={content}>
      <style>{`:root{--pine:${/^#[a-f0-9]{6}$/i.test(content.appearance.primaryColor) ? content.appearance.primaryColor : "#153f35"};--paper:${/^#[a-f0-9]{6}$/i.test(content.appearance.backgroundColor) ? content.appearance.backgroundColor : "#faf9f6"};--accent:${/^#[a-f0-9]{6}$/i.test(content.appearance.accentColor) ? content.appearance.accentColor : "#52735e"}}`}</style>
      {preview && (
        <div className="preview-banner">
          Draft preview — changes are not published
        </div>
      )}
      {children}
    </ContentContext.Provider>
  );
}
