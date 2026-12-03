import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Bug,
  Cloud,
  Code2,
  Lock,
  Search,
  Shield,
  Smartphone,
  Terminal,
  type LucideIcon,
} from 'lucide-react'
import type { Service } from '../lib/types'

const ICONS: Record<string, LucideIcon> = {
  Bug,
  Lock,
  Code2,
  Smartphone,
  Cloud,
  Search,
  Terminal,
  Shield,
}

export default function ServiceCard({ service }: { service: Service }) {
  const Icon = ICONS[service.icon ?? ''] ?? Shield
  return (
    <Link
      to={`/services/${service.slug}`}
      className="group flex flex-col rounded-xl border border-border bg-bg-card p-5 transition-colors hover:border-accent/40"
    >
      <div className="grid h-10 w-10 place-items-center rounded-lg bg-accent/10 text-accent transition-colors group-hover:bg-accent/20">
        <Icon size={18} aria-hidden />
      </div>
      <h3 className="mt-3 font-display text-base font-semibold tracking-tight text-fg">
        {service.title}
      </h3>
      <p className="mt-1.5 text-sm text-fg-muted">{service.summary}</p>
      <span className="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-semibold text-accent">
        Details <ArrowRight size={14} aria-hidden />
      </span>
    </Link>
  )
}
