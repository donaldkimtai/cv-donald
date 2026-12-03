import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import Hero from '../components/Hero'
import AskMeBox from '../components/AskMeBox'
import SectionHeading from '../components/SectionHeading'
import ServiceCard from '../components/ServiceCard'
import ProjectCard from '../components/ProjectCard'
import PostCard from '../components/PostCard'
import { fallbackProfile, fallbackServices, fallbackSiteContent } from '../data/profile'
import { getPosts, getProfile, getProjects, getServices, getSiteContent } from '../lib/queries'
import type { Post, Profile, Project, Service, SiteContent } from '../lib/types'

export default function HomePage() {
  const [profile, setProfile] = useState<Profile>(fallbackProfile)
  const [content, setContent] = useState<SiteContent>(fallbackSiteContent)
  const [projects, setProjects] = useState<Project[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [services, setServices] = useState<Service[]>(fallbackServices)

  useEffect(() => {
    let cancelled = false
    Promise.all([getProfile(), getProjects(), getPosts(), getSiteContent(), getServices()]).then(
      ([p, pr, po, c, s]) => {
        if (cancelled) return
        setProfile(p)
        setProjects(pr)
        setPosts(po)
        setContent(c)
        setServices(s)
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  const featuredProjects = projects.filter((p) => p.featured).slice(0, 3)
  const projectsToShow = featuredProjects.length > 0 ? featuredProjects : projects.slice(0, 3)
  const latestPosts = posts.slice(0, 3)

  return (
    <>
      <Hero profile={profile} />

      <AskMeBox />

      <section className="container-page py-12 sm:py-16">
        <SectionHeading {...content.home.servicesHeading} />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((s) => (
            <ServiceCard key={s.slug} service={s} />
          ))}
        </div>
      </section>

      <section className="section-band">
        <div className="container-page py-12 sm:py-16">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading {...content.home.projectsHeading} />
          <Link
            to="/projects"
            className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
          >
            All projects <ArrowRight size={14} />
          </Link>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {projectsToShow.map((p) => (
            <ProjectCard key={p.slug} project={p} />
          ))}
        </div>
        </div>
      </section>

      <section className="container-page py-12 sm:py-16">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading {...content.home.blogHeading} />
          <Link
            to="/blog"
            className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
          >
            All posts <ArrowRight size={14} />
          </Link>
        </div>
        {latestPosts.length > 0 ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {latestPosts.map((post) => (
              <PostCard key={post.slug} post={post} />
            ))}
          </div>
        ) : (
          <p className="mt-6 rounded-xl border border-dashed border-border bg-bg-card p-6 text-center text-fg-muted">
            New posts coming soon — wire up Sanity to publish them here.
          </p>
        )}
      </section>

      <section className="container-page pb-16 pt-4">
        <div className="relative overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-accent-soft via-bg-card to-bg-card p-7 sm:p-10">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
                {content.home.ctaTitle}
              </h2>
              <p className="mt-2 text-fg-muted">{content.home.ctaDescription}</p>
            </div>
            <Link
              to="/contact"
              className="inline-flex w-fit items-center gap-2 rounded-md bg-accent px-5 py-3 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover"
            >
              Get in touch <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
