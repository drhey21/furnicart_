import { TREE_SPECIES, type TreeSpeciesId } from '../shared/catalog.ts';

interface SpeciesGuideProps {
  activeSpecies: TreeSpeciesId | 'all';
  onFilterBySpecies: (speciesId: TreeSpeciesId) => void;
}

export function SpeciesGuide({ activeSpecies, onFilterBySpecies }: SpeciesGuideProps) {
  return (
    <section
      id="species-guide"
      className="scroll-mt-20 border-t border-[#141413]/10 bg-[#EDE6D8]/55 py-10 text-[#141413] sm:py-14"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#141413] sm:whitespace-nowrap sm:text-[1.75rem]">
            Philippine Timber Directory
          </h2>
          <span aria-hidden="true" className="hidden h-px flex-1 bg-[#141413]/15 sm:block" />
          <span className="ml-auto text-xs font-semibold tracking-wider text-[#C8521A] uppercase whitespace-nowrap">
            8 Native Species
          </span>
        </div>

        <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#524E47]">
          Every furniture frame on FurniCart lets you select from kiln-dried Philippine hardwood and
          native timber species, each with its own natural hue, hardness, and grain pattern.
        </p>

        <div className="no-scrollbar -mx-4 mt-6 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:mt-8 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
          {TREE_SPECIES.map((sp) => {
            const isSelected = activeSpecies === sp.id;
            const multiplierPct = Math.round((sp.priceMultiplier - 1) * 100);
            const priceLabel =
              multiplierPct === 0
                ? 'Base Price'
                : multiplierPct > 0
                  ? `+${multiplierPct}% Timber`
                  : `${multiplierPct}% Timber`;

            return (
              <div
                key={sp.id}
                className={`flex w-[76vw] max-w-[290px] shrink-0 snap-start flex-col justify-between rounded-2xl border p-5 transition-all sm:w-auto sm:max-w-none ${
                  isSelected
                    ? 'border-[#C8521A] bg-[#FAF8F3] ring-1 ring-[#C8521A] shadow-sm'
                    : 'border-[#141413]/10 bg-[#FAF8F3] hover:border-[#141413]/25'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className="h-10 w-10 rounded-xl border border-[#141413]/15 shadow-inner"
                      style={{
                        background: `linear-gradient(135deg, ${sp.toneHex} 0%, ${sp.grainHex} 100%)`,
                      }}
                      aria-hidden="true"
                    />
                    <span className="font-mono text-xs font-medium text-[#C8521A] tabular-nums">
                      {priceLabel}
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-lg font-semibold text-[#141413]">
                    {sp.name}
                  </h3>
                  <p className="text-xs italic text-[#6B655C]">
                    {sp.botanical} · {sp.origin}
                  </p>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#3F3B35]">{sp.grainNote}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#141413]/10 pt-3">
                  <span className="font-mono text-[11px] text-[#6B655C] tabular-nums">
                    {sp.hardnessLbf.toLocaleString()} lbf Janka
                  </span>
                  <button
                    type="button"
                    onClick={() => onFilterBySpecies(sp.id)}
                    className="inline-flex min-h-[36px] items-center text-xs font-semibold text-[#C8521A] transition-colors hover:text-[#141413] cursor-pointer"
                  >
                    Filter pieces →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
