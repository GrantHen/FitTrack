# FitTrack — VPS Deployment Guide

This app runs in its own Docker container, completely isolated from any other
app on your server. It does **not** touch your `stayovervacations` setup.

---

## What you need first

- VPS with Docker + Docker Compose installed (you already have this)
- Your VPS IP address (e.g. `123.45.67.89`)
- Port **3001** free on the host (change in `docker-compose.fittrack.yml` if not)

---

## Step 1 — Copy the project to your VPS

On your **local machine**, from the `Nutrition App/` folder:

```bash
# Replace 123.45.67.89 with your real VPS IP
rsync -avz --exclude 'node_modules' --exclude '.next' --exclude 'prisma/dev.db' \
  . root@123.45.67.89:/root/fittrack/
```

Or use VS Code's Remote SSH to drag-and-drop the folder (you already have that set up).

---

## Step 2 — Create the production .env on the VPS

SSH into your VPS:

```bash
ssh root@123.45.67.89
```

Create the env file:

```bash
cd /root/fittrack

# Generate a strong secret
openssl rand -base64 48

# Create the env file
cat > .env.production << 'EOF'
DATABASE_URL="file:/data/fittrack.db"
AUTH_SECRET="PASTE_YOUR_GENERATED_SECRET_HERE"
SESSION_DAYS="30"
EOF
```

> ⚠️ The `AUTH_SECRET` must match what you used when seeding passwords.
> Since you're creating a fresh DB on the server, it just needs to be any
> strong random string — run `openssl rand -base64 48` and use that.

---

## Step 3 — Build and start the container

```bash
cd /root/fittrack

# Load env vars and start (runs in background)
docker compose -f docker-compose.fittrack.yml --env-file .env.production up -d --build
```

This will:
1. Build the Next.js app inside Docker (~3–5 min first time)
2. Create a persistent Docker volume for the SQLite database
3. Run `prisma db push` to create tables automatically
4. Start the app on port 3001

---

## Step 4 — Create your user account

The production database starts empty. Seed your account:

```bash
# Enter the running container
docker exec -it fittrack sh

# Inside the container, run the seed script
DATABASE_URL="file:/data/fittrack.db" \
SEED_USER_EMAIL="grantscotthenderson@gmail.com" \
SEED_USER_PASSWORD="YourPasswordHere" \
node node_modules/tsx/dist/esm/index.mjs prisma/seed.ts

exit
```

---

## Step 5 — Access the app

Open your browser:

```
http://YOUR_VPS_IP:3001
```

Log in with the email and password you used in Step 4.

---

## Updating the app

When you make code changes locally, push them to the VPS and rebuild:

```bash
# On local machine — sync changes
rsync -avz --exclude 'node_modules' --exclude '.next' --exclude 'prisma/dev.db' \
  . root@YOUR_VPS_IP:/root/fittrack/

# On VPS — rebuild and restart (database is preserved in the volume)
ssh root@YOUR_VPS_IP
cd /root/fittrack
docker compose -f docker-compose.fittrack.yml --env-file .env.production up -d --build
```

---

## Useful commands

```bash
# View logs
docker compose -f docker-compose.fittrack.yml logs -f

# Stop the app
docker compose -f docker-compose.fittrack.yml down

# Restart without rebuilding
docker compose -f docker-compose.fittrack.yml restart

# Backup the database
docker run --rm -v fittrack_db:/data -v $(pwd):/backup alpine \
  tar czf /backup/fittrack-db-backup-$(date +%Y%m%d).tar.gz /data

# Restore a backup
docker run --rm -v fittrack_db:/data -v $(pwd):/backup alpine \
  tar xzf /backup/fittrack-db-backup-YYYYMMDD.tar.gz -C /
```

---

## Does this affect your other app?

**No.** This is completely separate:

| | stayovervacations | FitTrack |
|---|---|---|
| Docker compose file | `docker-compose.yml` | `docker-compose.fittrack.yml` |
| Container name | (whatever yours is) | `fittrack` |
| Port | (your existing port) | `3001` |
| Docker volume | (your existing volume) | `fittrack_db` |
| Database | (your existing DB) | SQLite in `fittrack_db` volume |

They share nothing. You can stop/start/rebuild either one independently.

---

## Firewall note

If your VPS has `ufw` or `iptables` enabled, make sure port 3001 is open:

```bash
ufw allow 3001/tcp
```
