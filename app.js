const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const baht = (n) => '฿' + Number(n).toLocaleString('th-TH', { maximumFractionDigits: 2 });
const img = (p) => p.imageFileId ? `<img src="https://drive.google.com/thumbnail?id=${esc(p.imageFileId)}&sz=w800" alt="">` : '';
let tab = 'home', range = 'today', products = [], pct = 0, messageTimer, scanner;
let cart = JSON.parse(localStorage.getItem('cart') || 'null') || newCart();
function newCart() { return { saleId: crypto.randomUUID(), items: [], pending: null }; }
function badge() {
  const b = document.querySelector('nav [data-tab="sell"]');
  cart.items.length ? b.dataset.count = cart.items.length : delete b.dataset.count;
}
function saveCart() { localStorage.setItem('cart', JSON.stringify(cart)); badge(); }
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function enter() {
  if (calm()) return;
  [...$('content').children].forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }],
    { duration: 300, delay: Math.min(i, 8) * 50, easing: 'ease-out', fill: 'backwards' }));
}
function countUp() {
  $('content').querySelectorAll('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count), start = performance.now();
    const step = (t) => {
      const k = calm() ? 1 : Math.min(1, Math.max(0, t - start) / 600);
      el.textContent = baht(k < 1 ? Math.round(end * (1 - (1 - k) ** 3)) : end);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
function celebrate(total) {
  const el = document.body.appendChild(document.createElement('div'));
  el.className = 'success';
  el.innerHTML = `<svg viewBox="0 0 52 52" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"><circle cx="26" cy="26" r="23"/><path d="M14 27l8 8 16-17"/></svg>ขายสำเร็จ ${baht(total)}`;
  el.onclick = () => el.remove();
  setTimeout(() => el.remove(), 1600);
  navigator.vibrate?.(80);
}

function showMessage(text) {
  ($('sheet').open ? $('sheet') : document.body).append($('message'));
  $('message').textContent = text;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { $('message').textContent = ''; }, 5000);
}
async function api(action, data = {}) {
  const offline = (text) => Object.assign(new Error(text), { network: true });
  if (!navigator.onLine) throw offline('ออฟไลน์อยู่ ตะกร้ายังเก็บไว้');
  let result;
  try {
    const res = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...data, action, token: localStorage.getItem('token') }) });
    result = await res.json();
  } catch { throw offline('เชื่อมต่อไม่ได้ ลองอีกครั้ง'); }
  if (!result.ok) {
    if (result.code === 'AUTH') showLogin();
    throw new Error(result.error);
  }
  return result;
}
// กันกดซ้ำ และแสดง error ที่เดียว
let busy = false;
async function run(fn) {
  if (busy) return;
  busy = true;
  document.body.classList.add('busy');
  try { await fn(); } catch (e) { showMessage(e.message); }
  busy = false;
  document.body.classList.remove('busy');
}
async function load() { ({ products, pct } = await api('products')); }

function closeSheet() {
  if (scanner) { const s = scanner; scanner = null; s.stop().catch(() => {}); }
  $('sheet').close();
}
function sheet(html, onSubmit) {
  document.body.append($('message'));
  $('sheet').innerHTML = `<form>${html}<button type="button" class="link" data-close>ปิด</button></form>`;
  $('sheet').querySelector('[data-close]').onclick = closeSheet;
  $('sheet').querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    run(() => onSubmit(new FormData(e.target), e.submitter));
  };
  if (!$('sheet').open) $('sheet').showModal();
}
const field = (label, name, value = '', type = 'number', extra = 'required min="0" step="any"') =>
  `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
function on(selector, fn) {
  $('content').querySelectorAll(selector).forEach((el) => { el.onclick = () => fn(el.dataset); });
}

/* หน้าแรก */
async function home() {
  const data = await api('report', { range });
  if (tab !== 'home') return;
  const good = data.sales.filter((s) => s.status === 'ok');
  const sum = (list, key) => list.reduce((a, s) => a + Number(s[key]), 0);
  const stats = (list, days) => {
    const net = sum(list, 'netTotal'), fee = days.reduce((a, d) => a + (data.fees[d] || 0), 0);
    return [['ยอดขาย', net], ['ยอดที่ลด', sum(list, 'discount')], ['ค่าล็อก', fee], ['ยอดสรุป', net - fee], ['กำไรสุทธิ', net - sum(list, 'costTotal') - fee]]
      .map(([k, v]) => `<div class="row"><span>${k}</span><b data-count="${v}">${baht(v)}</b></div>`).join('');
  };
  const names = { today: 'วันนี้', yesterday: 'เมื่อวาน', week: '7 วัน', month: 'เดือนนี้' };
  $('content').innerHTML = `<div class="chips">${Object.entries(names).map(([k, v]) => `<button data-range="${k}" class="${k === range ? '' : 'alt'}">${v}</button>`).join('')}</div>
    <div class="card">${stats(good, data.days)}</div><h2>รายวัน</h2>
    ${data.days.map((d) => `<details class="card"><summary>${d}</summary>${stats(good.filter((s) => s.createdAt.startsWith(d)), [d])}<button class="alt" data-fee="${d}">กรอกค่าล็อก</button></details>`).join('')}
    <h2>รายการขาย</h2>${data.sales.map((s) => `<div class="card ${s.status}"><div class="row"><span>${s.createdAt.slice(5, 16)} ${s.payMethod === 'cash' ? 'เงินสด' : 'โอน'}</span><b>${baht(s.netTotal)}</b></div>
    ${s.items.map((i) => `<div>${esc(i.name)} × ${i.qty}</div>`).join('')}${s.status === 'ok' ? `<button class="alt" data-void="${esc(s.saleId)}">ยกเลิกบิล</button>` : 'ยกเลิกแล้ว'}</div>`).join('') || '<p>ยังไม่มีรายการ</p>'}`;
  countUp();
  on('[data-range]', (d) => run(() => { range = d.range; return home(); }));
  on('[data-fee]', (d) => sheet(`<h2>ค่าล็อก ${d.fee}</h2>${field('บาท', 'v', data.fees[d.fee] ?? '')}<button>บันทึก</button>`,
    async (f) => { await api('fee', { date: d.fee, lockFee: f.get('v') }); closeSheet(); await home(); }));
  on('[data-void]', (d) => confirm('ยกเลิกบิลนี้และคืนสต็อก?') && run(async () => { await api('voidSale', { saleId: d.void }); await home(); }));
}

/* ขาย */
function addItem(item, at = cart.items.length) { cart.items.splice(at, 1, item); saveCart(); closeSheet(); sell();
  if (!calm()) $('content').querySelectorAll(':scope > .card')[at]?.animate([{ transform: 'translateX(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 350, easing: 'ease-out' });
  countUp();
}
function pick(p, at) {
  const inCart = cart.items.filter((i, n) => i.id === p.id && n !== at).reduce((a, i) => a + i.qty, 0);
  const left = p.stock - inCart;
  sheet(`${img(p)}<h2>${esc(p.name)}</h2><p>${baht(p.price)} เหลือ ${left}</p>
    ${left > 0 ? field('จำนวน', 'qty', cart.items[at]?.qty ?? 1, 'number', `required min="1" max="${left}"`) + field('ราคารวมที่ลด (เว้นว่างถ้าขายเต็ม)', 'total', '', 'number', 'min="0" step="any"') + '<button>ใส่ตะกร้า</button>' : '<p>สินค้าหมด</p>'}`,
  (f) => {
    const qty = Number(f.get('qty')), total = f.get('total') === '' ? null : Number(f.get('total'));
    if (total > qty * p.price) throw new Error('ราคาลดต้องไม่เกินราคาเต็ม');
    addItem({ id: p.id, name: p.name, price: Number(p.price), qty, total }, at);
  });
}
function byCode(code) {
  const p = products.find((x) => x.id === code.trim().toUpperCase() && x.type === 'model');
  if (!p) return showMessage('ไม่พบรหัสนี้');
  pick(p);
}
function scan() {
  sheet(`<div id="reader"></div>${field('หรือพิมพ์รหัส', 'code', '', 'text', '')}<button>ค้นหา</button>`,
    (f) => { const code = f.get('code'); closeSheet(); byCode(code); });
  scanner = new Html5Qrcode('reader');
  scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: 220 }, (text) => {
    if (!scanner) return;
    closeSheet();
    byCode(text);
  }).catch(() => showMessage('เปิดกล้องไม่ได้ ให้พิมพ์รหัสแทน'));
}
function sell() {
  const lines = cart.items.map((i) => ({ full: i.id === 'ACC' ? i.total : i.qty * i.price, net: i.total ?? i.qty * i.price }));
  const full = lines.reduce((a, l) => a + l.full, 0), net = lines.reduce((a, l) => a + l.net, 0);
  const locked = cart.pending;
  $('content').innerHTML = `${locked ? '<p class="card">บิลนี้ยังไม่รู้ผล กดส่งอีกครั้ง ระบบจะไม่บันทึกซ้ำ</p>' : '<div class="chips"><button id="scan">สแกนโมเดล</button><button id="poster">โปสเตอร์</button><button id="acc">ของจุกจิก</button></div>'}
    ${cart.items.map((i, n) => `<div class="card"><div class="row"><span>${esc(i.name)} × ${i.qty}</span><b>${baht(lines[n].net)}</b></div>${locked ? '' : `<div class="chips">${i.id === 'ACC' ? '' : `<button class="alt" data-edit="${n}">แก้จำนวน</button>`}<button class="alt" data-del="${n}">ลบ</button></div>`}</div>`).join('')}
    ${cart.items.length ? `<div class="card"><div class="row"><span>ราคาเต็ม</span>${baht(full)}</div><div class="row"><span>ส่วนลด</span>${baht(full - net)}</div><div class="row"><span>ยอดสุทธิ</span><b data-count="${net}">${baht(net)}</b></div></div>
    <div class="chips">${locked ? `<button data-pay="${locked}">ส่งอีกครั้ง</button>` : '<button data-pay="cash">ขาย: เงินสด</button><button data-pay="transfer">ขาย: โอน</button>'}</div>` : '<p>ตะกร้าว่าง</p>'}`;
  if (!locked) {
    $('scan').onclick = scan;
    $('poster').onclick = () => {
      sheet(`<h2>เลือกโปสเตอร์</h2>${products.filter((p) => p.type === 'poster').map((p) => `<button type="button" data-id="${esc(p.id)}">${esc(p.name)} ${baht(p.price)}</button>`).join('')}`, () => {});
      $('sheet').querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => pick(products.find((p) => p.id === b.dataset.id)); });
    };
    $('acc').onclick = () => sheet(`<h2>ของจุกจิก</h2>${field('ยอดที่ขายได้ (บาท)', 'v', '', 'number', 'required min="1" step="any"')}<button>ใส่ตะกร้า</button>`,
      (f) => addItem({ id: 'ACC', name: 'ของจุกจิก', qty: 1, total: Number(f.get('v')) }));
  }
  on('[data-del]', (d) => run(async () => {
    const card = $('content').querySelectorAll(':scope > .card')[d.del];
    if (!calm()) await card.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(-100%)' }], { duration: 250, fill: 'forwards' }).finished;
    cart.items.splice(d.del, 1);
    saveCart();
    if (tab === 'sell') sell();
  }));
  on('[data-edit]', (d) => {
    const item = cart.items[d.edit], p = products.find((x) => x.id === item.id);
    if (p) pick(p, Number(d.edit));
  });
  on('[data-pay]', (d) => confirm(`ยืนยันการขาย ${baht(net)} (${d.pay === 'cash' ? 'เงินสด' : 'โอน'})?`) && run(async () => {
    cart.pending = d.pay;
    saveCart();
    try { await api('sale', { saleId: cart.saleId, payMethod: d.pay, items: cart.items }); }
    catch (e) {
      if (!e.network) { cart.pending = null; saveCart(); }
      sell();
      throw e;
    }
    cart = newCart();
    saveCart();
    celebrate(net);
    sell();
    await load();
  }));
}

/* คลังสินค้า */
function stock() {
  $('content').innerHTML = `<div class="chips"><button id="add">เพิ่มสินค้า</button><button id="settings" class="alt">ทุนของจุกจิก ${pct}%</button></div><input id="q" placeholder="ค้นหาชื่อหรือรหัส"><div id="list"></div>`;
  const list = () => {
    const q = $('q').value.toLowerCase();
    $('list').innerHTML = products.filter((p) => (p.name + p.id).toLowerCase().includes(q)).map((p) => `<button class="card item" data-id="${esc(p.id)}"><span class="pic">${img(p)}</span><span class="stock${p.stock <= 0 ? ' out' : p.stock <= 2 ? ' low' : ''}">${p.stock > 0 ? `เหลือ ${p.stock}` : 'หมด'}</span><span class="name">${esc(p.name)}</span><small>${esc(p.id)}</small><b>${baht(p.price)}</b></button>`).join('');
    on('[data-id]', (d) => detail(products.find((p) => p.id === d.id)));
  };
  $('q').oninput = list;
  list();
  $('add').onclick = () => edit({});
  $('settings').onclick = () => sheet(`${field('ทุนของจุกจิก (% ของยอดขาย)', 'v', pct)}<button>บันทึก</button>`,
    async (f) => { await api('setPct', { pct: f.get('v') }); await refreshStock(); });
}
async function refreshStock() { closeSheet(); await load(); if (tab === 'stock') stock(); }
function edit(p) {
  sheet(`<label>ประเภท<select name="type"><option value="model">โมเดล</option><option value="poster" ${p.type === 'poster' ? 'selected' : ''}>โปสเตอร์</option></select></label>
    ${field('ชื่อ', 'name', p.name, 'text', 'required')}${field('ทุนต่อชิ้น', 'cost', p.cost)}${field('ราคาขาย', 'price', p.price)}${field('จำนวน', 'stock', p.stock, 'number', 'required min="0"')}
    <label>รูป<input name="photo" type="file" accept="image/*"></label><button>บันทึก</button>`,
  async (f) => {
    const file = f.get('photo');
    f.delete('photo');
    await api('saveProduct', { product: { ...Object.fromEntries(f), id: p.id }, image: file.size ? await shrink(file) : null });
    await refreshStock();
  });
}
async function shrink(file) {
  const image = new Image();
  image.src = URL.createObjectURL(file);
  await image.decode();
  const k = Math.min(1, 800 / Math.max(image.width, image.height));
  const c = document.createElement('canvas');
  c.width = image.width * k;
  c.height = image.height * k;
  c.getContext('2d').drawImage(image, 0, 0, c.width, c.height);
  URL.revokeObjectURL(image.src);
  return c.toDataURL('image/jpeg', 0.8).split(',')[1];
}
function detail(p) {
  sheet(`${img(p)}<h2>${esc(p.name)}</h2><p>${esc(p.id)} ทุน ${baht(p.cost)} ขาย ${baht(p.price)} เหลือ ${p.stock}</p>
    <button value="edit">แก้ไข</button><button value="receive">รับของเพิ่ม</button>${p.type === 'model' ? '<button value="qr">พิมพ์ QR</button>' : ''}<button value="hide" class="alt">ลบสินค้า</button>`,
  async (f, button) => {
    if (button.value === 'edit') edit(p);
    if (button.value === 'receive') sheet(`${field('จำนวนที่รับ', 'qty', 1, 'number', 'required min="1"')}${field('ทุนต่อชิ้นรอบนี้', 'cost', p.cost)}<button>บันทึก</button>`,
      async (d) => { await api('receive', { id: p.id, qty: d.get('qty'), cost: d.get('cost') }); await refreshStock(); });
    if (button.value === 'qr') sheet(`${field('จำนวนดวง', 'n', p.stock || 1, 'number', 'required min="1" max="100"')}<button>พิมพ์</button>`, (d) => printQr(p, Number(d.get('n'))));
    if (button.value === 'hide' && confirm('ลบสินค้านี้?')) { await api('hide', { id: p.id }); await refreshStock(); }
  });
}
function printQr(p, n) {
  $('print').innerHTML = '';
  for (let i = 0; i < n; i++) {
    const box = $('print').appendChild(document.createElement('div'));
    new QRCode(box, { text: p.id, width: 110, height: 110 });
    box.append(`${p.id} ${p.name.slice(0, 18)}`);
  }
  closeSheet();
  setTimeout(() => window.print(), 300);
}

/* โครงแอป */
function show(name) {
  tab = name;
  document.querySelectorAll('nav button').forEach((b) => b.toggleAttribute('aria-current', b.dataset.tab === name));
  $('title').textContent = { home: 'หน้าแรก', sell: 'ขาย', stock: 'คลังสินค้า' }[name];
  $('content').innerHTML = '<div class="skeleton"></div>'.repeat(3);
  if (name === 'home') return run(async () => { await home(); enter(); });
  ({ sell, stock })[name]();
  enter();
}
function showLogin() {
  localStorage.removeItem('token');
  if ($('sheet').open) closeSheet();
  $('app').hidden = true;
  $('login').hidden = false;
}
async function showApp() {
  $('login').hidden = true;
  $('app').hidden = false;
  await run(load);
  badge();
  show('home');
}
$('loginForm').onsubmit = (e) => {
  e.preventDefault();
  run(async () => {
    let token;
    try { ({ token } = await api('login', { pin: $('pin').value })); }
    catch (error) {
      if (!calm()) $('pin').animate({ transform: ['none', 'translateX(-12px)', 'translateX(12px)', 'translateX(-8px)', 'none'] }, 350);
      throw error;
    }
    localStorage.setItem('token', token);
    $('pin').value = '';
    setTimeout(showApp);
  });
};
$('logout').onclick = async () => { try { await api('logout'); } catch {} showLogin(); };
document.querySelectorAll('nav button').forEach((b) => { b.onclick = () => show(b.dataset.tab); });
$('sheet').addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(); });
window.addEventListener('offline', () => showMessage('ออฟไลน์อยู่ ยังขายไม่ได้ ตะกร้าเก็บไว้ให้'));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
localStorage.getItem('token') ? showApp() : showLogin();
