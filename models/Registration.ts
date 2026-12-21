import { Document, Schema, model } from "mongoose";

export interface IRegistration extends Document {
  name: string;
  phone: string;
  dob: string;
  address: string;
  email: string;
  profession: string;
  matrimonialSituation: string;
  children: number;
  height: number;
  weight: number;
  city: string;
  religion: string;
  personalSummary: string;
  passportPhoto: string;
  bodyPhoto: string;
  cv: string;
  pdfPath?: string;
  paymentStatus?: "paid" | "postponed";
  salespersonCode: string;
  salespersonName: string;
  customerCode?: string;
  paymentProof: string;
  reviewedAt: Date | null;
}

const registrationSchema = new Schema<IRegistration>(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    dob: { type: String, required: true },
    address: { type: String, default: "" },
    email: { type: String, required: true, trim: true, lowercase: true },
    profession: { type: String, required: true },
    matrimonialSituation: { type: String, required: true },
    children: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    weight: { type: Number, default: 0 },
    city: { type: String, required: true },
    religion: { type: String, default: "" },
    personalSummary: { type: String, default: "" },
    passportPhoto: { type: String, required: true },
    bodyPhoto: { type: String, required: true },
    cv: { type: String, required: true },
    pdfPath: { type: String },
    paymentStatus: { type: String, enum: ["paid", "postponed"] },
    salespersonCode: { type: String, required: true, trim: true, uppercase: true },
    salespersonName: { type: String, required: true, trim: true },
    customerCode: { type: String, trim: true, uppercase: true, match: /^AMOR-\d{4,}-\d{4,}$/ },
    paymentProof: { type: String, required: true },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

registrationSchema.index({ customerCode: 1 }, { unique: true, sparse: true });

const Registration = model<IRegistration>("Registration", registrationSchema);
export default Registration;

