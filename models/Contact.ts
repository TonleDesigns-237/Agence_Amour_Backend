import { Schema, model, Document } from "mongoose";

export interface IContact extends Document {
  name: string;
  email: string;
  phone: string; // Strictly typed
  title: string; // New required message title field
  message: string;
  status: "unread" | "read";
  createdAt?: Date;
  updatedAt?: Date;
}

const contactSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true, // Now strictly required matching your cellular form input
      trim: true,
    },
    title: {
      type: String,
      required: true, // Message title is now a validation requirement
      trim: true,
    },
    message: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["unread", "read"],
      default: "unread",
    },
  },
  {
    timestamps: true, // Automatically manages createdAt and updatedAt
  },
);

const Contact = model("Contact", contactSchema);
export default Contact;
