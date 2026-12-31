# Zyra — WorkTrack HRMS Portal

Full-stack **HRMS & Work Portal** built with **React + Vite (JavaScript)**, **Node.js + Express (JavaScript)**, and **PostgreSQL (Prisma ORM)** — responsive for both desktop and mobile.

---

## Tech Stack
- **Frontend (`client/`):** React 19, Vite, `react-router-dom`, `lucide-react`, `xlsx`, CSS Design Tokens (`src/theme/tokens.css`)
- **Backend (`server/`):** Node.js, Express, Prisma ORM, PostgreSQL, JWT (`jsonwebtoken`), `bcryptjs`, `multer`, `xlsx`

---

## 3-Member Team Ownership & Git Workflow

Each team member owns one portal folder to avoid merge conflicts:

| Member | Role / Portal | Frontend Folder | Backend Module |
| :--- | :--- | :--- | :--- |
| **Dev 1** | User / Employee | `client/src/portals/user/` | `server/src/modules/user/` |
| **Dev 2** | HR | `client/src/portals/hr/` | `server/src/modules/hr/` |
| **Dev 3** | Admin / MD | `client/src/portals/admin/` | `server/src/modules/admin/` |

### Strict Architecture Rules
1. **No raw hex colors inside pages/components:** Define/edit colors once in `client/src/theme/tokens.css` (e.g. `--red`, `--brand`) and use `var(--red)`.
2. **No hardcoded hosts or ports:** Edit URLs only in `.env` (`client/src/config/env.js` and `server/src/config/env.js`).
3. **All dummy/demo data lives in `seed/`:** `client/src/seed/` (frontend demo mode) and `server/src/seed/seedData.js` (PostgreSQL seed).
4. **Shared calculations live in `utils/`:** Payroll (`salary / 26 * payableDays`), employment status, date formatters, and Excel parsers are never duplicated inside pages.

### Git Branches
- `main` — stable production code
- `dev` — shared integration branch (raise PRs here)
- `feat/user-*`, `feat/hr-*`, `feat/admin-*` — branch off `dev`

---

## Quick Start

### Option A: Run Everything With Docker (Recommended)
Runs PostgreSQL, the Express API, and the React/Vite frontend together with automatic schema setup and initial seed:
```bash
docker compose up --build
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/health`
- PostgreSQL data persists in the `postgres_data` Docker volume.

### Option B: Run Manually Without Docker

#### 1. Backend (`server/`)
```bash
cd server
cp .env.example .env
# Update DATABASE_URL in server/.env with your PostgreSQL credentials
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run seed
npm run dev
```

### 2. Frontend (`client/`)
```bash
cd client
cp .env.example .env
npm install
npm run dev
```

> **Note:** Out of the box, the frontend runs in **Demo / Hybrid mode** (`VITE_DATA_MODE=demo` or `api`) using `client/src/seed/` so your team can test all 3 portals and the Landing Page immediately, even before setting up a local PostgreSQL database. Switch `VITE_DATA_MODE=api` in `client/.env` once your PostgreSQL server is running.
