'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'

export interface HeroSlide { image: string; source: string; alt: string; title: string }
export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (paused || slides.length < 2) return
    const id = window.setInterval(() => setIndex((i) => (i + 1) % slides.length), 6500)
    return () => window.clearInterval(id)
  }, [paused, slides.length])
  const slide = slides[index]
  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/20 bg-brand-900 shadow-2xl" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} aria-roledescription="carousel" aria-label="People using Globetunity">
      <div className="relative aspect-[4/3] sm:aspect-[16/10]">
        <Image src={slide.image} alt={slide.alt} fill sizes="(max-width: 768px) 100vw, 560px" className="object-cover" priority={index === 0} />
        <div className="absolute inset-0 bg-brand-950/45" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white"><p className="text-sm font-semibold">{slide.title}</p><a href={slide.source} target="_blank" rel="noopener noreferrer" className="mt-1 text-xs text-white/70 underline">Photo on Pexels</a></div>
      </div>
      <div className="absolute left-3 right-3 top-1/2 flex -translate-y-1/2 justify-between"><button type="button" aria-label="Previous image" onClick={() => setIndex((i) => (i - 1 + slides.length) % slides.length)} className="rounded-full bg-black/35 p-2 text-white hover:bg-black/60"><ChevronLeft size={18} /></button><button type="button" aria-label="Next image" onClick={() => setIndex((i) => (i + 1) % slides.length)} className="rounded-full bg-black/35 p-2 text-white hover:bg-black/60"><ChevronRight size={18} /></button></div>
      <div className="absolute right-4 top-4 flex items-center gap-2"><button type="button" aria-label={paused ? 'Play carousel' : 'Pause carousel'} onClick={() => setPaused((v) => !v)} className="rounded-full bg-black/35 p-2 text-white">{paused ? <Play size={14} /> : <Pause size={14} />}</button><div className="flex gap-1" aria-label="Slide selection">{slides.map((s, i) => <button key={s.image} type="button" aria-label={`Show image ${i + 1}`} aria-current={i === index} onClick={() => setIndex(i)} className={`h-2 w-2 rounded-full ${i === index ? 'bg-white' : 'bg-white/45'}`} />)}</div></div>
    </div>
  )
}
