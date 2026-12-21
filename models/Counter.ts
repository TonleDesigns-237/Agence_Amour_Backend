import { Document, Schema, model } from "mongoose";

export interface ICounter extends Document<string> {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>({
  _id: { type: String, required: true },
  seq: { type: Number, required: true, default: 0, min: 0 },
});

const Counter = model<ICounter>("Counter", counterSchema);
export default Counter;
