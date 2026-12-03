import { useEffect, useState } from 'react'
import { useReducedMotion } from 'motion/react'

const PHRASES = ['secure your web app', 'secure your API', 'build your product']

export default function RotatingPhrase() {
  const reduceMotion = useReducedMotion()
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (reduceMotion) return
    const id = setInterval(() => setIndex((i) => (i + 1) % PHRASES.length), 2800)
    return () => clearInterval(id)
  }, [reduceMotion])

  const shown = reduceMotion ? 0 : index

  return (
    <>
      {/* Screen readers get one stable sentence instead of text that keeps changing. */}
      <span className="sr-only">secure your web app, secure your API and build your product</span>
      {/* All phrases share one grid cell, so the widest reserves the space and nothing jumps. */}
      <span aria-hidden className="grid">
        {PHRASES.map((phrase, i) => (
          <span
            key={phrase}
            className={`col-start-1 row-start-1 bg-gradient-to-r from-accent to-accent-2 bg-clip-text pb-1 text-transparent transition-opacity duration-500 motion-reduce:transition-none ${
              i === shown ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {phrase}
          </span>
        ))}
      </span>
    </>
  )
}
