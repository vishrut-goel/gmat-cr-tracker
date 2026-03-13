import './App.css'
import { useEffect, useMemo, useState } from 'react'
import { QUESTIONS } from './questions'
import { supabase } from './supabaseClient'

type QuestionState = {
  done: boolean
  notes: string
}

type StoredState = Record<number, QuestionState>

const STORAGE_KEY = 'gmat-cr-tracker-v1'
const USER_KEY_STORAGE = 'gmat-cr-user-key'

function loadInitialState(): StoredState {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    return JSON.parse(raw) as StoredState
  } catch {
    return {}
  }
}

function saveState(state: StoredState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore write failures
  }
}

function App() {
  const [state, setState] = useState<StoredState>(() => loadInitialState())
  const [userKey] = useState<string>(() => {
    if (typeof window === 'undefined') return ''
    const existing = window.localStorage.getItem(USER_KEY_STORAGE)
    if (existing) return existing
    const newKey =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `anon_${Math.random().toString(36).slice(2)}_${Date.now()}`
    window.localStorage.setItem(USER_KEY_STORAGE, newKey)
    return newKey
  })
  const [typeFilter, setTypeFilter] = useState<string>('All')
  const [difficultyFilter, setDifficultyFilter] = useState<string>('All')
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [page, setPage] = useState<number>(1)

  const PAGE_SIZE = 50

  // Map internal question ids to a continuous display index (1, 2, 3, ...)
  const displayIndexById = useMemo(() => {
    const map = new Map<number, number>()
    QUESTIONS.forEach((q, index) => {
      map.set(q.id, index + 1)
    })
    return map
  }, [])

  const completedCount = QUESTIONS.filter((q) => state[q.id]?.done).length

  const filteredQuestions = useMemo(() => {
    return QUESTIONS.filter((q) => {
      if (typeFilter !== 'All' && q.type !== typeFilter) return false
      if (difficultyFilter !== 'All' && q.difficulty !== difficultyFilter)
        return false
      if (searchTerm.trim()) {
        const s = searchTerm.toLowerCase()
        return (
          q.label.toLowerCase().includes(s) ||
          q.type.toLowerCase().includes(s) ||
          String(q.id).includes(s)
        )
      }
      return true
    })
  }, [typeFilter, difficultyFilter, searchTerm])

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE))

  const pagedQuestions = useMemo(() => {
    const currentPage = Math.min(Math.max(page, 1), totalPages)
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredQuestions.slice(start, start + PAGE_SIZE)
  }, [filteredQuestions, page, totalPages])

  // Reset to first page when filters/search change
  useEffect(() => {
    setPage(1)
  }, [typeFilter, difficultyFilter, searchTerm])

  // Load state from Supabase on first mount
  useEffect(() => {
    if (!userKey) return
    let cancelled = false
    ;(async () => {
      const { data, error } = await supabase
        .from('question_state')
        .select('question_id, done, notes')
        .eq('user_key', userKey)

      if (error || !data || cancelled) return

      const remoteState: StoredState = {}
      for (const row of data as {
        question_id: number
        done: boolean
        notes: string
      }[]) {
        remoteState[row.question_id] = {
          done: row.done,
          notes: row.notes ?? '',
        }
      }

      // Merge remote over local cached state
      setState((prev) => ({
        ...prev,
        ...remoteState,
      }))
    })()

    return () => {
      cancelled = true
    }
  }, [userKey])

  useEffect(() => {
    saveState(state)
  }, [state])

  async function persistQuestionState(questionId: number, next: QuestionState) {
    if (!userKey) return
    try {
      await supabase.from('question_state').upsert(
        {
          user_key: userKey,
          question_id: questionId,
          done: next.done,
          notes: next.notes,
        },
        { onConflict: 'user_key,question_id' }
      )
    } catch {
      // ignore network errors for now; local state is still updated
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>Official GMAT Critical Reasoning Practice</h1>
        <p className="subtitle">
          Track your progress and keep personal notes as you work through
          official GMAT Critical Reasoning questions.
        </p>
        <div className="summary">
          <span>Completed: {completedCount} / {QUESTIONS.length}</span>
          <span> | Showing: {filteredQuestions.length}</span>
          <span> | Page {page} of {totalPages}</span>
        </div>
      </header>

      <main>
        <section className="questions-section">
          <div className="filters-row">
            <div className="filters-left">
              <label className="filter-control">
                <span>Type</span>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                >
                  <option value="All">All</option>
                  <option value="Assumption">Assumption</option>
                  <option value="Strengthen">Strengthen</option>
                  <option value="Weaken">Weaken</option>
                  <option value="Inference">Inference</option>
                  <option value="Paradox">Paradox</option>
                  <option value="Evaluate">Evaluate</option>
                  <option value="Complete the Passage">Complete the Passage</option>
                  <option value="Method of Reasoning">Method of Reasoning</option>
                  <option value="Flaw">Flaw</option>
                  <option value="Parallel Reasoning">Parallel Reasoning</option>
                </select>
              </label>

              <label className="filter-control">
                <span>Difficulty</span>
                <select
                  value={difficultyFilter}
                  onChange={(e) => setDifficultyFilter(e.target.value)}
                >
                  <option value="All">All</option>
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </label>
            </div>

            <div className="filters-right">
              <label className="filter-control search-control">
                <span>Search</span>
                <input
                  type="text"
                  placeholder="Search by text, type, or Q#"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </label>
            </div>
          </div>

          <div className="questions-header-row">
            <span className="col-main">Question</span>
            <span className="col-type">Type</span>
            <span className="col-difficulty">Difficulty</span>
            <span className="col-done">Done</span>
          </div>

          <div className="questions-list">
            {pagedQuestions.map((q) => {
              const qState = state[q.id] || { done: false, notes: '' }
              const displayNumber = displayIndexById.get(q.id) ?? q.id
              return (
                <article key={q.id} className="question-card">
                  <div className="question-main-row">
                    <div className="col-main">
                      <div className="q-title">
                        <span className="q-number">Q{displayNumber}</span>
                        <a
                          href={q.url}
                          target="_blank"
                          rel="noreferrer"
                          className="q-link"
                        >
                          {q.label}
                        </a>
                      </div>
                    </div>
                    <div className="col-type">
                      <span className="pill pill-type">{q.type}</span>
                    </div>
                    <div className="col-difficulty">
                      <span
                        className={`pill pill-diff pill-${q.difficulty.toLowerCase()}`}
                      >
                        {q.difficulty}
                      </span>
                    </div>
                    <div className="col-done">
                      <label className="done-toggle">
                        <input
                          type="checkbox"
                          checked={qState.done}
                          onChange={(e) => {
                            const done = e.target.checked
                            setState((prev) => {
                              const next: StoredState = {
                                ...prev,
                                [q.id]: {
                                  ...(prev[q.id] || { notes: '' }),
                                  done,
                                },
                              }
                              void persistQuestionState(q.id, next[q.id])
                              return next
                            })
                          }}
                        />
                        <span>{qState.done ? 'Done' : 'Not done'}</span>
                      </label>
                    </div>
                  </div>

                  <div className="notes-block">
                    <label className="notes-label" htmlFor={`notes-${q.id}`}>
                      Notes
                    </label>
                    <textarea
                      id={`notes-${q.id}`}
                      className="notes-input"
                      placeholder="Write your takeaway, traps, or strategy for this question..."
                      value={qState.notes}
                      onChange={(e) => {
                        const notes = e.target.value
                        setState((prev) => {
                          const next: StoredState = {
                            ...prev,
                            [q.id]: {
                              ...(prev[q.id] || { done: false }),
                              notes,
                            },
                          }
                          void persistQuestionState(q.id, next[q.id])
                          return next
                        })
                      }}
                    />
                  </div>
                </article>
              )
            })}
          </div>

          <div className="pagination">
            <button
              type="button"
              className="page-button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
            >
              Prev
            </button>
            <span className="page-info">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              className="page-button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
            >
              Next
            </button>
          </div>
        </section>
      </main>
    </div>
  )
}

export default App