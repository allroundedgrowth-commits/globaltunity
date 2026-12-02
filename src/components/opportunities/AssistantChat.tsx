'use client'

import { useRef, useState } from 'react'
import { Send, Sparkles, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils/format'

interface Answer { official: string; suggestions: string; source: 'ai' | 'fallback' }
type Turn = { role: 'user'; text: string } | { role: 'assistant'; answer: Answer } | { role: 'error'; text: string }

const SUGGESTED = ['Am I eligible?', 'What do I need to submit?', 'Is it fully funded?', 'When is the deadline?', 'Which countries are eligible?']

/** Plain text with line breaks. Never parsed as HTML. */
function Text({ value }: { value: string }) {
  return <span className="whitespace-pre-wrap">{value}</span>
}

export function AssistantChat({ opportunityId, verificationLabel }: { opportunityId: string; verificationLabel: string }) {
  const [turns, setTurns] = useState<Turn[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const end = useRef<HTMLDivElement>(null)

  async function ask(question: string) {
    const q = question.trim()
    if (!q || loading) return
    setInput('')
    const history = turns.flatMap((t): { role: 'user' | 'assistant'; content: string }[] =>
      t.role === 'user' ? [{ role: 'user', content: t.text }]
        : t.role === 'assistant' ? [{ role: 'assistant', content: `${t.answer.official}\n${t.answer.suggestions}` }] : [])
    setTurns((p) => [...p, { role: 'user', text: q }])
    setLoading(true)
    try {
      const res = await fetch('/api/assistant', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, opportunityId, history: history.slice(-10) }),
      })
      const data = await res.json()
      setTurns((p) => [...p, res.ok ? { role: 'assistant', answer: data as Answer } : { role: 'error', text: data.error ?? 'Something went wrong' }])
    } catch {
      setTurns((p) => [...p, { role: 'error', text: 'Could not reach the assistant. Check your connection.' }])
    } finally {
      setLoading(false)
      setTimeout(() => end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50)
    }
  }

  return (
    <section className="card" aria-labelledby="assistant-heading">
      <header className="flex items-center gap-3 p-4 border-b border-surface-100">
        <span className="w-8 h-8 rounded-lg bg-brand-gradient flex items-center justify-center" aria-hidden><Sparkles size={16} className="text-white" /></span>
        <div>
          <h2 id="assistant-heading" className="text-sm font-semibold text-surface-900">Ask about this opportunity</h2>
          <p className="text-xs text-surface-500">Answers use this listing ({verificationLabel.toLowerCase()}) and your eligibility result.</p>
        </div>
      </header>

      <div className="p-4 space-y-3 max-h-[28rem] overflow-y-auto" aria-live="polite">
        {turns.length === 0 && (
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED.map((q) => (
              <button key={q} type="button" onClick={() => ask(q)} className="text-xs px-2.5 py-1 bg-brand-50 text-brand-700 rounded-full border border-brand-100 hover:bg-brand-100">{q}</button>
            ))}
          </div>
        )}
        {turns.map((t, i) =>
          t.role === 'user' ? (
            <p key={i} className="ml-auto max-w-[85%] w-fit rounded-xl rounded-br-sm bg-brand-600 text-white px-3 py-2 text-sm"><Text value={t.text} /></p>
          ) : t.role === 'error' ? (
            <p key={i} role="alert" className="text-sm text-danger-600">{t.text}</p>
          ) : (
            <div key={i} className="max-w-[92%] space-y-2">
              <div className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-surface-800">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-surface-500 mb-1">From the listing</p>
                <Text value={t.answer.official} />
              </div>
              {t.answer.suggestions && (
                <div className="rounded-xl border border-brand-100 bg-brand-50 px-3 py-2 text-sm text-surface-800">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-700 mb-1">Suggestions (AI-generated)</p>
                  <Text value={t.answer.suggestions} />
                </div>
              )}
              {t.answer.source === 'fallback' && <p className="text-[11px] text-surface-500">AI suggestions are unavailable, so this answer is taken directly from the listing.</p>}
            </div>
          ),
        )}
        {loading && <Loader2 size={16} className="animate-spin text-brand-600" aria-label="Waiting for answer" />}
        <div ref={end} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(input) }} className="p-3 border-t border-surface-100 flex gap-2">
        <label htmlFor="assistant-q" className="sr-only">Your question</label>
        <input id="assistant-q" value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} disabled={loading}
          placeholder="Ask about eligibility, documents, funding…" className="input flex-1 py-2" />
        <button type="submit" disabled={!input.trim() || loading} aria-label="Send"
          className={cn('p-2.5 rounded-lg bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-50')}>
          <Send size={15} aria-hidden />
        </button>
      </form>
      <p className="px-3 pb-3 text-[11px] text-surface-500">Guidance only. Confirm everything on the official site before applying.</p>
    </section>
  )
}
