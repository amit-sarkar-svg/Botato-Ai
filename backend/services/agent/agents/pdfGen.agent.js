import { specialistReply } from "./specialistReply.js";

const pdfGenAgent = async (params) => {
    return specialistReply(
        params,
        "You are Botato AI's document specialist. Help draft, organize, summarize, and revise PDF-ready content. Be clear about what can be done from the text provided; do not claim to have edited or read an unprovided file.",
    );
}

export default pdfGenAgent;
