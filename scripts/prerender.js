// Post-build: give every route its own HTML file with a unique <title>,
// meta description and canonical URL, plus a sitemap. GitHub Pages serves
// /Premium from Premium.html with HTTP 200 (no redirect), so the canonical
// URL is https://lu-med.com/Premium.
const fs = require("fs");
const path = require("path");
const seo = require("../src/seo.json");

const build = path.join(__dirname, "..", "build");
const shell = fs.readFileSync(path.join(build, "index.html"), "utf8");

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const fullTitle = (route, title) => (route === "/" ? title : `${title} | ${seo.brand}`);

function render(route, meta) {
  const url = seo.site + route;
  const robots = meta.noindex ? '<meta name="robots" content="noindex"/>' : "";
  return shell
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(fullTitle(route, meta.title))}</title>`)
    .replace(
      /<meta name="description" content="[^"]*"\s*\/?>/,
      `<meta name="description" content="${esc(meta.description)}"/>`
    )
    .replace(
      "</head>",
      `<link rel="canonical" href="${url}"/>` +
        `<meta property="og:url" content="${url}"/>` +
        `<meta property="og:title" content="${esc(fullTitle(route, meta.title))}"/>` +
        `<meta property="og:description" content="${esc(meta.description)}"/>` +
        robots +
        "</head>"
    );
}

const urls = [];
for (const [route, meta] of Object.entries(seo.pages)) {
  const file = route === "/" ? "index.html" : `${route.slice(1)}.html`;
  fs.writeFileSync(path.join(build, file), render(route, meta));
  if (!meta.noindex) urls.push(seo.site + route);
}

// Unknown URLs (wrong case, typos, old links) fall back to the SPA but must not be indexed.
fs.writeFileSync(
  path.join(build, "404.html"),
  shell.replace("</head>", '<meta name="robots" content="noindex"/></head>')
);

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(
  path.join(build, "sitemap.xml"),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join("\n") +
    "\n</urlset>\n"
);

console.log(`Prerendered ${Object.keys(seo.pages).length} pages + 404.html + sitemap.xml`);
