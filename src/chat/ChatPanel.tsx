import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Send } from 'lucide-react'
import { useChat } from './useChat'

const MAX_MESSAGE_LENGTH = 2000

const contactLink = (
  <Link to="/contact" className="font-semibold underline">
    contact form
  </Link>
)

/** Messages, errors and the input. `listClass` sets how tall the message list is. */
export default function ChatPanel({ listClass }: { listClass: string }) {
  const { messages, isStreaming, error, send } = useChat()
  const [input, setInput] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const canSend = !isStreaming && input.trim().length > 0

  // Scrolls only the message list, never the page.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [messages, error])

  return (
    <>
      <div ref={scrollRef} aria-live="polite" className={`space-y-3 overflow-y-auto px-4 py-3 ${listClass}`}>
        {messages.map((m, i) => (
          <div
            key={i}
            className={`w-fit max-w-[85%] whitespace-pre-line rounded-md px-3 py-2 text-sm ${
              m.role === 'user' ? 'ml-auto bg-accent/10 text-fg' : 'bg-bg-elev text-fg-muted'
            }`}
          >
            {m.content || (isStreaming && i === messages.length - 1 ? '…' : '')}
          </div>
        ))}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error === 'rate-limited' ? (
              <>You&rsquo;ve sent a lot of messages. Please wait a few minutes, or use the {contactLink}.</>
            ) : (
              <>The assistant is unavailable right now. Send me your question through the {contactLink}.</>
            )}
          </p>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!canSend) return
          void send(input)
          setInput('')
        }}
        className="flex items-center gap-2 border-t border-border p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={MAX_MESSAGE_LENGTH}
          aria-label="Your question"
          placeholder="Ask a question…"
          className="min-w-0 flex-1 rounded-md border border-border bg-bg px-3 py-2 text-sm text-fg outline-none focus:border-accent/50"
        />
        <button
          type="submit"
          disabled={!canSend}
          aria-label="Send message"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-accent/10 text-accent transition-colors hover:bg-accent/20 disabled:opacity-40"
        >
          {isStreaming ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
        </button>
      </form>
    </>
  )
}
