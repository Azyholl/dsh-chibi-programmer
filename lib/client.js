/**
 * dsh-chibi-programmer — browser client
 * Плавающий chibi-программист с ноутбуком.
 *
 * Фичи:
 *  - SVG chibi + CSS-анимации (idle / think / code / done / error)
 *  - Drag & drop
 *  - Hover → появляется строка ввода → новый чат или продолжение активного
 *  - Статус текущей генерации (thinking / tools / streaming / done)
 *  - Toast-уведомление + звук при окончании ответа
 *  - Простая озвучка (Web Speech API) коротких статусов
 *  - Сворачивание, настройки в localStorage
 */

(function () {
  'use strict'

  const STORAGE_KEY = 'dsh-chibi-programmer:v1'
  const defaults = {
    visible: true,
    x: null,          // null = правый нижний угол
    y: null,
    collapsed: false,
    voice: true,
    notify: true,
    idleChatty: true,
    size: 120,
  }

  function loadConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return { ...defaults }
      return { ...defaults, ...JSON.parse(raw) }
    } catch {
      return { ...defaults }
    }
  }

  function saveConfig(cfg) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg))
    } catch {}
  }

  // ---------- SVG chibi ----------
  function makeSvg(state) {
    // state: idle | think | code | stream | done | error | sleep
    const face =
      state === 'think' ? '🤔' :
      state === 'code'  ? '💻' :
      state === 'stream'? '✍️' :
      state === 'done'  ? '🎉' :
      state === 'error' ? '😵' :
      state === 'sleep' ? '😴' : '😊'

    const laptopGlow = (state === 'code' || state === 'stream') ? '#4ade80' : '#94a3b8'
    const bodyColor = '#60a5fa'
    const hair = '#1e293b'

    return `
<svg viewBox="0 0 120 140" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
  <!-- тень -->
  <ellipse cx="60" cy="132" rx="28" ry="6" fill="rgba(0,0,0,0.18)"/>

  <!-- тело -->
  <rect x="38" y="78" width="44" height="42" rx="12" fill="${bodyColor}"/>
  <!-- рука левая -->
  <path d="M38 90 Q22 95 28 110" stroke="${bodyColor}" stroke-width="10" fill="none" stroke-linecap="round"/>
  <!-- рука правая (на ноутбуке) -->
  <path d="M82 90 Q98 92 94 108" stroke="${bodyColor}" stroke-width="10" fill="none" stroke-linecap="round"/>

  <!-- ноутбук -->
  <g transform="translate(28, 98)">
    <rect x="0" y="8" width="64" height="6" rx="2" fill="#334155"/>
    <rect x="4" y="0" width="56" height="10" rx="2" fill="#1e293b"/>
    <rect x="8" y="2" width="48" height="6" rx="1" fill="${laptopGlow}" opacity="0.85">
      ${state === 'code' || state === 'stream' ? `
        <animate attributeName="opacity" values="0.5;1;0.5" dur="1.2s" repeatCount="indefinite"/>
      ` : ''}
    </rect>
  </g>

  <!-- голова -->
  <circle cx="60" cy="48" r="32" fill="#fde68a"/>
  <!-- волосы -->
  <path d="M30 42 Q30 18 60 16 Q90 18 90 42 Q80 28 60 26 Q40 28 30 42" fill="${hair}"/>
  <!-- очки -->
  <circle cx="48" cy="50" r="9" fill="none" stroke="#1e293b" stroke-width="2.5"/>
  <circle cx="72" cy="50" r="9" fill="none" stroke="#1e293b" stroke-width="2.5"/>
  <line x1="57" y1="50" x2="63" y2="50" stroke="#1e293b" stroke-width="2"/>
  <!-- глаза -->
  <circle cx="48" cy="50" r="3.5" fill="#1e293b">
    ${state === 'idle' ? `<animate attributeName="r" values="3.5;0.5;3.5" dur="4s" begin="2s" repeatCount="indefinite"/>` : ''}
  </circle>
  <circle cx="72" cy="50" r="3.5" fill="#1e293b">
    ${state === 'idle' ? `<animate attributeName="r" values="3.5;0.5;3.5" dur="4s" begin="2s" repeatCount="indefinite"/>` : ''}
  </circle>
  <!-- румянец -->
  <circle cx="36" cy="58" r="4" fill="#fca5a5" opacity="0.55"/>
  <circle cx="84" cy="58" r="4" fill="#fca5a5" opacity="0.55"/>
  <!-- рот -->
  ${state === 'done'
    ? `<path d="M52 66 Q60 74 68 66" stroke="#1e293b" stroke-width="2.5" fill="none" stroke-linecap="round"/>`
    : state === 'error'
    ? `<path d="M52 70 Q60 64 68 70" stroke="#1e293b" stroke-width="2.5" fill="none" stroke-linecap="round"/>`
    : `<path d="M54 66 Q60 70 66 66" stroke="#1e293b" stroke-width="2" fill="none" stroke-linecap="round"/>`}

  <!-- бейдж DHS -->
  <rect x="48" y="88" width="24" height="10" rx="3" fill="#0f172a"/>
  <text x="60" y="96" text-anchor="middle" font-size="7" font-family="monospace" fill="#38bdf8" font-weight="bold">DHS</text>
</svg>`
  }

  // ---------- TTS ----------
  function speak(text, enabled) {
    if (!enabled || !window.speechSynthesis) return
    try {
      window.speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(text)
      u.lang = 'ru-RU'
      u.rate = 1.05
      u.pitch = 1.1
      u.volume = 0.7
      // предпочитаем женский/нейтральный голос если есть
      const voices = window.speechSynthesis.getVoices()
      const ru = voices.find(v => v.lang.startsWith('ru'))
      if (ru) u.voice = ru
      window.speechSynthesis.speak(u)
    } catch {}
  }

  // ---------- Toast ----------
  function showToast(msg) {
    let el = document.getElementById('chibi-toast')
    if (!el) {
      el = document.createElement('div')
      el.id = 'chibi-toast'
      el.style.cssText = `
        position:fixed; bottom:24px; left:50%; transform:translateX(-50%);
        background:#0f172a; color:#e2e8f0; padding:10px 18px; border-radius:12px;
        font:500 13px/1.3 system-ui,sans-serif; z-index:99999;
        box-shadow:0 8px 24px rgba(0,0,0,.35); opacity:0; transition:opacity .25s;
        pointer-events:none; max-width:80vw;
      `
      document.body.appendChild(el)
    }
    el.textContent = msg
    el.style.opacity = '1'
    clearTimeout(el._t)
    el._t = setTimeout(() => { el.style.opacity = '0' }, 3200)
  }

  // ---------- Main widget ----------
  function createWidget() {
    const cfg = loadConfig()
    if (!cfg.visible) return

    const root = document.createElement('div')
    root.id = 'dsh-chibi-programmer'
    root.setAttribute('data-state', 'idle')

    root.innerHTML = `
      <style>
        #dsh-chibi-programmer {
          position: fixed;
          z-index: 99990;
          width: ${cfg.size}px;
          height: ${cfg.size + 20}px;
          user-select: none;
          cursor: grab;
          transition: width .25s, height .25s, opacity .2s;
          font-family: system-ui, -apple-system, sans-serif;
        }
        #dsh-chibi-programmer.dragging { cursor: grabbing; opacity: 0.92; }
        #dsh-chibi-programmer.collapsed {
          width: 52px; height: 52px;
        }
        #dsh-chibi-programmer .avatar {
          width: 100%; height: 100%;
          filter: drop-shadow(0 6px 12px rgba(0,0,0,.25));
          transition: transform .3s ease;
        }
        #dsh-chibi-programmer[data-state="think"] .avatar,
        #dsh-chibi-programmer[data-state="code"] .avatar {
          animation: chibi-bob 1.4s ease-in-out infinite;
        }
        #dsh-chibi-programmer[data-state="stream"] .avatar {
          animation: chibi-bob 0.9s ease-in-out infinite;
        }
        #dsh-chibi-programmer[data-state="done"] .avatar {
          animation: chibi-pop 0.6s ease;
        }
        #dsh-chibi-programmer[data-state="error"] .avatar {
          animation: chibi-shake 0.5s ease;
        }
        @keyframes chibi-bob {
          0%,100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }
        @keyframes chibi-pop {
          0% { transform: scale(1); }
          40% { transform: scale(1.12); }
          100% { transform: scale(1); }
        }
        @keyframes chibi-shake {
          0%,100% { transform: translateX(0); }
          25% { transform: translateX(-4px); }
          75% { transform: translateX(4px); }
        }
        #dsh-chibi-programmer .bubble {
          position: absolute;
          bottom: 100%;
          left: 50%;
          transform: translateX(-50%);
          background: #0f172a;
          color: #e2e8f0;
          padding: 6px 10px;
          border-radius: 10px;
          font-size: 12px;
          white-space: nowrap;
          max-width: 200px;
          overflow: hidden;
          text-overflow: ellipsis;
          opacity: 0;
          pointer-events: none;
          transition: opacity .2s;
          margin-bottom: 6px;
          box-shadow: 0 4px 14px rgba(0,0,0,.3);
        }
        #dsh-chibi-programmer .bubble.show { opacity: 1; }
        #dsh-chibi-programmer .bubble::after {
          content: '';
          position: absolute;
          top: 100%;
          left: 50%;
          margin-left: -5px;
          border: 5px solid transparent;
          border-top-color: #0f172a;
        }
        #dsh-chibi-programmer .quick-input {
          position: absolute;
          bottom: 100%;
          left: 50%;
          transform: translateX(-50%);
          width: 240px;
          background: #0f172a;
          border: 1px solid #334155;
          border-radius: 12px;
          padding: 8px;
          margin-bottom: 8px;
          display: none;
          flex-direction: column;
          gap: 6px;
          box-shadow: 0 10px 30px rgba(0,0,0,.4);
        }
        #dsh-chibi-programmer:hover .quick-input,
        #dsh-chibi-programmer.input-open .quick-input {
          display: flex;
        }
        #dsh-chibi-programmer .quick-input input {
          background: #1e293b;
          border: 1px solid #475569;
          border-radius: 8px;
          color: #f1f5f9;
          padding: 8px 10px;
          font-size: 13px;
          outline: none;
        }
        #dsh-chibi-programmer .quick-input input:focus {
          border-color: #38bdf8;
        }
        #dsh-chibi-programmer .quick-input .row {
          display: flex;
          gap: 6px;
        }
        #dsh-chibi-programmer .quick-input button {
          flex: 1;
          background: #1e40af;
          color: white;
          border: none;
          border-radius: 8px;
          padding: 6px 8px;
          font-size: 12px;
          cursor: pointer;
        }
        #dsh-chibi-programmer .quick-input button.secondary {
          background: #334155;
        }
        #dsh-chibi-programmer .quick-input button:hover {
          filter: brightness(1.1);
        }
        #dsh-chibi-programmer .status-dot {
          position: absolute;
          top: 4px;
          right: 4px;
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: #22c55e;
          border: 2px solid #0f172a;
          opacity: 0;
          transition: opacity .2s;
        }
        #dsh-chibi-programmer[data-state="think"] .status-dot,
        #dsh-chibi-programmer[data-state="code"] .status-dot,
        #dsh-chibi-programmer[data-state="stream"] .status-dot {
          opacity: 1;
          background: #f59e0b;
          animation: pulse 1s infinite;
        }
        #dsh-chibi-programmer[data-state="done"] .status-dot {
          opacity: 1;
          background: #22c55e;
        }
        #dsh-chibi-programmer[data-state="error"] .status-dot {
          opacity: 1;
          background: #ef4444;
        }
        @keyframes pulse {
          0%,100% { transform: scale(1); }
          50% { transform: scale(1.25); }
        }
        #dsh-chibi-programmer .controls {
          position: absolute;
          top: -8px;
          left: 50%;
          transform: translateX(-50%);
          display: none;
          gap: 4px;
          background: #0f172a;
          padding: 4px;
          border-radius: 8px;
        }
        #dsh-chibi-programmer:hover .controls { display: flex; }
        #dsh-chibi-programmer .controls button {
          width: 24px; height: 24px;
          border: none; border-radius: 6px;
          background: #1e293b; color: #e2e8f0;
          cursor: pointer; font-size: 12px;
        }
      </style>

      <div class="bubble" id="chibi-bubble"></div>
      <div class="quick-input" id="chibi-input-box">
        <input type="text" id="chibi-input" placeholder="Быстрый вопрос DHS…" autocomplete="off"/>
        <div class="row">
          <button id="chibi-send-active" title="В активный чат">В текущий</button>
          <button id="chibi-send-new" class="secondary" title="Новый чат">Новый</button>
        </div>
      </div>
      <div class="controls">
        <button id="chibi-toggle-voice" title="Озвучка">🔊</button>
        <button id="chibi-collapse" title="Свернуть">–</button>
        <button id="chibi-hide" title="Скрыть">×</button>
      </div>
      <div class="status-dot"></div>
      <div class="avatar" id="chibi-avatar"></div>
    `

    document.body.appendChild(root)

    // position
    function applyPosition() {
      if (cfg.x != null && cfg.y != null) {
        root.style.left = cfg.x + 'px'
        root.style.top = cfg.y + 'px'
        root.style.right = 'auto'
        root.style.bottom = 'auto'
      } else {
        root.style.right = '20px'
        root.style.bottom = '24px'
        root.style.left = 'auto'
        root.style.top = 'auto'
      }
    }
    applyPosition()

    const avatar = root.querySelector('#chibi-avatar')
    const bubble = root.querySelector('#chibi-bubble')
    const inputBox = root.querySelector('#chibi-input-box')
    const inputEl = root.querySelector('#chibi-input')

    let currentState = 'idle'
    let lastSpoken = ''

    function setState(s, text) {
      currentState = s
      root.setAttribute('data-state', s)
      avatar.innerHTML = makeSvg(s)
      if (text) {
        bubble.textContent = text
        bubble.classList.add('show')
        clearTimeout(bubble._t)
        bubble._t = setTimeout(() => bubble.classList.remove('show'), 3500)
        if (cfg.voice && text !== lastSpoken) {
          speak(text, true)
          lastSpoken = text
        }
      }
    }

    setState('idle', cfg.idleChatty ? 'Готов к работе ✨' : null)

    // drag
    let dragging = false, ox = 0, oy = 0
    root.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.quick-input') || e.target.closest('.controls')) return
      dragging = true
      root.classList.add('dragging')
      const rect = root.getBoundingClientRect()
      ox = e.clientX - rect.left
      oy = e.clientY - rect.top
      root.setPointerCapture(e.pointerId)
    })
    root.addEventListener('pointermove', (e) => {
      if (!dragging) return
      const x = e.clientX - ox
      const y = e.clientY - oy
      root.style.left = Math.max(0, Math.min(window.innerWidth - root.offsetWidth, x)) + 'px'
      root.style.top = Math.max(0, Math.min(window.innerHeight - root.offsetHeight, y)) + 'px'
      root.style.right = 'auto'
      root.style.bottom = 'auto'
    })
    root.addEventListener('pointerup', (e) => {
      if (!dragging) return
      dragging = false
      root.classList.remove('dragging')
      const rect = root.getBoundingClientRect()
      cfg.x = rect.left
      cfg.y = rect.top
      saveConfig(cfg)
    })

    // double-click collapse
    root.addEventListener('dblclick', (e) => {
      if (e.target.closest('.quick-input')) return
      cfg.collapsed = !cfg.collapsed
      root.classList.toggle('collapsed', cfg.collapsed)
      saveConfig(cfg)
    })

    // controls
    root.querySelector('#chibi-collapse').onclick = () => {
      cfg.collapsed = !cfg.collapsed
      root.classList.toggle('collapsed', cfg.collapsed)
      saveConfig(cfg)
    }
    root.querySelector('#chibi-hide').onclick = () => {
      cfg.visible = false
      saveConfig(cfg)
      root.remove()
      showToast('Маскот скрыт. Вернуть: localStorage или перезагрузка с visible:true')
    }
    root.querySelector('#chibi-toggle-voice').onclick = () => {
      cfg.voice = !cfg.voice
      saveConfig(cfg)
      showToast(cfg.voice ? 'Озвучка включена' : 'Озвучка выключена')
    }

    // quick chat
    function sendMessage(text, asNew) {
      text = (text || '').trim()
      if (!text) return
      inputEl.value = ''

      // Пытаемся найти textarea / contenteditable основного чата DSH
      const selectors = [
        'textarea[placeholder*="message" i]',
        'textarea[placeholder*="сообщ" i]',
        'textarea[data-testid*="input"]',
        '[contenteditable="true"]',
        'textarea',
      ]
      let target = null
      for (const sel of selectors) {
        const els = document.querySelectorAll(sel)
        for (const el of els) {
          if (el.offsetParent !== null && el.getBoundingClientRect().height > 20) {
            target = el
            break
          }
        }
        if (target) break
      }

      if (asNew) {
        // пытаемся нажать "New chat" / "Новый чат"
        const newBtns = [...document.querySelectorAll('button, a, [role="button"]')]
          .filter(b => /new\s*chat|новый\s*чат|новый\s*диалог/i.test(b.textContent || ''))
        if (newBtns[0]) newBtns[0].click()
        setTimeout(() => fillAndSend(target, text), 400)
      } else {
        fillAndSend(target, text)
      }

      setState('think', 'Отправляю…')
      speak('Отправляю', cfg.voice)
    }

    function fillAndSend(target, text) {
      if (!target) {
        // fallback: копируем в буфер и уведомляем
        navigator.clipboard?.writeText(text).catch(() => {})
        showToast('Текст скопирован. Вставь в чат (Ctrl+V)')
        return
      }
      if (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT') {
        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set
          || Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
        nativeInputValueSetter?.call(target, text)
        target.dispatchEvent(new Event('input', { bubbles: true }))
        target.dispatchEvent(new Event('change', { bubbles: true }))
      } else {
        target.focus()
        document.execCommand('selectAll', false, null)
        document.execCommand('insertText', false, text)
      }
      // Enter
      setTimeout(() => {
        target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }))
      }, 80)
    }

    root.querySelector('#chibi-send-active').onclick = () => sendMessage(inputEl.value, false)
    root.querySelector('#chibi-send-new').onclick = () => sendMessage(inputEl.value, true)
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        sendMessage(inputEl.value, e.ctrlKey || e.metaKey)
      }
    })

    // ---------- Status observer (best-effort) ----------
    // Смотрим на типичные индикаторы генерации в DOM DSH
    let lastGenState = 'idle'
    const observer = new MutationObserver(() => {
      // эвристики
      const stopBtn = [...document.querySelectorAll('button')].find(b =>
        /stop|остановить|cancel|прервать/i.test(b.textContent || b.getAttribute('aria-label') || '')
      )
      const streaming = !!document.querySelector('[data-streaming="true"], .streaming, .is-generating, [class*="generating"]')
      const thinking = !!document.querySelector('[class*="thinking"], [class*="thinking-indicator"], .agent-thinking')

      let next = 'idle'
      if (stopBtn && stopBtn.offsetParent) next = streaming ? 'stream' : (thinking ? 'think' : 'code')
      else if (streaming) next = 'stream'
      else if (thinking) next = 'think'

      if (next !== lastGenState) {
        const prev = lastGenState
        lastGenState = next
        if (next === 'think') setState('think', 'Думаю…')
        else if (next === 'code') setState('code', 'Вызываю инструменты…')
        else if (next === 'stream') setState('stream', 'Пишу ответ…')
        else if (prev !== 'idle' && next === 'idle') {
          setState('done', 'Готово! 🎉')
          if (cfg.notify) {
            showToast('Ответ готов')
            // короткий звук через AudioContext
            try {
              const ctx = new (window.AudioContext || window.webkitAudioContext)()
              const o = ctx.createOscillator()
              const g = ctx.createGain()
              o.connect(g); g.connect(ctx.destination)
              o.frequency.value = 880
              g.gain.value = 0.08
              o.start()
              setTimeout(() => { o.stop(); ctx.close() }, 180)
            } catch {}
            if (cfg.voice) speak('Ответ готов', true)
          }
          setTimeout(() => setState('idle'), 4000)
        }
      }
    })

    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-streaming'] })

    // idle occasional animation
    setInterval(() => {
      if (currentState === 'idle' && Math.random() < 0.25) {
        setState('idle') // re-render blink
        if (cfg.idleChatty && Math.random() < 0.3) {
          const phrases = [
            'Можно спросить что угодно',
            'Наведи и напиши вопрос',
            'Я рядом 👨‍💻',
            'DHS на связи',
          ]
          const p = phrases[Math.floor(Math.random() * phrases.length)]
          bubble.textContent = p
          bubble.classList.add('show')
          clearTimeout(bubble._t)
          bubble._t = setTimeout(() => bubble.classList.remove('show'), 2800)
        }
      }
    }, 12000)

    // resize clamp
    window.addEventListener('resize', () => {
      const rect = root.getBoundingClientRect()
      if (rect.right > window.innerWidth) root.style.left = (window.innerWidth - root.offsetWidth - 8) + 'px'
      if (rect.bottom > window.innerHeight) root.style.top = (window.innerHeight - root.offsetHeight - 8) + 'px'
    })

    return root
  }

  // boot
  function boot() {
    if (document.getElementById('dsh-chibi-programmer')) return
    createWidget()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot)
  } else {
    // DSH может грузить UI позже
    setTimeout(boot, 800)
    setTimeout(boot, 2500)
  }

  // экспорт для возможной интеграции через slots
  window.__dshChibiProgrammer = { boot, loadConfig, saveConfig }
})()
