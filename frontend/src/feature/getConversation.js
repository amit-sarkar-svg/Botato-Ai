import api from '../../utils/axios'

export async function listConversations(signal) {
  return (await api.get('/api/chat/get-conversation', { signal })).data
}

