import React from 'react'
import { signInWithPopup } from 'firebase/auth'
import { auth, googleProvider } from '../utils/firebase'
import api from '../utils/axios'

function App() {

  const handllelogin = async (token) => {
    try {
      const {data} = await api.post("auth/login", { token })
      console.log(data)

    } 
    catch (error) {
      console.log('Login failed:', error)
    }
  }

  const googleSignIn = async () => {
    try {
      const data = await signInWithPopup(auth, googleProvider)
      const token = await data.user.getIdToken()

      console.log(data)
      await handllelogin(token)

    } 
    catch (error) {
      console.error('Google sign-in failed:', error)
    }
  }

  return (
    <div className="flex items-center justify-center h-screen">
      <button
        type="button"
        onClick={googleSignIn}
        className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
      >
        continue with google
      </button>
    </div>
  )
}

export default App
