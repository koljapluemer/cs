import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import { HomePage } from './HomePage.tsx'
import { QuestionPage } from './QuestionPage.tsx'
import { get } from './store.ts'
import { useUrl } from './url.ts'

const LABEL_PREFERENCE = 'cs.longNodeLabels'

function readLongLabels() {
  try {
    return localStorage.getItem(LABEL_PREFERENCE) !== 'false'
  } catch {
    return true
  }
}

function App() {
  const url = useUrl()
  const [longLabels, setLongLabelsState] = useState(readLongLabels)
  const setLongLabels = (long: boolean) => {
    setLongLabelsState(long)
    try {
      localStorage.setItem(LABEL_PREFERENCE, String(long))
    } catch {
      // The toggle still works for this visit if browser storage is unavailable.
    }
  }
  const labels = { longLabels, setLongLabels }
  const question = get('question', url.question)
  return question ? <QuestionPage key={question.id} question={question} url={url} {...labels} /> : <HomePage url={url} {...labels} />
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
