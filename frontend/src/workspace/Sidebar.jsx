import {
  FiPlus,
  FiSearch,
  FiBookmark,
  FiFolder,
  FiSettings,
  FiChevronDown,
  FiSidebar,
  FiMessageSquare,
  FiGrid,
  FiUsers,
  FiChevronRight,
  FiZap,
} from 'react-icons/fi'
import { Brand } from './Brand'

function groupDate(value) {
  const date = new Date(value)
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  if (date.toDateString() === new Date().toDateString()) return 'Today'
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}
export default function Sidebar({
  user,
  chat,
  close,
  fresh,
  select,
  modal,
  filter,
  setFilter,
  saved,
  projects,
  query,
  setQuery,
}) {
  const rows = chat.history.filter(
    (row) =>
      row.title.toLowerCase().includes(query.toLowerCase()) &&
      (filter === 'all' ||
        (filter === 'saved'
          ? saved.includes(row._id)
          : projects[filter]?.includes(row._id))),
  )
  const groups = new Map()
  for (const row of rows) {
    const date = groupDate(row.createdAt)
    if (!groups.has(date)) groups.set(date, [])
    groups.get(date).push(row)
  }
  return (
    <aside className="sidebar">
      <div className="side-top">
        <Brand />
        <button className="icon" title="Collapse navigation" onClick={close}>
          <FiSidebar />
        </button>
      </div>
      <button className="new-task" onClick={fresh} disabled={chat.running}>
        <FiPlus />
        New task
      </button>
      <div className="search">
        <FiSearch />
        <input
          aria-label="Search conversations"
          placeholder="Search conversations"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="section-label">WORKSPACE</div>
      <nav>
        <button
          aria-current={filter === 'all' ? 'page' : undefined}
          onClick={() => setFilter('all')}
        >
          <FiGrid />
          Overview
        </button>
        <button onClick={() => modal('agents')}>
          <FiUsers />
          Agent roster<span className="count">6</span>
        </button>
        <button
          aria-current={filter === 'saved' ? 'page' : undefined}
          onClick={() => setFilter('saved')}
        >
          <FiBookmark />
          Saved
        </button>
        <button onClick={() => modal('projects')}>
          <FiFolder />
          Projects
          <FiChevronRight className="end" />
        </button>
      </nav>
      <div className="section-label ruled">
        {filter === 'all'
          ? 'CONVERSATIONS'
          : filter === 'saved'
            ? 'SAVED CONVERSATIONS'
            : filter.toUpperCase()}
      </div>
      <div className="history">
        {chat.listing && <div className="skeleton" />}
        {chat.listError && (
          <button onClick={chat.refresh}>{chat.listError} Retry</button>
        )}
        {!rows.length && !chat.listing && (
          <p>
            {query
              ? 'No matching conversations.'
              : filter === 'saved'
                ? 'No saved conversations.'
                : filter === 'all'
                  ? 'Your conversations appear here.'
                  : 'This project is empty.'}
          </p>
        )}
        {Array.from(groups).map(([date, items]) => (
          <section key={date}>
            <small>{date}</small>
            {items.map((row) => (
              <button
                disabled={chat.running}
                className={row._id === chat.id ? 'active' : ''}
                key={row._id}
                onClick={() => select(row._id)}
              >
                <FiMessageSquare />
                <span>{row.title}</span>
              </button>
            ))}
          </section>
        ))}
      </div>
      <div className="account">
        <button onClick={() => modal('settings')}>
          <FiSettings />
          Settings
        </button>
        <button className="credit-topup" onClick={() => modal(user ? 'credits' : 'login')}>
          <FiZap />
          Top up credits
          {Number.isFinite(user?.credits) && (
            <span className="credit-balance">{user.credits.toLocaleString()}</span>
          )}
        </button>
        <button
          className="profile"
          onClick={() => modal(user ? 'settings' : 'login')}
        >
          <span className="avatar">{(user?.name || 'G')[0]}</span>
          <span>
            {user?.name || 'Guest workspace'}
            <small>{user ? 'Personal account' : 'Sign in to run tasks'}</small>
          </span>
          <FiChevronDown />
        </button>
      </div>
    </aside>
  )
}
