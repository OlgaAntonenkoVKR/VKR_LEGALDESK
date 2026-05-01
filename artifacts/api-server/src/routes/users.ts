import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getAuth, clerkClient } from "@clerk/express";

const router = Router();

router.get("/me", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  let user = await db.query.usersTable.findFirst({ where: eq(usersTable.clerkId, clerkId) });

  if (!user) {
    const claims = (req as any).auth?.sessionClaims ?? {};
    const email = claims.email || "";
    const fullName = claims.name || email;
    const role = (claims.metadata?.role as string) || "client";
    const [created] = await db.insert(usersTable).values({
      clerkId,
      email,
      fullName,
      role: role as any,
    }).returning();
    user = created;
  }

  return res.json(user);
});

router.put("/me", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const { fullName, phone } = req.body;
  const [updated] = await db.update(usersTable)
    .set({ fullName, phone })
    .where(eq(usersTable.clerkId, clerkId))
    .returning();

  return res.json(updated);
});

router.post("/me/role", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const { role } = req.body as { role?: string };
  const allowed = ["client", "lawyer", "manager"];
  if (!role || !allowed.includes(role)) {
    return res.status(400).json({ error: "Недопустимая роль. Допустимые значения: client, lawyer, manager" });
  }

  let user = await db.query.usersTable.findFirst({ where: eq(usersTable.clerkId, clerkId) });
  if (user?.role) {
    return res.status(403).json({ error: "Роль уже назначена и не может быть изменена" });
  }

  await (clerkClient as any).users.updateUserMetadata(clerkId, {
    publicMetadata: { role },
  });

  if (!user) {
    const claims = (req as any).auth?.sessionClaims ?? {};
    const email = claims.email || "";
    const fullName = claims.name || email;
    const [created] = await db.insert(usersTable).values({
      clerkId,
      email,
      fullName,
      role: role as any,
    }).returning();
    user = created;
  } else {
    const [updated] = await db.update(usersTable)
      .set({ role: role as any })
      .where(eq(usersTable.clerkId, clerkId))
      .returning();
    user = updated;
  }

  return res.json({ success: true, user });
});

export default router;
