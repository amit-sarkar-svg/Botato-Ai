import api from '../../utils/axios'

async function sendMessage(payload, signal) {
  const { data } = await api.post('/api/agent/chat', payload, {
    signal,
    timeout: 180000,
  })
  return data
}

export default sendMessage
