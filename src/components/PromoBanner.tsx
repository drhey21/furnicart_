import { ArrowRight } from 'lucide-react';

interface PromoBannerProps {
  onExploreSpecies: () => void;
  onFilterNarra: () => void;
}

export function PromoBanner({ onExploreSpecies, onFilterNarra }: PromoBannerProps) {
  return (
    <section className="mx-auto max-w-7xl px-4 pb-10 pt-2 sm:px-6 sm:pb-14 sm:pt-4">
      <div className="relative overflow-hidden rounded-3xl border border-[#141413]/10 bg-[#ECE2D3]">
        <div className="grid grid-cols-1 items-center lg:grid-cols-12">
          {/* Left Editorial Copy */}
          <div className="relative z-10 p-6 sm:p-10 lg:col-span-6 lg:p-12">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold tracking-[0.2em] text-[#C8521A] uppercase">
                Philippine Timber Studio
              </span>
              <span aria-hidden="true" className="h-px w-12 bg-[#141413]/25" />
            </div>

            <h2
              className="mt-3.5 font-display text-2xl font-semibold leading-[1.12] tracking-tight text-[#141413] sm:mt-4 sm:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              Crafted in Native Narra, Molave & Kamagong
            </h2>

            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#4F4A43] sm:text-base">
              Pick the exact kiln-dried Philippine hardwood for your room and watch every peso
              price update immediately across chairs, beds, and dining tables.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-7">
              <button
                type="button"
                onClick={onExploreSpecies}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#141413] px-5 py-3 text-sm font-semibold text-[#FAF8F3] transition-colors hover:bg-[#C8521A] whitespace-nowrap shrink-0 sm:px-6 cursor-pointer"
              >
                <span>Explore Wood Species</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onFilterNarra}
                className="inline-flex min-h-[44px] items-center rounded-full border border-[#141413]/20 bg-[#FAF8F3]/85 px-5 py-3 text-sm font-medium text-[#141413] transition-colors hover:border-[#C8521A] hover:text-[#C8521A] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Shop Narra Pieces
              </button>
            </div>
          </div>

          {/* Right Studio Credenza Showcase */}
          <div className="relative h-64 overflow-hidden sm:h-80 lg:col-span-6 lg:h-[340px]">
            <img
              src="/src/assets/images/credenza_mahogany_storage_1796118536554.jpg"
              alt="Solid Philippine timber slatted credenza sideboard styled in a sunlit room"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 hidden w-24 bg-gradient-to-r from-[#ECE2D3] to-transparent lg:block"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
