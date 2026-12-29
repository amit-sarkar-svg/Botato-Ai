import { randomUUID } from "node:crypto";
import getModel from "../config/llmModel.js";
import { getFromS3 } from "../utils/getFroms3.js";
import generatePdf, { normalizePdfDocument } from "../utils/generatePdf.js";
import { uploadToS3 } from "../utils/uploadToS3.js";

const MAX_EMBEDDED_PDF_BYTES = 60 * 1024;

const responseText = (content) => {
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : part?.text ?? ""))
      .join("\n")
      .trim();
  }
  return "";
};

const parseDocument = (text, request) => {
  const unwrapped = text
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/, "")
    .trim();
  try {
    const parsed = JSON.parse(unwrapped);
    return normalizePdfDocument(parsed);
  } catch {
    const firstBrace = unwrapped.indexOf("{");
    const lastBrace = unwrapped.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return normalizePdfDocument(
          JSON.parse(unwrapped.slice(firstBrace, lastBrace + 1)),
        );
      } catch {
        // Use the model response as document prose when it is not valid JSON.
      }
    }
    return normalizePdfDocument({
      title: request.slice(0, 100) || "Generated document",
      sections: unwrapped
        ? [{ heading: "Overview", body: unwrapped }]
        : [],
    });
  }
};

const safeFileName = (title) => {
  const slug = title
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .slice(0, 70)
    .toLowerCase();
  return `${slug || "botato-document"}.pdf`;
};

const pdfGenAgent = async (state) => {
  const request = typeof state.prompt === "string" ? state.prompt.trim() : "";
  if (!request) {
    return {
      ...state,
      ai_response: "Please describe the PDF you want me to create.",
      artifacts: [],
    };
  }

  let phase = "model";
  let document;
  let buffer;
  try {
    const model = getModel("pdf");
    const result = await model.invoke(`
You are Botato AI's document writer. Create a useful, accurate PDF document for the user's request.
Return only valid JSON without markdown fences or commentary, using this shape:
{
  "title": "Document title",
  "subtitle": "Optional subtitle",
  "sections": [
    { "heading": "Section heading", "points": ["Concise point"], "body": "Optional paragraph" }
  ],
  "content": "Optional additional prose"
}
Create 3 to 8 sections when the request suits a structured document. Use clear, concise writing. Do not claim facts that are not supported by the request or your general knowledge.

User request:
${request}
`);
    document = parseDocument(responseText(result?.content), request);
    phase = "render";
    buffer = await generatePdf(document);
    if (!buffer.length || buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      throw new Error("PDF renderer returned an invalid document.");
    }

    const fileName = safeFileName(document.title);
    const key = `generated/${state.userId}/${randomUUID()}.pdf`;
    phase = "upload";
    await uploadToS3(key, buffer, "application/pdf");
    phase = "sign";
    const url = await getFromS3(key, 7 * 24 * 60 * 60);
    const artifact = {
      id: 0,
      name: fileName,
      type: "pdf",
      url,
    };

    return {
      ...state,
      agent: "pdf",
      ai_response: `Created **${document.title}** as a PDF. Open it from the Artifacts panel to preview or download it.`,
      artifacts: [artifact],
    };
  } catch (error) {
    console.error("PDF agent failed:", JSON.stringify({
      phase,
      name: error?.name || "Error",
      code: error?.Code || error?.code || null,
      status: error?.$metadata?.httpStatusCode || null,
      message: error?.message || "unknown error",
    }));
    if (["upload", "sign"].includes(phase) && buffer?.length <= MAX_EMBEDDED_PDF_BYTES) {
      const fileName = safeFileName(document?.title || "botato-document");
      return {
        ...state,
        agent: "pdf",
        ai_response: `Created **${document?.title || "your document"}** as a PDF. S3 is unavailable, so the PDF is attached directly to this conversation.`,
        artifacts: [{
          id: 0,
          name: fileName,
          type: "pdf",
          url: `data:application/pdf;base64,${buffer.toString("base64")}`,
        }],
      };
    }
    return {
      ...state,
      agent: "pdf",
      ai_response: phase === "model"
        ? "I couldn't draft the PDF content. Check the PDF agent model configuration and logs, then try again."
        : phase === "render"
          ? "I couldn't render the PDF. Check the PDF agent renderer logs, then try again."
          : buffer?.length > MAX_EMBEDDED_PDF_BYTES
            ? "The PDF was generated, but S3 is unavailable and the file is too large to attach directly. Check the PDF agent logs and S3 bucket permissions."
            : "I couldn't save the PDF. Check the PDF agent logs and S3 bucket permissions, then try again.",
      artifacts: [],
    };
  }
};

export default pdfGenAgent;
