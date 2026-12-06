import { Router, Request, Response } from "express";
import Appointment from "../models/Appointment";
import Registration from "../models/Registration";
import {
  sendAppointmentEmail,
  sendStaffNotification,
} from "../services/mailer";

const appointmentRouter = Router();

// ✅ Staff mailbox for appointment notifications
const getAppointmentsEmail = () =>
  process.env.APPOINTMENTS_EMAIL ||
  process.env.ADMIN_EMAIL ||
  process.env.SMTP_USER ||
  "contact@love-agency.com";

// Suggest next available weekday, 3 days after registration
function suggestAppointmentDate(registrationDate: Date): Date {
  const suggested = new Date(registrationDate);
  suggested.setDate(suggested.getDate() + 3);
  while (suggested.getDay() === 0 || suggested.getDay() === 6) {
    suggested.setDate(suggested.getDate() + 1);
  }
  return suggested;
}

// GET all appointments
appointmentRouter.get("/", async (_req: Request, res: Response) => {
  try {
    const appointments = await Appointment.find()
      .sort({ date: 1 })
      .populate("registration", "name email phone");
    res.json(appointments);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch appointments" });
  }
});

// POST create appointment (manual or auto-suggested)
appointmentRouter.post("/", async (req: Request, res: Response) => {
  try {
    const { registrationId, date, time, notes, notifyClient } = req.body;
    const registration = await Registration.findById(registrationId);
    if (!registration)
      return res.status(404).json({ error: "Registration not found" });

    const appointmentDate = date
      ? new Date(date)
      : suggestAppointmentDate(registration._id.getTimestamp());
    const appointmentTime = time || "10:00";

    const appointment = new Appointment({
      registration: registrationId,
      name: registration.name,
      email: registration.email,
      phone: registration.phone,
      date: appointmentDate,
      time: appointmentTime,
      notes: notes || "",
      createdBy: (req as any).user?.id,
    });
    await appointment.save();

    // ─────────────────────────────────────────────
    // Send two emails.
    // 1️⃣  Client gets the appointment confirmation (unless notifyClient === false)
    // 2️⃣  Staff mailbox always gets the internal notification
    // ─────────────────────────────────────────────
    const clientShouldBeNotified = notifyClient !== false;

    if (clientShouldBeNotified) {
      // ✅ FIX: use the correct appointment template, not the registration one.
      sendAppointmentEmail(
        registration.email,
        registration.name,
        appointmentDate,
        appointmentTime,
      ).catch((err) =>
        console.error("❌ Failed to send client appointment email:", err),
      );
    }

    sendStaffNotification(
      getAppointmentsEmail(),
      `New Appointment: ${registration.name}`,
      `Appointment scheduled on ${appointmentDate.toLocaleDateString("fr-FR")} at ${appointmentTime} for ${registration.name} (${registration.email}, ${registration.phone}).`,
      [],
    ).catch((err) =>
      console.error("❌ Failed to send staff appointment email:", err),
    );

    res.status(201).json(appointment);
  } catch (err) {
    console.error("Error creating appointment:", err);
    res.status(500).json({ error: "Failed to create appointment" });
  }
});

// PUT update appointment
appointmentRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const updated = await Appointment.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true },
    );
    if (!updated)
      return res.status(404).json({ error: "Appointment not found" });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update appointment" });
  }
});

// DELETE appointment
appointmentRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const deleted = await Appointment.findByIdAndDelete(req.params.id);
    if (!deleted)
      return res.status(404).json({ error: "Appointment not found" });
    res.json({ message: "Appointment deleted" });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete appointment" });
  }
});

export default appointmentRouter;
