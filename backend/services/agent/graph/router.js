import getModel from "../config/llmModel.js";

const router = async (state) => {
  const llm = getModel("router");
  const prompt = `you are an agent router.
    Available agents:
    - chat
    - search
    - coding
    - pdf
    - ppt
    - image

    Rules:
    chat:
    general conversation,
    explanations,
    learning,
    questions,

    search:
    current events,
    latest information,
    news,
    recent developments,
    internet lookup,

    coding:
    writing, debugging, reviewing, or explaining code,
    programming tasks,

    pdf:
    creating, editing, summarizing, or extracting content from PDF files,

    ppt:
    creating, editing, or outlining presentations and slide decks,

    image:
    generating, editing, or analyzing images,

    Return only one word:
    chat
    search
    coding
    pdf
    ppt
    image

    User Query: ${state.prompt}`;

  const response = await llm.invoke(prompt);
  return {
    ...state,
    agent: response.content.trim().toLowerCase(),
  };
};

export default router;
