import { Router } from "express";
import { db } from "@workspace/db";
import { clientsTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import { requireAuth } from "../middlewares/authMiddleware";
import nodemailer from "nodemailer";
import { logger } from "../lib/logger";
import multer from "multer";
import path from "path";

const router = Router();
router.use(requireAuth);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: process.env.IMAP_USER,
    pass: process.env.IMAP_PASSWORD,
  },
});

router.post("/broadcast", upload.single("attachment"), async (req, res) => {
  const { subject, message } = req.body;
  const clientIds: string[] = req.body.clientIds
    ? (typeof req.body.clientIds === "string" ? JSON.parse(req.body.clientIds) : req.body.clientIds)
    : [];

  if (!subject || !message) {
    return res.status(400).json({ error: "subject and message required" });
  }

  let recipients: { email: string; companyName: string }[] = [];
  if (clientIds.length > 0) {
    const rows = await db.select({ email: clientsTable.email, companyName: clientsTable.companyName })
      .from(clientsTable)
      .where(inArray(clientsTable.id, clientIds));
    recipients = rows.filter(r => r.email);
  } else {
    const rows = await db.select({ email: clientsTable.email, companyName: clientsTable.companyName })
      .from(clientsTable);
    recipients = rows.filter(r => r.email);
  }

  const attachments = req.file
    ? [{
        filename: req.file.originalname,
        content: req.file.buffer,
        contentType: req.file.mimetype,
      }]
    : [];

  let sent = 0;
  let failed = 0;

  await Promise.all(
    recipients.map(async (r) => {
      try {
        await transporter.sendMail({
          from: `"LegalDesk" <${process.env.IMAP_USER}>`,
          to: r.email,
          subject,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #1a1a1a;">${subject}</h2>
              <p>Здравствуйте, <strong>${r.companyName || r.email}</strong>!</p>
              <div style="white-space: pre-wrap; line-height: 1.6;">${message.replace(/\n/g, "<br>")}</div>
              <hr style="margin-top: 32px; border: none; border-top: 1px solid #eee;">
              <p style="color: #999; font-size: 12px;">LegalDesk — юридический кабинет</p>
            </div>
          `,
          attachments,
        });
        sent++;
      } catch (err) {
        logger.error({ err, to: r.email }, "Broadcast email failed");
        failed++;
      }
    })
  );

  logger.info({ subject, sent, failed }, "Broadcast finished");
  return res.json({ sent, failed });
});

export default router;
