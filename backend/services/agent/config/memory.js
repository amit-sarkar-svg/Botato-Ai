import redis from "../../../shared/redis/redis.js"
import { getMessages } from "../utils/getMessages.js"

const memoryKey = (conversationId, userId) =>
    `messages:${userId}:${conversationId}`

export const getMemory = async (conversationId, userId) => {
    const key = memoryKey(conversationId, userId)
    const cached = await redis.get(key)
    if (cached) return JSON.parse(cached)

    const messages = (await getMessages(conversationId, userId)).slice(-20)
    await redis.set(key, JSON.stringify(messages), "EX", 24 * 60 * 60)
    return messages
}

export const addMessage = async (conversationId, userId, role, content) => {
    const key = memoryKey(conversationId, userId)
    try {
        const rawMessages = await redis.get(key)
        const messages = rawMessages ? JSON.parse(rawMessages) : []
        messages.push({role, content})
    
        if(messages.length > 20){
            messages.shift()
        }
        await redis.set(key, JSON.stringify(messages), "EX",24*60*60)
    } catch (error) {
        console.error("Error adding message to Redis:", error)
        throw error
    }   
}
