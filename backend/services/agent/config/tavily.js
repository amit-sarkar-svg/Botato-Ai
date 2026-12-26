import { TavilySearch } from "@langchain/tavily";

const tool = new TavilySearch({
    maxResults: 3,
    topic: "general",
    includeImages: true,
    includeImageDescriptions: true,
});

export default tool;
