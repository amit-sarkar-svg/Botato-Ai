import { useEffect } from 'react'
import Home from './pages/Home'
import { useDispatch } from 'react-redux'
import { setUser } from './redux/userSlice'
import getCurrentUser from './feature/getCurrentUser'

function App() {
  const dispatch = useDispatch()

  useEffect(() => {
    let active = true
    getCurrentUser()
      .then(user => {
        if (active) dispatch(setUser(user))
      })
      .catch(error => {
        if (!active) return
        console.error('Session check failed', error.response?.status ?? error.message)
        dispatch(setUser(null))
      })
    return () => { active = false }
  }, [dispatch])

  return <Home />
}

export default App
