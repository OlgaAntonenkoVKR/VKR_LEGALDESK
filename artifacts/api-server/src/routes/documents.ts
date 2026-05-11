import { Router } from "express";
import { db } from "@workspace/db";
import { documentsTable, usersTable } from "@workspace/db";
import { eq, and, ilike, or } from "drizzle-orm";
import { requireAuth } from "../middlewares/authMiddleware";

const router = Router();

router.use(requireAuth);

router.get("/", async (req, res) => {
  let { clientId, consultationId, type, search } = req.query as Record<string, string>;

  if (!clientId) {
    const user = await db.query.usersTable.findFirst({ where: (t, { eq }) => eq(t.id, req.session.userId!) });
    if (user?.role === "client") {
      const client = await db.query.clientsTable.findFirst({ where: (t, { eq }) => eq(t.userId, req.session.userId!) });
      if (client) clientId = client.id;
    }
  }

  const conditions = [];
  if (clientId) conditions.push(eq(documentsTable.clientId, clientId));
  if (consultationId) conditions.push(eq(documentsTable.consultationId, consultationId));
  if (type) conditions.push(eq(documentsTable.type, type as any));
  if (search) conditions.push(or(
    ilike(documentsTable.title, `%${search}%`),
    ilike(documentsTable.fileName, `%${search}%`),
  ));

  const where = conditions.length ? and(...conditions) : undefined;
  const docs = await db.select({
    id: documentsTable.id,
    clientId: documentsTable.clientId,
    consultationId: documentsTable.consultationId,
    title: documentsTable.title,
    type: documentsTable.type,
    fileUrl: documentsTable.fileUrl,
    fileName: documentsTable.fileName,
    fileSize: documentsTable.fileSize,
    uploadedById: documentsTable.uploadedById,
    month: documentsTable.month,
    createdAt: documentsTable.createdAt,
    uploadedByName: usersTable.fullName,
  })
    .from(documentsTable)
    .leftJoin(usersTable, eq(documentsTable.uploadedById, usersTable.id))
    .where(where);

  return res.json(docs);
});

router.post("/", async (req, res) => {

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, req.session.userId!) });
  const { clientId, consultationId, title, type, fileName, fileUrl, month } = req.body;
  const [doc] = await db.insert(documentsTable).values({
    clientId, consultationId, title, type, fileName, fileUrl, month,
    uploadedById: user?.id,
  }).returning();
  return res.status(201).json({ ...doc, uploadedByName: user?.fullName });
});

router.get("/:documentId", async (req, res) => {
  const { documentId } = req.params;
  const [doc] = await db.select({
    id: documentsTable.id,
    clientId: documentsTable.clientId,
    consultationId: documentsTable.consultationId,
    title: documentsTable.title,
    type: documentsTable.type,
    fileUrl: documentsTable.fileUrl,
    fileName: documentsTable.fileName,
    fileSize: documentsTable.fileSize,
    uploadedById: documentsTable.uploadedById,
    month: documentsTable.month,
    createdAt: documentsTable.createdAt,
    uploadedByName: usersTable.fullName,
  })
    .from(documentsTable)
    .leftJoin(usersTable, eq(documentsTable.uploadedById, usersTable.id))
    .where(eq(documentsTable.id, documentId));
  if (!doc) return res.status(404).json({ error: "Not found" });
  return res.json(doc);
});

export default router;
