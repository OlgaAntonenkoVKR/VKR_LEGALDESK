import { pgTable, text, timestamp, integer, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { consultationsTable } from "./consultations";
import { usersTable } from "./users";

export const messageSourceEnum = pgEnum("message_source", ["web", "email", "system"]);

export const consultationMessagesTable = pgTable("consultation_messages", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  consultationId: text("consultation_id").notNull().references(() => consultationsTable.id),
  authorId: text("author_id").references(() => usersTable.id),
  authorName: text("author_name").notNull(),
  authorRole: text("author_role").notNull(),
  content: text("content").notNull(),
  source: messageSourceEnum("source").notNull().default("web"),
  fileUrl: text("file_url"),
  fileName: text("file_name"),
  fileSize: integer("file_size"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertMessageSchema = createInsertSchema(consultationMessagesTable).omit({ id: true, createdAt: true });
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof consultationMessagesTable.$inferSelect;
