# FitTrack

A clean, mobile-first personal fitness & nutrition tracker. Built as a PWA so
you can add it to your iPhone home screen and use it like a native app, while
it runs as a normal website on your own VPS.

Tracks: **nutrition** (calories, protein, carbs, fat, added sugar, fiber, water),
**daily goals / habits**, **lifting workouts** (sets / reps / weight), **body
weight**, and full **day-by-day history** — all on a clean relational schema
designed for charts and analytics later.

---

## 1. Tech stack & why

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 14 (App Router)** | One app for frontend + API. Easiest thing to deploy on a single VPS, great PWA support, React for the UI. |
| Language | **TypeScript** | Catches mistakes early; pays off as the app grows. |
| Styling | **Tailwind CSS** | Fast, consistent, dark-mode-friendly, mobile-first. No CSS sprawl. |
| Database | **SQLite** | Zero-config single file. Plenty fast for one user. Backups = copy one file. |
| ORM | **Prisma** | Type-safe queries + migrations. Swap to PostgreSQL later by changing one line. |
| Auth | **JWT in an httpOnly cookie** (jose + bcrypt) | Simple, secure, single-user. No third-party dependency. |
| PWA | **manifest.json + service worker** | Add-to-home-screen + offline shell. |

**Why SQLite over Postgres for now:** you're the only user. SQLite removes an
entire moving part (no DB server to run/secure/backup). When you outgrow it,
change `provider` in `prisma/schema.prisma` to `postgresql`, point `DATABASE_URL`
at a Postgres instance, and run migrations — the models are unchanged.

---

## 2. Project structure

```
.
├── prisma/
│   ├── schema.prisma        # the full database schema (read the comments!)
│   └── seed.ts              # creates your user + demo data
├── public/
│   ├── manifest.json        # PWA manifest
│   ├── sw.js                # service worker (offline shell)
│   └── icons/               # app icons (generated)
├── src/
│   ├── middleware.ts        # edge auth gate -> redirects to /login
│   ├── app/
│   │   ├── layout.tsx       # root layout + PWA meta tags
│   │   ├── globals.css      # theme tokens + component classes
│   │   ├── page.tsx         # TODAY tab
│   │   ├── nutrition/       # NUTRITION tab
│   │   ├── goals/           # GOALS tab
│   │   ├── lifting/         # LIFTING tab
│   │   ├── history/         # HISTORY tab
│   │   ├── login/           # login screen
│   │   └── api/             # all API route handlers
│   │       ├── auth/        # login / logout / me
│   │       ├── day/         # one read that powers a whole day view
│   │       ├── food/        # food entries CRUD
│   │       ├── water/       # water increments
│   │       ├── nutrition-goals/
│   │       ├── goals/       # habits + completion toggle
│   │       ├── workouts/  exercises/  sets/   # lifting CRUD
│   │       ├── bodyweight/
│   │       └── history/     # per-day rollups for the History tab + charts
│   ├── components/          # BottomNav, ServiceWorker, UI primitives
│   └── lib/                 # db, auth, dates, summary, api helpers, types
├── .env.example
└── package.json
```

---

## 3. Database schema (overview)

Full schema with comments lives in [`prisma/schema.prisma`](prisma/schema.prisma).
Key design decisions that keep the data clean for future charts:

- **Every per-day record carries a `date` string in local `YYYY-MM-DD`** plus a
  precise `loggedAt` timestamp. Grouping by day/week/month is trivial and never
  bitten by timezones.
- **Numbers stay numeric** (never `"180g"` as text) so everything aggregates.
- **Raw entries are the source of truth** (`FoodEntry`, `WaterEntry`,
  `WorkoutSet`, `BodyWeightEntry`). `DailySummary` is a derived cache,
  recomputed on every write, so history and charts read instantly.
- **Goal targets are snapshotted** into `DailySummary`, so editing your goals
  never rewrites the past.

Tables: `User`, `NutritionGoal`, `FoodEntry`, `WaterEntry`, `DailyGoal`,
`GoalCompletion`, `Workout`, `Exercise`, `WorkoutSet`, `BodyWeightEntry`,
`DailySummary`. All have a primary key, foreign keys, and created/updated
timestamps.

---

## 4. Run it locally

```bash
# 1. Install dependencies
npm install

# 2. Create your env file and edit the values
cp .env.example .env
#   - set SEED_USER_EMAIL + SEED_USER_PASSWORD (your login)
#   - set AUTH_SECRET to a long random string:  openssl rand -base64 48

# 3. Create the database and load your user + demo data
npm run db:push      # creates the SQLite file from the schema
npm run db:seed      # creates your user account + sample data

# 4. Start the dev server
npm run dev          # http://localhost:3000
```

Log in with the email/password you put in `.env`.

Useful commands:

```bash
npm run db:studio    # visual DB browser (Prisma Studio)
npm run build        # production build
npm start            # run the production build
```

---

## 5. API design (REST)

All routes live under `/api`. Every route requires the session cookie and
returns JSON. `401` means "not logged in" (the client redirects to `/login`).

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/login` | `{ email, password }` → sets session cookie |
| POST | `/api/auth/logout` | clears session |
| GET | `/api/day?date=YYYY-MM-DD` | **everything for one day** (nutrition totals + entries, water, goals, workouts, weight) |
| GET / PUT | `/api/nutrition-goals` | read / update daily targets |
| GET / POST | `/api/food?date=` | list / add food entries |
| PATCH / DELETE | `/api/food/:id` | edit / delete a food entry |
| POST | `/api/water` | `{ amountMl, date }` add water (negative = undo) |
| GET / POST | `/api/goals?date=` | habits for a day / create a habit |
| PATCH / DELETE | `/api/goals/:id` | edit (incl. `active:false` to archive) / delete |
| POST | `/api/goals/:id/complete` | `{ date, completed }` toggle for a day |
| GET / POST | `/api/workouts?date=` | list / create workout |
| PATCH / DELETE | `/api/workouts/:id` | edit / delete |
| POST | `/api/exercises` | `{ workoutId, name, muscleGroup? }` |
| PATCH / DELETE | `/api/exercises/:id` | edit / delete |
| POST | `/api/sets` | `{ exerciseId, reps, weight, unit? }` (auto set number) |
| PATCH / DELETE | `/api/sets/:id` | edit / delete |
| GET / PUT | `/api/bodyweight` | range read / upsert one entry per day |
| GET | `/api/history?days=30` | per-day rollups (the analytics feed) |

Writes that affect a day's totals call `recomputeDailySummary()` so the
`DailySummary` cache (and therefore History) stays correct automatically.

---

## 6. PWA — add to iPhone home screen

Already wired up:
- `public/manifest.json` (standalone display, theme color, icons)
- `apple-mobile-web-app-capable` + status bar style + `apple-touch-icon` (set in `layout.tsx`)
- `public/sw.js` service worker (registered by `components/ServiceWorker.tsx`)
- Safe-area padding for the notch & home indicator
- Viewport locked to prevent input-zoom

**To install on your iPhone** (must be served over **HTTPS** — see deploy):
1. Open the site in **Safari** (not Chrome — iOS only supports installing from Safari).
2. Tap the **Share** button → **Add to Home Screen**.
3. It now opens full-screen with its own icon, no browser chrome.

> Icons are pre-generated in `public/icons/`. To rebrand, replace
> `icon-192.png`, `icon-512.png`, `maskable-512.png`, and `apple-touch-icon.png`.

---

## 7. Deploy to a VPS

Assumes Ubuntu + a domain pointing at the server. The app must be on HTTPS for
the PWA install to work.

### a) Install Node + a process manager
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
sudo npm install -g pm2
```

### b) Get the code & build
```bash
git clone <your-repo> /var/www/fittrack
cd /var/www/fittrack
npm ci
cp .env.example .env      # then edit it (see below)
npm run db:push
npm run db:seed
npm run build
```

### c) Run it with pm2 (auto-restart, boots on reboot)
```bash
pm2 start "npm start" --name fittrack
pm2 save
pm2 startup        # run the command it prints
```
The app now listens on `http://127.0.0.1:3000`.

### d) Put Nginx + HTTPS in front
```nginx
# /etc/nginx/sites-available/fittrack
server {
    server_name your-domain.com;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
```bash
sudo ln -s /etc/nginx/sites-available/fittrack /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com     # issues + auto-renews HTTPS
```

Open `https://your-domain.com` on your iPhone in Safari and install it.

### e) Updating later
```bash
cd /var/www/fittrack && git pull
npm ci && npm run build
npx prisma db push      # apply any schema changes
pm2 restart fittrack
```

### f) Backups (SQLite = one file)
```bash
# DATABASE_URL points at e.g. /var/data/fittrack/prod.db
cp /var/data/fittrack/prod.db /backups/fittrack-$(date +%F).db
```
Put that in a daily cron job. For production, set `DATABASE_URL` to an
**absolute path on a persistent disk**, not the repo folder.

---

## 8. Environment variables

| Var | Purpose |
|---|---|
| `DATABASE_URL` | SQLite path, e.g. `file:./dev.db` (dev) or `file:/var/data/fittrack/prod.db` (prod) |
| `AUTH_SECRET` | Long random string that signs the session cookie. `openssl rand -base64 48` |
| `SEED_USER_EMAIL` / `SEED_USER_PASSWORD` | Your login, used by the seed script (password is hashed) |
| `SESSION_DAYS` | How long a login lasts (default 30) |

---

## 9. Security basics (already in place)

- Passwords stored as **bcrypt hashes**, never plaintext.
- Session is a **signed JWT in an httpOnly, SameSite=Lax cookie** (`Secure` in production) — not readable by JS.
- **Every API route verifies ownership** before reading/writing a record.
- **Middleware** blocks all pages unless logged in.
- Service worker **never caches `/api` responses** (no stale or leaked data).

Recommended on the server: keep `AUTH_SECRET` secret, serve only over HTTPS, set
a firewall (`ufw allow 'Nginx Full'` + SSH), and back up the DB file.

---

## 10. Keeping data clean for future charts

The schema is already built for this. To add analytics later you mostly just
read from `DailySummary` (via `/api/history`) and the raw tables:

- **Strength progress / est. 1RM over time** → group `WorkoutSet` by exercise + date (Epley 1RM is already shown in the UI).
- **Volume by muscle group** → sum `weight × reps` grouped by `Exercise.muscleGroup`.
- **Weekly / monthly summaries** → group `DailySummary` by `startOfWeek(date)` / month.
- **Weight & nutrition trends** → `DailySummary` is already one row per day.
- **Streaks** → consecutive days where `goalsCompleted === goalsTotal`.

Guidelines that keep it future-proof: keep numbers numeric, always stamp the
local `date`, never overwrite history (snapshots already handle goal changes),
and add new optional columns rather than repurposing existing ones.

### Future expansion roadmap
- **Charts**: drop in Chart.js or Recharts on the History tab — the data feed (`/api/history`) is ready.
- **Apple Health**: import via the Health export, mapping into `FoodEntry` / `WorkoutSet` / `BodyWeightEntry`.
- **Barcode scanning**: add a scanner that pre-fills the Add-Food form from a food database (e.g. Open Food Facts).
- **AI food suggestions**: read recent `FoodEntry` rows to recommend meals toward remaining macros.
- **Multi-user**: every table is already keyed by `userId`.
```
