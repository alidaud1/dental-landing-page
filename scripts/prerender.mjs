import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { render } from "../node_modules/.prerender/entry-server.js";
import { renderPage, sitemap, robots } from "../server/render-page.mjs";
const content = JSON.parse(readFileSync("shared/content.json", "utf8"));
const template = readFileSync("dist/index.html", "utf8");
writeFileSync("dist/template.html", template);
for (const page of ["home", "privacy", "admin"]) {
  const target = page === "home" ? "dist" : `dist/${page}`;
  mkdirSync(target, { recursive: true });
  writeFileSync(
    `${target}/index.html`,
    renderPage(template, content, render(content, page), page),
  );
}
writeFileSync("dist/sitemap.xml", sitemap(content));
writeFileSync("dist/robots.txt", robots(content));
console.log(
  `Prerendered homepage, privacy and staff entry; metadata includes all ${content.services.length} treatments.`,
);
