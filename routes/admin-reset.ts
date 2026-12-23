import { Router } from "express";
import Appointment from "../models/Appointment";
import Counter from "../models/Counter";
import Registration from "../models/Registration";
import SalespersonCode from "../models/SalespersonCode";

const router = Router();

router.post("/clean-slate", async (req, res, next) => {
  try {
    if (req.body?.confirm !== "DELETE ALL TEST DATA") {
      res.status(400).json({ error: 'Type DELETE ALL TEST DATA to confirm.' });
      return;
    }
    const [appointments, registrations, salespersonCodes] = await Promise.all([
      Appointment.deleteMany({}),
      Registration.deleteMany({}),
      SalespersonCode.deleteMany({}),
    ]);
    await Counter.updateMany(
      { _id: { $in: ["salesperson", "customer"] } },
      { $set: { seq: 0 } },
      { upsert: false },
    );
    await Promise.all([
      Counter.findOneAndUpdate({ _id: "salesperson" }, { $set: { seq: 0 } }, { upsert: true }),
      Counter.findOneAndUpdate({ _id: "customer" }, { $set: { seq: 0 } }, { upsert: true }),
    ]);
    res.json({
      ok: true,
      deleted: {
        appointments: appointments.deletedCount,
        registrations: registrations.deletedCount,
        salespersonCodes: salespersonCodes.deletedCount,
      },
      nextSalespersonCode: "AMOR-0000",
      nextCustomerCode: "AMOR-0000-0000",
    });
  } catch (error) { next(error); }
});

export default router;
