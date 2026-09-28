import {
  fallbackProfile,
  fallbackSkills,
  fallbackExperience,
  fallbackProjects,
  fallbackEducation,
  fallbackCertifications,
} from '../../src/data/profile'

export type ChunkSection = 'about' | 'skill' | 'experience' | 'project' | 'education' | 'certification'

export interface ProfileChunk {
  /** Stable, hand-readable id — used for idempotent upsert and for deleting stale rows. */
  id: string
  section: ChunkSection
  title: string
  /** Plain prose only — embedding quality degrades on structured/key-value text. */
  content: string
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Turns src/data/profile.ts into discrete, embeddable chunks — one chunk per
 * thing a visitor might ask about in isolation. Pure and side-effect-free on
 * purpose: no network calls, so it's trivially unit-testable and its output
 * is diffable (`git diff` after a profile.ts change shows exactly what would
 * re-ingest).
 */
export function buildChunks(): ProfileChunk[] {
  const chunks: ProfileChunk[] = []

  chunks.push({
    id: 'about:profile',
    section: 'about',
    title: fallbackProfile.name,
    content: [
      `${fallbackProfile.name} — ${fallbackProfile.role}`,
      fallbackProfile.bio.join(' '),
      fallbackProfile.philosophy ? `Philosophy: ${fallbackProfile.philosophy}` : '',
      `Based in ${fallbackProfile.location}.`,
    ]
      .filter(Boolean)
      .join(' '),
  })

  chunks.push({
    id: 'about:contact',
    section: 'about',
    title: 'Contact',
    content: [
      `You can reach ${fallbackProfile.name} by email at ${fallbackProfile.email}.`,
      fallbackProfile.socials.length > 0
        ? `Find him online: ${fallbackProfile.socials.map((s) => `${s.label} (${s.url})`).join(', ')}.`
        : '',
    ]
      .filter(Boolean)
      .join(' '),
  })

  for (const skill of fallbackSkills) {
    chunks.push({
      id: `skill:${slugify(skill.category)}`,
      section: 'skill',
      title: skill.category,
      content: `${skill.category} skills: ${skill.items.join(', ')}.`,
    })
  }

  for (const exp of fallbackExperience) {
    chunks.push({
      id: `experience:${slugify(exp.company)}`,
      section: 'experience',
      title: `${exp.role} at ${exp.company}`,
      content: [
        `${exp.role} at ${exp.company} (${exp.startDate} to ${exp.current ? 'present' : exp.endDate ?? 'unknown'}).`,
        exp.bullets.join(' '),
      ].join(' '),
    })
  }

  for (const project of fallbackProjects) {
    chunks.push({
      id: `project:${project.slug}`,
      section: 'project',
      title: project.title,
      content: [
        `${project.title}: ${project.excerpt}`,
        project.description ?? '',
        project.technologies?.length ? `Built with: ${project.technologies.join(', ')}.` : '',
      ]
        .filter(Boolean)
        .join(' '),
    })
  }

  for (const edu of fallbackEducation) {
    chunks.push({
      id: `education:${slugify(edu.institution)}`,
      section: 'education',
      title: edu.degree,
      content: [
        `${edu.degree}, ${edu.institution} (${edu.startDate} to ${edu.endDate ?? 'present'}).`,
        edu.description ?? '',
      ]
        .filter(Boolean)
        .join(' '),
    })
  }

  for (const cert of fallbackCertifications) {
    chunks.push({
      id: `certification:${slugify(cert.name)}`,
      section: 'certification',
      title: cert.name,
      content: `${cert.name}, issued by ${cert.issuer}${cert.issueDate ? ` (${cert.issueDate})` : ''}.`,
    })
  }

  return chunks
}
