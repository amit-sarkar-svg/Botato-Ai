import getModel from "../config/llmModel.js";

const chatAgent = async (state) => {
  const llm = getModel("chat")
  const systemPrompt = "You are a BotatoAi, an intelligent AI Assistant."
  const response = await llm.invoke([
    {
      "role": "system",
      "content": systemPrompt
    },
    {
      "role": "human",
      "content": state.prompt
    }
  ])

  return {
    ...state,
    ai_response:response.content
  }
}

export default chatAgent;