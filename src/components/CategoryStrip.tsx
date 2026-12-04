import { ArrowRight } from 'lucide-react';
import { getSpeciesById, type FurnitureCategory } from '../shared/catalog.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface CategoryStripProps {
  activeCategory: FurnitureCategory;
  onSelectCategory: (category: FurnitureCategory) => void;
}

const CATEGORY_CARDS: Array<{
  category: Exclude<FurnitureCategory, 'All'>;
  label: string;
  imageUrl?: string;
  svgVariant?: 'writing-desk';
}> = [
  {
    category: 'Chairs',
    label: 'Chairs',
    imageUrl: '/src/assets/images/chair_sculpted_oak_1796118534633.jpg',
  },
  {
    category: 'Beds',
    label: 'Beds',
    imageUrl: '/src/assets/images/bed_teak_platform_1796118534942.jpg',
  },
  {
    category: 'Tables',
    label: 'Tables',
    imageUrl: '/src/assets/images/table_walnut_dining_1796118535146.jpg',
  },
  {
    category: 'Sofas',
    label: 'Sofas',
    imageUrl: '/src/assets/images/sofa_cream_boucle_1796118535387.jpg',
  },
  {
    category: 'Storage',
    label: 'Storage',
    imageUrl: '/src/assets/images/credenza_mahogany_storage_1796118536554.jpg',
  },
  {
    category: 'Desks',
    label: 'Desks',
    svgVariant: 'writing-desk',
  },
];

export function CategoryStrip({ activeCategory, onSelectCategory }: CategoryStripProps) {
  const deskSpecies = getSpeciesById('narra');

  return (
    <section
      aria-labelledby="shop-by-category-heading"
      className="mx-auto max-w-7xl px-4 pt-8 pb-2 sm:px-6 sm:pt-12 sm:pb-4"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2
          id="shop-by-category-heading"
          className="font-display text-2xl font-semibold tracking-tight text-[#141413] sm:whitespace-nowrap sm:text-[1.75rem]"
        >
          Shop by Category
        </h2>
        <span aria-hidden="true" className="hidden h-px flex-1 bg-[#141413]/15 sm:block" />
        <button
          type="button"
          onClick={() => onSelectCategory('All')}
          className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-[#242321] transition-colors hover:text-[#C8521A] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>View All</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="no-scrollbar -mx-4 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:mt-6 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-6">
        {CATEGORY_CARDS.map((card) => {
          const isSelected = activeCategory === card.category;
          return (
            <button
              key={card.category}
              type="button"
              onClick={() => onSelectCategory(card.category)}
              aria-pressed={isSelected}
              className="group flex w-28 shrink-0 snap-start flex-col items-center text-center sm:w-auto cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C8521A]"
            >
              <div
                className={`aspect-square w-full overflow-hidden rounded-2xl border bg-[#EFE8DC] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-[0_12px_28px_rgba(20,20,19,0.08)] ${
                  isSelected
                    ? 'border-[#C8521A] ring-2 ring-[#C8521A]/30'
                    : 'border-[#141413]/10 group-hover:border-[#C8521A]/50'
                }`}
              >
                {card.imageUrl ? (
                  <img
                    src={card.imageUrl}
                    alt={`${card.label} category furniture`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <ProductVisual
                    name="Writing Desk"
                    svgVariant={card.svgVariant}
                    species={deskSpecies}
                    className="h-full w-full"
                  />
                )}
              </div>
              <span
                className={`mt-2 text-sm font-medium transition-colors sm:mt-2.5 ${
                  isSelected ? 'text-[#C8521A] font-semibold' : 'text-[#242321] group-hover:text-[#C8521A]'
                }`}
              >
                {card.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
