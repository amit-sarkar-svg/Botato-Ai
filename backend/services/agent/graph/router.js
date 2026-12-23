import { Annotation } from "@langchain/langgraph";

const router = async (params) => {
    const { agentState } = params;
    const graphRouter = Annotation.Router(agentState, {
        prompt: async (prompt) => {
            console.log("Prompt received:", prompt);
            return prompt;
        },
        ai_response: async (ai_response) => {
            console.log("AI Response received:", ai_response);
            return ai_response;
        },
    });

    return graphRouter;
};

export default router;