import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import getModel from "../config/llmModel.js";
import vectorStore from "../config/vectordb.js";
import redis from "../../../shared/redis/redis.js";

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
    const buffer = await fs.readFile(file.path);
    const imageUrl = `data:${file.mimetype};base64,${buffer.toString("base64")}`;
    const descriptionResponse = await getModel("imageAnalysis").invoke([
      new SystemMessage(
        "Create a detailed, factual, searchable description of this image for later question answering. Transcribe all legible text exactly, including labels, headings, numbers, and table content. Describe objects, people, layout, relationships, colors, and visible context. Mark uncertain readings as uncertain. Do not infer facts that are not visible.",
      ),
      new HumanMessage({
        content: [
          { type: "text", text: "Describe the complete image and extract its visible text." },
          { type: "image_url", image_url: { url: imageUrl } },
        ],
      }),
    ]);
    const description = Array.isArray(descriptionResponse?.content)
      ? descriptionResponse.content.map((part) => (typeof part === "string" ? part : part?.text ?? "")).join("\n")
      : descriptionResponse?.content;
    if (typeof description !== "string" || !description.trim()) {
      throw new Error("The image model returned no searchable description.");
    }

    const cleanDescription = `[${file.originalname || "Uploaded image"}]\n${description.trim()}`;
    if (state.userId && state.conversationId) {
      await redis.set(
        `rag:context:${state.userId}:${state.conversationId}`,
        cleanDescription,
        "EX",
        30 * 24 * 60 * 60,
      ).catch((error) => {
        console.warn("Could not cache extracted image description:", error.message);
      });

      try {
        const namespace = `u-${state.userId}-c-${state.conversationId}`;
        const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 1_200, chunkOverlap: 180 });
        const chunks = await splitter.createDocuments([cleanDescription], [{
          source: file.originalname || "uploaded-image",
          page: 1,
          mediaType: file.mimetype,
        }]);
        if (chunks.length) {
          const store = await vectorStore(namespace);
          const imageHash = createHash("sha256").update(buffer).digest("hex");
          const documents = chunks.map((chunk, index) => ({
            ...chunk,
            metadata: {
              ...chunk.metadata,
              userId: state.userId,
              documentHash: imageHash,
              chunk: index,
            },
          }));
          await store.addDocuments(documents, {
            ids: chunks.map((_chunk, index) => `${imageHash}-${index}`),
          });
        }
      } catch (error) {
        console.warn("Image vector indexing unavailable; cached description will be used:", error.message);
      }
    }

    const query = state.prompt?.trim() || "Describe this image.";
    const answer = await getModel("pdfrag").invoke([
      new SystemMessage(
        "Answer the user's question using only the supplied image description. Preserve exact visible text and numbers when relevant. Be clear about uncertainty and do not claim details absent from the description.",
      ),
      new HumanMessage(`User request:\n${query}\n\nImage description:\n${cleanDescription}`),
    ]);
    const content = Array.isArray(answer?.content)
      ? answer.content.map((part) => (typeof part === "string" ? part : part?.text ?? "")).join("\n")
      : answer?.content;
    return {
      ...state,
      agent: "imageAnalysis",
      ai_response: typeof content === "string" && content.trim()
        ? content.trim()
        : cleanDescription,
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
