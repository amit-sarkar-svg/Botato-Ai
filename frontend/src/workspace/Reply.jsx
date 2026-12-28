import { useEffect, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { FiCheck, FiCopy } from 'react-icons/fi'
import Code from './Code'

function getText(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(getText).join('')
  if (node?.props?.children !== undefined) return getText(node.props.children)
  return ''
}

function CodeBlock({ content, language, copy }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return undefined
    const timer = setTimeout(() => setCopied(false), 1800)
    return () => clearTimeout(timer)
  }, [copied])

  async function copyCode() {
    if (await copy(content)) setCopied(true)
  }

  return (
    <div className="codeblock">
      <header>
        <span className="code-language">
          <span className="terminal-lights" aria-hidden="true">
            <i /><i /><i />
          </span>
          {language || 'Code'}
        </span>
        <button
          type="button"
          className="code-copy"
          title={copied ? 'Copied' : 'Copy code'}
          aria-label={copied ? 'Code copied' : 'Copy code'}
          onClick={copyCode}
        >
          {copied ? <FiCheck /> : <FiCopy />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </header>
      <Code content={content} language={language} />
    </div>
  )
}

export default function Reply({ text, copy }) {
  return (
    <div className="markdown-body">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre: ({ children }) => {
            const code = Array.isArray(children) ? children[0] : children
            const content = getText(code)
            const language = code?.props?.className
              ?.split(/\s+/)
              .find((name) => name.startsWith('language-'))
              ?.slice('language-'.length)
            return <CodeBlock content={content} language={language} copy={copy} />
          },
          table: ({ children }) => (
            <div className="table-scroll">
              <table>{children}</table>
            </div>
          ),
          a: ({ children, href }) => (
            <a href={href} target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  )
}
