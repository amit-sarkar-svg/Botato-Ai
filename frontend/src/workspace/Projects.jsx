import { useState } from 'react'
import { FiPlus, FiFolder } from 'react-icons/fi'
export default function Projects({
  library,
  saveLibrary,
  conversationId,
  onSelect,
  setNotice,
}) {
  const [input, setInput] = useState('')
  return (
    <>
      <p>Organize conversations into projects on this device.</p>
      {Object.entries(library.projects).map(([name, ids]) => (
        <div key={name} className="project">
          <button
            onClick={() => {
              onSelect(name)
            }}
          >
            <FiFolder />
            {name} ({ids.length})
          </button>
          {conversationId && (
            <button
              onClick={() =>
                saveLibrary({
                  ...library,
                  projects: {
                    ...library.projects,
                    [name]: ids.includes(conversationId)
                      ? ids.filter((id) => id !== conversationId)
                      : [...ids, conversationId],
                  },
                })
              }
            >
              {ids.includes(conversationId) ? 'Remove task' : 'Add task'}
            </button>
          )}
        </div>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const name = input.trim()
          if (
            !name ||
            ['all', 'saved'].includes(name) ||
            Object.hasOwn(library.projects, name)
          )
            return setNotice('Choose a different project name.')
          saveLibrary({
            ...library,
            projects: { ...library.projects, [name]: [] },
          })
          setInput('')
        }}
      >
        <input
          aria-label="Project name"
          placeholder="Project name"
          maxLength={60}
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button className="primary" disabled={!input.trim()}>
          <FiPlus />
          Create
        </button>
      </form>
    </>
  )
}
