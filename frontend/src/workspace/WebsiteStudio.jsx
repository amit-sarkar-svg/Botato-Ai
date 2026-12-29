import { useMemo, useState } from 'react'
import Editor, { loader } from '@monaco-editor/react'
import { FiPlay, FiRefreshCw } from 'react-icons/fi'

loader.config({
  paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.56.0/min/vs' },
})

const getLanguage = (name = '') => {
  const extension = name.split('.').pop()?.toLowerCase()
  return (
    {
      html: 'html',
      htm: 'html',
      css: 'css',
      scss: 'scss',
      js: 'javascript',
      mjs: 'javascript',
      cjs: 'javascript',
      jsx: 'javascript',
      ts: 'typescript',
      tsx: 'typescript',
      json: 'json',
      py: 'python',
      java: 'java',
      c: 'c',
      h: 'c',
      cpp: 'cpp',
      cc: 'cpp',
      cs: 'csharp',
      go: 'go',
      rs: 'rust',
      rb: 'ruby',
      php: 'php',
      swift: 'swift',
      kt: 'kotlin',
      sql: 'sql',
      sh: 'shell',
      yml: 'yaml',
      yaml: 'yaml',
    }[extension] || 'plaintext'
  )
}

const normalizedName = (name = '') =>
  name.replaceAll('\\', '/').replace(/^\.\//, '').replace(/^\/+/, '')

function findAsset(files, source) {
  if (/^(?:https?:|data:|blob:|\/\/|#)/i.test(source)) return null
  let path
  try {
    path = decodeURIComponent(source.split(/[?#]/, 1)[0])
  } catch {
    return null
  }
  path = normalizedName(path)
  const basename = path.split('/').pop()
  return (
    files.find((file) => normalizedName(file.name) === path) ||
    files.find((file) => normalizedName(file.name).split('/').pop() === basename) ||
    null
  )
}

function buildPreview(files) {
  const htmlFile =
    files.find((file) => /(?:^|\/)index\.html?$/i.test(file.name)) ||
    files.find((file) => /\.html?$/i.test(file.name))
  if (!htmlFile) return '<!doctype html><body><p>No HTML entry file found.</p></body>'

  const usedStyles = new Set()
  const usedScripts = new Set()
  let html = htmlFile.content
  html = html.replace(/<link\b[^>]*>/gi, (tag) => {
    const href = tag.match(/\bhref\s*=\s*(["'])(.*?)\1/i)?.[2]
    if (!href) return tag
    const file = findAsset(files, href)
    if (!file || !/\.css$/i.test(file.name)) return tag
    usedStyles.add(file.name)
    return `<style>${file.content.replace(/<\/style/gi, '<\\/style')}</style>`
  })
  html = html.replace(
    /<script\b([^>]*?)\bsrc\s*=\s*(["'])(.*?)\2([^>]*)>\s*<\/script\s*>/gis,
    (tag, before, _quote, source, after) => {
      const file = findAsset(files, source)
      if (!file || !/\.(?:m?js|cjs)$/i.test(file.name)) return tag
      usedScripts.add(file.name)
      const attrs = `${before || ''} ${after || ''}`
        .replace(/\s+(?:defer|async)\b/gi, '')
        .trim()
      const safeCode = file.content.replace(/<\/script/gi, '<\\/script')
      return `<script${attrs ? ` ${attrs}` : ''}>${safeCode}</script>`
    },
  )

  const extraStyles = files
    .filter((file) => /\.css$/i.test(file.name) && !usedStyles.has(file.name))
    .map((file) => `<style>${file.content.replace(/<\/style/gi, '<\\/style')}</style>`)
    .join('\n')
  const extraScripts = files
    .filter((file) => /\.(?:m?js|cjs)$/i.test(file.name) && !usedScripts.has(file.name))
    .map((file) => `<script>${file.content.replace(/<\/script/gi, '<\\/script')}</script>`)
    .join('\n')
  if (extraStyles) {
    if (/<\/head\s*>/i.test(html)) {
      html = html.replace(/<\/head\s*>/i, `${extraStyles}</head>`)
    } else {
      html = `${extraStyles}\n${html}`
    }
  }
  if (extraScripts) {
    if (/<\/body\s*>/i.test(html)) {
      html = html.replace(/<\/body\s*>/i, `${extraScripts}</body>`)
    } else if (/<\/html\s*>/i.test(html)) {
      html = html.replace(/<\/html\s*>/i, `${extraScripts}</html>`)
    } else {
      html = `${html}\n${extraScripts}`
    }
  }
  return html
}

const projectHash = (files) => {
  const value = files.map((file) => `${file.name}:${file.content}`).join('|')
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16)
}

export default function WebsiteStudio({ files }) {
  const initialFiles = useMemo(
    () => files.filter((file) => file.kind === 'code' && typeof file.content === 'string'),
    [files],
  )
  const [sources, setSources] = useState(() => initialFiles)
  const [previewSources, setPreviewSources] = useState(() => initialFiles)
  const [selectedName, setSelectedName] = useState(() => initialFiles[0]?.name || '')
  const selectedFile = sources.find((file) => file.name === selectedName) || sources[0]
  const sourceDoc = useMemo(() => buildPreview(previewSources), [previewSources])
  const namespace = useMemo(() => projectHash(initialFiles), [initialFiles])

  function updateFile(name, content) {
    setSources((current) => current.map((file) => (file.name === name ? { ...file, content } : file)))
  }

  return (
    <section className="website-studio">
      <div className="studio-editor-pane">
        <div className="studio-toolbar">
          <div className="studio-file-tabs" role="tablist" aria-label="Website files">
            {sources.map((file) => (
              <button
                type="button"
                role="tab"
                aria-selected={file.name === selectedFile?.name}
                className={file.name === selectedFile?.name ? 'selected' : ''}
                key={file.name}
                onClick={() => setSelectedName(file.name)}
              >
                {file.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="studio-run"
            onClick={() => setPreviewSources(sources)}
            title="Update website preview"
          >
            <FiPlay />Run
          </button>
        </div>
        <div className="monaco-frame">
          {selectedFile ? (
            <Editor
              key={`${namespace}:${selectedFile.name}`}
              path={`file:///botato/${namespace}/${encodeURI(selectedFile.name.replace(/^\/+/, ''))}`}
              language={getLanguage(selectedFile.name)}
              value={selectedFile.content}
              onChange={(value) => updateFile(selectedFile.name, value ?? '')}
              theme={document.documentElement.dataset.theme === 'light' ? 'light' : 'vs-dark'}
              options={{
                automaticLayout: true,
                fontSize: 13,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                tabSize: 2,
                wordWrap: 'on',
                padding: { top: 14, bottom: 14 },
              }}
              loading={<div className="studio-loading"><FiRefreshCw />Loading editor…</div>}
            />
          ) : (
            <div className="studio-loading">No editable code files.</div>
          )}
        </div>
      </div>
      <div className="studio-preview-pane">
        <div className="studio-preview-head">
          <span><i />Preview</span>
          <small>Sandboxed website</small>
        </div>
        <iframe
          title="Generated website preview"
          className="website-frame"
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          srcDoc={sourceDoc}
        />
      </div>
    </section>
  )
}
