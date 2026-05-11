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
- `clients` — клиенты (company, email, assigned lawyer, position)
- `employees` — юристы (user_id, specializations)
- `contracts` — договоры (hourly_rate, subscription_hours, contractNumber, legalAreas[], subscriptionAmount)
- `topics` — темы консультаций (legal_area)
- `consultations` — консультации (legal_area, topic, status, hours_spent, **due_date**, **resumed** status)
- `consultation_messages` — история переписки (authorRole, source: web/system)
- `documents` — документы (incoming/outgoing/closing/contract)
- `tasks` — задачи (status, priority, due_date, consultationId)
- `billing_entries` — записи биллинга (hours, amount, month, description, consultationId)
- `billing_periods` — закрытые периоды
- `calendar_events` — события календаря

## Shared UI Components

- `src/components/clients/ClientsListPage.tsx` — shared clients list (props: linkPrefix, showAddButton, title)
- `src/components/clients/ClientDetailPage.tsx` — shared client detail (props: readOnly, backHref)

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

- **admin** — `/admin` — управление пользователями, отправка приглашений, удаление пользователей
- **client** — personal cabinet: billing, consultations archive, documents, create requests
- **lawyer** — clients (read-only, shared component), tasks, consultations kanban, calendar
- **manager** — all clients/employees (no add-lawyer button), tasks, analytics, broadcast, full calendar

## Consultation Flow (Lawyer)

1. Lawyer sees kanban board: Новые (open/resumed) / В работе (in_progress) / Завершённые (closed)
2. Opens card → sees "Взять в работу" checkbox + due_date field
3. On confirm: status→in_progress, task created, email sent to client
4. Lawyer writes reply → billing popup (service name + hours/minutes OR "not billable")
5. Billing entry auto-added to client's billing
6. If client writes in closed consultation → status becomes "resumed"

## API Endpoints (Consultations)

- `POST /api/consultations/:id/take-to-work` — take consultation, body: `{dueDate}`
- `POST /api/consultations/:id/billing` — add billing entry, body: `{description, hours, minutes, notBillable}`
- `POST /api/consultations/:id/messages` — if client sends in closed → status=resumed

## File Attachments in Chat

- Upload endpoint: `POST /api/upload` (multer, 20 MB limit) → returns `{fileUrl, fileName, fileSize}`
- Files stored in `artifacts/api-server/uploads/`, served at `/api/uploads/:filename`
- `consultation_messages` has `file_url`, `file_name`, `file_size` columns
- File messages auto-saved to `documents` table: client uploads → type=`incoming`, lawyer/manager → type=`outgoing`
- ClientDetailPage documents tab: two sub-tabs "От клиента" / "От юристов"

## Important Notes

- After codegen, fix `lib/api-zod/src/index.ts` to only export from `./generated/api` (not `./generated/types`) to avoid TS2308 duplicate export errors
- Session middleware declared in `artifacts/api-server/src/app.ts` — SESSION_SECRET env var required
- Email invite codes sent via Gmail SMTP (IMAP_USER/IMAP_PASSWORD). If email fails, inviteCode is returned in API response
- Admin can reset any user's password: PUT /api/admin/users/:id/reset-password
- Admin can delete users: DELETE /api/admin/users/:id

## Gotchas

- MemoryStore sessions are lost on server restart (users must log in again)
- `clerk_id` column still exists in DB but is nullable — legacy, not used
- Pre-existing TypeScript type mismatches in client/billing, client/consultation-detail, client/documents pages — unrelated, leave as-is
- Manager cannot add lawyers (button removed) — only admin can invite lawyers
- Lawyer Bertskill (e.wagner.v@gmail.com) deleted from DB and all panels
