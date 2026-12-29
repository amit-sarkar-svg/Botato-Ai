const extensions = {
  javascript: 'js',
  typescript: 'ts',
  python: 'py',
  bash: 'sh',
  shell: 'sh',
  plaintext: 'txt',
  cpp: 'cpp',
  csharp: 'cs',
  ruby: 'rb',
  kotlin: 'kt',
  powershell: 'ps1',
}

const languageForName = (name = '') => {
  const extension = name.split('.').pop()?.toLowerCase()
  return ({
    js: 'javascript',
    jsx: 'jsx',
    mjs: 'javascript',
    cjs: 'javascript',
    ts: 'typescript',
    tsx: 'typescript',
    py: 'python',
    sh: 'bash',
    html: 'html',
    css: 'css',
    json: 'json',
    md: 'markdown',
    yml: 'yaml',
    yaml: 'yaml',
    c: 'c',
    h: 'c',
    cc: 'cpp',
    cpp: 'cpp',
    cxx: 'cpp',
    hpp: 'cpp',
    cs: 'csharp',
    php: 'php',
    rb: 'ruby',
    swift: 'swift',
    kt: 'kotlin',
    kts: 'kotlin',
    dart: 'dart',
    r: 'r',
    lua: 'lua',
    pl: 'perl',
    ps1: 'powershell',
    sql: 'sql',
    toml: 'toml',
    xml: 'xml',
    graphql: 'graphql',
    gql: 'graphql',
    sol: 'solidity',
  })[extension] || extension || 'text'
}

export function collectArtifacts(messages, latestOnly = false) {
  const files = []
  const assistantMessages = latestOnly
    ? messages.at(-1)?.role === 'assistant'
      ? [messages.at(-1)]
      : []
    : messages.filter((item) => item.role === 'assistant')
  for (const message of assistantMessages) {
    const stored = (Array.isArray(message.artifacts) ? message.artifacts : [])
      .flatMap((artifact) => {
        if (!artifact || typeof artifact !== 'object') return []
        const kind = artifact.kind || artifact.type || 'code'
        const result = []
        if (typeof artifact.url === 'string') {
          try {
            const url = new URL(artifact.url, location.origin)
            const embeddedPdf =
              url.protocol === 'data:' &&
              /^data:application\/pdf;base64,/i.test(artifact.url) &&
              artifact.url.length <= 1500000
            const embeddedPptx =
              url.protocol === 'data:' &&
              /^data:application\/vnd\.openxmlformats-officedocument\.presentationml\.presentation;base64,/i.test(artifact.url) &&
              artifact.url.length <= 1500000
            if (['http:', 'https:'].includes(url.protocol) || embeddedPdf || embeddedPptx) {
              result.push({
                kind,
                url: url.href,
                name: typeof artifact.name === 'string' ? artifact.name : 'Generated file',
              })
            }
          } catch {
            // Ignore malformed artifact URLs; other text artifacts can still render.
          }
        }
        const entries = Array.isArray(artifact.files) && artifact.files.length
          ? artifact.files
          : typeof artifact.content === 'string'
            ? [artifact]
            : []
        result.push(...entries
          .filter((file) => typeof file.name === 'string' && typeof file.content === 'string')
          .map((file) => ({
            kind,
            language: file.language || artifact.language || languageForName(file.name),
            name: file.name,
            content: file.content,
          })))
        return result
      })
    files.push(...stored)
    let messageFileCount = 0
    const body = message.content.replace(
      /^`{3}([^\n]*)\n([\s\S]*?)^`{3}[ \t]*$/gm,
      (_, info, content) => {
        if (!stored.length) {
          const [language = '', filename] = info.trim().split(/\s+/)
          messageFileCount += 1
          files.push({
            kind: 'code',
            language,
            content,
            name:
              filename ||
              'snippet-' + messageFileCount + '.' +
                (extensions[language] || language || 'txt'),
          })
        }
        return ''
      },
    )
    for (const match of body.matchAll(
      /!?\[([^\]]*)\]\((https?:\/\/[^\s)]+|\/[^/\s)][^\s)]*)\)/g,
    )) {
      let url
      try {
        url = new URL(
          match[2],
          new URL(
            import.meta.env.VITE_SERVER_URL || location.origin,
            location.origin,
          ),
        )
      } catch {
        continue
      }
      const ext = url.pathname.split('.').pop().toLowerCase()
      const kind = /^(png|jpg|jpeg|webp|gif|avif)$/.test(ext) ? 'image' : ext
      if (['image', 'pdf', 'pptx', 'ppt', 'docx', 'doc'].includes(kind)) {
        files.push({ kind, url: url.href, name: url.pathname.split('/').pop() })
      }
    }
    for (const [index, image] of (Array.isArray(message.images) ? message.images : []).entries()) {
      const url = typeof image === 'string' ? image : image?.url
      if (typeof url !== 'string' || files.some((file) => file.kind === 'image' && file.url === url)) continue
      try {
        const parsed = new URL(url, location.origin)
        if (!['http:', 'https:'].includes(parsed.protocol)) continue
        files.push({
          kind: 'image',
          url: parsed.href,
          name: typeof image?.name === 'string'
            ? image.name
            : `Generated image ${index + 1}`,
        })
      } catch {
        continue
      }
    }
  }
  return files
}
