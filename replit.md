# LegalDesk — Юридический CRM

## Описание

Полноценная CRM-система для юридической консалтинговой компании. Четыре роли: admin, клиент, юрист, руководитель.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifacts/legal-crm), wouter, TanStack Query, shadcn/ui, recharts
- **Backend**: Express 5 (artifacts/api-server)
- **Auth**: Собственная session-based авторизация (express-session + bcryptjs)
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec in lib/api-spec/openapi.yaml)
- **Build**: esbuild (CJS bundle)
- **Email**: nodemailer (Gmail SMTP через IMAP_USER/IMAP_PASSWORD)

## Artifacts

- `artifacts/legal-crm` — React+Vite frontend (`/`) — client, lawyer, manager, admin cabinets
- `artifacts/api-server` — Express REST API (`/api`)

## DB Schema (lib/db/src/schema/)

- `users` — пользователи (role: admin/client/lawyer/manager, passwordHash, inviteCode, inviteCodeExpiresAt, inviteStatus)
- `clients` — клиенты (company, email, assigned lawyer)
- `employees` — юристы (user_id, specializations)
- `contracts` — договоры (hourly_rate, subscription_hours)
- `topics` — темы консультаций (legal_area)
- `consultations` — консультации (legal_area, topic, status, hours_spent)
- `consultation_messages` — история переписки
- `documents` — документы (incoming/outgoing/closing/contract)
- `tasks` — задачи (status, priority, due_date)
- `billing_entries` — записи биллинга (hours, amount, month)
- `billing_periods` — закрытые периоды
- `calendar_events` — события календаря

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## Auth Flow

- **Login**: POST /api/auth/login → session cookie
- **Logout**: POST /api/auth/logout
- **Current user**: GET /api/auth/me
- **Accept invite**: POST /api/auth/accept-invite (email + code + password)
- **Admin invite user**: POST /api/admin/users/invite (email + fullName + role)
- **Initial admin**: `admin@legaldesk.ru` / `admin`
- Session stored in memory (MemoryStore) — resets on server restart

## User Roles

- **admin** — `/admin` — управление пользователями, отправка приглашений
- **client** — personal cabinet: billing, consultations archive, documents, create requests
- **lawyer** — my clients, my tasks, my consultations, calendar
- **manager** — all clients/employees, tasks, analytics, broadcast, full calendar

## Recent Changes (May 2026)

- **Admin invite clients**: when role=client, form shows companyName + contact person + position; client record auto-created in `clients` table
- **Employee auto-register**: lawyer accepts invite → employee record auto-created in `employees` table
- **Manager clients list**: shows lawyer + contract number/date (no contactPerson)
- **Client detail page**: inline company name edit (pencil icon), separate Details card edit, updated summary (activeTasks, doneTasks, billingAmount) with period filter (month/quarter/half/year/custom), Contract card with PDF print, removed "Договоры" tab
- **Summary API**: `/api/clients/:id/summary?period=quarter` supports period filtering
- **Contract API**: `PUT /api/clients/:id/contract` upserts the active contract
- **DB additions**: `clients.position`, `contracts.contractNumber`, `contracts.legalAreas`, `contracts.subscriptionAmount`

## Important Notes

- After codegen, fix `lib/api-zod/src/index.ts` to only export from `./generated/api` (not `./generated/types`) to avoid TS2308 duplicate export errors
- Session middleware declared in `artifacts/api-server/src/app.ts` — SESSION_SECRET env var required
- Email invite codes sent via Gmail SMTP (IMAP_USER/IMAP_PASSWORD). If email fails, inviteCode is returned in API response
- Admin can reset any user's password: PUT /api/admin/users/:id/reset-password

## Gotchas

- MemoryStore sessions are lost on server restart (users must log in again)
- `clerk_id` column still exists in DB but is nullable — legacy, not used
- Pre-existing TypeScript type mismatches in client/manager pages (items, totalHours, etc.) are unrelated to auth
