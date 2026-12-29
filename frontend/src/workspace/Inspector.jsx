import { useState } from 'react'
import {
  FiActivity,
  FiBox,
  FiCheck,
  FiClock,
  FiChevronLeft,
  FiChevronRight,
  FiCpu,
  FiGrid,
  FiMonitor,
  FiRadio,
  FiX,
} from 'react-icons/fi'
import Preview from './Preview'

export default function Inspector({
  chat,
  files,
  tab,
  setTab,
  close,
  copy,
  notify,
  expand,
}) {
  const [collapsed, setCollapsed] = useState(false)
  const events = chat.events.length
    ? chat.events
    : chat.messages.map((m) => ({
        label: m.role === 'user' ? 'Prompt saved' : 'Reply saved',
        time: m.createdAt,
        state: 'done',
      }))
  const websiteFiles = files.filter((file) => file.kind === 'code')
  const hasWebsite = websiteFiles.some((file) => /\.html?$/i.test(file.name))

  function collapse() {
    if (window.matchMedia('(max-width: 1199px)').matches) {
      close()
      return
    }
    setCollapsed(true)
  }

  if (collapsed) {
    return (
      <aside className="inspector collapsed" aria-label="Collapsed inspector">
        <header className="panel-head">
          <button
            className="icon"
            title="Expand inspector"
            aria-label="Expand inspector"
            onClick={() => setCollapsed(false)}
          >
            <FiChevronLeft />
          </button>
        </header>
        <nav className="inspector-rail" aria-label="Inspector sections">
          <button
            className="icon"
            title="Activity"
            aria-label="Open activity"
            aria-pressed={tab === 'activity'}
            onClick={() => {
              setTab('activity')
              setCollapsed(false)
            }}
          >
            <FiActivity />
          </button>
          <button
            className="icon rail-artifacts"
            title={`${files.length} artifacts`}
            aria-label={`Open artifacts, ${files.length} files`}
            aria-pressed={tab === 'files'}
            onClick={() => {
              setTab('files')
              setCollapsed(false)
            }}
          >
            <FiBox />
            <small>{files.length}</small>
          </button>
        </nav>
      </aside>
    )
  }

  return (
    <aside className="inspector">
      <header className="panel-head">
        <FiActivity />
        <strong>Run inspector</strong>
        <button
          className="icon collapse-inspector"
          title="Collapse inspector"
          aria-label="Collapse inspector"
          onClick={collapse}
        >
          <FiChevronRight />
        </button>
        <button className="icon close" title="Close inspector" onClick={close}>
          <FiX />
        </button>
      </header>
      <div className="tabs">
        {[
          ['activity', 'Activity', FiActivity],
          ['files', 'Artifacts', FiBox],
        ].map(([id, label, Icon]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            <Icon />
            {label}
            {id === 'files' && <small>{files.length}</small>}
          </button>
        ))}
      </div>
      {tab === 'activity' ? (
        <>
          <div className="section-label">RUN OVERVIEW</div>
          <div className="stat">
            <FiRadio />
            Status{' '}
            <b className={chat.running ? 'working' : ''}>
              <i className="dot" />
              {chat.running
                ? 'Processing'
                : events.length
                  ? events.at(-1).state === 'error'
                    ? 'Interrupted'
                    : 'Finished'
                  : 'Idle'}
            </b>
          </div>
          <div className="stat">
            <FiCpu />
            Routing <b>Automatic</b>
          </div>
          <div className="stat">
            <FiGrid />
            Artifacts <b>{files.length}</b>
          </div>
          <div className="section-label ruled">TIMELINE</div>
          {events.length ? (
            <ol className="timeline">
              {events.map((e, i) => (
                <li key={i}>
                  {e.state === 'done' ? <FiCheck /> : <FiClock />}
                  <span>
                    {e.label}
                    <small>
                      {new Date(e.time).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </small>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <div className="ins-empty">
              <FiActivity />
              <strong>No activity yet</strong>
              <p>Send a message to follow your run here.</p>
            </div>
          )}
        </>
      ) : files.length ? (
        <>
          {hasWebsite && (
            <button
              className="website-preview-launch"
              onClick={() =>
                expand({
                  kind: 'website',
                  name: 'Generated website',
                  files: websiteFiles,
                })
              }
            >
              <FiMonitor />
              Preview and edit website
            </button>
          )}
          {files.map((f, i) => (
            <Preview
              key={i}
              file={f}
              copy={copy}
              notify={notify}
              expand={() => expand(f)}
            />
          ))}
        </>
      ) : (
        <div className="ins-empty">
          <FiBox />
          <strong>No artifacts yet</strong>
          <p>Files and code from agent replies appear here.</p>
        </div>
      )}
    </aside>
  )
}
