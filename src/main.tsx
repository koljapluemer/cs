import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import { HomePage } from './HomePage.tsx'
import { QuestionPage } from './QuestionPage.tsx'
import { get } from './store.ts'
import { useUrl } from './url.ts'

function App() {
  const url = useUrl()
  const [longLabels, setLongLabels] = useState(false)
  const labels = { longLabels, setLongLabels }
  const question = get('question', url.question)
  return question ? <QuestionPage key={question.id} question={question} url={url} {...labels} /> : <HomePage url={url} {...labels} />
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
