// เอฟเฟกต์ตกแต่งล้วน ๆ ไม่ยุ่งกับการขายหรือข้อมูล
(() => {
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  addEventListener('load', () => setTimeout(() => document.getElementById('splash').classList.add('done'), 500));

  // คลื่นตอนแตะปุ่ม
  addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled || still()) return;
    const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height), dot = document.createElement('span');
    dot.className = 'ripple';
    dot.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
    b.append(dot);
    setTimeout(() => dot.remove(), 600);
  });

  // เลื่อนหน้าตามทิศของแท็บ
  const tabs = [...document.querySelectorAll('nav button')], main = document.querySelector('main');
  let now = 0;
  tabs.forEach((t, i) => t.addEventListener('click', () => {
    main.classList.remove('from-left', 'from-right');
    void main.offsetWidth;
    if (i !== now) main.classList.add(i > now ? 'from-right' : 'from-left');
    now = i;
  }));

  const bit = (x, y, dx, dy, color, ms) => {
    const el = document.body.appendChild(document.createElement('span'));
    el.className = 'bit';
    el.style.cssText = `left:${x}px;top:${y}px;background:${color}`;
    el.animate([{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) rotate(540deg)`, opacity: .2 }],
      { duration: ms, easing: 'cubic-bezier(.2,.7,.5,1)' }).onfinish = () => el.remove();
  };

  // ของบินลงตะกร้าเมื่อจำนวนรายการเพิ่ม
  const cartTab = tabs[1];
  let count = 0;
  new MutationObserver(() => {
    const n = Number(cartTab.dataset.count || 0), r = cartTab.getBoundingClientRect();
    if (n > count && r.width && !still()) {
      const x = innerWidth / 2, y = innerHeight / 2;
      bit(x, y, r.left + r.width / 2 - x, r.top - y, '#FF7A3D', 650);
    }
    count = n;
  }).observe(cartTab, { attributes: true, attributeFilter: ['data-count'] });

  // พลุกระดาษตอนขายสำเร็จ
  new MutationObserver((list) => {
    if (still() || !list.some((m) => [...m.addedNodes].some((n) => n.className === 'success'))) return;
    for (let i = 0; i < 36; i++) {
      const a = Math.random() * 6.28, d = 100 + Math.random() * 180;
      bit(innerWidth / 2, innerHeight / 2, Math.cos(a) * d, Math.sin(a) * d + 80, ['#FF7A3D', '#19C6B4', '#FFD23F', '#fff'][i % 4], 1200);
    }
  }).observe(document.body, { childList: true });
})();
