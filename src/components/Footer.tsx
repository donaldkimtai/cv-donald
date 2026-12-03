import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Github, Linkedin, Twitter, Mail, BookOpen, Shield } from 'lucide-react'
import { fallbackProfile, fallbackSiteContent } from '../data/profile'
import { getProfile, getSiteContent } from '../lib/queries'
import type { Profile, SiteContent } from '../lib/types'

const ICONS: Record<string, typeof Github> = {
  Github,
  Linkedin,
  Twitter,
  Mail,
  BookOpen,
  Shield,
}

export default function Footer() {
  const year = new Date().getFullYear()
  const [profile, setProfile] = useState<Profile>(fallbackProfile)
  const [content, setContent] = useState<SiteContent>(fallbackSiteContent)

  useEffect(() => {
    let cancelled = false
    Promise.all([getProfile(), getSiteContent()]).then(([p, c]) => {
      if (cancelled) return
      setProfile(p)
      setContent(c)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const socials = profile.socials

  return (
    <footer className="mt-16 border-t border-border bg-bg-elev/40">
      <div className="container-page flex flex-col gap-6 py-8 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-1">
          <p className="font-display text-base font-semibold text-fg">
            donald<span className="text-accent">.</span>kimtai
          </p>
          <p className="text-sm text-fg-muted">{content.footerTagline}</p>
        </div>

        <div className="flex items-center gap-1">
          {socials.map((s) => {
            const Icon = ICONS[s.icon] ?? Mail
            return (
              <a
                key={s.url}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={s.label}
                className="grid h-9 w-9 place-items-center rounded-md border border-border text-fg-muted transition-colors hover:border-accent hover:text-accent"
              >
                <Icon size={16} />
              </a>
            )
          })}
        </div>
      </div>
      <div className="border-t border-border-subtle">
        <div className="container-page flex flex-col items-start gap-2 py-4 text-xs text-fg-dim md:flex-row md:items-center md:justify-between">
          <p>© {year} Donald Kimtai. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link to="/about" className="hover:text-fg">
              About
            </Link>
            <Link to="/blog" className="hover:text-fg">
              Blog
            </Link>
            <Link to="/contact" className="hover:text-fg">
              Contact
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
