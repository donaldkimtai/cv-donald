import { useRef, useState, type ReactNode } from 'react'
import { ChatError, streamChat, type ChatErrorKind, type ChatMessage } from './chatStream'
import { ChatContext } from './useChat'

const WELCOME_MESSAGE: ChatMessage = {
  role: 'assistant',
  content: "Hi, I'm Donald! Ask me about my services, background or projects.",
}

/** Holds the one conversation that the home page box and the corner chat both show. */
export default function ChatProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE])
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState<ChatErrorKind | null>(null)
  const [inlineVisible, setInlineVisible] = useState(false)
  // A ref, not state: two quick clicks must not both get through before a re-render.
  const busy = useRef(false)

  async function send(text: string) {
    const content = text.trim()
    if (!content || busy.current) return
    busy.current = true

    const history: ChatMessage[] = [...messages, { role: 'user', content }]
    setMessages([...history, { role: 'assistant', content: '' }])
    setError(null)
    setIsStreaming(true)

    try {
      await streamChat(history, (reply) =>
        setMessages([...history, { role: 'assistant', content: reply }]),
      )
    } catch (err) {
      setError(err instanceof ChatError ? err.kind : 'unavailable')
      setMessages(history) // drop the unfinished assistant bubble
    } finally {
      busy.current = false
      setIsStreaming(false)
    }
  }

  return (
    <ChatContext.Provider
      value={{ messages, isStreaming, error, send, inlineVisible, setInlineVisible }}
    >
      {children}
    </ChatContext.Provider>
  )
}
