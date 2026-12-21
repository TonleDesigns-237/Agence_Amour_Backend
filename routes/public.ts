import express, { Request, Response, Router } from "express";
import path from "node:path";
import fs from "node:fs";
import { randomBytes } from "node:crypto";
import multer from "multer";
import Article from "../models/Article";
import Contact from "../models/Contact";
import Registration from "../models/Registration";
import SalespersonCode from "../models/SalespersonCode";
import { nextCustomerCode } from "../services/codes";
import { sendClientConfirmation, sendStaffNotification } from "../services/mailer";
import { generateContactPDF, generateRegistrationPDF } from "../services/pdfGenerator";

const publicRouter: Router = express.Router();
const uploadsDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const mimeExtensions: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
};

const allowedByField: Record<string, Set<string>> = {
  passportPhoto: new Set(["image/jpeg", "image/png", "image/webp"]),
  bodyPhoto: new Set(["image/jpeg", "image/png", "image/webp"]),
  cv: new Set([
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ]),
  paymentProof: new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
  ]),
};

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadsDir),
  filename: (_req, file, callback) => {
    const extension = mimeExtensions[file.mimetype] ?? "";
    callback(
      null,
      `${file.fieldname}-${randomBytes(16).toString("hex")}${extension}`,
    );
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 4,
    fields: 20,
    parts: 24,
  },
  fileFilter: (_req, file, callback) => {
    const accepted = allowedByField[file.fieldname]?.has(file.mimetype) ?? false;
    callback(null, accepted);
  },
});

class PublicInputError extends Error {}

type UploadedFiles = Record<string, Express.Multer.File[]>;

function cleanRelativePath(filePath: string): string {
  const index = filePath.indexOf("uploads");
  return index === -1 ? filePath : filePath.slice(index);
}

function removeUploadedFiles(files: UploadedFiles): void {
  for (const group of Object.values(files)) {
    for (const file of group) {
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
    }
  }
}

function requiredText(value: unknown, label: string): string {
  const text = String(value ?? "").trim();
  if (!text) throw new PublicInputError(`${label} is required.`);
  return text;
}

const registrationsEmail = () =>
  process.env.REGISTRATIONS_EMAIL ||
  process.env.ADMIN_EMAIL ||
  process.env.SMTP_USER ||
  "contact@love-agency.com";

const contactEmail = () =>
  process.env.CONTACT_EMAIL ||
  process.env.ADMIN_EMAIL ||
  process.env.SMTP_USER ||
  "contact@love-agency.com";

publicRouter.get("/articles", async (_req: Request, res: Response) => {
  const articles = await Article.find({ status: "published" })
    .sort({ createdAt: -1 })
    .populate("author", "username");
  res.json(articles);
});

publicRouter.get("/articles/:slug", async (req: Request, res: Response) => {
  const article = await Article.findOne({
    slug: req.params.slug,
    status: "published",
  }).populate("author", "username");
  if (!article) {
    res.status(404).json({ error: "Article not found." });
    return;
  }
  res.json(article);
});

publicRouter.post("/contact", async (req: Request, res: Response) => {
  try {
    const name = requiredText(req.body.name, "Name");
    const email = requiredText(req.body.email, "Email");
    const title = requiredText(req.body.title, "Title");
    const message = requiredText(req.body.message, "Message");
    const phone = String(req.body.phone ?? "").trim();

    const contact = await Contact.create({
      name,
      email,
      phone,
      title,
      message,
      status: "unread",
      pdfPath: "",
    });
    res.status(201).json(contact);

    setTimeout(async () => {
      try {
        const pdfPath = await generateContactPDF(contact.toObject());
        contact.pdfPath = cleanRelativePath(pdfPath);
        await contact.save();
        const absolutePdfPath = path.resolve(process.cwd(), pdfPath);
        await sendClientConfirmation(email, name, [absolutePdfPath]);
        await sendStaffNotification(
          contactEmail(),
          `New Contact Form: ${name}`,
          `Message from ${name}`,
          [absolutePdfPath],
        );
      } catch (error) {
        console.error("Background contact error:", error);
      }
    }, 0);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Contact failed.";
    res.status(error instanceof PublicInputError ? 400 : 500).json({ error: message });
  }
});

publicRouter.post(
  "/registrations",
  upload.fields([
    { name: "passportPhoto", maxCount: 1 },
    { name: "bodyPhoto", maxCount: 1 },
    { name: "cv", maxCount: 1 },
    { name: "paymentProof", maxCount: 1 },
  ]),
  async (req: Request, res: Response): Promise<void> => {
    const files = (req.files ?? {}) as UploadedFiles;

    try {
      const normalizedCode = String(req.body.salespersonCode ?? "")
        .trim()
        .toUpperCase();
      if (!normalizedCode) {
        throw new PublicInputError("Salesperson code is required.");
      }

      const assignment = await SalespersonCode.findOne({
        code: normalizedCode,
        active: true,
      });
      if (!assignment) {
        throw new PublicInputError("Salesperson code is invalid or inactive.");
      }

      const passportPhoto = files.passportPhoto?.[0];
      const bodyPhoto = files.bodyPhoto?.[0];
      const cv = files.cv?.[0];
      const paymentProof = files.paymentProof?.[0];
      if (!passportPhoto || !bodyPhoto || !cv || !paymentProof) {
        throw new PublicInputError(
          "Passport photo, body photo, CV, and payment proof are required and must use accepted file types.",
        );
      }

      const registration = await Registration.create({
        name: requiredText(req.body.name, "Name"),
        phone: requiredText(req.body.phone, "Phone"),
        dob: requiredText(req.body.dob, "Date of birth"),
        address: String(req.body.address ?? "").trim(),
        email: requiredText(req.body.email, "Email").toLowerCase(),
        profession: requiredText(req.body.profession, "Profession"),
        matrimonialSituation: requiredText(
          req.body.matrimonialSituation,
          "Matrimonial situation",
        ),
        children: Number.parseInt(req.body.children, 10) || 0,
        height: Number.parseFloat(req.body.height) || 0,
        weight: Number.parseFloat(req.body.weight) || 0,
        city: requiredText(req.body.city, "City"),
        religion: String(req.body.religion ?? "").trim(),
        personalSummary: String(req.body.personalSummary ?? "").trim(),
        passportPhoto: cleanRelativePath(passportPhoto.path),
        bodyPhoto: cleanRelativePath(bodyPhoto.path),
        cv: cleanRelativePath(cv.path),
        paymentProof: cleanRelativePath(paymentProof.path),
        salespersonCode: assignment.code,
        salespersonName: assignment.salespersonName,
        customerCode: await nextCustomerCode(assignment.code),
      });

      res.status(201).json(registration);

      setTimeout(async () => {
        try {
          const localFiles = [
            passportPhoto.path,
            bodyPhoto.path,
            cv.path,
            paymentProof.path,
          ].filter((filePath) => fs.existsSync(filePath));
          const pdfPath = await generateRegistrationPDF({
            ...registration.toObject(),
            localFiles,
          });
          registration.pdfPath = cleanRelativePath(pdfPath);
          await registration.save();
          const pdfAbsolutePath = path.resolve(process.cwd(), pdfPath);
          await sendClientConfirmation(registration.email, registration.name, [
            pdfAbsolutePath,
          ]);
          await sendStaffNotification(
            registrationsEmail(),
            `New Pre-Registration: ${registration.name}`,
            `Customer ${registration.customerCode}. Assigned to ${registration.salespersonName} with ${registration.salespersonCode}.`,
            [pdfAbsolutePath],
          );
        } catch (error) {
          console.error("Background registration error:", error);
        }
      }, 0);
    } catch (error) {
      removeUploadedFiles(files);
      if (error instanceof PublicInputError) {
        res.status(400).json({ error: error.message });
        return;
      }
      console.error("Registration failed:", error);
      res.status(500).json({ error: "Failed to save registration." });
    }
  },
);

export default publicRouter;
