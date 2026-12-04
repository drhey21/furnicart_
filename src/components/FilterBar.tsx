import { useState } from 'react';
import { ChevronDown, Heart, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import {
  CATEGORIES,
  TREE_SPECIES,
  formatPeso,
  type FurnitureCategory,
  type SortOption,
  type TreeSpeciesId,
} from '../shared/catalog.ts';

interface FilterBarProps {
  category: FurnitureCategory;
  onCategoryChange: (cat: FurnitureCategory) => void;
  species: TreeSpeciesId | 'all';
  onSpeciesChange: (species: TreeSpeciesId | 'all') => void;
  minPrice: number;
  maxPrice: number;
  priceBounds: { min: number; max: number };
  onPriceChange: (min: number, max: number) => void;
  search: string;
  onSearchChange: (q: string) => void;
  sort: SortOption;
  onSortChange: (sort: SortOption) => void;
  savedOnly: boolean;
  savedCount: number;
  onToggleSavedOnly: () => void;
  resultCount: number;
  onResetAll: () => void;
}

const BUDGET_PRESETS = [
  { label: 'All Prices', min: 0, max: 100000 },
  { label: 'Under ₱12,000', min: 0, max: 12000 },
  { label: '₱12,000 – ₱35,000', min: 12000, max: 35000 },
  { label: '₱35,000+', min: 35000, max: 100000 },
];

export function FilterBar({
  category,
  onCategoryChange,
  species,
  onSpeciesChange,
  minPrice,
  maxPrice,
  priceBounds,
  onPriceChange,
  search,
  onSearchChange,
  sort,
  onSortChange,
  savedOnly,
  savedCount,
  onToggleSavedOnly,
  resultCount,
  onResetAll,
}: FilterBarProps) {
  const [mobilePriceOpen, setMobilePriceOpen] = useState(false);

  const boundMin = priceBounds.min;
  const boundMax = priceBounds.max;
  const hasCustomPrice = minPrice > boundMin || maxPrice < boundMax;

  const isFiltered =
    category !== 'All' ||
    species !== 'all' ||
    hasCustomPrice ||
    search.trim().length > 0 ||
    savedOnly;

  return (
    <div className="rounded-2xl border border-[#141413]/10 bg-[#FAF8F3] p-4 shadow-[0_10px_28px_rgba(20,20,19,0.04)] sm:p-6">
      {/* Row 1: Category Tabs + Saved Filter + Search + Sort */}
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Furniture categories"
          className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto rounded-2xl bg-[#EFE8DC] p-1 sm:flex-wrap sm:rounded-full"
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => onCategoryChange(cat)}
                className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:min-h-0 sm:rounded-full cursor-pointer ${
                  active
                    ? 'bg-[#141413] text-[#FAF8F3]'
                    : 'text-[#242321] hover:bg-[#FAF8F3]/80'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {savedCount > 0 && (
            <button
              type="button"
              onClick={onToggleSavedOnly}
              aria-pressed={savedOnly}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                savedOnly
                  ? 'border-[#C8521A] bg-[#C8521A] text-white'
                  : 'border-[#141413]/15 bg-white text-[#141413] hover:border-[#C8521A]'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${savedOnly ? 'fill-current' : ''}`} aria-hidden="true" />
              <span>Saved ({savedCount})</span>
            </button>
          )}

          <div className="relative min-w-[170px] flex-1 sm:w-60 sm:flex-initial">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B655C]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search chairs, beds, tables..."
              aria-label="Search furniture catalog"
              className="min-h-[42px] w-full rounded-full border border-[#141413]/15 bg-white py-2 pl-9 pr-4 text-sm text-[#141413] placeholder:text-[#6B655C] focus:border-[#C8521A] focus:outline-none sm:min-h-0"
            />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <label htmlFor="sort-select" className="text-xs font-medium text-[#6B655C] whitespace-nowrap">
              Sort
            </label>
            <select
              id="sort-select"
              value={sort}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              className="min-h-[42px] rounded-full border border-[#141413]/15 bg-white px-3.5 py-2 text-sm font-medium text-[#141413] focus:border-[#C8521A] focus:outline-none sm:min-h-0 cursor-pointer"
            >
              <option value="featured">Featured</option>
              <option value="rating-desc">Highest Rated</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name-asc">Name: A to Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Mobile Price Range Expand/Collapse Trigger (<md) */}
      <div className="mt-4 border-t border-[#141413]/10 pt-3.5 md:hidden">
        <button
          type="button"
          onClick={() => setMobilePriceOpen((prev) => !prev)}
          aria-expanded={mobilePriceOpen}
          aria-controls="price-range-controls"
          className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs transition-colors cursor-pointer ${
            hasCustomPrice || mobilePriceOpen
              ? 'border-[#C8521A]/45 bg-[#F6E6DC]/60 text-[#141413]'
              : 'border-[#141413]/12 bg-white text-[#141413]'
          }`}
        >
          <span className="inline-flex items-center gap-2 font-semibold">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#C8521A]" aria-hidden="true" />
            <span>Price Range Area</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#C8521A] tabular-nums">
            <span>
              {formatPeso(minPrice)} – {formatPeso(maxPrice)}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[#141413] transition-transform ${
                mobilePriceOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </span>
        </button>
      </div>

      {/* Row 2: Price Range Area + Philippine Tree Species Selector */}
      <div className="mt-4 grid grid-cols-1 gap-5 md:mt-5 md:grid-cols-12 md:gap-6 md:border-t md:border-[#141413]/10 md:pt-5">
        {/* Price Range Area */}
        <div
          id="price-range-controls"
          className={`${mobilePriceOpen ? 'block' : 'hidden'} md:col-span-5 md:block`}
        >
          <div className="hidden items-center justify-between md:flex">
            <span className="text-xs font-semibold text-[#141413]">Price Range Area</span>
            <span className="font-mono text-xs font-semibold text-[#C8521A] tabular-nums">
              {formatPeso(minPrice)} – {formatPeso(maxPrice)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 md:mt-3">
            <div>
              <label htmlFor="min-price-input" className="block text-[11px] font-medium text-[#6B655C]">
                Minimum (₱)
              </label>
              <input
                id="min-price-input"
                type="number"
                min={boundMin}
                max={maxPrice}
                value={minPrice}
                onChange={(e) => {
                  const val = Math.max(boundMin, Math.min(Number(e.target.value) || 0, maxPrice));
                  onPriceChange(val, maxPrice);
                }}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#141413]/15 bg-white px-3 py-1.5 font-mono text-sm text-[#141413] tabular-nums focus:border-[#C8521A] focus:outline-none sm:min-h-0"
              />
            </div>
            <div>
              <label htmlFor="max-price-input" className="block text-[11px] font-medium text-[#6B655C]">
                Maximum (₱)
              </label>
              <input
                id="max-price-input"
                type="number"
                min={minPrice}
                max={boundMax}
                value={maxPrice}
                onChange={(e) => {
                  const val = Math.min(boundMax, Math.max(Number(e.target.value) || boundMax, minPrice));
                  onPriceChange(minPrice, val);
                }}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#141413]/15 bg-white px-3 py-1.5 font-mono text-sm text-[#141413] tabular-nums focus:border-[#C8521A] focus:outline-none sm:min-h-0"
              />
            </div>
          </div>

          <div className="mt-3 space-y-3 sm:space-y-2">
            <div className="flex items-center gap-3">
              <span className="w-8 font-mono text-[11px] text-[#6B655C]">Min</span>
              <input
                type="range"
                aria-label="Minimum price slider"
                min={boundMin}
                max={boundMax}
                step={500}
                value={minPrice}
                onChange={(e) => {
                  const nextMin = Math.min(Number(e.target.value), maxPrice - 500);
                  onPriceChange(Math.max(boundMin, nextMin), maxPrice);
                }}
                className="furni-range h-6 w-full sm:h-auto"
              />
            </div>
            <div className="flex items-center gap-3">
              <span className="w-8 font-mono text-[11px] text-[#6B655C]">Max</span>
              <input
                type="range"
                aria-label="Maximum price slider"
                min={boundMin}
                max={boundMax}
                step={500}
                value={maxPrice}
                onChange={(e) => {
                  const nextMax = Math.max(Number(e.target.value), minPrice + 500);
                  onPriceChange(minPrice, Math.min(boundMax, nextMax));
                }}
                className="furni-range h-6 w-full sm:h-auto"
              />
            </div>
          </div>

          <div className="no-scrollbar mt-3 flex flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {BUDGET_PRESETS.map((preset) => {
              const clampedMin = Math.max(boundMin, preset.min);
              const clampedMax = Math.min(boundMax, preset.max);
              const isPresetActive = minPrice === clampedMin && maxPrice === clampedMax;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onPriceChange(clampedMin, clampedMax)}
                  className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:min-h-0 cursor-pointer ${
                    isPresetActive
                      ? 'border-[#C8521A] bg-[#C8521A] text-white'
                      : 'border-[#141413]/15 bg-white text-[#242321] hover:border-[#141413]/40'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Philippine Tree Species Filter */}
        <div className="md:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#141413]">
              Philippine Tree Species
            </span>
            <span className="text-xs text-[#6B655C]">
              {species === 'all'
                ? 'All 8 species'
                : `${TREE_SPECIES.find((s) => s.id === species)?.name}`}
            </span>
          </div>

          <div className="no-scrollbar -mx-1 mt-2.5 flex flex-nowrap gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:mt-3 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
            <button
              type="button"
              onClick={() => onSpeciesChange('all')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:min-h-0 cursor-pointer ${
                species === 'all'
                  ? 'border-[#141413] bg-[#141413] text-[#FAF8F3]'
                  : 'border-[#141413]/15 bg-white text-[#141413] hover:border-[#141413]/40'
              }`}
            >
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full border border-current/30"
                style={{
                  background:
                    'conic-gradient(#A64B2A 0deg 90deg, #3D2B24 90deg 180deg, #B89364 180deg 270deg, #DFC69B 270deg 360deg)',
                }}
                aria-hidden="true"
              />
              <span>All Woods</span>
            </button>

            {TREE_SPECIES.map((sp) => {
              const active = species === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => onSpeciesChange(sp.id)}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:min-h-0 cursor-pointer ${
                    active
                      ? 'border-[#C8521A] bg-[#F6E6DC] text-[#141413] ring-1 ring-[#C8521A]'
                      : 'border-[#141413]/15 bg-white text-[#141413] hover:border-[#141413]/40'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#141413]/25"
                    style={{ backgroundColor: sp.toneHex }}
                    aria-hidden="true"
                  />
                  <span>{sp.name}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-3.5 flex items-center justify-between border-t border-[#141413]/10 pt-3 sm:mt-4">
            <p className="text-xs text-[#6B655C] tabular-nums">
              Showing <span className="font-semibold text-[#141413]">{resultCount}</span> furniture{' '}
              {resultCount === 1 ? 'piece' : 'pieces'}
            </p>
            {isFiltered && (
              <button
                type="button"
                onClick={onResetAll}
                className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#C8521A] hover:text-[#A84212] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset filters</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
