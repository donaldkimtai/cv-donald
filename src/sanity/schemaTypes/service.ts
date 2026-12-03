import { defineField, defineType } from 'sanity'

export default defineType({
  name: 'service',
  title: 'Service',
  type: 'document',
  fields: [
    defineField({ name: 'title', title: 'Title', type: 'string', validation: (R) => R.required() }),
    defineField({
      name: 'slug',
      title: 'Slug (page address)',
      type: 'slug',
      options: { source: 'title', maxLength: 96 },
      validation: (R) => R.required(),
    }),
    defineField({
      name: 'summary',
      title: 'Summary (shown on the card)',
      type: 'text',
      rows: 3,
      validation: (R) => R.required(),
    }),
    defineField({
      name: 'icon',
      title: 'Icon',
      type: 'string',
      options: { list: ['Bug', 'Lock', 'Code2', 'Smartphone', 'Cloud', 'Search', 'Terminal', 'Shield'] },
    }),
    defineField({ name: 'description', title: 'Description', type: 'text', rows: 6 }),
    defineField({
      name: 'included',
      title: "What's included",
      type: 'array',
      of: [{ type: 'string' }],
    }),
    defineField({
      name: 'excluded',
      title: "Not included",
      type: 'array',
      of: [{ type: 'string' }],
    }),
    defineField({
      name: 'deliverables',
      title: "Deliverables",
      type: 'array',
      of: [{ type: 'string' }],
    }),
    defineField({ name: 'turnaround', title: 'Turnaround', type: 'string' }),
    defineField({ name: 'price', title: 'Price (leave empty to hide)', type: 'string' }),
    defineField({ name: 'order', title: 'Order (lower shows first)', type: 'number' }),
  ],
  preview: { select: { title: 'title', subtitle: 'summary' } },
})
