import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { signInWithPopup, signOut } from 'firebase/auth'
import {
  FiActivity,
  FiBookmark,
  FiBox,
  FiChevronRight,
  FiCpu,
  FiEdit2,
  FiGrid,
  FiMenu,
  FiMoon,
  FiSun,
} from 'react-icons/fi'
import { FcGoogle } from 'react-icons/fc'
import { auth, googleProvider } from '../../utils/firebase'
import { createSession } from '../feature/getCurrentUser'
import logout from '../feature/logout'
import { setUser } from '../redux/userSlice'
import { agents, readLocal, writeLocal } from '../workspace/catalog'
import { collectArtifacts } from '../workspace/artifacts'
import { useConversation } from '../workspace/useConversation'
import Chat from '../workspace/Chat'
import Inspector from '../workspace/Inspector'
import Sidebar from '../workspace/Sidebar'
import Projects from '../workspace/Projects'
import Dialog from '../workspace/Dialog'
import Preview from '../workspace/Preview'
import CreditsDialog from '../workspace/CreditsDialog'
import './Home.css'

const WebsiteStudio = lazy(() => import('../workspace/WebsiteStudio'))

function Workspace({ user, draft, setDraft, attached, setAttached }) {
  const dispatch = useDispatch()
  const chat = useConversation(user)
  const [sidebar, setSidebar] = useState(() => window.innerWidth >= 850)
  const [inspector, setInspector] = useState(() => window.innerWidth >= 1200)
  const [theme, setTheme] = useState(() => readLocal('botato-theme', 'dark'))
  const [modal, setModal] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [tab, setTab] = useState('activity')
  const [expanded, setExpanded] = useState(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [input, setInput] = useState('')
  const [selectedAgent, setSelectedAgent] = useState('auto')
  const key = 'botato-library-' + (user?.userId || user?._id || 'guest')
  const [library, setLibrary] = useState(() =>
    readLocal(key, { saved: [], projects: {} }),
  )
  const files = useMemo(
    () => collectArtifacts(chat.messages, true),
    [chat.messages],
  )
  const current = chat.history.find((c) => c._id === chat.id)
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    writeLocal('botato-theme', theme)
  }, [theme])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4500)
    return () => clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    const navigation = matchMedia('(min-width: 850px)')
    const activity = matchMedia('(min-width: 1200px)')
    const resizeNav = (e) => setSidebar(e.matches)
    const resizeActivity = (e) => setInspector(e.matches)
    navigation.addEventListener('change', resizeNav)
    activity.addEventListener('change', resizeActivity)
    return () => {
      navigation.removeEventListener('change', resizeNav)
      activity.removeEventListener('change', resizeActivity)
    }
  }, [])
  function open(name) {
    setInput(name === 'rename' ? current?.title || '' : '')
    setModal(name)
  }
  function saveLibrary(next) {
    setLibrary(next)
    writeLocal(key, next)
  }
  function toggleSaved() {
    saveLibrary({
      ...library,
      saved: library.saved.includes(chat.id)
        ? library.saved.filter((id) => id !== chat.id)
        : [...library.saved, chat.id],
    })
  }
  function navigate(id) {
    chat.select(id)
    setDraft('')
    setAttached(null)
    setTab('activity')
    if (window.innerWidth < 850) setSidebar(false)
  }
  function purchasedCredits(plan, account) {
    const credits = Number(user?.credits) || 0
    const totalCredits = Number(user?.totalCredits) || credits
    dispatch(setUser({
      ...user,
      ...(account || {}),
      credits: account?.credits ?? credits + plan.credits,
      totalCredits: account?.totalCredits ?? totalCredits + plan.credits,
      plan: account?.plan ?? plan.id,
      planExpireDate: account?.planExpireDate ?? new Date(Date.now() + plan.validityDays * 24 * 60 * 60 * 1000).toISOString(),
    }))
    setModal('')
    setNotice(`${plan.credits.toLocaleString()} credits added to your account.`)
  }
  async function authenticate() {
    setBusy(true)
    try {
      if (user) {
        await logout()
        await signOut(auth)
        setDraft('')
        setAttached(null)
        dispatch(setUser(null))
      } else {
        const credential = await signInWithPopup(auth, googleProvider)
        dispatch(setUser(await createSession(credential.user)))
      }
      setModal('')
    } catch (err) {
      if (err.code === 'auth/popup-closed-by-user') return

      const action = user ? 'Sign out' : 'Sign in'
      const responseMessage = err.response?.data?.message
      const authCode = err.code?.startsWith('auth/') ? err.code : null
      const serverUrl = import.meta.env.VITE_SERVER_URL
      const detail = err.response
        ? `${responseMessage || 'Server request failed'} (${err.response.status})`
        : authCode
          ? `Google authentication failed (${authCode}). Check the Firebase authorized domains and Google provider settings.`
          : err.request
            ? `Cannot reach the Botato server at ${serverUrl || '(VITE_SERVER_URL is unset)'}. Start the gateway and try again.`
            : err.message || 'Please try again.'
      setNotice(`${action} failed: ${detail}`)
    } finally {
      setBusy(false)
    }
  }
  async function send(override, regenerate = false) {
    if (chat.running || chat.loading || !(override || draft.trim() || attached))
      return
    if (!user) return open('login')
    const prompt =
      override ||
      [
        draft.trim(),
        attached && (attached.file
          ? (attached.file.type === 'application/pdf' ? 'Attached PDF: ' : 'Attached image: ') + attached.name
          : 'Attached file: ' + attached.name + '\n' + attached.text),
      ]
        .filter(Boolean)
        .join('\n\n')
    if (!regenerate) {
      setDraft('')
      setAttached(null)
    }
    setTab('activity')
    const ok = await chat.send(prompt, selectedAgent, attached?.file)
    if (ok && Number.isFinite(ok.credits)) {
      dispatch(setUser({ ...user, credits: ok.credits }))
    }
    if (!ok && !regenerate) setDraft((value) => value || prompt)
    const generatedFiles = ok
      ? collectArtifacts([
          {
            role: 'assistant',
            content: ok.ai_response,
            artifacts: ok.artifacts,
            images: ok.images,
          },
        ])
      : []
    if (generatedFiles.length) {
      setTab('files')
      const websiteFiles = generatedFiles.filter((file) => file.kind === 'code')
      if (websiteFiles.some((file) => /\.html?$/i.test(file.name))) {
        setExpanded({
          kind: 'website',
          name: 'Generated website',
          files: websiteFiles,
        })
        setModal('preview')
      }
    }
    if (ok && window.innerWidth >= 1200) setInspector(true)
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text)
      setNotice('Copied to clipboard.')
      return true
    } catch {
      setNotice('Clipboard unavailable. Select the text to copy it.')
      return false
    }
  }
  const titles = {
    agents: 'Agent roster',
    settings: 'Workspace settings',
    projects: 'Projects',
    login: 'Sign in to Botato AI',
    rename: 'Rename conversation',
    preview: 'Artifact preview',
    credits: 'Top up credits',
  }
  return (
    <div
      className={
        'workspace ' +
        (sidebar ? 'nav-open ' : '') +
        (inspector ? 'inspect-open' : '')
      }
    >
      {sidebar && (
        <button
          className="scrim nav-scrim"
          aria-label="Close navigation"
          onClick={() => setSidebar(false)}
        />
      )}
      {sidebar && (
        <Sidebar
          user={user}
          chat={chat}
          close={() => setSidebar(false)}
          fresh={() => navigate(null)}
          select={navigate}
          modal={open}
          {...{ filter, setFilter, query, setQuery }}
          {...library}
        />
      )}
      <main className="main">
        <header className="topbar">
          {!sidebar && (
            <button
              className="icon"
              title="Open navigation"
              onClick={() => setSidebar(true)}
            >
              <FiMenu />
            </button>
          )}
          <FiGrid className="crumb-icon" />
          <span>Workspace</span>
          <FiChevronRight />
          <strong>{current?.title || 'Overview'}</strong>
          <div className="top-actions">
            {chat.id && (
              <>
                <button
                  title="Rename conversation"
                  className="icon"
                  disabled={chat.running}
                  onClick={() => open('rename')}
                >
                  <FiEdit2 />
                </button>
                <button
                  title="Save conversation"
                  aria-pressed={library.saved.includes(chat.id)}
                  className="icon"
                  onClick={toggleSaved}
                >
                  <FiBookmark />
                </button>
              </>
            )}
            <button
              className={'inspect-toggle ' + (inspector ? 'selected' : '')}
              title="Toggle inspector"
              aria-pressed={inspector}
              onClick={() => setInspector(!inspector)}
            >
              <FiActivity />
              <span>Inspector</span>
            </button>
          </div>
        </header>
        <Chat
          {...{
            chat,
            draft,
            setDraft,
            send,
            copy,
            attached,
            setAttached,
            selectedAgent,
            setSelectedAgent,
          }}
          notify={setNotice}
          agentsOpen={() => open('agents')}
        />
      </main>
      {inspector && (
        <>
          <button
            className="scrim inspector-scrim"
            aria-label="Dismiss inspector"
            onClick={() => setInspector(false)}
          />
          <Inspector
            {...{ chat, files, tab, setTab, copy }}
            close={() => setInspector(false)}
            notify={setNotice}
            expand={(file) => {
              setExpanded(file)
              open('preview')
            }}
          />
        </>
      )}
      {modal && (
        <Dialog
          title={modal === 'preview' && expanded?.kind === 'website'
            ? 'Website studio'
            : modal === 'checkout'
              ? titles.credits
              : titles[modal]}
          close={() => setModal('')}
          wide={modal === 'preview'}
          open={modal !== 'checkout'}
        >
          {modal === 'agents' && (
            <>
              <p>
                Each request starts at the router. Auto chooses a specialist
                from your prompt; selecting a mode sends directly to that agent.
              </p>
              <div className="graph-map" aria-label="LangGraph workflow diagram">
                <div className="graph-start">
                  START<span>prompt + state</span>
                </div>
                <div className="graph-link"><i /></div>
                <div className="graph-router">
                  <FiCpu />
                  <span>Router agent</span>
                  <small>Auto mode classifies the task</small>
                </div>
                <div className="graph-branches" aria-hidden="true">
                  <span /><span /><span /><span /><span /><span />
                </div>
                <div className="graph-nodes">
                  {agents.map(({ id, name, Icon, color }) => (
                    <div className="graph-node" key={id}>
                      <span className={'tile-icon ' + color}><Icon /></span>
                      <strong>{name}</strong>
                      <small>{id}</small>
                    </div>
                  ))}
                </div>
                <div className="graph-return"><span /></div>
                <div className="graph-end">END</div>
                <div className="graph-caption">
                  <span>Search → Chat → END</span>
                  <span>Other specialist → END</span>
                </div>
              </div>
              {agents.map(({ id, name, description, Icon, color }) => (
                <div className="roster" key={id}>
                  <span className={'tile-icon ' + color}>
                    <Icon />
                  </span>
                  <span>
                    <strong>{name}</strong>
                    <small>{description}</small>
                  </span>
                  <em>Ready</em>
                </div>
              ))}
            </>
          )}
          {modal === 'login' && (
            <>
              <p>
                Sign in to send your task and access your conversation history.
              </p>
              <button
                className="primary"
                disabled={busy || user === undefined}
                onClick={authenticate}
              >
                <FcGoogle />
                {busy ? 'Signing in…' : 'Continue with Google'}
              </button>
            </>
          )}
          {modal === 'settings' && (
            <>
              <p>Appearance</p>
              <div className="theme-options">
                {[
                  ['dark', FiMoon],
                  ['light', FiSun],
                ].map(([value, Icon]) => (
                  <button
                    key={value}
                    aria-pressed={theme === value}
                    onClick={() => setTheme(value)}
                  >
                    <Icon />
                    {value}
                  </button>
                ))}
              </div>
              <p>{user?.email || 'Guest workspace'}</p>
              <button
                className="primary"
                disabled={busy || chat.running || user === undefined}
                onClick={authenticate}
              >
                {busy
                  ? 'Please wait…'
                  : user
                    ? 'Sign out'
                    : 'Continue with Google'}
              </button>
            </>
          )}
          {(modal === 'credits' || modal === 'checkout') && (
            <CreditsDialog
              user={user}
              onPurchased={purchasedCredits}
              onCheckoutStart={() => setModal('checkout')}
              onCheckoutReturn={() => setModal('credits')}
            />
          )}
          {modal === 'projects' && (
            <Projects
              {...{ library, saveLibrary, setNotice }}
              conversationId={chat.id}
              onSelect={(name) => {
                setFilter(name)
                setQuery('')
                setModal('')
                setSidebar(true)
              }}
            />
          )}
          {modal === 'rename' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                setBusy(true)
                try {
                  await chat.rename(input.trim())
                  setModal('')
                } catch {
                  setNotice('Could not rename conversation.')
                } finally {
                  setBusy(false)
                }
              }}
            >
              <input
                aria-label="Conversation title"
                maxLength={100}
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <button className="primary" disabled={busy || !input.trim()}>
                Save
              </button>
            </form>
          )}
          {modal === 'preview' && (
            expanded?.kind === 'website' ? (
              <Suspense fallback={<div className="studio-loading">Loading website studio…</div>}>
                <WebsiteStudio files={expanded.files} />
              </Suspense>
            ) : (
              <Preview file={expanded} copy={copy} notify={setNotice} />
            )
          )}
          {notice && <div role="status">{notice}</div>}
        </Dialog>
      )}
      {notice && !modal && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {user === undefined && (
        <div role="status" className="session">
          <FiBox />
          Restoring session…
        </div>
      )}
    </div>
  )
}
export default function Home() {
  const user = useSelector((state) => state.user.userdata)
  const [draft, setDraft] = useState('')
  const [attached, setAttached] = useState(null)
  return (
    <Workspace
      key={user?.userId || user?._id || 'guest'}
      {...{ user, draft, setDraft, attached, setAttached }}
    />
  )
}
