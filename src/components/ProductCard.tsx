import { useEffect, useState } from 'react';
import { Box, Heart, Plus } from 'lucide-react';
import {
  calculateVariantPrice,
  formatPeso,
  getSpeciesById,
  isSampleDisplayProduct,
  type FurnitureProduct,
  type TreeSpeciesId,
} from '../shared/catalog.ts';
import { ProductVisual } from './ProductVisual.tsx';
import { StarRatingDisplay } from './StarRating.tsx';

interface ProductCardProps {
  product: FurnitureProduct;
  globalSpeciesFilter: TreeSpeciesId | 'all';
  isSaved: boolean;
  onToggleSaved: (productId: string) => void;
  onInspect: (product: FurnitureProduct, selectedSpecies: TreeSpeciesId, focusReviews?: boolean) => void;
  onQuickAdd: (product: FurnitureProduct, selectedSpecies: TreeSpeciesId) => void;
}

export function ProductCard({
  product,
  globalSpeciesFilter,
  isSaved,
  onToggleSaved,
  onInspect,
  onQuickAdd,
}: ProductCardProps) {
  const [selectedSpecies, setSelectedSpecies] = useState<TreeSpeciesId>(
    globalSpeciesFilter !== 'all' && product.availableSpecies.includes(globalSpeciesFilter)
      ? globalSpeciesFilter
      : product.defaultSpecies
  );

  useEffect(() => {
    if (globalSpeciesFilter !== 'all' && product.availableSpecies.includes(globalSpeciesFilter)) {
      setSelectedSpecies(globalSpeciesFilter);
    }
  }, [globalSpeciesFilter, product.availableSpecies]);

  const activeSpeciesObj = getSpeciesById(selectedSpecies);
  const price = calculateVariantPrice(product.basePrice, selectedSpecies);
  const isDisplayOnly = isSampleDisplayProduct(product);
  const averageRating = product.ratingSummary?.averageRating ?? 0;
  const reviewCount = product.ratingSummary?.reviewCount ?? 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#141413]/10 bg-[#FAF8F3] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#141413]/25 hover:shadow-[0_16px_34px_rgba(20,20,19,0.08)]">
      {/* 4:3 Image / Architectural Vector Frame with Floating Save Button */}
      <div className="relative overflow-hidden bg-[#EFE8DC]">
        <button
          type="button"
          onClick={() => onInspect(product, selectedSpecies)}
          aria-label={`View details for ${product.name}`}
          className="block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8521A]"
        >
          <ProductVisual
            name={product.name}
            imageUrl={product.imageUrl}
            svgVariant={product.svgVariant}
            species={activeSpeciesObj}
            className="aspect-[4/3] w-full transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          onClick={() => onToggleSaved(product.id)}
          aria-label={isSaved ? `Remove ${product.name} from saved` : `Save ${product.name}`}
          aria-pressed={isSaved}
          className={`absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors sm:h-9 sm:w-9 cursor-pointer ${
            isSaved
              ? 'border-[#C8521A] bg-[#C8521A] text-white'
              : 'border-[#141413]/12 bg-[#FAF8F3] text-[#141413] hover:border-[#C8521A] hover:text-[#C8521A]'
          }`}
        >
          <Heart className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#6B655C]">
            <span>
              {product.category} <span aria-hidden="true">·</span> {product.dimensions}
            </span>
            <span
              className={`font-mono text-[11px] tabular-nums shrink-0 ${
                isDisplayOnly ? 'font-semibold text-[#C8521A]' : ''
              }`}
            >
              {isDisplayOnly
                ? 'Sample Display'
                : product.inStockCount > 0
                  ? `${product.inStockCount} left`
                  : 'Out of stock'}
            </span>
          </div>

          <h3 className="mt-2 font-display text-lg font-semibold leading-snug text-[#141413]">
            <button
              type="button"
              onClick={() => onInspect(product, selectedSpecies)}
              className="text-left hover:text-[#C8521A] transition-colors cursor-pointer"
            >
              {product.name}
            </button>
          </h3>

          <div className="mt-1.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onInspect(product, selectedSpecies, true)}
              aria-label={
                reviewCount > 0
                  ? `${averageRating.toFixed(1)} out of 5 stars from ${reviewCount} reviews for ${product.name}`
                  : `No reviews yet for ${product.name}. View reviews`
              }
              className="inline-flex min-h-[32px] items-center gap-1.5 text-xs text-[#524E47] transition-colors hover:text-[#C8521A] cursor-pointer"
            >
              <StarRatingDisplay rating={averageRating} size="xs" />
              <span className="font-mono font-semibold text-[#141413] tabular-nums">
                {reviewCount > 0 ? averageRating.toFixed(1) : '0.0'}
              </span>
              <span className="text-[#6B655C]">
                ({reviewCount === 0
                  ? 'No reviews yet'
                  : `${reviewCount} ${reviewCount === 1 ? 'review' : 'reviews'}`})
              </span>
            </button>
          </div>

          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#6B655C]">
            {product.description}
          </p>

          {/* Interactive Philippine Tree Species Swatch Switcher */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#6B655C]">Wood:</span>
              <span className="font-medium text-[#141413]">{activeSpeciesObj.name}</span>
            </div>
            <div
              className="mt-1.5 flex flex-wrap items-center gap-1 sm:mt-2 sm:gap-2"
              role="group"
              aria-label={`Choose tree species for ${product.name}`}
            >
              {product.availableSpecies.map((speciesId) => {
                const sp = getSpeciesById(speciesId);
                const isSelected = selectedSpecies === speciesId;
                return (
                  <button
                    key={speciesId}
                    type="button"
                    onClick={() => setSelectedSpecies(speciesId)}
                    aria-label={`${sp.name} wood for ${product.name}`}
                    aria-pressed={isSelected}
                    title={`${sp.name} (${sp.origin})`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full transition-transform sm:h-7 sm:w-7 cursor-pointer"
                  >
                    <span
                      className={`h-6 w-6 rounded-full border transition-transform ${
                        isSelected
                          ? 'scale-110 border-[#141413] ring-2 ring-[#C8521A] ring-offset-2 ring-offset-[#FAF8F3]'
                          : 'border-[#141413]/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: sp.toneHex }}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Price & Actions */}
        <div className="mt-4 flex flex-col gap-3 border-t border-[#141413]/10 pt-3.5 sm:mt-5 sm:flex-row sm:items-center sm:justify-between sm:pt-4">
          <div className="flex items-baseline justify-between gap-2 sm:block">
            <p className="font-mono text-lg font-semibold text-[#141413] tabular-nums">
              {formatPeso(price)}
            </p>
            <p className="text-[11px] text-[#6B655C]">
              {isDisplayOnly
                ? 'Display only · Not orderable'
                : `${product.leadTime}${product.sellerName ? ` · ${product.sellerName}` : ''}`}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onInspect(product, selectedSpecies)}
              aria-label={`Customize ${product.name}`}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-full border border-[#141413]/15 bg-white px-3.5 text-xs font-semibold text-[#141413] transition-colors hover:border-[#141413] whitespace-nowrap sm:h-9 sm:min-h-0 sm:flex-initial cursor-pointer"
            >
              <Box className="h-3.5 w-3.5" aria-hidden="true" />
              <span>3D View</span>
            </button>
            {isDisplayOnly ? (
              <button
                type="button"
                disabled
                aria-label={`${product.name} is a sample display and cannot be ordered`}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-full border border-[#141413]/15 bg-[#EFE8DC] px-3.5 text-xs font-semibold text-[#6B655C] cursor-not-allowed whitespace-nowrap sm:h-9 sm:min-h-0 sm:flex-initial"
              >
                Display Only
              </button>
            ) : (
              <button
                type="button"
                disabled={product.inStockCount <= 0}
                onClick={() => onQuickAdd(product, selectedSpecies)}
                aria-label={`Add ${product.name} in ${activeSpeciesObj.name} to cart`}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#C8521A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#A84212] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap sm:h-9 sm:min-h-0 sm:flex-initial cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
