import { Router, Request, Response } from "express";
import Appointment from "../models/Appointment";
import Registration from "../models/Registration";
import { sendAppointmentEmail } from "../services/mailer";

const appointmentRouter = Router();

// Suggest next available weekday, 3 days after registration
function suggestAppointmentDate(registrationDate: Date): Date {
  const suggested = new Date(registrationDate);
  suggested.setDate(suggested.getDate() + 3);
  // Skip weekends
  while (suggested.getDay() === 0 || suggested.getDay() === 6) {
    suggested.setDate(suggested.getDate() + 1);
  }
  return suggested;
}

// GET all appointments
appointmentRouter.get("/", async (req: Request, res: Response) => {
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
    const { registrationId, date, time, notes } = req.body;
    const registration = await Registration.findById(registrationId);
    if (!registration)
      return res.status(404).json({ error: "Registration not found" });

    // Use provided date or suggest one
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

    // Send appointment email to the user
    await sendAppointmentEmail(
      registration.email,
      registration.name,
      appointmentDate,
      appointmentTime,
    );

    res.status(201).json(appointment);
  } catch (err) {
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
