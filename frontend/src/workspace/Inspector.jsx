import {
  FiActivity,
  FiBox,
  FiCheck,
  FiClock,
  FiCpu,
  FiGrid,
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
  const events = chat.events.length
    ? chat.events
    : chat.messages.map((m) => ({
        label: m.role === 'user' ? 'Prompt saved' : 'Reply saved',
        time: m.createdAt,
        state: 'done',
      }))
  return (
    <aside className="inspector">
      <header className="panel-head">
        <FiActivity />
        <strong>Run inspector</strong>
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
        files.map((f, i) => (
          <Preview
            key={i}
            file={f}
            copy={copy}
            notify={notify}
            expand={() => expand(f)}
          />
        ))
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
