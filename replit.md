# LegalDesk — Юридический CRM

## Описание

Полноценная CRM-система для юридической консалтинговой компании. Три роли: клиент, юрист, руководитель.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifacts/legal-crm), wouter, TanStack Query, shadcn/ui, recharts
- **Backend**: Express 5 (artifacts/api-server)
- **Auth**: Clerk (Replit-managed)
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec in lib/api-spec/openapi.yaml)
- **Build**: esbuild (CJS bundle)

## Artifacts

- `artifacts/legal-crm` — React+Vite frontend (`/`) — client, lawyer, manager cabinets
- `artifacts/api-server` — Express REST API (`/api`)

## DB Schema (lib/db/src/schema/)

- `users` — пользователи (clerk_id, role: client/lawyer/manager)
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

## User Roles

- **client** — personal cabinet: billing, consultations archive, documents, create requests
- **lawyer** — my clients, my tasks, my consultations, calendar
- **manager** — all clients/employees, tasks, analytics, broadcast, full calendar

## Important Notes

- After codegen, fix `lib/api-zod/src/index.ts` to only export from `./generated/api` (not `./generated/types`) to avoid TS2308 duplicate export errors
- Clerk role stored in `user.publicMetadata.role` — set via Clerk dashboard or admin endpoint
