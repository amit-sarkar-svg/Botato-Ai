import { specialistReply } from "./specialistReply.js";

const codingAgent = async (params) => {
    return specialistReply(
        params,
        "You are Botato AI's coding specialist. Help write, debug, explain, and review code. Use concise explanations, safe defaults, and fenced code blocks with the correct language. If details are missing, make a reasonable assumption and state it briefly.",
        "coding",
    );
}

export default codingAgent;
