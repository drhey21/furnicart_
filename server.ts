import 'dotenv/config';
import express, { type Request } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  CATEGORIES,
  ORDER_STATUS_STEPS,
  PRODUCTS,
  TREE_SPECIES,
  attachProductRatings,
  calculateCartTotals,
  canSellerManageOrder,
  computeProductRatingSummary,
  filterAndSortProducts,
  filterOrdersForSeller,
  formatPeso,
  getCatalogPriceBounds,
  getSpeciesById,
  groupCartItemsBySeller,
  isSampleDisplayProduct,
  maskEmailAddress,
  summarizeSellerOrders,
  validateCheckoutPayload,
  validateLoginInput,
  validateLoginOtpCode,
  validateProductImageUrl,
  validateProductReviewInput,
  validateSellerProductInput,
  validateShipmentUpdateInput,
  validateSignUpInput,
  type AuthUser,
  type CartItemInput,
  type CheckoutPayload,
  type FurnitureCategory,
  type FurnitureProduct,
  type LoginInput,
  type OrderRecord,
  type ProductReview,
  type ProductReviewInput,
  type SellerProductInput,
  type ShipmentUpdateInput,
  type SignUpInput,
  type SortOption,
  type SvgFurnitureVariant,
  type TreeSpeciesId,
  type UserNotification,
  type UserRole,
} from './src/shared/catalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'furnicart-store.json');

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');
function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_FALLBACK_SECRET;
}

interface StoredUser extends AuthUser {
  passwordHash: string;
  tokenVersion?: number;
}

interface StoredLoginOtp {
  jti: string;
  email: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  createdAt: string;
}

interface ProductOverride {
  basePrice?: number;
  inStockCount?: number;
  leadTime?: string;
  imageUrl?: string | null;
}

interface StoreData {
  nextOrderSeq: number;
  stockByProductId: Record<string, number>;
  customProducts: FurnitureProduct[];
  productOverrides: Record<string, ProductOverride>;
  orders: OrderRecord[];
  users: StoredUser[];
  notifications: UserNotification[];
  reviews: ProductReview[];
  loginOtps: Record<string, StoredLoginOtp>;
}

function backfillOrderShipment(order: OrderRecord): OrderRecord {
  if (order.shipment && Array.isArray(order.shipment.history)) {
    return order;
  }
  const suffix = order.orderNumber.replace(/^FC-/i, '');
  return {
    ...order,
    shipment: {
      courier: 'In-House Timber Fleet',
      trackingNumber: `FC-TRK-${suffix}`,
      estimatedDelivery: '3–5 business days',
      currentLocation: 'Manila Timber Workshop',
      updatedAt: order.createdAt,
      history: [
        {
          id: `evt_${suffix}`,
          status: order.status ?? 'Confirmed',
          location: 'Manila Timber Workshop',
          note: 'Order received and queued for timber preparation.',
          timestamp: order.createdAt,
          updatedBy: 'FurniCart Timber Studio',
        },
      ],
    },
  };
}

function ensureStore(): StoreData {
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path configuration');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initialStock: Record<string, number> = {};
    for (const p of PRODUCTS) {
      initialStock[p.id] = p.inStockCount;
    }
    const initialData: StoreData = {
      nextOrderSeq: 1001,
      stockByProductId: initialStock,
      customProducts: [],
      productOverrides: {},
      orders: [],
      users: [],
      notifications: [],
      reviews: [],
      loginOtps: {},
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initialData, null, 2), 'utf-8');
    return initialData;
  }

  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    const customProducts = Array.isArray(parsed.customProducts) ? parsed.customProducts : [];
    const stockByProductId: Record<string, number> = {
      ...(parsed.stockByProductId && typeof parsed.stockByProductId === 'object'
        ? parsed.stockByProductId
        : {}),
    };
    for (const p of [...PRODUCTS, ...customProducts]) {
      const saved = stockByProductId[p.id];
      stockByProductId[p.id] = typeof saved === 'number' && saved >= 0 ? saved : p.inStockCount;
    }
    const users = Array.isArray(parsed.users)
      ? parsed.users.map((u) => ({
          ...u,
          role: (u.role === 'seller' ? 'seller' : 'customer') as UserRole,
          tokenVersion: typeof u.tokenVersion === 'number' ? u.tokenVersion : 0,
        }))
      : [];
    const orders = Array.isArray(parsed.orders)
      ? parsed.orders.map((o) => backfillOrderShipment(o))
      : [];
    return {
      nextOrderSeq: typeof parsed.nextOrderSeq === 'number' ? parsed.nextOrderSeq : 1001,
      stockByProductId,
      customProducts,
      productOverrides:
        parsed.productOverrides && typeof parsed.productOverrides === 'object'
          ? parsed.productOverrides
          : {},
      orders,
      users,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
      loginOtps:
        parsed.loginOtps && typeof parsed.loginOtps === 'object' ? parsed.loginOtps : {},
    };
  } catch {
    const fallbackStock: Record<string, number> = {};
    for (const p of PRODUCTS) {
      fallbackStock[p.id] = p.inStockCount;
    }
    return {
      nextOrderSeq: 1001,
      stockByProductId: fallbackStock,
      customProducts: [],
      productOverrides: {},
      orders: [],
      users: [],
      notifications: [],
      reviews: [],
      loginOtps: {},
    };
  }
}

function saveStore(data: StoreData): void {
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path configuration');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = path.resolve(DATA_DIR, `furnicart-store.${process.pid}.tmp.json`);
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

function createSessionToken(userId: string, tokenVersion = 0): string {
  const payload = {
    sub: userId,
    ver: tokenVersion,
    iat: Date.now(),
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function hashLoginOtp(userId: string, jti: string, code: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(`login-otp:${userId}:${jti}:${code}`)
    .digest('hex');
}

function createLoginChallengeToken(userId: string, jti: string, expiresAt: number): string {
  const payload = { sub: userId, jti, exp: expiresAt };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`login-challenge:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyLoginChallengeToken(
  token: string
): { sub: string; jti: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`login-challenge:${encoded}`)
    .digest('base64url');

  try {
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      sub?: string;
      jti?: string;
      exp?: number;
    };
    if (
      typeof decoded.sub !== 'string' ||
      typeof decoded.jti !== 'string' ||
      typeof decoded.exp !== 'number' ||
      decoded.exp < Date.now()
    ) {
      return null;
    }
    return { sub: decoded.sub, jti: decoded.jti, exp: decoded.exp };
  } catch {
    return null;
  }
}

function toPublicUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role === 'seller' ? 'seller' : 'customer',
    shopName: user.shopName,
    createdAt: user.createdAt,
  };
}

function authenticateRequest(req: Request, store: StoreData): AuthUser | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  try {
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      sub?: string;
      ver?: number;
      exp?: number;
    };
    if (!decoded.sub || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    const found = store.users.find((u) => u.id === decoded.sub);
    if (!found) return null;
    const currentVer = typeof found.tokenVersion === 'number' ? found.tokenVersion : 0;
    const tokenVer = typeof decoded.ver === 'number' ? decoded.ver : 0;
    if (tokenVer !== currentVer) return null;
    return toPublicUser(found);
  } catch {
    return null;
  }
}

function getUserNotifications(store: StoreData, userId: string): UserNotification[] {
  return store.notifications
    .filter((n) => n.userId === userId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, 50);
}

function getLiveProducts(store: StoreData): FurnitureProduct[] {
  const studioProducts: FurnitureProduct[] = PRODUCTS.map((p) => ({
    ...p,
    sellerId: 'studio',
    sellerName: 'Studio Sample Display',
    isSampleDisplay: true,
  }));

  const customProducts: FurnitureProduct[] = store.customProducts.map((p) => {
    const ov = store.productOverrides[p.id];
    const resolvedImage =
      ov?.imageUrl === null ? undefined : typeof ov?.imageUrl === 'string' ? ov.imageUrl : p.imageUrl;
    return {
      ...p,
      basePrice: typeof ov?.basePrice === 'number' ? ov.basePrice : p.basePrice,
      leadTime: typeof ov?.leadTime === 'string' ? ov.leadTime : p.leadTime,
      inStockCount: store.stockByProductId[p.id] ?? ov?.inStockCount ?? p.inStockCount,
      imageUrl: resolvedImage,
      isSampleDisplay: false,
    };
  });

  return attachProductRatings([...customProducts, ...studioProducts], store.reviews);
}

function getSellerProducts(store: StoreData, sellerId: string): FurnitureProduct[] {
  return getLiveProducts(store).filter(
    (p) => !isSampleDisplayProduct(p) && p.sellerId === sellerId
  );
}

function defaultSvgForCategory(category: Exclude<FurnitureCategory, 'All'>): SvgFurnitureVariant {
  switch (category) {
    case 'Chairs':
      return 'lounge-chair';
    case 'Tables':
      return 'coffee-table';
    case 'Beds':
      return 'nightstand';
    case 'Sofas':
      return 'lounge-chair';
    case 'Storage':
      return 'bookshelf';
    case 'Desks':
      return 'writing-desk';
    default:
      return 'lounge-chair';
  }
}

function detectCardBrand(digits: string): string {
  if (digits.startsWith('4')) return 'Visa';
  if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  return 'Card';
}

function maskPhone(phone: string): string {
  const clean = phone.replace(/\D/g, '');
  if (clean.length <= 4) return clean;
  return `•••• ${clean.slice(-4)}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1536kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'furnicart-api' });
  });

  // Authentication Routes
  app.post('/api/auth/signup', (req, res) => {
    const body = req.body as Partial<SignUpInput>;
    const role: UserRole = body?.role === 'seller' ? 'seller' : 'customer';
    const payload: SignUpInput = {
      fullName: typeof body?.fullName === 'string' ? body.fullName : '',
      email: typeof body?.email === 'string' ? body.email : '',
      password: typeof body?.password === 'string' ? body.password : '',
      phone: typeof body?.phone === 'string' ? body.phone : '',
      role,
      shopName: typeof body?.shopName === 'string' ? body.shopName : '',
    };

    const validation = validateSignUpInput(payload);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please check your registration details.',
        errors: validation.errors,
      });
      return;
    }

    const normalizedEmail = payload.email.trim().toLowerCase();
    const store = ensureStore();
    if (store.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      res.status(409).json({
        error: 'An account with this email already exists. Please log in instead.',
        errors: { email: 'Email is already registered.' },
      });
      return;
    }

    const newUser: StoredUser = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      fullName: payload.fullName.trim().slice(0, 80),
      email: normalizedEmail,
      phone: payload.phone ? payload.phone.trim().slice(0, 24) : '',
      role,
      shopName: role === 'seller' && payload.shopName ? payload.shopName.trim().slice(0, 60) : undefined,
      createdAt: new Date().toISOString(),
      passwordHash: hashPassword(payload.password),
    };

    const firstName = newUser.fullName.split(/\s+/)[0] || 'there';
    const welcomeNotification: UserNotification = {
      id: `notif_${crypto.randomBytes(6).toString('hex')}`,
      userId: newUser.id,
      title:
        role === 'seller'
          ? `Welcome to Seller Center, ${firstName}!`
          : `Welcome to FurniCart, ${firstName}!`,
      message:
        role === 'seller'
          ? `${newUser.shopName ?? 'Your workshop'} is active. Manage listings, inventory, and customer shipment trackers here.`
          : 'Your account is ready. Your timber orders, freight updates, and receipts will appear here.',
      category: 'welcome',
      read: false,
      createdAt: new Date().toISOString(),
    };

    store.users.push(newUser);
    store.notifications.unshift(welcomeNotification);
    saveStore(store);

    const token = createSessionToken(newUser.id, newUser.tokenVersion ?? 0);
    const user = toPublicUser(newUser);
    res.status(201).json({
      token,
      user,
      notifications: getUserNotifications(store, newUser.id),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = req.body as Partial<LoginInput>;
    const payload: LoginInput = {
      email: typeof body?.email === 'string' ? body.email : '',
      password: typeof body?.password === 'string' ? body.password : '',
    };

    const validation = validateLoginInput(payload);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please enter a valid email and password.',
        errors: validation.errors,
      });
      return;
    }

    const normalizedEmail = payload.email.trim().toLowerCase();
    const store = ensureStore();
    const existing = store.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!existing || !verifyPassword(payload.password, existing.passwordHash)) {
      res.status(401).json({
        error: 'Invalid email or password.',
      });
      return;
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    const jti = crypto.randomBytes(8).toString('hex');
    const expiresAt = Date.now() + 5 * 60 * 1000;
    const nowIso = new Date().toISOString();
    const maskedEmail = maskEmailAddress(existing.email);

    store.loginOtps[existing.id] = {
      jti,
      email: existing.email.toLowerCase(),
      codeHash: hashLoginOtp(existing.id, jti, code),
      expiresAt,
      attempts: 0,
      createdAt: nowIso,
    };

    store.notifications.unshift({
      id: `notif_${crypto.randomBytes(6).toString('hex')}`,
      userId: existing.id,
      title: 'Login Verification Code Sent',
      message: `A 6-digit one-time verification code was sent to ${maskedEmail} for sign-in.`,
      category: 'account',
      read: false,
      createdAt: nowIso,
    });
    if (store.notifications.length > 400) {
      store.notifications = store.notifications.slice(0, 400);
    }
    saveStore(store);

    const challengeToken = createLoginChallengeToken(existing.id, jti, expiresAt);
    res.json({
      requiresOtp: true,
      challengeToken,
      maskedEmail,
      expiresInSeconds: 300,
      deliveryChannel: 'preview',
      previewCode: code,
    });
  });

  app.post('/api/auth/login/resend-otp', (req, res) => {
    const body = req.body as { challengeToken?: unknown };
    const challengeToken = typeof body?.challengeToken === 'string' ? body.challengeToken : '';
    const parsedChallenge = verifyLoginChallengeToken(challengeToken);
    if (!parsedChallenge) {
      res.status(401).json({
        error: 'Your verification session expired. Please log in again with your password.',
      });
      return;
    }

    const store = ensureStore();
    const existing = store.users.find((u) => u.id === parsedChallenge.sub);
    if (!existing) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }

    const activeRecord = store.loginOtps[existing.id];
    if (!activeRecord || activeRecord.jti !== parsedChallenge.jti) {
      res.status(401).json({
        error: 'Verification challenge is no longer active. Please log in again.',
      });
      return;
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    const nextJti = crypto.randomBytes(8).toString('hex');
    const expiresAt = Date.now() + 5 * 60 * 1000;
    const nowIso = new Date().toISOString();
    const maskedEmail = maskEmailAddress(existing.email);

    store.loginOtps[existing.id] = {
      jti: nextJti,
      email: existing.email.toLowerCase(),
      codeHash: hashLoginOtp(existing.id, nextJti, code),
      expiresAt,
      attempts: 0,
      createdAt: nowIso,
    };

    store.notifications.unshift({
      id: `notif_${crypto.randomBytes(6).toString('hex')}`,
      userId: existing.id,
      title: 'New Login Verification Code Sent',
      message: `A new 6-digit verification code was sent to ${maskedEmail}.`,
      category: 'account',
      read: false,
      createdAt: nowIso,
    });
    if (store.notifications.length > 400) {
      store.notifications = store.notifications.slice(0, 400);
    }
    saveStore(store);

    const nextChallengeToken = createLoginChallengeToken(existing.id, nextJti, expiresAt);
    res.json({
      sent: true,
      challengeToken: nextChallengeToken,
      maskedEmail,
      expiresInSeconds: 300,
      deliveryChannel: 'preview',
      previewCode: code,
    });
  });

  app.post('/api/auth/login/verify-otp', (req, res) => {
    const body = req.body as { challengeToken?: unknown; code?: unknown };
    const challengeToken = typeof body?.challengeToken === 'string' ? body.challengeToken : '';
    const code = typeof body?.code === 'string' ? body.code : '';

    const parsedChallenge = verifyLoginChallengeToken(challengeToken);
    if (!parsedChallenge) {
      res.status(401).json({
        error: 'Your verification session expired. Please enter your email and password again.',
      });
      return;
    }

    const validation = validateLoginOtpCode(code);
    if (!validation.valid) {
      res.status(400).json({
        error: validation.errors.code ?? 'Please enter the 6-digit verification code.',
        errors: validation.errors,
      });
      return;
    }

    const store = ensureStore();
    const existing = store.users.find((u) => u.id === parsedChallenge.sub);
    if (!existing) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }

    const otpRecord = store.loginOtps[existing.id];
    if (
      !otpRecord ||
      otpRecord.jti !== parsedChallenge.jti ||
      otpRecord.expiresAt < Date.now()
    ) {
      delete store.loginOtps[existing.id];
      saveStore(store);
      res.status(400).json({
        error: 'Your verification code has expired. Please request a new code or log in again.',
        errors: { code: 'Verification code expired.' },
      });
      return;
    }

    if (otpRecord.attempts >= 5) {
      delete store.loginOtps[existing.id];
      saveStore(store);
      res.status(429).json({
        error: 'Too many incorrect verification attempts. Please log in again with your password.',
        errors: { code: 'Too many incorrect attempts.' },
      });
      return;
    }

    const candidateBuf = Buffer.from(
      hashLoginOtp(existing.id, otpRecord.jti, code.trim()),
      'hex'
    );
    const expectedBuf = Buffer.from(otpRecord.codeHash, 'hex');
    const matches =
      candidateBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(candidateBuf, expectedBuf);

    if (!matches) {
      otpRecord.attempts += 1;
      saveStore(store);
      const remaining = Math.max(0, 5 - otpRecord.attempts);
      res.status(400).json({
        error: `Incorrect verification code. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} remaining.`,
        errors: { code: 'Incorrect 6-digit verification code.' },
      });
      return;
    }

    delete store.loginOtps[existing.id];
    saveStore(store);

    const token = createSessionToken(existing.id, existing.tokenVersion ?? 0);
    const user = toPublicUser(existing);
    res.json({
      token,
      user,
      notifications: getUserNotifications(store, existing.id),
    });
  });

  app.get('/api/auth/me', (req, res) => {
    const store = ensureStore();
    const user = authenticateRequest(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const notifications = getUserNotifications(store, user.id);
    res.json({
      user,
      unreadCount: notifications.filter((n) => !n.read).length,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const store = ensureStore();
    const user = authenticateRequest(req, store);
    if (user) {
      const storedUser = store.users.find((u) => u.id === user.id);
      if (storedUser) {
        storedUser.tokenVersion = (storedUser.tokenVersion ?? 0) + 1;
      }
      delete store.loginOtps[user.id];
      saveStore(store);
    }
    res.json({ ok: true });
  });

  // Notification Routes
  app.get('/api/notifications', (req, res) => {
    const store = ensureStore();
    const user = authenticateRequest(req, store);
    if (!user) {
      res.status(401).json({ error: 'Please log in to view saved notifications.' });
      return;
    }
    const notifications = getUserNotifications(store, user.id);
    res.json({
      notifications,
      unreadCount: notifications.filter((n) => !n.read).length,
    });
  });

  app.patch('/api/notifications/:id/read', (req, res) => {
    const store = ensureStore();
    const user = authenticateRequest(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const notif = store.notifications.find((n) => n.id === req.params.id && n.userId === user.id);
    if (!notif) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    notif.read = true;
    saveStore(store);
    const notifications = getUserNotifications(store, user.id);
    res.json({
      notifications,
      unreadCount: notifications.filter((n) => !n.read).length,
    });
  });

  app.post('/api/notifications/read-all', (req, res) => {
    const store = ensureStore();
    const user = authenticateRequest(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    for (const notif of store.notifications) {
      if (notif.userId === user.id) {
        notif.read = true;
      }
    }
    saveStore(store);
    const notifications = getUserNotifications(store, user.id);
    res.json({
      notifications,
      unreadCount: 0,
    });
  });

  app.delete('/api/notifications/:id', (req, res) => {
    const store = ensureStore();
    const user = authenticateRequest(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const before = store.notifications.length;
    store.notifications = store.notifications.filter(
      (n) => !(n.id === req.params.id && n.userId === user.id)
    );
    if (store.notifications.length === before) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    saveStore(store);
    const notifications = getUserNotifications(store, user.id);
    res.json({
      notifications,
      unreadCount: notifications.filter((n) => !n.read).length,
    });
  });

  // Catalog Routes
  app.get('/api/catalog', (_req, res) => {
    const store = ensureStore();
    const products = getLiveProducts(store);
    res.json({
      categories: CATEGORIES,
      treeSpecies: TREE_SPECIES,
      products,
      priceBounds: getCatalogPriceBounds(products),
    });
  });

  app.get('/api/products', (req, res) => {
    const store = ensureStore();
    const products = getLiveProducts(store);

    const categoryRaw = typeof req.query.category === 'string' ? req.query.category : 'All';
    const category = CATEGORIES.includes(categoryRaw as FurnitureCategory)
      ? (categoryRaw as FurnitureCategory)
      : 'All';

    const speciesRaw = typeof req.query.species === 'string' ? req.query.species : 'all';
    const speciesValid =
      speciesRaw === 'all' || TREE_SPECIES.some((s) => s.id === speciesRaw);
    const species = speciesValid ? (speciesRaw as TreeSpeciesId | 'all') : 'all';

    const minPrice =
      typeof req.query.minPrice === 'string' && req.query.minPrice !== ''
        ? Math.max(0, Number(req.query.minPrice) || 0)
        : 0;
    const maxPrice =
      typeof req.query.maxPrice === 'string' && req.query.maxPrice !== ''
        ? Math.max(0, Number(req.query.maxPrice) || 999999)
        : 999999;

    const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 100) : '';
    const sortRaw = typeof req.query.sort === 'string' ? req.query.sort : 'featured';
    const sort: SortOption = ['featured', 'rating-desc', 'price-asc', 'price-desc', 'name-asc'].includes(sortRaw)
      ? (sortRaw as SortOption)
      : 'featured';

    const filtered = filterAndSortProducts(products, {
      category,
      species,
      minPrice,
      maxPrice,
      search,
      sort,
    });

    res.json({
      products: filtered,
      totalCount: filtered.length,
    });
  });

  // Product Reviews & Star-Rating Routes
  app.get('/api/products/:id/reviews', (req, res) => {
    const store = ensureStore();
    const products = getLiveProducts(store);
    const product = products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Furniture product not found.' });
      return;
    }
    const reviews = store.reviews
      .filter((r) => r.productId === product.id)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    res.json({
      productId: product.id,
      summary: computeProductRatingSummary(store.reviews, product.id),
      reviews,
    });
  });

  app.post('/api/products/:id/reviews', (req, res) => {
    const store = ensureStore();
    const products = getLiveProducts(store);
    const product = products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Furniture product not found.' });
      return;
    }

    const authUser = authenticateRequest(req, store);
    if (authUser?.role === 'seller') {
      res.status(403).json({
        error: 'Seller accounts cannot submit product reviews. Switch to a Customer account to review furniture.',
      });
      return;
    }

    const body = req.body as Partial<ProductReviewInput>;
    const payload: ProductReviewInput = {
      authorName: authUser
        ? authUser.fullName
        : typeof body?.authorName === 'string'
          ? body.authorName
          : '',
      rating: Number(body?.rating),
      title: typeof body?.title === 'string' ? body.title : '',
      comment: typeof body?.comment === 'string' ? body.comment : '',
      speciesId:
        typeof body?.speciesId === 'string' && body.speciesId.trim().length > 0
          ? (body.speciesId.trim() as TreeSpeciesId)
          : undefined,
    };

    const validation = validateProductReviewInput(payload, product.availableSpecies);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please check your review details.',
        errors: validation.errors,
      });
      return;
    }

    const verifiedPurchase = Boolean(
      authUser &&
        store.orders.some(
          (o) =>
            o.userId === authUser.id &&
            o.quote.items.some((item) => item.productId === product.id)
        )
    );

    const speciesObj = payload.speciesId ? getSpeciesById(payload.speciesId) : undefined;
    const nowIso = new Date().toISOString();
    const review: ProductReview = {
      id: `rev_${crypto.randomBytes(6).toString('hex')}`,
      productId: product.id,
      authorId: authUser?.id,
      authorName: payload.authorName.trim().slice(0, 60),
      rating: payload.rating,
      title: payload.title?.trim() ? payload.title.trim().slice(0, 80) : undefined,
      comment: payload.comment.trim().slice(0, 600),
      speciesId: payload.speciesId,
      speciesName: speciesObj?.name,
      verifiedPurchase,
      createdAt: nowIso,
    };

    store.reviews.unshift(review);
    if (store.reviews.length > 500) {
      store.reviews = store.reviews.slice(0, 500);
    }

    if (product.sellerId && product.sellerId !== 'studio') {
      const owningSeller = store.users.find(
        (u) => u.role === 'seller' && u.id === product.sellerId
      );
      if (owningSeller) {
        store.notifications.unshift({
          id: `notif_${crypto.randomBytes(6).toString('hex')}`,
          userId: owningSeller.id,
          title: `New ${review.rating}★ Review · ${product.name}`,
          message: `${review.authorName}: "${review.comment.slice(0, 90)}${review.comment.length > 90 ? '...' : ''}"`,
          category: 'account',
          read: false,
          createdAt: nowIso,
        });
        if (store.notifications.length > 400) {
          store.notifications = store.notifications.slice(0, 400);
        }
      }
    }

    saveStore(store);

    const reviews = store.reviews
      .filter((r) => r.productId === product.id)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    res.status(201).json({
      review,
      summary: computeProductRatingSummary(store.reviews, product.id),
      reviews,
    });
  });

  app.post('/api/checkout/quote', (req, res) => {
    const body = req.body as { items?: unknown };
    if (!body || !Array.isArray(body.items)) {
      res.status(400).json({ error: 'Invalid cart items array.' });
      return;
    }

    const sanitizedItems: CartItemInput[] = body.items
      .filter(
        (entry): entry is CartItemInput =>
          typeof entry === 'object' &&
          entry !== null &&
          typeof (entry as CartItemInput).productId === 'string' &&
          typeof (entry as CartItemInput).speciesId === 'string' &&
          typeof (entry as CartItemInput).quantity === 'number'
      )
      .slice(0, 50);

    const store = ensureStore();
    const products = getLiveProducts(store);
    const quote = calculateCartTotals(sanitizedItems, products);
    res.json({ quote });
  });

  app.post('/api/orders', (req, res) => {
    const payload = req.body as CheckoutPayload;
    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ error: 'Invalid order payload.' });
      return;
    }

    const store = ensureStore();
    const authUser = authenticateRequest(req, store);
    if (authUser?.role === 'seller') {
      res.status(403).json({
        error: 'Seller accounts cannot place buyer orders. Log out or switch to a Customer account to buy furniture.',
      });
      return;
    }

    const products = getLiveProducts(store);
    const validation = validateCheckoutPayload(payload, products);

    if (!validation.valid) {
      res.status(400).json({
        error: 'Please review the highlighted checkout fields.',
        errors: validation.errors,
      });
      return;
    }

    const fullQuote = calculateCartTotals(payload.items, products);
    const sellerGroups = groupCartItemsBySeller(payload.items, products);
    if (fullQuote.items.length === 0 || fullQuote.total <= 0 || sellerGroups.length === 0) {
      res.status(400).json({ error: 'Your cart contains no valid orderable seller furniture.' });
      return;
    }

    // Aggregate requested quantity per productId across cart entries and check stock atomically
    const qtyByProductId = new Map<string, number>();
    for (const item of fullQuote.items) {
      qtyByProductId.set(item.productId, (qtyByProductId.get(item.productId) ?? 0) + item.quantity);
    }
    for (const [productId, requestedQty] of qtyByProductId.entries()) {
      const product = products.find((p) => p.id === productId);
      const current = store.stockByProductId[productId] ?? product?.inStockCount ?? 0;
      if (current < requestedQty) {
        res.status(409).json({
          error: `Insufficient stock for ${product?.name ?? productId}. Available: ${current}.`,
        });
        return;
      }
    }
    for (const [productId, requestedQty] of qtyByProductId.entries()) {
      const current = store.stockByProductId[productId] ?? 0;
      store.stockByProductId[productId] = current - requestedQty;
    }

    const refSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    let paymentStatus: OrderRecord['paymentStatus'] = 'Paid';
    let paymentSummary = '';
    let paymentReference = `PAY-${refSuffix}`;

    if (payload.payment.method === 'card') {
      const digits = (payload.payment.cardNumber ?? '').replace(/\D/g, '');
      const brand = detectCardBrand(digits);
      paymentSummary = `${brand} ending in •••• ${digits.slice(-4)}`;
    } else if (payload.payment.method === 'ewallet') {
      const provider = payload.payment.walletProvider ?? 'GCash';
      const masked = maskPhone(payload.payment.walletPhone ?? '');
      paymentSummary = `${provider} (${masked})`;
    } else if (payload.payment.method === 'bank_transfer') {
      paymentSummary = `${payload.payment.bankName?.trim()} Transfer`;
      paymentReference = payload.payment.transferReference?.trim().toUpperCase() || paymentReference;
    } else {
      paymentStatus = 'Pending COD Collection';
      paymentSummary = 'Cash on Delivery';
      paymentReference = `COD-${refSuffix}`;
    }

    const nowIso = new Date().toISOString();
    const createdOrders: OrderRecord[] = [];
    const customerNotifications: UserNotification[] = [];

    for (const group of sellerGroups) {
      const groupQuote = calculateCartTotals(group.items, products);
      const orderNumber = `FC-${store.nextOrderSeq}`;
      store.nextOrderSeq += 1;

      const order: OrderRecord = {
        orderNumber,
        userId: authUser?.id,
        sellerId: group.sellerId,
        sellerName: group.sellerName,
        createdAt: nowIso,
        status: 'Confirmed',
        paymentStatus,
        paymentMethod: payload.payment.method,
        paymentSummary,
        paymentReference,
        shipping: {
          fullName: payload.shipping.fullName.trim(),
          email: payload.shipping.email.trim(),
          phone: payload.shipping.phone.trim(),
          address: payload.shipping.address.trim(),
          city: payload.shipping.city.trim(),
          postalCode: payload.shipping.postalCode.trim(),
          notes: payload.shipping.notes ? payload.shipping.notes.trim().slice(0, 300) : '',
        },
        quote: groupQuote,
        shipment: {
          courier: 'In-House Timber Fleet',
          trackingNumber: `FC-TRK-${orderNumber.replace('FC-', '')}`,
          estimatedDelivery: '3–5 business days',
          currentLocation: `${group.sellerName} Workshop`,
          updatedAt: nowIso,
          history: [
            {
              id: `evt_${crypto.randomBytes(4).toString('hex')}`,
              status: 'Confirmed',
              location: `${group.sellerName} Workshop`,
              note: `Order received by ${group.sellerName} and queued for timber preparation.`,
              timestamp: nowIso,
              updatedBy: group.sellerName,
            },
          ],
        },
      };

      createdOrders.push(order);
      store.orders.unshift(order);

      const orderNotification: UserNotification = {
        id: `notif_${crypto.randomBytes(6).toString('hex')}`,
        userId: authUser?.id,
        title: `Order ${orderNumber} Confirmed`,
        message: `${group.sellerName} · ${groupQuote.itemCount} ${groupQuote.itemCount === 1 ? 'piece' : 'pieces'} · ${formatPeso(groupQuote.total)} (${paymentSummary}).`,
        category: 'order',
        read: false,
        createdAt: nowIso,
        orderNumber,
      };
      customerNotifications.push(orderNotification);
      if (authUser) {
        store.notifications.unshift(orderNotification);
      }

      // Notify ONLY the owning seller whose products were ordered
      const owningSeller = store.users.find(
        (u) => u.role === 'seller' && u.id === group.sellerId
      );
      if (owningSeller) {
        store.notifications.unshift({
          id: `notif_${crypto.randomBytes(6).toString('hex')}`,
          userId: owningSeller.id,
          title: `New Order ${orderNumber}`,
          message: `${order.shipping.fullName} (${order.shipping.city}) ordered ${groupQuote.itemCount} ${groupQuote.itemCount === 1 ? 'piece' : 'pieces'} · ${formatPeso(groupQuote.total)}.`,
          category: 'order',
          read: false,
          createdAt: nowIso,
          orderNumber,
        });
      }
    }

    if (store.orders.length > 100) {
      store.orders = store.orders.slice(0, 100);
    }
    if (store.notifications.length > 400) {
      store.notifications = store.notifications.slice(0, 400);
    }
    saveStore(store);

    res.status(201).json({
      order: createdOrders[0],
      orders: createdOrders,
      notification: customerNotifications[0],
    });
  });

  app.get('/api/orders', (req, res) => {
    const store = ensureStore();
    const authUser = authenticateRequest(req, store);
    const orderNumberQuery =
      typeof req.query.orderNumber === 'string' ? req.query.orderNumber.trim().toUpperCase() : '';

    if (orderNumberQuery) {
      const requestedTokens = orderNumberQuery
        .split(/[,\s]+/)
        .map((t) => t.trim())
        .filter(Boolean);
      const matched = store.orders.filter((o) =>
        requestedTokens.includes(o.orderNumber.toUpperCase())
      );
      res.json({ orders: matched });
      return;
    }

    if (authUser) {
      const userOrders = store.orders.filter((o) => o.userId === authUser.id).slice(0, 25);
      res.json({ orders: userOrders });
      return;
    }

    res.json({ orders: [] });
  });

  app.get('/api/orders/:orderNumber', (req, res) => {
    const store = ensureStore();
    const target = req.params.orderNumber.trim().toUpperCase();
    const found = store.orders.find((o) => o.orderNumber.toUpperCase() === target);
    if (!found) {
      res.status(404).json({ error: `Order ${target} not found.` });
      return;
    }
    res.json({ order: found });
  });

  // Seller Center Routes (Strict RBAC + Per-Seller Resource Isolation)
  app.get('/api/seller/overview', (req, res) => {
    const store = ensureStore();
    const user = authenticateRequest(req, store);
    if (!user) {
      res.status(401).json({ error: 'Please log in with a Seller account.' });
      return;
    }
    if (user.role !== 'seller') {
      res.status(403).json({ error: 'Seller account required to access Seller Center.' });
      return;
    }
    const liveProducts = getLiveProducts(store);
    const sellerProducts = getSellerProducts(store, user.id);
    const sellerOrders = filterOrdersForSeller(store.orders, user.id, liveProducts);
    res.json({
      products: sellerProducts,
      orders: sellerOrders,
      summary: summarizeSellerOrders(sellerOrders),
      statuses: ORDER_STATUS_STEPS,
    });
  });

  app.post('/api/seller/products', (req, res) => {
    const store = ensureStore();
    const seller = authenticateRequest(req, store);
    if (!seller) {
      res.status(401).json({ error: 'Please log in with a Seller account.' });
      return;
    }
    if (seller.role !== 'seller') {
      res.status(403).json({ error: 'Only Seller accounts can create furniture listings.' });
      return;
    }

    const body = req.body as Partial<SellerProductInput>;
    const payload: SellerProductInput = {
      name: typeof body?.name === 'string' ? body.name : '',
      category: typeof body?.category === 'string' ? (body.category as Exclude<FurnitureCategory, 'All'>) : 'Chairs',
      basePrice: Number(body?.basePrice),
      inStockCount: Number(body?.inStockCount),
      dimensions: typeof body?.dimensions === 'string' ? body.dimensions : '',
      weightKg: Number(body?.weightKg),
      leadTime: typeof body?.leadTime === 'string' ? body.leadTime : '',
      description: typeof body?.description === 'string' ? body.description : '',
      availableSpecies: Array.isArray(body?.availableSpecies) ? (body.availableSpecies as TreeSpeciesId[]) : [],
      defaultSpecies: typeof body?.defaultSpecies === 'string' ? (body.defaultSpecies as TreeSpeciesId) : 'narra',
      imageUrl: typeof body?.imageUrl === 'string' ? body.imageUrl : undefined,
    };

    const validation = validateSellerProductInput(payload);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please check the product listing details.',
        errors: validation.errors,
      });
      return;
    }

    const imageCheck = validateProductImageUrl(payload.imageUrl);
    const id = `prod-seller-${crypto.randomBytes(5).toString('hex')}`;
    const skuPrefix = payload.category.slice(0, 3).toUpperCase();
    const skuNum = 700 + store.customProducts.length + 1;
    const newProduct: FurnitureProduct = {
      id,
      sku: `FC-${skuPrefix}-${skuNum}`,
      name: payload.name.trim().slice(0, 90),
      category: payload.category,
      basePrice: Math.round(payload.basePrice),
      dimensions: payload.dimensions.trim().slice(0, 60),
      weightKg: Math.round(payload.weightKg * 10) / 10,
      description: payload.description.trim().slice(0, 400),
      defaultSpecies: payload.defaultSpecies,
      availableSpecies: payload.availableSpecies,
      imageUrl: imageCheck.normalized,
      svgVariant: defaultSvgForCategory(payload.category),
      inStockCount: payload.inStockCount,
      leadTime: payload.leadTime.trim().slice(0, 40),
      featuredRank: 100 + store.customProducts.length,
      sellerId: seller.id,
      sellerName: seller.shopName || seller.fullName,
      isSampleDisplay: false,
    };

    store.customProducts.unshift(newProduct);
    store.stockByProductId[newProduct.id] = newProduct.inStockCount;
    saveStore(store);

    res.status(201).json({
      product: newProduct,
      products: getSellerProducts(store, seller.id),
    });
  });

  app.patch('/api/seller/products/:id', (req, res) => {
    const store = ensureStore();
    const seller = authenticateRequest(req, store);
    if (!seller) {
      res.status(401).json({ error: 'Please log in with a Seller account.' });
      return;
    }
    if (seller.role !== 'seller') {
      res.status(403).json({ error: 'Only Seller accounts can edit published furniture.' });
      return;
    }

    const productId = req.params.id;
    const customMatch = store.customProducts.find((p) => p.id === productId);
    const studioMatch = PRODUCTS.find((p) => p.id === productId);

    if (!customMatch) {
      if (studioMatch) {
        res.status(403).json({
          error: 'Sample studio display pieces cannot be edited. Publish your own furniture listing to edit it.',
        });
        return;
      }
      res.status(404).json({ error: 'Furniture listing not found.' });
      return;
    }
    if (customMatch.sellerId !== seller.id) {
      res.status(403).json({ error: 'You can only edit furniture published by your own seller account.' });
      return;
    }

    const body = req.body as Partial<SellerProductInput> & { imageUrl?: unknown };
    const currentStock = store.stockByProductId[productId] ?? customMatch.inStockCount;

    let nextImageUrl: string | undefined = customMatch.imageUrl;
    if (body.imageUrl !== undefined) {
      if (body.imageUrl === null || (typeof body.imageUrl === 'string' && body.imageUrl.trim() === '')) {
        nextImageUrl = undefined;
      } else {
        const imgCheck = validateProductImageUrl(body.imageUrl);
        if (!imgCheck.valid) {
          res.status(400).json({
            error: imgCheck.error ?? 'Invalid product image.',
            errors: { imageUrl: imgCheck.error ?? 'Invalid product image.' },
          });
          return;
        }
        nextImageUrl = imgCheck.normalized;
      }
    }

    const merged: SellerProductInput = {
      name: typeof body.name === 'string' ? body.name : customMatch.name,
      category:
        typeof body.category === 'string'
          ? (body.category as Exclude<FurnitureCategory, 'All'>)
          : customMatch.category,
      basePrice: body.basePrice !== undefined ? Number(body.basePrice) : customMatch.basePrice,
      inStockCount: body.inStockCount !== undefined ? Number(body.inStockCount) : currentStock,
      dimensions: typeof body.dimensions === 'string' ? body.dimensions : customMatch.dimensions,
      weightKg: body.weightKg !== undefined ? Number(body.weightKg) : customMatch.weightKg,
      leadTime: typeof body.leadTime === 'string' ? body.leadTime : customMatch.leadTime,
      description: typeof body.description === 'string' ? body.description : customMatch.description,
      availableSpecies: Array.isArray(body.availableSpecies)
        ? (body.availableSpecies as TreeSpeciesId[])
        : customMatch.availableSpecies,
      defaultSpecies:
        typeof body.defaultSpecies === 'string'
          ? (body.defaultSpecies as TreeSpeciesId)
          : customMatch.defaultSpecies,
      imageUrl: nextImageUrl,
    };

    const validation = validateSellerProductInput(merged);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please check the edited furniture details.',
        errors: validation.errors,
      });
      return;
    }

    customMatch.name = merged.name.trim().slice(0, 90);
    customMatch.category = merged.category;
    customMatch.basePrice = Math.round(merged.basePrice);
    customMatch.inStockCount = merged.inStockCount;
    customMatch.dimensions = merged.dimensions.trim().slice(0, 60);
    customMatch.weightKg = Math.round(merged.weightKg * 10) / 10;
    customMatch.leadTime = merged.leadTime.trim().slice(0, 40);
    customMatch.description = merged.description.trim().slice(0, 400);
    customMatch.availableSpecies = merged.availableSpecies;
    customMatch.defaultSpecies = merged.defaultSpecies;
    customMatch.svgVariant = defaultSvgForCategory(merged.category);
    customMatch.sellerName = seller.shopName || seller.fullName;
    customMatch.isSampleDisplay = false;
    if (nextImageUrl) {
      customMatch.imageUrl = nextImageUrl;
    } else {
      delete customMatch.imageUrl;
    }

    store.stockByProductId[productId] = merged.inStockCount;
    delete store.productOverrides[productId];
    saveStore(store);

    const sellerProducts = getSellerProducts(store, seller.id);
    const updatedProduct = sellerProducts.find((p) => p.id === productId);
    res.json({ product: updatedProduct, products: sellerProducts });
  });

  app.delete('/api/seller/products/:id', (req, res) => {
    const store = ensureStore();
    const seller = authenticateRequest(req, store);
    if (!seller) {
      res.status(401).json({ error: 'Please log in with a Seller account.' });
      return;
    }
    if (seller.role !== 'seller') {
      res.status(403).json({ error: 'Only Seller accounts can remove listings.' });
      return;
    }

    const productId = req.params.id;
    const customMatch = store.customProducts.find((p) => p.id === productId);
    if (!customMatch) {
      res.status(403).json({
        error: 'Sample display pieces cannot be deleted.',
      });
      return;
    }
    if (customMatch.sellerId !== seller.id) {
      res.status(403).json({ error: 'You can only remove your own shop listings.' });
      return;
    }

    store.customProducts = store.customProducts.filter((p) => p.id !== productId);
    delete store.stockByProductId[productId];
    delete store.productOverrides[productId];
    saveStore(store);

    res.json({ products: getSellerProducts(store, seller.id) });
  });

  app.patch('/api/seller/orders/:orderNumber/shipment', (req, res) => {
    const store = ensureStore();
    const seller = authenticateRequest(req, store);
    if (!seller) {
      res.status(401).json({ error: 'Please log in with a Seller account.' });
      return;
    }
    if (seller.role !== 'seller') {
      res.status(403).json({ error: 'Only Seller accounts can update order shipments.' });
      return;
    }

    const targetOrderNum = req.params.orderNumber.trim().toUpperCase();
    const order = store.orders.find((o) => o.orderNumber.toUpperCase() === targetOrderNum);
    if (!order) {
      res.status(404).json({ error: `Order ${targetOrderNum} not found.` });
      return;
    }

    const liveProducts = getLiveProducts(store);
    if (!canSellerManageOrder(order, seller.id, liveProducts)) {
      res.status(403).json({
        error: 'You can only manage shipments for orders containing your own shop products.',
      });
      return;
    }

    const body = req.body as Partial<ShipmentUpdateInput>;
    const payload: ShipmentUpdateInput = {
      status: typeof body?.status === 'string' ? (body.status as OrderRecord['status']) : order.status,
      courier: typeof body?.courier === 'string' ? body.courier : order.shipment.courier,
      trackingNumber:
        typeof body?.trackingNumber === 'string' ? body.trackingNumber : order.shipment.trackingNumber,
      currentLocation:
        typeof body?.currentLocation === 'string'
          ? body.currentLocation
          : order.shipment.currentLocation,
      estimatedDelivery:
        typeof body?.estimatedDelivery === 'string'
          ? body.estimatedDelivery
          : order.shipment.estimatedDelivery,
      note: typeof body?.note === 'string' ? body.note : '',
    };

    const validation = validateShipmentUpdateInput(payload);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please check the shipment tracker details.',
        errors: validation.errors,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const sellerActor = seller.shopName || seller.fullName;

    order.status = payload.status;
    if (payload.status === 'Delivered' && order.paymentMethod === 'cod') {
      order.paymentStatus = 'Paid';
    }
    order.shipment = {
      courier: payload.courier.trim().slice(0, 60),
      trackingNumber: payload.trackingNumber.trim().toUpperCase().slice(0, 40),
      currentLocation: payload.currentLocation.trim().slice(0, 80),
      estimatedDelivery: payload.estimatedDelivery.trim().slice(0, 60),
      updatedAt: nowIso,
      history: [
        {
          id: `evt_${crypto.randomBytes(4).toString('hex')}`,
          status: payload.status,
          location: payload.currentLocation.trim().slice(0, 80),
          note: payload.note.trim().slice(0, 220),
          timestamp: nowIso,
          updatedBy: sellerActor,
        },
        ...(order.shipment?.history ?? []),
      ],
    };

    if (order.userId) {
      store.notifications.unshift({
        id: `notif_${crypto.randomBytes(6).toString('hex')}`,
        userId: order.userId,
        title: `Shipment Update · ${order.orderNumber}`,
        message: `${order.status} via ${order.shipment.courier} (${order.shipment.trackingNumber}) — ${order.shipment.currentLocation}.`,
        category: 'freight',
        read: false,
        createdAt: nowIso,
        orderNumber: order.orderNumber,
      });
      if (store.notifications.length > 400) {
        store.notifications = store.notifications.slice(0, 400);
      }
    }

    saveStore(store);

    const sellerOrders = filterOrdersForSeller(store.orders, seller.id, liveProducts);
    res.json({
      order,
      orders: sellerOrders,
      summary: summarizeSellerOrders(sellerOrders),
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`FurniCart server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FurniCart server:', err);
  process.exit(1);
});
