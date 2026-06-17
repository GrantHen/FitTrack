# granthenderson.net — Site Plan & Creative Direction

The complete strategy behind the build. The code in this repo implements all of it.

## 1. Concept

**"The build log."** The site is framed as the working record of someone who ships: every section is numbered like a log entry (`01 / projects`), status badges mark what's LIVE vs INTERNAL vs RESEARCH, and the hero visual is a terminal-style build log where every line is true. No fake startup language, no stock icons — the personality comes from honest engineering details.

Positioning statement (hero): *"Grant Henderson builds [rotating: full-stack web apps / robot learning pipelines / business automation / data-driven tools]"* — CS student at the intersection of AI, robotics, automation, and real-world operations.

## 2. Tech Stack

- **Next.js 14 (App Router) + TypeScript** — static-rendered, fast, SEO-friendly
- **Tailwind CSS** — design tokens via CSS variables, light + dark themes
- **Framer Motion** — all animation (scroll reveals, layout animation, scroll-linked progress)
- **next-themes** — system-aware light/dark with toggle
- **next/og** — dynamic Open Graph image, no design tool needed
- No shadcn/ui: the component count is small enough that hand-rolled components keep the bundle lean and the look custom.

## 3. Sitemap

```
granthenderson.net
└── / (single page)
    ├── #top         Hero
    ├── #projects    01 / Featured projects (6, expandable case studies)
    ├── #experience  02 / Timeline (USF → TIFP → RARE Lab)
    ├── #skills      03 / Skills by category
    ├── #about       04 / About
    └── #contact     05 / Resume + contact
fit.granthenderson.net  → separate app, linked from hero/projects/contact
```

Single-page on purpose: recruiters spend ~30 seconds. Everything is one scroll, with ⌘K and anchor nav for power users. Project detail pages (`/projects/[slug]`) are an easy later addition — data is already structured in `lib/data.ts`.

## 4. Homepage Section Plan

1. **Hero** — name + typewriter roles, brand statement, CTAs (See the work / Resume / GitHub / LinkedIn / FitTracker), build-log terminal card as the visual.
2. **Projects** — 2-col grid, priority order: FitTracker → MillTracker → RARE Lab → TIFP logistics → TIFP tickets → TIFP credit parser. Cards expand in place into case studies (problem / built / highlights / role / link).
3. **Experience** — vertical timeline whose line draws itself on scroll. Shows student → builder → researcher progression.
4. **Skills** — six category cards with mono "command" flavor headers. Only real skills.
5. **About** — three short paragraphs, real voice, no headers-and-bullets résumé speak.
6. **Resume + Contact** — merged section: target roles list, view + download PDF buttons, contact card styled as `$ contact --grant`.

## 5. Visual Design Direction

**Hybrid theme, two distinct moods sharing one structure:**

| Token | Light ("paper") | Dark ("workbench") |
|---|---|---|
| Background | warm off-white `#FAF9F6` | near-black `#0C0D0C` |
| Text | ink `#1A1915` | bone `#EBEBE5` |
| Accent | deep green `#0F765A` | mint `#52DEA4` |

- **Type system:** Space Grotesk (display), Inter (body), JetBrains Mono (labels, badges, nav). The mono layer is what makes it feel engineered rather than templated.
- **One accent color.** No gradients. Restraint reads as taste.
- Subtle blueprint grid behind the hero only, masked so it fades out.
- Borders + surface elevation instead of drop-shadow soup.

## 6. Animation Plan

All Framer Motion, all GPU-cheap (opacity/transform only), `prefers-reduced-motion` respected throughout.

- Hero: staggered entrance, typewriter role cycling, build-log lines type in sequentially
- Nav: scroll progress bar (1px accent line under the header)
- Sections: one-time scroll reveals with slight y-offset
- Projects: cards expand in place (`layout` animation) into case studies
- Timeline: accent line scales with scroll position (`useScroll` + spring)
- Command palette (⌘K): scale/fade entrance, keyboard navigable
- LIVE status dots pulse

## 7–8. Copy & Project Descriptions

All copy lives in `lib/data.ts` — one file to edit, no copy buried in components. Written to be concrete and claim-safe: no invented metrics, internal tools described by what they changed about the workflow. Items needing your input are marked `TODO` (timeline dates, MillTracker URL).

## 9. Component Architecture

```
app/
  layout.tsx          fonts, theme provider, SEO metadata
  page.tsx            section composition (server component)
  globals.css         design tokens, base styles
  opengraph-image.tsx dynamic OG image
  sitemap.ts robots.ts
components/
  nav.tsx             header + scroll progress
  command-palette.tsx ⌘K navigation
  theme-toggle.tsx / theme-provider.tsx
  hero.tsx            typewriter + build log
  projects.tsx        expandable cards
  timeline.tsx        scroll-drawn timeline
  skills.tsx about.tsx resume-contact.tsx footer.tsx
  reveal.tsx          shared scroll-reveal + section header
lib/
  data.ts             ALL content (single source of truth)
public/
  Grant-Henderson-Resume.pdf   ← replace placeholder
```

Server components by default; `"use client"` only where animation/interaction requires it.

## 10. (see above — file structure)

## 11. SEO Strategy

- Title: "Grant Henderson — Software, AI & Robotics" + template for future pages
- Meta description targets recruiter searches: name + USF + robotics + automation
- Dynamic OG image (`/opengraph-image`) so links look sharp on LinkedIn/iMessage
- `sitemap.xml` + `robots.txt` generated by Next
- Semantic HTML: one `h1`, sectioned `h2`s, `<ol>` timeline, labeled buttons
- Static rendering = fast LCP; system fonts fallback during font load
- Later: add JSON-LD `Person` schema and register the domain in Google Search Console

## 12. Deployment Plan (granthenderson.net)

**Recommended: Vercel** (free Hobby tier is fine for this).

1. Push this folder to a GitHub repo (e.g. `GrantHen/granthenderson.net`)
2. vercel.com → New Project → import the repo (zero config, Next.js auto-detected)
3. Project → Settings → Domains → add `granthenderson.net` and `www.granthenderson.net`
4. At your DNS provider: `A @ 76.76.21.21` and `CNAME www cname.vercel-dns.com` (Vercel shows the exact records)
5. Leave `fit` subdomain DNS untouched — FitTracker stays its own app/deployment

Two separate repos/projects is the right call: independent deploys, independent failures, no monorepo overhead for two unrelated products.

## 13. Pre-Launch Checklist

- [ ] Replace `public/Grant-Henderson-Resume.pdf` (currently a placeholder)
- [ ] Fill timeline dates in `lib/data.ts` (marked TODO)
- [ ] Confirm MillTracker URL or remove the link
- [ ] Confirm GitHub profile URL (`github.com/GrantHen`)
- [ ] Run Lighthouse (target 95+ across the board)
- [ ] Test ⌘K, theme toggle, and card expansion on iPhone Safari

## 14. What Keeps This From Feeling Generic

- The build-log framing — numbered sections, status badges, honest terminal hero
- One accent color and a real type system instead of gradient soup
- Case studies structured as problem → built → role, not feature lists
- ⌘K command palette — recruiters who are engineers will try it
- Mono flavor text that means something (`$ contact --grant`, skill "commands")
- Copy that names real departments, real tools, real constraints — and TODOs instead of fabrications
- Footer: "designed & built by hand" — and it's true

**Ideas for v2:** project screenshots/screen recordings in expanded cards, a `/now` page, GitHub contribution heatmap fed by the API, keyboard shortcut hints, blog via MDX, JSON-LD Person schema.
