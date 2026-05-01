import { pgTable, text, timestamp, integer, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { clientsTable } from "./clients";
import { consultationsTable } from "./consultations";
import { usersTable } from "./users";

export const documentTypeEnum = pgEnum("document_type", ["incoming", "outgoing", "closing", "contract", "other"]);

export const documentsTable = pgTable("documents", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  clientId: text("client_id").notNull().references(() => clientsTable.id),
  consultationId: text("consultation_id").references(() => consultationsTable.id),
  title: text("title").notNull(),
  type: documentTypeEnum("type").notNull().default("other"),
  fileUrl: text("file_url"),
  fileName: text("file_name").notNull(),
  fileSize: integer("file_size"),
  uploadedById: text("uploaded_by_id").references(() => usersTable.id),
  month: text("month"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertDocumentSchema = createInsertSchema(documentsTable).omit({ id: true, createdAt: true });
export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type Document = typeof documentsTable.$inferSelect;
