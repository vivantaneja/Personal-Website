// Orthographic drawing of two ribbons and the rods connecting them.
// Each slice is projected onto the page, then inked from back to front.
(() => {
  const canvas = document.querySelector('.plot canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reset = document.getElementById('reset');
  const root = document.documentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const radius = 108;
  const pitch = 487;
  const length = 640;
  const home = { phase: 1.43, tilt: -0.28 };
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  const limitTilt = angle => clamp(angle, -.94, .68);
  const angleOnPage = -0.49;
  const { cos, sin } = Math;
  const labels = document.querySelector('.labels');
  let { phase, tilt } = home;
  let frame, drag, turn;
  let spinning = false;
  let speed = 0;
  let visible = true;
  let lastTime = 0;
  let steps = 12;

  function project(x, y, z) {
    return [x * cos(tilt) + z * sin(tilt), y, z * cos(tilt) - x * sin(tilt)];
  }

  function label(id, start, [x, y]) {
    const path = document.getElementById(id);
    const dot = path.nextElementSibling;
    const px = 380 + x * cos(angleOnPage) - y * sin(angleOnPage);
    const py = 280 + x * sin(angleOnPage) + y * cos(angleOnPage);
    path.setAttribute('d', start + 'L' + px + ' ' + py);
    dot.setAttribute('cx', px);
    dot.setAttribute('cy', py);
  }

  function draw() {
    const theme = getComputedStyle(canvas);
    const ink = theme.color;
    const paper = theme.getPropertyValue('--paper');
    const scale = canvas.width / 760;
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    ctx.clearRect(-380, -280, 760, 560);
    ctx.rotate(angleOnPage);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = ink;

    function segment(a, b) {
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
    }

    // A transverse section through each rail gives four hard edges.
    // The thin longitudinal lines continue over the joints of the ribbon.
    const faces = [];
    function face(a, b, c, d, shade, seam, accent = false) {
      faces.push({ a, b, c, d, depth: a[2] + b[2] + c[2] + d[2], shade, seam, accent });
    }

    const slope = -Math.atan(pitch / (tau * radius));
    function rail(x, angle) {
      function corner(width, height) {
        const r = radius + height;
        const offset = width * sin(slope);
        return project(x + width * cos(slope),
          r * cos(angle) + offset * sin(angle),
          r * sin(angle) - offset * cos(angle));
      }
      return [corner(-28, 7), corner(28, 7), corner(28, -7), corner(-28, -7)];
    }

    const pairs = 15;
    for (const strand of [0, Math.PI]) {
      let prev;
      for (let i = 0; i <= pairs * steps; i++) {
        const x = length * (i / (pairs * steps) - 0.5);
        const ring = rail(x, phase + strand - tau * x / pitch);
        if (prev) {
          const seam = i % steps === 0 || i === 1 ? 1.15 : 0.24;
          for (let j = 0; j < 4; j++) {
            const k = (j + 1) % 4;
            const shade = [0.075, 0.42, 0.2, 0.3][j];
            face(prev[j], ring[j], ring[k], prev[k], shade, seam, j % 2 === 0);
          }
        }
        if (i === 0 || i === pairs * steps) {
          face(...ring, .54, 1.25);
        }
        prev = ring;
      }
    }

    // Base pairs. The longitudinal seam and rings make the joins legible
    // even when a rod is turned almost end-on.
    for (let i = 0; i < pairs; i++) {
      const x = length * ((i + .5) / pairs - .5);
      const angle = phase - tau * x / pitch;
      const r = radius - 5;
      const edge = (y, side) => {
        const z = side * sin(tilt) * cos(angle);
        return project(x + side * cos(tilt),
          y * cos(angle) - z * sin(angle), y * sin(angle) + z * cos(angle));
      };
      for (let j = -10; j < 10; j++) {
        const y = r * j / 10;
        const next = r * (j + 1) / 10;
        const shade = (j < 0) === (i % 3 === 1) ? .09 : .39;
        face(edge(y, -8), edge(next, -8), edge(next, 8), edge(y, 8),
          shade, j === -1 || j === 0 ? 1.45 : .16);
      }
    }

    if (!labels.classList.contains('turning')) {
      // Leaders point at the nearest crest and an exposed rung as the model turns.
      const spacing = length / pairs;
      const crest = phase * pitch / tau;
      const near = (x, period, target) => x + period * Math.round((target - x) / period);
      const top = near(crest, pitch / 2, -125);
      const base = spacing * Math.round(near(crest, pitch / 2, 118) / spacing);
      const direction = phase - tau * base / pitch;
      const offset = 42 * Math.sign(cos(direction));
      label('backbone', 'M143 110H165', project(top, -radius, 0));
      label('pair', 'M615 440H582', project(base, offset * cos(direction), offset * sin(direction)));
    }

    function between(a, b, t) {
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
    faces.sort((a, b) => a.depth - b.depth);
    for (const { a, b, c, d, shade, seam, accent } of faces) {
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.lineTo(c[0], c[1]);
      ctx.lineTo(d[0], d[1]);
      ctx.closePath();
      ctx.fillStyle = paper;
      ctx.globalAlpha = 1;
      ctx.fill();
      ctx.fillStyle = ink;
      ctx.globalAlpha = shade;
      ctx.fill();
      ctx.lineWidth = seam;
      ctx.globalAlpha = .8;
      ctx.stroke();
      ctx.beginPath();
      segment(a, b);
      segment(c, d);
      ctx.lineWidth = 1.12;
      ctx.globalAlpha = 1;
      ctx.stroke();

      ctx.beginPath();
      for (const t of accent ? [.09, .16, .84, .91] : [.32]) {
        segment(between(a, d, t), between(b, c, t));
      }
      ctx.lineWidth = accent ? .58 : .6;
      ctx.globalAlpha = accent ? .85 : .75;
      ctx.stroke();
    }
  }

  function fit() {
    const width = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2.5));
    if (canvas.width !== width) {
      canvas.width = width;
      canvas.height = Math.round(width * 560 / 760);
    }
    requestDraw();
  }

  // All interactions share one clock. Idle, hidden and offscreen figures do no work.
  function requestDraw() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = null;
    const dt = lastTime ? clamp((now - lastTime) / 1000, 0, .05) : 0;
    lastTime = now;

    if (turn) {
      const t = clamp((now - turn.start) / turn.duration, 0, 1);
      const remaining = (1 - t) ** 3;
      phase = turn.phase - turn.delta * remaining;
      tilt = turn.tilt - turn.slope * remaining;
      if (t === 1) turn = null;
    } else if (spinning) {
      phase = (phase + dt * .95) % tau;
    } else if (speed) {
      const decay = Math.exp(-3.9 * dt);
      phase += speed * (1 - decay) / 3.9;
      speed *= decay;
      if (Math.abs(speed) < .055) speed = 0;
    }

    const moving = !!(turn || spinning || speed || drag?.moved);
    labels.classList.toggle('turning', moving && !motion.matches);
    const fading = root.classList.contains('switching');
    // Reduce subdivisions on slower displays and restore all detail at rest.
    if (!moving && !fading) steps = 12;
    else if (dt > .028) steps = Math.max(5, steps - 2);
    draw();
    if (turn || spinning || speed || fading) requestDraw();
    else if (!drag) lastTime = 0;
  }

  function stop() {
    spinning = false;
    turn = null;
    speed = 0;
    drag = null;
    requestDraw();
  }

  function moveTo(target, angle, duration = 420) {
    stop();
    if (motion.matches) {
      phase = target;
      tilt = angle;
    } else {
      turn = { phase: target, tilt: angle, start: performance.now(), duration,
        delta: target - phase, slope: angle - tilt };
    }
  }

  function resetView() {
    // Take the short way home even after repeated full revolutions.
    phase = home.phase + Math.atan2(sin(phase - home.phase), cos(phase - home.phase));
    moveTo(home.phase, home.tilt, 560);
  }

  function playPause() {
    if (motion.matches) return moveTo(phase + tau / 6, tilt);
    const play = !spinning && !speed;
    stop();
    spinning = play;
  }

  reset.addEventListener('click', resetView);
  canvas.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const step = event.shiftKey ? tau / 6 : tau / 24;
    const target = turn?.phase ?? phase;
    const angle = turn?.tilt ?? tilt;
    switch (event.key) {
      case 'ArrowRight': moveTo(target + step, angle, 230); break;
      case 'ArrowLeft': moveTo(target - step, angle, 230); break;
      case 'ArrowUp': moveTo(target, limitTilt(angle - .1), 230); break;
      case 'ArrowDown': moveTo(target, limitTilt(angle + .1), 230); break;
      case 'Home': resetView(); break;
      case ' ': if (!event.repeat) playPause(); break;
      default: return;
    }
    event.preventDefault();
  });

  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    const resting = !(spinning || speed || turn);
    stop();
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
      phase, tilt, last: event.timeStamp, velocity: 0, moved: false, resting };
  });

  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    const next = drag.phase + tau * dx / canvas.clientWidth;
    const elapsed = Math.max(1, event.timeStamp - drag.last);
    const velocity = clamp((next - phase) * 1000 / elapsed, -9, 9);
    drag.velocity += (velocity - drag.velocity) * (1 - Math.exp(-elapsed / 30));
    drag.last = event.timeStamp;
    drag.moved = true;
    phase = next;
    tilt = limitTilt(drag.tilt + 2.2 * dy / canvas.clientHeight);
    requestDraw();
  });

  canvas.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.id) return;
    const { moved, resting, last, velocity } = drag;
    drag = null;
    if (!moved && resting) return moveTo(phase + tau / 6, tilt);
    if (!motion.matches && moved && event.timeStamp - last < 90 && Math.abs(velocity) > .35) {
      speed = velocity;
    }
    requestDraw();
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (event.pointerId === drag?.id) stop();
  });

  function resume() {
    lastTime = 0;
    if (visible && !document.hidden) requestDraw();
    else {
      cancelAnimationFrame(frame);
      frame = null;
    }
  }
  document.addEventListener('visibilitychange', resume);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    resume();
  }).observe(canvas);
  new ResizeObserver(fit).observe(canvas);
  new MutationObserver(requestDraw).observe(root, {
    attributes: true, attributeFilter: ['class', 'data-theme']
  });
  motion.addEventListener('change', stop);
  canvas.closest('figure').hidden = false;
  fit();
})();
