// Builds src/products.json from the hand-written category pages so the
// search bar, prerendered HTML and llms.txt all share one product list.
// Runs automatically before `npm start` / `npm run build`.
const fs = require("fs");
const path = require("path");
const seo = require("../src/seo.json");

const pagesDir = path.join(__dirname, "..", "src", "pages");
const clean = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/\{["'`]\s*["'`]\}/g, " ")
    .replace(/\s+/g, " ")
    .replace(/Your browser does not support iframes\.?/gi, "")
    .replace(/[,;:]\s*$/, "")
    .trim();

const textNodes = (chunk) =>
  [...chunk.matchAll(/>([^<>{}]+)</g)].map((m) => clean(m[1])).filter((t) => t && !/^\W+$/.test(t));

const out = [];
for (const route of Object.keys(seo.pages)) {
  if (["/", "/News", "/Profile"].includes(route) || seo.pages[route].noindex) continue;
  const file = path.join(pagesDir, route.slice(1) + ".js");
  if (!fs.existsSync(file)) continue;
  const src = fs.readFileSync(file, "utf8").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");

  // Split on the two building blocks the pages use: section headings (Home-sl)
  // and product cards (Home-s). Each chunk runs until the next block starts.
  const marks = [...src.matchAll(/className="(Home-sl|Home-s)"/g)];
  let section = null;
  marks.forEach((m, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].index : src.length;
    const chunk = src.slice(m.index, end).split(/className="Home-con"/)[0];
    const lines = textNodes(chunk);
    if (!lines.length) return;
    if (m[1] === "Home-sl") {
      section = lines.join(" ");
      // A heading followed directly by an embedded sheet (kits) is a product itself.
      if (/<iframe/.test(chunk)) out.push({ route, section: null, name: section, specs: [] });
      return;
    }
    out.push({ route, section, name: lines[0], specs: lines.slice(1) });
  });
}

fs.writeFileSync(path.join(__dirname, "..", "src", "products.json"), JSON.stringify(out, null, 1) + "\n");
console.log(`Extracted ${out.length} products`);
