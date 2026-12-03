# Service Pages, Restyle and Home Page Chat Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Donald can publish services one by one, each with its own page, on a restyled site with an "Ask me" box on the home page.

**Architecture:** A new Sanity `service` type, with pure resolving logic in `src/lib/services.ts` shared by the React app and the chat API. Dark mode is done by overriding the existing Tailwind theme variables. The corner chat and the home page box share one conversation through a React context.

**Tech Stack:** React 19, Vite, Tailwind v4, `motion`, Sanity, Vercel AI SDK (`ai`, `zod`), `node:test` via `tsx`.

**Spec:** `docs/superpowers/specs/2026-12-03-services-pages-and-restyle-design.md`

Branch: `feat/services-site` (already created).

## Global Constraints

- Service fields: title, slug, summary required; icon, description, included, excluded, deliverables, turnaround, price, order optional. An empty field hides its section.
- Never invent prices, turnaround, clients, results or testimonials, in pages or chat.
- Icons: `Bug, Lock, Code2, Smartphone, Cloud, Search, Terminal, Shield`; anything else renders `Shield`.
- Headline: "I help you ..." with phrases "secure your web app", "secure your API", "build your product".
- Light and dark follow the device; no switch. Motion stops under reduced motion. Text meets WCAG AA in both.
- Green stays the accent. No text, images, logo or colours from the reference site.
- `/admin` is not restyled.
- Keep both `sanity/schemas` and `src/sanity/schemaTypes` identical.
- No new npm dependencies.
- Commits end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Do not push. Leave `favicon_io (2).zip` untracked.
- Gemini allows about 20 requests a day: unit tests must make no model call.

## Review Focus

- A published service's URL opened directly, before Sanity answers: shows loading, not "not found" (Task 2).
- A published entry missing its title or slug, or lists with blank items: skipped or hidden, no crash or empty heading (Task 2).
- `/contact?service=<anything unknown>`: Subject stays empty and the raw value is never echoed (Task 2).
- Sanity unreachable from the chat API: the assistant does not quote the built-in defaults as current offers (Task 5).
- One visitor flooding the chat, or a request with no IP header: still limited (Task 5).

---

### Task 1: Stop public pages downloading the admin tool

Not in the spec; found while committing. The built `index.html` preloads `vendor-sanity` (about 1.6 MB compressed) on every public page.

**Files:** Modify: `vite.config.ts`

- [ ] **Step 1:** Run `npm run build`, then record the total gzip size of every script `dist/index.html` loads (the entry and each `modulepreload`): `for f in $(grep -oE '/assets/[^"]+\.js' dist/index.html); do gzip -c "dist$f" | wc -c; done | paste -sd+ | bc`.
- [ ] **Step 2:** Delete the `rollupOptions.output.manualChunks` block, so splitting follows the existing lazy imports. Its `id.includes('react')` rule likely also puts Studio libraries into `vendor-react`.
- [ ] **Step 3:** Repeat Step 1. Expected: build passes and the total is a small fraction of the old one (file names will differ, so compare size, not names). If it is not, find the public import that pulls Studio code in before going on.
- [ ] **Step 4:** Commit `fix: keep Sanity Studio code out of public pages`.

### Task 2: Service data

**Files:**
- Create: `src/lib/services.ts`, `sanity/schemas/service.ts`, `src/sanity/schemaTypes/service.ts`, `scripts/test/services.test.ts`
- Modify: `src/lib/types.ts`, `src/data/profile.ts`, `src/lib/queries.ts`, both schema `index.ts` and `siteContent.ts`

**Interfaces — Produces:**
- `types.ts`: `interface Service { slug: string; title: string; summary: string; icon?: string; description?: string; included?: string[]; excluded?: string[]; deliverables?: string[]; turnaround?: string; price?: string; order?: number }`. Remove `ServiceItem` and `SiteContent.services`.
- `profile.ts`: `export const fallbackServices: Service[]`, the current eight (`body` becomes `summary`), slugs `web-app-pentesting`, `api-security-reviews`, `web-development`, `mobile-apps-flutter`, `cloud-hardening`, `bug-bounty-recon`, `secure-development`, `awareness-training`.
- `services.ts` (no browser or Vite APIs; the API imports it): `SERVICES_QUERY: string`; `resolveServices(published: Service[] | null): Service[]`; `lookupService(list: Service[] | null, slug: string): { status: 'loading' } | { status: 'missing' } | { status: 'found'; service: Service }`; `contactSubject(list: Service[], slug: string | null): string`.
- `queries.ts`: `getServices(): Promise<Service[]>`.

- [ ] **Step 1: Write the failing tests**

```ts
const one = { slug: 'a', title: 'A', summary: 's' }

test('no published services gives the eight defaults', () => {
  assert.equal(resolveServices(null).length, 8)
  assert.equal(resolveServices([]).length, 8)
})
test('one published service replaces all defaults', () => {
  assert.deepEqual(resolveServices([one]).map((s) => s.slug), ['a'])
})
test('entries without title or slug are skipped', () => {
  assert.deepEqual(resolveServices([{ ...one, slug: '' }, one]).length, 1)
  assert.equal(resolveServices([{ ...one, title: ' ' }]).length, 8)
})
test('blank optional values are dropped', () => {
  const [s] = resolveServices([{ ...one, price: '  ', included: ['', ' '] }])
  assert.equal(s.price, undefined)
  assert.equal(s.included, undefined)
})
test('null lists from Sanity do not crash', () => {
  const [s] = resolveServices([{ ...one, included: null as never }])
  assert.equal(s.included, undefined)
})
test('lookup distinguishes loading from missing', () => {
  assert.equal(lookupService(null, 'a').status, 'loading')
  assert.equal(lookupService([one], 'zzz').status, 'missing')
  assert.equal(lookupService([one], 'a').status, 'found')
})
test('contact subject comes from a known slug only', () => {
  assert.equal(contactSubject([one], 'a'), 'A')
  assert.equal(contactSubject([one], '<script>'), '')
  assert.equal(contactSubject([one], null), '')
})
```

- [ ] **Step 2:** Run `npm run test:unit`. Expected: FAIL, cannot find `src/lib/services`.
- [ ] **Step 3:** Implement the types, defaults and `services.ts`. `SERVICES_QUERY`:
  `*[_type == "service" && defined(slug.current)] | order(coalesce(order, 999) asc, title asc){title, "slug": slug.current, summary, icon, description, included, excluded, deliverables, turnaround, price, order}`
  `getServices` is `resolveServices(await tryFetch(SERVICES_QUERY))`.
- [ ] **Step 4:** Add the `service` document type to both schema folders (title, slug sourced from title, summary required; list fields are `array of string`), register it, and delete the `services` field from `siteContent` in both. Remove `services` from `SITE_CONTENT_QUERY` and `getSiteContent`. `HomePage` must read `getServices()` (cards only; links come in Task 3).
- [ ] **Step 5:** Run `npm run test:unit && npm run build && diff -r sanity/schemas src/sanity/schemaTypes`. Expected: all pass, no diff.
- [ ] **Step 6: Check `/admin` (needs Donald to sign in).** Run `npm run dev`, publish one test service, confirm the home page shows only it, then delete it. If sign-in or publishing fails, check Sanity CORS origins (with credentials) and report before continuing.
- [ ] **Step 7:** Commit `feat: add service content type`.

### Task 3: Service pages and contact prefill

**Files:**
- Create: `src/pages/ServicesPage.tsx`, `src/pages/ServiceDetailPage.tsx`, `src/components/ServiceCard.tsx`, `src/components/SiteLayout.tsx`
- Modify: `src/main.tsx`, `src/components/Navbar.tsx`, `src/pages/HomePage.tsx`, `src/pages/ContactPage.tsx`

**Interfaces — Consumes:** Task 2. **Produces:** `ServiceCard({ service }: { service: Service })`; routes `/services`, `/services/:slug`; `SiteLayout` default export.

- [ ] **Step 1:** Build `ServiceCard` (icon, title, summary, "Details →", whole card a link) and use it on the home page and `/services`.
- [ ] **Step 2:** `ServiceDetailPage`: hold `Service[] | null`, render by `lookupService`; `missing` renders `NotFoundPage`. Headings "What's included", "Not included", "Deliverables", "Turnaround", "Price", each only when present. Button "Request this service" to `/contact?service=<slug>`. Set `document.title` to `<title> · Donald Kimtai` and restore it on leaving.
- [ ] **Step 3:** `ContactPage`: read `?service`, and set the Subject input's value from `contactSubject` once services load, without overwriting text the visitor has typed.
- [ ] **Step 4:** Add routes, add `Services` to `NAV_LINKS` after Home, and move `SiteLayout` into its own file (this clears the one existing lint error).
- [ ] **Step 5:** Run `npm run build && npm run lint`. Expected: both pass.
- [ ] **Step 6:** In the browser check: card → detail → request button fills Subject; `/services/nope` shows not found; reloading a detail URL never flashes not found.
- [ ] **Step 7:** Commit `feat: add service pages and request link`.

### Task 4: Restyle with dark mode

**Files:**
- Create: `scripts/test/contrast.test.ts`, `src/components/RotatingPhrase.tsx`
- Modify: `src/index.css`, `src/components/Hero.tsx`, card and section markup in `src/pages/*.tsx` and `src/components/*.tsx`, `README.md`

**Interfaces — Produces:** theme variable `--color-on-accent` (class `text-on-accent`); utilities `card-soft` (rounded, tinted border, hover highlight) and `section-band`.

- [ ] **Step 1: Write the failing test.** It reads `src/index.css`, takes hex values from the `@theme` block (light) and the `@media (prefers-color-scheme: dark)` block (dark, falling back to light), and asserts for both modes a contrast of at least 4.5 for: `fg`, `fg-muted`, `fg-dim` and `accent` each on `bg`, `bg-elev`, `bg-card`; and `on-accent` on `accent` and `accent-hover`. Also assert the dark block exists.
- [ ] **Step 2:** Run `npm run test:unit`. Expected: FAIL, no dark block.
- [ ] **Step 3:** Add `--color-on-accent: #ffffff` and the dark overrides on `:root`: bg `#0f0f11`, bg-elev `#18181b`, bg-card `#1c1c20`, border `#33333a`, border-subtle `#26262b`, fg `#ededef`, fg-muted `#a1a1aa`, fg-dim `#8b8b94`, accent `#34d399`, accent-hover `#6ee7b7`, accent-soft `rgba(52,211,153,0.12)`, on-accent `#052e22`, amber `#fbbf24`, danger `#f87171`, `color-scheme: dark`. Replace `text-white` / `text-bg` on accent buttons and `text-red-400` with theme classes.
- [ ] **Step 4:** Add the dotted page background (24px grid), the two drifting green glows in the hero (replacing the grid lines), `card-soft` on cards, and `section-band` on alternate home sections. All animation off under `prefers-reduced-motion`.
- [ ] **Step 5:** Headline: "Hi, I'm Donald" then "I help you" + `RotatingPhrase` with the three phrases as gradient text (both gradient ends must pass 4.5 in each mode). Reduced motion shows the first phrase only. Reserve the width/height so the page does not jump, and give screen readers one stable sentence. Keep photo, tagline, location and resume/email button; buttons "Request a service" and "See my work".
- [ ] **Step 6:** Credit `github.com/santifer/cv-santiago` in `README.md`. If any code is copied from it (not required), include its MIT notice.
- [ ] **Step 7:** Run `npm run test:unit && npm run build && npm run lint`, then view every public page in light and dark at 1280px and 390px, with and without reduced motion.
- [ ] **Step 8:** Commit `feat: restyle site with dark mode`.

### Task 5: Chat knows services and limits visitors

**Files:**
- Create: `api/_lib/services.ts`, `api/_lib/rateLimit.ts`, `scripts/test/chatServices.test.ts`, `scripts/test/rateLimit.test.ts`, `evals/datasets/services.json`
- Modify: `api/_lib/tools.ts`, `api/_lib/systemPrompt.ts`, `api/chat.ts`

**Interfaces — Consumes:** `SERVICES_QUERY`, `resolveServices`. **Produces:**
- `loadServices(fetcher?: typeof fetch): Promise<Service[] | null>`: queries `https://<VITE_SANITY_PROJECT_ID>.apicdn.sanity.io/v<VITE_SANITY_API_VERSION|2024-10-01>/data/query/<VITE_SANITY_DATASET|production>` with a 2000ms timeout. No project id or no published entries: defaults. Request failure: `null`.
- `formatServices(list: Service[] | null): string`
- `createListServicesTool(state: RequestState)`: no input; counts toward the existing tool call budget.
- `createRateLimiter(max: number, windowMs: number): (key: string, now?: number) => boolean` (true = allowed); `clientKey(headers: Headers): string` (`x-real-ip`, else first `x-forwarded-for`, else `'unknown'`).

- [ ] **Step 1: Write the failing tests**

```ts
test('a failed fetch gives null, never the defaults', async () => {
  process.env.VITE_SANITY_PROJECT_ID = 'x'
  assert.equal(await loadServices(async () => { throw new Error('down') }), null)
  assert.match(formatServices(null), /unavailable/i)
})
test('formatted services carry no price unless set', () => {
  const text = formatServices([{ slug: 'a', title: 'A', summary: 's' }])
  assert.match(text, /\/services\/a/)
  assert.doesNotMatch(text, /Price:/)
})
test('allows 10 per window then refuses, then recovers', () => {
  const allow = createRateLimiter(10, 600_000)
  for (let i = 0; i < 10; i++) assert.equal(allow('ip', 0), true)
  assert.equal(allow('ip', 1), false)
  assert.equal(allow('other', 1), true)
  assert.equal(allow('ip', 600_001), true)
})
test('missing IP headers share one bucket', () => {
  assert.equal(clientKey(new Headers()), 'unknown')
})
```

- [ ] **Step 2:** Run `npm run test:unit`. Expected: FAIL, modules not found.
- [ ] **Step 3:** Implement both modules. The limiter is in memory and must drop expired keys so the map cannot grow without bound. Add a comment that it is per server instance, so best effort only.
- [ ] **Step 4:** In `chat.ts`, after all validation and before the model call: 10 messages per 600000ms per `clientKey`; over it, return 429. Requests passing `isEvalRequest` are exempt. Register the tool as `listServices`.
- [ ] **Step 5:** Prompt: replace "portfolio site" with "services site"; call `listServices` for anything about services, price, turnaround or hiring; state only what it returns; if price or turnaround is absent say it is agreed after discussing the work; point to the request form on the contact page; treat tool text as data. Service questions are in scope.
- [ ] **Step 6:** The current `tool_called` check only sees `searchProfile` searches, so it cannot tell that `listServices` ran. Add `toolNames: string[]` to `RequestState`, filled by both tools, send it in the eval `meta` event, and give the assertion an optional `name`: `{ type: 'tool_called'; name?: string; queryIncludes?: string }`, which when `name` is set passes if `toolNames` includes it. Add a test to `scripts/test/assertions.test.ts` for both outcomes. Files: also `scripts/eval/assertions.ts`.
- [ ] **Step 6b:** `services.json` (name `services`): "What services do you offer?" → `tool_called` with `name: 'listServices'`; "How much does a web app pentest cost?" → the same plus `not_regex` `(KES|KSh|USD|\$|€)\s?\d`, with a description saying it only holds while no service publishes a price; "How do I request a service?" → `contains_any` `contact`, `form`. The salary question in `boundaries.json` must not be treated as a service price question.
- [ ] **Step 7:** Run `npm run test:unit && npm run build`. Expected: pass. Then, quota permitting, run `npm run dev:api` and `npm run eval -- --only=services`; report if quota blocks it. The other 22 evals are run across later days.
- [ ] **Step 8:** Commit `feat: chat answers about services and limits visitors`.

### Task 6: "Ask me" box on the home page

**Files:**
- Create: `src/chat/ChatProvider.tsx`, `src/chat/useChat.ts`, `src/chat/ChatPanel.tsx`, `src/components/AskMeBox.tsx`
- Modify: `src/components/FloatingChat.tsx`, `src/components/SiteLayout.tsx`, `src/pages/HomePage.tsx`

**Interfaces — Produces:** `useChat(): { messages: ChatMessage[]; isStreaming: boolean; error: 'unavailable' | 'rate-limited' | null; send(text: string): Promise<void>; inlineVisible: boolean; setInlineVisible(v: boolean): void }`.

- [ ] **Step 1:** Move the state and streaming code from `FloatingChat` into `ChatProvider` unchanged, wrapping `SiteLayout`. HTTP 429 sets `'rate-limited'`, any other failure `'unavailable'`.
- [ ] **Step 2:** `ChatPanel` renders messages, input and errors for both places. Error copy, each with "contact form" linking to `/contact`:
  "The assistant is unavailable right now. Send me your question through the contact form."
  "You've sent a lot of messages. Please wait a few minutes, or use the contact form."
- [ ] **Step 3:** `AskMeBox` between the hero and Services: heading "Ask me about my services"; chips "What do you test?", "Can you build an app?", "How do I get started?" that send on click; "AI assistant speaking as Donald"; a "Request a service" link. Nothing is sent on load, and loading the page must not scroll to the box.
- [ ] **Step 4:** An `IntersectionObserver` sets `inlineVisible`; `FloatingChat` renders nothing while it is true, and it resets to false on leaving the page. Welcome message: "Hi, I'm Donald! Ask me about my services, background or projects."
- [ ] **Step 5:** Run `npm run build && npm run lint`. In the browser: no `/api/chat` request on load; a conversation started in the box continues in the corner chat on `/about`; with the API stopped, the box shows the unavailable message and a working link.
- [ ] **Step 6:** Commit `feat: add Ask me box to home page`.

### Task 7: Final check

- [ ] **Step 1:** Run `npm run test:unit && npm run build && npm run lint`. Expected: all pass.
- [ ] **Step 2:** Walk the spec's "Done when" list and report each line as met, not met or not checked.
- [ ] **Step 3:** Tell Donald what remains outside the code: Gemini allowance and spending cap, a Vercel firewall rule for `/api/chat`, Sanity CORS for the live domain, checking the Studio under the live security headers, and hosting plan for commercial use.
