import { Schema, model, Document } from "mongoose";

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
  paymentStatus: "paid" | "postponed";
  reviewedAt: Date | null;
}

const registrationSchema = new Schema<IRegistration>(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    dob: { type: String, required: true },
    address: { type: String, required: false },
    email: { type: String, required: true },
    profession: { type: String, required: true },
    matrimonialSituation: { type: String, required: true },
    children: { type: Number, default: 0 },
    height: { type: Number, required: false },
    weight: { type: Number, required: false },
    city: { type: String, required: true },
    religion: { type: String, required: false },
    personalSummary: { type: String, default: "" },
    passportPhoto: { type: String, required: true },
    bodyPhoto: { type: String, required: true },
    cv: { type: String, required: true },
    pdfPath: { type: String, required: false },
    paymentStatus: {
      type: String,
      enum: ["paid", "postponed"],
      required: true,
    },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

const Registration = model<IRegistration>("Registration", registrationSchema);
export default Registration;
