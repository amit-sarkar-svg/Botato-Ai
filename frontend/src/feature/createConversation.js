import api from '../../utils/axios'

export async function createConversation(title, signal) {
  return (
    await api.post('/api/chat/create-conversation', { title }, { signal })
  ).data
}
