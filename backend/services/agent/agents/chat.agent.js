import {
  AIMessage,
  HumanMessage,
  SystemMessage,
} from "@langchain/core/messages";
import getModel from "../config/llmModel.js";
import { getMemory } from "../config/memory.js";

const chatAgent = async (state) => {
  const llm = getModel("chat")

  const history = await getMemory(state.conversationId, state.userId)

  const systemPrompt = `You are a BotatoAi, an intelligent AI Assistant.

  Rules:
  - For simple questions, greetings, keep the response concise and to the point.
  - For complex questions, keep the response concise and to the point.
  - For technical questions, coding, educational use clean markdown.

  Formatting:
  - Use blank spaces after heading.
  - Use blank spaces after paragraph.
  - Use blank spaces after sentence.
  - Use blank spaces after colon.
  - Use blank spaces after period.
  - Use bullet points for lists.
  - Never generate large walls of text.
  - Keep the response concise and to the point.
  - Use fenced code blocks with language tags for code.
  - Use inline code for short code snippets.
  - Use tables for data.
  - Use lists for points.
  - Use quotes for long responses.
  - Never write headings and content on the same line.`

  const messages = [
    new SystemMessage(systemPrompt),
    ...history.map((message) =>
      message.role === "assistant"
        ? new AIMessage(message.content)
        : new HumanMessage(message.content),
    ),
  ]

  const response = await llm.invoke(messages)

  return {
    ...state,
    ai_response: response.content
  }
}

export default chatAgent;
