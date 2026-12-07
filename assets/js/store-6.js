// متجر العميل
import { listProducts, getSettings, placeOrder, currentProfile, signOut, listMyOrders, usingFirebase,
  uploadReceipt, attachReceipt, PAY_LABELS, PAY_STATUS_LABELS } from './data-3.js';
import { catIcon, CART_ICON } from './icons-2.js';

const $ = (s) => document.querySelector(s);
const CART_KEY = 'souq_cart_v2';
let products = [], settings = {}, me = null, activeCat = 'الكل', term = '';
let cart = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
const money = (n) => Number(n || 0).toLocaleString('ar-EG') + ' ' + (settings.currency || 'ج.م');
const saveCart = () => localStorage.setItem(CART_KEY, JSON.stringify(cart));
const dt = (ts) => new Date(ts).toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const STATUS = { new: 'جديد', preparing: 'قيد التجهيز', delivered: 'تم التسليم', canceled: 'ملغي', returned: 'مرتجع' };
const trNumber = () => String(settings.transferNumber || '01124680211');

function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, 2200); }
const cartItems = () => Object.entries(cart).map(([id, qty]) => { const p = products.find(x => x.id === id); return p ? { ...p, qty } : null; }).filter(Boolean);
const subtotal = () => cartItems().reduce((s, i) => s + i.price * i.qty, 0);

function renderChips() {
  const cats = ['الكل', ...new Set(products.map(p => p.category).filter(Boolean))];
  $('#chips').innerHTML = cats.map(c => `<button class="chip ${c === activeCat ? 'active' : ''}" data-c="${c}" type="button">${c}</button>`).join('');
  $('#chips').querySelectorAll('[data-c]').forEach(b => b.onclick = () => { activeCat = b.dataset.c; renderChips(); render(); });
}

const imgSrc = (p) => (p && p.image) ? p.image : `assets/img/products/${p.barcode}.jpg`;

function render() {
  const q = term.trim();
  let rows = products.filter(p => activeCat === 'الكل' || p.category === activeCat);
  if (q) rows = rows.filter(p => (p.name + ' ' + p.category).includes(q));
  $('#empty').hidden = rows.length > 0;
  $('#products').innerHTML = rows.map(p => {
    const out = Number(p.stock) <= 0;
    return `<article class="prod">
      <div class="ico">${catIcon(p.category, 26)}<img class="pimg" src="${imgSrc(p)}" alt="${p.name}" loading="lazy" onerror="this.classList.add('miss')"></div>
      <div class="nm">${p.name}</div>
      <div class="un">${p.category} · ${p.byWeight ? 'بالـ' + p.unit : p.unit}</div>
      <div class="row"><span class="pr">${money(p.price)}</span>
        ${out ? '<span class="tag low">خلص</span>' : `<button class="btn btn-primary btn-sm" data-add="${p.id}" type="button">أضف</button>`}
      </div></article>`;
  }).join('');
  $('#products').querySelectorAll('[data-add]').forEach(b => b.onclick = () => add(b.dataset.add));
  renderCart();
}

function add(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  const step = p.byWeight ? 0.25 : 1;
  const cur = cart[id] || 0;
  if (cur + step > Number(p.stock) + 0.0001) { toast('الكمية المتاحة خلصت'); return; }
  cart[id] = Math.round((cur + step) * 100) / 100;
  saveCart(); render(); toast('تمت الإضافة');
}
function setQty(id, qty) {
  const p = products.find(x => x.id === id);
  if (qty <= 0) delete cart[id];
  else cart[id] = Math.min(Math.round(qty * 100) / 100, Number(p ? p.stock : qty));
  saveCart(); render();
}

function renderCart() {
  const items = cartItems();
  $('#cartCount').textContent = items.reduce((s, i) => s + i.qty, 0).toFixed(items.some(i => i.byWeight) ? 2 : 0).replace(/\.00$/, '');
  $('#cartBody').innerHTML = items.length ? items.map(i => `<div class="cart-line">
      <div class="info"><b>${i.name}</b><span class="muted small">${money(i.price)} × ${i.qty} ${i.byWeight ? i.unit : ''}</span></div>
      <div class="qty"><button data-dec="${i.id}" type="button">−</button><span>${i.qty}</span><button data-inc="${i.id}" type="button">+</button></div>
    </div>`).join('') : '<p class="muted center" style="padding:30px 0">السلة فاضية.</p>';
  $('#cartBody').querySelectorAll('[data-inc]').forEach(b => b.onclick = () => {
    const p = products.find(x => x.id === b.dataset.inc);
    setQty(b.dataset.inc, (cart[b.dataset.inc] || 0) + (p && p.byWeight ? 0.25 : 1));
  });
  $('#cartBody').querySelectorAll('[data-dec]').forEach(b => b.onclick = () => {
    const p = products.find(x => x.id === b.dataset.dec);
    setQty(b.dataset.dec, (cart[b.dataset.dec] || 0) - (p && p.byWeight ? 0.25 : 1));
  });
  const sub = subtotal();
  const delivery = (!sub || sub >= (settings.freeDeliveryOver || 0)) ? 0 : Number(settings.deliveryFee || 0);
  $('#cartTotal').textContent = money(sub + delivery);
  $('#deliveryNote').textContent = sub === 0 ? '' : (delivery === 0 ? 'التوصيل مجاني' : `التوصيل ${money(delivery)}`);
  $('#goCheckout').disabled = !items.length;
  $('#checkoutSummary').innerHTML = `<div class="row"><span>المنتجات</span><span>${money(sub)}</span></div>
    <div class="row"><span>التوصيل</span><span>${delivery ? money(delivery) : 'مجاني'}</span></div>
    <div class="row" style="font-weight:800"><span>الإجمالي</span><span>${money(sub + delivery)}</span></div>`;
  const ta = $('#trAmount'); if (ta) ta.textContent = money(sub + delivery);
  const tn = $('#trNumber'); if (tn) tn.textContent = trNumber();
}

function syncPayBlock() {
  const sel = $('#payMethod');
  const box = $('#transferBox');
  if (!sel || !box) return;
  box.hidden = sel.value !== 'instapay';
  if ($('#trNumber')) $('#trNumber').textContent = trNumber();
  if ($('#trAmount')) {
    const sub = subtotal();
    const delivery = (!sub || sub >= (settings.freeDeliveryOver || 0)) ? 0 : Number(settings.deliveryFee || 0);
    $('#trAmount').textContent = money(sub + delivery);
  }
}

const openDrawer = (v) => { $('#drawer').classList.toggle('open', v); $('#scrim').classList.toggle('show', v); };
const openModal = (id, v) => $(id).classList.toggle('show', v);

async function boot() {
  me = await currentProfile();
  if (!me) { location.replace('index.html'); return; }
  $('#whoName').textContent = me.name;
  settings = await getSettings();
  products = await listProducts({ activeOnly: true });
  $('#storeName').textContent = settings.storeName;
  document.title = settings.storeName;
  $('#brandIcon').innerHTML = CART_ICON;
  $('#heroText').textContent = settings.tagline || '';
  renderChips(); render(); syncPayBlock();
  if (!usingFirebase) console.info('وضع تجريبي — الداتا محلية');
}

$('#q').addEventListener('input', (e) => { term = e.target.value; render(); });
$('#cartBtn').onclick = () => openDrawer(true);
$('#closeCart').onclick = () => openDrawer(false);
$('#scrim').onclick = () => openDrawer(false);
$('#goCheckout').onclick = () => { openDrawer(false); openModal('#checkoutModal', true); };
$('#closeCheckout').onclick = () => openModal('#checkoutModal', false);
$('#doneClose').onclick = () => openModal('#doneModal', false);
$('#logoutBtn').onclick = async () => { await signOut(); location.replace('index.html'); };
$('#closeOrders').onclick = () => openModal('#ordersModal', false);
if ($('#payMethod')) $('#payMethod').onchange = syncPayBlock;
if ($('#copyTr')) $('#copyTr').onclick = async () => {
  try { await navigator.clipboard.writeText(trNumber()); toast('تم نسخ الرقم'); }
  catch (e) { toast('الرقم: ' + trNumber()); }
};

$('#ordersBtn').onclick = async () => {
  openModal('#ordersModal', true);
  $('#ordersBody').innerHTML = '<p class="muted">بنحمّل...</p>';
  const rows = await listMyOrders(me.uid);
  $('#ordersBody').innerHTML = rows.length ? rows.map(o => `<div class="card">
      <div class="row"><b>${o.code}</b><span class="tag ${o.status}">${STATUS[o.status] || o.status}</span></div>
      <div class="muted small">${dt(o.createdAt)} · ${money(o.total)} · ${PAY_LABELS[o.payment] || o.payment || ''}</div>
      ${o.payment === 'instapay' ? `<div class="small"><span class="tag ${o.paymentStatus === 'confirmed' ? 'delivered' : 'low'}">${PAY_STATUS_LABELS[o.paymentStatus] || PAY_STATUS_LABELS.pending_transfer}</span></div>` : ''}
      <div class="small">${(o.items || []).map(i => i.name + ' × ' + i.qty).join('، ')}</div>
    </div>`).join('') : '<p class="muted center">مفيش طلبات لسه.</p>';
};

$('#checkoutForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const items = cartItems().map(i => ({ productId: i.id, name: i.name, price: i.price, qty: i.qty, unit: i.unit }));
  if (!items.length) return;
  const pay = f.get('payment') || 'cash';
  const receiptFile = pay === 'instapay' ? ($('#receiptFile') && $('#receiptFile').files[0]) : null;
  const btn = $('#placeBtn'); btn.disabled = true; btn.textContent = 'بنسجل...';
  try {
    const sub = subtotal();
    const delivery = (!sub || sub >= (settings.freeDeliveryOver || 0)) ? 0 : Number(settings.deliveryFee || 0);
    const grand = sub + delivery;
    const code = await placeOrder({
      customerUid: me.uid, customerName: f.get('customerName'), phone: f.get('phone'),
      address: f.get('address'), note: f.get('note'), payment: pay, items, channel: 'online'
    });
    let uploadNote = '';
    if (pay === 'instapay') {
      if (receiptFile) {
        try {
          const url = await uploadReceipt(receiptFile, me.uid);
          await attachReceipt(code, url);
        } catch (err) { uploadNote = 'الصورة مش اترفعت — ابعت السكرين شوت على واتساب.'; }
      } else { uploadNote = 'مفيش صورة تحويل مرفوعة — ابعت السكرين شوت على واتساب.'; }
    }
    cart = {}; saveCart();
    $('#doneCode').textContent = code;
    const doneNote = $('#doneNote');
    if (doneNote) {
      doneNote.hidden = pay !== 'instapay';
      doneNote.innerHTML = pay === 'instapay'
        ? `<div class="card card-mint card-flat" style="text-align:right">
             <b>الدفع بتحويل ${money(grand)}</b>
             <div class="small">حوّل المبلغ على الرقم <b dir="ltr">${trNumber()}</b> وابعت صورة التحويل على واتساب.</div>
             <div class="small muted">طلبك هيفضل «بانتظار تأكيد التحويل» لحد ما المتجر يتأكد من الصورة.</div>
             ${uploadNote ? `<div class="small" style="color:#b45309">${uploadNote}</div>` : ''}
           </div>`
        : '';
    }
    const waPhone = String((settings.phone || '').replace(/[^0-9]/g, '') || '201124680211');
    const waLines = [
      'طلب جديد من ' + (settings.storeName || 'متجر تيست'),
      'رقم الطلب: ' + code,
      'الاسم: ' + (f.get('customerName') || ''),
      'الموبايل: ' + (f.get('phone') || ''),
      'العنوان: ' + (f.get('address') || ''),
      'الطلب: ' + items.map(i => i.name + ' × ' + i.qty).join('، '),
      'الإجمالي: ' + money(grand),
      'طريقة الدفع: ' + (PAY_LABELS[pay] || pay) + (pay === 'instapay' ? ' — التحويل على ' + trNumber() : '')
    ];
    const waLink = $('#waOrder');
    if (waLink) waLink.href = 'https://wa.me/' + waPhone + '?text=' + encodeURIComponent(waLines.join('\n'));
    try { window.open(waLink.href, '_blank'); } catch (e) {}
    openModal('#checkoutModal', false); openModal('#doneModal', true);
    e.target.reset();
    syncPayBlock();
    products = await listProducts({ activeOnly: true });
    render();
  } catch (err) { toast('مشكلة: ' + (err.message || 'حاول تاني')); }
  finally { btn.disabled = false; btn.textContent = 'تأكيد الطلب'; }
});

boot();
