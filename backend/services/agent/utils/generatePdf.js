import PDFDocument from "pdfkit";

const cleanText = (value, fallback = "") =>
  typeof value === "string" ? value.replace(/\u0000/g, "").trim() : fallback;

const normalizeDocument = (input) => {
  const sections = Array.isArray(input?.sections)
    ? input.sections
        .slice(0, 20)
        .map((section) => ({
          heading: cleanText(section?.heading) || "Section",
          points: Array.isArray(section?.points)
            ? section.points
                .slice(0, 20)
                .map((point) => cleanText(point))
                .filter(Boolean)
            : [],
          body: cleanText(section?.body),
        }))
    : [];

  return {
    title: cleanText(input?.title) || "Generated document",
    subtitle: cleanText(input?.subtitle),
    sections,
    content: cleanText(input?.content),
  };
};

export const normalizePdfDocument = normalizeDocument;

const generatePdf = async (input) => {
  const data = normalizeDocument(input);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 54, right: 54, bottom: 54, left: 54 },
      info: {
        Title: data.title,
        Author: "Botato AI",
        Subject: data.subtitle || "Generated document",
        Creator: "Botato AI",
      },
      compress: true,
    });
    const chunks = [];

    doc.on("data", (chunk) => chunks.push(chunk));
    doc.once("error", reject);
    doc.once("end", () => resolve(Buffer.concat(chunks)));

    doc.font("Times-Bold").fontSize(25).fillColor("#202433").text(data.title, {
      align: "left",
    });
    if (data.subtitle) {
      doc.moveDown(0.45).font("Times-Italic").fontSize(13).fillColor("#666b78").text(data.subtitle);
    }
    doc.moveDown(data.subtitle ? 1.1 : 1.4);

    if (data.sections.length) {
      data.sections.forEach((section, index) => {
        if (index > 0) doc.moveDown(0.6);
        doc.font("Times-Bold").fontSize(16).fillColor("#202433").text(section.heading);
        if (section.body) {
          doc.moveDown(0.25).font("Times-Roman").fontSize(11).fillColor("#30343f").text(section.body, {
            lineGap: 3,
          });
        }
        if (section.points.length) {
          doc.moveDown(0.25);
          section.points.forEach((point) => {
            doc.font("Times-Roman").fontSize(11).fillColor("#30343f").list([point], {
              bulletRadius: 2,
              textIndent: 16,
              bulletIndent: 3,
              lineGap: 3,
            });
          });
        }
      });
    }

    if (data.content) {
      if (data.sections.length) doc.addPage();
      doc.font("Times-Bold").fontSize(16).fillColor("#202433").text("Document");
      doc.moveDown(0.4).font("Times-Roman").fontSize(11).fillColor("#30343f").text(data.content, {
        lineGap: 4,
        paragraphGap: 8,
      });
    }

    if (!data.sections.length && !data.content) {
      doc.font("Times-Roman").fontSize(11).fillColor("#30343f").text("No document content was provided.");
    }

    doc.end();
  });
};

export default generatePdf;
