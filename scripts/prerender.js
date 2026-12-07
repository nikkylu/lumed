// Post-build: give every route its own HTML file so that crawlers which do
// not run JavaScript (most AI assistants' crawlers, link previews) still see
// real content. Each file gets:
//   - a unique <title>, meta description and canonical URL
//   - the page's text content inside #root (React replaces it on load)
//   - schema.org JSON-LD (Organization, breadcrumbs, product lists)
// Also writes sitemap.xml, llms.txt and a noindex 404.html.
//
// GitHub Pages serves /Premium from Premium.html with HTTP 200 (no redirect),
// so the canonical URL is https://lu-med.com/Premium.
const fs = require("fs");
const path = require("path");
const seo = require("../src/seo.json");
const products = require("../src/products.json");

const root = path.join(__dirname, "..");
const build = path.join(root, "build");
const shell = fs.readFileSync(path.join(build, "index.html"), "utf8");
fs.copyFileSync(path.join(root, "src", "sources", "logo.png"), path.join(build, "logo.png"));

const SITE = seo.site;
const COMPANY = {
  name: "Hangzhou Lumed Commercial Co., Ltd.",
  short: "Lumed",
  founded: "2009",
  email: ["lumedico@outlook.com", "konca@189.cn"],
  phone: ["+86-571-87072941", "+86-571-87752038"],
  fax: "+86-571-87752038",
  street: "Rm 1-1919, East King Plaza, No. 1 Yue-wang Rd",
  city: "Hangzhou",
  region: "Zhejiang",
  postal: "310006",
  country: "CN",
  linkedin: "https://www.linkedin.com/company/lu-med/",
  about:
    "Hangzhou Lumed Commercial Co., Ltd. (Lumed), established in 2009 in Hangzhou, China, is a supplier and exporter of CE-marked and ISO-certified medical consumables, medical devices and surgical dressings. It serves distributors and hospitals in Europe and worldwide, with over three decades of sourcing expertise, competitive pricing and dependable lead times.",
  standards: ["CE marking", "ISO 13485", "EN 455", "ASTM D3577", "ISO 7886", "ISO 7864", "ISO 8536", "ISO 4074"],
};

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fullTitle = (route, title) => (route === "/" ? title : `${title} | ${seo.brand}`);
const url = (route) => SITE + route;

const categories = Object.entries(seo.pages).filter(
  ([route, m]) => !m.noindex && !["/", "/News", "/Profile"].includes(route)
);
const productsOf = (route) => products.filter((p) => p.route === route);

const newsSrc = fs.readFileSync(path.join(root, "src", "pages", "News.js"), "utf8");
const news = [...newsSrc.replace(/^\s*\/\/.*$/gm, "").matchAll(/^\s*"([^"]+)",?\s*$/gm)].map((m) =>
  m[1].replace(/，/g, ", ").replace(/：/g, ": ").replace(/\s+/g, " ").trim()
);

// ---------- JSON-LD ----------
const organization = {
  "@type": ["Organization", "LocalBusiness"],
  "@id": SITE + "/#org",
  name: COMPANY.name,
  alternateName: [COMPANY.short, "Lu-Med", "Lumed Medical"],
  url: SITE + "/",
  logo: SITE + "/logo.png",
  image: SITE + "/logo.png",
  foundingDate: COMPANY.founded,
  description: COMPANY.about,
  email: COMPANY.email[0],
  telephone: COMPANY.phone[0],
  faxNumber: COMPANY.fax,
  address: {
    "@type": "PostalAddress",
    streetAddress: COMPANY.street,
    addressLocality: COMPANY.city,
    addressRegion: COMPANY.region,
    postalCode: COMPANY.postal,
    addressCountry: COMPANY.country,
  },
  areaServed: ["Europe", "Worldwide"],
  sameAs: [COMPANY.linkedin],
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "sales",
    email: COMPANY.email[0],
    telephone: COMPANY.phone[0],
    availableLanguage: ["English", "Chinese"],
  },
  knowsAbout: categories.map(([, m]) => m.title).concat(COMPANY.standards),
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Medical devices and dressings catalog",
    itemListElement: categories.map(([route, m]) => ({
      "@type": "OfferCatalog",
      name: m.title,
      url: url(route),
    })),
  },
};

const website = {
  "@type": "WebSite",
  "@id": SITE + "/#website",
  url: SITE + "/",
  name: "Lumed — Medical Devices & Dressings",
  publisher: { "@id": SITE + "/#org" },
  inLanguage: "en",
};

const breadcrumb = (route, title) => ({
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Product catalog", item: SITE + "/" },
    { "@type": "ListItem", position: 2, name: title, item: url(route) },
  ],
});

const productList = (route, title) => ({
  "@type": "ItemList",
  name: title,
  numberOfItems: productsOf(route).length,
  itemListElement: productsOf(route).map((p, i) => ({
    "@type": "ListItem",
    position: i + 1,
    item: {
      "@type": "Product",
      name: p.name,
      description: [p.section, ...p.specs].filter(Boolean).join("; ") || p.name,
      category: title,
      url: url(route),
    },
  })),
});

function jsonLd(route, meta) {
  const graph = [organization, website];
  const page = {
    "@type": "WebPage",
    "@id": url(route) + "#page",
    url: url(route),
    name: fullTitle(route, meta.title),
    description: meta.description,
    isPartOf: { "@id": SITE + "/#website" },
    about: { "@id": SITE + "/#org" },
  };
  if (route === "/Profile") page["@type"] = ["AboutPage", "ContactPage"];
  if (productsOf(route).length) {
    page["@type"] = "CollectionPage";
    graph.push(breadcrumb(route, meta.title), productList(route, meta.title));
  } else if (route !== "/") {
    graph.push(breadcrumb(route, meta.title));
  }
  graph.unshift(page);
  return (
    '<script type="application/ld+json">' +
    JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c") +
    "</script>"
  );
}

// ---------- Static body (what non-JS crawlers read) ----------
const contactHtml = `<section><h2>Contact ${esc(COMPANY.name)}</h2>
<p>${esc(COMPANY.street)}, ${COMPANY.postal} ${COMPANY.city}, ${COMPANY.region}, P.R. China</p>
<p>Tel: ${COMPANY.phone.map(esc).join(" / ")} · Fax: ${esc(COMPANY.fax)}</p>
<p>Email: ${COMPANY.email.map((e) => `<a href="mailto:${e}">${e}</a>`).join(" / ")} · <a href="${COMPANY.linkedin}">LinkedIn</a></p>
<p>Send product name, specification and quantity for a quotation.</p></section>`;

const catNav = `<nav aria-label="Product categories"><h2>Product categories</h2><ul>${categories
  .map(([r, m]) => `<li><a href="${r}">${esc(m.title)}</a> — ${esc(m.description)}</li>`)
  .join("")}</ul></nav>`;

function productsHtml(route) {
  let html = "";
  let section;
  for (const p of productsOf(route)) {
    if (p.section && p.section !== section) {
      section = p.section;
      html += `<h2>${esc(section)}</h2>`;
    }
    html += `<article><h3>${esc(p.name)}</h3>${
      p.specs.length ? `<ul>${p.specs.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>` : ""
    }</article>`;
  }
  return html;
}

function body(route, meta) {
  let main;
  if (route === "/") {
    main = `<h1>Certified medical devices and surgical dressings made to European standards</h1>
<p>${esc(COMPANY.about)}</p>
<p>Standards: ${COMPANY.standards.map(esc).join(", ")}.</p>`;
  } else if (route === "/Profile") {
    main = `<h1>About ${esc(COMPANY.name)}</h1><p>${esc(COMPANY.about)}</p>
<p>We supply a comprehensive catalog of CE-marked and ISO-certified medical consumables — from premium surgical gloves and infusion sets to specialty dressing kits.</p>`;
  } else if (route === "/News") {
    main = `<h1>News &amp; updates</h1><ul>${news.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`;
  } else {
    main = `<p><a href="/">Product catalog</a> › ${esc(meta.title)}</p>
<h1>${esc(meta.title)}</h1><p>${esc(meta.description)} Supplied by ${esc(COMPANY.name)}, China.</p>${productsHtml(route)}`;
  }
  return `<div class="prerender"><header><a href="/"><strong>Lumed</strong> — Medical Devices &amp; Dressings</a></header><main>${main}</main>${catNav}${contactHtml}</div>`;
}

// Plain readable styling for the split second before React takes over.
const prerenderCss =
  "<style>.prerender{max-width:960px;margin:0 auto;padding:24px;font-family:Inter,system-ui,sans-serif;line-height:1.5;color:#1a1a1a}.prerender a{color:#0B3D5C}</style>";

function render(route, meta) {
  const robots = meta.noindex ? '<meta name="robots" content="noindex"/>' : "";
  return shell
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(fullTitle(route, meta.title))}</title>`)
    .replace(
      /<meta name="description" content="[^"]*"\s*\/?>/,
      `<meta name="description" content="${esc(meta.description)}"/>`
    )
    .replace(
      "</head>",
      `<link rel="canonical" href="${url(route)}"/>` +
        `<link rel="alternate" type="text/plain" title="LLM-readable summary" href="${SITE}/llms.txt"/>` +
        `<meta property="og:type" content="website"/>` +
        `<meta property="og:site_name" content="Lumed"/>` +
        `<meta property="og:url" content="${url(route)}"/>` +
        `<meta property="og:title" content="${esc(fullTitle(route, meta.title))}"/>` +
        `<meta property="og:description" content="${esc(meta.description)}"/>` +
        `<meta property="og:image" content="${SITE}/logo.png"/>` +
        robots +
        jsonLd(route, meta) +
        prerenderCss +
        "</head>"
    )
    .replace('<div id="root"></div>', `<div id="root">${body(route, meta)}</div>`);
}

const urls = [];
for (const [route, meta] of Object.entries(seo.pages)) {
  const file = route === "/" ? "index.html" : `${route.slice(1)}.html`;
  fs.writeFileSync(path.join(build, file), render(route, meta));
  if (!meta.noindex) urls.push(url(route));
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

// ---------- llms.txt (https://llmstxt.org) ----------
let llms = `# ${COMPANY.name} (Lumed)

> ${COMPANY.about}

- Website: ${SITE}/
- Founded: ${COMPANY.founded}, Hangzhou, Zhejiang, China
- Business type: supplier / exporter of medical consumables (B2B: distributors and hospitals)
- Markets: Europe and worldwide
- Certifications / standards across the range: ${COMPANY.standards.join(", ")}
- Contact for quotations: ${COMPANY.email.join(", ")} · Tel ${COMPANY.phone.join(", ")} · Fax ${COMPANY.fax}
- Address: ${COMPANY.street}, ${COMPANY.postal} ${COMPANY.city}, ${COMPANY.region}, P.R. China
- LinkedIn: ${COMPANY.linkedin}

## Product categories

${categories.map(([r, m]) => `- [${m.title}](${url(r)}): ${m.description}`).join("\n")}

## Company

- [Company profile & contact](${url("/Profile")}): about Lumed, address, phone and email
- [News & updates](${url("/News")}): new product availability

## Recent news

${news.map((n) => `- ${n}`).join("\n")}

## Full product catalog
`;
for (const [route, m] of categories) {
  const items = productsOf(route);
  if (!items.length) continue;
  llms += `\n### ${m.title}\n\nPage: ${url(route)}\n\n`;
  let section;
  for (const p of items) {
    if (p.section && p.section !== section) {
      section = p.section;
      llms += `\n#### ${section}\n\n`;
    }
    llms += `- ${p.name}${p.specs.length ? " — " + p.specs.join("; ") : ""}\n`;
  }
}
fs.writeFileSync(path.join(build, "llms.txt"), llms);

console.log(
  `Prerendered ${Object.keys(seo.pages).length} pages (${products.length} products) + 404.html, sitemap.xml, llms.txt`
);
