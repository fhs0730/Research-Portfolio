// Copy buttons for BibTeX entries
for (const pre of document.querySelectorAll('details pre')) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Copy BibTeX';
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(pre.textContent);
      button.textContent = 'Copied';
    } catch {
      getSelection().selectAllChildren(pre);
      button.textContent = 'Selected, press Ctrl+C';
    }
    setTimeout(() => { button.textContent = 'Copy BibTeX'; }, 2000);
  });
  pre.after(button);
}

// Rotatable cubic perovskite: B atoms on cube corners, X midway between them, A at the centre
{
  const canvas = document.getElementById('crystal');
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const light = [-0.45, 0.75, 0.5];
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

  const atoms = [{ p: [0, 0, 0], r: 0.27, kind: 'A' }];
  const faces = [];
  const seen = new Set();
  for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) {
    const b = [x, y, z];
    atoms.push({ p: b, r: 0.1, kind: 'B' });
    const tip = (axis, sign) => b.map((v, i) => v + axes[axis][i] * sign * 0.5);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const n = [sx, sy, sz].map(v => v / Math.sqrt(3));
      faces.push({ pts: [tip(0, sx), tip(1, sy), tip(2, sz)], n });
    }
    for (const axis of [0, 1, 2]) for (const sign of [-1, 1]) {
      const p = tip(axis, sign);
      if (!seen.has(p.join())) { seen.add(p.join()); atoms.push({ p, r: 0.085, kind: 'X' }); }
    }
  }

  // Graph view: link every pair of atoms closer than the A-X distance
  const links = [];
  atoms.forEach((a, i) => atoms.slice(i + 1).forEach(b => {
    const d = Math.hypot(...a.p.map((v, n) => v - b.p[n]));
    if (d < 0.72) links.push({ from: b.p, to: a.p, center: a.kind === 'A', offset: links.length * 0.37 % 1 });
  }));
  let view = 'crystal', clock = 0.5;

  const colors = { A: ['#f3cf8d', '#b97518'], B: ['#6d7f79', '#1d2b27'], X: ['#a9e0d0', '#2a7f6b'] };
  let yaw = 0.42, pitch = 0.3, width = 0, height = 0, drag = null, visible = true, frame = 0, last = 0;

  const rotate = ([x, y, z]) => {
    const x1 = x * Math.cos(yaw) + z * Math.sin(yaw);
    const z1 = z * Math.cos(yaw) - x * Math.sin(yaw);
    return [x1, y * Math.cos(pitch) - z1 * Math.sin(pitch), y * Math.sin(pitch) + z1 * Math.cos(pitch)];
  };

  function draw() {
    const scale = Math.min(width, height) / 2.75;
    const project = p => {
      const k = scale * 6 / (6 - p[2]);
      return [width / 2 + p[0] * k, height / 2 - p[1] * k, k];
    };
    ctx.clearRect(0, 0, width, height);

    const items = [];
    if (view === 'graph') for (const l of links) {
      const a = rotate(l.from), b = rotate(l.to);
      items.push({ z: (a[2] + b[2]) / 2 - 0.05, link: l, line: [project(a), project(b)] });
      const t = (clock + l.offset) % 1;
      const m = a.map((v, n) => v + (b[n] - v) * t);
      if (l.center || l.offset < 0.3) items.push({ z: m[2] + 0.01, pulse: project(m) });
    }
    else for (const f of faces) {
      const pts = f.pts.map(rotate);
      const n = rotate(f.n);
      items.push({ z: (pts[0][2] + pts[1][2] + pts[2][2]) / 3, pts: pts.map(project), n });
    }
    for (const a of atoms) {
      const p = rotate(a.p);
      items.push({ z: p[2] + (a.kind === 'X' ? 0.05 : 0), atom: a, at: project(p) });
    }
    items.sort((a, b) => a.z - b.z);

    for (const it of items) {
      if (it.link) {
        ctx.strokeStyle = it.link.center ? 'hsl(36 70% 50% / 0.9)' : 'hsl(166 40% 45% / 0.45)';
        ctx.lineWidth = it.link.center ? 2.5 : 1.25;
        ctx.beginPath();
        ctx.moveTo(it.line[0][0], it.line[0][1]);
        ctx.lineTo(it.line[1][0], it.line[1][1]);
        ctx.stroke();
      } else if (it.pulse) {
        ctx.fillStyle = '#d9962f';
        ctx.beginPath();
        ctx.arc(it.pulse[0], it.pulse[1], it.pulse[2] * 0.026, 0, Math.PI * 2);
        ctx.fill();
      } else if (it.atom) {
        const [x, y, k] = it.at;
        const r = it.atom.r * k;
        const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
        g.addColorStop(0, colors[it.atom.kind][0]);
        g.addColorStop(1, colors[it.atom.kind][1]);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const lit = Math.max(0, it.n[0] * light[0] + it.n[1] * light[1] + it.n[2] * light[2]);
        ctx.fillStyle = `hsl(166 ${45 - lit * 8}% ${27 + lit * 32}% / 0.5)`;
        ctx.strokeStyle = 'hsl(166 50% 20% / 0.45)';
        ctx.lineWidth = 1;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        it.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Label the central A atom, the front-most B atom and one X atom on the open top edge
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [kind, text] of [['A', 'Ra'], ['B', 'Fe'], ['X', 'X']]) {
      const front = items.filter(i => i.atom?.kind === kind && (kind !== 'X' || i.atom.p.join() === '0.5,1,0.5')).pop();
      const [x, y, k] = front.at;
      ctx.font = `600 ${Math.max(13, front.atom.r * k * (kind === 'A' ? 0.75 : 1))}px "Source Sans 3", sans-serif`;
      ctx.fillStyle = kind === 'A' ? '#2b1a02' : '#fff';
      ctx.fillText(text, x, y);
    }
  }

  function tick(now) {
    frame = 0;
    if (!visible || still.matches) return;
    if (!drag) yaw += Math.min(now - last, 50) * 0.00012;
    clock = (clock + Math.min(now - last, 50) * 0.0004) % 1;
    last = now;
    draw();
    frame = requestAnimationFrame(tick);
  }
  const start = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };

  const sizeWatcher = new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  });
  sizeWatcher.observe(canvas);

  const viewWatcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
  });
  viewWatcher.observe(canvas);
  still.addEventListener('change', start);

  const buttons = document.querySelectorAll('[data-view]');
  for (const button of buttons) button.addEventListener('click', () => {
    view = button.dataset.view;
    for (const b of buttons) b.setAttribute('aria-pressed', b === button);
    for (const c of document.querySelectorAll('[data-caption]')) c.hidden = c.dataset.caption !== view;
    draw();
  });

  canvas.addEventListener('pointerdown', e => {
    drag = [e.clientX, e.clientY];
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    yaw += (e.clientX - drag[0]) * 0.008;
    pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - drag[1]) * 0.008));
    drag = [e.clientX, e.clientY];
    draw();
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { drag = null; });
}

// Screening: 5,665 dots, dimmed step by step to 894, 10 and 2
{
  const canvas = document.getElementById('screening');
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const buttons = [...document.querySelectorAll('.steps button')];
  const total = 5665;
  // Positions (as fractions of the field) of the ten finalists; the first two are the final pair
  const finalists = [[0.3, 0.36], [0.68, 0.62], [0.12, 0.2], [0.5, 0.14], [0.86, 0.24], [0.56, 0.42], [0.16, 0.66], [0.4, 0.8], [0.9, 0.82], [0.8, 0.44]];
  const names = ['CsVF\u2083', 'TlVF\u2083'];
  const tints = ['#6fbfa9', '#9fe0cc', '#ffffff', '#f0b95a'];
  let step = 3, width = 0, height = 0, cell = 1, groups = [], levels = [0.12, 0.12, 0.12, 1], frame = 0, timer = 0;

  function layout() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    let cols = Math.ceil(Math.sqrt(total * width / height));
    while (Math.ceil(total / cols) * width / cols > height) cols++;
    cell = width / cols;
    const rows = Math.ceil(total / cols);
    const top = (height - rows * cell) / 2;

    // rank = last step a dot survives; a fixed seed keeps the picture the same on every visit
    const rank = new Uint8Array(total);
    finalists.forEach(([x, y], i) => { rank[Math.floor(y * rows) * cols + Math.floor(x * cols)] = i < 2 ? 3 : 2; });
    let seed = 7, left = 884;
    while (left) {
      seed = (seed * 48271) % 2147483647;
      const i = seed % total;
      if (!rank[i]) { rank[i] = 1; left--; }
    }
    groups = [[], [], [], []];
    rank.forEach((r, i) => groups[r].push([(i % cols + 0.5) * cell, top + (Math.floor(i / cols) + 0.5) * cell]));
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    groups.forEach((dots, r) => {
      const grow = r >= 2 ? 1 + Math.max(0, step - 1) * (r >= step ? 0.9 : 0) : 1;
      const radius = cell * 0.34 * grow;
      ctx.globalAlpha = levels[r];
      ctx.fillStyle = r >= step ? tints[step] : tints[0];
      ctx.beginPath();
      for (const [x, y] of dots) { ctx.moveTo(x + radius, y); ctx.arc(x, y, radius, 0, Math.PI * 2); }
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (step === 3) {
      ctx.font = '600 20px "Source Sans 3", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      groups[3].forEach(([x, y], i) => {
        const w = ctx.measureText(names[i]).width;
        ctx.fillStyle = '#0a2e27';
        ctx.fillRect(x + cell + 6, y - 15, w + 14, 30);
        ctx.fillStyle = tints[3];
        ctx.fillText(names[i], x + cell + 13, y);
      });
    }
  }

  function show(next) {
    step = next;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === step));
    const from = levels.slice();
    const to = levels.map((_, r) => (r >= step ? 1 : 0.12));
    cancelAnimationFrame(frame);
    if (still.matches) { levels = to; draw(); return; }
    const begin = performance.now();
    const fade = now => {
      const t = Math.min(1, Math.max(0, now - begin) / 600);
      levels = from.map((v, i) => v + (to[i] - v) * t);
      draw();
      if (t < 1) frame = requestAnimationFrame(fade);
    };
    frame = requestAnimationFrame(fade);
  }

  buttons.forEach((b, i) => b.addEventListener('click', () => { clearTimeout(timer); show(i); }));
  const sizeWatcher = new ResizeObserver(layout);
  sizeWatcher.observe(canvas);

  // Play the four steps once, the first time the field is on screen
  const playWatcher = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    playWatcher.disconnect();
    if (still.matches) return;
    const play = i => { show(i); if (i < 3) timer = setTimeout(play, 1700, i + 1); };
    play(0);
  }, { threshold: 0.5 });
  playWatcher.observe(canvas);
}
