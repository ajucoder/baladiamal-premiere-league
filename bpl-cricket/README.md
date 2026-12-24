# Baladiamal Premiere League (BPL)

**THE GAME. THE GLORY. THE LEAGUE.**

A complete, full-stack real-time cricket broadcasting and ball-by-ball scoring platform built with React, TypeScript, Vite, Tailwind CSS, Framer Motion, GSAP, Express, Socket.IO, JWT Authentication, Zod, Helmet, and PostgreSQL / Prisma ORM.

---

## Project Structure

```
bpl-cricket/
  frontend/        # React 18 + TypeScript + Vite + Tailwind + Framer Motion + GSAP + Socket.IO client
  backend/         # Node.js + Express + TypeScript + Socket.IO + Scoring Engine + RBAC Auth
  database/prisma/ # Complete 22-model PostgreSQL Prisma schema, baseline migration, and seed script
  tests/           # Unit tests (scoring rules) & API integration tests (auth, RBAC, idempotency, undo)
  docs/            # Deployment & API documentation
  .env.example
```

## Quick Start (Zero-Config Local Mode)

1. **Install dependencies** (from `bpl-cricket/`):
   ```bash
   npm run install:all
   ```

2. **Start the Backend API & Real-Time Socket.IO Server**:
   ```bash
   npm run dev:backend
   ```
   - Runs at `http://localhost:5000/api`
   - Automatically initializes the persistent transactional SQLite database (`backend/data/bpl.sqlite`) with all 22 normalized tables and seeds BPL 2027 (6 teams, 66 players, 4 completed matches, 1 live match `match-5`, 4 upcoming matches, news, gallery, highlights, sponsors).

3. **Start the Frontend** (in a second terminal):
   ```bash
   npm run dev:frontend
   ```
   - Opens at `http://localhost:5173`

4. **Run Tests**:
   ```bash
   npm test
   ```

## Demo Accounts (Seeded with bcrypt)

| Role | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@bplcricket.com` | `Admin@BPL2027` | Full league CRUD, users, sponsors, news, audit logs |
| **Admin** | `ops@bplcricket.com` | `Ops@BPL2027` | Operations management |
| **Scorer** | `scorer@bplcricket.com` | `Scorer@BPL2027` | Live ball-by-ball scoring for assigned matches |
| **Editor** | `editor@bplcricket.com` | `Editor@BPL2027` | Publish news articles & media gallery |
| **Viewer** | `fan@bplcricket.com` | `Fan@BPL2027` | Standard fan profile (live scores are public!) |

## Database Driver Notice

- **Local Development**: Automatically uses Node 24 native `node:sqlite` (`DatabaseSync`) with foreign keys, unique constraints, and ACID transactions so the full app works immediately with zero local Postgres setup.
- **Production (Supabase PostgreSQL)**: See `docs/DEPLOYMENT.md` and `database/prisma/schema.prisma`.

## External Live Cricket API

Configured via `EXTERNAL_CRICKET_PROVIDER` and `EXTERNAL_CRICKET_API_KEY` on the backend (Entity Sport / Sportmonks / Sportradar). When unconfigured, the app runs strictly in **Manual BPL Scoring Mode** and never fabricates fake external live scores.
