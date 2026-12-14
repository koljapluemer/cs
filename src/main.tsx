import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@xyflow/react/dist/style.css'
import './style.css'
import { tally, scope } from './graph.ts'
import { decode, encode, type Rule } from './lens.ts'
import { QuestionPage, TallyLine } from './QuestionPage.tsx'
import { get, newest, ofType } from './store.ts'

// The URL holds the question and the lens: #question/virtual-nose?without=paper:paper/yip-2024
function readUrl(): { question: string; lens: Rule[] } {
  const [question, query] = decodeURIComponent(location.hash.slice(1)).split('?')
  return { question: newest(question), lens: decode(new URLSearchParams(query).getAll('without')) }
}
const urlFor = (question: string, lens: Rule[]) => `#${question}${lens.length ? `?${lens.map((r) => `without=${encode(r)}`).join('&')}` : ''}`

function App() {
  const [url, setUrl] = useState(readUrl)
  useEffect(() => {
    const update = () => setUrl(readUrl())
    addEventListener('hashchange', update)
    return () => removeEventListener('hashchange', update)
  }, [])

  const question = get('question', url.question)
  if (question) return <QuestionPage key={question.id} question={question} lens={url.lens} setLens={(lens) => (location.hash = urlFor(question.id, lens))} />
  return (
    <main className="home">
      <h1>Cybersickness evidence</h1>
      {ofType('question').map((q) => {
        const { claims, papers } = scope(q.id)
        return (
          <a key={q.id} className="question-card" href={urlFor(q.id, [])}>
            <h2>{q.label}</h2>
            <p className="quiet">{papers.length} papers</p>
            <ul>
              {claims.map((c) => (
                <li key={c.id}>
                  {c.label}
                  <TallyLine tally={tally(c.id, [])} />
                </li>
              ))}
            </ul>
          </a>
        )
      })}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
