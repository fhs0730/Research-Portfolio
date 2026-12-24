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
    for (const f of faces) {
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
      if (it.atom) {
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
