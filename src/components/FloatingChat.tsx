import { useState } from 'react'
import { X } from 'lucide-react'
import ChatPanel from '../chat/ChatPanel'
import { useChat } from '../chat/useChat'

export default function FloatingChat() {
  const [open, setOpen] = useState(false)
  const { inlineVisible } = useChat()

  // The home page box is on screen: two chats at once would be confusing.
  if (inlineVisible) return null

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div className="flex h-[28rem] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-lg border border-border bg-bg-card shadow-xl">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <img src="/don.png" alt="Donald Kimtai" className="h-8 w-8 rounded-full object-cover" />
              <div>
                <p className="text-sm font-medium text-fg">Donald Kimtai</p>
                <p className="text-[11px] text-fg-muted">AI assistant, speaking as Donald</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="grid h-7 w-7 place-items-center rounded-md text-fg-muted hover:bg-bg-elev hover:text-fg"
            >
              <X size={16} />
            </button>
          </div>
          <ChatPanel listClass="flex-1" />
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
