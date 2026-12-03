# Service pages and restyle

Date: 2026-12-03. Status: approved 2026-12-03.

## Why

The site is changing from a portfolio into a site that sells Donald Kimtai's services, under their own
name. They want to add services one by one themselves, and give each enough detail for a buyer to act.

## Goals

- Donald adds, edits, orders and removes services from `/admin`, with no code changes.
- Each service has its own shareable page.
- A visitor can request a specific service.
- The site takes on the visual style of santifer.io, in Donald's current green, light and dark.

## Not included

- Freelancing platform features (set aside for now).
- Payments, booking calendar, case studies, testimonials.
- Hosting, legal and tax tasks.
- Per-service link previews. A service link shared on WhatsApp or LinkedIn will show the site's general
  preview, not that service's title.

## Anti-goals

- Looking like a copy of someone else's site: no reuse of their text, images, logo or brand colours.
- Inventing prices, clients, results or testimonials.

## Approaches

| Approach | Trade-off |
|---|---|
| A. Keep the short cards in Site content | No work, but no detail and nothing to link to |
| **B. Each service is its own entry with its own page (chosen)** | Moderate work; room for detail and direct links |

Style: **their style in Donald's green** is assumed (proposed, not explicitly picked). The alternatives
were their colours too, or a lighter version without dark mode and the changing headline.

## Services

New `service` content type, added to both `sanity/schemas` and `src/sanity/schemaTypes`.

| Field | Required | Notes |
|---|---|---|
| Title, slug | yes | |
| Summary | yes | Shown on the card |
| Icon | no | Existing eight names; shield otherwise |
| Description | no | |
| What's included, Not included, Deliverables | no | Lists |
| Turnaround, Price | no | Free text |
| Order | no | Lower shows first |

An empty field hides its section. No price means no price shown.

- `/services`: all services as cards.
- `/services/:slug`: the full detail and a **Request this service** button. An unknown slug shows the
  not-found page.
- Home page: the cards link to the detail pages.
- Navigation: add **Services**.
- **Request this service** opens the contact form with the subject filled in with the service title.

Until the first service is published, the current eight show as built-in defaults (title and summary
only). Publishing one replaces them all. The defaults get their own slugs, so their cards open a working
page, as built-in projects already do (builder's call, not yet confirmed).

`/contact?service=<slug>` sets the starting value of the Subject field, which the visitor can still edit. The old Services list in Site content is removed from the
editor. Anything already typed there needs re-entering as service entries.

## "Ask me" box on the home page

Chosen from three mockups (option A: https://claude.ai/artifact/6BuMfRyZqjLLB3M7vnKRcp). The others
were a corner chat that opens by itself, and chat as the whole top section.

- Sits below the headline and buttons, above Services.
- Heading "Ask me about my services", three ready-made questions, a text field, and a line saying it is
  an AI assistant speaking as Donald. Nothing is sent until the visitor asks.
- The corner button stays on other pages and shares the same conversation. On the home page it is
  hidden while the box is on screen (builder's call).
- The assistant answers service questions from the published services (the built-in defaults when
  none are published) and points people to the request form. It must not invent prices, turnaround or
  anything else a service does not state.
- Its instructions stop calling this a "portfolio site".
- If the assistant is unavailable, including when the daily limit is used up, the box says so and
  links to the contact form.
- Limit how many messages one visitor can send, since the endpoint currently has no such limit and the
  box makes it more visible. Existing size caps and the leak guard stay.
- Existing chatbot evals still pass, and new ones cover service questions and invented prices.

Not part of the code work: the current allowance of about 20 requests a day is too small for a home
page. Donald decides whether to pay for more; if so, set a spending cap first.

## Style

- Faint dotted page background.
- Two soft, slowly moving green glows behind the home page's top section.
- Headline "I help you ..." with a changing gradient phrase: "secure your web app", "secure your API",
  "build your product". Donald's photo stays.
- Rounded cards with soft tinted borders that highlight on hover.
- Alternating section background bands.
- Light and dark following the visitor's device. No manual switch.
- Motion stops for visitors who ask for reduced motion.
- Text stays readable (WCAG AA contrast) in both modes.

Fonts, Tailwind and the animation library are already in place. Colours move to variables so dark mode
works on every public page, including the chat window. `/admin` is left as it is.

The reference (github.com/santifer/cv-santiago) states MIT in its README. Credit it in this README and
keep the MIT notice with any code adapted from it.

## Left to the builder

Component structure, exact shades and spacing, animation timing.

## Done when

- A service published in `/admin` appears on the home page, `/services` and its own page.
- The request button fills in the contact subject.
- The home page box answers a question about a published service, and shows the contact link when the
  assistant is unavailable.
- All public pages are readable in light and dark, on phone and desktop widths.
- Build, lint and unit tests pass, or any earlier failures are reported.

## Before starting

1. The repository has many uncommitted changes. Commit them first, so this work can be reviewed and
   undone on its own.
2. Run `/admin` locally and publish a test entry, since it has not been confirmed to work. If it fails,
   check that Sanity allows the site's addresses (CORS, with credentials) and, on the deployed site,
   that the security headers in `vercel.json` are not blocking it. Remove the test entry afterwards.
