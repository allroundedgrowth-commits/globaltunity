'use client'

import { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, Loader2, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils/format'
import type { OpportunityWithCategory } from '@/types'

interface Message {
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

interface AssistantChatProps {
  opportunity?: OpportunityWithCategory
  opportunityId?: string
}

const SUGGESTED_QUESTIONS = [
  'Am I eligible for this opportunity?',
  'What documents do I need?',
  'Is this fully funded?',
  'What is the application deadline?',
  'How should I prepare my application?',
]

export function AssistantChat({ opportunity, opportunityId }: AssistantChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: opportunity
        ? `Hi! I'm your Globetunity Assistant. I can help you understand **${opportunity.title}** — eligibility, requirements, funding, and how to apply. What would you like to know?`
        : "Hi! I'm your Globetunity Assistant. I can help you find opportunities, understand eligibility, and prepare your applications. What can I help you with today?",
      timestamp: new Date(),
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function handleSend(text?: string) {
    const question = text || input.trim()
    if (!question || loading) return

    setInput('')
    const userMsg: Message = { role: 'user', content: question, timestamp: new Date() }
    setMessages((prev) => [...prev, userMsg])
    setLoading(true)

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
          opportunityId: opportunityId || opportunity?.id,
        }),
      })

      const data = await res.json()
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.answer || 'I could not generate a response. Please try again.',
          timestamp: new Date(),
        },
      ])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Sorry, I encountered an error. Please try again.',
          timestamp: new Date(),
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  // Renders **bold** as <strong> and keeps line breaks. Text is never parsed as HTML.
  function formatContent(content: string) {
    return content.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>,
    )
  }

  return (
    <div className="card flex flex-col h-[480px]">
      {/* Header */}
      <div className="flex items-center gap-3 p-4 border-b border-surface-100">
        <div className="w-8 h-8 rounded-lg bg-brand-gradient flex items-center justify-center">
          <Sparkles size={16} className="text-white" />
        </div>
        <div>
          <p className="text-sm font-semibold text-surface-900">Globetunity Assistant</p>
          <p className="text-xs text-surface-500">AI-powered · Always verify at official sources</p>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-success-500 animate-pulse-soft" />
          <span className="text-xs text-surface-500">Online</span>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={cn('flex gap-2.5', msg.role === 'user' ? 'justify-end' : 'justify-start')}
          >
            {msg.role === 'assistant' && (
              <div className="w-7 h-7 rounded-full bg-brand-gradient flex items-center justify-center flex-shrink-0 mt-0.5">
                <Bot size={14} className="text-white" />
              </div>
            )}
            <div
              className={cn(
                'max-w-[80%] rounded-xl px-4 py-2.5 text-sm leading-relaxed',
                msg.role === 'user'
                  ? 'bg-brand-600 text-white rounded-br-sm'
                  : 'bg-surface-50 text-surface-800 border border-surface-200 rounded-bl-sm'
              )}
            >
              <span className="whitespace-pre-wrap">{formatContent(msg.content)}</span>
            </div>
            {msg.role === 'user' && (
              <div className="w-7 h-7 rounded-full bg-surface-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                <User size={14} className="text-surface-600" />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex gap-2.5">
            <div className="w-7 h-7 rounded-full bg-brand-gradient flex items-center justify-center flex-shrink-0">
              <Bot size={14} className="text-white" />
            </div>
            <div className="bg-surface-50 border border-surface-200 rounded-xl rounded-bl-sm px-4 py-3">
              <Loader2 size={14} className="animate-spin text-brand-600" />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Suggested questions */}
      {messages.length <= 1 && (
        <div className="px-4 pb-2">
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUESTIONS.slice(0, 3).map((q) => (
              <button
                key={q}
                onClick={() => handleSend(q)}
                className="text-xs px-2.5 py-1 bg-brand-50 text-brand-700 rounded-full border border-brand-100 hover:bg-brand-100 transition-colors"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="p-3 border-t border-surface-100">
        <form
          onSubmit={(e) => { e.preventDefault(); handleSend() }}
          className="flex gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about eligibility, requirements, funding..."
            className="flex-1 input text-sm py-2"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="p-2.5 rounded-lg bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Send size={15} />
          </button>
        </form>
        <p className="text-xs text-surface-400 mt-1.5 text-center">
          AI responses are for guidance only. Always verify at official sources.
        </p>
      </div>
    </div>
  )
}
