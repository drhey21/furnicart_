import { useEffect } from 'react';
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  Package,
  ShoppingBag,
  Store,
  Trees,
  User,
  X,
} from 'lucide-react';
import { CATEGORIES, type AuthUser, type FurnitureCategory } from '../shared/catalog.ts';
import type { AuthMode } from './AuthModal.tsx';
import type { SellerWorkspaceTab } from './SellerCenter.tsx';

interface HeaderProps {
  cartCount: number;
  unreadNotifications: number;
  user: AuthUser | null;
  workspaceMode: 'storefront' | 'seller';
  sellerTab: SellerWorkspaceTab;
  activeNav: string;
  activeCategory?: FurnitureCategory;
  mobileMenuOpen: boolean;
  onMobileMenuOpenChange: (open: boolean) => void;
  onOpenCart: () => void;
  onOpenOrders: () => void;
  onOpenNotifications: () => void;
  onOpenAuth: (mode: AuthMode) => void;
  onLogout: () => void;
  onSelectCategoryLink: (sectionId: string, category?: string, navKey?: string) => void;
  onOpenSellerCenter: (tab?: SellerWorkspaceTab) => void;
}

export function Header({
  cartCount,
  unreadNotifications,
  user,
  workspaceMode,
  sellerTab,
  activeNav,
  activeCategory = 'All',
  mobileMenuOpen,
  onMobileMenuOpenChange,
  onOpenCart,
  onOpenOrders,
  onOpenNotifications,
  onOpenAuth,
  onLogout,
  onSelectCategoryLink,
  onOpenSellerCenter,
}: HeaderProps) {
  const firstName = user?.fullName.trim().split(/\s+/)[0] || 'Account';
  const isSeller = user?.role === 'seller';
  const inSellerWorkspace = workspaceMode === 'seller' && isSeller;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onMobileMenuOpenChange(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [mobileMenuOpen, onMobileMenuOpenChange]);

  const navItems: Array<{
    key: string;
    label: string;
    hint: string;
    action: () => void;
  }> = inSellerWorkspace
    ? [
        {
          key: 'seller-orders',
          label: 'Orders & Shipments',
          hint: 'Update couriers & tracking',
          action: () => onOpenSellerCenter('orders'),
        },
        {
          key: 'seller-products',
          label: 'Products & Inventory',
          hint: 'Add & edit furniture listings',
          action: () => onOpenSellerCenter('products'),
        },
        {
          key: 'storefront-preview',
          label: 'Buyer Storefront',
          hint: 'View live customer catalog',
          action: () => onSelectCategoryLink('top', undefined, 'catalog'),
        },
      ]
    : [
        {
          key: 'catalog',
          label: 'Catalog',
          hint: 'Browse all timber pieces',
          action: () => onSelectCategoryLink('catalog', 'All', 'catalog'),
        },
        {
          key: 'chairs-tables',
          label: 'Chairs & Tables',
          hint: 'Dining & seating crafts',
          action: () => onSelectCategoryLink('featured-collection', 'Chairs', 'chairs-tables'),
        },
        {
          key: 'beds-sofas',
          label: 'Beds & Sofas',
          hint: 'Platform beds & boucle sofas',
          action: () => onSelectCategoryLink('featured-collection', 'Beds', 'beds-sofas'),
        },
        {
          key: 'species',
          label: 'Wood Species',
          hint: '8 native Philippine hardwoods',
          action: () => onSelectCategoryLink('species-guide', undefined, 'species'),
        },
        {
          key: 'orders',
          label: 'Orders',
          hint: 'Track live deliveries',
          action: () => onOpenOrders(),
        },
        {
          key: 'seller',
          label: 'Seller Center',
          hint: 'Manage listings & shipments',
          action: () => onOpenSellerCenter('orders'),
        },
      ];

  const isNavItemActive = (key: string) =>
    inSellerWorkspace
      ? (sellerTab === 'orders' && key === 'seller-orders') ||
        (sellerTab === 'products' && key === 'seller-products')
      : workspaceMode === 'seller'
        ? key === 'seller'
        : activeNav === key;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#141413]/10 bg-[#FAF8F3]">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6 lg:gap-6">
          {/* Zone 1: Geometric Architectural Brand Lockup */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              if (isSeller) {
                onOpenSellerCenter('orders');
              } else {
                onSelectCategoryLink('top', undefined, 'catalog');
              }
            }}
            className="group inline-flex shrink-0 items-center gap-2 text-[#141413] whitespace-nowrap sm:gap-2.5"
          >
            <svg
              viewBox="0 0 36 36"
              className="h-7 w-7 shrink-0 text-[#141413] transition-colors group-hover:text-[#C8521A] sm:h-8 sm:w-8"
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
              <span className="font-display text-lg font-semibold tracking-tight text-[#141413] sm:text-xl">
                FurniCart
              </span>
              <span className="mt-0.5 text-[8px] font-semibold tracking-[0.24em] text-[#6B655C] uppercase sm:text-[9px] sm:tracking-[0.26em]">
                {inSellerWorkspace ? 'Seller Center' : 'Timber Studio'}
              </span>
            </span>
          </a>

          {/* Zone 2: Clean Single-Line Navigation Links (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-5 text-sm font-medium text-[#242321] lg:flex"
          >
            {navItems.map((item) => {
              const isActive = isNavItemActive(item.key);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={item.action}
                  className={`relative shrink-0 py-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    isActive ? 'text-[#141413] font-semibold' : 'text-[#524E47] hover:text-[#C8521A]'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[#C8521A]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Notifications + Auth + Cart/Seller + Mobile Drawer Toggle */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            {/* Notification Bell */}
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label={`Open notifications${unreadNotifications > 0 ? ` (${unreadNotifications} unread)` : ''}`}
              className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#141413]/15 bg-white text-[#141413] transition-colors hover:border-[#C8521A] hover:text-[#C8521A] sm:h-9 sm:w-9 cursor-pointer"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-[#C8521A] px-1 font-mono text-[10px] font-bold leading-4 text-white tabular-nums">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>

            {/* Auth Controls (Desktop sm+) */}
            {user ? (
              <div className="hidden items-center gap-1.5 sm:flex">
                <span className="inline-flex max-w-40 items-center gap-1.5 rounded-full border border-[#141413]/15 bg-[#EFE8DC] px-3 py-1.5 text-xs font-semibold text-[#141413] whitespace-nowrap">
                  {isSeller ? (
                    <Store className="h-3.5 w-3.5 shrink-0 text-[#C8521A]" aria-hidden="true" />
                  ) : (
                    <User className="h-3.5 w-3.5 shrink-0 text-[#C8521A]" aria-hidden="true" />
                  )}
                  <span className="truncate">{isSeller ? user.shopName || firstName : firstName}</span>
                </span>
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Log out"
                  title="Log out"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#141413]/15 bg-white text-[#524E47] transition-colors hover:border-[#141413] hover:text-[#141413] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="hidden items-center gap-1.5 sm:flex">
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-[#242321] transition-colors hover:text-[#C8521A] whitespace-nowrap cursor-pointer"
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="shrink-0 rounded-full border border-[#141413]/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141413] transition-colors hover:border-[#C8521A] hover:text-[#C8521A] whitespace-nowrap cursor-pointer"
                >
                  Sign Up
                </button>
              </div>
            )}

            {/* Compact Mobile Account Trigger (<sm) */}
            {user ? (
              <button
                type="button"
                onClick={() => onMobileMenuOpenChange(true)}
                aria-label={`Open account menu for ${firstName}`}
                className="inline-flex h-10 max-w-24 items-center gap-1 rounded-full border border-[#141413]/15 bg-[#EFE8DC] px-2.5 text-xs font-semibold text-[#141413] sm:hidden cursor-pointer"
              >
                {isSeller ? (
                  <Store className="h-3.5 w-3.5 shrink-0 text-[#C8521A]" aria-hidden="true" />
                ) : (
                  <User className="h-3.5 w-3.5 shrink-0 text-[#C8521A]" aria-hidden="true" />
                )}
                <span className="truncate">{firstName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                aria-label="Log in or sign up"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#141413]/15 bg-white text-[#141413] sm:hidden cursor-pointer"
              >
                <User className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            {/* Cart CTA for Customers/Guests; Seller Center Shortcut when logged in as Seller */}
            {isSeller ? (
              workspaceMode === 'storefront' && (
                <button
                  type="button"
                  onClick={() => onOpenSellerCenter('orders')}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#C8521A] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#A84212] whitespace-nowrap sm:h-auto sm:px-4 sm:py-2 cursor-pointer"
                >
                  <Store className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden xs:inline sm:inline">Seller Center</span>
                  <span className="xs:hidden sm:hidden">Seller</span>
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Open shopping cart with ${cartCount} items`}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#141413] px-3 text-sm font-medium text-[#FAF8F3] transition-colors hover:bg-[#C8521A] whitespace-nowrap sm:h-auto sm:gap-2 sm:px-4 sm:py-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8521A]"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Cart</span>
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#C8521A] px-1.5 py-0.5 font-mono text-xs font-semibold text-white tabular-nums">
                  {cartCount}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onMobileMenuOpenChange(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#141413]/15 bg-white text-[#141413] lg:hidden cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Slide-Over Mobile Navigation Drawer (<lg) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#141413]/60 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
          onClick={(e) => {
            if (e.target === e.currentTarget) onMobileMenuOpenChange(false);
          }}
        >
          <aside className="flex h-full w-[86vw] max-w-sm flex-col border-l border-[#141413]/15 bg-[#FAF8F3] shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-[#141413]/10 px-5 py-3.5">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.2em] text-[#C8521A] uppercase">
                  Navigation
                </p>
                <p className="font-display text-lg font-semibold text-[#141413]">
                  FurniCart {inSellerWorkspace ? 'Seller' : 'Studio'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onMobileMenuOpenChange(false)}
                aria-label="Close mobile menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#141413]/15 bg-white text-[#141413] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {/* Account Card */}
              <div className="rounded-2xl border border-[#141413]/12 bg-[#EFE8DC]/75 p-4">
                {user ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold tracking-wider text-[#C8521A] uppercase">
                        {isSeller ? 'Seller Account' : 'Customer Account'}
                      </p>
                      <p className="mt-0.5 truncate text-sm font-semibold text-[#141413]">
                        {isSeller ? user.shopName || user.fullName : user.fullName}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[#6B655C]">{user.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onMobileMenuOpenChange(false);
                        onLogout();
                      }}
                      className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-[#141413]/20 bg-white px-3.5 py-2 text-xs font-semibold text-[#C8521A] cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Log Out</span>
                    </button>
                  </div>
                ) : (
                  <div>
                    <p className="text-xs font-medium text-[#3F3B35]">
                      Sign in with email verification to save orders, leave reviews, or sell pieces.
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          onMobileMenuOpenChange(false);
                          onOpenAuth('login');
                        }}
                        className="min-h-[44px] rounded-full border border-[#141413]/20 bg-white px-4 py-2 text-xs font-semibold text-[#141413] cursor-pointer"
                      >
                        Log In
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onMobileMenuOpenChange(false);
                          onOpenAuth('signup');
                        }}
                        className="min-h-[44px] rounded-full bg-[#C8521A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        Sign Up
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Primary Links */}
              <nav aria-label="Drawer navigation links" className="mt-5 space-y-1.5">
                {navItems.map((item) => {
                  const active = isNavItemActive(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        onMobileMenuOpenChange(false);
                        item.action();
                      }}
                      className={`flex min-h-[52px] w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#C8521A]/40 bg-[#F6E6DC] text-[#141413]'
                          : 'border-transparent bg-white/70 text-[#141413] hover:border-[#141413]/12 hover:bg-white'
                      }`}
                    >
                      <div>
                        <p
                          className={`text-sm ${
                            active ? 'font-semibold text-[#C8521A]' : 'font-semibold text-[#141413]'
                          }`}
                        >
                          {item.label}
                        </p>
                        <p className="text-[11px] text-[#6B655C]">{item.hint}</p>
                      </div>
                      <ChevronRight
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-[#C8521A]' : 'text-[#6B655C]'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </nav>

              {/* Quick Category Shortcuts when browsing storefront */}
              {!inSellerWorkspace && (
                <div className="mt-6 border-t border-[#141413]/10 pt-4">
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-[#6B655C] uppercase">
                    Browse by Category
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {CATEGORIES.map((cat) => {
                      const selected = activeCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            onMobileMenuOpenChange(false);
                            onSelectCategoryLink(
                              'featured-collection',
                              cat,
                              cat === 'Chairs' || cat === 'Tables'
                                ? 'chairs-tables'
                                : cat === 'Beds' || cat === 'Sofas'
                                  ? 'beds-sofas'
                                  : 'catalog'
                            );
                          }}
                          className={`min-h-[40px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                            selected
                              ? 'border-[#141413] bg-[#141413] text-[#FAF8F3]'
                              : 'border-[#141413]/15 bg-white text-[#242321]'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Quick Action Footer */}
            <div className="grid grid-cols-2 gap-2.5 border-t border-[#141413]/10 bg-white px-5 py-3.5">
              <button
                type="button"
                onClick={() => {
                  onMobileMenuOpenChange(false);
                  onOpenNotifications();
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#141413]/15 bg-[#FAF8F3] px-3 text-xs font-semibold text-[#141413] cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5 text-[#C8521A]" aria-hidden="true" />
                <span>Alerts ({unreadNotifications})</span>
              </button>
              {isSeller ? (
                <button
                  type="button"
                  onClick={() => {
                    onMobileMenuOpenChange(false);
                    onOpenSellerCenter('orders');
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#141413] px-3 text-xs font-semibold text-[#FAF8F3] cursor-pointer"
                >
                  <Trees className="h-3.5 w-3.5 text-[#E6A37E]" aria-hidden="true" />
                  <span>Workspace</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onMobileMenuOpenChange(false);
                    onOpenOrders();
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#141413] px-3 text-xs font-semibold text-[#FAF8F3] cursor-pointer"
                >
                  <Package className="h-3.5 w-3.5 text-[#E6A37E]" aria-hidden="true" />
                  <span>Track Order</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
