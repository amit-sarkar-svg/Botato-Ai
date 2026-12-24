const extensions = {
  javascript: 'js',
  typescript: 'ts',
  python: 'py',
  bash: 'sh',
  shell: 'sh',
  plaintext: 'txt',
}

export function collectArtifacts(messages) {
  const files = []
  for (const message of messages.filter((item) => item.role === 'assistant')) {
    const body = message.content.replace(
      /^`{3}([^\n]*)\n([\s\S]*?)^`{3}[ \t]*$/gm,
      (_, info, content) => {
        const [language = '', filename] = info.trim().split(/\s+/)
        files.push({
          kind: 'code',
          language,
          content,
          name:
            filename ||
            'snippet-' +
              (files.length + 1) +
              '.' +
              (extensions[language] || language || 'txt'),
        })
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
  }
  return files
}
