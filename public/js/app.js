const productGrid = document.getElementById('productGrid');
const categoryTabs = document.querySelectorAll('.cat-btn');
const searchInput = document.getElementById('searchInput');
const priceRange = document.getElementById('priceRange');
const priceLabel = document.getElementById('priceLabel');
const sellerFilter = document.getElementById('sellerFilter');
const subcatFilter = document.getElementById('subcatFilter');
const ratingFilter = document.getElementById('ratingFilter');
const resetFilters = document.getElementById('resetFilters');
const currencySelect = document.getElementById('currencySelect');

let products = [];
let cart = [];
let currentCat = 'All';
let currentReviewProductId = null;

// ===== MULTI-CURRENCY CONFIG =====
const CURRENCIES = {
  USD: { symbol: '$', rate: 1 },
  PKR: { symbol: '₨', rate: 278 },
  GBP: { symbol: '£', rate: 0.79 },
  EUR: { symbol: '€', rate: 0.92 },
  AED: { symbol: 'د.إ', rate: 3.67 },
  SAR: { symbol: '﷼', rate: 3.75 },
  INR: { symbol: '₹', rate: 83 },
  CAD: { symbol: 'C$', rate: 1.36 },
  AUD: { symbol: 'A$', rate: 1.52 }
};

let currentCurrency = localStorage.getItem('kaligents_currency') || 'USD';

function formatPrice(usdPrice) {
  const c = CURRENCIES[currentCurrency] || CURRENCIES.USD;
  const converted = usdPrice * c.rate;
  return c.symbol + Math.round(converted).toLocaleString();
}

if (currencySelect) {
  currencySelect.value = currentCurrency;
  currencySelect.addEventListener('change', () => {
    currentCurrency = currencySelect.value;
    localStorage.setItem('kaligents_currency', currentCurrency);
    renderProducts();
    updateCartUI();
    const loc = document.querySelector('.location strong');
    if (loc) loc.textContent = currencySelect.options[currencySelect.selectedIndex].text.split(' ')[0] + ' ' + currentCurrency;
  });
  currencySelect.dispatchEvent(new Event('change'));
}

// Image fallback (agar koi image load na ho)
function fallbackImg(title) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="500"><rect width="100%" height="100%" fill="#1b1511"/><text x="50%" y="50%" fill="#e0a96d" font-family="sans-serif" font-size="22" text-anchor="middle">${title}</text></svg>`;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

async function loadProducts() {
  try {
    const res = await fetch('/api/products');
    products = await res.json();
    renderProducts();
  } catch (err) {
    console.error(err);
    productGrid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#a69683;">Could not load products. Make sure server is running.</p>';
  }
}

function renderStars(rating) {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5 ? 1 : 0;
  let stars = '★'.repeat(full);
  if (half) stars += '⯨';
  stars += '☆'.repeat(5 - full - half);
  return `<span class="stars">${stars}</span>`;
}

function renderProducts() {
  const q = searchInput.value.trim().toLowerCase();
  const maxP = Number(priceRange.value);
  const selSeller = sellerFilter.value;
  const selSubcat = subcatFilter.value;
  const minRating = ratingFilter.value ? Number(ratingFilter.value) : 0;

  let list = products.filter(p => {
    const catOk = currentCat === 'All' || p.category === currentCat;
    const subcatOk = selSubcat === 'All' || !selSubcat || (p.subcategory || '') === selSubcat;
    const searchOk = !q ||
      p.name.toLowerCase().includes(q) ||
      (p.desc || '').toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q);
    const priceOk = p.price <= maxP;
    const sellerOk = !selSeller || p.seller === selSeller;
    const ratingOk = !minRating || (p.rating || 0) >= minRating;
    return catOk && subcatOk && searchOk && priceOk && sellerOk && ratingOk;
  });

  productGrid.innerHTML = list.length ? list.map(p => `
    <div class="product-card" data-id="${p.id}">
      ${p.badge ? `<div class="product-badge">${p.badge}</div>` : ''}
      <div class="product-image">
        <img src="${p.image}" alt="${p.name}" loading="lazy"
             onerror="this.onerror=null;this.src='${fallbackImg(p.category)}'" />
      </div>
      <div class="product-info">
        <div class="seller-tag">🏪 ${p.seller || 'KALIGENTS Official'}</div>
        <h3>${p.name}</h3>
        <p>${p.desc || p.category}</p>

        <div class="rating-row">
          ${renderStars(p.rating || 0)}
          <span class="rating-num">${p.rating ? p.rating.toFixed(1) : '0.0'}</span>
          <span class="review-count">(${p.reviews || 0})</span>
          <button class="review-btn" data-id="${p.id}">Reviews</button>
        </div>

        <div class="product-bottom">
          <span class="product-price">${formatPrice(p.price)}</span>
          <div style="display:flex;gap:6px;align-items:center;">
            <button class="details-btn" data-id="${p.id}" style="padding:6px 10px;border-radius:100px;border:1px solid var(--border);background:transparent;color:var(--accent);font-size:0.72rem;cursor:pointer;">View</button>
            <button class="add-btn" data-id="${p.id}">+</button>
          </div>
        </div>
      </div>
    </div>
  `).join('') : `<div style="grid-column:1/-1;text-align:center;color:#a69683;padding:40px;">No leather products match your filters.</div>`;
}

categoryTabs.forEach(btn => {
  btn.addEventListener('click', () => {
    categoryTabs.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentCat = btn.dataset.cat;
    renderProducts();
  });
});

searchInput.addEventListener('input', renderProducts);
priceRange.addEventListener('input', () => {
  priceLabel.textContent = '$' + priceRange.value;
  renderProducts();
});
sellerFilter.addEventListener('change', renderProducts);
subcatFilter.addEventListener('change', renderProducts);
ratingFilter.addEventListener('change', renderProducts);

resetFilters.addEventListener('click', () => {
  currentCat = 'All';
  categoryTabs.forEach(b => b.classList.remove('active'));
  const allBtn = document.querySelector('.cat-btn[data-cat="All"]');
  if (allBtn) allBtn.classList.add('active');
  searchInput.value = '';
  priceRange.value = 500;
  priceLabel.textContent = '$500';
  sellerFilter.value = '';
  subcatFilter.value = 'All';
  ratingFilter.value = '';
  renderProducts();
});

// ===== PRODUCT DETAIL MODAL =====
const productModal = document.getElementById('productModal');
const productModalClose = document.getElementById('productModalClose');
const productModalBody = document.getElementById('productModalBody');
const modalProductName = document.getElementById('modalProductName');

function openProductModal(productId) {
  const p = products.find(x => x.id === productId);
  if (!p) return;

  modalProductName.textContent = p.name;
  productModalBody.innerHTML = `
    <div class="modal-product-grid">
      <div class="modal-product-img">
        <img src="${p.image}" alt="${p.name}" onerror="this.onerror=null;this.src='${fallbackImg(p.category)}'" />
      </div>
      <div class="modal-product-info">
        <div class="seller-tag">🏪 Verified Seller: <strong>${p.seller}</strong></div>
        <h2>${p.name}</h2>
        <div class="rating-row">
          ${renderStars(p.rating || 0)}
          <span class="rating-num">${p.rating ? p.rating.toFixed(1) : '0.0'}</span>
          <span class="review-count">(${p.reviews || 0} reviews)</span>
        </div>
        <p class="modal-desc">${p.desc || 'Handcrafted genuine leather product.'}</p>
        <div class="modal-price">${formatPrice(p.price)}</div>
        <button class="btn btn-primary" id="modalAddBtn">Add to Bag</button>
        <button class="btn btn-outline" id="modalReviewBtn">View / Write Reviews</button>
        <div class="modal-notes">
          <p>✔ 100% Genuine Leather</p>
          <p>✔ Category: ${p.category} — ${p.subcategory || ''}</p>
          <p>✔ Verified Global Seller</p>
        </div>
      </div>
    </div>
  `;
  productModal.classList.add('open');

  document.getElementById('modalAddBtn').addEventListener('click', () => {
    cart.push(p);
    updateCartUI();
    openCart();
    productModal.classList.remove('open');
  });

  document.getElementById('modalReviewBtn').addEventListener('click', () => {
    productModal.classList.remove('open');
    openReviews(p.id);
  });
}

productModalClose.addEventListener('click', () => productModal.classList.remove('open'));
productModal.addEventListener('click', (e) => {
  if (e.target === productModal) productModal.classList.remove('open');
});

// ===== CART =====
const cartDrawer = document.getElementById('cartDrawer');
const cartOverlay = document.getElementById('cartOverlay');
const cartItems = document.getElementById('cartItems');
const cartTotal = document.getElementById('cartTotal');
const cartCount = document.getElementById('cartCount');

function openCart() {
  cartDrawer.classList.add('open');
  cartOverlay.classList.add('open');
}
function closeCart() {
  cartDrawer.classList.remove('open');
  cartOverlay.classList.remove('open');
}

document.getElementById('cartIcon').addEventListener('click', openCart);
document.getElementById('cartClose').addEventListener('click', closeCart);
cartOverlay.addEventListener('click', closeCart);

function updateCartUI() {
  cartCount.textContent = cart.length;
  if (!cart.length) {
    cartItems.innerHTML = '<div class="cart-empty">Your bag is empty</div>';
    cartTotal.textContent = formatPrice(0);
    return;
  }
  cartItems.innerHTML = cart.map((item, i) => `
    <div class="cart-item">
      <div class="cart-item-info">
        <h4>${item.name}</h4>
        <p>${formatPrice(item.price)} • ${item.seller}</p>
      </div>
      <button class="cart-item-remove" data-index="${i}">✕</button>
    </div>
  `).join('');

  const total = cart.reduce((s, it) => s + it.price, 0);
  cartTotal.textContent = formatPrice(total);

  document.querySelectorAll('.cart-item-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      cart.splice(parseInt(btn.dataset.index), 1);
      updateCartUI();
    });
  });
}

// ===== GLOBAL CLICK HANDLER =====
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('add-btn')) {
    e.stopPropagation();
    const id = Number(e.target.dataset.id);
    const product = products.find(p => p.id === id);
    if (product) {
      cart.push(product);
      updateCartUI();
      openCart();
    }
    return;
  }

  if (e.target.classList.contains('review-btn')) {
    e.stopPropagation();
    const id = Number(e.target.dataset.id);
    openReviews(id);
    return;
  }

  if (e.target.classList.contains('details-btn')) {
    e.stopPropagation();
    const id = Number(e.target.dataset.id);
    openProductModal(id);
    return;
  }

  const card = e.target.closest('.product-card');
  if (card) {
    const id = Number(card.dataset.id);
    if (id) openProductModal(id);
  }
});

// ===== CHECKOUT =====
document.getElementById('checkoutBtn').addEventListener('click', async () => {
  if (!cart.length) return alert('Cart khali hai!');
  const customer = document.getElementById('buyerName').value.trim();
  const address = document.getElementById('buyerAddress').value.trim();
  const payment = document.getElementById('paymentMethod').value;

  if (!customer || !address) return alert('Naam aur address likhna zaroori hai!');

  const totalUSD = cart.reduce((s, it) => s + it.price, 0);
  await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customer, address, payment, items: cart, total: totalUSD })
  });

  alert(`✅ Order Confirmed for ${customer}!\nTotal: ${formatPrice(totalUSD)}\nPayment: ${payment}`);
  cart = [];
  document.getElementById('buyerName').value = '';
  document.getElementById('buyerAddress').value = '';
  updateCartUI();
  closeCart();
});

// ===== SELLER REGISTER =====
const sellerRegForm = document.getElementById('sellerRegisterForm');
const sellerRegMsg = document.getElementById('sellerRegMsg');

sellerRegForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    storeName: document.getElementById('regStoreName').value.trim(),
    owner: document.getElementById('regOwner').value.trim(),
    country: document.getElementById('regCountry').value,
    idType: document.getElementById('regIdType').value,
    idNumber: document.getElementById('regIdNumber').value.trim()
  };
  const res = await fetch('/api/sellers/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) {
    sellerRegMsg.textContent = '❌ ' + (data.error || 'Registration failed');
    sellerRegMsg.style.color = '#ff6b6b';
    return;
  }
  sellerRegMsg.textContent = `✅ Store "${data.storeName}" verified & registered! Ab Step 2 me apna product publish karein.`;
  sellerRegMsg.style.color = '#7cf29c';
  sellerRegForm.reset();
});

// ===== PUBLISH PRODUCT (Price converted from current currency to USD) =====
const productForm = document.getElementById('productForm');
const productMsg = document.getElementById('productMsg');

productForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const rawPrice = Number(document.getElementById('price').value);
  const rate = (CURRENCIES[currentCurrency] || CURRENCIES.USD).rate;
  const usdPrice = rawPrice / rate;

  const newProduct = {
    name: document.getElementById('name').value.trim(),
    category: document.getElementById('category').value,
    subcategory: document.getElementById('subcategory').value.trim(),
    price: usdPrice.toFixed(2),
    badge: document.getElementById('badge').value.trim(),
    image: document.getElementById('image').value.trim(),
    seller: document.getElementById('seller').value.trim(),
    idNumber: document.getElementById('sellerIdNumber').value.trim(),
    desc: document.getElementById('desc').value.trim()
  };

  const res = await fetch('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(newProduct)
  });
  const data = await res.json();

  if (!res.ok) {
    productMsg.textContent = '❌ ' + (data.error || 'Product publish failed');
    productMsg.style.color = '#ff6b6b';
    return;
  }
  productMsg.textContent = `✅ "${data.name}" KALIGENTS Market par live ho gaya!`;
  productMsg.style.color = '#7cf29c';
  productForm.reset();
  await loadProducts();
});

// ===== REVIEWS =====
const reviewModal = document.getElementById('reviewModal');
const reviewClose = document.getElementById('reviewClose');
const reviewList = document.getElementById('reviewList');
const reviewProductName = document.getElementById('reviewProductName');
const reviewForm = document.getElementById('reviewForm');

async function openReviews(productId) {
  currentReviewProductId = productId;
  const product = products.find(p => p.id === productId);
  reviewProductName.textContent = product ? `${product.name} — Reviews` : 'Reviews';
  reviewModal.classList.add('open');
  await loadReviews(productId);
}

async function loadReviews(productId) {
  const res = await fetch(`/api/reviews/${productId}`);
  const reviews = await res.json();
  if (!reviews.length) {
    reviewList.innerHTML = '<div class="cart-empty">No reviews yet. Be the first!</div>';
    return;
  }
  reviewList.innerHTML = reviews.map(r => `
    <div class="review-item">
      <div class="review-item-head">
        <strong>${r.name}</strong>
        <span class="review-stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
      </div>
      <p class="review-comment">${r.comment || 'No comment.'}</p>
      <small class="review-date">${r.date}</small>
    </div>
  `).join('');
}

reviewClose.addEventListener('click', () => reviewModal.classList.remove('open'));
reviewModal.addEventListener('click', (e) => {
  if (e.target === reviewModal) reviewModal.classList.remove('open');
});

reviewForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('reviewName').value.trim();
  const rating = Number(document.getElementById('reviewRating').value);
  const comment = document.getElementById('reviewComment').value.trim();
  if (!name || !rating) return alert('Naam aur rating zaroori hai!');

  await fetch('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId: currentReviewProductId, name, rating, comment })
  });

  reviewForm.reset();
  await loadReviews(currentReviewProductId);
  await loadProducts();
});

loadProducts();
updateCartUI();