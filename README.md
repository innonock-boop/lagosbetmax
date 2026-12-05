# LagosBetMax Platform

A deployable sportsbook application core. This is not a static mockup: it includes a Node.js API, SQLite persistence, password-hashed accounts, role-based Admin Mkuu access, event/market/odds administration, customer bet-slip saving, and a responsive PWA-style frontend.

## Intentionally not included
No deposits, withdrawals, wallet balances, stake-taking, real-money bet acceptance, payout or gambling settlement. Those must be integrated only after the required licences, legal review and approved payment/wagering providers are in place.

## Requirements
- Node.js 20+
- A host that supports a persistent disk/volume (SQLite database is stored in `data/`)
- HTTPS in production

## Run locally
1. Copy `.env.example` to `.env`.
2. Set `JWT_SECRET` to a random secret of 32+ characters.
3. Set a strong `ADMIN_EMAIL` and `ADMIN_PASSWORD` (14+ characters).
4. Install and initialise:
   ```bash
   npm install
   npm run admin
   npm start
   ```
5. Open `http://localhost:3000`.

The first start creates sample fixture records so you can verify the system. Replace them with verified fixtures and odds from a licensed sports-data provider before public operation.

## Admin access
Run `npm run admin` after setting credentials. The Admin Mkuu account is the only account with administrative privileges by default. Do not share the admin credentials. User registration cannot assign the admin role.

## API overview
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/events`
- `POST /api/betslips` (saves selections only; no stake or wager)
- `GET /api/admin/summary` (admin)
- `POST /api/admin/events` (admin)
- `PATCH /api/admin/events/:id` (admin)
- `DELETE /api/admin/events/:id` (admin)
- `POST /api/admin/events/:id/markets` (admin)
- `PATCH /api/admin/selections/:id` (admin)
- `GET /api/admin/users` (admin)

## Production checklist
- Deploy to a Node.js host with persistent storage; a static-only host such as a basic static site deployment is insufficient for this backend.
- Configure HTTPS, backups, monitoring, rate limits and secure environment variables.
- Add a real sports-data provider adapter and validate data rights, schedules and odds freshness.
- Complete licensing and legal review before enabling any real-money functionality.
- Integrate only approved payment and wagering providers after authorisation.
- Arrange independent security testing and operational support.
