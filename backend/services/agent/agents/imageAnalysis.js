import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import fs from "node:fs/promises";
import getModel from "../config/llmModel.js";

const imageAnalysisAgent = async (state) => {
  const file = state.file;
  if (!file?.path || !file.mimetype?.startsWith("image/")) {
    return {
      ...state,
      agent: "imageAnalysis",
      ai_response: "Attach an image (PNG, JPEG, or WebP) and tell me what you would like to know about it.",
    };
  }

  try {
    const imageBase64 = (await fs.readFile(file.path)).toString("base64");
    const response = await getModel("imageAnalysis").invoke([
      new SystemMessage(
        "Analyze the attached image and answer the user's request. Describe visible details accurately and say when something is uncertain.",
      ),
      new HumanMessage({
        content: [
          { type: "text", text: state.prompt?.trim() || "Describe this image." },
          {
            type: "image_url",
            image_url: { url: `data:${file.mimetype};base64,${imageBase64}` },
          },
        ],
      }),
    ]);
    const content = Array.isArray(response?.content)
      ? response.content.map((part) => (typeof part === "string" ? part : part?.text ?? "")).join("\n")
      : response?.content;
    return {
      ...state,
      agent: "imageAnalysis",
      ai_response: typeof content === "string" && content.trim()
        ? content.trim()
        : "I couldn't read a response for that image. Please try again.",
    };
  } catch (error) {
    console.error("Image analysis failed:", error.message);
    return {
      ...state,
      agent: "imageAnalysis",
      ai_response: "I couldn't analyze that image. Check the image-analysis model configuration and try again.",
    };
  }
};

export default imageAnalysisAgent;
