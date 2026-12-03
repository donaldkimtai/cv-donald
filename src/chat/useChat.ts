import { createContext, useContext } from 'react'
import type { ChatErrorKind, ChatMessage } from './chatStream'

export interface ChatState {
  messages: ChatMessage[]
  isStreaming: boolean
  error: ChatErrorKind | null
  send(text: string): Promise<void>
  /** True while the home page box is on screen, so the corner button can step aside. */
  inlineVisible: boolean
  setInlineVisible(visible: boolean): void
}

export const ChatContext = createContext<ChatState | null>(null)

export function useChat(): ChatState {
  const state = useContext(ChatContext)
  if (!state) throw new Error('useChat must be used inside ChatProvider')
  return state
}
