# MentorLagbe API

Express 5 + MongoDB + BetterAuth + JWT + Stripe API for the **MentorLagbe** tuition and mentorship marketplace.

The Next.js client in `../mentorlagbe-client` proxies `/api/*` to this server, so the browser and API always share an origin and BetterAuth cookies work without CORS configuration.

## Stack

- **Express 5** on Node 20+
- **MongoDB** (driver only, no ODM) with a cached client
- **BetterAuth** with the MongoDB adapter, custom collection names and extra user fields
- **JWT** (HS256, 7 days) issued from the BetterAuth session for API authorization
- **Stripe** Checkout for Pro plans, with a demo fallback when no key is configured
- **ImgBB** uploads, with a local `uploads/` fallback in demo mode
- **Zod** validation and typed `ApiError` handling

## Quick start

```bash
cd mentorlagbe-server
cp .env.example .env      # then fill MONGODB_URI and the secrets
npm install
npm run seed              # demo accounts, tuitions, applications and payments
npm run dev               # http://localhost:5000
```

Health check: `GET http://localhost:5000/api/health`

## Environment

| Variable | Purpose |
| --- | --- |
| `PORT` | API port (default `5000`) |
| `CLIENT_URL` | Allowed browser origin, used for Stripe redirects |
| `BETTER_AUTH_URL` | Origin BetterAuth treats as trusted (the client origin, because of the proxy) |
| `SERVER_URL` | Public origin used to build upload URLs |
| `MONGODB_URI` | MongoDB connection string (Atlas or local) |
| `DB_NAME` | Database name (default `mentorlagbedb`) |
| `BETTER_AUTH_SECRET` | BetterAuth signing secret |
| `JWT_SECRET` | Secret used to sign API tokens |
| `STRIPE_SECRET_KEY` | Optional — blank enables demo checkout |
| `STRIPE_WEBHOOK_SECRET` | Optional — required only for real webhooks |
| `IMGBB_API_KEY` | Optional — blank stores uploads locally |

## Data model

Exactly four domain collections, plus the BetterAuth session tables:

- `users` — BetterAuth user fields + `role`, `plan`, `phone`, `bio`, `bookmarks[]`
- `tuitions` — tutor posts with approval status, banner and fee
- `applications` — one per student/tuition pair, with embedded `review`
- `payments` — one row per successful Stripe or demo checkout

## API overview

### Auth

| Method | Route | Notes |
| --- | --- | --- |
| `*` | `/api/auth/*` | BetterAuth handler (email/password) |
| `GET` | `/api/auth/token` | Exchanges the BetterAuth session for a 7-day JWT |

JWT payload: `{ sub, email, name, role, plan }`.

### Tuitions

| Method | Route | Access |
| --- | --- | --- |
| `GET` | `/api/tuitions` | Public — search, filters, sort, pagination |
| `GET` | `/api/tuitions/featured` | Public — six newest approved posts |
| `GET` | `/api/tuitions/facets` | Public — distinct subjects and class levels |
| `GET` | `/api/tuitions/mine` | Tutor |
| `GET` | `/api/tuitions/:id` | Public (owner/admin can see unapproved) |
| `POST` | `/api/tuitions` | Tutor — free accounts limited to 2 posts |
| `PATCH` | `/api/tuitions/:id` | Tutor owner — sends back to approval |
| `PATCH` | `/api/tuitions/:id/status` | Tutor owner — pause / reopen |
| `DELETE` | `/api/tuitions/:id` | Tutor owner |

### Applications

| Method | Route | Access |
| --- | --- | --- |
| `POST` | `/api/applications` | Student — duplicate applications return `409` |
| `GET` | `/api/applications/mine` | Student |
| `GET` | `/api/applications/received` | Tutor |
| `PATCH` | `/api/applications/:id/status` | Tutor owner — accept / reject |
| `POST` | `/api/applications/:id/review` | Student — only after acceptance |
| `DELETE` | `/api/applications/:id` | Student — only while pending |

### Users, payments, admin, stats

| Method | Route | Access |
| --- | --- | --- |
| `GET/PATCH` | `/api/users/me` | Any signed-in user |
| `GET` | `/api/users/me/bookmarks` | Student |
| `POST` | `/api/users/me/bookmarks/:tuitionId` | Student — toggles, free limit 5 |
| `GET` | `/api/payments/config` | Public — plans + demo flag |
| `POST` | `/api/payments/checkout` | Student/tutor Pro plan |
| `POST` | `/api/payments/demo-complete` | Demo mode only |
| `GET` | `/api/payments/verify-session` | Stripe session verification |
| `GET` | `/api/payments/mine` | Any signed-in user |
| `POST` | `/api/stripe/webhook` | Stripe (raw body) |
| `POST` | `/api/uploads` | Any signed-in user — ImgBB or local |
| `GET` | `/api/admin/users` | Admin — search, role filter, pagination |
| `PATCH` | `/api/admin/users/:id/role` | Admin |
| `GET` | `/api/admin/tuitions` | Admin — status filter |
| `PATCH` | `/api/admin/tuitions/:id/approval` | Admin |
| `GET` | `/api/admin/payments` | Admin |
| `GET` | `/api/stats/student` | Student |
| `GET` | `/api/stats/tutor` | Tutor |
| `GET` | `/api/stats/admin` | Admin |

## Demo accounts

`npm run seed` wipes the four domain collections and creates:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@mentorlagbe.com` | `Admin@12345` |
| Tutor | `ayesha.rahman@mentorlagbe.com` | `Password@123` |
| Student | `maliha.chowdhury@example.com` | `Password@123` |

Tutors: `ayesha.rahman`, `ravi.menon`, `priya.nair`, `daniel.whitfield`, `hana.kim`, `sofia.martinez` (all `@mentorlagbe.com`). Students: `tanvir.ahmed`, `nusrat.jahan`, `farhan.kabir`, `maliha.chowdhury` (all `@example.com`).

## Demo mode

- **Payments** — with an empty `STRIPE_SECRET_KEY`, `POST /api/payments/checkout` returns a local `/payment/success?demo=1&plan=...` URL. `POST /api/payments/demo-complete` records the payment and flips `plan` to `pro`.
- **Uploads** — with an empty `IMGBB_API_KEY`, images are written to `uploads/` and served from `/uploads/<file>`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start with `tsx watch` |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled server |
| `npm run seed` | Reset and seed demo data |
| `npm run typecheck` | `tsc --noEmit` |
