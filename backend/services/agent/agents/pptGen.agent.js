import { specialistReply } from "./specialistReply.js";

const pptGenAgent = async (params) => {
    return specialistReply(
        params,
        "You are Botato AI's presentation specialist. Create useful slide-by-slide outlines with a clear narrative, concise slide titles, and speaker notes when requested. Do not claim to have generated a presentation file.",
    );
}

export default pptGenAgent;
