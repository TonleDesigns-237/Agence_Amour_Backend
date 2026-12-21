import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";
import { PDFDocument as PDFLibDocument } from "pdf-lib";

// Ensure the pdfs directory exists
const pdfDir = path.join(process.cwd(), "uploads", "pdfs");
if (!fs.existsSync(pdfDir)) {
  fs.mkdirSync(pdfDir, { recursive: true });
}

// Brand Colors
const COLORS = {
  crimson: "#d41b2b", // Main Red
  gold: "#D4AF37", // Gold for subtitle
  black: "#000000", // Black for "Amour" and labels
  gray: "#666666", // Gray for secondary text
  white: "#FFFFFF",
};

const FONTS = {
  regular: "Helvetica",
  bold: "Helvetica-Bold",
  italic: "Helvetica-Oblique",
};

function drawLogo(doc: any) {
  doc.moveDown(2);
  doc
    .font(FONTS.bold)
    .fontSize(24)
    .fillColor(COLORS.crimson)
    .text("Agence", { align: "center" });
  doc
    .font(FONTS.bold)
    .fontSize(24)
    .fillColor(COLORS.black)
    .text("Amour", { align: "center" });
  doc.moveDown(0.5);
  doc
    .font(FONTS.regular)
    .fontSize(9)
    .fillColor(COLORS.gold)
    .text("YAOUNDE • REPRESENTATIVE OF AGENZIA AMORE", {
      align: "center",
      characterSpacing: 1.5,
    });
  doc.moveDown(1.5);
}

function drawSectionTitle(doc: any, text: string) {
  doc.moveDown(1.5);
  doc.x = 50;
  doc
    .font(FONTS.bold)
    .fontSize(13)
    .fillColor(COLORS.black)
    .text(text.toUpperCase());
  doc
    .moveTo(50, doc.y + 5)
    .lineTo(doc.page.width - 50, doc.y + 5)
    .strokeColor(COLORS.gray)
    .lineWidth(0.5)
    .stroke();
  doc.moveDown(0.5);
}

function drawKV(doc: any, key: string, value: string) {
  doc.x = 50;
  const startX = 50;
  const keyWidth = 120;
  const valueX = startX + keyWidth;
  doc
    .font(FONTS.bold)
    .fontSize(11)
    .fillColor(COLORS.black)
    .text(`${key}:`, startX, doc.y, { width: keyWidth });
  doc
    .font(FONTS.regular)
    .fontSize(11)
    .fillColor(COLORS.gray)
    .text(value || "N/A", valueX, doc.y, {
      width: doc.page.width - valueX - 50,
    });
  doc.moveDown(1.2);
}

export async function generateContactPDF(contact: any): Promise<string> {
  return new Promise((resolve, reject) => {
    const fileName = `contact-${contact._id}-${Date.now()}.pdf`;
    const filePath = path.join(pdfDir, fileName);
    const doc = new PDFDocument({
      margin: 50,
      size: "A4",
      info: { Title: "Contact Inquiry Form" },
    });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);
    doc.rect(0, 0, doc.page.width, doc.page.height).fill(COLORS.white);
    drawLogo(doc);
    doc
      .font(FONTS.bold)
      .fontSize(18)
      .fillColor(COLORS.crimson)
      .text("CONTACT INQUIRY FORM", { align: "center" });
    doc.moveDown(2);
    drawSectionTitle(doc, "Contact Information");
    drawKV(doc, "Full Name", contact.name);
    drawKV(doc, "Email", contact.email);
    drawKV(doc, "Phone", contact.phone || "N/A");
    drawKV(doc, "Subject", contact.title);
    drawSectionTitle(doc, "Message");
    doc.x = 50;
    doc
      .font(FONTS.regular)
      .fontSize(11)
      .fillColor(COLORS.gray)
      .text(contact.message, 50, doc.y, { width: doc.page.width - 100 });
    const footerY = doc.page.height - 80;
    doc
      .moveTo(50, footerY)
      .lineTo(doc.page.width - 50, footerY)
      .strokeColor(COLORS.gray)
      .lineWidth(0.5)
      .stroke();
    doc
      .font(FONTS.italic)
      .fontSize(9)
      .fillColor(COLORS.gray)
      .text(
        "© 2026 Agence Amour • Exclusive official pre-registration representative in Cameroon for Agenzia Amore",
        0,
        footerY + 10,
        { align: "center", width: doc.page.width },
      );
    doc.end();
    stream.on("finish", () => resolve(path.join("uploads", "pdfs", fileName)));
    stream.on("error", reject);
  });
}

export async function generateRegistrationPDF(
  registration: any,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const fileName = `registration-${registration._id}-${Date.now()}.pdf`;
    const baseFilePath = path.join(pdfDir, `base-${fileName}`);
    const finalFilePath = path.join(pdfDir, fileName);

    // 1. Create the PDFKit document and pipe it to a temporary file stream.
    const doc = new PDFDocument({
      margin: 50,
      size: "A4",
      info: { Title: "Client Registration Form" },
    });
    const stream = fs.createWriteStream(baseFilePath);
    doc.pipe(stream);

    // 2. Render ALL content into the PDFKit document.
    doc.rect(0, 0, doc.page.width, doc.page.height).fill(COLORS.white);
    drawLogo(doc);
    doc
      .font(FONTS.bold)
      .fontSize(18)
      .fillColor(COLORS.crimson)
      .text("CLIENT REGISTRATION FORM", { align: "center" });

    doc.moveDown(2);
    drawSectionTitle(doc, "Personal Information");
    drawKV(doc, "Full Name", registration.name);
    drawKV(doc, "Email", registration.email);
    drawKV(doc, "Phone", registration.phone);
    drawKV(doc, "Customer Code", registration.customerCode || "N/A");
    drawKV(doc, "Salesperson", registration.salespersonName || "N/A");
    drawKV(doc, "Salesperson Code", registration.salespersonCode || "N/A");
    drawKV(doc, "Date of Birth", registration.dob);
    drawKV(doc, "City", registration.city);
    drawKV(doc, "Profession", registration.profession);

    drawSectionTitle(doc, "Affective Profile");
    drawKV(doc, "Matrimonial Situation", registration.matrimonialSituation);
    drawKV(doc, "Children", registration.children);
    drawKV(doc, "Religion", registration.religion || "N/A");
    drawKV(doc, "Height", `${registration.height} cm`);
    drawKV(doc, "Weight", `${registration.weight} kg`);

    // ✅ FIX: Explicitly add a new page and render the summary.
    doc.addPage();
    doc.rect(0, 0, doc.page.width, doc.page.height).fill(COLORS.white);
    drawSectionTitle(doc, "Personal Summary");
    doc.x = 50;
    doc
      .font(FONTS.regular)
      .fontSize(11)
      .fillColor(COLORS.gray)
      .text(registration.personalSummary || "N/A", 50, doc.y, {
        width: doc.page.width - 100,
      });

    // Render images with PDFKit, each on a new page.
    const localFiles = registration.localFiles || [];
    for (const filePath of localFiles) {
      if (filePath && fs.existsSync(filePath)) {
        const ext = path.extname(filePath).toLowerCase();
        if ([".jpg", ".jpeg", ".png", ".webp"].includes(ext)) {
          doc.addPage();
          doc.rect(0, 0, doc.page.width, doc.page.height).fill(COLORS.white);
          drawSectionTitle(doc, path.basename(filePath));
          try {
            doc.image(filePath, {
              fit: [500, 500],
              align: "center",
              valign: "center",
            });
          } catch (err) {
            doc
              .font(FONTS.regular)
              .fontSize(12)
              .fillColor(COLORS.gray)
              .text("Image could not be processed.", 50, doc.y);
          }
        }
      }
    }

    // Add the final footer to the last page.
    const footerY = doc.page.height - 80;
    doc
      .moveTo(50, footerY)
      .lineTo(doc.page.width - 50, footerY)
      .strokeColor(COLORS.gray)
      .lineWidth(0.5)
      .stroke();
    doc
      .font(FONTS.italic)
      .fontSize(9)
      .fillColor(COLORS.gray)
      .text(
        "© 2026 Agence Amour • Exclusive official pre-registration representative in Cameroon for Agenzia Amore",
        0,
        footerY + 10,
        { align: "center", width: doc.page.width },
      );

    // 3. Finalize the PDFKit document. This is critical.
    doc.end();

    // 4. Wait for the base file to be completely written before merging.
    stream.on("finish", async () => {
      try {
        const mainPdfBytes = fs.readFileSync(baseFilePath);
        const mainPdf = await PDFLibDocument.load(mainPdfBytes);

        for (const filePath of localFiles) {
          if (filePath && fs.existsSync(filePath)) {
            const ext = path.extname(filePath).toLowerCase();
            if (ext === ".pdf") {
              const cvPdfBytes = fs.readFileSync(filePath);
              const cvPdf = await PDFLibDocument.load(cvPdfBytes);
              const copiedPages = await mainPdf.copyPages(
                cvPdf,
                cvPdf.getPageIndices(),
              );
              copiedPages.forEach((page) => mainPdf.addPage(page));
            }
          }
        }

        const mergedPdfBytes = await mainPdf.save();
        fs.writeFileSync(finalFilePath, mergedPdfBytes);
        fs.unlinkSync(baseFilePath); // Clean up the temp file

        resolve(path.join("uploads", "pdfs", fileName));
      } catch (err) {
        console.error("Error merging PDFs:", err);
        // Fallback: if merging fails, just use the base PDF.
        fs.copyFileSync(baseFilePath, finalFilePath);
        fs.unlinkSync(baseFilePath);
        resolve(path.join("uploads", "pdfs", fileName));
      }
    });

    stream.on("error", reject);
  });
}
