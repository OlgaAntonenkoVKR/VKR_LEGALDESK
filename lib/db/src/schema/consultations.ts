import { pgTable, text, timestamp, numeric, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { clientsTable } from "./clients";
import { usersTable } from "./users";
import { topicsTable } from "./topics";
import { legalAreaEnum } from "./topics";

export const consultationStatusEnum = pgEnum("consultation_status", ["open", "in_progress", "closed", "archived", "resumed", "cancelled"]);

export const consultationsTable = pgTable("consultations", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  clientId: text("client_id").notNull().references(() => clientsTable.id),
  legalArea: legalAreaEnum("legal_area").notNull(),
  topicId: text("topic_id").references(() => topicsTable.id),
  title: text("title").notNull(),
  status: consultationStatusEnum("status").notNull().default("open"),
  assignedLawyerId: text("assigned_lawyer_id").references(() => usersTable.id),
  hoursSpent: numeric("hours_spent", { precision: 8, scale: 2 }).default("0"),
  dueDate: timestamp("due_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertConsultationSchema = createInsertSchema(consultationsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertConsultation = z.infer<typeof insertConsultationSchema>;
export type ConsultationRow = typeof consultationsTable.$inferSelect;
