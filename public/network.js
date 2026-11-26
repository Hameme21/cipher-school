const rackBlue = ['#6287f7', '#2c58d8', '#1c3fa8'];
const padEdge = ['#f6f8ff', '#cdd6ef', '#b6c4e1'];
const padTop = ['#ffffff', '#e9edf8', '#dce3f2'];
const devices = [
  { id: 'workstation', name: 'Workstation', x: 107, y: 145, depth: 49 },
  { id: 'firewall', name: 'Firewall', x: 302, y: 125, depth: 43 },
  { id: 'server', name: 'Web server', x: 496, y: 143, depth: 50 }
];

function polygon(ctx, points, color, stroke, width = 1) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function line(ctx, points, color, width) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function model(ctx, cx, cy) {
  const p = (x, y, z) => [cx + (x - y) * .86, cy + (x + y) * .405 - z];
  const face = (corners, color, stroke) => polygon(ctx, corners.map(v => p(...v)), color, stroke, .35);
  const edge = (corners, color, width) => line(ctx, corners.map(v => p(...v)), color, width);

  function box(x, y, z, w, d, h, [top, front, side]) {
    const r = x + w, b = y + d, t = z + h;
    face([[r,y,z],[r,b,z],[r,b,t],[r,y,t]], side);
    face([[x,b,z],[r,b,z],[r,b,t],[x,b,t]], front);
    face([[x,y,t],[r,y,t],[r,b,t],[x,b,t]], top);
  }

  // The clipped corners give each equipment plinth an actual bevel in projection.
  function plinth(w, d, z, h, colors) {
    const a = w / 2, b = d / 2, c = 5;
    const outline = [[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],
      [a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]];
    const corner = [colors[2], colors[2], colors[2], colors[1], colors[1], colors[1], colors[1], colors[2]];
    for (const index of [2,3,4,5]) {
      const first = outline[index], next = outline[(index+1) % outline.length];
      face([[...first,z],[...next,z],[...next,z+h],[...first,z+h]], corner[index]);
    }
    face(outline.map(([x,y]) => [x,y,z+h]), colors[0], '#c5cee0');
  }
  return { p, face, edge, box, plinth };
}

function laptop(m) {
  const { box, face, edge } = m;
  box(-34,-24,10,68,49,3.5,['#c0cee4','#8fa3c2','#778fae']);
  box(-32,-23,13.5,64,47,1.2,['#e3eaf6','#c0ccdf','#afbdd5']);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 10; col++) {
      box(-27 + col * 5.6,-13 + row * 4.2,15,4.7,3.1,.35,['#5d7397','#415b85','#415b85']);
    }
  }
  face([[-10,8,15],[10,8,15],[10,19,15],[-10,19,15]], '#c8d5e7', '#90a4c1');
  box(-25,-22,14,49,3,3,['#415674','#354966','#273647']);
  const cover = [[-35,-21,17],[35,-21,17],[35,-30,64],[-35,-30,64]];
  face([[35,-23,17],[35,-32,64],[35,-30,64],[35,-21,17]], '#445d82');
  face([[-35,-32,64],[35,-32,64],[35,-30,64],[-35,-30,64]], '#a7b9d0');
  face(cover, '#243b61', '#607c9f');
  const screen = (x,z) => [x,-21-((z-17)*9/47)+.55,z];
  face([screen(-32,21),screen(32,21),screen(32,60.5),screen(-32,60.5)], '#152f58');
  for (const [x, z, length, color] of [
    [-25,53,16,'#8aaeff'],[-25,47,8,'#eb9b62'],[-15,47,13,'#b9cfff'],
    [-21,41,19,'#97a9dc'],[-21,35,9,'#6cb5bd'],[-10,35,13,'#7197e3']
  ]) edge([screen(x,z),screen(x+length,z)], color, 1.65);
  edge([screen(-24,28),screen(-20,28)], '#eff5ff', 1.8);
  // Small captive mouse and a connected status light.
  box(36,-4,10,8,13,3,['#f8faff','#bcc8dc','#9aabc6']);
  edge([[39,-2,13.2],[39,2,13.2]], '#8ea0be', .9);
}

function firewall(m) {
  const { box, face } = m;
  box(-42,-14,10,84,29,4,['#69758d','#43526b','#303c57']);
  box(-38,-10,14,76,21,48,['#c95728','#aa4424','#973e24']);
  const colors = [
    ['#ffb075','#ed763f','#cc542a'], ['#ffa574','#f6864b','#d36432'],
    ['#ffbd8b','#f99858','#d7733e'], ['#ffac80','#ec8048','#cb5b33']
  ];
  for (let row = 0; row < 4; row++) {
    const boundaries = row % 2 ? [-38,-25,0,25,38] : [-38,-13,13,38];
    for (let col = 0; col < boundaries.length-1; col++) {
      const x = boundaries[col];
      box(x+.45,-11,14+row*12,boundaries[col+1]-x-.9,23,10.7,colors[(col+row)%4]);
    }
  }
  // A single raised shield marks the center of the appliance.
  face([[-7,12.4,44],[0,12.4,46],[7,12.4,44],[6,12.4,36],[0,12.4,30],[-6,12.4,36]], '#fff0d9');
  face([[-4,12.6,42],[0,12.6,43],[4,12.6,42],[3,12.6,37],[0,12.6,34],[-3,12.6,37]], '#dc723b');
}

function rack(m, x, y, width, depth, height) {
  const { box, face, edge } = m;
  const z = 10, front = y + depth, top = z + height;
  box(x-1,y-1,z,width+2,depth+2,3,['#4c6389','#334968','#223957']);
  box(x,y,z+3,width,depth,height-3,rackBlue);
  face([[x+2,front+.15,z+6],[x+width-2,front+.15,z+6],
    [x+width-2,front+.15,top-3],[x+2,front+.15,top-3]], '#183c90');
  for (let level = 0; z+19+level*10 < top; level++) {
    const pos = z+8+level*10;
    box(x+3,front,pos,width-6,1.5,8,['#7a9aef','#315cb7','#274995']);
    edge([[x+5,front+1.7,pos+5],[x+width*.52,front+1.7,pos+5]], '#183e89', 1.7);
    edge([[x+width-10,front+1.8,pos+4],[x+width-9,front+1.8,pos+4]], '#a8ddcc', 1.7);
    edge([[x+width-7,front+1.8,pos+4],[x+width-6,front+1.8,pos+4]], '#f4b57c', 1.7);
  }
  for (let i = 0; i < 6; i++) {
    edge([[x+width+0.1,y+4+i*3.4,z+height*.29],[x+width+0.1,y+4+i*3.4,top-8]], '#294c9e', .8);
  }
  face([[x+4,y+4,top+.1],[x+width-4,y+4,top+.1],[x+width-4,y+depth-4,top+.1],[x+4,y+depth-4,top+.1]], '#5881ec', '#7399fd');
  for (let n=0;n<5;n++) edge([[x+8+n*3.8,y+8,top+.2],[x+8+n*3.8,y+depth-8,top+.2]], '#4466c0', 1.15);
}

function drawDevice(ctx, device) {
  const { id, x, y } = device;
  ctx.save();
  ctx.translate(x+3,y+10);
  ctx.scale(1,.34);
  const shadow = ctx.createRadialGradient(0,0,5,0,0,103);
  shadow.addColorStop(0,'rgba(44,61,110,.27)');
  shadow.addColorStop(.68,'rgba(60,77,126,.13)');
  shadow.addColorStop(1,'rgba(80,95,133,0)');
  ctx.fillStyle = shadow;
  ctx.fillRect(-104,-104,208,208);
  ctx.restore();
  const m = model(ctx,x,y);
  const w = id==='firewall' ? 100 : 108;
  const d = id==='firewall' ? 73 : 88;
  m.plinth(w-2,d-2,-2,3,['#536d9e','#9eaed0','#8fa1c4']);
  m.plinth(w,d,1,4,padEdge);
  m.plinth(w+1,d+1,5,5,padTop);
  if (id==='workstation') laptop(m);
  if (id==='firewall') firewall(m);
  if (id==='server') {
    rack(m,-27,-21,29,33,80);
    rack(m,7,-18,29,36,64);
  }
}

const conduits = [
  [[118,144],[162,165],[250,124],[273,135],[302,122]],
  [[310,123],[357,145],[397,126],[451,151],[494,131]]
];

function drawPacket(ctx, path, fraction) {
  const lengths = path.slice(1).map((point, i) => Math.hypot(point[0]-path[i][0],point[1]-path[i][1]));
  let distance = lengths.reduce((a,b) => a+b,0)*fraction;
  for (let i=0;i<lengths.length;i++) {
    if (distance <= lengths[i]) {
      const t = distance/lengths[i];
      const x = path[i][0]+(path[i+1][0]-path[i][0])*t;
      const y = path[i][1]+(path[i+1][1]-path[i][1])*t;
      ctx.beginPath(); ctx.arc(x,y,3.1,0,Math.PI*2);
      ctx.fillStyle = '#f8fbff'; ctx.fill();
      ctx.strokeStyle = '#4574ef'; ctx.lineWidth = 1.4; ctx.stroke();
      break;
    }
    distance -= lengths[i];
  }
}

export function renderNetwork(container,{ onSelect, selected='workstation' }={}) {
  const root = document.createElement('div');
  root.style.cssText = 'position:relative;width:100%;height:100%;min-width:0;overflow:hidden;isolation:isolate;background-color:#f6f8fc;background-image:radial-gradient(circle,#c4cde0 .85px,transparent 1px);background-size:16px 16px;';
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%;';
  canvas.setAttribute('aria-hidden','true');
  root.append(canvas);
  container.append(root);
  const ctx = canvas.getContext('2d');
  const layer = document.createElement('canvas');
  const layerCtx = layer.getContext('2d');
  const buttons = new Map();
  let width = 0, height = 0, scale = 1, ox = 0, oy = 0, magnification = 1, frame = 0, visible = true;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function setSelected(id) {
    if (!devices.some(item => item.id === id)) return;
    selected = id;
    for (const [key,button] of buttons) {
      const active = key===id;
      button.setAttribute('aria-pressed',String(active));
      button.style.background = active ? '#eaf0ff' : '#ffffff';
      button.style.color = active ? '#254dca' : '#35405c';
      button.style.borderColor = active ? '#7995ea' : '#bfc9dc';
      button.firstChild.style.background = active ? '#4166db' : '#a0aec8';
    }
  }

  function pick(id) { setSelected(id); onSelect?.(id); }
  for (const device of devices) {
    const button = document.createElement('button');
    button.type = 'button';
    button.style.cssText = 'position:absolute;transform:translate(-50%,-50%);z-index:1;font:600 12px/1.1 ui-monospace,Consolas,monospace;display:inline-flex;align-items:center;gap:6px;border:1px solid;border-radius:5px;padding:6px 8px;white-space:nowrap;cursor:pointer;box-shadow:0 2px 4px rgba(36,53,97,.07);';
    const indicator = document.createElement('span');
    indicator.style.cssText = 'width:5px;height:5px;border-radius:50%;';
    button.append(indicator,device.name);
    button.addEventListener('click',() => pick(device.id));
    buttons.set(device.id,button);
    root.append(button);
  }
  setSelected(selected);

  function hit(event) {
    const rect = canvas.getBoundingClientRect();
    const mx = (event.clientX-rect.left-ox)/scale;
    const my = (event.clientY-rect.top-oy)/scale;
    return devices.find(d => Math.abs(mx-d.x)<78 && my>d.y-(d.id==='server'?100:80) && my<d.y+31);
  }
  canvas.addEventListener('pointermove',event => { canvas.style.cursor = hit(event) ? 'pointer':'default'; });
  canvas.addEventListener('click',event => { const device = hit(event); if (device) pick(device.id); });

  function paint(time=0) {
    if (!width || !height) return;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(canvas.width/width*scale,0,0,canvas.height/height*scale,canvas.width/width*ox,canvas.height/height*oy);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const [index,path] of conduits.entries()) {
      line(ctx,path,'#c4cfe8',6.4);
      line(ctx,path,'#f4f7ff',4.4);
      line(ctx,path,'#507ceb',2.5);
      drawPacket(ctx,path,(time/3400+index*.32)%1);
    }
    ctx.setTransform(1,0,0,1,0,0);
    ctx.drawImage(layer,0,0);
  }

  function resize() {
    const rect = root.getBoundingClientRect();
    width = rect.width; height = rect.height;
    if (!width || !height) return;
    const dpr = Math.min(window.devicePixelRatio || 1,2);
    canvas.width = layer.width = Math.round(width*dpr);
    canvas.height = layer.height = Math.round(height*dpr);
    scale = Math.min(width/605,height/238)*magnification;
    ox = (width-600*scale)/2;
    oy = (height-210*scale)/2;
    layerCtx.setTransform(canvas.width/width*scale,0,0,canvas.height/height*scale,canvas.width/width*ox,canvas.height/height*oy);
    layerCtx.lineJoin = 'round'; layerCtx.lineCap = 'round';
    for (const d of devices) {
      drawDevice(layerCtx,d);
      const button = buttons.get(d.id);
      const labelY = d.y+d.depth+14;
      line(layerCtx,[[d.x,d.y+d.depth-11],[d.x,labelY]],'#aab8d0',1);
      button.style.left = (ox+d.x*scale)+'px';
      button.style.top = (oy+labelY*scale)+'px';
      button.style.fontSize = width < 400 ? '11px' : '12px';
    }
    paint(performance.now());
  }

  function tick(time) { paint(time); frame=requestAnimationFrame(tick); }
  function refresh() {
    cancelAnimationFrame(frame);
    if (visible && !motion.matches && !document.hidden) frame = requestAnimationFrame(tick);
    else paint(1730);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  const visibility = new IntersectionObserver(([entry]) => { visible=entry.isIntersecting; refresh(); });
  visibility.observe(root);
  document.addEventListener('visibilitychange',refresh);
  motion.addEventListener('change',refresh);
  resize(); refresh();

  return {
    setSelected,
    zoom(delta) { magnification=Math.max(.7,Math.min(1.6,magnification+Number(delta || 0))); resize(); },
    reset() { magnification=1; resize(); },
    destroy() {
      cancelAnimationFrame(frame);
      observer.disconnect(); visibility.disconnect();
      motion.removeEventListener('change',refresh);
      document.removeEventListener('visibilitychange',refresh);
      root.remove();
    }
  };
}
