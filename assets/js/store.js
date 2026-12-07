// واجهة المتجر: منتجات، سلة، طلب
import { listProducts, getSettings, placeOrder, usingFirebase } from './data.js';
import { catIcon, CART_ICON } from './icons.js';

const CART_KEY = 'souq_cart';
let products = [];
let settings = {};
let cart = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
let activeCat = 'الكل';
let term = '';

const $ = (s) => document.querySelector(s);
const money = (n) => Number(n).toLocaleString('ar-EG') + ' ' + (settings.currency || 'ج.م');

function saveCart() { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }
function cartItems() {
  return Object.entries(cart).map(([id, qty]) => {
    const p = products.find(x => x.id === id);
    return p ? { ...p, qty } : null;
  }).filter(Boolean);
}
function subtotal() { return cartItems().reduce((s, i) => s + i.price * i.qty, 0); }

function renderCats() {
  const cats = ['الكل', ...new Set(products.map(p => p.category).filter(Boolean))];
  $('#cats').innerHTML = cats.map(c =>
    `<button class="chip ${c === activeCat ? 'active' : ''}" data-cat="${c}" type="button">${c}</button>`).join('');
  $('#cats').querySelectorAll('.chip').forEach(b => b.onclick = () => { activeCat = b.dataset.cat; renderCats(); render(); });
}

function render() {
  const q = term.trim();
  let rows = products.filter(p => (activeCat === 'الكل' || p.category === activeCat));
  if (q) rows = rows.filter(p => (p.name + ' ' + p.category + ' ' + (p.barcode || '')).includes(q));
  $('#resultCount').textContent = rows.length + ' منتج';
  $('#empty').hidden = rows.length > 0;
  $('#products').innerHTML = rows.map(p => {
    const out = Number(p.stock) <= 0;
    return `<article class="card">
      <div class="thumb">${catIcon(p.category)}</div>
      <div class="p-name">${p.name}</div>
      <div class="p-cat">${p.category} · ${p.unit || 'قطعة'}</div>
      <div class="p-foot">
        <span class="price">${money(p.price)} <small>/ ${p.unit || 'قطعة'}</small></span>
        ${out ? '<span class="out">خلص</span>'
               : `<button class="btn btn-primary btn-sm" data-add="${p.id}" type="button">أضف</button>`}
      </div>
    </article>`;
  }).join('');
  $('#products').querySelectorAll('[data-add]').forEach(b => b.onclick = () => add(b.dataset.add));
  renderCart();
}

function add(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  const cur = cart[id] || 0;
  if (cur + 1 > Number(p.stock)) { toast('الكمية المتاحة خلصت'); return; }
  cart[id] = cur + 1;
  saveCart(); render(); toast('تمت الإضافة للسلة');
}

function setQty(id, qty) {
  const p = products.find(x => x.id === id);
  if (qty <= 0) delete cart[id];
  else cart[id] = Math.min(qty, Number(p ? p.stock : qty));
  saveCart(); render();
}

function renderCart() {
  const items = cartItems();
  const count = items.reduce((s, i) => s + i.qty, 0);
  $('#cartCount').textContent = count;
  if (!items.length) {
    $('#cartBody').innerHTML = '<p class="muted" style="padding:30px 0;text-align:center">السلة فاضية. ابدأ أضف منتجات.</p>';
  } else {
    $('#cartBody').innerHTML = items.map(i => `<div class="line">
      <div class="thumb">${catIcon(i.category, 22)}</div>
      <div class="info"><b>${i.name}</b><span class="muted small">${money(i.price)} × ${i.qty}</span></div>
      <div class="qty">
        <button data-dec="${i.id}" type="button">−</button>
        <span>${i.qty}</span>
        <button data-inc="${i.id}" type="button">+</button>
      </div>
    </div>`).join('');
    $('#cartBody').querySelectorAll('[data-inc]').forEach(b => b.onclick = () => setQty(b.dataset.inc, (cart[b.dataset.inc] || 0) + 1));
    $('#cartBody').querySelectorAll('[data-dec]').forEach(b => b.onclick = () => setQty(b.dataset.dec, (cart[b.dataset.dec] || 0) - 1));
  }
  const sub = subtotal();
  const delivery = (!sub || sub >= (settings.freeDeliveryOver || 0)) ? 0 : Number(settings.deliveryFee || 0);
  $('#cartTotal').textContent = money(sub + delivery);
  $('#deliveryNote').textContent = sub === 0 ? '' : (delivery === 0 ? 'التوصيل مجاني' : `التوصيل ${money(delivery)} — فاضل ${money((settings.freeDeliveryOver || 0) - sub)} للتوصيل المجاني`);
  $('#goCheckout').disabled = !items.length;
  const sum = $('#checkoutSummary');
  if (sum) {
    sum.innerHTML = `<div class="row"><span>المنتجات (${count})</span><span>${money(sub)}</span></div>
      <div class="row"><span>التوصيل</span><span>${delivery ? money(delivery) : 'مجاني'}</span></div>
      <div class="row" style="font-weight:800;border-top:1px solid var(--line);margin-top:6px;padding-top:6px"><span>الإجمالي</span><span>${money(sub + delivery)}</span></div>`;
  }
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, 2200);
}

const openDrawer = (v) => { $('#drawer').classList.toggle('open', v); $('#scrim').classList.toggle('show', v); };
const openModal = (id, v) => { $(id).classList.toggle('show', v); $(id).setAttribute('aria-hidden', String(!v)); };

async function boot() {
  settings = await getSettings();
  products = await listProducts({ activeOnly: true });
  $('#storeName').textContent = settings.storeName;
  $('#brandIcon').innerHTML = CART_ICON;
  $('#footStore').textContent = settings.storeName;
  $('#footPhone').textContent = settings.phone;
  $('#footAddress').textContent = settings.address;
  $('#heroTitle').textContent = settings.storeName + ' — ' + 'بقالة البيت كاملة، لحد بابك';
  $('#heroText').textContent = settings.tagline || '';
  document.title = settings.storeName + ' — بقالة أونلاين';
  renderCats(); render();
  if (!usingFirebase) console.info('وضع تجريبي: الداتا محلية على المتصفح لحد ما Firebase يتظبط.');
}

$('#q').addEventListener('input', (e) => { term = e.target.value; render(); });
$('#openCart').onclick = () => openDrawer(true);
$('#closeCart').onclick = () => openDrawer(false);
$('#scrim').onclick = () => openDrawer(false);
$('#goCheckout').onclick = () => { openDrawer(false); openModal('#checkoutModal', true); };
$('#closeCheckout').onclick = () => openModal('#checkoutModal', false);
$('#doneClose').onclick = () => openModal('#doneModal', false);

$('#checkoutForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const items = cartItems().map(i => ({ productId: i.id, name: i.name, price: i.price, qty: i.qty }));
  if (!items.length) return;
  const btn = $('#placeOrderBtn');
  btn.disabled = true; btn.textContent = 'بنسجل الطلب...';
  try {
    const code = await placeOrder({
      customerName: f.get('customerName'), phone: f.get('phone'),
      address: f.get('address'), note: f.get('note'), payment: f.get('payment'),
      items, channel: 'online'
    });
    cart = {}; saveCart();
    $('#doneCode').textContent = code;
    openModal('#checkoutModal', false);
    openModal('#doneModal', true);
    e.target.reset();
    products = await listProducts({ activeOnly: true });
    render();
  } catch (err) {
    toast('حصلت مشكلة: ' + (err.message || 'حاول تاني'));
  } finally {
    btn.disabled = false; btn.textContent = 'تأكيد الطلب';
  }
});

boot();
