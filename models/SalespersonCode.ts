import { Document, Schema, model } from "mongoose";

export interface ISalespersonCode extends Document {
  code: string;
  salespersonName: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const salespersonCodeSchema = new Schema<ISalespersonCode>(
  {
    code: { type: String, required: true, trim: true, uppercase: true, match: /^AMOR-\d{4,}$/ },
    salespersonName: { type: String, required: true, trim: true, maxlength: 120 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

salespersonCodeSchema.index({ code: 1 }, { unique: true });

const SalespersonCode = model<ISalespersonCode>(
  "SalespersonCode",
  salespersonCodeSchema,
);

export default SalespersonCode;
