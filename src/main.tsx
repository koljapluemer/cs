import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import { HomePage } from './HomePage.tsx'
import { QuestionPage } from './QuestionPage.tsx'
import { get } from './store.ts'
import { useUrl } from './url.ts'

function App() {
  const url = useUrl()
  const question = get('question', url.question)
  return question ? <QuestionPage key={question.id} question={question} url={url} /> : <HomePage url={url} />
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
