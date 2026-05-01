import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getAuth } from "@clerk/express";

const router = Router();

router.get("/me", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  let user = await db.query.usersTable.findFirst({ where: eq(usersTable.clerkId, clerkId) });

  if (!user) {
    const clerkUser = (req as any).auth?.sessionClaims;
    const email = (req as any).auth?.sessionClaims?.email || "";
    const fullName = (req as any).auth?.sessionClaims?.name || email;
    const [created] = await db.insert(usersTable).values({
      clerkId,
      email,
      fullName,
      role: "client",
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

export default router;
