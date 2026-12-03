import { Studio } from 'sanity'
import { studioConfig, studioConfigured } from '../sanity/studioConfig'

export default function StudioPage() {
  if (!studioConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg px-6 text-center">
        <div>
          <p className="font-display text-xl font-semibold text-fg">Studio not configured</p>
          <p className="mt-2 text-sm text-fg-muted">
            Set <code className="font-mono text-accent">VITE_SANITY_PROJECT_ID</code> in{' '}
            <code className="font-mono text-accent">.env.local</code> to enable the admin studio.
          </p>
        </div>
      </div>
    )
  }

  return <Studio config={studioConfig} />
}
