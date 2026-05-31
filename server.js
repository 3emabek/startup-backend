/**
 * ТопТрейд Pro — Backend API
 * Node.js + Express + Multer (загрузка фото)
 * 
 * Установка:
 *   npm init -y
 *   npm install express multer cors uuid
 * 
 * Запуск:
 *   node server.js
 * 
 * API работает на: http://localhost:4000
 */

const express = require("express");
const multer  = require("multer");
const cors    = require("cors");
const path    = require("path");
const fs      = require("fs");
const { v4: uuidv4 } = require("uuid");

const app  = express();
const PORT = 4000;

// ── Папки ──────────────────────────────────────────────
const UPLOADS_DIR = path.join(__dirname, "uploads");
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR);

// ── Middleware ─────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(UPLOADS_DIR)); // отдаём фото статично

// ── Multer: настройка загрузки фото ───────────────────
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename:    (_req, file, cb) => {
    const ext  = path.extname(file.originalname).toLowerCase();
    const name = `product_${uuidv4()}${ext}`;
    cb(null, name);
  },
});

const fileFilter = (_req, file, cb) => {
  const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  allowed.includes(file.mimetype)
    ? cb(null, true)
    : cb(new Error("Только изображения (jpg, png, webp, gif)"), false);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

// ── In-memory база данных ──────────────────────────────
let products = [
  { id: "1", name: "Сахар белый",        unit: "пачка (1кг)",      stock: 3,  minStock: 5,  price: 89,  category: "Бакалея",  photo: null, createdAt: new Date().toISOString() },
  { id: "2", name: "Мука пшеничная",     unit: "мешок (2кг)",      stock: 8,  minStock: 10, price: 145, category: "Бакалея",  photo: null, createdAt: new Date().toISOString() },
  { id: "3", name: "Масло подсолнечное", unit: "бутылка (1л)",     stock: 12, minStock: 8,  price: 210, category: "Масла",    photo: null, createdAt: new Date().toISOString() },
  { id: "4", name: "Рис длиннозёрный",   unit: "пачка (1кг)",      stock: 2,  minStock: 6,  price: 115, category: "Бакалея",  photo: null, createdAt: new Date().toISOString() },
  { id: "5", name: "Макароны",           unit: "пачка (400г)",     stock: 15, minStock: 12, price: 65,  category: "Бакалея",  photo: null, createdAt: new Date().toISOString() },
  { id: "6", name: "Соль поваренная",    unit: "пачка (1кг)",      stock: 4,  minStock: 8,  price: 28,  category: "Приправы", photo: null, createdAt: new Date().toISOString() },
  { id: "7", name: "Чай чёрный",         unit: "упаковка (25 пак.)",stock: 6, minStock: 5,  price: 180, category: "Напитки",  photo: null, createdAt: new Date().toISOString() },
  { id: "8", name: "Кофе растворимый",   unit: "банка (100г)",     stock: 1,  minStock: 4,  price: 420, category: "Напитки",  photo: null, createdAt: new Date().toISOString() },
];

let orders = [
  {
    id: "101", storeId: "1", storeName: "Магазин №1 «Центральный»",
    items: [{ productId:"1", name:"Сахар белый", qty:10, price:89 }, { productId:"2", name:"Мука пшеничная", qty:5, price:145 }],
    total: 1615, status: "pending", createdAt: "2026-05-31T09:30:00Z",
  },
  {
    id: "102", storeId: "3", storeName: "Мини-маркет «Береке»",
    items: [{ productId:"4", name:"Рис длиннозёрный", qty:8, price:115 }, { productId:"8", name:"Кофе растворимый", qty:4, price:420 }],
    total: 2600, status: "confirmed", createdAt: "2026-05-30T14:15:00Z",
  },
];

let notifications = [
  { id: "n1", storeId:"1", storeName:"Магазин №1 «Центральный»", productId:"1", productName:"Сахар белый",      stock:3, minStock:5, read:false, createdAt:"2026-05-31T09:14:00Z" },
  { id: "n2", storeId:"3", storeName:"Мини-маркет «Береке»",     productId:"4", productName:"Рис длиннозёрный", stock:2, minStock:6, read:false, createdAt:"2026-05-31T10:02:00Z" },
  { id: "n3", storeId:"2", storeName:"Продукты «Шанырак»",       productId:"8", productName:"Кофе растворимый", stock:1, minStock:4, read:true,  createdAt:"2026-05-31T08:55:00Z" },
];

const stores = [
  { id: "1", name: "Магазин №1 «Центральный»", address: "ул. Ленина, 15",   manager: "Алиев Б.К." },
  { id: "2", name: "Продукты «Шанырак»",       address: "пр. Абая, 88",     manager: "Сейткали Н.А." },
  { id: "3", name: "Мини-маркет «Береке»",     address: "ул. Гагарина, 32", manager: "Иванова С.П." },
];

// ── Хелперы ────────────────────────────────────────────
const photoUrl = (req, filename) =>
  filename ? `${req.protocol}://${req.get("host")}/uploads/${filename}` : null;

const checkLowStock = () => {
  products.forEach(p => {
    if (p.stock <= p.minStock) {
      const already = notifications.find(n => n.productId === p.id && !n.read);
      if (!already) {
        notifications.unshift({
          id: uuidv4(), storeId: "1", storeName: "Склад",
          productId: p.id, productName: p.name,
          stock: p.stock, minStock: p.minStock,
          read: false, createdAt: new Date().toISOString(),
        });
      }
    }
  });
};

// ═══════════════════════════════════════════════════════
//  PRODUCTS ROUTES
// ═══════════════════════════════════════════════════════

// GET /api/products — список всех товаров
app.get("/api/products", (req, res) => {
  const result = products.map(p => ({
    ...p,
    photoUrl: p.photo ? `${req.protocol}://${req.get("host")}/uploads/${p.photo}` : null,
  }));
  res.json({ success: true, data: result });
});

// GET /api/products/:id — один товар
app.get("/api/products/:id", (req, res) => {
  const p = products.find(p => p.id === req.params.id);
  if (!p) return res.status(404).json({ success: false, message: "Товар не найден" });
  res.json({ success: true, data: { ...p, photoUrl: photoUrl(req, p.photo) } });
});

// POST /api/products — создать товар (с фото или без)
app.post("/api/products", upload.single("photo"), (req, res) => {
  const { name, unit, stock, minStock, price, category } = req.body;

  if (!name || stock === undefined) {
    return res.status(400).json({ success: false, message: "Поля name и stock обязательны" });
  }

  const product = {
    id:        uuidv4(),
    name,
    unit:      unit || "",
    stock:     Number(stock),
    minStock:  Number(minStock) || 0,
    price:     Number(price)    || 0,
    category:  category || "Другое",
    photo:     req.file ? req.file.filename : null,
    createdAt: new Date().toISOString(),
  };

  products.push(product);
  checkLowStock();

  res.status(201).json({
    success: true,
    message: "Товар создан",
    data: { ...product, photoUrl: photoUrl(req, product.photo) },
  });
});

// PUT /api/products/:id — обновить товар (поля + фото)
app.put("/api/products/:id", upload.single("photo"), (req, res) => {
  const idx = products.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: "Товар не найден" });

  const old = products[idx];

  // Если пришло новое фото — удаляем старое с диска
  if (req.file && old.photo) {
    const oldPath = path.join(UPLOADS_DIR, old.photo);
    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
  }

  const updated = {
    ...old,
    name:     req.body.name     ?? old.name,
    unit:     req.body.unit     ?? old.unit,
    stock:    req.body.stock    !== undefined ? Number(req.body.stock)    : old.stock,
    minStock: req.body.minStock !== undefined ? Number(req.body.minStock) : old.minStock,
    price:    req.body.price    !== undefined ? Number(req.body.price)    : old.price,
    category: req.body.category ?? old.category,
    photo:    req.file ? req.file.filename : old.photo,
  };

  products[idx] = updated;
  checkLowStock();

  res.json({
    success: true,
    message: "Товар обновлён",
    data: { ...updated, photoUrl: photoUrl(req, updated.photo) },
  });
});

// PATCH /api/products/:id/stock — быстро изменить остаток
app.patch("/api/products/:id/stock", (req, res) => {
  const idx = products.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: "Товар не найден" });

  const { stock } = req.body;
  if (stock === undefined) return res.status(400).json({ success: false, message: "Поле stock обязательно" });

  products[idx].stock = Math.max(0, Number(stock));
  checkLowStock();

  res.json({ success: true, message: "Остаток обновлён", data: products[idx] });
});

// DELETE /api/products/:id/photo — удалить только фото
app.delete("/api/products/:id/photo", (req, res) => {
  const idx = products.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: "Товар не найден" });

  if (products[idx].photo) {
    const filePath = path.join(UPLOADS_DIR, products[idx].photo);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    products[idx].photo = null;
  }

  res.json({ success: true, message: "Фото удалено" });
});

// DELETE /api/products/:id — удалить товар полностью
app.delete("/api/products/:id", (req, res) => {
  const idx = products.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: "Товар не найден" });

  if (products[idx].photo) {
    const filePath = path.join(UPLOADS_DIR, products[idx].photo);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }

  products.splice(idx, 1);
  res.json({ success: true, message: "Товар удалён" });
});

// ═══════════════════════════════════════════════════════
//  ORDERS ROUTES
// ═══════════════════════════════════════════════════════

// GET /api/orders
app.get("/api/orders", (_req, res) => {
  res.json({ success: true, data: orders });
});

// POST /api/orders — создать заказ
app.post("/api/orders", (req, res) => {
  const { storeId, storeName, items } = req.body;
  if (!storeId || !items || !items.length) {
    return res.status(400).json({ success: false, message: "storeId и items обязательны" });
  }

  const total = items.reduce((s, i) => s + (i.price * i.qty), 0);
  const order = {
    id:        uuidv4(),
    storeId,
    storeName: storeName || stores.find(s => s.id === storeId)?.name || "Магазин",
    items,
    total,
    status:    "pending",
    createdAt: new Date().toISOString(),
  };

  orders.unshift(order);
  res.status(201).json({ success: true, message: "Заказ создан", data: order });
});

// PATCH /api/orders/:id/status — изменить статус
app.patch("/api/orders/:id/status", (req, res) => {
  const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ success: false, message: "Заказ не найден" });

  const allowed = ["pending", "confirmed", "delivered", "cancelled"];
  if (!allowed.includes(req.body.status)) {
    return res.status(400).json({ success: false, message: "Неверный статус" });
  }

  order.status = req.body.status;
  res.json({ success: true, message: "Статус обновлён", data: order });
});

// ═══════════════════════════════════════════════════════
//  NOTIFICATIONS ROUTES
// ═══════════════════════════════════════════════════════

// GET /api/notifications
app.get("/api/notifications", (_req, res) => {
  res.json({ success: true, data: notifications });
});

// PATCH /api/notifications/:id/read
app.patch("/api/notifications/:id/read", (req, res) => {
  const n = notifications.find(n => n.id === req.params.id);
  if (!n) return res.status(404).json({ success: false, message: "Не найдено" });
  n.read = true;
  res.json({ success: true, data: n });
});

// PATCH /api/notifications/read-all
app.patch("/api/notifications/read-all", (_req, res) => {
  notifications.forEach(n => (n.read = true));
  res.json({ success: true, message: "Все прочитаны" });
});

// ═══════════════════════════════════════════════════════
//  STORES ROUTES
// ═══════════════════════════════════════════════════════

app.get("/api/stores", (_req, res) => {
  res.json({ success: true, data: stores });
});

// ── Ошибка Multer ──────────────────────────────────────
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError || err.message) {
    return res.status(400).json({ success: false, message: err.message });
  }
  res.status(500).json({ success: false, message: "Внутренняя ошибка сервера" });
});

// ── Старт ──────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 ТопТрейд API запущен: http://localhost:${PORT}`);
  console.log(`📁 Фото хранятся в:     ${UPLOADS_DIR}`);
  console.log(`\nEndpoints:`);
  console.log(`  GET    /api/products`);
  console.log(`  POST   /api/products          (multipart/form-data + photo)`);
  console.log(`  PUT    /api/products/:id       (multipart/form-data + photo)`);
  console.log(`  PATCH  /api/products/:id/stock`);
  console.log(`  DELETE /api/products/:id/photo`);
  console.log(`  DELETE /api/products/:id`);
  console.log(`  GET    /api/orders`);
  console.log(`  POST   /api/orders`);
  console.log(`  PATCH  /api/orders/:id/status`);
  console.log(`  GET    /api/notifications`);
  console.log(`  PATCH  /api/notifications/:id/read`);
  console.log(`  PATCH  /api/notifications/read-all`);
  console.log(`  GET    /api/stores\n`);
});
