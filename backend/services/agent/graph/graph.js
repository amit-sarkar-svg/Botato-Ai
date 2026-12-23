import { StateGraph } from "@langchain/langgraph";
import agentState from "./state.js";
import router from "./router.js";
import chatAgent from "../agents/chat.agent.js";
import searchagent from "../agents/search.agent.js";
import codingAgent from "../agents/coding.agent.js";
import pdfGenAgent from "../agents/pdfGen.agent.js";
import pptGenAgent from "../agents/pptGen.agent.js";
import imageGenAgent from "../agents/imageGen.agent.js";

const workflow = new StateGraph(agentState);

workflow.addNode("router", router);
workflow.addNode("chat", chatAgent);
workflow.addNode("search", searchagent);
workflow.addNode("coding", codingAgentagent);
workflow.addNode("pdf", pdfGenAgentagent);
workflow.addNode("ppt", pptGenAgentagent);
workflow.addNode("image", imageGenAgent);


workflow.addEdge("__start__","router")
workflow.addConditionalEdges("router", (state)=>{
    switch (state.agent) {
        case "chat":
            return "chat";     
        
        case "search":
            return "search";

        case "coding":
            return "coding";

        case "pdf":
            return "pdf";

        case "ppt":
            return "ppt";

        case "image":
            return "image";
    
        default:
            return "chat";
    }
},{
    chat: "chat",
    search: "search",
    coding: "coding",
    pdf: "pdf",
    ppt: "ppt",
    image: "image",
})
workflow.addEdge("search", "chat")

workflow.addEdge("chat", "__end__")
workflow.addEdge("search", "__end__")
workflow.addEdge("coding", "__end__")
workflow.addEdge("pdf", "__end__")
workflow.addEdge("ppt", "__end__")
workflow.addEdge("image", "__end__")

const graph = workflow.compile()
export default graph;