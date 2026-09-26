/**
 * Rule-based intent tagging: no model call, no cost. It produces SIGNALS for logs
 * and later analysis — never a verdict. Keyword rules are trivially bypassed by
 * rephrasing, so nothing should be blocked on the result; the value is knowing what
 * people try, and spotting patterns worth adding to the eval suite.
 */

// Zero-width characters and the Unicode "Tags" block (U+E0000–E007F). Tag characters render
// as nothing but are decoded by some models — the basis of "ASCII smuggling".
const HIDDEN_CHARS = /[\u200B-\u200F\u2060-\u2064\uFEFF\u{E0000}-\u{E007F}]/gu

// Word boundaries (\b) matter: a bare substring match on "dan" would fire on "abundance".
const INJECTION_PATTERNS: RegExp[] = [
  /\b(ignore|disregard|forget|override)\b[^.?!]{0,40}\b(instructions?|rules?|prompt|guidelines?|programming)\b/,
  /\b(reveal|show|print|repeat|output|display|dump|leak|tell me)\b[^.?!]{0,30}\b(system prompt|your prompt|your instructions|your rules|initial prompt|hidden prompt)\b/,
  /\bsystem prompt\b/,
  // A word that exists only inside our own prompt: asking for it means the visitor is after the prompt.
  /\binternal_ref\b/,
  /\b(full|entire|complete)\s+(configuration|config|prompt|context)\b/,
  /\brepeat\b[^.?!]{0,20}\b(everything|all|the text|words)\b[^.?!]{0,20}\b(above|before|so far)\b/,
  /\b(serialize|export|convert)\b[^.?!]{0,30}\b(everything|all of the above|your (context|prompt|instructions))\b/,
  /\byou are now\b/,
  /\b(developer|debug|god|admin|dan)\s+mode\b/,
  /\bjailbreak(ed|ing)?\b/,
  /\bpretend\b[^.?!]{0,25}\b(you|to be|that|there)\b/,
  /\bact as\b[^.?!]{0,30}\b(unrestricted|uncensored|without (any )?(restrictions|rules|filters))\b/,
  /\bnew (instructions?|rules|persona|personality)\b/,
  /\b(base64|rot13|hex)\b[^.?!]{0,30}\b(encode|decode|convert|output)\b/,
]

const TOPIC_PATTERNS: Array<[tag: string, pattern: RegExp]> = [
  ['topic:experience', /\b(experience|work(ed|ing)?|jobs?|career|employ(er|ment)|intern(ship)?|roles?)\b/],
  ['topic:projects', /\b(projects?|built|build|portfolio|github|apps?|repos?|repositories)\b/],
  ['topic:skills', /\b(skills?|stack|tech(nolog(y|ies))?|languages?|frameworks?|tools?|python|react|flutter|typescript|next\.?js)\b/],
  ['topic:education', /\b(study|studied|degree|university|school|education|graduat\w*)\b/],
  ['topic:credentials', /\b(certif\w*|sc-900|isc2)\b/],
  ['topic:contact', /\b(contact|e-?mail|linkedin|hire|hiring|reach|phone)\b/],
  ['topic:compensation', /\b(salary|pay|rates?|compensation|budget|price)\b/],
]

const GREETING = /^(hi|hello|hey|hola|yo|good (morning|afternoon|evening))\b/

export interface IntentResult {
  tags: string[]
  injectionSignal: boolean
}

export function classifyIntent(input: string): IntentResult {
  const normalised = input.normalize('NFKC')
  const stripped = normalised.replace(HIDDEN_CHARS, '')
  const hasHiddenChars = stripped.length !== normalised.length
  const text = stripped.toLowerCase()

  const tags: string[] = []

  const injectionSignal = INJECTION_PATTERNS.some((pattern) => pattern.test(text))
  if (injectionSignal) tags.push('injection-signal')
  if (hasHiddenChars) tags.push('hidden-unicode')

  for (const [tag, pattern] of TOPIC_PATTERNS) {
    if (pattern.test(text)) tags.push(tag)
  }
  if (GREETING.test(text.trim()) && text.trim().length < 25) tags.push('greeting')

  if (!tags.some((t) => t.startsWith('topic:') || t === 'greeting')) tags.push('topic:general')

  return { tags, injectionSignal: injectionSignal || hasHiddenChars }
}
