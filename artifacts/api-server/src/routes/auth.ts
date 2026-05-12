import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, employeesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { sendPasswordResetEmail } from "../lib/email";

const router = Router();

router.post("/login", async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    return res.status(400).json({ error: "Email и пароль обязательны" });
  }

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.email, email.toLowerCase().trim()) });
  if (!user || !user.passwordHash) {
    return res.status(401).json({ error: "Неверный email или пароль" });
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return res.status(401).json({ error: "Неверный email или пароль" });
  }

  req.session.userId = user.id;
  req.session.userRole = user.role;
  req.session.userEmail = user.email;
  req.session.userFullName = user.fullName;

  const mustChangePassword = user.inviteStatus === "must_change";

  return res.json({
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    mustChangePassword,
  });
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    return res.json({ ok: true });
  });
});

router.get("/me", async (req, res) => {
  if (!req.session?.userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, req.session.userId) });
  if (!user) {
    req.session.destroy(() => {});
    return res.status(401).json({ error: "Unauthorized" });
  }

  return res.json({
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    mustChangePassword: user.inviteStatus === "must_change",
  });
});

router.post("/forgot-password", async (req, res) => {
  const { email } = req.body as { email?: string };
  if (!email) {
    return res.status(400).json({ error: "Email обязателен" });
  }

  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.email, email.toLowerCase().trim()),
  });
  if (!user) {
    return res.status(404).json({ error: "Пользователь не найден" });
  }

  const tempPassword = Math.random().toString(36).slice(2, 6).toUpperCase() +
    Math.random().toString(36).slice(2, 6).toUpperCase();

  const passwordHash = await bcrypt.hash(tempPassword, 12);
  await db.update(usersTable)
    .set({ passwordHash, inviteStatus: "must_change" })
    .where(eq(usersTable.id, user.id));

  try {
    await sendPasswordResetEmail(user.email, user.fullName, tempPassword);
  } catch {
    return res.json({ ok: true, tempPassword });
  }

  return res.json({ ok: true });
});

router.post("/change-password", async (req, res) => {
  if (!req.session?.userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const { newPassword } = req.body as { newPassword?: string };
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: "Пароль должен содержать минимум 6 символов" });
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await db.update(usersTable)
    .set({ passwordHash, inviteStatus: "active" })
    .where(eq(usersTable.id, req.session.userId));

  return res.json({ ok: true });
});

router.post("/accept-invite", async (req, res) => {
  const { email, code, password } = req.body as { email?: string; code?: string; password?: string };
  if (!email || !code || !password) {
    return res.status(400).json({ error: "Email, код и пароль обязательны" });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: "Пароль должен содержать минимум 6 символов" });
  }

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.email, email.toLowerCase().trim()) });
  if (!user || user.inviteCode !== code) {
    return res.status(400).json({ error: "Неверный код приглашения" });
  }
  if (user.inviteCodeExpiresAt && user.inviteCodeExpiresAt < new Date()) {
    return res.status(400).json({ error: "Код приглашения истёк" });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await db.update(usersTable)
    .set({ passwordHash, inviteCode: null, inviteCodeExpiresAt: null, inviteStatus: "active" })
    .where(eq(usersTable.id, user.id));

  if (user.role === "lawyer") {
    const existing = await db.select({ id: employeesTable.id })
      .from(employeesTable)
      .where(eq(employeesTable.userId, user.id))
      .limit(1);
    if (!existing.length) {
      await db.insert(employeesTable).values({
        userId: user.id,
        specializations: [],
      });
    }
  }

  return res.json({ ok: true });
});

export default router;
