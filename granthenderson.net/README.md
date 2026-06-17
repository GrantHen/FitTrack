# granthenderson.net

Personal portfolio for Grant Henderson. Next.js 14 + TypeScript + Tailwind + Framer Motion. Light/dark hybrid theme, single-page, statically rendered.

See **PLAN.md** for the full design/SEO/deployment strategy.

## Run locally

```bash
npm install
npm run dev      # http://localhost:3000
```

## Build

```bash
npm run build && npm start
```

## Edit content

Everything — projects, timeline, skills, links, copy — lives in `lib/data.ts`. Search for `TODO` before launching:

- `public/Grant-Henderson-Resume.pdf` is a placeholder; drop your real resume in with the same filename
- Timeline dates
- MillTracker live URL

## Deploy (Vercel)

1. Push to GitHub
2. Import the repo at vercel.com (zero config)
3. Add domain `granthenderson.net` in Project → Settings → Domains and set the DNS records Vercel shows you
4. `fit.granthenderson.net` stays a separate project — don't merge

## Keyboard shortcuts

- `⌘K` / `Ctrl+K` — command palette (navigate, open links, email)
