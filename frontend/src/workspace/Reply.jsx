import Markdown from 'react-markdown'
import { FiCopy } from 'react-icons/fi'
import Code from './Code'
export default function Reply({ text, copy }) {
  return (
    <Markdown
      components={{
        pre: ({ children }) => {
          const props = children?.props || {}
          const content = String(props.children || '')
          const language = props.className?.replace('language-', '')
          return (
            <div className="codeblock">
              <header>
                {language || 'Code'}
                <button title="Copy code" onClick={() => copy(content)}>
                  <FiCopy />
                </button>
              </header>
              <Code content={content} language={language} />
            </div>
          )
        },
        a: ({ children, href }) => (
          <a href={href} target="_blank" rel="noreferrer">
            {children}
          </a>
        ),
      }}
    >
      {text}
    </Markdown>
  )
}
