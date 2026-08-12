import { Schema, model, Document } from "mongoose";
import slugify from "slugify";

export interface IArticle extends Document {
  title: string;
  slug: string;
  summary: string;
  body: string;
  thumbnail: string;
  media: { url: string; type: string }[];
  metaTitle: string;
  metaDescription: string;
  category: string;
  tags: string[];
  status: "draft" | "published" | "archived";
  views: number;
  author: Schema.Types.ObjectId;
  scheduledAt?: Date; // <--- NEW: Added scheduling support
  createdAt?: Date;
  updatedAt?: Date;
}

const articleSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
    },
    body: {
      type: String,
      required: true,
    },
    thumbnail: {
      type: String,
      default: "",
    },
    media: [
      {
        url: { type: String, required: true },
        type: { type: String, enum: ["image", "video"], required: true },
      },
    ],
    metaTitle: {
      type: String,
      default: "",
      trim: true,
    },
    metaDescription: {
      type: String,
      default: "",
      trim: true,
    },
    category: {
      type: String,
      default: "Uncategorized",
      trim: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
    },
    views: {
      type: Number,
      default: 0,
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    scheduledAt: {
      // <--- NEW: Saved to the database
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

// 🚀 AI's Performance Recommendation: Create an index on createdAt!
// This makes .sort({ createdAt: -1 }) return instantly, even with thousands of articles.
articleSchema.index({ createdAt: -1 });

// Combined, modern async validation lifecycle hook
articleSchema.pre("validate", async function (this: any, next: any) {
  // 1. Auto-generate slug from title before validation if modified
  if (this.title && this.isModified("title")) {
    this.slug = slugify(this.title, {
      lower: true,
      strict: true,
      trim: true,
    });
  }

  // 2. Auto-generate metaTitle from title if not explicitly provided
  if (!this.metaTitle && this.title) {
    this.metaTitle = this.title;
  }
  next();
});

const Article = model("Article", articleSchema);
export default Article;
