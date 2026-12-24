import api from '../../utils/axios'

export async function listConversations(signal) {
  return (await api.get('/api/chat/get-conversation', { signal })).data
}

export async function getMessages(id, signal) {
  return (
    await api.get('/api/chat/get-messages/' + encodeURIComponent(id), {
      signal,
    })
  ).data
}

export async function renameConversation(conversationId, title) {
  return (
    await api.post('/api/chat/update-conversation', { conversationId, title })
  ).data
}

export async function runAgent(conversationId, prompt, signal) {
  return (
    await api.post(
      '/api/agent/chat',
      { conversationId, prompt },
      { signal, timeout: 180000 },
    )
  ).data
}

export const logout = () => api.get('/api/auth/logout')
