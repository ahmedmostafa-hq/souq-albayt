// شاشة الدخول الموحدة
import { signIn, registerCustomer, currentProfile, roleHome, usingFirebase, DEMO_ACCOUNTS, ROLES } from './data.js?v=6';
import { CART_ICON } from './icons.js?v=6';
import { getSettings } from './data.js?v=6';

const $ = (s) => document.querySelector(s);
$('#brandIcon').innerHTML = CART_ICON;

getSettings().then(s => { $('#storeName').textContent = s.storeName; document.title = s.storeName + ' — دخول'; });

if (!usingFirebase) {
  const rows = DEMO_ACCOUNTS.map(a => `<div class="row"><span>${ROLES[a.role]}</span><b>${a.email} / ${a.password}</b></div>`).join('');
  $('#demoBox').innerHTML = '<b>حسابات التجربة (وضع تجريبي):</b>' + rows;
  $('#demoBox').hidden = false;
}

currentProfile().then(p => { if (p) location.replace(roleHome(p.role)); }).catch(() => {});

$('#tabLogin').onclick = () => {
  $('#tabLogin').classList.add('active'); $('#tabRegister').classList.remove('active');
  $('#loginForm').hidden = false; $('#registerForm').hidden = true;
};
$('#tabRegister').onclick = () => {
  $('#tabRegister').classList.add('active'); $('#tabLogin').classList.remove('active');
  $('#registerForm').hidden = false; $('#loginForm').hidden = true;
};

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const btn = $('#loginBtn'); btn.disabled = true; btn.textContent = 'بندخل...';
  $('#loginErr').hidden = true;
  try {
    const p = await signIn(f.get('email'), f.get('password'));
    location.replace(roleHome(p.role));
  } catch (err) {
    $('#loginErr').textContent = err.message || 'مشكلة في الدخول';
    $('#loginErr').hidden = false;
  } finally { btn.disabled = false; btn.textContent = 'دخول'; }
});

$('#registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const btn = $('#regBtn'); btn.disabled = true; btn.textContent = 'بنعمل الحساب...';
  $('#regErr').hidden = true;
  try {
    await registerCustomer({ name: f.get('name'), email: f.get('email'), password: f.get('password') });
    location.replace('store.html');
  } catch (err) {
    const m = err.message || '';
    $('#regErr').textContent = m.includes('email-already-in-use') ? 'الإيميل ده مستخدم قبل كده' : (m || 'مشكلة في إنشاء الحساب');
    $('#regErr').hidden = false;
  } finally { btn.disabled = false; btn.textContent = 'إنشاء حساب وتسوق'; }
});
