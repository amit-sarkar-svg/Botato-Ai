import getModel from "../config/llmModel.js";

const normalizeAgent = (value) => {
  const normalized = String(value ?? "").trim().toLowerCase();
  if (normalized === "imageanalysis") return "imageAnalysis";
  return ["chat", "search", "coding", "pdf", "pdfrag", "ppt", "image", "imageAnalysis"].includes(value)
    ? value
    : null;
};

const router = async (state) => {
  const requested = normalizeAgent(state.agent);
  if (requested && requested !== "auto") {
    return { ...state, agent: requested };
  }

  // Uploaded files route by their parsed MIME type before text classification.
  if (state.file?.mimetype === "application/pdf") {
    return { ...state, agent: "pdfrag" };
  }
  if (state.file?.mimetype?.startsWith("image/")) {
    return { ...state, agent: "imageAnalysis" };
  }
  if (state.hasRagContext) {
    return { ...state, agent: "pdfrag" };
  }

  const llm = getModel("router");
  const prompt = `Choose the best task agent for this request. Return one lowercase name only.
Available agents: chat, search, coding, pdf, pdfrag, ppt, image, imageAnalysis.
- chat: general conversation, explanations, learning, questions
- search: current information, news, recent developments, web lookup
- coding: writing, debugging, reviewing, or explaining code
- pdf: create a new PDF document
- pdfrag: answer questions about previously uploaded PDF or image content
- ppt: create or outline a presentation
- image: generate an image
- imageAnalysis: analyze an uploaded image

User request: ${state.prompt}`;

  const response = await llm.invoke(prompt);
  const content = Array.isArray(response?.content)
    ? response.content.map((part) => part?.text ?? "").join(" ")
    : response?.content;
  const match = String(content ?? "").trim().match(/\b(chat|search|coding|pdf|pdfrag|ppt|image|imageanalysis)\b/i)?.[1];
  return {
    ...state,
    agent: normalizeAgent(match) || "chat",
  };
};

export default router;
