# Fin Backend (Express + PostgreSQL + Prisma)

Node.js backend scaffold for authentication (JWT + OTP) and payment-related storage flows (virtual cards, IDs, STC pay intent support).

## Tech Stack
- Express.js
- PostgreSQL
- Prisma ORM
- JWT auth
- OTP flow (email or console fallback)
- No paid services required

## Quick Start
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment file and fill secrets:
   ```bash
   copy .env.example .env
   ```
3. Generate Prisma client:
   ```bash
   npm run prisma:generate
   ```
4. Run migrations once your Postgres is ready:
   ```bash
   npm run prisma:migrate:dev -- --name init
   ```
5. Start server:
   ```bash
   npm run dev
   ```

## Notes
- This scaffold does not store CVV.
- Card numbers and document IDs are encrypted before storing.
- OTP delivery uses SMTP if configured, otherwise logs OTP in server console.
- `SHOW_OTP_IN_RESPONSE` can be enabled locally only.

## Core Endpoints
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/verify-otp`
- `POST /api/v1/auth/resend-otp`
- `GET /api/v1/users/me`
- `POST /api/v1/payments/cards`
- `GET /api/v1/payments/cards`
- `DELETE /api/v1/payments/cards/:cardId`
- `POST /api/v1/payments/identities`
- `GET /api/v1/payments/identities`
- `POST /api/v1/payments/intents`
- `PATCH /api/v1/payments/intents/:paymentIntentId/status`
