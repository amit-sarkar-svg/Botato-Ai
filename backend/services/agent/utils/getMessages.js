import axios from 'axios'

export const getMessages = async (conversationId, userId) => {
  const { data } = await axios.get(
    `${process.env.CHAT_SERVICE}/get-messages/${encodeURIComponent(conversationId)}`,
    {
      headers: { 'x-user-id': userId },
      timeout: 15000,
    },
  )
  return data
}
