import { useEffect, useRef, useState } from 'react'
import { X, Send, Loader2 } from 'lucide-react'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

const MAX_MESSAGE_LENGTH = 2000

const WELCOME_MESSAGE: ChatMessage = {
  role: 'assistant',
  content: "Hi, I'm Donald! Ask me anything about my background, skills, or projects.",
}

export default function FloatingChat() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE])
  const [input, setInput] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [messages, open])

  const canSend =
    !isStreaming && input.trim().length > 0 && input.length <= MAX_MESSAGE_LENGTH

  async function sendMessage() {
    const content = input.trim()
    if (!content || isStreaming) return

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content }]
    setMessages([...nextMessages, { role: 'assistant', content: '' }])
    setInput('')
    setError(null)
    setIsStreaming(true)

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: nextMessages }),
      })

      if (!response.ok || !response.body) {
        throw new Error(`Request failed (${response.status})`)
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let assistantContent = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        const events = buffer.split('\n\n')
        buffer = events.pop() ?? ''

        for (const eventBlock of events) {
          if (eventBlock.startsWith('event: error')) {
            const dataLine = eventBlock.split('\n').find((l) => l.startsWith('data: '))
            const payload = dataLine ? JSON.parse(dataLine.slice('data: '.length)) : null
            throw new Error(payload?.message ?? 'The assistant hit an error')
          }

          if (eventBlock.startsWith('data: ')) {
            const raw = eventBlock.slice('data: '.length)
            if (raw === '[DONE]') continue
            const payload = JSON.parse(raw) as { delta?: string; replace?: string }
            if (typeof payload.replace === 'string') {
              assistantContent = payload.replace // server withdrew the reply (e.g. prompt-leak guard)
            } else if (typeof payload.delta === 'string') {
              assistantContent += payload.delta
            } else {
              continue
            }
            setMessages((prev) => {
              const updated = [...prev]
              updated[updated.length - 1] = { role: 'assistant', content: assistantContent }
              return updated
            })
          }
        }
      }
    } catch {
      setError("Sorry, I'm having trouble right now — try again shortly.")
      setMessages((prev) => prev.slice(0, -1)) // drop the empty assistant bubble
    } finally {
      setIsStreaming(false)
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div className="flex h-[28rem] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-lg border border-border bg-bg-elev shadow-xl">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <img
                src="/don.png"
                alt="Donald Kimtai"
                className="h-8 w-8 rounded-full object-cover"
              />
              <div>
                <p className="text-sm font-medium text-fg">Donald Kimtai</p>
                <p className="text-[11px] text-fg-muted">AI assistant, speaking as Donald</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="grid h-7 w-7 place-items-center rounded-md text-fg-muted hover:bg-bg-card hover:text-fg"
            >
              <X size={16} />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`max-w-[85%] rounded-md px-3 py-2 text-sm ${
                  m.role === 'user'
                    ? 'ml-auto bg-accent/10 text-fg'
                    : 'bg-bg-card text-fg-muted'
                }`}
              >
                {m.content || (isStreaming && i === messages.length - 1 ? '…' : '')}
              </div>
            ))}
            {error && <p className="text-xs text-red-400">{error}</p>}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              void sendMessage()
            }}
            className="flex items-center gap-2 border-t border-border p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder="Ask a question…"
              disabled={isStreaming}
              className="flex-1 rounded-md border border-border bg-bg px-3 py-2 text-sm text-fg outline-none focus:border-accent/50 disabled:opacity-60"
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
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close chat' : 'Open chat'}
        className="grid h-12 w-12 place-items-center overflow-hidden rounded-full border border-accent/40 bg-accent/10 text-accent shadow-lg transition-colors hover:bg-accent/20"
      >
        {open ? (
          <X size={20} />
        ) : (
          <img src="/don.png" alt="Chat with Donald" className="h-full w-full object-cover" />
        )}
      </button>
    </div>
  )
}
