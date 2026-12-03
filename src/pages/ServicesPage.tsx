import { useEffect, useState } from 'react'
import SectionHeading from '../components/SectionHeading'
import ServiceCard from '../components/ServiceCard'
import { fallbackSiteContent } from '../data/profile'
import { getServices, getSiteContent } from '../lib/queries'
import type { Service, SiteContent } from '../lib/types'

export default function ServicesPage() {
  const [services, setServices] = useState<Service[] | null>(null)
  const [content, setContent] = useState<SiteContent>(fallbackSiteContent)

  useEffect(() => {
    let cancelled = false
    Promise.all([getServices(), getSiteContent()]).then(([s, c]) => {
      if (cancelled) return
      setServices(s)
      setContent(c)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="container-page py-10 sm:py-14">
      <SectionHeading {...content.home.servicesHeading} />
      {services ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <ServiceCard key={s.slug} service={s} />
          ))}
        </div>
      ) : (
        <p className="mt-8 text-fg-muted">Loading…</p>
      )}
    </div>
  )
}
