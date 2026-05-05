import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/authMiddleware";

const router = Router();

router.get("/me", requireAuth, async (req, res) => {
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, req.session.userId!) });
  if (!user) return res.status(404).json({ error: "Not found" });
  return res.json({
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
  });
});

router.put("/me", requireAuth, async (req, res) => {
  const { fullName, phone } = req.body;
  const [updated] = await db.update(usersTable)
    .set({ fullName, phone })
    .where(eq(usersTable.id, req.session.userId!))
    .returning();
  return res.json({
    id: updated.id,
    email: updated.email,
    fullName: updated.fullName,
    role: updated.role,
    phone: updated.phone,
  });
});

export default router;
