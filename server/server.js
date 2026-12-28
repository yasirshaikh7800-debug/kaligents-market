const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 4000;

const DATA_FILE = path.join(__dirname, '..', 'data', 'products.json');
const ORDERS_FILE = path.join(__dirname, '..', 'data', 'orders.json');
const REVIEWS_FILE = path.join(__dirname, '..', 'data', 'reviews.json');
const SELLERS_FILE = path.join(__dirname, '..', 'data', 'sellers.json');

app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

function read(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf-8')); }
  catch { return []; }
}
function write(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

// Ensure files exist
if (!fs.existsSync(REVIEWS_FILE)) write(REVIEWS_FILE, []);
if (!fs.existsSync(SELLERS_FILE)) write(SELLERS_FILE, [
  { id: 1, storeName: "KALIGENTS Official", owner: "KALIGENTS HQ", country: "UK", idType: "Passport", idNumber: "VERIFIED-OFFICIAL", verified: true },
  { id: 2, storeName: "Milano Leather Co.", owner: "Marco Rossi", country: "Italy", idType: "Passport", idNumber: "IT-883920", verified: true },
  { id: 3, storeName: "Heritage Cobblers", owner: "Adeel Khan", country: "Pakistan", idType: "CNIC", idNumber: "42101-XXXXXXX-1", verified: true }
]);

// ===== SELLER AUTH & STRICT CHECK =====
app.get('/api/sellers', (req, res) => {
  res.json(read(SELLERS_FILE));
});

app.post('/api/sellers/register', (req, res) => {
  const sellers = read(SELLERS_FILE);
  const { storeName, owner, country, idType, idNumber } = req.body;

  if (!storeName || !owner || !country || !idType || !idNumber) {
    return res.status(400).json({ error: 'Saari maloomat (Store Name, Owner, Country, ID Type, ID Number) likhna zaroori hai!' });
  }

  // Fake store prevention: Duplicate store name check
  const exists = sellers.find(s => s.storeName.toLowerCase() === storeName.trim().toLowerCase());
  if (exists) {
    return res.status(400).json({ error: 'Ye Store Name pehle se registered hai! Koi aur naam chunein.' });
  }

  const newSeller = {
    id: sellers.length ? Math.max(...sellers.map(s => s.id)) + 1 : 1,
    storeName: storeName.trim(),
    owner: owner.trim(),
    country: country.trim(),
    idType,
    idNumber: idNumber.trim(),
    verified: true
  };

  sellers.push(newSeller);
  write(SELLERS_FILE, sellers);
  res.json(newSeller);
});

// ===== PRODUCTS =====
app.get('/api/products', (req, res) => {
  let products = read(DATA_FILE);
  const { category, subcategory, seller, search, maxPrice, minRating } = req.query;

  if (category && category !== 'All') {
    products = products.filter(p => p.category.toLowerCase() === category.toLowerCase());
  }
  if (subcategory && subcategory !== 'All') {
    products = products.filter(p => p.subcategory && p.subcategory.toLowerCase() === subcategory.toLowerCase());
  }
  if (seller) {
    products = products.filter(p => p.seller.toLowerCase() === seller.toLowerCase());
  }
  if (maxPrice) {
    products = products.filter(p => p.price <= Number(maxPrice));
  }
  if (minRating) {
    products = products.filter(p => (p.rating || 0) >= Number(minRating));
  }
  if (search) {
    const q = search.toLowerCase();
    products = products.filter(p =>
      p.name.toLowerCase().includes(q) ||
      (p.desc || '').toLowerCase().includes(q) ||
      (p.seller || '').toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q)
    );
  }
  res.json(products);
});

// POST add product (STRICT: Seller must be verified in sellers.json)
app.post('/api/products', (req, res) => {
  const products = read(DATA_FILE);
  const sellers = read(SELLERS_FILE);
  const { name, category, subcategory, price, badge, image, desc, seller, idNumber } = req.body;

  if (!name || !price || !image || !seller || !idNumber) {
    return res.status(400).json({ error: 'Product ki maloomat aur Seller CNIC/ID zaroori hai!' });
  }

  // Verify seller exists and ID matches
  const verifiedSeller = sellers.find(
    s => s.storeName.toLowerCase() === seller.trim().toLowerCase() && s.idNumber === idNumber.trim()
  );

  if (!verifiedSeller) {
    return res.status(403).json({ error: '❌ Unverified Seller! Pehle Seller Account banayein ya sahi ID Number dalein.' });
  }

  const newProduct = {
    id: products.length ? Math.max(...products.map(p => p.id)) + 1 : 1,
    name,
    category: category || 'Footwear',
    subcategory: subcategory || '',
    price: Number(price),
    badge: badge || '',
    seller: verifiedSeller.storeName,
    rating: 0,
    reviews: 0,
    image,
    desc: desc || ''
  };
  products.unshift(newProduct);
  write(DATA_FILE, products);
  res.json(newProduct);
});

app.delete('/api/products/:id', (req, res) => {
  const id = Number(req.params.id);
  let products = read(DATA_FILE);
  products = products.filter(p => p.id !== id);
  write(DATA_FILE, products);
  res.json({ success: true });
});

// ===== REVIEWS =====
app.get('/api/reviews/:productId', (req, res) => {
  const reviews = read(REVIEWS_FILE);
  const pid = Number(req.params.productId);
  res.json(reviews.filter(r => r.productId === pid));
});

app.post('/api/reviews', (req, res) => {
  const reviews = read(REVIEWS_FILE);
  const { productId, name, rating, comment } = req.body;
  if (!productId || !name || !rating) {
    return res.status(400).json({ error: 'Product, name aur rating zaroori hain' });
  }
  const newReview = {
    id: reviews.length ? Math.max(...reviews.map(r => r.id)) + 1 : 1,
    productId: Number(productId),
    name,
    rating: Number(rating),
    comment: comment || '',
    date: new Date().toLocaleString()
  };
  reviews.unshift(newReview);
  write(REVIEWS_FILE, reviews);

  const products = read(DATA_FILE);
  const product = products.find(p => p.id === Number(productId));
  if (product) {
    const productReviews = reviews.filter(r => r.productId === Number(productId));
    const avg = productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length;
    product.rating = Number(avg.toFixed(1));
    product.reviews = productReviews.length;
    write(DATA_FILE, products);
  }

  res.json(newReview);
});

// ===== ORDERS =====
app.get('/api/orders', (req, res) => {
  res.json(read(ORDERS_FILE));
});

app.post('/api/orders', (req, res) => {
  const orders = read(ORDERS_FILE);
  const { customer, address, payment, items, total } = req.body;
  if (!items || !items.length) return res.status(400).json({ error: 'Cart khali hai' });
  const newOrder = {
    id: orders.length ? Math.max(...orders.map(o => o.id)) + 1 : 1,
    customer: customer || 'Guest Buyer',
    address: address || 'Worldwide Delivery',
    payment: payment || 'Cash on Delivery',
    items,
    total,
    date: new Date().toLocaleString(),
    status: 'Confirmed'
  };
  orders.unshift(newOrder);
  write(ORDERS_FILE, orders);
  res.json(newOrder);
});

// ===== ROUTES =====
app.get('/orders', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'orders.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ KALIGENTS Leather Market running at http://localhost:${PORT}`);
});