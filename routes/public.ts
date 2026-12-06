import express, { Request, Response, Router } from "express";
import path from "path";
import fs from "fs";
import multer from "multer";
import Article from "../models/Article";
import Contact from "../models/Contact";
import Registration from "../models/Registration";
import {
  sendClientConfirmation,
  sendStaffNotification,
} from "../services/mailer";
import {
  generateRegistrationPDF,
  generateContactPDF,
} from "../services/pdfGenerator";

const publicRouter: Router = express.Router();

// ✅ Two dedicated staff mailboxes, driven by environment variables.
const getRegistrationsEmail = () =>
  process.env.REGISTRATIONS_EMAIL ||
  process.env.ADMIN_EMAIL ||
  process.env.SMTP_USER ||
  "contact@love-agency.com";

const getContactEmail = () =>
  process.env.CONTACT_EMAIL ||
  process.env.ADMIN_EMAIL ||
  process.env.SMTP_USER ||
  "contact@love-agency.com";

const storage = multer.diskStorage({
  destination: (_req, _file, cb) =>
    cb(null, path.join(process.cwd(), "uploads")),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});

const uploadsDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

function cleanRelativePath(filePath: string): string {
  const index = filePath.indexOf("uploads");
  return index !== -1 ? filePath.substring(index) : filePath;
}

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
  if (!article) return res.status(404).json({ error: "Article not found." });
  res.json(article);
});

publicRouter.post("/contact", async (req: Request, res: Response) => {
  try {
    const { name, email, phone, title, message } = req.body;
    if (!name || !email || !title || !message)
      return res
        .status(400)
        .json({ error: "Name, email, title, and message are required." });

    const contact = await Contact.create({
      name,
      email,
      phone: phone || "",
      title,
      message,
      status: "unread",
      pdfPath: "",
    });

    res.status(201).json(contact);

    setTimeout(async () => {
      try {
        const pdfPath = await generateContactPDF({
          _id: contact._id,
          name,
          email,
          phone,
          title,
          message,
        });
        contact.pdfPath = cleanRelativePath(pdfPath);
        await contact.save();

        const absolutePdfPath = path.resolve(
          process.cwd(),
          cleanRelativePath(pdfPath),
        );

        // 1️⃣  Send confirmation to the CLIENT (the person who filled the form)
        await sendClientConfirmation(email, name, [absolutePdfPath]);

        // 2️⃣  Send a separate notification to the STAFF inbox
        await sendStaffNotification(
          getContactEmail(),
          `New Contact Form: ${name}`,
          `Message from ${name}`,
          [absolutePdfPath],
        );
      } catch (err: any) {
        console.error("Background email error:", err);
      }
    }, 0);
  } catch (err: any) {
    res.status(500).json({
      error: "Failed to submit contact message.",
      details: err.message,
    });
  }
});

publicRouter.post(
  "/registrations",
  upload.fields([
    { name: "passportPhoto", maxCount: 1 },
    { name: "bodyPhoto", maxCount: 1 },
    { name: "cv", maxCount: 1 },
  ]),
  async (req: Request, res: Response) => {
    try {
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };
      const passportPath = files?.passportPhoto
        ? files.passportPhoto[0].path
        : "";
      const bodyPhotoPath = files?.bodyPhoto ? files.bodyPhoto[0].path : "";
      const cvPath = files?.cv ? files.cv[0].path : "";

      const registrationPayload = {
        name: req.body.name || "",
        phone: req.body.phone || "",
        dob: req.body.dob || "",
        address: req.body.address || "",
        email: req.body.email || "",
        profession: req.body.profession || "",
        matrimonialSituation: req.body.matrimonialSituation || "",
        children: parseInt(req.body.children, 10) || 0,
        height: parseFloat(req.body.height) || 0,
        weight: parseFloat(req.body.weight) || 0,
        city: req.body.city || "",
        religion: req.body.religion || "",
        personalSummary: req.body.personalSummary || "",
        paymentStatus: req.body.paymentStatus || "postponed",
        passportPhoto: cleanRelativePath(passportPath),
        bodyPhoto: cleanRelativePath(bodyPhotoPath),
        cv: cleanRelativePath(cvPath),
      };

      const registration = new Registration(registrationPayload);
      const savedRegistration = await registration.save();

      // ✅ FIX: send the SAVED document (has _id, timestamps, defaults applied)
      res.status(201).json(savedRegistration);

      setTimeout(async () => {
        try {
          const allFiles = [
            path.resolve(process.cwd(), passportPath),
            path.resolve(process.cwd(), bodyPhotoPath),
            path.resolve(process.cwd(), cvPath),
          ].filter((p) => p && fs.existsSync(p));

          const pdfPath = await generateRegistrationPDF({
            ...savedRegistration.toObject(),
            localFiles: allFiles,
          });
          savedRegistration.pdfPath = cleanRelativePath(pdfPath);
          await savedRegistration.save();

          const pdfAbsPath = path.resolve(
            process.cwd(),
            cleanRelativePath(pdfPath),
          );

          // 1️⃣  Send confirmation to the CLIENT who registered
          await sendClientConfirmation(
            savedRegistration.email,
            savedRegistration.name,
            [pdfAbsPath],
          );

          // 2️⃣  Send a separate notification to the registrations mailbox
          await sendStaffNotification(
            getRegistrationsEmail(),
            `New Pre-Registration: ${savedRegistration.name}`,
            `Registration and PDF attached.`,
            [pdfAbsPath],
          );
        } catch (err: any) {
          console.error("Background registration error:", err);
        }
      }, 0);
    } catch (err: any) {
      res
        .status(500)
        .json({ error: "Failed to save registration.", details: err.message });
    }
  },
);

export default publicRouter;
