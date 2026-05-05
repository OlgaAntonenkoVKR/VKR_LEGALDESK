import { pgTable, text, timestamp, numeric, integer, boolean, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { clientsTable } from "./clients";

export const contractsTable = pgTable("contracts", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  clientId: text("client_id").notNull().references(() => clientsTable.id),
  title: text("title").notNull(),
  contractNumber: text("contract_number"),
  hourlyRate: numeric("hourly_rate", { precision: 10, scale: 2 }).notNull(),
  subscriptionHours: integer("subscription_hours"),
  subscriptionAmount: numeric("subscription_amount", { precision: 10, scale: 2 }),
  legalAreas: text("legal_areas").array(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date"),
  isActive: boolean("is_active").default(true).notNull(),
  fileUrl: text("file_url"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertContractSchema = createInsertSchema(contractsTable).omit({ id: true, createdAt: true });
export type InsertContract = z.infer<typeof insertContractSchema>;
export type Contract = typeof contractsTable.$inferSelect;
