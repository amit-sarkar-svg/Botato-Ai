import api from '../../utils/axios'

async function sendMessage(payload, signal, file = null) {
  const body = file ? (() => {
    const form = new FormData()
    for (const [key, value] of Object.entries(payload)) form.append(key, value)
    form.append('file', file)
    return form
  })() : payload
  const { data } = await api.post('/api/agent/chat', body, {
    signal,
    timeout: 180000,
  })
  return data
}

export default sendMessage
