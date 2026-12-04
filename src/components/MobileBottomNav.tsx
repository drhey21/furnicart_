import { LayoutGrid, Menu, Package, ShoppingBag, Store, Trees, Truck } from 'lucide-react';
import type { AuthUser } from '../shared/catalog.ts';
import type { SellerWorkspaceTab } from './SellerCenter.tsx';

interface MobileBottomNavProps {
  user: AuthUser | null;
  workspaceMode: 'storefront' | 'seller';
  sellerTab: SellerWorkspaceTab;
  activeNav: string;
  ordersOpen: boolean;
  onNavigateCatalog: () => void;
  onNavigateSpecies: () => void;
  onOpenOrders: () => void;
  onOpenSellerCenter: (tab?: SellerWorkspaceTab) => void;
  onBackToStorefront: () => void;
  onOpenMenu: () => void;
}

export function MobileBottomNav({
  user,
  workspaceMode,
  sellerTab,
  activeNav,
  ordersOpen,
  onNavigateCatalog,
  onNavigateSpecies,
  onOpenOrders,
  onOpenSellerCenter,
  onBackToStorefront,
  onOpenMenu,
}: MobileBottomNavProps) {
  const isSeller = user?.role === 'seller';
  const inSellerWorkspace = workspaceMode === 'seller' && isSeller;

  if (inSellerWorkspace) {
    const items = [
      {
        key: 'seller-orders',
        label: 'Shipments',
        icon: Truck,
        active: sellerTab === 'orders',
        onClick: () => onOpenSellerCenter('orders'),
      },
      {
        key: 'seller-products',
        label: 'Listings',
        icon: Package,
        active: sellerTab === 'products',
        onClick: () => onOpenSellerCenter('products'),
      },
      {
        key: 'storefront',
        label: 'Storefront',
        icon: ShoppingBag,
        active: false,
        onClick: onBackToStorefront,
      },
      {
        key: 'menu',
        label: 'Menu',
        icon: Menu,
        active: false,
        onClick: onOpenMenu,
      },
    ];

    return (
      <nav
        aria-label="Mobile seller navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#141413]/12 bg-[#FAF8F3] lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid h-14 grid-cols-4 items-center px-1">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                aria-current={item.active ? 'page' : undefined}
                className={`relative flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  item.active ? 'text-[#C8521A] font-semibold' : 'text-[#524E47] hover:text-[#141413]'
                }`}
              >
                {item.active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-[#C8521A]"
                  />
                )}
                <Icon className="h-5 w-5" strokeWidth={item.active ? 2.25 : 1.8} aria-hidden="true" />
                <span className="leading-none tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  }

  const storefrontItems = [
    {
      key: 'catalog',
      label: 'Shop',
      icon: LayoutGrid,
      active:
        !ordersOpen &&
        workspaceMode === 'storefront' &&
        (activeNav === 'catalog' || activeNav === 'chairs-tables' || activeNav === 'beds-sofas'),
      onClick: onNavigateCatalog,
    },
    {
      key: 'species',
      label: 'Woods',
      icon: Trees,
      active: !ordersOpen && workspaceMode === 'storefront' && activeNav === 'species',
      onClick: onNavigateSpecies,
    },
    {
      key: 'orders',
      label: 'Orders',
      icon: Package,
      active: ordersOpen,
      onClick: onOpenOrders,
    },
    {
      key: 'seller',
      label: 'Seller',
      icon: Store,
      active: workspaceMode === 'seller',
      onClick: () => onOpenSellerCenter('orders'),
    },
  ];

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#141413]/12 bg-[#FAF8F3] lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid h-14 grid-cols-4 items-center px-1">
        {storefrontItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className={`relative flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                item.active ? 'text-[#C8521A] font-semibold' : 'text-[#524E47] hover:text-[#141413]'
              }`}
            >
              {item.active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-0.5 w-8 rounded-full bg-[#C8521A]"
                />
              )}
              <Icon className="h-5 w-5" strokeWidth={item.active ? 2.25 : 1.8} aria-hidden="true" />
              <span className="leading-none tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
