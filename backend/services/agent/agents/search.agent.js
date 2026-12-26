import tool from "../config/tavily.js";

const searchagent = async (state) => {
  const inputImages = Array.isArray(state.images) ? state.images : [];
  try {
    const response = await tool.invoke({ query: state.prompt });
    const searchResults = Array.isArray(response?.results)
      ? response.results
          .filter((result) => result && typeof result.content === "string")
          .map((result) => ({
            title: typeof result.title === "string" ? result.title : "Search result",
            url: typeof result.url === "string" ? result.url : "",
            content: result.content,
          }))
      : [];
    const images = Array.isArray(response?.images)
      ? response.images
          .map((image) =>
            typeof image === "string"
              ? { url: image }
              : image && typeof image.url === "string"
                ? {
                    url: image.url,
                    ...(typeof image.description === "string"
                      ? { description: image.description }
                      : {}),
                  }
                : null,
          )
          .filter(Boolean)
      : [];

    const searchFailed = Boolean(response?.error) || searchResults.length === 0;
    return {
      ...state,
      searchResults,
      images: [...inputImages, ...images],
      searchFailed,
    };
  } catch (error) {
    console.warn("Web search failed:", error.message);
    return {
      ...state,
      searchResults: [],
      images: inputImages,
      searchFailed: true,
    };
  }
};

export default searchagent;
