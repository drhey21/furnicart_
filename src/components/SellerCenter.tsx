import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  ImagePlus,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  ORDER_STATUS_STEPS,
  PH_COURIERS,
  TREE_SPECIES,
  formatPeso,
  getSpeciesById,
  summarizeSellerOrders,
  validateProductImageUrl,
  validateSellerProductInput,
  validateShipmentUpdateInput,
  type AuthUser,
  type FurnitureCategory,
  type FurnitureProduct,
  type OrderFulfillmentStatus,
  type OrderRecord,
  type SvgFurnitureVariant,
  type TreeSpeciesId,
} from '../shared/catalog.ts';
import type { AuthMode } from './AuthModal.tsx';
import { ProductVisual } from './ProductVisual.tsx';

export type SellerWorkspaceTab = 'orders' | 'products';

interface SellerCenterProps {
  user: AuthUser | null;
  authToken: string | null;
  activeTab: SellerWorkspaceTab;
  onChangeTab: (tab: SellerWorkspaceTab) => void;
  onBackToStorefront: () => void;
  onOpenAuth: (mode: AuthMode, role: 'customer' | 'seller') => void;
  onLogout: (openSellerSignupAfter?: boolean) => void;
  onCatalogMutated: () => void;
  onNotifyToast: (message: string) => void;
}

const PRODUCT_CATEGORIES = CATEGORIES.filter(
  (c): c is Exclude<FurnitureCategory, 'All'> => c !== 'All'
);

function categoryToSvgVariant(category: Exclude<FurnitureCategory, 'All'>): SvgFurnitureVariant {
  switch (category) {
    case 'Chairs':
    case 'Sofas':
      return 'lounge-chair';
    case 'Tables':
      return 'coffee-table';
    case 'Beds':
      return 'nightstand';
    case 'Storage':
      return 'bookshelf';
    case 'Desks':
      return 'writing-desk';
    default:
      return 'lounge-chair';
  }
}

async function compressFurnitureImage(file: File): Promise<string> {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Please upload a PNG, JPG, or WebP photo.');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Photo file must be 8 MB or smaller.');
  }

  if ((file.type === 'image/png' || file.type === 'image/webp') && file.size <= 180 * 1024) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Could not read image file.'));
        }
      };
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.readAsDataURL(file);
    });
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not load the selected image.'));
      el.src = objectUrl;
    });

    const maxSide = 960;
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || maxSide) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || maxSide) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing is not supported in this browser.');
    }
    ctx.fillStyle = '#FAF8F3';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function SellerCenter({
  user,
  authToken,
  activeTab,
  onChangeTab,
  onBackToStorefront,
  onOpenAuth,
  onLogout,
  onCatalogMutated,
  onNotifyToast,
}: SellerCenterProps) {
  const [products, setProducts] = useState<FurnitureProduct[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Orders & Shipments filter state
  const [statusFilter, setStatusFilter] = useState<OrderFulfillmentStatus | 'All'>('All');
  const [orderSearch, setOrderSearch] = useState('');

  // Shipment Editor Modal state
  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null);
  const [shipStatus, setShipStatus] = useState<OrderFulfillmentStatus>('Preparing Timber');
  const [shipCourier, setShipCourier] = useState<string>(PH_COURIERS[0]);
  const [shipTracking, setShipTracking] = useState('');
  const [shipLocation, setShipLocation] = useState('');
  const [shipEta, setShipEta] = useState('');
  const [shipNote, setShipNote] = useState('');
  const [shipErrors, setShipErrors] = useState<Record<string, string>>({});
  const [shipSaving, setShipSaving] = useState(false);

  // Add / Edit Published Furniture Modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<FurnitureProduct | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState<Exclude<FurnitureCategory, 'All'>>('Chairs');
  const [prodPrice, setProdPrice] = useState('14500');
  const [prodStock, setProdStock] = useState('6');
  const [prodDimensions, setProdDimensions] = useState('120 × 45 × 48 cm');
  const [prodWeight, setProdWeight] = useState('16');
  const [prodLeadTime, setProdLeadTime] = useState('Ready to ship');
  const [prodDescription, setProdDescription] = useState('');
  const [prodSpecies, setProdSpecies] = useState<TreeSpeciesId[]>(['narra', 'acacia']);
  const [prodDefaultSpecies, setProdDefaultSpecies] = useState<TreeSpeciesId>('narra');
  const [prodImageUrl, setProdImageUrl] = useState('');
  const [prodImageBusy, setProdImageBusy] = useState(false);
  const [prodErrors, setProdErrors] = useState<Record<string, string>>({});
  const [prodSaving, setProdSaving] = useState(false);

  // Edit Photo Modal state
  const [editingPhotoProduct, setEditingPhotoProduct] = useState<FurnitureProduct | null>(null);
  const [editPhotoUrl, setEditPhotoUrl] = useState('');
  const [editPhotoBusy, setEditPhotoBusy] = useState(false);
  const [editPhotoError, setEditPhotoError] = useState('');
  const [editPhotoSaving, setEditPhotoSaving] = useState(false);

  // Inline inventory edit drafts keyed by productId
  const [draftEdits, setDraftEdits] = useState<
    Record<string, { basePrice: string; inStockCount: string }>
  >({});
  const [savingProductId, setSavingProductId] = useState<string | null>(null);

  const isSeller = user?.role === 'seller' && Boolean(authToken);

  const fetchSellerOverview = useCallback(async () => {
    if (!authToken || user?.role !== 'seller') return;
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/seller/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as {
        products?: FurnitureProduct[];
        orders?: OrderRecord[];
        error?: string;
      };
      if (!res.ok) {
        setLoadError(data.error ?? 'Could not load Seller Center data.');
        return;
      }
      const nextProducts = data.products ?? [];
      setProducts(nextProducts);
      setOrders(data.orders ?? []);
      const drafts: Record<string, { basePrice: string; inStockCount: string }> = {};
      for (const p of nextProducts) {
        drafts[p.id] = {
          basePrice: String(p.basePrice),
          inStockCount: String(p.inStockCount),
        };
      }
      setDraftEdits(drafts);
    } catch {
      setLoadError('Unable to reach the Seller Center service.');
    } finally {
      setLoading(false);
    }
  }, [authToken, user?.role]);

  useEffect(() => {
    if (isSeller) {
      void fetchSellerOverview();
    }
  }, [isSeller, fetchSellerOverview]);

  const summary = useMemo(() => summarizeSellerOrders(orders), [orders]);

  const filteredOrders = useMemo(() => {
    const query = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (query.length > 0) {
        const hay = `${o.orderNumber} ${o.shipping.fullName} ${o.shipping.city} ${o.shipment.trackingNumber}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [orders, statusFilter, orderSearch]);

  const openShipmentEditor = (order: OrderRecord) => {
    setEditingOrder(order);
    const currentIdx = ORDER_STATUS_STEPS.indexOf(order.status);
    const nextStep =
      currentIdx >= 0 && currentIdx < ORDER_STATUS_STEPS.length - 1
        ? ORDER_STATUS_STEPS[currentIdx + 1]
        : order.status;
    setShipStatus(nextStep);
    setShipCourier(order.shipment.courier || PH_COURIERS[0]);
    setShipTracking(order.shipment.trackingNumber);
    setShipLocation(order.shipment.currentLocation);
    setShipEta(order.shipment.estimatedDelivery);
    setShipNote(`Updated fulfillment to ${nextStep}.`);
    setShipErrors({});
  };

  const handleSaveShipment = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingOrder || !authToken) return;

    const payload = {
      status: shipStatus,
      courier: shipCourier,
      trackingNumber: shipTracking,
      currentLocation: shipLocation,
      estimatedDelivery: shipEta,
      note: shipNote,
    };

    const validation = validateShipmentUpdateInput(payload);
    if (!validation.valid) {
      setShipErrors(validation.errors);
      return;
    }

    setShipErrors({});
    setShipSaving(true);
    try {
      const res = await fetch(
        `/api/seller/orders/${encodeURIComponent(editingOrder.orderNumber)}/shipment`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json()) as {
        order?: OrderRecord;
        orders?: OrderRecord[];
        error?: string;
        errors?: Record<string, string>;
      };
      if (!res.ok) {
        if (data.errors) setShipErrors(data.errors);
        onNotifyToast(data.error ?? 'Could not update shipment.');
        return;
      }
      if (data.orders) setOrders(data.orders);
      onNotifyToast(`Updated ${editingOrder.orderNumber} to ${shipStatus}`);
      setEditingOrder(null);
    } catch {
      onNotifyToast('Network error while saving shipment update.');
    } finally {
      setShipSaving(false);
    }
  };

  const toggleProductSpecies = (spId: TreeSpeciesId) => {
    setProdSpecies((prev) => {
      const exists = prev.includes(spId);
      if (exists && prev.length === 1) return prev;
      const next = exists ? prev.filter((id) => id !== spId) : [...prev, spId];
      if (!next.includes(prodDefaultSpecies)) {
        setProdDefaultSpecies(next[0]);
      }
      return next;
    });
  };

  const handleAddPhotoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProdImageBusy(true);
    setProdErrors((prev) => {
      const next = { ...prev };
      delete next.imageUrl;
      return next;
    });
    try {
      const dataUrl = await compressFurnitureImage(file);
      const check = validateProductImageUrl(dataUrl);
      if (!check.valid) {
        setProdErrors((prev) => ({
          ...prev,
          imageUrl: check.error ?? 'Uploaded image exceeds size limits.',
        }));
        return;
      }
      setProdImageUrl(check.normalized ?? dataUrl);
    } catch (err) {
      setProdErrors((prev) => ({
        ...prev,
        imageUrl: err instanceof Error ? err.message : 'Could not process image file.',
      }));
    } finally {
      setProdImageBusy(false);
    }
  };

  const syncProductsAndDrafts = (nextProducts: FurnitureProduct[]) => {
    setProducts(nextProducts);
    const drafts: Record<string, { basePrice: string; inStockCount: string }> = {};
    for (const p of nextProducts) {
      drafts[p.id] = {
        basePrice: String(p.basePrice),
        inStockCount: String(p.inStockCount),
      };
    }
    setDraftEdits(drafts);
  };

  const openProductCreator = () => {
    setEditingProduct(null);
    setProdName('');
    setProdCategory('Chairs');
    setProdPrice('14500');
    setProdStock('6');
    setProdDimensions('120 × 45 × 48 cm');
    setProdWeight('16');
    setProdLeadTime('Ready to ship');
    setProdDescription('');
    setProdSpecies(['narra', 'acacia']);
    setProdDefaultSpecies('narra');
    setProdImageUrl('');
    setProdErrors({});
    setProductModalOpen(true);
  };

  const openProductEditor = (product: FurnitureProduct) => {
    const draft = draftEdits[product.id];
    setEditingProduct(product);
    setProdName(product.name);
    setProdCategory(product.category);
    setProdPrice(draft ? draft.basePrice : String(product.basePrice));
    setProdStock(draft ? draft.inStockCount : String(product.inStockCount));
    setProdDimensions(product.dimensions);
    setProdWeight(String(product.weightKg));
    setProdLeadTime(product.leadTime);
    setProdDescription(product.description);
    const speciesList =
      product.availableSpecies.length > 0 ? product.availableSpecies : (['narra'] as TreeSpeciesId[]);
    setProdSpecies(speciesList);
    setProdDefaultSpecies(
      speciesList.includes(product.defaultSpecies) ? product.defaultSpecies : speciesList[0]
    );
    setProdImageUrl(product.imageUrl ?? '');
    setProdErrors({});
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken) return;

    const trimmedImage = prodImageUrl.trim();
    const validationPayload = {
      name: prodName,
      category: prodCategory,
      basePrice: Number(prodPrice),
      inStockCount: Number(prodStock),
      dimensions: prodDimensions,
      weightKg: Number(prodWeight),
      leadTime: prodLeadTime,
      description: prodDescription,
      availableSpecies: prodSpecies,
      defaultSpecies: prodDefaultSpecies,
      imageUrl: trimmedImage.length > 0 ? trimmedImage : undefined,
    };

    const validation = validateSellerProductInput(validationPayload);
    if (!validation.valid) {
      setProdErrors(validation.errors);
      return;
    }

    const requestBody = {
      ...validationPayload,
      imageUrl: trimmedImage.length > 0 ? trimmedImage : editingProduct ? null : undefined,
    };

    setProdErrors({});
    setProdSaving(true);
    try {
      const endpoint = editingProduct
        ? `/api/seller/products/${encodeURIComponent(editingProduct.id)}`
        : '/api/seller/products';
      const res = await fetch(endpoint, {
        method: editingProduct ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(requestBody),
      });
      const data = (await res.json()) as {
        product?: FurnitureProduct;
        products?: FurnitureProduct[];
        error?: string;
        errors?: Record<string, string>;
      };
      if (!res.ok) {
        if (data.errors) setProdErrors(data.errors);
        onNotifyToast(
          data.error ??
            (editingProduct
              ? 'Could not update furniture listing.'
              : 'Could not publish furniture listing.')
        );
        return;
      }
      if (data.products) {
        syncProductsAndDrafts(data.products);
      }
      onCatalogMutated();
      onNotifyToast(
        editingProduct
          ? `Updated ${data.product?.name ?? prodName}`
          : `Published ${data.product?.name ?? prodName} to buyer catalog`
      );
      setProductModalOpen(false);
      setEditingProduct(null);
    } catch {
      onNotifyToast(
        editingProduct
          ? 'Unable to save furniture changes right now.'
          : 'Unable to publish listing right now.'
      );
    } finally {
      setProdSaving(false);
    }
  };

  const openPhotoEditor = (product: FurnitureProduct) => {
    setEditingPhotoProduct(product);
    setEditPhotoUrl(product.imageUrl ?? '');
    setEditPhotoError('');
  };

  const handleEditPhotoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setEditPhotoBusy(true);
    setEditPhotoError('');
    try {
      const dataUrl = await compressFurnitureImage(file);
      const check = validateProductImageUrl(dataUrl);
      if (!check.valid) {
        setEditPhotoError(check.error ?? 'Uploaded image exceeds size limits.');
        return;
      }
      setEditPhotoUrl(check.normalized ?? dataUrl);
    } catch (err) {
      setEditPhotoError(err instanceof Error ? err.message : 'Could not process image file.');
    } finally {
      setEditPhotoBusy(false);
    }
  };

  const handleSavePhotoEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingPhotoProduct || !authToken) return;

    const trimmed = editPhotoUrl.trim();
    if (trimmed.length > 0) {
      const check = validateProductImageUrl(trimmed);
      if (!check.valid) {
        setEditPhotoError(check.error ?? 'Please enter a valid image URL or upload a photo.');
        return;
      }
    }

    setEditPhotoError('');
    setEditPhotoSaving(true);
    try {
      const res = await fetch(`/api/seller/products/${encodeURIComponent(editingPhotoProduct.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          imageUrl: trimmed.length > 0 ? trimmed : null,
        }),
      });
      const data = (await res.json()) as {
        products?: FurnitureProduct[];
        error?: string;
        errors?: Record<string, string>;
      };
      if (!res.ok) {
        setEditPhotoError(data.errors?.imageUrl ?? data.error ?? 'Could not save photo.');
        return;
      }
      if (data.products) setProducts(data.products);
      onCatalogMutated();
      onNotifyToast(
        trimmed.length > 0
          ? `Updated photo for ${editingPhotoProduct.name}`
          : `Removed custom photo from ${editingPhotoProduct.name}`
      );
      setEditingPhotoProduct(null);
    } catch {
      setEditPhotoError('Network error while saving photo.');
    } finally {
      setEditPhotoSaving(false);
    }
  };

  const handleSaveInventoryRow = async (product: FurnitureProduct) => {
    if (!authToken) return;
    const draft = draftEdits[product.id];
    if (!draft) return;

    setSavingProductId(product.id);
    try {
      const res = await fetch(`/api/seller/products/${encodeURIComponent(product.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          basePrice: Number(draft.basePrice),
          inStockCount: Number(draft.inStockCount),
        }),
      });
      const data = (await res.json()) as { products?: FurnitureProduct[]; error?: string };
      if (!res.ok) {
        onNotifyToast(data.error ?? 'Could not update inventory.');
        return;
      }
      if (data.products) syncProductsAndDrafts(data.products);
      onCatalogMutated();
      onNotifyToast(`Updated ${product.name} inventory`);
    } catch {
      onNotifyToast('Network error updating listing.');
    } finally {
      setSavingProductId(null);
    }
  };

  const handleDeleteCustomProduct = async (product: FurnitureProduct) => {
    if (!authToken) return;
    setSavingProductId(product.id);
    try {
      const res = await fetch(`/api/seller/products/${encodeURIComponent(product.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as { products?: FurnitureProduct[]; error?: string };
      if (!res.ok) {
        onNotifyToast(data.error ?? 'Could not remove listing.');
        return;
      }
      if (data.products) syncProductsAndDrafts(data.products);
      onCatalogMutated();
      onNotifyToast(`Removed ${product.name} from catalog`);
    } catch {
      onNotifyToast('Network error removing listing.');
    } finally {
      setSavingProductId(null);
    }
  };

  // Gate view when user is a Guest or signed in as a Customer
  if (!isSeller) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-14 lg:py-20">
        <button
          type="button"
          onClick={onBackToStorefront}
          className="inline-flex min-h-[40px] items-center gap-2 text-xs font-semibold text-[#524E47] hover:text-[#C8521A] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Customer Storefront</span>
        </button>

        <section className="mt-4 rounded-2xl border border-[#141413]/12 bg-[#FAF8F3] p-5 sm:mt-6 sm:p-8 lg:p-12">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <p className="text-xs font-semibold tracking-[0.18em] text-[#C8521A] uppercase">
                FurniCart Seller Center
              </p>
              <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#141413] text-balance lg:text-4xl">
                Separate Workspace for Furniture Sellers & Shipments
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#524E47] sm:text-base">
                Customers browse the storefront, pick Philippine tree species, and place orders.
                Sellers sign into Seller Center to publish furniture listings, adjust peso stock,
                assign couriers, and update live order trackers.
              </p>
            </div>

            <div className="shrink-0 rounded-2xl border border-[#141413]/12 bg-[#EFE8DC] p-6 lg:w-80">
              {user?.role === 'customer' ? (
                <>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#141413]">
                    <ShoppingBag className="h-4 w-4 text-[#C8521A]" aria-hidden="true" />
                    <span>Signed in as Customer</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#524E47]">
                    Your current session (<span className="font-medium text-[#141413]">{user.email}</span>)
                    is a Customer buyer account. Log out to sign in or register as a Seller.
                  </p>
                  <div className="mt-4 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onLogout(true);
                      }}
                      className="w-full rounded-full bg-[#C8521A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#A84212] cursor-pointer"
                    >
                      Log Out & Register Seller Shop
                    </button>
                    <button
                      type="button"
                      onClick={onBackToStorefront}
                      className="w-full rounded-full border border-[#141413]/20 bg-white px-4 py-2.5 text-xs font-semibold text-[#141413] hover:border-[#141413] cursor-pointer"
                    >
                      Continue Shopping as Customer
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#141413]">
                    <Store className="h-4 w-4 text-[#C8521A]" aria-hidden="true" />
                    <span>Seller Account Required</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#524E47]">
                    Create a Seller workshop account or log in to manage catalog listings and
                    customer delivery tracking.
                  </p>
                  <div className="mt-4 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenAuth('signup', 'seller')}
                      className="w-full rounded-full bg-[#C8521A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#A84212] cursor-pointer"
                    >
                      Register Seller Account
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login', 'seller')}
                      className="w-full rounded-full border border-[#141413]/20 bg-white px-4 py-2.5 text-xs font-semibold text-[#141413] hover:border-[#141413] cursor-pointer"
                    >
                      Seller Log In
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 3-Column Clear Role Separation Comparison */}
          <div className="mt-10 grid grid-cols-1 divide-y divide-[#141413]/10 border-t border-[#141413]/10 pt-8 md:grid-cols-3 md:divide-x md:divide-y-0">
            <div className="pb-6 md:pb-0 md:pr-6">
              <p className="font-mono text-xs font-semibold text-[#C8521A]">01. Listings & Stock</p>
              <p className="mt-1.5 font-display text-lg font-semibold text-[#141413]">
                Publish Solid-Timber Pieces
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#524E47]">
                Add new furniture with Philippine tree species options, dimensions, and peso base
                pricing that appear immediately in the buyer storefront.
              </p>
            </div>
            <div className="py-6 md:px-6 md:py-0">
              <p className="font-mono text-xs font-semibold text-[#C8521A]">02. Courier Dispatch</p>
              <p className="mt-1.5 font-display text-lg font-semibold text-[#141413]">
                Manage Shipment Trackers
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#524E47]">
                Assign couriers like LBC Express Cargo or In-House Timber Fleet, issue tracking
                numbers, and advance orders through each stage.
              </p>
            </div>
            <div className="pt-6 md:pl-6 md:pt-0">
              <p className="font-mono text-xs font-semibold text-[#C8521A]">03. Buyer Alerts</p>
              <p className="mt-1.5 font-display text-lg font-semibold text-[#141413]">
                Sync Customer Notifications
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#524E47]">
                Every shipment update automatically notifies the customer and updates their live
                6-stage Order Tracker.
              </p>
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:py-10">
      {/* Seller Top Header Bar */}
      <div className="flex flex-col gap-4 border-b border-[#141413]/12 pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-[#C8521A] uppercase">
            Seller Center · {user?.shopName || 'Workshop'}
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#141413] sm:text-3xl">
            Orders, Shipments & Inventory
          </h1>
          <p className="mt-1 text-xs text-[#6B655C]">
            Managed by {user?.fullName} ({user?.email})
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2.5">
          <button
            type="button"
            onClick={() => void fetchSellerOverview()}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[#141413]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#141413] hover:border-[#141413] whitespace-nowrap sm:min-h-0 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={onBackToStorefront}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[#141413]/20 bg-[#FAF8F3] px-3.5 py-2 text-xs font-semibold text-[#141413] hover:border-[#C8521A] hover:text-[#C8521A] whitespace-nowrap sm:min-h-0 sm:px-4 cursor-pointer"
          >
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="truncate">Storefront</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeTab('products');
              openProductCreator();
            }}
            className="col-span-2 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#C8521A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A84212] whitespace-nowrap sm:col-auto sm:min-h-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add New Furniture</span>
          </button>
        </div>
      </div>

      {/* 4-Column Flat KPI Summary Strip */}
      <section
        aria-label="Seller metrics"
        className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[#141413]/12 bg-[#141413]/10 sm:grid-cols-4"
      >
        <div className="bg-[#FAF8F3] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#6B655C]">Active Listings</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#141413] tabular-nums">
            {products.length}
          </p>
        </div>
        <div className="bg-[#FAF8F3] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#6B655C]">Orders to Fulfill</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#C8521A] tabular-nums">
            {summary.toFulfillCount}
          </p>
        </div>
        <div className="bg-[#FAF8F3] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#6B655C]">In Transit / Out</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#141413] tabular-nums">
            {summary.inTransitCount}
          </p>
        </div>
        <div className="bg-[#FAF8F3] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#6B655C]">Order Volume</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#141413] tabular-nums">
            {formatPeso(summary.grossRevenuePhp)}
          </p>
        </div>
      </section>

      {/* Workspace Tabs */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Seller workspace sections"
          className="flex w-full rounded-2xl bg-[#EFE8DC] p-1 sm:inline-flex sm:w-auto sm:rounded-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'orders'}
            onClick={() => onChangeTab('orders')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-semibold transition-colors sm:flex-none sm:gap-2 sm:rounded-full sm:px-4 sm:text-xs sm:whitespace-nowrap cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-[#141413] text-[#FAF8F3]'
                : 'text-[#3F3B35] hover:text-[#141413]'
            }`}
          >
            <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Orders & Shipments ({orders.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'products'}
            onClick={() => onChangeTab('products')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-semibold transition-colors sm:flex-none sm:gap-2 sm:rounded-full sm:px-4 sm:text-xs sm:whitespace-nowrap cursor-pointer ${
              activeTab === 'products'
                ? 'bg-[#141413] text-[#FAF8F3]'
                : 'text-[#3F3B35] hover:text-[#141413]'
            }`}
          >
            <Package className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Products & Inventory ({products.length})</span>
          </button>
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-[#C8521A] bg-[#F6E6DC] px-4 py-3 text-sm text-[#141413]"
        >
          {loadError}
        </div>
      )}

      {/* TAB 1: ORDERS & SHIPMENT TRACKER MANAGEMENT */}
      {activeTab === 'orders' && (
        <section className="mt-6" aria-label="Customer orders and shipments">
          <div className="flex flex-col gap-3 rounded-2xl border border-[#141413]/12 bg-[#FAF8F3] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              {(['All', ...ORDER_STATUS_STEPS] as const).map((st) => {
                const active = statusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`min-h-[38px] shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap sm:min-h-0 cursor-pointer ${
                      active
                        ? 'bg-[#141413] text-[#FAF8F3]'
                        : 'border border-[#141413]/15 bg-white text-[#3F3B35] hover:border-[#C8521A]'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B655C]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search order #, buyer, city..."
                aria-label="Search seller orders"
                className="min-h-[42px] w-full rounded-full border border-[#141413]/15 bg-white py-2 pl-9 pr-3 text-xs text-[#141413] focus:border-[#C8521A] focus:outline-none sm:min-h-0"
              />
            </div>
          </div>

          {loading && orders.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#6B655C]">Loading customer orders...</p>
          ) : filteredOrders.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-[#141413]/12 bg-[#FAF8F3] px-6 py-14 text-center">
              <Truck className="mx-auto h-9 w-9 text-[#6B655C]/60" aria-hidden="true" />
              <p className="mt-3 font-display text-xl font-semibold text-[#141413]">
                {orders.length === 0
                  ? `No customer orders for ${user?.shopName || 'your shop'} yet`
                  : 'No orders match your current filter'}
              </p>
              <p className="mt-1.5 text-sm text-[#6B655C]">
                {orders.length === 0
                  ? `Only orders containing furniture published by ${user?.shopName || 'your shop'} appear here for shipment tracking.`
                  : 'Switch back to All statuses or clear your search query.'}
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {filteredOrders.map((order) => (
                <article
                  key={order.orderNumber}
                  className="rounded-2xl border border-[#141413]/12 bg-[#FAF8F3] p-4 sm:p-5"
                >
                  <div className="flex flex-col gap-3 border-b border-[#141413]/10 pb-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-base font-semibold text-[#141413]">
                          {order.orderNumber}
                        </span>
                        <span aria-hidden="true" className="text-[#6B655C]">·</span>
                        <span className="text-xs font-semibold text-[#C8521A]">
                          {order.status}
                        </span>
                        <span aria-hidden="true" className="text-[#6B655C]">·</span>
                        <span className="text-xs text-[#524E47]">{order.paymentStatus}</span>
                      </div>
                      <p className="mt-1 text-xs text-[#524E47]">
                        Buyer: <strong className="text-[#141413]">{order.shipping.fullName}</strong>{' '}
                        ({order.shipping.phone}) · {order.shipping.address}, {order.shipping.city}{' '}
                        {order.shipping.postalCode}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                      <div className="text-left sm:text-right">
                        <p className="font-mono text-base font-semibold text-[#141413] tabular-nums">
                          {formatPeso(order.quote.total)}
                        </p>
                        <p className="text-[11px] text-[#6B655C]">{order.paymentSummary}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openShipmentEditor(order)}
                        aria-label={`Manage shipment for ${order.orderNumber}`}
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-[#141413] px-4 py-2 text-xs font-semibold text-[#FAF8F3] hover:bg-[#C8521A] whitespace-nowrap sm:min-h-0 cursor-pointer"
                      >
                        <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Manage Shipment</span>
                      </button>
                    </div>
                  </div>

                  {/* Order Items & Current Tracker Summary */}
                  <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="lg:col-span-7">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B655C]">
                        Items Ordered
                      </p>
                      <ul className="mt-2 space-y-1 text-sm">
                        {order.quote.items.map((item) => (
                          <li
                            key={`${order.orderNumber}:${item.productId}:${item.speciesId}`}
                            className="flex justify-between gap-3 text-[#242321]"
                          >
                            <span>
                              {item.quantity}× {item.name}{' '}
                              <span className="text-xs text-[#6B655C]">({item.speciesName})</span>
                            </span>
                            <span className="font-mono text-xs font-medium text-[#141413] tabular-nums">
                              {formatPeso(item.lineTotal)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="border-t border-[#141413]/10 pt-3 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B655C]">
                        Active Order Tracker
                      </p>
                      <p className="mt-1.5 text-xs font-semibold text-[#141413]">
                        {order.shipment.courier} ·{' '}
                        <span className="font-mono text-[#C8521A]">
                          {order.shipment.trackingNumber}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-[#524E47]">
                        Hub: {order.shipment.currentLocation} · ETA {order.shipment.estimatedDelivery}
                      </p>
                      {order.shipment.history[0] && (
                        <p className="mt-1 text-xs text-[#6B655C]">
                          Latest: {order.shipment.history[0].note}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: PRODUCTS & INVENTORY MANAGEMENT */}
      {activeTab === 'products' && (
        <section className="mt-6" aria-label="Seller products and inventory">
          {loading && products.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#6B655C]">
              Loading your published furniture...
            </p>
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-[#141413]/12 bg-[#FAF8F3] px-6 py-14 text-center">
              <Package className="mx-auto h-9 w-9 text-[#6B655C]/60" aria-hidden="true" />
              <p className="mt-3 font-display text-xl font-semibold text-[#141413]">
                No furniture published in {user?.shopName || 'your shop'} yet
              </p>
              <p className="mx-auto mt-1.5 max-w-lg text-sm text-[#6B655C]">
                Studio pieces on the storefront are non-orderable sample displays. Publish your own
                solid-timber furniture so customers can order from {user?.shopName || 'your workshop'}.
              </p>
              <button
                type="button"
                onClick={openProductCreator}
                className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#C8521A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#A84212] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add New Furniture</span>
              </button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#141413]/12 bg-[#FAF8F3]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#141413]/12 bg-[#EFE8DC] text-xs font-semibold text-[#3F3B35]">
                      <th className="px-5 py-3.5">SKU & Furniture Piece</th>
                      <th className="px-4 py-3.5">Category</th>
                      <th className="px-4 py-3.5">Shop</th>
                      <th className="px-4 py-3.5">Base Price (₱)</th>
                      <th className="px-4 py-3.5">Stock</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#141413]/10">
                    {products.map((product) => {
                      const draft = draftEdits[product.id] ?? {
                        basePrice: String(product.basePrice),
                        inStockCount: String(product.inStockCount),
                      };
                      const isCustomOwned =
                        product.sellerId && product.sellerId !== 'studio' && product.sellerId === user?.id;
                      const dirty =
                        draft.basePrice !== String(product.basePrice) ||
                        draft.inStockCount !== String(product.inStockCount);

                      return (
                        <tr key={product.id} className="hover:bg-white/60">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <ProductVisual
                                name={product.name}
                                imageUrl={product.imageUrl}
                                svgVariant={product.svgVariant}
                                species={getSpeciesById(product.defaultSpecies)}
                                className="h-11 w-14 shrink-0 rounded-lg border border-[#141413]/12"
                              />
                              <div className="min-w-0">
                                <p className="font-medium text-[#141413]">{product.name}</p>
                                <p className="font-mono text-[11px] text-[#6B655C]">
                                  {product.sku} · {product.availableSpecies.length} species
                                  {product.imageUrl ? ' · Photo attached' : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[#524E47]">{product.category}</td>
                          <td className="px-4 py-3.5 text-xs text-[#524E47]">
                            {isCustomOwned
                              ? user?.shopName || product.sellerName || 'Your Shop'
                              : product.sellerName || 'Your Shop'}
                          </td>
                          <td className="px-4 py-3.5">
                            <input
                              type="number"
                              min={500}
                              max={500000}
                              aria-label={`Base price for ${product.name}`}
                              value={draft.basePrice}
                              onChange={(e) =>
                                setDraftEdits((prev) => ({
                                  ...prev,
                                  [product.id]: { ...draft, basePrice: e.target.value },
                                }))
                              }
                              className="w-28 rounded-lg border border-[#141413]/20 bg-white px-2.5 py-1.5 font-mono text-xs text-[#141413] tabular-nums focus:border-[#C8521A] focus:outline-none"
                            />
                          </td>
                          <td className="px-4 py-3.5">
                            <input
                              type="number"
                              min={0}
                              max={500}
                              aria-label={`Stock count for ${product.name}`}
                              value={draft.inStockCount}
                              onChange={(e) =>
                                setDraftEdits((prev) => ({
                                  ...prev,
                                  [product.id]: { ...draft, inStockCount: e.target.value },
                                }))
                              }
                              className="w-20 rounded-lg border border-[#141413]/20 bg-white px-2.5 py-1.5 font-mono text-xs text-[#141413] tabular-nums focus:border-[#C8521A] focus:outline-none"
                            />
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openProductEditor(product)}
                                aria-label={`Edit ${product.name}`}
                                title="Edit all furniture details"
                                className="inline-flex items-center gap-1 rounded-full border border-[#141413]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#141413] hover:border-[#C8521A] hover:text-[#C8521A] cursor-pointer"
                              >
                                <Pencil className="h-3 w-3" aria-hidden="true" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openPhotoEditor(product)}
                                aria-label={`Edit photo for ${product.name}`}
                                title="Add or update furniture photo (optional)"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#141413]/15 bg-white text-[#3F3B35] hover:border-[#C8521A] hover:text-[#C8521A] cursor-pointer"
                              >
                                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={!dirty || savingProductId === product.id}
                                onClick={() => void handleSaveInventoryRow(product)}
                                aria-label={`Save inventory for ${product.name}`}
                                className="inline-flex items-center gap-1 rounded-full bg-[#141413] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#C8521A] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                              >
                                <Check className="h-3 w-3" aria-hidden="true" />
                                <span>Save</span>
                              </button>
                              {isCustomOwned && (
                                <button
                                  type="button"
                                  disabled={savingProductId === product.id}
                                  onClick={() => void handleDeleteCustomProduct(product)}
                                  aria-label={`Delete ${product.name}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#141413]/15 text-[#6B655C] hover:border-[#C8521A] hover:text-[#C8521A] cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* SHIPMENT & ORDER TRACKER MODAL */}
      {editingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#141413]/72 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Manage shipment for ${editingOrder.orderNumber}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingOrder(null);
          }}
        >
          <div className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#141413]/15 bg-[#FAF8F3] shadow-2xl sm:max-h-[92vh] sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#141413]/10 px-4 py-3.5 sm:px-6 sm:py-4">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.18em] text-[#C8521A] uppercase">
                  Seller Shipment Dispatch
                </p>
                <h2 className="mt-0.5 font-display text-lg font-semibold text-[#141413] sm:text-xl">
                  Update Tracker · {editingOrder.orderNumber}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                aria-label="Close shipment editor"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#141413] hover:bg-[#EDE6D8] sm:h-9 sm:w-9 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveShipment} noValidate className="space-y-4 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
              <div>
                <label htmlFor="ship-status" className="block text-xs font-medium text-[#242321]">
                  Fulfillment Stage
                </label>
                <select
                  id="ship-status"
                  value={shipStatus}
                  onChange={(e) => setShipStatus(e.target.value as OrderFulfillmentStatus)}
                  className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2.5 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                >
                  {ORDER_STATUS_STEPS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                {shipErrors.status && (
                  <p className="mt-1 text-xs text-[#C8521A]">{shipErrors.status}</p>
                )}
              </div>

              <div>
                <label htmlFor="ship-courier" className="block text-xs font-medium text-[#242321]">
                  Philippine Freight Courier
                </label>
                <select
                  id="ship-courier"
                  value={shipCourier}
                  onChange={(e) => setShipCourier(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2.5 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                >
                  {PH_COURIERS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {shipErrors.courier && (
                  <p className="mt-1 text-xs text-[#C8521A]">{shipErrors.courier}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="ship-tracking"
                    className="block text-xs font-medium text-[#242321]"
                  >
                    Tracking Number
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setShipTracking(
                        `PH-${editingOrder.orderNumber.replace('FC-', '')}-${Math.floor(100 + Math.random() * 900)}`
                      )
                    }
                    className="text-xs font-semibold text-[#C8521A] hover:underline cursor-pointer"
                  >
                    Generate Tracking #
                  </button>
                </div>
                <input
                  id="ship-tracking"
                  type="text"
                  value={shipTracking}
                  onChange={(e) => setShipTracking(e.target.value)}
                  placeholder="LBC-FC-9001"
                  className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2.5 font-mono text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                />
                {shipErrors.trackingNumber && (
                  <p className="mt-1 text-xs text-[#C8521A]">{shipErrors.trackingNumber}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="ship-location"
                    className="block text-xs font-medium text-[#242321]"
                  >
                    Current Location / Hub
                  </label>
                  <input
                    id="ship-location"
                    type="text"
                    value={shipLocation}
                    onChange={(e) => setShipLocation(e.target.value)}
                    placeholder="Pampanga Dispatch Hub"
                    className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2.5 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                  />
                  {shipErrors.currentLocation && (
                    <p className="mt-1 text-xs text-[#C8521A]">{shipErrors.currentLocation}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="ship-eta" className="block text-xs font-medium text-[#242321]">
                    Estimated Delivery
                  </label>
                  <input
                    id="ship-eta"
                    type="text"
                    value={shipEta}
                    onChange={(e) => setShipEta(e.target.value)}
                    placeholder="2–3 business days"
                    className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2.5 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                  />
                  {shipErrors.estimatedDelivery && (
                    <p className="mt-1 text-xs text-[#C8521A]">{shipErrors.estimatedDelivery}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="ship-note" className="block text-xs font-medium text-[#242321]">
                  Tracker Note for Customer
                </label>
                <textarea
                  id="ship-note"
                  rows={2}
                  value={shipNote}
                  onChange={(e) => setShipNote(e.target.value)}
                  placeholder="Loaded onto padded freight truck for dispatch."
                  className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                />
                {shipErrors.note && (
                  <p className="mt-1 text-xs text-[#C8521A]">{shipErrors.note}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="min-h-[44px] rounded-full border border-[#141413]/20 bg-white px-4 py-2.5 text-xs font-semibold text-[#141413] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={shipSaving}
                  className="min-h-[44px] rounded-full bg-[#C8521A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#A84212] disabled:opacity-60 cursor-pointer"
                >
                  {shipSaving ? 'Saving...' : 'Save & Notify Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD / EDIT FURNITURE LISTING MODAL */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#141413]/72 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={
            editingProduct ? `Edit ${editingProduct.name}` : 'Publish new furniture listing'
          }
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setProductModalOpen(false);
              setEditingProduct(null);
            }
          }}
        >
          <div className="relative max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-[#141413]/15 bg-[#FAF8F3] shadow-2xl sm:max-h-[92vh] sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#141413]/10 px-4 py-3.5 sm:px-6 sm:py-4">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.18em] text-[#C8521A] uppercase">
                  {editingProduct ? 'Edit Published Furniture' : 'New Storefront Listing'}
                </p>
                <h2 className="mt-0.5 font-display text-lg font-semibold text-[#141413] sm:text-xl">
                  {editingProduct ? editingProduct.name : 'Add Furniture Product'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProductModalOpen(false);
                  setEditingProduct(null);
                }}
                aria-label="Close furniture editor dialog"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#141413] hover:bg-[#EDE6D8] sm:h-9 sm:w-9 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} noValidate className="space-y-4 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
              <div>
                <label htmlFor="prod-name" className="block text-xs font-medium text-[#242321]">
                  Furniture Name
                </label>
                <input
                  id="prod-name"
                  type="text"
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  placeholder="Batangas Nara Entry Bench"
                  className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2.5 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                />
                {prodErrors.name && <p className="mt-1 text-xs text-[#C8521A]">{prodErrors.name}</p>}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="prod-category"
                    className="block text-xs font-medium text-[#242321]"
                  >
                    Category
                  </label>
                  <select
                    id="prod-category"
                    value={prodCategory}
                    onChange={(e) =>
                      setProdCategory(e.target.value as Exclude<FurnitureCategory, 'All'>)
                    }
                    className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2.5 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="prod-price" className="block text-xs font-medium text-[#242321]">
                    Base Price (₱)
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    min={500}
                    max={500000}
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2.5 font-mono text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                  />
                  {prodErrors.basePrice && (
                    <p className="mt-1 text-xs text-[#C8521A]">{prodErrors.basePrice}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="prod-stock" className="block text-xs font-medium text-[#242321]">
                    Initial Stock
                  </label>
                  <input
                    id="prod-stock"
                    type="number"
                    min={0}
                    max={500}
                    value={prodStock}
                    onChange={(e) => setProdStock(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2.5 font-mono text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                  />
                  {prodErrors.inStockCount && (
                    <p className="mt-1 text-xs text-[#C8521A]">{prodErrors.inStockCount}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="prod-dims" className="block text-xs font-medium text-[#242321]">
                    Dimensions
                  </label>
                  <input
                    id="prod-dims"
                    type="text"
                    value={prodDimensions}
                    onChange={(e) => setProdDimensions(e.target.value)}
                    placeholder="140 × 42 × 45 cm"
                    className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2.5 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                  />
                  {prodErrors.dimensions && (
                    <p className="mt-1 text-xs text-[#C8521A]">{prodErrors.dimensions}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="prod-weight" className="block text-xs font-medium text-[#242321]">
                    Weight (kg)
                  </label>
                  <input
                    id="prod-weight"
                    type="number"
                    min={1}
                    max={500}
                    value={prodWeight}
                    onChange={(e) => setProdWeight(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2.5 font-mono text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                  />
                  {prodErrors.weightKg && (
                    <p className="mt-1 text-xs text-[#C8521A]">{prodErrors.weightKg}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="prod-lead" className="block text-xs font-medium text-[#242321]">
                    Dispatch Lead Time
                  </label>
                  <input
                    id="prod-lead"
                    type="text"
                    value={prodLeadTime}
                    onChange={(e) => setProdLeadTime(e.target.value)}
                    placeholder="Ready to ship"
                    className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2.5 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                  />
                  {prodErrors.leadTime && (
                    <p className="mt-1 text-xs text-[#C8521A]">{prodErrors.leadTime}</p>
                  )}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#242321]">
                  Available Philippine Tree Species
                </span>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {TREE_SPECIES.map((sp) => {
                    const selected = prodSpecies.includes(sp.id);
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => toggleProductSpecies(sp.id)}
                        aria-pressed={selected}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium cursor-pointer ${
                          selected
                            ? 'border-[#141413] bg-[#141413] text-white'
                            : 'border-[#141413]/20 bg-white text-[#242321]'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-white/40"
                          style={{ backgroundColor: sp.toneHex }}
                          aria-hidden="true"
                        />
                        <span>{sp.name}</span>
                      </button>
                    );
                  })}
                </div>
                {prodErrors.availableSpecies && (
                  <p className="mt-1 text-xs text-[#C8521A]">{prodErrors.availableSpecies}</p>
                )}
              </div>

              <div>
                <label htmlFor="prod-default-sp" className="block text-xs font-medium text-[#242321]">
                  Default Showcase Wood Species
                </label>
                <select
                  id="prod-default-sp"
                  value={prodDefaultSpecies}
                  onChange={(e) => setProdDefaultSpecies(e.target.value as TreeSpeciesId)}
                  className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2.5 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                >
                  {prodSpecies.map((id) => {
                    const sp = TREE_SPECIES.find((t) => t.id === id);
                    return (
                      <option key={id} value={id}>
                        {sp?.name ?? id}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label htmlFor="prod-desc" className="block text-xs font-medium text-[#242321]">
                  Craftsmanship Description
                </label>
                <textarea
                  id="prod-desc"
                  rows={2}
                  value={prodDescription}
                  onChange={(e) => setProdDescription(e.target.value)}
                  placeholder="Hand-planed solid Philippine timber bench finished with natural matte oil."
                  className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                />
                {prodErrors.description && (
                  <p className="mt-1 text-xs text-[#C8521A]">{prodErrors.description}</p>
                )}
              </div>

              {/* Optional Furniture Photo */}
              <div className="rounded-xl border border-[#141413]/12 bg-[#EFE8DC]/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#141413]">
                    Furniture Image <span className="font-normal text-[#6B655C]">(Optional)</span>
                  </span>
                  {prodImageUrl.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setProdImageUrl('');
                        setProdErrors((prev) => {
                          const next = { ...prev };
                          delete next.imageUrl;
                          return next;
                        });
                      }}
                      className="text-xs font-semibold text-[#C8521A] hover:underline cursor-pointer"
                    >
                      Remove photo
                    </button>
                  )}
                </div>

                <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <ProductVisual
                    name={prodName || 'Furniture preview'}
                    imageUrl={prodImageUrl.trim() || undefined}
                    svgVariant={categoryToSvgVariant(prodCategory)}
                    species={getSpeciesById(prodDefaultSpecies)}
                    className="aspect-[4/3] w-32 shrink-0 rounded-xl border border-[#141413]/12"
                  />

                  <div className="flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        id="prod-image-file"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => void handleAddPhotoFileChange(e)}
                        className="sr-only"
                      />
                      <label
                        htmlFor="prod-image-file"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#141413]/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141413] hover:border-[#C8521A] hover:text-[#C8521A] cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{prodImageBusy ? 'Processing...' : 'Upload Photo'}</span>
                      </label>
                      <span className="text-[11px] text-[#6B655C]">
                        PNG, JPG, or WebP · or leave blank for timber finish art
                      </span>
                    </div>

                    <div>
                      <label htmlFor="prod-image-url" className="sr-only">
                        Optional furniture image URL
                      </label>
                      <input
                        id="prod-image-url"
                        type="url"
                        value={prodImageUrl.startsWith('data:') ? '' : prodImageUrl}
                        onChange={(e) => setProdImageUrl(e.target.value)}
                        placeholder={
                          prodImageUrl.startsWith('data:')
                            ? 'Photo uploaded — or paste a link to replace'
                            : 'Or paste image link: https://... (optional)'
                        }
                        className="w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2 text-xs text-[#141413] focus:border-[#C8521A] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
                {prodErrors.imageUrl && (
                  <p className="mt-2 text-xs text-[#C8521A]">{prodErrors.imageUrl}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setProductModalOpen(false);
                    setEditingProduct(null);
                  }}
                  className="min-h-[44px] rounded-full border border-[#141413]/20 bg-white px-4 py-2.5 text-xs font-semibold text-[#141413] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={prodSaving || prodImageBusy}
                  className="min-h-[44px] rounded-full bg-[#C8521A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#A84212] disabled:opacity-60 cursor-pointer"
                >
                  {prodSaving
                    ? editingProduct
                      ? 'Saving...'
                      : 'Publishing...'
                    : editingProduct
                      ? 'Save Changes'
                      : 'Publish to Storefront'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT LISTING PHOTO MODAL */}
      {editingPhotoProduct && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#141413]/72 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Edit photo for ${editingPhotoProduct.name}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingPhotoProduct(null);
          }}
        >
          <div className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#141413]/15 bg-[#FAF8F3] shadow-2xl sm:max-h-[92vh] sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#141413]/10 px-4 py-3.5 sm:px-6 sm:py-4">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.18em] text-[#C8521A] uppercase">
                  Listing Media (Optional)
                </p>
                <h2 className="mt-0.5 font-display text-lg font-semibold text-[#141413] sm:text-xl">
                  {editingPhotoProduct.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingPhotoProduct(null)}
                aria-label="Close photo editor"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#141413] hover:bg-[#EDE6D8] sm:h-9 sm:w-9 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSavePhotoEdit} noValidate className="space-y-4 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
              <ProductVisual
                name={editingPhotoProduct.name}
                imageUrl={editPhotoUrl.trim() || undefined}
                svgVariant={editingPhotoProduct.svgVariant}
                species={getSpeciesById(editingPhotoProduct.defaultSpecies)}
                className="aspect-[4/3] w-full rounded-xl border border-[#141413]/12"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <input
                    id="edit-image-file"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void handleEditPhotoFileChange(e)}
                    className="sr-only"
                  />
                  <label
                    htmlFor="edit-image-file"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#141413]/20 bg-white px-3.5 py-2 text-xs font-semibold text-[#141413] hover:border-[#C8521A] hover:text-[#C8521A] cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{editPhotoBusy ? 'Processing...' : 'Upload Photo'}</span>
                  </label>
                </div>

                {editPhotoUrl.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditPhotoUrl('');
                      setEditPhotoError('');
                    }}
                    className="text-xs font-semibold text-[#C8521A] hover:underline cursor-pointer"
                  >
                    Remove photo
                  </button>
                )}
              </div>

              <div>
                <label htmlFor="edit-image-url" className="block text-xs font-medium text-[#242321]">
                  Image URL <span className="font-normal text-[#6B655C]">(leave blank to use timber art)</span>
                </label>
                <input
                  id="edit-image-url"
                  type="url"
                  value={editPhotoUrl.startsWith('data:') ? '' : editPhotoUrl}
                  onChange={(e) => setEditPhotoUrl(e.target.value)}
                  placeholder={
                    editPhotoUrl.startsWith('data:')
                      ? 'Uploaded photo attached — or paste a link to replace'
                      : 'https://... (optional)'
                  }
                  className="mt-1 w-full rounded-xl border border-[#141413]/20 bg-white px-3 py-2 text-xs text-[#141413] focus:border-[#C8521A] focus:outline-none"
                />
                {editPhotoError && (
                  <p className="mt-1 text-xs text-[#C8521A]">{editPhotoError}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPhotoProduct(null)}
                  className="rounded-full border border-[#141413]/20 bg-white px-4 py-2.5 text-xs font-semibold text-[#141413] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editPhotoSaving || editPhotoBusy}
                  className="rounded-full bg-[#C8521A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#A84212] disabled:opacity-60 cursor-pointer"
                >
                  {editPhotoSaving ? 'Saving...' : 'Save Photo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
