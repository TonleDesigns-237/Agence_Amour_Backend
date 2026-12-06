import nodemailer from "nodemailer";
import fs from "fs";
import path from "path";

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !port || !user || !pass) {
    console.error("❌ ERROR: SMTP credentials are missing in the .env file.");
    throw new Error("Email configuration is incomplete.");
  }

  transporter = nodemailer.createTransport({
    host: host,
    port: port,
    secure: port === 465,
    auth: { user: user, pass: pass },
  });

  return transporter;
}

// Helper to construct attachment arrays
function buildAttachments(filePaths: string[]) {
  return filePaths
    .filter((filePath) => filePath && fs.existsSync(path.resolve(filePath)))
    .map((filePath) => ({
      filename: path.basename(filePath),
      path: path.resolve(filePath),
    }));
}

// ──────────────────────────────────────────────────────────────
// CLIENT-FACING EMAILS
// Always sent TO THE CLIENT. The recipient is the person who
// submitted the form, not staff.
// ──────────────────────────────────────────────────────────────

export async function sendClientConfirmation(
  clientEmail: string,
  clientName: string,
  attachments: string[],
): Promise<void> {
  const transport = getTransporter();
  const fromEmail = process.env.SMTP_USER || "contact@love-agency.com";

  const info = await transport.sendMail({
    from: `"Agence Amour" <${fromEmail}>`,
    to: clientEmail,
    subject: "Your documents and registration confirmation",
    text: `Hello ${clientName},\n\nThank you for registering with Agence Amour. Please find attached your registration PDF and the documents you uploaded for your records.\n\nBest regards,\nThe Agence Amour Team`,
    html: `
      <div style="font-family: Arial, sans-serif; background-color: #f4f4f4; padding: 20px;">
        <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; overflow: hidden; border-top: 8px solid #d41b2b;">
          <div style="padding: 30px; text-align: center; background: #8B0000; color: #FFFFFF;">
            <h1 style="margin: 0; font-size: 28px; color: #d41b2b;">Agence Amour</h1>
            <p style="margin: 5px 0 0; font-size: 14px; color: #D4AF37; letter-spacing: 2px;">YAOUNDE • REPRESENTATIVE OF AGENZIA AMORE</p>
          </div>
          <div style="padding: 30px;">
            <h2 style="color: #333;">Hello ${clientName},</h2>
            <p style="color: #555; line-height: 1.6;">Thank you for registering with <strong>Agence Amour</strong>. Please find attached your registration PDF and the documents you uploaded for your records.</p>
            <p style="color: #555; line-height: 1.6;">Best regards,<br/>The Agence Amour Team</p>
          </div>
          <div style="padding: 15px; text-align: center; background: #0D0D0D; color: #888; font-size: 12px;">
            © 2026 Agence Amour. Confidential Document.
          </div>
        </div>
      </div>
    `,
    attachments: buildAttachments(attachments),
  });

  console.log(
    `✅ Client confirmation sent to ${clientEmail}. ID: ${info.messageId}`,
  );
}

export async function sendRegistrationReviewedEmail(
  clientEmail: string,
  clientName: string,
  clientPhone: string,
): Promise<void> {
  const transport = getTransporter();
  const fromEmail = process.env.SMTP_USER || "contact@love-agency.com";

  const info = await transport.sendMail({
    from: `"Agence Amour" <${fromEmail}>`,
    to: clientEmail,
    subject: "Your registration has been reviewed",
    text: `Hello ${clientName},\n\nYour registration with Agence Amour has been reviewed by our team. We will be in touch shortly with the next steps.\n\nIf you have any questions, please reply to this email.\n\nBest regards,\nThe Agence Amour Team`,
    html: `
      <div style="font-family: Arial, sans-serif; background-color: #f4f4f4; padding: 20px;">
        <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; overflow: hidden; border-top: 8px solid #d41b2b;">
          <div style="padding: 30px; text-align: center; background: #8B0000; color: #FFFFFF;">
            <h1 style="margin: 0; font-size: 28px; color: #d41b2b;">Agence Amour</h1>
            <p style="margin: 5px 0 0; font-size: 14px; color: #D4AF37; letter-spacing: 2px;">YAOUNDE • REPRESENTATIVE OF AGENZIA AMORE</p>
          </div>
          <div style="padding: 30px;">
            <h2 style="color: #333;">Hello ${clientName},</h2>
            <p style="color: #555; line-height: 1.6;">Your registration with <strong>Agence Amour</strong> has been reviewed by our team. We will be in touch shortly with the next steps.</p>
            <p style="color: #555; line-height: 1.6;">If you have any questions, please reply to this email.</p>
            <p style="color: #555; line-height: 1.6;">Best regards,<br/>The Agence Amour Team</p>
          </div>
          <div style="padding: 15px; text-align: center; background: #0D0D0D; color: #888; font-size: 12px;">
            © 2026 Agence Amour. Confidential Document.
          </div>
        </div>
      </div>
    `,
  });

  console.log(
    `✅ Reviewed notification sent to ${clientEmail} (${clientPhone}). ID: ${info.messageId}`,
  );
}

export async function sendAppointmentEmail(
  clientEmail: string,
  clientName: string,
  date: Date,
  time: string,
): Promise<void> {
  const transport = getTransporter();
  const fromEmail = process.env.SMTP_USER || "contact@love-agency.com";

  const dateStr = date.toLocaleDateString("en-GB", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const info = await transport.sendMail({
    from: `"Agence Amour" <${fromEmail}>`,
    to: clientEmail,
    subject: `Your appointment confirmation — ${dateStr} at ${time}`,
    text: `Hello ${clientName},\n\nYour appointment with Agence Amour is confirmed:\n\n📅 Date: ${dateStr}\n⏰ Time: ${time}\n\nPlease arrive 10 minutes early with a valid ID.\n\nBest regards,\nThe Agence Amour Team`,
    html: `
      <div style="font-family: Arial, sans-serif; background-color: #f4f4f4; padding: 20px;">
        <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; overflow: hidden; border-top: 8px solid #d41b2b;">
          <div style="padding: 30px; text-align: center; background: #8B0000; color: #FFFFFF;">
            <h1 style="margin: 0; font-size: 28px; color: #d41b2b;">Agence Amour</h1>
            <p style="margin: 5px 0 0; font-size: 14px; color: #D4AF37; letter-spacing: 2px;">YAOUNDE • REPRESENTATIVE OF AGENZIA AMORE</p>
          </div>
          <div style="padding: 30px;">
            <h2 style="color: #333;">Hello ${clientName},</h2>
            <p style="color: #555; line-height: 1.6;">Your appointment with <strong>Agence Amour</strong> is confirmed:</p>
            <div style="background: #f9f9f9; border-left: 4px solid #d41b2b; padding: 15px; margin: 20px 0;">
              <p style="margin: 5px 0; color: #333;"><strong>📅 Date:</strong> ${dateStr}</p>
              <p style="margin: 5px 0; color: #333;"><strong>⏰ Time:</strong> ${time}</p>
            </div>
            <p style="color: #555; line-height: 1.6;">Please arrive 10 minutes early with a valid ID.</p>
            <p style="color: #555; line-height: 1.6;">Best regards,<br/>The Agence Amour Team</p>
          </div>
          <div style="padding: 15px; text-align: center; background: #0D0D0D; color: #888; font-size: 12px;">
            © 2026 Agence Amour. Confidential Document.
          </div>
        </div>
      </div>
    `,
  });

  console.log(
    `✅ Appointment email sent to ${clientEmail}. ID: ${info.messageId}`,
  );
}

// ──────────────────────────────────────────────────────────────
// STAFF-FACING EMAILS
// Always sent TO A STAFF MAILBOX. The caller decides which one
// (inbox@ for contact forms, registrations@ for registrations).
// ──────────────────────────────────────────────────────────────

export async function sendStaffNotification(
  staffEmail: string,
  subject: string,
  text: string,
  attachments: string[],
): Promise<void> {
  const transport = getTransporter();
  const fromEmail = process.env.SMTP_USER || "contact@love-agency.com";

  if (!staffEmail) {
    console.error("❌ sendStaffNotification called without a recipient.");
    throw new Error("Staff notification recipient is required.");
  }

  const info = await transport.sendMail({
    from: `"Agence Amour System" <${fromEmail}>`,
    to: staffEmail,
    subject: `[STAFF NOTIFICATION] ${subject}`,
    text: text,
    html: `
      <div style="font-family: Arial, sans-serif; background-color: #f4f4f4; padding: 20px;">
        <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; overflow: hidden; border-top: 8px solid #d41b2b;">
          <div style="padding: 30px; text-align: center; background: #8B0000; color: #FFFFFF;">
            <h1 style="margin: 0; font-size: 28px; color: #d41b2b;">Agence Amour</h1>
            <p style="margin: 5px 0 0; font-size: 14px; color: #D4AF37; letter-spacing: 2px;">SYSTEM NOTIFICATION</p>
          </div>
          <div style="padding: 30px;">
            <h2 style="color: #333;">${subject}</h2>
            <p style="color: #555; line-height: 1.6;">${text}</p>
            <p style="color: #555; line-height: 1.6;">Please find the attached PDF and documents for processing.</p>
          </div>
          <div style="padding: 15px; text-align: center; background: #0D0D0D; color: #888; font-size: 12px;">
            © 2026 Agence Amour. Confidential Document.
          </div>
        </div>
      </div>
    `,
    attachments: buildAttachments(attachments),
  });

  console.log(
    `✅ Staff email with PDF & documents sent to ${staffEmail}. ID: ${info.messageId}`,
  );
}
