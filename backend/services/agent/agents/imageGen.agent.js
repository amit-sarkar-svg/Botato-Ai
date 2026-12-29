import { randomUUID } from "node:crypto";
import axios from "axios";
import getModel from "../config/llmModel.js";
import { uploadToS3 } from "../utils/uploadToS3.js";
import { getFromS3 } from "../utils/getFroms3.js";

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const SIGNED_URL_SECONDS = 7 * 24 * 60 * 60;

const responseText = (content) => {
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : part?.text ?? ""))
      .join(" ")
      .trim();
  }
  return "";
};

const getImageType = (buffer, header = "") => {
  const contentType = header.split(";")[0].trim().toLowerCase();
  if (["image/png", "image/jpeg", "image/webp", "image/gif"].includes(contentType)) {
    return contentType;
  }
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return "image/png";
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  if (["GIF87a", "GIF89a"].includes(buffer.toString("ascii", 0, 6))) {
    return "image/gif";
  }
  return null;
};

const extensionFor = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

const failureReply = (state, error, phase) => {
  console.error("Image agent failed:", JSON.stringify({
    phase,
    code: error?.Code || error?.code || error?.name || "UnknownError",
    status: error?.$metadata?.httpStatusCode || error?.response?.status || null,
    message: error?.message || "unknown error",
  }));
  let message = "Image generation is temporarily unavailable. Please try again shortly.";
  const status = error?.response?.status;

  if (status === 402) {
    message = process.env.POLLINATIONS_API_KEY
      ? "The image provider rate limit was reached. Please retry after its cooldown."
      : "The free image limit was reached. Wait about 45 seconds, or configure POLLINATIONS_API_KEY for authenticated generation.";
  } else if (status === 401 || status === 403) {
    message = "The image provider rejected this request. Check POLLINATIONS_API_KEY and its permissions.";
  } else if (phase === "storage") {
    const code = error?.Code || error?.code || error?.name;
    if (code === "NoSuchBucket") {
      message = "The image was generated, but the configured S3 bucket does not exist. Check AWS_BUCKET_NAME.";
    } else if (code === "AccessDenied" || code === "AllAccessDisabled") {
      message = "The image was generated, but AWS denied access. Grant the agent role s3:PutObject and s3:GetObject access to the configured bucket.";
    } else if (code === "InvalidAccessKeyId" || code === "SignatureDoesNotMatch") {
      message = "The image was generated, but AWS rejected the configured credentials. Check AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY.";
    } else if (code === "PermanentRedirect" || code === "AuthorizationHeaderMalformed") {
      message = "The image was generated, but the S3 region is incorrect. Set AWS_REGION to the bucket's region.";
    } else {
      message = "The image was generated, but S3 storage failed. Check the agent service log for the AWS error code.";
    }
  } else if (phase === "prompt") {
    message = "I could not prepare the image prompt. Please try again.";
  }

  return {
    ...state,
    ai_response: message,
    images: [],
    artifacts: [],
  };
};

const imageGenAgent = async (state) => {
  let phase = "prompt";
  let temporaryImageUrl;
  try {
    const request = typeof state.prompt === "string" ? state.prompt.trim() : "";
    if (!request) throw new Error("A non-empty image request is required.");

    const model = getModel("image");
    const promptResponse = await model.invoke(`
You are Botato AI's image prompt specialist. Turn the user's request into one clear, detailed image prompt.
Describe the subject, composition, lighting, palette, background, and visual style.
Keep the result between 50 and 700 characters. Do not add commentary or quote the prompt.

User request: ${request}
`);
    const imagePrompt = responseText(promptResponse?.content) || request;

    phase = "generation";
    const encodedPrompt = encodeURIComponent(imagePrompt);
    const apiKey = process.env.POLLINATIONS_API_KEY;
    const generationUrl = apiKey
      ? `https://gen.pollinations.ai/image/${encodedPrompt}`
      : `https://image.pollinations.ai/prompt/${encodedPrompt}`;
    const providerUrl = new URL(generationUrl);
    providerUrl.searchParams.set("width", "768");
    providerUrl.searchParams.set("height", "768");
    if (!apiKey) temporaryImageUrl = providerUrl.toString();
    const imageResponse = await axios.get(generationUrl, {
      responseType: "arraybuffer",
      timeout: 120000,
      maxContentLength: MAX_IMAGE_BYTES,
      headers: {
        Accept: "image/png,image/jpeg,image/webp,image/gif",
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      params: { width: 768, height: 768 },
    });

    const buffer = Buffer.from(imageResponse.data);
    if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) {
      throw new Error("Image provider returned an empty or oversized image.");
    }
    const contentType = getImageType(buffer, imageResponse.headers?.["content-type"]);
    if (!contentType) {
      throw new Error("Image provider returned a non-image response.");
    }

    phase = "storage";
    const key = `generated/${state.userId}/${randomUUID()}.${extensionFor[contentType]}`;
    await uploadToS3(key, buffer, contentType);
    const url = await getFromS3(key, SIGNED_URL_SECONDS);
    const images = [{
      url,
      name: `generated-image.${extensionFor[contentType]}`,
      description: request,
    }];

    return {
      ...state,
      ai_response: "Your image is ready.",
      images,
      artifacts: [],
    };
  } catch (error) {
    if (phase === "storage" && temporaryImageUrl) {
      console.warn("S3 storage failed; returning temporary provider image URL.", {
        code: error?.Code || error?.code || error?.name || "UnknownError",
        status: error?.$metadata?.httpStatusCode || null,
      });
      return {
        ...state,
        ai_response: "Your image is ready. S3 storage is unavailable, so this is a temporary image link.",
        images: [{
          url: temporaryImageUrl,
          name: "generated-image",
          description: typeof state.prompt === "string" ? state.prompt.trim() : "Generated image",
        }],
        artifacts: [],
      };
    }
    return failureReply(state, error, phase);
  }
};

export default imageGenAgent;
