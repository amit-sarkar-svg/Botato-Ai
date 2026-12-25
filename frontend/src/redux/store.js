import { configureStore } from '@reduxjs/toolkit'
import messageReducer from './messageSlice'
import conversationReducer from './conversationSlice'
import userReducer from './userSlice'

const store = configureStore({
  reducer: {
    user: userReducer,
    conversation: conversationReducer,
    message: messageReducer,
  },
})

export default store