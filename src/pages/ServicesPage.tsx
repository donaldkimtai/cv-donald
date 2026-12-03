import { useEffect, useState } from 'react'
import SectionHeading from '../components/SectionHeading'
import ServiceGrid from '../components/ServiceGrid'
import { fallbackSiteContent } from '../data/profile'
import { getServices, getSiteContent } from '../lib/queries'
import type { Service, SiteContent } from '../lib/types'

export default function ServicesPage() {
  const [services, setServices] = useState<Service[] | null>()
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
      <ServiceGrid services={services} className="lg:grid-cols-3" />
    </div>
  )
}
