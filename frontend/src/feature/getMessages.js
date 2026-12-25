import api from '../../utils/axios'

async function getMessages(id, signal) {
  const { data } = await api.get(
    `/api/chat/get-messages/${encodeURIComponent(id)}`,
    { signal },
  )
  return data
}

export default getMessages
