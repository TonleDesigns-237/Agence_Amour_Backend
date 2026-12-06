import { Schema, model, Document } from "mongoose";

export interface IContact extends Document {
  name: string;
  email: string;
  phone: string;
  title: string;
  message: string;
  status: "unread" | "read";
  pdfPath?: string; // ✅ NEW: Stores the PDF path
  createdAt?: Date;
  updatedAt?: Date;
}

const contactSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    status: { type: String, enum: ["unread", "read"], default: "unread" },
    pdfPath: { type: String, required: false }, // ✅ NEW
  },
  { timestamps: true },
);

const Contact = model("Contact", contactSchema);
export default Contact;
