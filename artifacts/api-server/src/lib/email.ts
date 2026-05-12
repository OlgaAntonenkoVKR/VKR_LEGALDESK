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
  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
      <p>Здравствуйте!</p>
      <p>Юрист <strong>${lawyerName}</strong> ответил по вашему вопросу:</p>
      ${messageContent ? `<blockquote style="border-left: 3px solid #1a56db; padding: 12px 16px; background: #f8fafc; border-radius: 0 8px 8px 0; margin: 16px 0;">
        <p style="margin: 0; white-space: pre-wrap;">${messageContent}</p>
      </blockquote>` : ""}
      ${attachment ? `<p>К письму прикреплён файл: <strong>${attachment.fileName}</strong></p>` : ""}
      <p>Для ответа войдите в личный кабинет LegalDesk.</p>
      <p style="color: #666; font-size: 12px;">Это автоматическое сообщение системы LegalDesk.</p>
    </div>
  `;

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
