// Start before React is ready, then reuse this canvas on subsequent routes.
;(() => {
  const layer = document.getElementById('signature-loader')
  if (!layer) return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')

  const canvas = layer.querySelector('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const logo = new Image()
  logo.fetchPriority = 'high'
  logo.src = './assets/yizi.webp'

  // These are pen guides in a 252 × 179 crop of the site's original logo.
  // Use them only as a mask so the edges retain the actual signature.
  const strokes = [
    ['M7 63 C9 48 56 6 72 6 C84 6 39 73 48 80 S136 18 149 9 C162 1 74 142 33 171 C13 184 29 132 136 84', 0, .475, 12],
    ['M142 73 Q120 106 175 68 Q183 65 158 90 C133 118 179 89 207 73 Q188 100 216 85 L247 67', .475, .748, 14],
    ['M149 57 l.35 -.2', .774, .786, 14],
    ['M217 50 l.35 -.2', .804, .818, 14]
  ].map(([d, start, end, width]) => {
    const guide = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    guide.setAttribute('d', d)
    return { guide, path: new Path2D(d), length: guide.getTotalLength(), start, end, width }
  })
  const part = (t,a,b) => Math.max(0, Math.min(1, (t-a)/(b-a)))
  const ease = v => v*v*(3-2*v)
  const buffer = document.createElement('canvas')
  buffer.width = 756
  buffer.height = 537
  const pen = buffer.getContext('2d')
  if (!pen) return
  pen.scale(3,3)
  pen.lineCap = pen.lineJoin = 'round'
  pen.strokeStyle = pen.fillStyle = '#fff'
  ctx.scale(3,3)
  // Leave room for the nib's glow at both ends of the signature.
  ctx.translate(36,36)
  const crop = [-365.85, -123.21, 980.38, 490.05]
  const glow = ctx.createRadialGradient(0,0,0,0,0,34)
  glow.addColorStop(0,'rgba(255,119,39,.6)')
  glow.addColorStop(1,'rgba(255,89,16,0)')
  function tip(x,y,light) {
    ctx.save()
    ctx.translate(x,y)
    if (light) {
      ctx.fillStyle = glow
      ctx.fillRect(-34,-34,68,68)
    }
    ctx.fillStyle = '#ff762f'
    ctx.beginPath()
    ctx.arc(0,0,7.45,0,Math.PI*2)
    ctx.fill()
    if (light) {
      ctx.fillStyle = '#fff8cb'
      ctx.beginPath()
      ctx.arc(-1,-1,2.5,0,Math.PI*2)
      ctx.fill()
    }
    ctx.restore()
  }
  let start, frame, showTimer, hideTimer
  function draw(now) {
    if (!layer.isConnected || layer.hidden || layer.classList.contains('leaving')) return
    start ??= now
    const t = ((now-start) % 2750) / 2750
    pen.globalCompositeOperation = 'source-over'
    pen.clearRect(0,0,252,179)
    let point
    for (const { guide, path, length, start, end, width } of strokes) {
      const k = part(t,start,end)
      if (!k) continue
      const distance = length*(.57*k+.43*ease(k))
      pen.lineWidth = width
      pen.setLineDash([distance,length+1])
      pen.stroke(path)
      if (k < 1) point = guide.getPointAtLength(distance)
    }
    pen.fillRect(123,113,124*ease(part(t,.71,.85)),29)
    pen.globalAlpha = ease(part(t,.8,.86))
    pen.fillRect(0,0,252,179)
    pen.globalAlpha = 1
    pen.globalCompositeOperation = 'source-in'
    pen.drawImage(logo,...crop)

    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.fillStyle = '#060508'
    ctx.fillRect(-36,-36,324,251)
    ctx.globalCompositeOperation = 'screen'
    ctx.save()
    ctx.beginPath()
    ctx.rect(0,0,252,179)
    ctx.clip()
    ctx.globalAlpha = .225
    ctx.drawImage(logo,...crop)
    ctx.restore()
    ctx.globalAlpha = 1-ease(part(t,.883,1))
    ctx.drawImage(buffer,0,0,252,179)
    ctx.globalCompositeOperation = 'source-over'
    if (point) tip(point.x,point.y,true)
    for (const {guide,start} of strokes.slice(2)) {
      const k = part(t,start,start+.13)
      if (k > 0 && k < 1) {
        const p = guide.getPointAtLength(0)
        ctx.globalAlpha = 1-k
        tip(p.x,p.y,false)
      }
    }
    frame = requestAnimationFrame(draw)
  }

  function show() {
    if (!layer.isConnected || reduced.matches || !layer.hasAttribute('data-loading-since')) return
    layer.hidden = false
    start = undefined
    logo.decode().then(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(draw)
    }).catch(() => canvas.parentElement.hidden = true)
  }
  function sync() {
    clearTimeout(showTimer)
    clearTimeout(hideTimer)
    const since = layer.dataset.loadingSince
    if (since !== undefined && !reduced.matches) {
      if (!layer.hidden && !layer.classList.contains('leaving')) return
      layer.hidden = true
      layer.classList.remove('leaving')
      // Let the gallery's card transition finish before covering a slow page.
      const delay = !location.hash || location.hash === '#home' ? 320 : 500
      showTimer = setTimeout(show, Math.max(0, Number(since) + delay - performance.now()))
      return
    }
    cancelAnimationFrame(frame)
    if (layer.hidden || reduced.matches) {
      layer.hidden = true
      layer.classList.remove('leaving')
      return
    }
    layer.classList.add('leaving')
    hideTimer = setTimeout(() => {
      layer.hidden = true
      layer.classList.remove('leaving')
    }, 350)
  }
  new MutationObserver(sync).observe(layer, {attributeFilter:['data-loading-since']})
  reduced.addEventListener('change', sync)
  sync()
})()
