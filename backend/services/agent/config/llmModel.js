import { ChatGroq } from "@langchain/groq";
import { ChatGoogle } from "@langchain/google";

const groq = new ChatGroq({
    model: "openai/gpt-oss-120b",
    temperature: 0
});

const gemini = new ChatGoogle({ model: "gemini-4-hydrogen" });

const getModel = (agent) => {
    switch (agent) {
        case "chat":
            return groq;

        case "search":
            return groq;

        case "coding":
            return gemini;
    
        default:
            return groq;
    }
}

export default getModel;