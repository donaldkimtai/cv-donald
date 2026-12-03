import { defineField, defineType } from 'sanity'

export default defineType({
  name: 'siteContent',
  title: 'Site content',
  type: 'document',
  fields: [
    defineField({
      name: 'services',
      title: 'Services (homepage grid)',
      type: 'array',
      of: [
        {
          type: 'object',
          fields: [
            defineField({
              name: 'icon',
              title: 'Icon (lucide-react name)',
              type: 'string',
              description: 'e.g. Bug, Lock, Code2, Smartphone, Cloud, Search, Terminal, Shield',
            }),
            defineField({ name: 'title', title: 'Title', type: 'string' }),
            defineField({ name: 'body', title: 'Body', type: 'text', rows: 3 }),
          ],
          preview: { select: { title: 'title', subtitle: 'icon' } },
        },
      ],
    }),
    defineField({
      name: 'home',
      title: 'Home page',
      type: 'object',
      fields: [
        defineField({ name: 'servicesHeading', title: 'Services heading', type: 'sectionHeading' }),
        defineField({ name: 'projectsHeading', title: 'Projects heading', type: 'sectionHeading' }),
        defineField({ name: 'blogHeading', title: 'Blog heading', type: 'sectionHeading' }),
        defineField({ name: 'ctaTitle', title: 'Bottom CTA title', type: 'string' }),
        defineField({ name: 'ctaDescription', title: 'Bottom CTA description', type: 'text', rows: 3 }),
      ],
    }),
    defineField({
      name: 'about',
      title: 'About page',
      type: 'object',
      fields: [
        defineField({ name: 'skillsHeading', title: 'Skills heading', type: 'sectionHeading' }),
        defineField({ name: 'certsHeading', title: 'Certifications heading', type: 'sectionHeading' }),
        defineField({ name: 'ctaTitle', title: 'Bottom CTA title', type: 'string' }),
        defineField({ name: 'ctaDescription', title: 'Bottom CTA description', type: 'text', rows: 3 }),
      ],
    }),
    defineField({
      name: 'projectsPage',
      title: 'Projects page',
      type: 'object',
      fields: [defineField({ name: 'heading', title: 'Heading', type: 'sectionHeading' })],
    }),
    defineField({
      name: 'blogPage',
      title: 'Blog page',
      type: 'object',
      fields: [defineField({ name: 'heading', title: 'Heading', type: 'sectionHeading' })],
    }),
    defineField({
      name: 'contact',
      title: 'Contact page',
      type: 'object',
      fields: [
        defineField({ name: 'heading', title: 'Heading', type: 'sectionHeading' }),
        defineField({
          name: 'openTo',
          title: 'Currently open to',
          type: 'array',
          of: [{ type: 'string' }],
          options: { layout: 'tags' },
        }),
      ],
    }),
    defineField({ name: 'footerTagline', title: 'Footer tagline', type: 'string' }),
  ],
  preview: {
    prepare() {
      return { title: 'Site content' }
    },
  },
})
