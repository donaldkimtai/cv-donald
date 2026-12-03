import { Link } from 'react-router-dom'
import { ArrowRight, Download, Mail, MapPin, Terminal } from 'lucide-react'
import RotatingPhrase from './RotatingPhrase'
import type { Profile } from '../lib/types'

export default function Hero({ profile }: { profile: Profile }) {
  return (
    <section className="relative overflow-hidden border-b border-border-subtle">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 -left-24 -z-10 h-96 w-96 animate-[glow-drift_9s_ease-in-out_infinite] rounded-full bg-accent/15 blur-3xl motion-reduce:animate-none"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-10 -right-24 -z-10 h-80 w-80 animate-[glow-drift_12s_ease-in-out_infinite_reverse] rounded-full bg-accent-2/15 blur-3xl motion-reduce:animate-none"
      />

      <div className="container-page py-14 sm:py-20 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-10">
        <div className="flex flex-col gap-5">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
            </span>
            Available for security &amp; engineering work
          </div>

          <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight text-fg sm:text-5xl lg:text-[3.25rem]">
            <span className="mb-2 block text-xl font-medium text-fg-muted sm:text-2xl">
              Hi, I&rsquo;m {profile.name.split(' ')[0]}
            </span>
            I help you
            <RotatingPhrase />
          </h1>

          <p className="max-w-2xl text-lg text-fg-muted sm:text-xl">{profile.tagline}</p>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-fg-muted">
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={14} className="text-accent" /> {profile.location}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Terminal size={14} className="text-accent" /> {profile.role}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap gap-3">
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-3 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover"
            >
              Request a service <ArrowRight size={16} />
            </Link>
            <Link
              to="/projects"
              className="inline-flex items-center gap-2 rounded-md border border-border bg-bg-elev px-5 py-3 text-sm font-semibold text-fg transition-colors hover:border-accent/40 hover:text-accent"
            >
              See my work
            </Link>
            {profile.resumeUrl ? (
              <a
                href={profile.resumeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-md border border-border bg-bg-elev px-5 py-3 text-sm font-semibold text-fg transition-colors hover:border-accent/40 hover:text-accent"
              >
                <Download size={16} /> Resume
              </a>
            ) : (
              <a
                href={`mailto:${profile.email}`}
                className="inline-flex items-center gap-2 rounded-md border border-border bg-bg-elev px-5 py-3 text-sm font-semibold text-fg transition-colors hover:border-accent/40 hover:text-accent"
              >
                <Mail size={16} /> Email me
              </a>
            )}
          </div>
        </div>

        <div className="relative mx-auto flex w-full max-w-sm items-center justify-center py-4 lg:mx-0 lg:justify-end">
          <div
            aria-hidden
            className="absolute h-56 w-56 animate-[pulse-soft_4s_ease-in-out_infinite] rounded-full bg-accent/20 blur-3xl motion-reduce:animate-none sm:h-72 sm:w-72"
          />
          <img
            src="/don.png"
            alt={profile.name}
            width={500}
            height={500}
            className="relative w-64 animate-[float-soft_6s_ease-in-out_infinite] drop-shadow-[0_20px_30px_rgba(4,120,87,0.28)] transition-transform duration-300 ease-out hover:-translate-y-1 motion-reduce:animate-none sm:w-80"
          />
        </div>
        </div>
      </div>
    </section>
  )
}
