
import { useState } from 'react'
import { signInWithPopup } from 'firebase/auth'
import { FcGoogle } from 'react-icons/fc'
import { auth, googleProvider } from '../../utils/firebase'
import { createSession } from '../feature/getCurrentUser'
import './Home.css'
import { useDispatch, useSelector } from 'react-redux'
import { setUser } from '../redux/userSlice'

function Home() {

  const dispatch = useDispatch()
  const { userdata } = useSelector((state) => state.user)
  const [isSigningIn, setIsSigningIn] = useState(false)

  const [loginError, setLoginError] = useState('')

  const googleSignIn = async () => {
    setLoginError('')
    setIsSigningIn(true)

    try {
      const data = await signInWithPopup(auth, googleProvider)
      const user = await createSession(data.user)
      dispatch(setUser(user))
    } catch (error) {
      if (error.code !== 'auth/popup-closed-by-user') {
        const reason = error.response?.status ?? error.code ?? 'unknown error'
        setLoginError(`Sign-in failed (${reason}). Please try again.`)
      }
    } finally {
      setIsSigningIn(false)
    }
  }

  if (userdata !== null) {
    return null
  }

  return (
    <main className="botato-login-page">
      <section
        className="botato-login-card"
        aria-labelledby="botato-login-title"
      >
        <h1 id="botato-login-title">
          Welcome to BotatoAi
        </h1>

        <p>Please login to continue using the app.</p>

        {loginError && <p role="alert">{loginError}</p>}
        <button
          type="button"
          className="botato-google-button"
          onClick={googleSignIn}
          disabled={isSigningIn}
          aria-busy={isSigningIn}
        >
          {isSigningIn ? (
            <span className="botato-spinner" />
          ) : (
            <FcGoogle className="botato-google-icon" />
          )}

          <span>
            {isSigningIn
              ? 'Signing in...'
              : 'Continue with Google'}
          </span>
        </button>
      </section>
    </main>
  )
}

export default Home
