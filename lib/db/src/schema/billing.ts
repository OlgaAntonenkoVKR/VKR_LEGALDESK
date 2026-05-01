import { pgTable, text, timestamp, numeric, boolean, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { clientsTable } from "./clients";
import { consultationsTable } from "./consultations";
import { usersTable } from "./users";

export const billingEntriesTable = pgTable("billing_entries", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  clientId: text("client_id").notNull().references(() => clientsTable.id),
  consultationId: text("consultation_id").references(() => consultationsTable.id),
  lawyerId: text("lawyer_id").references(() => usersTable.id),
  description: text("description"),
  hours: numeric("hours", { precision: 8, scale: 2 }).notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  date: date("date").notNull(),
  month: text("month").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const billingPeriodsTable = pgTable("billing_periods", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  clientId: text("client_id").notNull().references(() => clientsTable.id),
  month: text("month").notNull(),
  hoursSpent: numeric("hours_spent", { precision: 8, scale: 2 }).notNull().default("0"),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull().default("0"),
  isClosed: boolean("is_closed").notNull().default(false),
  closingDocumentUrl: text("closing_document_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertBillingEntrySchema = createInsertSchema(billingEntriesTable).omit({ id: true, createdAt: true });
export const insertBillingPeriodSchema = createInsertSchema(billingPeriodsTable).omit({ id: true, createdAt: true });
export type InsertBillingEntry = z.infer<typeof insertBillingEntrySchema>;
export type InsertBillingPeriod = z.infer<typeof insertBillingPeriodSchema>;
export type BillingEntry = typeof billingEntriesTable.$inferSelect;
export type BillingPeriod = typeof billingPeriodsTable.$inferSelect;
