// Orthographic drawing of two ribbons and the rods connecting them.
// Each slice is projected onto the page, then inked from back to front.
(() => {
  const canvas = document.querySelector('.plot canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const root = document.documentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const idleSpeed = tau / 28;
  const normalCoast = .52; // time constant for the glide, in seconds
  let coastTime = normalCoast;
  const accents = [.09, .16, .84, .91];
  const hatching = [.32];
  const radius = 108;
  const pitch = 487;
  const length = 640;
  const homePhase = 1.43;
  // Keep the viewing angle fixed. Only the rotation around the long axis changes.
  const tilt = -0.28;
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  const angleOnPage = -0.49;
  const { cos, sin } = Math;
  let phase = homePhase;
  let frame, drag, turn;
  let reducedMotion = motion.matches;
  let direction = 1;
  let paused = false;
  let speed = reducedMotion ? 0 : idleSpeed;
  let visible = true;
  let lastTime = 0;
  let steps = 12;
  let slowFrames = 0;

  function project(x, y, z) {
    return [x * cos(tilt) + z * sin(tilt), y, z * cos(tilt) - x * sin(tilt)];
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
      // Plot hatch lines directly to avoid allocating thousands of points per frame.
      for (const t of accent ? accents : hatching) {
        ctx.moveTo(a[0] + (d[0] - a[0]) * t, a[1] + (d[1] - a[1]) * t);
        ctx.lineTo(b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t);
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

  function targetSpeed() {
    return paused || reducedMotion ? 0 : direction * idleSpeed;
  }

  function updateAction() {
    const action = reducedMotion ? 'Turn' : paused ? 'Resume' : 'Pause';
    canvas.setAttribute('aria-label', action + ' DNA helix');
    canvas.title = 'Drag sideways to spin. Tap to ' + action.toLowerCase() + '.';
  }

  // One clock for direct manipulation, coast, idle rotation and theme changes.
  function requestDraw() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = null;
    // A mobile preference change can reach the renderer before its change event.
    if (reducedMotion !== motion.matches) {
      reducedMotion = motion.matches;
      speed = 0;
      turn = null;
      updateAction();
    }
    const target = targetSpeed();
    const fading = root.classList.contains('switching');
    const idle = !turn && !drag && !fading && speed === target && target !== 0;
    const elapsed = lastTime ? now - lastTime : 0;
    // Half-rate on 60 Hz displays for the slow turn. Gestures get every frame.
    if (idle && lastTime && elapsed < 28) return requestDraw();
    const dt = clamp(elapsed / 1000, 0, .065);
    lastTime = now;

    if (turn) {
      const t = clamp((now - turn.start) / turn.duration, 0, 1);
      const remaining = (1 - t) ** 3;
      phase = turn.phase - turn.delta * remaining;
      if (t === 1) turn = null;
    } else if (!drag && !reducedMotion) {
      // Integrate the decaying difference from the target speed, so a flick
      // travels the same distance at different display refresh rates.
      const extra = speed - target;
      const decay = Math.exp(-dt / coastTime);
      phase = (phase + target * dt + extra * coastTime * (1 - decay)) % tau;
      speed = Math.abs(extra) < .015 ? target : target + extra * decay;
    }

    const busy = turn || drag?.moved || Math.abs(speed) > idleSpeed + .32;
    // Keep an occasional dropped frame from changing the detail of the drawing.
    if (!drag && elapsed > 41) {
      if (++slowFrames === 3) {
        steps = Math.max(5, steps - 2);
        slowFrames = 0;
      }
    } else slowFrames = 0;
    if (!busy && !target && !fading) steps = 12;
    draw();
    if (fading || (!reducedMotion && !drag && (turn || speed || target))) requestDraw();
    else lastTime = 0;
  }

  function interrupt() {
    turn = null;
    speed = 0;
    coastTime = normalCoast;
    drag = null;
    lastTime = 0;
    requestDraw();
  }

  function moveTo(target, duration = 230) {
    interrupt();
    if (reducedMotion) {
      phase = target;
    } else {
      turn = { phase: target, delta: target - phase, start: performance.now(), duration };
    }
  }

  function resetView() {
    // Take the short way home even after repeated full revolutions.
    direction = 1;
    phase = homePhase + Math.atan2(sin(phase - homePhase), cos(phase - homePhase));
    moveTo(homePhase, 560);
  }

  function playPause() {
    if (reducedMotion) return moveTo(phase + tau / 6);
    interrupt();
    paused = !paused;
    updateAction();
  }

  canvas.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const step = event.shiftKey ? tau / 6 : tau / 24;
    const target = turn?.phase ?? phase;
    switch (event.key) {
      case 'ArrowRight': moveTo(target + step); break;
      case 'ArrowLeft': moveTo(target - step); break;
      case 'Home': resetView(); break;
      case 'Enter':
      case ' ': if (!event.repeat) playPause(); break;
      default: return;
    }
    event.preventDefault();
  });
  // Assistive technology can activate the canvas without any pointer events.
  canvas.addEventListener('click', event => {
    if (event.detail === 0) playPause();
  });

  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    interrupt();
    canvas.setPointerCapture(event.pointerId);
    drag = {
      id: event.pointerId, bounds: canvas.getBoundingClientRect(), phase,
      x: event.clientX, y: event.clientY, start: event.timeStamp, moved: false,
      from: event.clientX, tip: event.clientX, last: event.timeStamp,
      velocity: 0, peak: 0, swing: 0
    };
  });

  // Measure the whole sweep separately from the precise on-screen position.
  // Lifting a finger often moves it a few pixels back towards the grid.
  function measureSweep({ clientX: x, clientY: y, timeStamp }) {
    const { left, right, top, bottom, width } = drag.bounds;
    const dx = x - drag.tip;
    const elapsed = Math.max(.1, timeStamp - drag.last);
    const reversed = dx * (drag.tip - drag.from) < 0;
    if (Math.abs(dx) < (reversed ? clamp(width * .04, 10, 16) : 1 + 3 * drag.swing)) return;
    if (reversed || elapsed > 215) {
      drag.from = drag.tip;
      drag.velocity = drag.peak = drag.swing = 0;
    }

    // A long swipe works anywhere. A shorter one counts as it approaches
    // the edge, so narrow phone margins don't require a perfect release.
    const travel = Math.abs(x - drag.from) / width;
    const edge = Math.min(dx > 0 ? right - x : x - left, bottom - y, y - top) / width;
    const nearEdge = clamp((.18 - edge) / .12, 0, 1);
    drag.swing = Math.max(drag.swing, clamp((travel - .24) / .16, 0, 1),
      nearEdge * clamp((travel - .08) / .14, 0, 1));

    // Filter motion before remembering its recent peak. Slowing to lift
    // shouldn't erase the throw, but a long, slow drag stays slow.
    const rate = tau * Math.abs(dx) * 1000 / (width * elapsed);
    drag.velocity += (rate - drag.velocity) * (1 - Math.exp(-elapsed / 48));
    drag.peak = Math.max(drag.velocity, drag.peak * Math.exp(-elapsed / 320));
    drag.tip = x;
    drag.last = timeStamp;
  }

  // Keep the grab anchored to the starting position, even past the canvas edges.
  function trackPointer(event) {
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < (event.pointerType === 'touch' ? 6 : 3)) return;
    drag.moved = true;
    // Inside, a grid width is exactly one revolution. Ease in extra rotation
    // past either end, with no speed jump at the edge or drift on the way back.
    const { left, right, width } = drag.bounds;
    const beyond = event.clientX - clamp(event.clientX, left, right);
    const extra = .35 * beyond * Math.abs(beyond) / (.06 * width + Math.abs(beyond));
    phase = drag.phase + tau * (dx + extra) / width;
    measureSweep(event);
  }

  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const samples = event.getCoalescedEvents?.();
    if (samples?.length) {
      for (const sample of samples) trackPointer(sample);
    } else trackPointer(event);
    requestDraw();
  });

  canvas.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.id) return;
    // A fast swipe can cover the last stretch between pointermove and lift.
    trackPointer(event);
    const { moved, start, last, velocity, peak, swing, tip, from } = drag;
    drag = null;
    if (!moved && event.timeStamp - start < 300) return playPause();
    if (moved && !reducedMotion) {
      coastTime = normalCoast + .32 * swing;
      const launch = velocity + swing * (peak - velocity);
      const held = clamp((event.timeStamp - last - 45 - 65 * swing) / 105, 0, 1);
      speed = Math.sign(tip - from) * Math.min(launch, 14 + 6 * swing)
        * (1 - held) ** 2 * (1 + 2 * held);
      if (Math.abs(speed) > idleSpeed) direction = Math.sign(speed);
    }
    lastTime = event.timeStamp;
    requestDraw();
  });

  // Release the drag when the browser takes over for pinch zoom.
  function cancelDrag(event) {
    if (event.pointerId === drag?.id) interrupt();
  }
  canvas.addEventListener('pointercancel', cancelDrag);
  canvas.addEventListener('lostpointercapture', cancelDrag);

  function resume() {
    lastTime = 0;
    if (visible && !document.hidden) requestDraw();
    else {
      cancelAnimationFrame(frame);
      frame = null;
      drag = null;
      speed = targetSpeed();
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
  motion.addEventListener('change', requestDraw);
  updateAction();
  canvas.closest('figure').hidden = false;
  fit();
})();
