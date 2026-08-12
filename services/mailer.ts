import nodemailer from "nodemailer";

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
    auth: {
      user: user,
      pass: pass,
    },
  });

  console.log(`✅ Professional Email Transporter initialized for ${user}`);
  return transporter;
}

export async function sendConfirmationEmail(
  to: string,
  name: string,
): Promise<void> {
  const transport = getTransporter();
  const fromEmail = process.env.SMTP_USER || "contact@love-agency.com";

  const info = await transport.sendMail({
    from: `"Agence Amour" <${fromEmail}>`,
    to,
    subject: "We received your message!",
    text: `Hello ${name},\n\nThank you for reaching out to Agence Amour. We have received your message and will get back to you shortly.\n\nBest regards,\nThe Agence Amour Team`,
    html: `<h2>Hello ${name},</h2><p>Thank you for reaching out to <strong>Agence Amour</strong>. We have received your message and will get back to you shortly.</p><p>Best regards,<br/>The Agence Amour Team</p>`,
  });

  console.log(
    `✅ Confirmation email sent to ${to}. Message ID: ${info.messageId}`,
  );
}

export async function sendStaffNotification(
  subject: string,
  text: string,
): Promise<void> {
  const transport = getTransporter();
  const fromEmail = process.env.SMTP_USER || "contact@love-agency.com";

  const info = await transport.sendMail({
    from: `"Agence Amour System" <${fromEmail}>`,
    to: fromEmail,
    subject: `[STAFF NOTIFICATION] ${subject}`,
    text: text,
  });

  console.log(`✅ Staff notification sent. Message ID: ${info.messageId}`);
}

// ==============================================================
// NEW FUNCTION: Send Registration Notification to Admin
// ==============================================================
export async function sendRegistrationNotification(
  regName: string,
  regEmail: string,
  regPhone: string,
): Promise<void> {
  const transport = getTransporter();
  const fromEmail = process.env.SMTP_USER || "contact@love-agency.com";
  const adminEmail = "admin@love-agency.com"; // Hardcoded as requested

  const info = await transport.sendMail({
    from: `"Agence Amour Registrations" <${fromEmail}>`,
    to: adminEmail,
    subject: `[NEW PRE-REGISTRATION] ${regName} has pre-enrolled!`,
    text: `
      A new user has pre-enrolled in the matchmaking system.

      Name: ${regName}
      Email: ${regEmail}
      Phone: ${regPhone}

      Please log into the admin dashboard to review the full application and their uploaded documents.
    `,
    html: `
      <h2 style="color: #d41b2b;">New Pre-Enrollment Received!</h2>
      <p><strong>A new user has pre-enrolled in the matchmaking system.</strong></p>
      <ul>
        <li><strong>Name:</strong> ${regName}</li>
        <li><strong>Email:</strong> ${regEmail}</li>
        <li><strong>Phone:</strong> ${regPhone}</li>
      </ul>
      <p style="margin-top: 20px; padding: 10px; background-color: #f5f5f5; border-left: 4px solid #d41b2b;">
        Please log into the <a href="http://localhost:3001/registrations">Admin Dashboard</a> to review the full application and their uploaded documents.
      </p>
      <p>Best regards,<br/>Agence Amour System</p>
    `,
  });

  console.log(
    `✅ Registration notification sent to ${adminEmail}. Message ID: ${info.messageId}`,
  );
}

export async function sendAppointmentEmail(
  email: string,
  name: string,
  date: Date,
  time: string,
): Promise<void> {
  const transport = await getTransporter();
  const formattedDate = date.toLocaleDateString("fr-FR", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const info = await transport.sendMail({
    from: '"Agence Amour" <rdv@agence-amour.com>',
    to: email,
    subject: `Your appointment is confirmed - ${formattedDate}`,
    text: `Hello ${name},\n\nYour visit to Agence Amour is scheduled for:\nDate: ${formattedDate}\nTime: ${time}\n\nPlease bring a valid ID and arrive 10 minutes early.\n\nSee you soon!\nAgence Amour`,
    html: `<h2>Appointment Confirmed</h2><p>Hello ${name},</p><p>Your visit to Agence Amour is scheduled for:</p><ul><li><strong>Date:</strong> ${formattedDate}</li><li><strong>Time:</strong> ${time}</li></ul><p>Please bring a valid ID and arrive 10 minutes early.</p><p>See you soon!<br/>Agence Amour</p>`,
  });

  console.log("Appointment email sent:", info.messageId);
  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) console.log("Preview URL:", previewUrl);
}
