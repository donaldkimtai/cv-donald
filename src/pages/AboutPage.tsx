import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Award, Mail, MapPin, Quote } from 'lucide-react'
import SectionHeading from '../components/SectionHeading'
import {
  fallbackCertifications,
  fallbackProfile,
  fallbackSiteContent,
  fallbackSkills,
} from '../data/profile'
import { getCertifications, getProfile, getSiteContent, getSkills } from '../lib/queries'
import type { CertificationEntry, Profile, SiteContent, Skill } from '../lib/types'

export default function AboutPage() {
  const [profile, setProfile] = useState<Profile>(fallbackProfile)
  const [skills, setSkills] = useState<Skill[]>(fallbackSkills)
  const [certs, setCerts] = useState<CertificationEntry[]>(fallbackCertifications)
  const [content, setContent] = useState<SiteContent>(fallbackSiteContent)

  useEffect(() => {
    let cancelled = false
    Promise.all([getProfile(), getSkills(), getCertifications(), getSiteContent()]).then(
      ([p, s, c, sc]) => {
        if (cancelled) return
        setProfile(p)
        setSkills(s)
        setCerts(c)
        setContent(sc)
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="container-page py-10 sm:py-14">
      <header className="flex flex-col gap-3">
        <span className="text-sm font-medium uppercase tracking-[0.18em] text-accent">About me</span>
        <h1 className="font-display text-4xl font-bold tracking-tight text-fg sm:text-5xl">
          {profile.name}
        </h1>
        <p className="text-lg text-fg-muted sm:text-xl">{profile.role}</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-fg-muted">
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={14} className="text-accent" /> {profile.location}
          </span>
          <a
            href={`mailto:${profile.email}`}
            className="inline-flex items-center gap-1.5 hover:text-accent"
          >
            <Mail size={14} className="text-accent" /> {profile.email}
          </a>
        </div>
      </header>

      <section className="mt-8 max-w-3xl space-y-4 text-base leading-relaxed text-fg sm:text-lg">
        {profile.bio.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </section>

      {profile.philosophy && (
        <figure className="mt-6 max-w-3xl rounded-xl border-l-2 border-accent bg-bg-card p-5">
          <Quote size={18} className="text-accent" aria-hidden />
          <blockquote className="mt-2 font-display text-xl italic tracking-tight text-fg">
            {profile.philosophy}
          </blockquote>
        </figure>
      )}

      <section className="mt-12">
        <SectionHeading {...content.about.skillsHeading} />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {skills.map((skill) => (
            <article
              key={skill.category + (skill._id ?? '')}
              className="rounded-xl border border-border bg-bg-card p-5"
            >
              <h3 className="font-display text-base font-semibold tracking-tight text-fg">
                {skill.category}
              </h3>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {skill.items.map((item) => (
                  <li
                    key={item}
                    className="rounded-full border border-border-subtle bg-bg-elev px-2.5 py-1 text-xs font-medium text-fg-muted"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-12">
        <SectionHeading {...content.about.certsHeading} />
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {certs.map((cert) => {
            const inner = (
              <article className="flex items-start gap-3 rounded-xl border border-border bg-bg-card p-5 transition-colors hover:border-accent/40">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-accent/10 text-accent">
                  <Award size={16} aria-hidden />
                </span>
                <div>
                  <h3 className="font-display text-base font-semibold tracking-tight text-fg">
                    {cert.name}
                  </h3>
                  <p className="mt-0.5 text-sm text-fg-muted">
                    {cert.issuer}
                    {cert.issueDate ? ` · ${cert.issueDate}` : ''}
                  </p>
                </div>
              </article>
            )
            return (
              <li key={(cert._id ?? '') + cert.name}>
                {cert.url ? (
                  <a href={cert.url} target="_blank" rel="noopener noreferrer">
                    {inner}
                  </a>
                ) : (
                  inner
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <section className="mt-12 rounded-2xl border border-border bg-bg-card p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-fg">
              {content.about.ctaTitle}
            </h2>
            <p className="mt-2 text-fg-muted">{content.about.ctaDescription}</p>
          </div>
          <Link
            to="/contact"
            className="inline-flex w-fit items-center gap-2 rounded-md bg-accent px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            Contact me <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  )
}
