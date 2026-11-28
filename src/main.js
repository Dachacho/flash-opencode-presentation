/* ═══════════════════════════════════════════════════════════════════════
   FLASH — deck orchestration
   ═══════════════════════════════════════════════════════════════════════ */

import '@fontsource-variable/instrument-sans'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import '@fontsource-variable/jetbrains-mono'

import 'reveal.js/reveal.css'
import './styles/base.css'
import './styles/slides.css'
import './styles/chrome.css'

import Reveal from 'reveal.js'
import { gsap } from 'gsap'
import { Backdrop } from './three/Backdrop.js'

gsap.ticker.lagSmoothing(0)

const $ = (sel, root = document) => root.querySelector(sel)
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* ─────────────────────────── boot ───────────────────────────────────── */

const canvas = $('#webgl')
const backdrop = new Backdrop(canvas)
window.__backdrop = backdrop
window.__gsap = gsap

/* Build the 3D world just after the curtain lifts so the deck is never
   blocked by shader compilation on slower machines. */
setTimeout(() => {
  backdrop.init()
  const section = slides[Math.max(0, current)]
  if (section) backdrop.activate(section.dataset.scene, { immediate: true })
  if (introDone) backdrop.intro()
}, 1700)

const deck = new Reveal($('.reveal'), {
  hash: true,
  history: true,
  controls: false,
  progress: false,
  center: false,
  width: '100%',
  height: '100%',
  margin: 0,
  minScale: 1,
  maxScale: 1,
  scrollActivationWidth: 0,
  transition: 'none',
  transitionSpeed: 'slow',
  backgroundTransition: 'none',
  viewDistance: 3,
  keyboard: true,
  overview: true,
  help: false,
  touch: true,
  shuffle: false,
})

const slides = $$('.reveal .slides > section')
const total = slides.length
let introDone = false
let current = -1
window.__deck = null

/* split the hero word into animatable characters */
$$('[data-split]').forEach((el) => {
  const text = el.textContent.trim()
  el.textContent = ''
  ;[...text].forEach((ch) => {
    const span = document.createElement('span')
    span.className = 'ch'
    span.textContent = ch === ' ' ? '\u00a0' : ch
    el.appendChild(span)
  })
})

$$('[data-reveal]').forEach((el) => {
  gsap.set(el, { opacity: 0, y: 22 })
  if (el.tagName === 'H2') gsap.set(el, { clipPath: 'inset(-8% 0 102% 0)' })
})

gsap.set('.hero__title .ch', { opacity: 0, yPercent: 112 })

/* ─────────────────────────── deck chrome ────────────────────────────── */

const rail = $('#rail')
slides.forEach((section, i) => {
  const btn = document.createElement('button')
  btn.className = 'rail__btn'
  btn.dataset.goto = String(i)
  btn.setAttribute('aria-label', `Go to slide ${i + 1}: ${section.dataset.label || ''}`)
  btn.innerHTML = `<span class="rail__label">${String(i + 1).padStart(2, '0')} — ${
    section.dataset.label || ''
  }</span><i></i>`
  rail.appendChild(btn)
})

const slideNo = $('#slideNo')
const progressFill = $('#progressFill')
const railBtns = $$('.rail__btn')

function pad(n) {
  return String(n).padStart(2, '0')
}

function updateChrome(index) {
  slideNo.textContent = pad(index + 1)
  progressFill.style.width = `${((index + 1) / total) * 100}%`
  railBtns.forEach((b, i) => b.classList.toggle('is-active', i === index))
}

/* ─────────────────────────── motion helpers ─────────────────────────── */

function splitHero(section) {
  const chars = $$('.hero__title .ch', section)
  if (!chars.length) return
  gsap.fromTo(
    chars,
    { yPercent: 112, opacity: 0, rotate: 2.5 },
    {
      yPercent: 0,
      opacity: 1,
      rotate: 0,
      duration: reduceMotion ? 0.01 : 1.4,
      stagger: reduceMotion ? 0 : 0.065,
      ease: 'expo.out',
    }
  )
}

function animateCounters(section) {
  $$('[data-count]', section).forEach((el) => {
    const target = parseFloat(el.dataset.count)
    const decimals = parseInt(el.dataset.decimals || '0', 10)
    if (reduceMotion) {
      el.textContent = target.toFixed(decimals)
      return
    }
    const proxy = { v: 0 }
    gsap.to(proxy, {
      v: target,
      duration: 1.7,
      ease: 'power2.out',
      delay: 0.35,
      onUpdate: () => {
        el.textContent = proxy.v.toFixed(decimals)
      },
      onComplete: () => {
        el.textContent = target.toFixed(decimals)
      },
    })
  })
}

function animateTerminal(section) {
  const root = $('[data-terminal]', section)
  if (!root || !root.offsetParent) return
  const cmd = $('[data-type]', root)
  const lines = $$('[data-line]', root)
  if (!cmd || !lines.length) return

  gsap.killTweensOf([cmd, ...lines])
  gsap.set(cmd, { textContent: '' })
  gsap.set(lines, { opacity: 0, y: 5 })
  gsap.set(lines[0], { opacity: 1, y: 0 })

  const tl = gsap.timeline({ delay: 0.45 })
  const proxy = { n: 0 }
  const word = 'opencode'
  tl.to(proxy, {
    n: word.length,
    duration: reduceMotion ? 0.01 : 0.5,
    ease: 'none',
    onUpdate: () => {
      cmd.textContent = word.slice(0, Math.round(proxy.n))
    },
    onComplete: () => {
      cmd.textContent = word
    },
  })
  tl.to({}, { duration: 0.22 })
  lines.slice(1).forEach((line, i) => {
    tl.to(line, {
      opacity: 1,
      y: 0,
      duration: reduceMotion ? 0.01 : 0.14,
      ease: 'power2.out',
    })
    tl.to({}, { duration: reduceMotion ? 0 : i < 4 ? 0.04 : 0.07 })
  })
}

function resetSlide(section) {
  if (!section) return
  $$('[data-count]', section).forEach((el) => {
    el.textContent = '0'
  })
}

function enterSlide(index) {
  const section = slides[index]
  if (!section) return

  const scene = section.dataset.scene
  backdrop.activate(scene)

  if (!introDone) {
    updateChrome(index)
    return
  }

  const all = $$('[data-reveal]', section)
  const heads = all.filter((el) => el.tagName === 'H2')
  const reveals = all.filter((el) => el.tagName !== 'H2')
  gsap.killTweensOf(all)
  const tl = gsap.timeline()

  if (reveals.length) {
    tl.fromTo(
      reveals,
      { opacity: 0, y: 20 },
      {
        opacity: 1,
        y: 0,
        duration: reduceMotion ? 0.01 : 0.85,
        stagger: reduceMotion ? 0 : 0.055,
        ease: 'power3.out',
      },
      0
    )
  }

  if (heads.length) {
    tl.fromTo(
      heads,
      { opacity: 0, y: 18, clipPath: 'inset(-8% 0 102% 0)' },
      {
        opacity: 1,
        y: 0,
        clipPath: 'inset(-8% 0 -12% 0)',
        duration: reduceMotion ? 0.01 : 1.05,
        stagger: reduceMotion ? 0 : 0.08,
        ease: 'power4.out',
      },
      0.02
    )
  }

  if (section.classList.contains('slide--hero')) {
    splitHero(section)
  }

  animateCounters(section)
  if (section.dataset.scene === 'terminal') animateTerminal(section)
  sweep()
}

function leaveSlide(index) {
  const section = slides[index]
  if (!section) return
  const reveals = $$('[data-reveal]', section)
  gsap.killTweensOf(reveals)
  reveals.forEach((el) => {
    gsap.set(el, { opacity: 0, y: 22 })
    if (el.tagName === 'H2') gsap.set(el, { clipPath: 'inset(-8% 0 102% 0)' })
  })
  if (section.classList.contains('slide--hero')) {
    gsap.set($$('.hero__title .ch', section), { opacity: 0, yPercent: 112, rotate: 2.5 })
  }
  resetSlide(section)
}

/* ─────────────────────────── hairline sweep ─────────────────────────── */

const sweepEl = $('#sweep')
function sweep() {
  if (!sweepEl || reduceMotion) return
  gsap.killTweensOf(sweepEl)
  gsap.fromTo(
    sweepEl,
    { scaleX: 0, opacity: 0.7 },
    { scaleX: 1, opacity: 0, duration: 1.15, ease: 'power3.inOut', transformOrigin: 'left center' }
  )
}

/* ─────────────────────────── reveal wiring ──────────────────────────── */

deck.on('ready', () => {
  updateChrome(0)
  current = 0
  window.__deck = deck
})

deck.on('slidechanged', (event) => {
  const index = event.indexh
  if (index === current) return
  leaveSlide(current)
  current = index
  updateChrome(index)
  enterSlide(index)
})

deck.on('overviewshown', () => document.body.classList.add('is-overview'))
deck.on('overviewhidden', () => document.body.classList.remove('is-overview'))

/* ─────────────────────────── loader + intro ─────────────────────────── */

function finishIntro() {
  if (introDone) return
  introDone = true
  const loader = $('#loader')
  loader.classList.add('is-done')
  document.body.classList.add('is-live')
  setTimeout(() => {
    loader.style.display = 'none'
  }, 1200)

  backdrop.intro()
  enterSlide(current >= 0 ? current : 0)
}

Promise.all([deck.initialize()])
  .then(() => {
    setTimeout(finishIntro, 1200)
  })
  .catch((err) => {
    console.error(err)
    finishIntro()
  })

/* ─────────────────────────── navigation ─────────────────────────────── */

$('#nextBtn').addEventListener('click', () => deck.next())
$('#prevBtn').addEventListener('click', () => deck.prev())

document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-goto]')
  if (!target) return
  const index = parseInt(target.dataset.goto, 10)
  if (!Number.isNaN(index)) deck.slide(index)
})

/* ─────────────────────────── copy command ───────────────────────────── */

const copyBtn = $('[data-copy]')
if (copyBtn) {
  copyBtn.addEventListener('click', async () => {
    const text = copyBtn.dataset.copy
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    copyBtn.classList.add('is-copied')
    const hint = $('[data-copy-hint]', copyBtn)
    const prev = hint.textContent
    hint.textContent = 'COPIED ✓'
    toast(`“${text}” copied to clipboard`)
    setTimeout(() => {
      copyBtn.classList.remove('is-copied')
      hint.textContent = prev
    }, 2200)
  })
}

/* ─────────────────────────── help + shortcuts ───────────────────────── */

const help = $('#help')
function toggleHelp(force) {
  const open = force ?? !help.classList.contains('is-open')
  help.classList.toggle('is-open', open)
  help.setAttribute('aria-hidden', String(!open))
}
$('#helpClose').addEventListener('click', () => toggleHelp(false))
help.addEventListener('click', (e) => {
  if (e.target === help) toggleHelp(false)
})

function toast(message) {
  let el = $('#toast')
  if (!el) {
    el = document.createElement('div')
    el.id = 'toast'
    el.className = 'toast'
    document.body.appendChild(el)
  }
  el.textContent = message
  el.classList.add('is-on')
  clearTimeout(el._timer)
  el._timer = setTimeout(() => el.classList.remove('is-on'), 2000)
}

document.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') return

  switch (e.key) {
    case '?':
      e.preventDefault()
      e.stopImmediatePropagation()
      toggleHelp()
      break
    case 'Escape':
      toggleHelp(false)
      break
    case 'f':
    case 'F':
      if (document.fullscreenElement) document.exitFullscreen()
      else document.documentElement.requestFullscreen?.()
      break
    case '3': {
      e.stopImmediatePropagation()
      const on = backdrop.toggle()
      toast(on ? '3D motion resumed' : '3D motion paused')
      break
    }
    case 'r':
    case 'R':
      deck.slide(0)
      break
    default:
      break
  }
}, true)

/* ─────────────────────────── pointer atmosphere ─────────────────────── */

const cursor = $('#cursor')
const spotlight = $('#spotlight')
let pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
let cursorPos = { ...pointer }
let pointerRaf = 0

function movePointer(e) {
  pointer.x = e.clientX
  pointer.y = e.clientY
  if (!document.body.classList.contains('has-cursor') && e.pointerType !== 'touch') {
    document.body.classList.add('has-cursor')
  }
  spotlight.style.setProperty('--mx', `${e.clientX}px`)
  spotlight.style.setProperty('--my', `${e.clientY}px`)
  if (!pointerRaf) pointerRaf = requestAnimationFrame(tickCursor)
}

function tickCursor() {
  cursorPos.x += (pointer.x - cursorPos.x) * 0.22
  cursorPos.y += (pointer.y - cursorPos.y) * 0.22
  cursor.style.transform = `translate3d(${cursorPos.x}px, ${cursorPos.y}px, 0)`
  if (Math.abs(pointer.x - cursorPos.x) > 0.2 || Math.abs(pointer.y - cursorPos.y) > 0.2) {
    pointerRaf = requestAnimationFrame(tickCursor)
  } else {
    pointerRaf = 0
  }
}

window.addEventListener('pointermove', movePointer, { passive: true })
window.addEventListener('pointerdown', () => cursor.classList.add('is-down'))
window.addEventListener('pointerup', () => cursor.classList.remove('is-down'))

document.addEventListener('pointerover', (e) => {
  if (e.target.closest('a, button, .copycmd, .rail__btn')) {
    cursor.classList.add('is-hover')
  }
})
document.addEventListener('pointerout', (e) => {
  if (e.target.closest('a, button, .copycmd, .rail__btn')) {
    cursor.classList.remove('is-hover')
  }
})
