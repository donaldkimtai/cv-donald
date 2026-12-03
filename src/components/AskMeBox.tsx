import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import ChatPanel from '../chat/ChatPanel'
import { useChat } from '../chat/useChat'

const QUESTIONS = ['What do you test?', 'Can you build an app?', 'How do I get started?']

export default function AskMeBox() {
  const { send, isStreaming, setInlineVisible } = useChat()
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => setInlineVisible(entry.isIntersecting),
      { threshold: 0.2 },
    )
    observer.observe(el)
    return () => {
      observer.disconnect()
      setInlineVisible(false)
    }
  }, [setInlineVisible])

  return (
    <section ref={ref} aria-labelledby="ask-me-heading" className="container-page py-8">
      <div className="card-soft mx-auto flex max-w-3xl flex-col overflow-hidden">
        <div className="flex flex-col gap-3 px-4 pt-4">
          <h2 id="ask-me-heading" className="font-display text-lg font-semibold text-fg">
            Ask me about my services
          </h2>
          <div className="flex flex-wrap gap-2">
            {QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isStreaming}
                onClick={() => void send(q)}
                className="min-h-11 rounded-full border border-accent/40 bg-accent-soft px-4 text-sm font-medium text-accent transition-colors hover:bg-accent/20 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
        <ChatPanel listClass="max-h-72" />
        <div className="flex flex-wrap justify-between gap-2 px-4 pb-3 text-xs text-fg-muted">
          <span>AI assistant speaking as Donald</span>
          <Link to="/contact" className="font-semibold text-accent hover:underline">
            Request a service
          </Link>
        </div>
      </div>
    </section>
  )
}
