import hljs from 'highlight.js/lib/common'
export default function Code({ content, language }) {
  if (!hljs.getLanguage(language || '') || content.length > 80000)
    return (
      <pre>
        <code>{content}</code>
      </pre>
    )
  const html = hljs.highlight(content, { language, ignoreIllegals: true }).value
  return (
    <pre>
      <code dangerouslySetInnerHTML={{ __html: html }} />
    </pre>
  )
}
