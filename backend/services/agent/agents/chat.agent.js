import {
  AIMessage,
  HumanMessage,
  SystemMessage,
} from "@langchain/core/messages";
import getModel from "../config/llmModel.js";
import { getMemory } from "../config/memory.js";

const chatAgent = async (state) => {
  const llm = getModel("chat");

  const history = await getMemory(state.conversationId, state.userId);
  const searchResults = Array.isArray(state.searchResults)
    ? state.searchResults
    : [];
  const images = Array.isArray(state.images) ? state.images : [];

  const searchContext = searchResults.length
    ? `Web search results:\n${searchResults
        .map(
          (result, index) =>
            `${index + 1}. ${result.title}\n${result.content}\n${result.url}`,
        )
        .join("\n\n")}`
    : "";

  const imageContext = images.length
    ? `Related image URLs:\n${images.map((image) => image.url).join("\n")}`
    : "";

  const searchFailureInstruction = state.searchFailed
    ? "Web search failed. Tell the user that live results are unavailable and do not invent current facts. You may still answer from general knowledge, clearly labeling it as such."
    : "";

  const systemPrompt = `You are a BotatoAi, an intelligent AI Assistant.

  ${searchContext}
  ${searchFailureInstruction}

  ${imageContext}
  Use the provided search results and image URLs when relevant. Include source links for claims drawn from search results.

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
  - When the user asks for a table, return a valid GitHub Flavored Markdown table with a header row and separator row.
  - Use tables for comparisons or structured data when they improve readability.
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

  const response = await llm.invoke(messages);
  const aiResponse = Array.isArray(response?.content)
    ? response.content
        .map((part) => (typeof part === "string" ? part : part?.text ?? ""))
        .join("")
    : response?.content;

  return {
    ...state,
    ai_response: typeof aiResponse === "string" ? aiResponse : "",
    images,
  };
}

export default chatAgent;
