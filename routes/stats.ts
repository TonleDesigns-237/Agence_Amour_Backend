import { Router, Request, Response } from "express";
import Registration from "../models/Registration";
import Appointment from "../models/Appointment";

const statsRouter: Router = Router();

statsRouter.get("/", async (req: Request, res: Response): Promise<void> => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Total counts
    const totalRegistrations = await Registration.countDocuments();
    const totalAppointments = await Appointment.countDocuments();

    // This week's appointments
    const startOfWeek = new Date();
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(endOfWeek.getDate() + 7);

    const weekAppointments = await Appointment.find({
      date: { $gte: startOfWeek, $lt: endOfWeek },
      status: "scheduled",
    }).sort({ date: 1 });

    // 30-day registration trend (daily counts)
    const trend = await Registration.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.json({
      totalRegistrations,
      totalAppointments,
      weekAppointments,
      trend,
    });
  } catch (err: unknown) {
    console.error("Error fetching database stats:", err);
    res.status(500).json({ error: "Failed to fetch stats" });
  }
});

export default statsRouter;
