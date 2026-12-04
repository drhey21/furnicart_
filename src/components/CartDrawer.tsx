import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight } from 'lucide-react';
import {
  FREE_SHIPPING_THRESHOLD,
  formatPeso,
  getSpeciesById,
  type CartQuote,
  type TreeSpeciesId,
} from '../shared/catalog.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface CartDrawerProps {
  open: boolean;
  quote: CartQuote;
  onClose: () => void;
  onUpdateQuantity: (productId: string, speciesId: TreeSpeciesId, quantity: number) => void;
  onRemoveItem: (productId: string, speciesId: TreeSpeciesId) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  quote,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const progressPercent = Math.min(
    100,
    Math.round((quote.subtotal / FREE_SHIPPING_THRESHOLD) * 100)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141413]/60"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flex h-full w-full max-w-md flex-col border-l border-[#141413]/15 bg-[#FAF8F3] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#141413]/10 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#C8521A]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#141413]">
              Your Cart ({quote.itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping cart"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#141413] hover:bg-[#EDE6D8] sm:h-9 sm:w-9 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free Freight Progress */}
        {quote.items.length > 0 && (
          <div className="border-b border-[#141413]/10 bg-[#F2ECE1] px-4 py-3 sm:px-6">
            <p className="text-xs font-medium text-[#141413]">
              {quote.amountToFreeShipping === 0
                ? 'Free furniture freight unlocked for this order.'
                : `Add ${formatPeso(quote.amountToFreeShipping)} more for free freight delivery.`}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#DDD4C3]">
              <div
                className="h-full rounded-full bg-[#C8521A] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Items List */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {quote.items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EDE6D8] text-[#6B655C]">
                <ShoppingBag className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-4 font-display text-lg font-semibold text-[#141413]">
                Your cart is empty
              </p>
              <p className="mt-1 max-w-xs text-sm text-[#6B655C]">
                Explore chairs, beds, tables, and storage pieces and pick your preferred tree
                species.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 rounded-lg bg-[#141413] px-5 py-2.5 text-xs font-semibold text-[#FAF8F3] hover:bg-[#C8521A] cursor-pointer"
              >
                Browse Furniture
              </button>
            </div>
          ) : (
            <ul className="space-y-4">
              {quote.items.map((item) => {
                const speciesObj = getSpeciesById(item.speciesId);
                return (
                  <li
                    key={`${item.productId}:${item.speciesId}`}
                    className="flex gap-4 rounded-xl border border-[#141413]/10 bg-white p-3.5"
                  >
                    <ProductVisual
                      name={item.name}
                      imageUrl={item.imageUrl}
                      svgVariant={item.svgVariant}
                      species={speciesObj}
                      className="h-20 w-24 shrink-0 rounded-lg"
                    />
                    <div className="flex flex-1 flex-col justify-between min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-[#141413]">
                            {item.name}
                          </h3>
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-[#6B655C]">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#141413]/25"
                              style={{ backgroundColor: item.speciesToneHex }}
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {item.speciesName}
                              {item.sellerName ? ` · ${item.sellerName}` : ''}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.productId, item.speciesId)}
                          aria-label={`Remove ${item.name} (${item.speciesName}) from cart`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#6B655C] hover:bg-[#EDE6D8] hover:text-[#C8521A] sm:h-7 sm:w-7 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center rounded-lg border border-[#141413]/15 bg-[#FAF8F3]">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(item.productId, item.speciesId, item.quantity - 1)
                            }
                            aria-label={`Decrease quantity for ${item.name}`}
                            className="inline-flex h-9 w-9 items-center justify-center text-[#141413] hover:bg-[#EDE6D8] sm:h-7 sm:w-7 cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(item.productId, item.speciesId, item.quantity + 1)
                            }
                            aria-label={`Increase quantity for ${item.name}`}
                            className="inline-flex h-9 w-9 items-center justify-center text-[#141413] hover:bg-[#EDE6D8] sm:h-7 sm:w-7 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <p className="font-mono text-sm font-semibold text-[#141413] tabular-nums">
                          {formatPeso(item.lineTotal)}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Cart Footer Summary */}
        {quote.items.length > 0 && (
          <div className="border-t border-[#141413]/12 bg-white px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between text-[#6B655C]">
                <dt>Subtotal</dt>
                <dd className="font-mono font-medium text-[#141413] tabular-nums">
                  {formatPeso(quote.subtotal)}
                </dd>
              </div>
              <div className="flex justify-between text-[#6B655C]">
                <dt>
                  Freight Delivery
                  {(quote.shopCount ?? 1) > 1 ? ` (${quote.shopCount} shops)` : ''}
                </dt>
                <dd className="font-mono font-medium text-[#141413] tabular-nums">
                  {quote.shippingFee === 0 ? 'FREE' : formatPeso(quote.shippingFee)}
                </dd>
              </div>
              <div className="flex justify-between text-[#6B655C]">
                <dt>Estimated VAT (12%)</dt>
                <dd className="font-mono font-medium text-[#141413] tabular-nums">
                  {formatPeso(quote.taxAmount)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#141413]/10 pt-2.5 text-base font-semibold text-[#141413]">
                <dt>Total</dt>
                <dd className="font-mono tabular-nums">{formatPeso(quote.total)}</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#C8521A] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#A84212] cursor-pointer"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
