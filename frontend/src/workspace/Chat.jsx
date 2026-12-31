import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { lazy, Suspense } from 'react'
import {
  FiArrowUp,
  FiArrowUpRight,
  FiBox,
  FiCheckCircle,
  FiCopy,
  FiCpu,
  FiGitBranch,
  FiPaperclip,
  FiRepeat,
  FiSquare,
  FiX,
  FiZap,
} from 'react-icons/fi'
import { agents, suggestions } from './catalog'
import { Orbit } from './Brand'
const Reply = lazy(() => import('./Reply'))

function MessageImage({ image, index }) {
  const [failed, setFailed] = useState(false)
  const alt = image.description || `Generated image ${index + 1}`

  return (
    <a
      className={failed ? 'message-image-link image-load-failed' : 'message-image-link'}
      href={image.url}
      target="_blank"
      rel="noreferrer"
      title={image.description || 'Open image'}
    >
      {failed ? (
        <span className="image-load-message">
          <FiBox aria-hidden="true" />
          <span>Image preview unavailable. Open the image link to retry.</span>
        </span>
      ) : (
        <img
          src={image.url}
          alt={alt}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      )}
    </a>
  )
}

function Landing({ choose }) {
  return (
    <div className="landing">
      <section className="hero">
        <div className="hero-grid" />
        <Orbit />
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="tiny-line" />
            AGENT WORKSPACE
          </div>
          <h1>
            Mission control<span>.</span>
          </h1>
          <p>One conversation for your ideas, tasks, and agents.</p>
        </div>
      </section>
      <div className="suggest-head">
        <span className="section-label">START WITH A TASK</span>
        <span className="line" />
      </div>
      <div className="suggestions">
        {suggestions.map(({ title, text, prompt, agent: { Icon, color } }) => (
          <button key={title} onClick={() => choose(prompt)}>
            <span className={'tile-icon ' + color}>
              <Icon />
            </span>
            <strong>{title}</strong>
            <small>{text}</small>
            <FiArrowUpRight className="arrow" />
          </button>
        ))}
      </div>
    </div>
  )
}
export default function Chat({
  chat,
  draft,
  setDraft,
  send,
  copy,
  notify,
  attached,
  setAttached,
  agentsOpen,
  selectedAgent,
  setSelectedAgent,
}) {
  const area = useRef(null)
  const upload = useRef(null)
  const viewport = useRef(null)
  const follow = useRef(true)
  useLayoutEffect(() => {
    area.current.style.height = 'auto'
    area.current.style.height = Math.min(150, area.current.scrollHeight) + 'px'
  }, [draft])
  useEffect(() => {
    if (follow.current)
      viewport.current?.scrollTo({
        top: viewport.current.scrollHeight,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      })
  }, [chat.messages, chat.running])
  function choose(text) {
    setDraft(text)
    area.current.focus()
  }
  async function attach(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    const binaryType = file.type === 'application/pdf' || file.type.startsWith('image/')
    if (binaryType) {
      if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type))
        return notify('Choose a PDF, PNG, JPEG, or WebP file.')
      if (file.size > 10 * 1024 * 1024)
        return notify('Choose a PDF or image up to 10 MB.')
      setAttached({ name: file.name, file })
      return
    }
    if (
      file.size > 32000 ||
      !/\.(txt|md|json|csv|js|jsx|ts|tsx|css|html|py|yaml|yml)$/i.test(
        file.name,
      )
    )
      return notify('Choose a text or code file up to 32 KB.')
    try {
      setAttached({ name: file.name, text: await file.text() })
    } catch {
      notify('Could not read this file.')
    }
  }
  return (
    <>
      <div
        ref={viewport}
        className="conversation"
        onScroll={(e) => {
          const el = e.currentTarget
          follow.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 100
        }}
      >
        {!chat.messages.length && !chat.loading && !chat.running && (
          <Landing choose={choose} />
        )}
        {chat.loading && (
          <div
            className="skeleton message-load"
            aria-label="Loading messages"
          />
        )}
        <div className="messages">
          {chat.messages.map((m, i) => {
            const ai = m.role === 'assistant'
            const agent = agents.find((a) => a.id === m.agent)
            const images = (Array.isArray(m.images) ? m.images : [])
              .map((image) => (typeof image === 'string' ? { url: image } : image))
              .filter((image) => {
                if (typeof image?.url !== 'string') return false
                try {
                  return ['http:', 'https:'].includes(new URL(image.url).protocol)
                } catch {
                  return false
                }
              })
            return (
              <article
                key={m._id || i}
                className={'message ' + (ai ? 'assistant' : 'human')}
              >
                <header>
                  {ai ? <FiBox /> : <span className="user-dot" />}
                  <strong>{ai ? agent?.name || 'Assistant' : 'You'}</strong>
                </header>
                {ai ? (
                  <Suspense fallback={<p>{m.content}</p>}>
                    <Reply text={m.content} copy={copy} />
                  </Suspense>
                ) : (
                  <p>{m.content}</p>
                )}
                {images.length > 0 && (
                  <div className="message-images">
                    {images.map((image, imageIndex) => (
                      <MessageImage
                        key={image.url + imageIndex}
                        image={image}
                        index={imageIndex}
                      />
                    ))}
                  </div>
                )}
                {ai && (
                  <div className="response-actions">
                    <button
                      title="Copy response"
                      onClick={() => copy(m.content)}
                    >
                      <FiCopy />
                    </button>
                    {i === chat.messages.length - 1 &&
                      chat.messages[i - 1]?.role === 'user' && (
                        <button
                          disabled={chat.running}
                          title="Regenerate as a new turn"
                          onClick={() =>
                            send(chat.messages[i - 1].content, true)
                          }
                        >
                          <FiRepeat />
                        </button>
                      )}
                  </div>
                )}
              </article>
            )
          })}
          {chat.running && (
            <p className="thinking">
              <FiCpu />
              Waiting for the agent<span>•••</span>
            </p>
          )}
          {chat.error && (
            <p role="alert" className="error">
              {chat.error}
            </p>
          )}
        </div>
      </div>
      <div className="composer-wrap">
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault()
            follow.current = true
            send()
          }}
        >
          {attached && (
            <button
              type="button"
              className="attachment"
              onClick={() => setAttached(null)}
              title="Remove attachment"
            >
              <FiCheckCircle />
              {attached.name}
              <FiX />
            </button>
          )}
          <div className="agent-modes" role="group" aria-label="Choose an agent">
            <button
              type="button"
              className={'mode-chip auto-mode ' + (selectedAgent === 'auto' ? 'active' : '')}
              aria-pressed={selectedAgent === 'auto'}
              onClick={() => setSelectedAgent('auto')}
            >
              <FiZap />Auto
            </button>
            {agents.map(({ id, name, Icon }) => {
              const label = {
                chat: 'Chat',
                search: 'Search',
                coding: 'Coding',
                pdf: 'PDF',
                ppt: 'PPT',
                image: 'Image',
              }[id]
              return (
                <button
                  type="button"
                  key={id}
                  title={name}
                  aria-label={name}
                  aria-pressed={selectedAgent === id}
                  className={'mode-chip ' + (selectedAgent === id ? 'active' : '')}
                  onClick={() => setSelectedAgent(id)}
                >
                  <Icon /><span>{label}</span>
                </button>
              )
            })}
            <button
              type="button"
              className="mode-info"
              onClick={agentsOpen}
              title="View agent workflow"
            >
              <FiGitBranch />
              <span>Workflow</span>
            </button>
          </div>
          <textarea
            ref={area}
            rows="1"
            aria-label="Message your agents"
            placeholder={
              selectedAgent === 'auto'
                ? 'Describe what you want to make…'
                : `Ask ${agents.find((agent) => agent.id === selectedAgent)?.name}…`
            }
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault()
                follow.current = true
                send()
              }
            }}
          />
          <div className="compose-tools">
            <button
              type="button"
              className="icon"
              title="Attach text, code, PDF, or image"
              onClick={() => upload.current.click()}
            >
              <FiPaperclip />
            </button>
            <input
              ref={upload}
              type="file"
              hidden
              accept=".txt,.md,.json,.csv,.js,.jsx,.ts,.tsx,.css,.html,.py,.yaml,.yml,.pdf,image/png,image/jpeg,image/webp"
              onChange={attach}
            />
            <span className="divider" />
            <span className="routing">
              <FiCpu />
              {selectedAgent === 'auto'
                ? 'Auto routing'
                : `${agents.find((agent) => agent.id === selectedAgent)?.name} selected`}
            </span>
            {chat.running ? (
              <button
                type="button"
                className="send"
                title="Stop waiting"
                onClick={(event) => {
                  event.preventDefault()
                  chat.stop()
                }}
              >
                <FiSquare />
              </button>
            ) : (
              <button
                className="send"
                disabled={chat.loading || !(draft.trim() || attached)}
                title="Send message"
              >
                <FiArrowUp />
              </button>
            )}
          </div>
        </form>
        <div className="composer-hint">
          Enter to send <span>·</span> Shift + Enter for a new line
        </div>
      </div>
    </>
  )
}
