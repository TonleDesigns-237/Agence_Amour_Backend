import { Schema, model, Document } from "mongoose";
import bcryptjs from "bcryptjs";

// Define the shape of a User document
export interface IUser extends Document {
  username: string;
  email: string;
  password: string;
  clearanceLevel: 1 | 2 | 3;
  permissions: string[];
  isProtected: boolean;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    clearanceLevel: {
      type: Number,
      enum: [1, 2, 3],
      required: true,
    },
    permissions: {
      type: [String],
      default: [],
    },
    isProtected: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

// Hash password before saving to database
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcryptjs.hash(this.password, 12);
});

// Compare a login attempt against the stored hash
userSchema.methods.comparePassword = async function (
  candidatePassword: string,
): Promise<boolean> {
  return bcryptjs.compare(candidatePassword, this.password);
};

const User = model<IUser>("User", userSchema);
export default User;
