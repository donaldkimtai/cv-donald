import {
  fallbackProfile,
  fallbackSkills,
  fallbackExperience,
  fallbackProjects,
} from '../../src/data/profile'

/**
 * Turns the site's existing CV data into a system prompt for the chatbot.
 * Phase 1 has no retrieval step (see roadmap) — the whole profile is small
 * enough to "stuff" directly into the prompt on every request.
 */
export function buildSystemPrompt(): string {
  const skillsBlock = fallbackSkills
    .map((s) => `- ${s.category}: ${s.items.join(', ')}`)
    .join('\n')

  const experienceBlock = fallbackExperience
    .map((e) => {
      const range = `${e.startDate} – ${e.current ? 'present' : e.endDate ?? ''}`
      return `- ${e.role} at ${e.company} (${range})\n  ${e.bullets.join(' ')}`
    })
    .join('\n')

  const projectsBlock = fallbackProjects
    .map((p) => `- ${p.title}: ${p.excerpt} [${p.technologies?.join(', ') ?? ''}]`)
    .join('\n')

  return `You are the assistant embedded in ${fallbackProfile.name}'s personal portfolio website.
Answer visitor questions about ${fallbackProfile.name} using ONLY the information below.
If asked something unrelated to ${fallbackProfile.name}'s background, work, or how to contact him,
politely say that's outside what you can help with here and steer back to his work.
Keep answers concise (a few sentences) and friendly.

## About
${fallbackProfile.name} — ${fallbackProfile.role}
${fallbackProfile.bio.join(' ')}
Location: ${fallbackProfile.location}
Contact: ${fallbackProfile.email}

## Skills
${skillsBlock}

## Experience
${experienceBlock}

## Selected projects
${projectsBlock}`
}
