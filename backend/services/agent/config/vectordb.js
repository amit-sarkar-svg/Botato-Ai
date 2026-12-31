import { PineconeStore } from "@langchain/pinecone";
import embeddings from "./embeddings.js";
import dotenv from "dotenv";

dotenv.config();

const vectorStore = async (namespace) => {
  const apiKey = process.env.PINECONE_API_KEY;
  const endpoint = process.env.PINECONE_ENDPOINT;
  if (!apiKey || !endpoint) {
    throw new Error("PINECONE_API_KEY and PINECONE_ENDPOINT are required for PDF retrieval.");
  }

  let indexHostUrl;
  try {
    const parsedEndpoint = new URL(endpoint);
    if (!/^https?:$/.test(parsedEndpoint.protocol)) throw new Error("Invalid protocol");
    indexHostUrl = parsedEndpoint.toString().replace(/\/$/, "");
  } catch {
    throw new Error("PINECONE_ENDPOINT must be a valid Pinecone index URL.");
  }

  return PineconeStore.fromExistingIndex(embeddings, {
    pineconeConfig: {
      // The endpoint is the data-plane host, so it does not require a control
      // plane lookup. The index name is still used by the SDK for request metadata.
      indexName: process.env.PINECONE_INDEX_NAME || "botato-rag",
      config: { apiKey },
      indexHostUrl,
    },
    namespace,
    textKey: "text",
    maxConcurrency: 2,
  });
};

export default vectorStore;
