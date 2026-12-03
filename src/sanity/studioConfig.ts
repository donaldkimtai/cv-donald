import { defineConfig } from 'sanity'
import { structureTool } from 'sanity/structure'
import { visionTool } from '@sanity/vision'
import { schemaTypes } from './schemaTypes'

const projectId = import.meta.env.VITE_SANITY_PROJECT_ID as string | undefined
const dataset = (import.meta.env.VITE_SANITY_DATASET as string | undefined) ?? 'production'

export const studioConfigured = Boolean(projectId)

export const studioConfig = defineConfig({
  name: 'cv-donald-studio',
  title: 'Donald Kimtai · Studio',
  basePath: '/admin',
  projectId: projectId ?? '',
  dataset,
  plugins: [structureTool(), visionTool()],
  schema: {
    types: schemaTypes,
  },
})
