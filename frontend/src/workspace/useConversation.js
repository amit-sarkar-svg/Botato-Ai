import { useEffect, useRef, useState, useCallback } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { createConversation } from '../feature/createConversation'
import getMessages from '../feature/getMessages'
import sendMessage from '../feature/sendMessage'
import { updateConversation } from '../feature/updateConversation'
import {
  addMessage,
  setMessages,
  setSelectedConversation,
} from '../redux/messageSlice'
import { listConversations } from '../feature/getConversation'

export function useConversation(user) {
  const dispatch = useDispatch()
  const messages = useSelector((state) => state.message.messages)
  const [history, setHistory] = useState([])
  const [id, setId] = useState(null)
  const [events, setEvents] = useState([])
  const [running, setRunning] = useState(false)
  const [loading, setLoading] = useState(false)
  const [listing, setListing] = useState(Boolean(user))
  const [error, setError] = useState('')
  const [listError, setListError] = useState('')
  const read = useRef(null)
  const run = useRef(null)
  const list = useRef(null)
  const refresh = useCallback(async () => {
    if (!user) return
    list.current?.abort()
    const controller = (list.current = new AbortController())

    try {
      const rows = await listConversations(controller.signal)
      if (!controller.signal.aborted) {
        setHistory(rows)
        setListError('')
      }
    } catch {
      if (!controller.signal.aborted)
        setListError('Could not load conversations.')
    } finally {
      if (!controller.signal.aborted) setListing(false)
    }
  }, [user])
  useEffect(() => {
    void refresh()
    return () => {
      list.current?.abort()
      read.current?.abort()
      run.current?.abort()
    }
  }, [refresh])

  async function select(next) {
    if (run.current) return
    read.current?.abort()
    setId(next)
    dispatch(setSelectedConversation(next))
    setError('')
    dispatch(setMessages([]))
    setEvents([])
    setLoading(Boolean(next))
    if (!next) return
    const controller = (read.current = new AbortController())
    try {
      const rows = await getMessages(next, controller.signal)
      if (!controller.signal.aborted) dispatch(setMessages(rows))
    } catch {
      if (!controller.signal.aborted)
        setError('Could not load this conversation. Reopen it to retry.')
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  async function send(prompt, agent = 'auto', file = null) {
    if (!user || run.current || loading || !prompt.trim()) return
    const controller = (run.current = new AbortController())
    let current = id
    setRunning(true)
    setError('')
    const event = (label, state) =>
      setEvents((items) => [...items, { label, state, time: Date.now() }])
    try {
      if (!current) {
        const row = await createConversation(
          prompt.split('\n')[0].slice(0, 64),
          controller.signal,
        )
        current = row._id
        setId(current)
        dispatch(setSelectedConversation(current))
        list.current?.abort()
        setListing(false)
        setHistory((items) => [
          row,
          ...items.filter((item) => item._id !== current),
        ])
        void refresh()
        event('Conversation created', 'done')
      }
      dispatch(
        addMessage({
          role: 'user',
          content: prompt,
          createdAt: new Date().toISOString(),
        }),
      )
      event('Request sent to agent router', 'sent')
      const reply = await sendMessage(
        { conversationId: current, prompt, agent },
        controller.signal,
        file,
      )
      dispatch(
        addMessage({
          role: 'assistant',
          content: reply.ai_response,
          agent: reply.agent,
          images: Array.isArray(reply.images) ? reply.images : [],
          artifacts: Array.isArray(reply.artifacts) ? reply.artifacts : [],
          createdAt: new Date().toISOString(),
        }),
      )
      event((reply.agent || 'Assistant') + ' agent replied', 'done')
      return reply
    } catch (err) {
      const stopped = controller.signal.aborted
      event(stopped ? 'Stopped waiting for reply' : 'Request failed', 'error')
      setError(
        stopped
          ? 'Stopped waiting. Reopen the conversation to check for a saved reply.'
          : err.response?.data?.message ||
              'Could not reach the workspace service. Please try again.',
      )
      if (current && !stopped) {
        try {
          dispatch(setMessages(await getMessages(current, controller.signal)))
        } catch {
          /* Retain the visible exchange. */
        }
      }
      return false
    } finally {
      run.current = null
      setRunning(false)
    }
  }
  async function rename(title) {
    const row = await updateConversation({ conversationId: id, title })
    setHistory((items) => items.map((item) => (item._id === id ? row : item)))
  }
  return {
    history,
    id,
    messages,
    events,
    running,
    loading,
    listing,
    listError,
    error,
    refresh,
    select,
    send,
    rename,
    stop: () => run.current?.abort(),
  }
}
