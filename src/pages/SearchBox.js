import { useMemo, useRef, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import products from "../products.json";
import seo from "../seo.json";
import "./SearchBox.css";

const norm = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9.%/]+/g, " ").trim();

// One flat index: every category page plus every product on it.
const INDEX = [
  ...Object.entries(seo.pages)
    .filter(([route, m]) => !m.noindex && !["/", "/News", "/Profile"].includes(route))
    .map(([route, m]) => ({
      kind: "category",
      route,
      name: m.title,
      sub: m.description,
      hay: norm(`${m.title} ${m.description}`),
    })),
  ...products.map((p) => ({
    kind: "product",
    route: p.route,
    name: p.name,
    sub: seo.pages[p.route]?.title,
    hay: norm(`${p.name} ${p.section || ""} ${p.specs.join(" ")} ${seo.pages[p.route]?.title || ""}`),
    nameHay: norm(p.name),
  })),
];

function search(q) {
  const terms = norm(q).split(" ").filter(Boolean);
  if (!terms.length) return [];
  const scored = [];
  for (const item of INDEX) {
    if (!terms.every((t) => item.hay.includes(t))) continue;
    let score = item.kind === "category" ? 3 : 0;
    const name = item.nameHay || norm(item.name);
    for (const t of terms) {
      if (name.includes(t)) score += 2;
      if (name.startsWith(t)) score += 1;
    }
    scored.push({ item, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, 8).map((s) => s.item);
}

export default function SearchBox({ onNavigate }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const boxRef = useRef(null);
  const results = useMemo(() => search(q), [q]);

  useEffect(() => {
    const close = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const go = (item) => {
    navigate(item.route, { state: item.kind === "product" ? { find: item.name } : null });
    setQ("");
    setOpen(false);
    onNavigate && onNavigate();
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      go(results[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
      e.currentTarget.blur();
    }
  };

  const showPanel = open && q.trim().length > 0;

  return (
    <div className="search" ref={boxRef} role="search">
      <svg className="search__icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path fill="currentColor" d="M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.7.7l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z" />
      </svg>
      <input
        type="search"
        className="search__input"
        placeholder="Search products…"
        aria-label="Search products"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls="search-results"
        aria-autocomplete="list"
        aria-activedescendant={showPanel && results[active] ? `search-opt-${active}` : undefined}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {showPanel && (
        <ul className="search__panel" id="search-results" role="listbox">
          {results.length === 0 && (
            <li className="search__empty">
              No match for “{q}”.{" "}
              <a href={`mailto:lumedico@outlook.com?subject=${encodeURIComponent("Enquiry: " + q)}`}>Ask us about it →</a>
            </li>
          )}
          {results.map((r, i) => (
            <li
              key={r.kind + r.route + r.name}
              id={`search-opt-${i}`}
              role="option"
              aria-selected={i === active}
              className={`search__opt${i === active ? " is-active" : ""}`}
              onPointerEnter={() => setActive(i)}
              onPointerDown={(e) => {
                e.preventDefault();
                go(r);
              }}
            >
              <span className="search__name">{r.name}</span>
              <span className="search__sub">{r.kind === "category" ? "Category" : r.sub}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
