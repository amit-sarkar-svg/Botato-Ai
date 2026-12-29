import { useEffect, useState } from 'react'
import { FiCode, FiCopy, FiDownload, FiFile, FiMaximize2 } from 'react-icons/fi'

async function fetchFile(file, signal) {
  const url = new URL(file.url)
  const gateway = new URL(
    import.meta.env.VITE_SERVER_URL || location.origin,
    location.origin,
  )
  const response = await fetch(url, {
    signal,
    credentials: url.origin === gateway.origin ? 'include' : 'same-origin',
  })
  if (!response.ok) throw Error('File unavailable')
  return response.blob()
}
function Office({ file }) {
  const [pages, setPages] = useState(null)
  const [index, setIndex] = useState(0)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      const blob = await fetchFile(file, controller.signal)
      if (blob.size > 20e6) throw Error()
      const { unzipSync, strFromU8 } = await import('fflate')
      let total = 0
      const xml = unzipSync(new Uint8Array(await blob.arrayBuffer()), {
        filter(entry) {
          if (
            !/^(ppt\/slides\/slide\d+\.xml|word\/document\.xml)$/.test(
              entry.name,
            )
          )
            return false
          total += entry.originalSize
          if (total > 8e6) throw Error()
          return true
        },
      })
      const result = Object.keys(xml)
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .map((key) => {
          const doc = new DOMParser().parseFromString(
            strFromU8(xml[key]),
            'application/xml',
          )
          return [...doc.getElementsByTagNameNS('*', 'p')]
            .map((p) =>
              [...p.getElementsByTagNameNS('*', 't')]
                .map((t) => t.textContent)
                .join(''),
            )
            .filter(Boolean)
            .join('\n')
        })
      if (!result.length) throw Error()
      if (!controller.signal.aborted) setPages(result)
    }
    load().catch(() => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [file])
  if (failed)
    return (
      <p>Text preview unavailable. Download the original file to open it.</p>
    )
  if (!pages) return <p role="status">Reading file…</p>
  return (
    <>
      <div className="sheet">
        {pages[index] || 'This slide contains no text.'}
      </div>
      {pages.length > 1 && (
        <div className="thumbnails">
          {pages.map((page, i) => (
            <button
              key={i}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              title={page.slice(0, 100)}
            >
              Slide {i + 1}
              <small>{page.slice(0, 42)}</small>
            </button>
          ))}
        </div>
      )}
    </>
  )
}
export default function Preview({ file, copy, notify, expand }) {
  async function download() {
    try {
      const blob =
        file.kind === 'code'
          ? new Blob([file.content], { type: 'text/plain' })
          : await fetchFile(file)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = file.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
    } catch {
      notify('Download unavailable. Open the original file link.')
    }
  }
  return (
    <article className="preview">
      <header>
        <FiFile />
        <strong>{file.name}</strong>
      </header>
      <div className="preview-body">
        {file.kind === 'code' ? (
          <div className="code-artifact-empty">
            <FiCode />
            <strong>Source file</strong>
            <p>Open the code block in the chat reply to read the source.</p>
          </div>
        ) : file.kind === 'image' ? (
          <img src={file.url} alt={file.name} />
        ) : file.kind === 'pdf' ? (
          <iframe
            title={file.name}
            src={file.url}
            sandbox="allow-same-origin"
          />
        ) : ['pptx', 'docx'].includes(file.kind) ? (
          <Office file={file} />
        ) : (
          <p>Download to open this file.</p>
        )}
      </div>
      <footer>
        {file.kind === 'code' ? (
          <button onClick={() => copy(file.content)}>
            <FiCopy /> {file.language || 'Text'}
          </button>
        ) : (
          <a href={file.url} target="_blank" rel="noreferrer">
            Original file
          </a>
        )}
        {expand && file.kind !== 'code' && (
          <button title="Expand preview" onClick={expand}>
            <FiMaximize2 />
          </button>
        )}
        <button title="Download file" onClick={download}>
          <FiDownload />
        </button>
      </footer>
    </article>
  )
}
