import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import getModel from "../config/llmModel.js";

export const specialistReply = async (state, instructions, modelName = "chat") => {
  const response = await getModel(modelName).invoke([
    new SystemMessage(instructions),
    new HumanMessage(state.prompt),
  ]);
  const content = Array.isArray(response?.content)
    ? response.content
        .map((part) => (typeof part === "string" ? part : part?.text ?? ""))
        .join("")
    : response?.content;

  return {
    ...state,
    ai_response: typeof content === "string" ? content : "",
  };
};
