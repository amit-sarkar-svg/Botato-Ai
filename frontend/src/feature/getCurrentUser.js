import api from '../../utils/axios'
import { auth } from '../../utils/firebase'

export async function createSession(firebaseUser) {
  const token = await firebaseUser.getIdToken()
  const { data } = await api.post('/api/auth/login', { token }, { timeout: 15000 })
  if (!data?.user) throw new Error('Login returned no user')
  return data.user
}

export default async function getCurrentUser() {
  try {
    const { data } = await api.get('/api/me', { timeout: 10000 })
    if (!data?.user) throw new Error('Session check returned no user')
    try {
      const profile = await api.get('/api/auth/profile', { timeout: 10000 })
      if (profile.data?.user) return profile.data.user
    } catch (error) {
      console.warn('GET /api/auth/profile failed; using session snapshot', error.response?.status ?? error.message)
    }
    return data.user
  } catch (error) {
    if (error.response?.status !== 401) {
      console.warn('GET /api/me failed', error.response?.status ?? error.message)
    }
  }

  // Firebase restores persisted sign-in asynchronously on refresh.
  await auth.authStateReady()
  return auth.currentUser ? createSession(auth.currentUser) : null
}
