import { Annotation } from "@langchain/langgraph";

const agentState = Annotation.Root({
    prompt: Annotation(),
    ai_response: Annotation(),
    agent: Annotation(),
    conversationId: Annotation(),
    userId: Annotation(),
    searchResults: Annotation(),
    images: Annotation(),
    searchFailed: Annotation(),
    artifacts: Annotation(),
    file: Annotation(),
    hasRagContext: Annotation(),
    ragContext: Annotation(),
})

export default agentState
