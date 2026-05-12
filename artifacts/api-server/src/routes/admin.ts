import { Router } from "express";
import { db } from "@workspace/db";
import {
  usersTable, clientsTable, employeesTable,
  billingEntriesTable, calendarEventsTable, consultationsTable,
  tasksTable, taskCommentsTable, documentsTable, consultationMessagesTable,
} from "@workspace/db";
import { eq, ne } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { requireRole } from "../middlewares/authMiddleware";
import { sendInviteEmail } from "../lib/email";

const router = Router();

router.use(requireRole("admin"));

router.get("/users", async (req, res) => {
  const users = await db.select({
    id: usersTable.id,
    email: usersTable.email,
    fullName: usersTable.fullName,
    role: usersTable.role,
    phone: usersTable.phone,
    inviteStatus: usersTable.inviteStatus,
    createdAt: usersTable.createdAt,
  }).from(usersTable).where(ne(usersTable.role, "admin"));

  return res.json(users);
});

router.post("/users/invite", async (req, res) => {
  const { email, fullName, role, companyName, position } = req.body as {
    email?: string;
    fullName?: string;
    role?: string;
    companyName?: string;
    position?: string;
  };

  if (!email || !fullName || !role) {
    return res.status(400).json({ error: "Email, имя и роль обязательны" });
  }
  if (role === "client" && !companyName) {
    return res.status(400).json({ error: "Для клиента обязательно название компании" });
  }

  const allowedRoles = ["client", "lawyer", "manager"];
  if (!allowedRoles.includes(role)) {
    return res.status(400).json({ error: "Недопустимая роль" });
  }

  const existing = await db.query.usersTable.findFirst({ where: eq(usersTable.email, email.toLowerCase().trim()) });
  if (existing) {
    return res.status(409).json({ error: "Пользователь с таким email уже существует" });
  }

  const inviteCode = Math.random().toString(36).slice(2, 8).toUpperCase();
  const inviteCodeExpiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

  const [user] = await db.insert(usersTable).values({
    email: email.toLowerCase().trim(),
    fullName,
    role: role as any,
    inviteCode,
    inviteCodeExpiresAt,
    inviteStatus: "pending",
  }).returning();

  if (role === "client") {
    await db.insert(clientsTable).values({
      companyName: companyName!,
      contactPerson: fullName,
      email: email.toLowerCase().trim(),
      userId: user.id,
      ...(position ? { position } : {}),
    } as any);
  }

  try {
    await sendInviteEmail(user.email, user.fullName, user.role, inviteCode);
  } catch {
    req.log?.warn({ email }, "Email sending failed, invite code returned in response");
  }

  return res.status(201).json({ id: user.id, email: user.email, fullName: user.fullName, role: user.role, inviteCode });
});

router.put("/users/:userId/reset-password", async (req, res) => {
  const { userId } = req.params;
  const { password } = req.body as { password?: string };
  if (!password || password.length < 6) {
    return res.status(400).json({ error: "Пароль должен содержать минимум 6 символов" });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const [updated] = await db.update(usersTable)
    .set({ passwordHash })
    .where(eq(usersTable.id, userId))
    .returning({ id: usersTable.id });

  if (!updated) return res.status(404).json({ error: "Not found" });
  return res.json({ ok: true });
});

router.delete("/users/:userId", async (req, res) => {
  const { userId } = req.params;

  await db.update(billingEntriesTable).set({ lawyerId: null }).where(eq(billingEntriesTable.lawyerId, userId));
  await db.update(calendarEventsTable).set({ assignedToId: null }).where(eq(calendarEventsTable.assignedToId, userId));
  await db.update(calendarEventsTable).set({ createdById: null }).where(eq(calendarEventsTable.createdById, userId));
  await db.update(consultationsTable).set({ assignedLawyerId: null }).where(eq(consultationsTable.assignedLawyerId, userId));
  await db.update(clientsTable).set({ assignedLawyerId: null }).where(eq(clientsTable.assignedLawyerId, userId));
  await db.update(clientsTable).set({ userId: null }).where(eq(clientsTable.userId, userId));
  await db.update(tasksTable).set({ assignedToId: null }).where(eq(tasksTable.assignedToId, userId));
  await db.update(tasksTable).set({ createdById: null }).where(eq(tasksTable.createdById, userId));
  await db.update(taskCommentsTable).set({ authorId: null }).where(eq(taskCommentsTable.authorId, userId));
  await db.update(documentsTable).set({ uploadedById: null }).where(eq(documentsTable.uploadedById, userId));
  await db.update(consultationMessagesTable).set({ authorId: null }).where(eq(consultationMessagesTable.authorId, userId));
  await db.delete(employeesTable).where(eq(employeesTable.userId, userId));
  await db.delete(usersTable).where(eq(usersTable.id, userId));

  return res.status(204).send();
});

export default router;
