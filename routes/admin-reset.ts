import { Router } from "express";
import Counter from "../models/Counter";
import SalespersonCode from "../models/SalespersonCode";

const router = Router();

router.post("/clean-slate", async (req, res, next) => {
  try {
    if (req.body?.confirm !== "DELETE ALL TEST DATA") {
      res.status(400).json({ error: 'Type DELETE ALL TEST DATA to confirm.' });
      return;
    }
    const salespersonCodes = await SalespersonCode.deleteMany({});
    await Counter.findOneAndUpdate(
      { _id: "salesperson" },
      { $set: { seq: 0 } },
      { upsert: true },
    );
    res.json({
      ok: true,
      deleted: { salespersonCodes: salespersonCodes.deletedCount },
      nextSalespersonCode: "AMOR-0000",
    });
  } catch (error) { next(error); }
});

export default router;
