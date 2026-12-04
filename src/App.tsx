import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, RotateCcw } from 'lucide-react';
import {
  FREE_SHIPPING_THRESHOLD,
  PRODUCTS,
  calculateCartTotals,
  filterAndSortProducts,
  getCatalogPriceBounds,
  getSpeciesById,
  isSampleDisplayProduct,
  type AuthUser,
  type CartItemInput,
  type CartQuote,
  type FurnitureCategory,
  type FurnitureProduct,
  type OrderRecord,
  type ProductRatingSummary,
  type SortOption,
  type TreeSpeciesId,
  type UserNotification,
  type UserRole,
} from './shared/catalog.ts';
import { Header } from './components/Header.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';
import { Hero } from './components/Hero.tsx';
import { CategoryStrip } from './components/CategoryStrip.tsx';
import { FilterBar } from './components/FilterBar.tsx';
import { ProductCard } from './components/ProductCard.tsx';
import { PromoBanner } from './components/PromoBanner.tsx';
import { ProductModal } from './components/ProductModal.tsx';
import { SpeciesGuide } from './components/SpeciesGuide.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CheckoutModal } from './components/CheckoutModal.tsx';
import { OrdersModal } from './components/OrdersModal.tsx';
import { AuthModal, type AuthMode } from './components/AuthModal.tsx';
import { LogoutConfirmModal } from './components/LogoutConfirmModal.tsx';
import { NotificationsPanel } from './components/NotificationsPanel.tsx';
import { SellerCenter, type SellerWorkspaceTab } from './components/SellerCenter.tsx';

const CART_STORAGE_KEY = 'furnicart_cart_v2';
const SAVED_STORAGE_KEY = 'furnicart_saved_v1';

function readStoredCart(): CartItemInput[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItemInput =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as CartItemInput).productId === 'string' &&
        typeof (item as CartItemInput).speciesId === 'string' &&
        typeof (item as CartItemInput).quantity === 'number' &&
        (item as CartItemInput).quantity > 0
    );
  } catch {
    return [];
  }
}

function readStoredSaved(): string[] {
  try {
    const raw = window.localStorage.getItem(SAVED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string');
  } catch {
    return [];
  }
}

export default function App() {
  const [catalogProducts, setCatalogProducts] = useState<FurnitureProduct[]>(PRODUCTS);
  const [priceBounds, setPriceBounds] = useState<{ min: number; max: number }>(() =>
    getCatalogPriceBounds(PRODUCTS)
  );
  const [catalogLoaded, setCatalogLoaded] = useState(false);

  const [activeNav, setActiveNav] = useState<string>('catalog');
  const [category, setCategory] = useState<FurnitureCategory>('All');
  const [speciesFilter, setSpeciesFilter] = useState<TreeSpeciesId | 'all'>('all');
  const [minPrice, setMinPrice] = useState<number>(() => getCatalogPriceBounds(PRODUCTS).min);
  const [maxPrice, setMaxPrice] = useState<number>(() => getCatalogPriceBounds(PRODUCTS).max);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortOption>('featured');

  const [savedIds, setSavedIds] = useState<string[]>(() => readStoredSaved());
  const [savedOnly, setSavedOnly] = useState(false);

  const [cartItems, setCartItems] = useState<CartItemInput[]>(() => readStoredCart());
  const [serverQuote, setServerQuote] = useState<CartQuote | null>(null);

  // Auth state kept strictly in JS/React memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthMode>('login');
  const [authModalRole, setAuthModalRole] = useState<UserRole>('customer');
  const [workspaceMode, setWorkspaceMode] = useState<'storefront' | 'seller'>('storefront');
  const [sellerTab, setSellerTab] = useState<SellerWorkspaceTab>('orders');

  // Notifications state (server-persisted when logged in, session-scoped for guests)
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const freightMilestoneNotifiedRef = useRef(false);

  const [inspectedProduct, setInspectedProduct] = useState<{
    product: FurnitureProduct;
    speciesId: TreeSpeciesId;
    focusReviews?: boolean;
  } | null>(null);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [openSellerSignupAfterLogout, setOpenSellerSignupAfterLogout] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [ordersSeedQuery, setOrdersSeedQuery] = useState<string | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [toast, setToast] = useState<{ message: string; showCartAction?: boolean } | null>(null);

  const fetchCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/catalog');
      if (!res.ok) return;
      const data = (await res.json()) as {
        products?: FurnitureProduct[];
        priceBounds?: { min: number; max: number };
      };
      if (data.products && data.products.length > 0) {
        setCatalogProducts(data.products);
      }
      if (data.priceBounds) {
        setPriceBounds(data.priceBounds);
        setMinPrice((prev) => Math.max(data.priceBounds!.min, prev));
        setMaxPrice((prev) => Math.min(data.priceBounds!.max, prev));
      }
    } finally {
      setCatalogLoaded(true);
    }
  }, []);

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  useEffect(() => {
    if (!catalogLoaded) return;
    setCartItems((prev) => {
      const filtered = prev.filter((item) => {
        const product = catalogProducts.find((p) => p.id === item.productId);
        return Boolean(product) && !isSampleDisplayProduct(product!) && product!.inStockCount > 0;
      });
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [catalogLoaded, catalogProducts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota errors
    }

    let cancelled = false;
    const syncQuote = async () => {
      try {
        const res = await fetch('/api/checkout/quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: cartItems }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { quote?: CartQuote };
        if (!cancelled && data.quote) {
          setServerQuote(data.quote);
        }
      } catch {
        // Fallback seamlessly to deterministic local calculation
      }
    };
    void syncQuote();

    return () => {
      cancelled = true;
    };
  }, [cartItems]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const localQuote = useMemo(
    () => calculateCartTotals(cartItems, catalogProducts),
    [cartItems, catalogProducts]
  );

  const activeQuote =
    serverQuote && serverQuote.itemCount === localQuote.itemCount ? serverQuote : localQuote;

  // Notify once per threshold crossing when cart unlocks Free Freight (₱25,000+)
  useEffect(() => {
    if (activeQuote.subtotal >= FREE_SHIPPING_THRESHOLD && !freightMilestoneNotifiedRef.current) {
      freightMilestoneNotifiedRef.current = true;
      setNotifications((prev) => [
        {
          id: `local_freight_${Date.now()}`,
          title: 'Free Freight Unlocked',
          message: 'Your cart has reached ₱25,000 and qualifies for ₱0 freight delivery.',
          category: 'freight',
          read: false,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    } else if (activeQuote.subtotal < FREE_SHIPPING_THRESHOLD) {
      freightMilestoneNotifiedRef.current = false;
    }
  }, [activeQuote.subtotal]);

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const visibleProducts = useMemo(() => {
    const baseFiltered = filterAndSortProducts(catalogProducts, {
      category,
      species: speciesFilter,
      minPrice,
      maxPrice,
      search,
      sort,
    });
    if (!savedOnly) return baseFiltered;
    return baseFiltered.filter((p) => savedIds.includes(p.id));
  }, [catalogProducts, category, speciesFilter, minPrice, maxPrice, search, sort, savedOnly, savedIds]);

  const handleToggleSaved = (productId: string) => {
    setSavedIds((prev) => {
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      if (exists && next.length === 0) {
        setSavedOnly(false);
      }
      return next;
    });
  };

  const handleAddToCart = (
    product: FurnitureProduct,
    speciesId: TreeSpeciesId,
    quantity = 1
  ) => {
    if (isSampleDisplayProduct(product)) {
      setToast({
        message: 'Sample showcase pieces are display-only. Add furniture published by a Seller to order.',
      });
      return;
    }
    if (authUser?.role === 'seller') {
      setToast({
        message: 'Seller accounts manage listings & shipments. Log out to shop as a Customer.',
      });
      return;
    }
    setCartItems((prev) => {
      const idx = prev.findIndex(
        (item) => item.productId === product.id && item.speciesId === speciesId
      );
      if (idx >= 0) {
        const next = [...prev];
        const nextQty = Math.min(product.inStockCount, next[idx].quantity + quantity);
        next[idx] = { ...next[idx], quantity: nextQty };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          speciesId,
          quantity: Math.min(product.inStockCount, quantity),
        },
      ];
    });

    const sp = getSpeciesById(speciesId);
    setToast({
      message: `Added ${product.name} (${sp.name}) to cart`,
      showCartAction: true,
    });
  };

  const handleUpdateQuantity = (
    productId: string,
    speciesId: TreeSpeciesId,
    nextQuantity: number
  ) => {
    if (nextQuantity <= 0) {
      handleRemoveItem(productId, speciesId);
      return;
    }
    const product = catalogProducts.find((p) => p.id === productId);
    const maxAllowed = product ? product.inStockCount : 20;
    setCartItems((prev) =>
      prev.map((item) =>
        item.productId === productId && item.speciesId === speciesId
          ? { ...item, quantity: Math.min(maxAllowed, nextQuantity) }
          : item
      )
    );
  };

  const handleRemoveItem = (productId: string, speciesId: TreeSpeciesId) => {
    setCartItems((prev) =>
      prev.filter((item) => !(item.productId === productId && item.speciesId === speciesId))
    );
  };

  const handleResetFilters = () => {
    setCategory('All');
    setSpeciesFilter('all');
    setMinPrice(priceBounds.min);
    setMaxPrice(priceBounds.max);
    setSearch('');
    setSort('featured');
    setSavedOnly(false);
  };

  const handleNavSection = (sectionId: string, selectedCategory?: string, navKey?: string) => {
    setWorkspaceMode('storefront');
    if (navKey) {
      setActiveNav(navKey);
    }
    if (selectedCategory) {
      setCategory(selectedCategory as FurnitureCategory);
    }
    window.setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 30);
  };

  const handleOpenAuth = (mode: AuthMode, role: UserRole = 'customer') => {
    setAuthModalMode(mode);
    setAuthModalRole(role);
    setAuthModalOpen(true);
  };

  const handleOpenSellerCenter = (tab: SellerWorkspaceTab = 'orders') => {
    setSellerTab(tab);
    setWorkspaceMode('seller');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSuccess = ({
    token,
    user,
    notifications: serverNotifications,
    mode,
  }: {
    token: string;
    user: AuthUser;
    notifications: UserNotification[];
    mode: AuthMode;
  }) => {
    setAuthToken(token);
    setAuthUser(user);
    setNotifications(serverNotifications);
    if (user.role === 'seller') {
      setWorkspaceMode('seller');
      setSellerTab('orders');
    } else {
      setWorkspaceMode('storefront');
    }
    const firstName = user.fullName.trim().split(/\s+/)[0] || user.fullName;
    setToast({
      message:
        user.role === 'seller'
          ? mode === 'signup'
            ? `Seller shop ready, ${firstName}!`
            : `Signed in to Seller Center (${user.shopName || firstName})`
          : mode === 'signup'
            ? `Welcome to FurniCart, ${firstName}!`
            : `Signed in as ${firstName}`,
    });
  };

  const handleRequestLogout = (openSellerSignupAfter = false) => {
    if (!authUser) return;
    setOpenSellerSignupAfterLogout(openSellerSignupAfter);
    setLogoutModalOpen(true);
  };

  const handleCompleteLogout = () => {
    setAuthToken(null);
    setAuthUser(null);
    setNotifications([]);
    setWorkspaceMode('storefront');
    setLogoutModalOpen(false);
    setToast({ message: 'You have logged out' });
    if (openSellerSignupAfterLogout) {
      setOpenSellerSignupAfterLogout(false);
      handleOpenAuth('signup', 'seller');
    }
  };

  const handleProductRatingUpdated = (productId: string, summary: ProductRatingSummary) => {
    setCatalogProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, ratingSummary: summary } : p))
    );
    setInspectedProduct((prev) =>
      prev && prev.product.id === productId
        ? { ...prev, product: { ...prev.product, ratingSummary: summary } }
        : prev
    );
  };

  const handleMarkNotificationRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    if (!authToken || id.startsWith('local_')) return;
    try {
      const res = await fetch(`/api/notifications/${encodeURIComponent(id)}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { notifications?: UserNotification[] };
        if (data.notifications) {
          setNotifications((prev) => {
            const localOnly = prev.filter((n) => n.id.startsWith('local_'));
            return [...localOnly, ...data.notifications!];
          });
        }
      }
    } catch {
      // Optimistic update remains intact
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (!authToken) return;
    try {
      await fetch('/api/notifications/read-all', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
    } catch {
      // Optimistic update remains intact
    }
  };

  const handleDismissNotification = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (!authToken || id.startsWith('local_')) return;
    try {
      await fetch(`/api/notifications/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
    } catch {
      // Optimistic removal remains intact
    }
  };

  const handleOrderSuccess = (orders: OrderRecord[], notification?: UserNotification) => {
    setCartItems([]);
    setServerQuote(null);
    if (notification) {
      const safeNotif: UserNotification = authUser
        ? notification
        : { ...notification, id: `local_${notification.id}` };
      setNotifications((prev) => [safeNotif, ...prev]);
    }
    setOrdersSeedQuery(orders.map((o) => o.orderNumber).join(', '));
    void fetchCatalog();
  };

  return (
    <div id="top" className="min-h-screen bg-[#F7F3EB] pb-16 text-[#141413] lg:pb-0">
      <Header
        cartCount={activeQuote.itemCount}
        unreadNotifications={unreadNotifications}
        user={authUser}
        workspaceMode={workspaceMode}
        sellerTab={sellerTab}
        activeNav={activeNav}
        activeCategory={category}
        mobileMenuOpen={mobileMenuOpen}
        onMobileMenuOpenChange={setMobileMenuOpen}
        onOpenCart={() => setCartOpen(true)}
        onOpenOrders={() => {
          setOrdersSeedQuery(undefined);
          setOrdersOpen(true);
        }}
        onOpenNotifications={() => setNotificationsOpen(true)}
        onOpenAuth={(mode) => handleOpenAuth(mode, 'customer')}
        onLogout={() => handleRequestLogout(false)}
        onSelectCategoryLink={handleNavSection}
        onOpenSellerCenter={handleOpenSellerCenter}
      />

      {workspaceMode === 'seller' ? (
        <SellerCenter
          user={authUser}
          authToken={authToken}
          activeTab={sellerTab}
          onChangeTab={setSellerTab}
          onBackToStorefront={() => handleNavSection('top', undefined, 'catalog')}
          onOpenAuth={(mode, role) => handleOpenAuth(mode, role)}
          onLogout={(openSellerAfter) => handleRequestLogout(Boolean(openSellerAfter))}
          onCatalogMutated={() => void fetchCatalog()}
          onNotifyToast={(message) => setToast({ message })}
        />
      ) : (
      <main>
        <Hero
          products={catalogProducts}
          modalOpen={Boolean(inspectedProduct)}
          onBrowseCatalog={() => handleNavSection('catalog', 'All', 'catalog')}
          onExploreSpecies={() => handleNavSection('species-guide', undefined, 'species')}
          onInspectShowcasePiece={(prod, spId) =>
            setInspectedProduct({ product: prod, speciesId: spId })
          }
        />

        {/* Shop by Category Visual Strip */}
        <CategoryStrip
          activeCategory={category}
          onSelectCategory={(cat) => {
            setCategory(cat);
            setActiveNav(
              cat === 'Chairs' || cat === 'Tables'
                ? 'chairs-tables'
                : cat === 'Beds' || cat === 'Sofas'
                  ? 'beds-sofas'
                  : 'catalog'
            );
            handleNavSection('featured-collection');
          }}
        />

        {/* Featured Collection + Integrated Price Range & Tree Species Studio */}
        <section
          id="catalog"
          className="scroll-mt-16 mx-auto max-w-7xl px-4 py-8 sm:scroll-mt-20 sm:px-6 sm:py-10 lg:py-12"
        >
          <div id="featured-collection" className="scroll-mt-24 flex flex-wrap items-center gap-x-4 gap-y-2">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#141413] sm:whitespace-nowrap sm:text-[1.75rem]">
              Featured Collection
            </h2>
            <span aria-hidden="true" className="hidden h-px flex-1 bg-[#141413]/15 sm:block" />
            <span className="ml-auto text-xs font-medium text-[#6B655C] tabular-nums whitespace-nowrap">
              {visibleProducts.length} {visibleProducts.length === 1 ? 'piece' : 'pieces'} ready
            </span>
          </div>

          <div className="mt-6">
            <FilterBar
              category={category}
              onCategoryChange={setCategory}
              species={speciesFilter}
              onSpeciesChange={setSpeciesFilter}
              minPrice={minPrice}
              maxPrice={maxPrice}
              priceBounds={priceBounds}
              onPriceChange={(min, max) => {
                setMinPrice(min);
                setMaxPrice(max);
              }}
              search={search}
              onSearchChange={setSearch}
              sort={sort}
              onSortChange={setSort}
              savedOnly={savedOnly}
              savedCount={savedIds.length}
              onToggleSavedOnly={() => setSavedOnly((prev) => !prev)}
              resultCount={visibleProducts.length}
              onResetAll={handleResetFilters}
            />
          </div>

          {/* 3-Column Product Grid */}
          {!catalogLoaded && visibleProducts.length === 0 ? (
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-96 animate-pulse rounded-2xl border border-[#141413]/10 bg-[#FAF8F3]"
                />
              ))}
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-[#141413]/12 bg-[#FAF8F3] px-6 py-14 text-center">
              <p className="font-display text-xl font-semibold text-[#141413]">
                No furniture matches your current filters
              </p>
              <p className="mt-2 text-sm text-[#6B655C]">
                Try widening your price range area or selecting another tree species.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#C8521A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#A84212] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reset All Filters</span>
              </button>
            </div>
          ) : (
            <div
              data-testid="product-grid"
              className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
            >
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  globalSpeciesFilter={speciesFilter}
                  isSaved={savedIds.includes(product.id)}
                  onToggleSaved={handleToggleSaved}
                  onInspect={(prod, spId, focusReviews) =>
                    setInspectedProduct({ product: prod, speciesId: spId, focusReviews })
                  }
                  onQuickAdd={(prod, spId) => handleAddToCart(prod, spId, 1)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Rounded Architectural Philippine Hardwood Showcase Banner */}
        <PromoBanner
          onExploreSpecies={() => handleNavSection('species-guide', undefined, 'species')}
          onFilterNarra={() => {
            setSpeciesFilter('narra');
            setCategory('All');
            handleNavSection('featured-collection');
          }}
        />

        {/* Philippine Timber Directory */}
        <SpeciesGuide
          activeSpecies={speciesFilter}
          onFilterBySpecies={(spId) => {
            setSpeciesFilter(spId);
            handleNavSection('featured-collection');
          }}
        />
      </main>
      )}

      {/* Dark Architectural Multi-Column Footer */}
      <footer className="bg-[#141413] text-[#FAF8F3]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="grid grid-cols-1 divide-y divide-white/12 md:grid-cols-12 md:divide-x md:divide-y-0">
            {/* Column 1: Brand Mark */}
            <div className="pb-8 md:col-span-4 md:pb-0 md:pr-8">
              <div className="inline-flex items-center gap-2.5">
                <svg
                  viewBox="0 0 36 36"
                  className="h-8 w-8 shrink-0 text-[#FAF8F3]"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M5 16L18 6L31 16V30H5V16Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M12.5 30V20.5H23.5V30"
                    stroke="#C8521A"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M12.5 24.5H23.5"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="flex flex-col leading-none">
                  <span className="font-display text-xl font-semibold tracking-tight text-[#FAF8F3]">
                    FurniCart
                  </span>
                  <span className="mt-0.5 text-[9px] font-semibold tracking-[0.26em] text-[#B5AEA0] uppercase">
                    Timber Studio
                  </span>
                </span>
              </div>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#C7BFAF]">
                Newly opened solid-timber furniture marketplace with live Philippine peso pricing
                and 8 native hardwood species.
              </p>
            </div>

            {/* Column 2: Quick Links */}
            <div className="py-8 md:col-span-3 md:px-8 md:py-0">
              <p className="text-sm font-semibold text-[#FAF8F3]">Quick Links</p>
              <ul className="mt-3.5 space-y-2.5 text-sm text-[#C7BFAF]">
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavSection('catalog', 'All', 'catalog')}
                    className="transition-colors hover:text-[#E6A37E] cursor-pointer"
                  >
                    Furniture Catalog
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavSection('featured-collection', 'Chairs', 'chairs-tables')}
                    className="transition-colors hover:text-[#E6A37E] cursor-pointer"
                  >
                    Chairs & Dining Tables
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavSection('featured-collection', 'Beds', 'beds-sofas')}
                    className="transition-colors hover:text-[#E6A37E] cursor-pointer"
                  >
                    Platform Beds & Sofas
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavSection('species-guide', undefined, 'species')}
                    className="transition-colors hover:text-[#E6A37E] cursor-pointer"
                  >
                    Philippine Tree Species
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 3: Payments & Freight */}
            <div className="py-8 md:col-span-3 md:px-8 md:py-0">
              <p className="text-sm font-semibold text-[#FAF8F3]">Payments & Freight</p>
              <ul className="mt-3.5 space-y-2 text-sm text-[#C7BFAF]">
                <li>Credit & Debit Card</li>
                <li>GCash, Maya & GrabPay</li>
                <li>BDO, BPI & UnionBank Transfer</li>
                <li>Cash on Delivery (COD)</li>
              </ul>
              <p className="mt-3 text-xs text-[#E6A37E]">
                Free freight on orders over ₱25,000
              </p>
            </div>

            {/* Column 4: Direct Store Actions */}
            <div className="pt-8 md:col-span-2 md:pl-8 md:pt-0">
              <p className="text-sm font-semibold text-[#FAF8F3]">Account & Seller</p>
              <div className="mt-3.5 flex flex-col items-start gap-2.5">
                {authUser ? (
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-[#FAF8F3] transition-colors hover:border-[#C8521A] hover:bg-[#C8521A] cursor-pointer"
                  >
                    <span>Alerts ({unreadNotifications})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenAuth('signup', 'customer')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-[#FAF8F3] transition-colors hover:border-[#C8521A] hover:bg-[#C8521A] cursor-pointer"
                  >
                    <span>Sign Up / Log In</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleOpenSellerCenter('orders')}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-[#FAF8F3] transition-colors hover:border-[#C8521A] hover:bg-[#C8521A] cursor-pointer"
                >
                  <span>Seller Center</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOrdersSeedQuery(undefined);
                    setOrdersOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-[#FAF8F3] transition-colors hover:border-[#C8521A] hover:bg-[#C8521A] cursor-pointer"
                >
                  <span>Track Order</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/12 pt-6 text-xs text-[#9C9486] sm:flex-row sm:items-center">
            <p>© 2026 FurniCart. Newly opened solid-timber furniture storefront.</p>
            <p>All prices in Philippine Pesos (₱) · 12% VAT calculated at checkout</p>
          </div>
        </div>
      </footer>

      {/* Non-intrusive Add-to-Cart / Account Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-18 left-4 right-4 z-40 flex items-center justify-between gap-3 rounded-2xl border border-[#141413]/15 bg-[#141413] px-4 py-3 text-xs font-medium text-[#FAF8F3] shadow-xl sm:bottom-5 sm:left-auto sm:right-5 sm:justify-start sm:rounded-full sm:py-2.5"
        >
          <div className="flex items-center gap-2.5">
            <Check className="h-4 w-4 shrink-0 text-[#E6A37E]" aria-hidden="true" />
            <span>{toast.message}</span>
          </div>
          {toast.showCartAction && (
            <button
              type="button"
              onClick={() => {
                setToast(null);
                setCartOpen(true);
              }}
              className="ml-1 shrink-0 rounded-full bg-[#C8521A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#A84212] cursor-pointer"
            >
              View Cart
            </button>
          )}
        </div>
      )}

      <MobileBottomNav
        user={authUser}
        workspaceMode={workspaceMode}
        sellerTab={sellerTab}
        activeNav={activeNav}
        ordersOpen={ordersOpen}
        onNavigateCatalog={() => handleNavSection('catalog', 'All', 'catalog')}
        onNavigateSpecies={() => handleNavSection('species-guide', undefined, 'species')}
        onOpenOrders={() => {
          setOrdersSeedQuery(undefined);
          setOrdersOpen(true);
        }}
        onOpenSellerCenter={handleOpenSellerCenter}
        onBackToStorefront={() => handleNavSection('top', undefined, 'catalog')}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />

      {/* Modals & Drawers */}
      <ProductModal
        product={inspectedProduct?.product ?? null}
        initialSpecies={inspectedProduct?.speciesId ?? 'acacia'}
        focusReviews={inspectedProduct?.focusReviews}
        authUser={authUser}
        authToken={authToken}
        onClose={() => setInspectedProduct(null)}
        onAddToCart={handleAddToCart}
        onRatingUpdated={handleProductRatingUpdated}
      />

      <CartDrawer
        open={cartOpen}
        quote={activeQuote}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onProceedToCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        products={catalogProducts}
        quote={activeQuote}
        cartItems={cartItems}
        authToken={authToken}
        user={authUser}
        onClose={() => setCheckoutOpen(false)}
        onOrderSuccess={handleOrderSuccess}
        onViewOrders={() => {
          setOrdersOpen(true);
        }}
      />

      <OrdersModal
        open={ordersOpen}
        authToken={authToken}
        user={authUser}
        initialOrderNumber={ordersSeedQuery}
        onClose={() => setOrdersOpen(false)}
      />

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        initialRole={authModalRole}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />

      <LogoutConfirmModal
        open={logoutModalOpen}
        user={authUser}
        authToken={authToken}
        onClose={() => {
          setLogoutModalOpen(false);
          setOpenSellerSignupAfterLogout(false);
        }}
        onConfirmLoggedOut={handleCompleteLogout}
      />

      <NotificationsPanel
        open={notificationsOpen}
        user={authUser}
        notifications={notifications}
        onClose={() => setNotificationsOpen(false)}
        onMarkRead={(id) => void handleMarkNotificationRead(id)}
        onMarkAllRead={() => void handleMarkAllNotificationsRead()}
        onDismiss={(id) => void handleDismissNotification(id)}
        onOpenAuth={(mode) => handleOpenAuth(mode, 'customer')}
        onInspectOrder={(orderNumber) => {
          if (authUser?.role === 'seller') {
            handleOpenSellerCenter('orders');
          } else {
            setOrdersSeedQuery(orderNumber);
            setOrdersOpen(true);
          }
        }}
      />
    </div>
  );
}
