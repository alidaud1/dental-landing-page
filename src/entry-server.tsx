import { renderToString } from "react-dom/server";
import { App } from "./app/App";
import Privacy from "./app/Privacy";
import { ContentProvider } from "./lib/ContentProvider";
import type { SiteContent } from "./lib/siteContent";
export function render(content?: SiteContent, page = "home") {
  if (page === "admin")
    return '<main class="page-shell"><h1>Clinic workspace</h1><p>JavaScript is needed to sign in.</p></main>';
  return renderToString(
    page === "privacy" ? (
      <ContentProvider initialContent={content}>
        <Privacy />
      </ContentProvider>
    ) : (
      <App initialContent={content} />
    ),
  );
}
