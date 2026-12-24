# BPL Production Deployment Guide

## 1. Database — Supabase PostgreSQL

1. Create a new project on [Supabase](https://supabase.com).
2. Copy the **Connection Pooler (`DATABASE_URL`)** and **Direct Connection (`DIRECT_URL`)**.
3. Run Prisma generation and push/migrate:
   ```bash
   npx prisma generate --schema=database/prisma/schema.prisma
   npx prisma db push --schema=database/prisma/schema.prisma
   npx tsx database/prisma/seed.ts
   ```
4. Set `DB_MODE=postgres`, `DATABASE_URL`, and `DIRECT_URL` in your backend environment.

## 2. Backend — Render (or Railway / Fly.io)

- **Root Directory**: `backend`
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm start`
- **Required Env Vars**:
  - `PORT=5000`
  - `NODE_ENV=production`
  - `CORS_ORIGINS=https://your-frontend.vercel.app`
  - `JWT_ACCESS_SECRET=<strong-random-64-char-secret>`
  - `JWT_REFRESH_SECRET=<strong-random-64-char-secret>`
  - `DATABASE_URL=<supabase-url>`
  - `EXTERNAL_CRICKET_PROVIDER=none` (or `entitysport` / `sportmonks` / `sportradar`)
  - `EXTERNAL_CRICKET_API_KEY=`

## 3. Frontend — Vercel

- **Root Directory**: `frontend`
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Required Env Vars**:
  - `VITE_API_URL=https://your-backend.onrender.com/api`
  - `VITE_SOCKET_URL=https://your-backend.onrender.com`

## 4. Key REST API Endpoints

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server & DB status |
| `GET` | `/api/home` | Public | Aggregated homepage data |
| `GET` | `/api/matches` | Public | All matches (`?status=LIVE\|UPCOMING\|COMPLETED`) |
| `GET` | `/api/matches/:id` | Public | Full match detail, scorecards, commentary, XI |
| `POST` | `/api/matches/:id/deliveries` | Scorer/Admin | Record ball (idempotent, transactional, Socket.IO) |
| `POST` | `/api/matches/:id/deliveries/undo` | Scorer/Admin | Undo last delivery & replay state |
| `PUT` | `/api/matches/:id/deliveries/:deliveryId` | Scorer/Admin | Edit previous delivery & replay state |
| `GET` | `/api/points-table` | Public | Live ICC-compliant standings + NRR |
| `GET` | `/api/stats` / `/api/records` | Public | Orange Cap, Purple Cap, records |
| `GET` | `/api/external/live` | Public | Licensed external API feed (if configured) |
| `POST` | `/api/auth/login` | Public | JWT access + refresh login |
| `POST` | `/api/contact` | Public | Save contact inquiry |
| `*` | `/api/admin/*` | Admin/Editor | Full CRUD + Audit logs |
