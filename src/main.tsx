import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import { HomePage } from './HomePage.tsx'
import { QuestionPage } from './QuestionPage.tsx'
import { site } from './model.ts'
import { get } from './store.ts'
import { useUrl } from './url.ts'

const LABEL_PREFERENCE = 'cs.longNodeLabels'
const SITE_TITLE = site.title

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
  const lastQuestion = useRef(question)
  useEffect(() => {
    document.title = question ? `${question.label} | ${SITE_TITLE}` : SITE_TITLE
    if (lastQuestion.current !== question && !url.params.has('about')) {
      document.getElementById('page-title')?.focus()
    }
    lastQuestion.current = question
  }, [question, url.params])

  return (
    <>
      <a className="skip-link" href="#main-content" onClick={(event) => {
        event.preventDefault()
        document.getElementById('main-content')?.focus()
      }}>Skip to main content</a>
      {question ? <QuestionPage key={question.id} question={question} url={url} {...labels} /> : <HomePage url={url} {...labels} />}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
