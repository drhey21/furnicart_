import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODUCTS,
  TREE_SPECIES,
  calculateVariantPrice,
  filterAndSortProducts,
  calculateCartTotals,
  validateCheckoutPayload,
  validateSignUpInput,
  validateLoginInput,
  validateSellerProductInput,
  validateProductImageUrl,
  validateShipmentUpdateInput,
  summarizeSellerOrders,
  isSampleDisplayProduct,
  canSellerManageOrder,
  filterOrdersForSeller,
  computeProductRatingSummary,
  attachProductRatings,
  getRatingBreakdownRows,
  validateProductReviewInput,
  maskEmailAddress,
  validateLoginOtpCode,
  isValidLuhn,
  formatPeso,
  type FurnitureProduct,
  type OrderRecord,
  type ProductReview,
} from './catalog.ts';

const SELLER_A_CHAIR: FurnitureProduct = {
  ...PRODUCTS[0],
  id: 'seller-a-chair',
  sku: 'FC-CHA-701',
  sellerId: 'seller_a',
  sellerName: 'Pampanga Timber Craft',
  isSampleDisplay: false,
};

const SELLER_B_TABLE: FurnitureProduct = {
  ...PRODUCTS[1],
  id: 'seller-b-table',
  sku: 'FC-TBL-702',
  sellerId: 'seller_b',
  sellerName: 'Cebu Hardwood Studio',
  isSampleDisplay: false,
};

const ORDERABLE_CATALOG = [...PRODUCTS, SELLER_A_CHAIR, SELLER_B_TABLE];

test('Philippine tree species pricing calculates deterministic rounded PHP totals', () => {
  assert.equal(calculateVariantPrice(10000, 'acacia'), 10000);
  assert.equal(calculateVariantPrice(10000, 'narra'), 12200);
  assert.equal(calculateVariantPrice(10000, 'kamagong'), 13000);
  assert.equal(calculateVariantPrice(10000, 'kawayan'), 8500);
  assert.equal(formatPeso(12200), '₱12,200');
  assert.equal(TREE_SPECIES.length, 8);
});

test('filterAndSortProducts filters by category, Philippine tree species, and PHP price range', () => {
  const chairs = filterAndSortProducts(PRODUCTS, { category: 'Chairs' });
  assert.equal(chairs.length, 3);

  const narraItems = filterAndSortProducts(PRODUCTS, { species: 'narra' });
  assert.ok(narraItems.length > 0);
  for (const item of narraItems) {
    assert.ok(item.availableSpecies.includes('narra'));
  }

  const budgetItems = filterAndSortProducts(PRODUCTS, { minPrice: 4000, maxPrice: 10000 });
  assert.ok(budgetItems.length >= 2);
  for (const item of budgetItems) {
    const price = calculateVariantPrice(item.basePrice, item.defaultSpecies);
    assert.ok(price >= 4000 && price <= 10000);
  }
});

test('calculateCartTotals skips sample displays and applies per-shop free shipping above ₱25,000 and 12% VAT', () => {
  // Sample studio products are display-only and skipped by cart totals
  assert.equal(isSampleDisplayProduct(PRODUCTS[0]), true);
  assert.equal(isSampleDisplayProduct(SELLER_A_CHAIR), false);

  const sampleOnlyQuote = calculateCartTotals(
    [{ productId: PRODUCTS[0].id, speciesId: 'acacia', quantity: 1 }],
    ORDERABLE_CATALOG
  );
  assert.equal(sampleOnlyQuote.itemCount, 0);
  assert.equal(sampleOnlyQuote.total, 0);

  const smallQuote = calculateCartTotals(
    [{ productId: SELLER_A_CHAIR.id, speciesId: 'acacia', quantity: 1 }],
    ORDERABLE_CATALOG
  );
  assert.equal(smallQuote.subtotal, 6800);
  assert.equal(smallQuote.shippingFee, 1200);
  assert.equal(smallQuote.taxAmount, 816);
  assert.equal(smallQuote.total, 8816);
  assert.equal(smallQuote.shopCount, 1);

  const largeQuote = calculateCartTotals(
    [{ productId: SELLER_B_TABLE.id, speciesId: 'kamagong', quantity: 1 }],
    ORDERABLE_CATALOG
  );
  assert.equal(largeQuote.subtotal, Math.round(34500 * 1.3));
  assert.equal(largeQuote.shippingFee, 0);
  assert.equal(largeQuote.amountToFreeShipping, 0);

  // Multi-seller cart combines per-shop shipping accurately
  const multiShopQuote = calculateCartTotals(
    [
      { productId: SELLER_A_CHAIR.id, speciesId: 'acacia', quantity: 1 },
      { productId: SELLER_B_TABLE.id, speciesId: 'kamagong', quantity: 1 },
    ],
    ORDERABLE_CATALOG
  );
  assert.equal(multiShopQuote.shopCount, 2);
  assert.equal(multiShopQuote.shippingFee, 1200);
});

test('Luhn check and checkout payload validation reject sample displays and accept valid seller items', () => {
  assert.equal(isValidLuhn('4111111111111111'), true);
  assert.equal(isValidLuhn('4111111111111112'), false);

  const sampleCheckoutResult = validateCheckoutPayload(
    {
      items: [{ productId: PRODUCTS[0].id, speciesId: 'acacia', quantity: 1 }],
      shipping: {
        fullName: 'Maya Santos',
        email: 'maya@example.com',
        phone: '09171234567',
        address: '420 Katipunan Avenue, Loyola Heights',
        city: 'Quezon City',
        postalCode: '1108',
      },
      payment: {
        method: 'cod',
        codConfirmed: true,
      },
    },
    ORDERABLE_CATALOG
  );
  assert.equal(sampleCheckoutResult.valid, false);
  assert.match(sampleCheckoutResult.errors.items ?? '', /sample display/i);

  const invalidResult = validateCheckoutPayload(
    {
      items: [],
      shipping: {
        fullName: '',
        email: 'bad-email',
        phone: '123',
        address: '',
        city: '',
        postalCode: '',
      },
      payment: { method: 'card', cardNumber: '1234', cardExpiry: '01/20', cardCvc: '1' },
    },
    ORDERABLE_CATALOG
  );
  assert.equal(invalidResult.valid, false);
  assert.ok(invalidResult.errors.items);
  assert.ok(invalidResult.errors.email);
  assert.ok(invalidResult.errors.cardNumber);

  const validCardResult = validateCheckoutPayload(
    {
      items: [{ productId: SELLER_A_CHAIR.id, speciesId: 'narra', quantity: 2 }],
      shipping: {
        fullName: 'Maya Santos',
        email: 'maya@example.com',
        phone: '09171234567',
        address: '420 Katipunan Avenue, Loyola Heights',
        city: 'Quezon City',
        postalCode: '1108',
      },
      payment: {
        method: 'card',
        cardHolder: 'Maya Santos',
        cardNumber: '4111 1111 1111 1111',
        cardExpiry: '12/29',
        cardCvc: '424',
      },
    },
    ORDERABLE_CATALOG
  );
  assert.equal(validCardResult.valid, true);

  const validCodResult = validateCheckoutPayload(
    {
      items: [{ productId: SELLER_A_CHAIR.id, speciesId: 'acacia', quantity: 1 }],
      shipping: {
        fullName: 'Liam Tan',
        email: 'liam@example.com',
        phone: '09171234567',
        address: '18 Ayala Avenue, Bel-Air',
        city: 'Makati City',
        postalCode: '1209',
      },
      payment: {
        method: 'cod',
        codConfirmed: true,
      },
    },
    ORDERABLE_CATALOG
  );
  assert.equal(validCodResult.valid, true);
});

test('Sign up and log in validators enforce customer & seller rules', () => {
  const badSignUp = validateSignUpInput({
    fullName: 'A',
    email: 'not-an-email',
    password: 'short',
    phone: '123',
  });
  assert.equal(badSignUp.valid, false);
  assert.ok(badSignUp.errors.fullName);
  assert.ok(badSignUp.errors.email);
  assert.ok(badSignUp.errors.password);
  assert.ok(badSignUp.errors.phone);

  const sellerMissingShop = validateSignUpInput({
    fullName: 'Mateo Reyes',
    email: 'mateo@craft.ph',
    password: 'TimberPass123!',
    role: 'seller',
    shopName: '',
  });
  assert.equal(sellerMissingShop.valid, false);
  assert.ok(sellerMissingShop.errors.shopName);

  const validSellerSignUp = validateSignUpInput({
    fullName: 'Mateo Reyes',
    email: 'mateo@craft.ph',
    password: 'TimberPass123!',
    role: 'seller',
    shopName: 'Pampanga Timber Craft',
  });
  assert.equal(validSellerSignUp.valid, true);

  const badLogin = validateLoginInput({ email: 'bad', password: '' });
  assert.equal(badLogin.valid, false);
  assert.ok(badLogin.errors.email);
  assert.ok(badLogin.errors.password);
});

test('Seller product, shipment update, and order summary helpers work accurately', () => {
  const badProd = validateSellerProductInput({
    name: 'A',
    category: 'Chairs',
    basePrice: 100,
    inStockCount: -1,
    dimensions: 'x',
    weightKg: 0,
    leadTime: '1d',
    description: 'short',
    availableSpecies: [],
    defaultSpecies: 'narra',
  });
  assert.equal(badProd.valid, false);
  assert.ok(badProd.errors.name);
  assert.ok(badProd.errors.basePrice);
  assert.ok(badProd.errors.availableSpecies);

  const goodProd = validateSellerProductInput({
    name: 'Batangas Nara Bench',
    category: 'Chairs',
    basePrice: 14500,
    inStockCount: 6,
    dimensions: '140 × 42 × 45 cm',
    weightKg: 18,
    leadTime: 'Ships in 3 days',
    description: 'Hand-planed Batangas bench crafted from kiln-dried Philippine hardwood.',
    availableSpecies: ['narra', 'acacia'],
    defaultSpecies: 'narra',
  });
  assert.equal(goodProd.valid, true);

  const badShipment = validateShipmentUpdateInput({
    status: 'In Transit',
    courier: '',
    trackingNumber: '12',
    currentLocation: '',
    estimatedDelivery: '',
    note: 'ok',
  });
  assert.equal(badShipment.valid, false);
  assert.ok(badShipment.errors.courier);
  assert.ok(badShipment.errors.trackingNumber);

  const goodShipment = validateShipmentUpdateInput({
    status: 'In Transit',
    courier: 'LBC Express Cargo',
    trackingNumber: 'LBC-FC-9001',
    currentLocation: 'Pampanga Dispatch Hub',
    estimatedDelivery: '3–5 business days',
    note: 'Loaded onto padded timber freight carrier.',
  });
  assert.equal(goodShipment.valid, true);

  const quoteA = calculateCartTotals(
    [{ productId: SELLER_A_CHAIR.id, speciesId: 'acacia', quantity: 1 }],
    ORDERABLE_CATALOG
  );
  const quoteB = calculateCartTotals(
    [{ productId: SELLER_B_TABLE.id, speciesId: 'kamagong', quantity: 1 }],
    ORDERABLE_CATALOG
  );
  const sampleOrders: OrderRecord[] = [
    {
      orderNumber: 'FC-1001',
      sellerId: 'seller_a',
      sellerName: 'Pampanga Timber Craft',
      createdAt: '2026-12-01T00:00:00Z',
      status: 'Confirmed',
      paymentStatus: 'Pending COD Collection',
      paymentMethod: 'cod',
      paymentSummary: 'Cash on Delivery',
      paymentReference: 'COD-1',
      shipping: {
        fullName: 'Clara Mendoza',
        email: 'clara@example.ph',
        phone: '09171234567',
        address: '420 Katipunan Ave',
        city: 'Quezon City',
        postalCode: '1108',
      },
      quote: quoteA,
      shipment: {
        courier: 'In-House Timber Fleet',
        trackingNumber: 'FC-TRK-1001',
        estimatedDelivery: '4–6 business days',
        currentLocation: 'Manila Workshop',
        updatedAt: '2026-12-01T00:00:00Z',
        history: [],
      },
    },
    {
      orderNumber: 'FC-1002',
      sellerId: 'seller_b',
      sellerName: 'Cebu Hardwood Studio',
      createdAt: '2026-12-01T01:00:00Z',
      status: 'In Transit',
      paymentStatus: 'Paid',
      paymentMethod: 'card',
      paymentSummary: 'Visa ending in 1111',
      paymentReference: 'PAY-2',
      shipping: {
        fullName: 'Clara Mendoza',
        email: 'clara@example.ph',
        phone: '09171234567',
        address: '420 Katipunan Ave',
        city: 'Quezon City',
        postalCode: '1108',
      },
      quote: quoteB,
      shipment: {
        courier: 'LBC Express Cargo',
        trackingNumber: 'LBC-9001',
        estimatedDelivery: '2–3 business days',
        currentLocation: 'Makati Hub',
        updatedAt: '2026-12-01T01:00:00Z',
        history: [],
      },
    },
  ];
  const summary = summarizeSellerOrders(sampleOrders);
  assert.equal(summary.totalOrders, 2);
  assert.equal(summary.toFulfillCount, 1);
  assert.equal(summary.inTransitCount, 1);
  assert.equal(summary.deliveredCount, 0);
  assert.equal(summary.grossRevenuePhp, quoteA.total + quoteB.total);

  // Per-seller order isolation
  const sellerAOrders = filterOrdersForSeller(sampleOrders, 'seller_a', ORDERABLE_CATALOG);
  const sellerBOrders = filterOrdersForSeller(sampleOrders, 'seller_b', ORDERABLE_CATALOG);
  assert.equal(sellerAOrders.length, 1);
  assert.equal(sellerAOrders[0].orderNumber, 'FC-1001');
  assert.equal(sellerBOrders.length, 1);
  assert.equal(sellerBOrders[0].orderNumber, 'FC-1002');
  assert.equal(canSellerManageOrder(sampleOrders[0], 'seller_a', ORDERABLE_CATALOG), true);
  assert.equal(canSellerManageOrder(sampleOrders[0], 'seller_b', ORDERABLE_CATALOG), false);
  assert.equal(canSellerManageOrder(sampleOrders[1], 'seller_a', ORDERABLE_CATALOG), false);
});

test('Optional product image URL and photo upload validation handles safe and unsafe inputs', () => {
  assert.equal(validateProductImageUrl(undefined).valid, true);
  assert.equal(validateProductImageUrl('   ').valid, true);
  assert.equal(validateProductImageUrl('   ').normalized, undefined);

  const httpsCheck = validateProductImageUrl('https://images.example.ph/narra-bench.jpg');
  assert.equal(httpsCheck.valid, true);
  assert.equal(httpsCheck.normalized, 'https://images.example.ph/narra-bench.jpg');

  const dataCheck = validateProductImageUrl('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==');
  assert.equal(dataCheck.valid, true);

  assert.equal(validateProductImageUrl('javascript:alert(1)').valid, false);
  assert.equal(validateProductImageUrl('data:image/svg+xml;base64,PHN2Zz4=').valid, false);
  assert.equal(validateProductImageUrl('data:text/html;base64,PGgxPmg8L2gxPg==').valid, false);

  const prodWithBadImage = validateSellerProductInput({
    name: 'Batangas Nara Bench',
    category: 'Chairs',
    basePrice: 14500,
    inStockCount: 6,
    dimensions: '140 × 42 × 45 cm',
    weightKg: 18,
    leadTime: 'Ships in 3 days',
    description: 'Hand-planed Batangas bench crafted from kiln-dried Philippine hardwood.',
    availableSpecies: ['narra', 'acacia'],
    defaultSpecies: 'narra',
    imageUrl: 'javascript:alert(1)',
  });
  assert.equal(prodWithBadImage.valid, false);
  assert.ok(prodWithBadImage.errors.imageUrl);
});

test('Product rating aggregation, breakdown percentages, and rating sort work accurately', () => {
  const reviews: ProductReview[] = [
    {
      id: 'rev_1',
      productId: 'prod-1',
      authorName: 'Clara Mendoza',
      rating: 5,
      comment: 'Solid narra joinery and smooth hand-rubbed finish.',
      createdAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 'rev_2',
      productId: 'prod-1',
      authorName: 'Rafael Cruz',
      rating: 4,
      comment: 'Sturdy frame and accurate dimensions for our dining room.',
      createdAt: '2026-12-02T10:00:00Z',
    },
    {
      id: 'rev_3',
      productId: 'prod-1',
      authorName: 'Bea Reyes',
      rating: 5,
      comment: 'Arrived well-packed with zero scratches.',
      createdAt: '2026-12-03T10:00:00Z',
    },
    {
      id: 'rev_4',
      productId: 'prod-2',
      authorName: 'Marco Lim',
      rating: 3,
      comment: 'Nice grain texture though delivery took an extra day.',
      createdAt: '2026-12-03T11:00:00Z',
    },
  ];

  const emptySummary = computeProductRatingSummary(reviews, 'prod-missing');
  assert.equal(emptySummary.averageRating, 0);
  assert.equal(emptySummary.reviewCount, 0);

  const summary = computeProductRatingSummary(reviews, 'prod-1');
  assert.equal(summary.reviewCount, 3);
  assert.equal(summary.averageRating, 4.7);
  assert.equal(summary.breakdown[5], 2);
  assert.equal(summary.breakdown[4], 1);
  assert.equal(summary.breakdown[3], 0);

  const rows = getRatingBreakdownRows(summary);
  assert.equal(rows[0].star, 5);
  assert.equal(rows[0].percent, 67);
  assert.equal(rows[1].star, 4);
  assert.equal(rows[1].percent, 33);

  const ratedCatalog = attachProductRatings(
    [
      { ...PRODUCTS[0], id: 'prod-2' },
      { ...PRODUCTS[1], id: 'prod-1' },
      { ...PRODUCTS[2], id: 'prod-3' },
    ],
    reviews
  );
  const sortedByRating = filterAndSortProducts(ratedCatalog, { sort: 'rating-desc' });
  assert.equal(sortedByRating[0].id, 'prod-1');
  assert.equal(sortedByRating[1].id, 'prod-2');
  assert.equal(sortedByRating[2].id, 'prod-3');
});

test('Review validation, email masking, and login verification code validator enforce rules', () => {
  const badReview = validateProductReviewInput(
    {
      authorName: 'A',
      rating: 6,
      comment: 'Too short',
      speciesId: 'narra',
    },
    ['acacia']
  );
  assert.equal(badReview.valid, false);
  assert.ok(badReview.errors.rating);
  assert.ok(badReview.errors.authorName);
  assert.ok(badReview.errors.comment);
  assert.ok(badReview.errors.speciesId);

  const goodReview = validateProductReviewInput(
    {
      authorName: 'Clara Mendoza',
      rating: 5,
      title: 'Beautiful Narra craftsmanship',
      comment: 'Warm reddish timber grain and very comfortable backrest support.',
      speciesId: 'narra',
    },
    ['narra', 'acacia']
  );
  assert.equal(goodReview.valid, true);

  assert.equal(maskEmailAddress('clara@example.ph'), 'c***a@example.ph');
  assert.equal(maskEmailAddress('ab@test.ph'), 'a*@test.ph');

  assert.equal(validateLoginOtpCode('').valid, false);
  assert.equal(validateLoginOtpCode('12345').valid, false);
  assert.equal(validateLoginOtpCode('12a456').valid, false);
  assert.equal(validateLoginOtpCode('123456').valid, true);
  assert.equal(validateLoginOtpCode(' 654321 ').valid, true);
});
