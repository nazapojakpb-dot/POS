const $ = (id) => document.getElementById(id);
let messageTimer;

function showMessage(text) {
  $('message').textContent = text;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { $('message').textContent = ''; }, 5000);
}

async function api(action, data = {}) {
  if (!API_URL) throw new Error('ยังไม่ได้ใส่ URL ในไฟล์ config.js');
  if (!navigator.onLine) throw new Error('ออฟไลน์อยู่ กรุณาเชื่อมต่ออินเทอร์เน็ต');
  let result;
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...data, action, token: localStorage.getItem('token') })
    });
    result = await response.json();
  } catch {
    throw new Error('เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตและ URL แล้วลองใหม่');
  }
  if (!result.ok) {
    if (result.code === 'AUTH') showLogin();
    throw new Error(result.error);
  }
  return result;
}

function showLogin() {
  localStorage.removeItem('token');
  $('app').hidden = true;
  $('login').hidden = false;
}

async function showApp() {
  $('login').hidden = true;
  $('app').hidden = false;
  try {
    const { now } = await api('ping');
    $('content').textContent = `เชื่อมต่อสำเร็จ เวลาเซิร์ฟเวอร์ ${now} น.`;
  } catch (error) {
    $('content').textContent = error.message;
  }
}

$('loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = event.target.querySelector('button');
  button.disabled = true;
  try {
    const { token } = await api('login', { pin: $('pin').value });
    localStorage.setItem('token', token);
    $('message').textContent = '';
    showApp();
  } catch (error) {
    showMessage(error.message);
  } finally {
    $('pin').value = '';
    button.disabled = false;
  }
});

$('logout').addEventListener('click', async () => {
  try { await api('logout'); } catch { /* ออกจากเครื่องนี้ได้แม้เน็ตหลุด */ }
  showLogin();
});

document.querySelectorAll('nav button').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('nav button').forEach((b) => b.removeAttribute('aria-current'));
    button.setAttribute('aria-current', 'page');
    $('title').textContent = button.dataset.tab;
  });
});

window.addEventListener('offline', () => showMessage('ออฟไลน์อยู่ ยังบันทึกข้อมูลไม่ได้'));
localStorage.getItem('token') ? showApp() : showLogin();
