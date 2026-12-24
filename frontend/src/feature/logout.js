import api from '../../utils/axios'

export default async function logout() {
  const { data } = await api.get('/api/auth/logout')
  return data
}
