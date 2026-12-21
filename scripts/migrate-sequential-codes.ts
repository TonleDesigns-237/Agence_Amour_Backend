import mongoose from "mongoose";
import { env } from "../config/env";
import Counter from "../models/Counter";
import Registration from "../models/Registration";
import SalespersonCode from "../models/SalespersonCode";
import { formatSegment } from "../services/codes";

async function main(): Promise<void> {
  const apply = process.argv.includes("--apply");
  await mongoose.connect(env.mongoUri);
  try {
    const salespersons = await SalespersonCode.find().sort({ createdAt: 1, _id: 1 });
    const registrations = await Registration.find().sort({ createdAt: 1, _id: 1 });
    const codeMap = new Map<string, string>();

    salespersons.forEach((item, index) => {
      codeMap.set(item.code, `AMOR-${formatSegment(index)}`);
    });

    console.log(`Salespersons: ${salespersons.length}`);
    salespersons.forEach((item) => {
      console.log(`${item.code} -> ${codeMap.get(item.code)} (${item.salespersonName})`);
    });

    const orphans = registrations.filter((r) => r.salespersonCode && !codeMap.has(r.salespersonCode));
    console.log(`Registrations: ${registrations.length}`);
    registrations.forEach((r, index) => {
      const vendor = r.salespersonCode ? codeMap.get(r.salespersonCode) : undefined;
      console.log(`${r.customerCode ?? "(none)"} -> ${vendor ? `${vendor}-${formatSegment(index)}` : "ORPHAN"} (${r.name})`);
    });
    if (orphans.length) throw new Error(`Orphan salesperson codes: ${orphans.map((r) => r.salespersonCode).join(", ")}`);

    if (!apply) {
      console.log("DRY RUN only. Re-run with --apply to write.");
      return;
    }

    for (const [index, item] of salespersons.entries()) {
      await SalespersonCode.collection.updateOne({ _id: item._id }, { $set: { code: `MIGRATING-${index}` } });
    }
    for (const item of salespersons) {
      await SalespersonCode.collection.updateOne({ _id: item._id }, { $set: { code: codeMap.get(item.code) } });
    }
    for (const [index, r] of registrations.entries()) {
      const vendor = codeMap.get(r.salespersonCode);
      if (!vendor) continue;
      await Registration.collection.updateOne(
        { _id: r._id },
        { $set: { salespersonCode: vendor, customerCode: `${vendor}-${formatSegment(index)}` } },
      );
    }
    await Counter.findOneAndUpdate({ _id: "salesperson" }, { $set: { seq: salespersons.length } }, { upsert: true });
    await Counter.findOneAndUpdate({ _id: "customer" }, { $set: { seq: registrations.length } }, { upsert: true });
    console.log(`APPLIED. Next salesperson AMOR-${formatSegment(salespersons.length)}, next customer segment ${formatSegment(registrations.length)}.`);
  } finally {
    await mongoose.connection.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
