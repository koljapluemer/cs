import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import { HomePage } from './HomePage.tsx'
import { decode, encode, type Rule } from './lens.ts'
import { QuestionPage } from './QuestionPage.tsx'
import { get, newest } from './store.ts'

// The URL holds the question and the lens: #question/virtual-nose?without=paper:paper/yip-2024
// or, on the homepage, the view and the selected question: #?view=map&about=question/virtual-nose
function readUrl(): { question: string; lens: Rule[]; params: URLSearchParams } {
  const [question, query] = decodeURIComponent(location.hash.slice(1)).split('?')
  const params = new URLSearchParams(query)
  return { question: newest(question), lens: decode(params.getAll('without')), params }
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
  return <HomePage params={url.params} />
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
