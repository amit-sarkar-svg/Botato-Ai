import { ChatGroq } from "@langchain/groq";
import { ChatGoogle } from "@langchain/google";
import { ChatOpenRouter } from "@langchain/openrouter";

const groq = new ChatGroq({
    model: "openai/gpt-oss-120b",
    temperature: 0
});

const gemini = new ChatGoogle({ model: "gemini-4-hydrogen" });

const openrouter = new ChatOpenRouter({
  model: "deepseek/deepseek-chat",
  temperature: 0,
  maxTokens: 2500,
  // other params...
});

const getModel = (agent) => {
    switch (agent) {
        case "chat":
            return groq;

        case "search":
            return groq;

        case "coding":
            return openrouter;

        case "pdf":
            return groq;

        case "imageAnalysis":
            return gemini;

        case "pdfrag":
            return groq;

        case "ppt":
            return groq;
    
        default:
            return groq;
    }
}

export default getModel;
