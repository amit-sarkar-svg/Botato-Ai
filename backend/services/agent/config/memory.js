import redis from "../../../shared/redis/redis.js";
import { getMessages as loadMessages } from "../utils/getMessages.js";

const MEMORY_LIMIT = 20;
const MEMORY_TTL_SECONDS = 24 * 60 * 60;

const memoryKey = (conversationId, userId) =>
  `messages:${userId}:${conversationId}`;

const normalizeImages = (images) =>
  Array.isArray(images)
    ? images
        .map((image) => {
          if (typeof image === "string") return { url: image };
          if (!image || typeof image.url !== "string") return null;
          return {
            url: image.url,
            ...(typeof image.description === "string"
              ? { description: image.description }
              : {}),
          };
        })
        .filter(Boolean)
    : [];

const normalizeMessages = (messages) =>
  Array.isArray(messages)
    ? messages
        .filter(
          (message) =>
            message &&
            ["user", "assistant"].includes(message.role) &&
            typeof message.content === "string",
        )
        .map((message) => ({
          role: message.role,
          content: message.content,
          images: normalizeImages(message.images),
        }))
        .slice(-MEMORY_LIMIT)
    : [];

const readCache = async (key) => {
  try {
    const cached = await redis.get(key);
    if (!cached) return null;
    const parsed = JSON.parse(cached);
    return Array.isArray(parsed) ? normalizeMessages(parsed) : null;
  } catch (error) {
    console.warn("Conversation cache read failed; using stored messages:", error.message);
    return null;
  }
};

const writeCache = async (key, messages) => {
  try {
    await redis.set(
      key,
      JSON.stringify(messages.slice(-MEMORY_LIMIT)),
      "EX",
      MEMORY_TTL_SECONDS,
    );
    return true;
  } catch (error) {
    console.warn("Conversation cache write failed:", error.message);
    return false;
  }
};

export const getMemory = async (conversationId, userId) => {
  const key = memoryKey(conversationId, userId);
  const cached = await readCache(key);
  if (cached) return cached;

  const stored = normalizeMessages(await loadMessages(conversationId, userId));
  await writeCache(key, stored);
  return stored;
};

export const addMessage = async (
  conversationId,
  userId,
  role,
  content,
  images = [],
) => {
  if (!["user", "assistant"].includes(role) || typeof content !== "string") {
    return false;
  }

  const key = memoryKey(conversationId, userId);
  const cached = await readCache(key);
  const messages = cached ?? [];
  messages.push({ role, content, images: normalizeImages(images) });
  return writeCache(key, messages);
};
