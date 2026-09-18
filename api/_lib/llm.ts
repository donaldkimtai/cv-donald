export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

const GEMINI_MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.6-flash'

/**
 * Streams plain-text chunks from Gemini as they arrive.
 * This is the ONLY file that knows Gemini's request/response shape —
 * swapping providers later means changing this file, not its callers.
 */
export async function* streamGeminiText(
  messages: ChatMessage[],
  systemPrompt: string,
): AsyncGenerator<string> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set on the server')
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:streamGenerateContent?alt=sse&key=${apiKey}`

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: messages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
    }),
  })

  if (!response.ok || !response.body) {
    const errorText = await response.text().catch(() => '')
    throw new Error(`Gemini request failed (${response.status}): ${errorText.slice(0, 300)}`)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    const lines = buffer.split('\n')
    buffer = lines.pop() ?? '' // last entry may be an incomplete line — save it for next read

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      const jsonStr = line.slice('data: '.length).trim()
      if (!jsonStr) continue

      const chunk = JSON.parse(jsonStr)
      const text = chunk?.candidates?.[0]?.content?.parts?.[0]?.text
      if (text) yield text as string
    }
  }
}
