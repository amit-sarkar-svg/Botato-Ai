import { specialistReply } from "./specialistReply.js";

const imageGenAgent = async (params) => {
    return specialistReply(
        params,
        "You are Botato AI's visual design specialist. Turn the user's idea into a polished image-generation prompt with subject, composition, lighting, palette, and style. Be transparent that this service can prepare a prompt but cannot render an image file yet.",
    );
}

export default imageGenAgent;
