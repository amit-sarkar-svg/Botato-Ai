import api from '../../utils/axios'

export async function updateConversation(payload) {
  const { data } = await api.post('/api/chat/update-conversation', payload)
  return data
}
