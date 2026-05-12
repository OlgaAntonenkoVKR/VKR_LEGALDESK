import nodemailer from "nodemailer";
import { logger } from "./logger";

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: process.env.IMAP_USER,
    pass: process.env.IMAP_PASSWORD,
  },
});

export async function sendInviteEmail(to: string, fullName: string, role: string, inviteCode: string) {
  const roleLabels: Record<string, string> = {
    client: "клиент",
    lawyer: "юрист",
    manager: "руководитель",
  };
  const roleLabel = roleLabels[role] ?? role;

  const subject = "Приглашение в LegalDesk";
  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #1a1a1a;">Добро пожаловать в LegalDesk!</h2>
      <p>Здравствуйте, <strong>${fullName}</strong>!</p>
      <p>Вас пригласили присоединиться к системе LegalDesk в роли <strong>${roleLabel}</strong>.</p>
      <p>Ваш код приглашения:</p>
      <div style="background: #f4f4f4; padding: 16px 24px; border-radius: 8px; font-size: 28px; font-weight: bold; letter-spacing: 4px; text-align: center; color: #1a1a1a;">
        ${inviteCode}
      </div>
      <p>Перейдите на страницу входа и воспользуйтесь ссылкой «Принять приглашение», чтобы установить пароль.</p>
      <p style="color: #666; font-size: 12px;">Код действителен 48 часов.</p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"LegalDesk" <${process.env.IMAP_USER}>`,
      to,
      subject,
      html,
    });
    logger.info({ to }, "Invite email sent");
  } catch (err) {
    logger.error({ err, to }, "Failed to send invite email");
    throw err;
  }
}

export async function sendPasswordResetEmail(to: string, fullName: string, tempPassword: string) {
  const subject = "Восстановление пароля — LegalDesk";
  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #1a1a1a;">Восстановление пароля</h2>
      <p>Здравствуйте, <strong>${fullName}</strong>!</p>
      <p>Был запрошен сброс пароля для вашей учётной записи в системе LegalDesk.</p>
      <p>Ваш временный пароль:</p>
      <div style="background: #f4f4f4; padding: 16px 24px; border-radius: 8px; font-size: 24px; font-weight: bold; letter-spacing: 4px; text-align: center; color: #1a1a1a;">
        ${tempPassword}
      </div>
      <p>Войдите с этим паролем и сразу установите новый постоянный пароль.</p>
      <p style="color: #666; font-size: 12px;">Если вы не запрашивали сброс пароля, проигнорируйте это письмо.</p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"LegalDesk" <${process.env.IMAP_USER}>`,
      to,
      subject,
      html,
    });
    logger.info({ to }, "Password reset email sent");
  } catch (err) {
    logger.error({ err, to }, "Failed to send password reset email");
    throw err;
  }
}

export async function sendConsultationTakenEmail(
  to: string,
  lawyerName: string,
  dueDate: string,
  consultationTitle: string,
) {
  const subject = `Re: ${consultationTitle}`;
  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
      <p>Здравствуйте!</p>
      <p>Ваш вопрос принят в работу юристом <strong>${lawyerName}</strong>.</p>
      <p>Срок ответа до: <strong>${dueDate}</strong></p>
      <p style="color: #666; font-size: 12px;">Это автоматическое сообщение системы LegalDesk.</p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"LegalDesk" <${process.env.IMAP_USER}>`,
      to,
      subject,
      html,
    });
    logger.info({ to }, "Consultation taken email sent");
  } catch (err) {
    logger.error({ err, to }, "Failed to send consultation taken email");
  }
}

export async function sendLawyerMessageEmail(
  to: string,
  lawyerName: string,
  consultationTitle: string,
  messageContent: string,
  attachment?: { filePath: string; fileName: string },
) {
  const subject = `Re: ${consultationTitle}`;
  const html = `<!DOCTYPE html>
<html lang="ru">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f4f6f8;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f6f8;padding:32px 16px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:680px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
        <tr>
          <td style="background:#1a3a5c;padding:24px 40px;">
            <span style="color:#ffffff;font-family:sans-serif;font-size:22px;font-weight:700;letter-spacing:1px;">LegalDesk</span>
          </td>
        </tr>
        <tr>
          <td style="padding:36px 40px;font-family:sans-serif;color:#1a1a1a;">
            <p style="margin:0 0 16px;font-size:16px;">Здравствуйте!</p>
            <p style="margin:0 0 24px;font-size:16px;">Юрист <strong>${lawyerName}</strong> ответил по вашему вопросу:</p>
            ${messageContent ? `<div style="border-left:4px solid #1a3a5c;padding:16px 20px;background:#f0f4f8;border-radius:0 8px 8px 0;margin:0 0 24px;">
              <p style="margin:0;font-size:15px;line-height:1.6;white-space:pre-wrap;color:#1a1a1a;">${messageContent}</p>
            </div>` : `<p style="margin:0 0 24px;font-size:15px;color:#555;">Ответ направлен.</p>`}
            ${attachment ? `<p style="margin:0 0 24px;font-size:15px;">📎 К письму прикреплён файл: <strong>${attachment.fileName}</strong></p>` : ""}
            <p style="margin:0;font-size:15px;line-height:1.6;color:#333;">Для ответа Вы можете войти в личный кабинет LegalDesk или направить ответное сообщение на это письмо.</p>
          </td>
        </tr>
        <tr>
          <td style="background:#f4f6f8;padding:20px 40px;font-family:sans-serif;font-size:12px;color:#888;border-top:1px solid #e8ecf0;">
            Это автоматическое уведомление системы LegalDesk. Пожалуйста, не отвечайте напрямую на это письмо, если хотите добавить сообщение — войдите в личный кабинет.
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  try {
    await transporter.sendMail({
      from: `"LegalDesk" <${process.env.IMAP_USER}>`,
      to,
      subject,
      html,
      attachments: attachment
        ? [{ filename: attachment.fileName, path: attachment.filePath }]
        : undefined,
    });
    logger.info({ to, consultationTitle, hasAttachment: !!attachment }, "Lawyer message email sent to client");
  } catch (err) {
    logger.error({ err, to }, "Failed to send lawyer message email");
  }
}
