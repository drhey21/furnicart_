import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Layers,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Trees,
  Truck,
} from 'lucide-react';
import {
  PRODUCTS,
  TREE_SPECIES,
  calculateVariantPrice,
  formatPeso,
  getSpeciesById,
  type FurnitureProduct,
  type TreeSpeciesId,
} from '../shared/catalog.ts';
import {
  CAMERA_PRESETS,
  HERO_3D_SHOWCASE_ITEMS,
  SCROLL_STORY_ACTS,
  computeScrollStoryState,
  getExplodedLayersForKind,
  resolveFurniture3DKind,
  type CameraPresetId,
} from '../shared/studio3d.ts';
import { Furniture3DCanvas, type Furniture3DCanvasHandle } from './Furniture3DCanvas.tsx';

interface HeroProps {
  products: FurnitureProduct[];
  modalOpen: boolean;
  onBrowseCatalog: () => void;
  onExploreSpecies: () => void;
  onInspectShowcasePiece: (product: FurnitureProduct, speciesId: TreeSpeciesId) => void;
}

export function Hero({
  products,
  modalOpen,
  onBrowseCatalog,
  onExploreSpecies,
  onInspectShowcasePiece,
}: HeroProps) {
  const [selectedShowcaseIndex, setSelectedShowcaseIndex] = useState(0);
  const [selectedSpecies, setSelectedSpecies] = useState<TreeSpeciesId>(
    HERO_3D_SHOWCASE_ITEMS[0].defaultSpecies
  );
  const [explodePercent, setExplodePercent] = useState(0);
  const [scrollSyncEnabled, setScrollSyncEnabled] = useState(true);
  const [activeActIndex, setActiveActIndex] = useState<0 | 1 | 2>(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('three-quarter');
  const [autoRotate, setAutoRotate] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(true);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const explodeInputRef = useRef<HTMLInputElement | null>(null);
  const explodeValueRef = useRef<HTMLSpanElement | null>(null);
  const layerBadgePctRef = useRef<HTMLSpanElement | null>(null);
  const canvasRef = useRef<Furniture3DCanvasHandle | null>(null);
  const scrollSyncRef = useRef(scrollSyncEnabled);
  const lastActRef = useRef<0 | 1 | 2>(0);
  const latestScrollPctRef = useRef(0);

  useEffect(() => {
    scrollSyncRef.current = scrollSyncEnabled;
  }, [scrollSyncEnabled]);

  const activeShowcase = HERO_3D_SHOWCASE_ITEMS[selectedShowcaseIndex] ?? HERO_3D_SHOWCASE_ITEMS[0];

  const activeProduct = useMemo(() => {
    return (
      products.find((p) => p.id === activeShowcase.productId) ??
      PRODUCTS.find((p) => p.id === activeShowcase.productId) ??
      PRODUCTS[0]
    );
  }, [products, activeShowcase.productId]);

  const activeKind = useMemo(() => resolveFurniture3DKind(activeProduct), [activeProduct]);
  const activeSpeciesObj = getSpeciesById(selectedSpecies);
  const activePrice = calculateVariantPrice(activeProduct.basePrice, selectedSpecies);
  const layerNames = useMemo(() => getExplodedLayersForKind(activeKind), [activeKind]);
  const activeAct = SCROLL_STORY_ACTS[activeActIndex] ?? SCROLL_STORY_ACTS[0];

  const syncStageFromScroll = useCallback(() => {
    const trackEl = trackRef.current;
    if (!trackEl) return;

    const rect = trackEl.getBoundingClientRect();
    const stickyHeight = window.innerHeight;
    const totalScrollable = Math.max(trackEl.offsetHeight - stickyHeight, 1);
    const scrolled = Math.min(Math.max(-rect.top, 0), totalScrollable);
    const progress = scrolled / totalScrollable;

    if (progressBarRef.current) {
      progressBarRef.current.style.transform = `scaleX(${Math.max(0.06, progress).toFixed(4)})`;
    }

    const story = computeScrollStoryState(progress);

    if (story.activeActIndex !== lastActRef.current) {
      lastActRef.current = story.activeActIndex;
      setActiveActIndex(story.activeActIndex);
    }

    if (scrollSyncRef.current) {
      canvasRef.current?.setScrollPose(
        story.explodeFactor,
        story.turntableYaw,
        story.elevationOffset
      );
      const roundedPct = Math.round(story.explodeFactor * 100);
      latestScrollPctRef.current = roundedPct;
      if (explodeInputRef.current) {
        explodeInputRef.current.value = String(roundedPct);
      }
      if (explodeValueRef.current) {
        explodeValueRef.current.textContent = `${roundedPct}%`;
      }
      if (layerBadgePctRef.current) {
        layerBadgePctRef.current.textContent = `${roundedPct}%`;
      }
    }
  }, []);

  useEffect(() => {
    let rafPending = false;
    const onScroll = () => {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        syncStageFromScroll();
      });
    };

    syncStageFromScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [syncStageFromScroll]);

  const handleJumpToAct = (targetProgress: number) => {
    const trackEl = trackRef.current;
    if (!trackEl) return;
    setScrollSyncEnabled(true);
    scrollSyncRef.current = true;

    const trackTop = window.scrollY + trackEl.getBoundingClientRect().top;
    const totalScrollable = Math.max(trackEl.offsetHeight - window.innerHeight, 1);
    const targetY = Math.round(trackTop + targetProgress * totalScrollable);
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  };

  const handleResumeScrollSync = () => {
    setScrollSyncEnabled(true);
    scrollSyncRef.current = true;
    syncStageFromScroll();
  };

  const handleManualExplodeChange = (nextPct: number) => {
    setScrollSyncEnabled(false);
    scrollSyncRef.current = false;
    setExplodePercent(nextPct);
  };

  const handleSelectShowcase = (idx: number) => {
    const nextItem = HERO_3D_SHOWCASE_ITEMS[idx] ?? HERO_3D_SHOWCASE_ITEMS[0];
    setSelectedShowcaseIndex(idx);
    setSelectedSpecies(nextItem.defaultSpecies);
  };

  return (
    <section id="top" className="relative bg-[#F7F3EB] pb-4">
      {/* Pinned Scrollytelling Track (Apple / getlayers.ai spatial narrative in Cream / Black / Burnt Orange) */}
      <div
        ref={trackRef}
        data-testid="hero-scrollytelling-track"
        className="relative h-[215vh] bg-[#141413] text-[#FAF8F3] lg:h-[260vh]"
      >
        <div
          className="sticky top-14 flex h-[calc(100svh-3.5rem)] min-h-[540px] max-h-[860px] flex-col justify-between overflow-x-clip border-b border-[#141413]/15 bg-[#141413] sm:top-16 sm:h-[calc(100svh-4rem)]"
          style={{
            backgroundImage:
              'radial-gradient(ellipse at 68% 44%, rgba(200, 82, 26, 0.2) 0%, rgba(26, 24, 22, 0.95) 56%, #141413 100%)',
          }}
        >
          {/* Subtle Architectural Grid Lines */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                'linear-gradient(to right, #FAF8F3 1px, transparent 1px), linear-gradient(to bottom, #FAF8F3 1px, transparent 1px)',
              backgroundSize: '64px 64px',
            }}
          />

          {/* Top Scrollytelling Chapter Bar + Zero-Rerender GPU Progress Track */}
          <div className="relative border-b border-white/10 bg-[#141413]/92">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
              <div
                role="tablist"
                aria-label="3D Story Chapters"
                className="no-scrollbar flex items-center gap-1.5 overflow-x-auto sm:gap-3"
              >
                {SCROLL_STORY_ACTS.map((act) => {
                  const active = activeActIndex === act.index;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleJumpToAct(act.targetProgress)}
                      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#C8521A] text-white font-semibold'
                          : 'text-[#C7BFAF] hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      <span className="font-mono text-[10px] opacity-85">{act.stepLabel}</span>
                      <span>{act.navLabel}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onBrowseCatalog}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/15 bg-[#1B1917] px-3 py-1 text-[11px] font-medium text-[#FAF8F3] transition-colors hover:border-[#E6A37E] hover:text-[#E6A37E] cursor-pointer"
              >
                <span className="hidden sm:inline">Skip to Catalog</span>
                <span className="sm:hidden">Catalog</span>
                <ArrowDown className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>

            {/* Hardware-composited scroll progress indicator (scaleX only) */}
            <div className="h-[2px] w-full bg-white/8">
              <div
                ref={progressBarRef}
                className="h-full w-full origin-left bg-[#C8521A] transition-transform duration-75"
                style={{ transform: 'scaleX(0.06)' }}
              />
            </div>
          </div>

          {/* Main 2-Column Sticky Stage */}
          <div className="relative mx-auto flex w-full max-w-7xl flex-1 items-center px-4 pb-16 pt-2 sm:px-6 sm:pb-8 lg:pb-10">
            <div className="grid w-full grid-cols-1 items-center gap-4 lg:grid-cols-12 lg:gap-8">
              {/* Left Narrative Column (transitions cleanly across the 3 acts) */}
              <div className="lg:col-span-5">
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-semibold tracking-[0.2em] text-[#E6A37E] uppercase">
                    {activeAct.kicker}
                  </span>
                  <span aria-hidden="true" className="hidden h-px w-10 bg-[#FAF8F3]/25 sm:inline-block" />
                </div>

                <h1
                  className="mt-2 font-display text-[1.55rem] font-semibold leading-[1.06] tracking-tight text-[#FAF8F3] sm:mt-3 sm:text-4xl lg:text-[2.95rem]"
                  style={{ textWrap: 'balance' }}
                >
                  {activeAct.headline}
                </h1>

                <p className="mt-2 hidden max-w-md text-xs leading-relaxed text-[#C7BFAF] sm:block sm:mt-3 sm:text-sm lg:text-base">
                  {activeAct.description}
                </p>

                {/* Act 2 Structural Layer Readout (Desktop / Tablet) */}
                {activeActIndex === 1 && (
                  <div className="mt-3 hidden grid-cols-2 gap-x-4 gap-y-1.5 border-t border-white/12 pt-3 text-[11px] font-mono text-[#E6DFD2] sm:grid">
                    {layerNames.map((layer) => (
                      <div key={layer} className="truncate">
                        {layer}
                      </div>
                    ))}
                  </div>
                )}

                {/* Active Specimen Readout Line */}
                <div className="mt-3 grid grid-cols-3 gap-2.5 border-y border-white/12 py-2 text-xs sm:mt-4 sm:gap-3 sm:py-2.5">
                  <div>
                    <span className="text-[10px] tracking-wider text-[#9C9486] uppercase">
                      Active Piece
                    </span>
                    <p className="mt-0.5 truncate font-semibold text-[#FAF8F3]">
                      {activeShowcase.label}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] tracking-wider text-[#9C9486] uppercase">
                      Species
                    </span>
                    <p className="mt-0.5 truncate font-semibold text-[#E6A37E]">
                      {activeSpeciesObj.name}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] tracking-wider text-[#9C9486] uppercase">
                      Reference
                    </span>
                    <p className="mt-0.5 font-mono font-semibold text-[#FAF8F3] tabular-nums">
                      {formatPeso(activePrice)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-5 sm:gap-3">
                  <button
                    type="button"
                    onClick={onBrowseCatalog}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#C8521A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#A84212] whitespace-nowrap shrink-0 sm:min-h-[44px] sm:px-6 sm:py-2.5 sm:text-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E6A37E]"
                  >
                    <span>Shop Collection</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={onExploreSpecies}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/25 bg-[#1D1B19] px-4 py-2 text-xs font-medium text-[#FAF8F3] transition-colors hover:border-[#E6A37E] hover:text-[#E6A37E] whitespace-nowrap shrink-0 sm:min-h-[44px] sm:px-5 sm:py-2.5 sm:text-sm cursor-pointer"
                  >
                    <span>Wood Species</span>
                  </button>
                </div>
              </div>

              {/* Right Interactive 3D WebGL Spatial Viewport */}
              <div className="lg:col-span-7">
                <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-[#161513]">
                  {/* Top Minimal Studio Header (Solid background, zero backdrop-blur) */}
                  <div className="flex flex-nowrap items-center justify-between gap-2 border-b border-white/10 bg-[#1B1917] px-3 py-2 text-[11px] sm:px-3.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <Layers className="h-3.5 w-3.5 shrink-0 text-[#E6A37E]" aria-hidden="true" />
                      <span className="truncate font-mono text-[#FAF8F3]">
                        {activeShowcase.subtitle}
                      </span>
                      <span aria-hidden="true" className="hidden text-white/25 sm:inline">
                        ·
                      </span>
                      <span className="hidden whitespace-nowrap font-mono text-[#C7BFAF] sm:inline">
                        {scrollSyncEnabled ? 'Scroll-driven 3D' : 'Manual studio mode'}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {!scrollSyncEnabled && (
                        <button
                          type="button"
                          onClick={handleResumeScrollSync}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#E6A37E]/60 bg-[#C8521A]/20 px-2.5 py-1 text-[10px] font-semibold text-[#E6A37E] transition-colors hover:bg-[#C8521A] hover:text-white cursor-pointer"
                        >
                          <span>Sync Scroll</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setAutoRotate((prev) => !prev)}
                        aria-pressed={autoRotate}
                        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          autoRotate
                            ? 'border-[#C8521A] bg-[#C8521A]/20 text-[#E6A37E]'
                            : 'border-white/15 bg-[#141413] text-[#C7BFAF] hover:text-white'
                        }`}
                      >
                        <RotateCw className="h-3 w-3" aria-hidden="true" />
                        <span>Orbit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onInspectShowcasePiece(activeProduct, selectedSpecies)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-white/20 bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-semibold text-[#141413] transition-colors hover:border-[#C8521A] hover:bg-[#C8521A] hover:text-white cursor-pointer"
                      >
                        <span className="hidden sm:inline">Specs & Reviews</span>
                        <span className="sm:hidden">Specs</span>
                      </button>
                    </div>
                  </div>

                  {/* Live 3D WebGL Canvas */}
                  <div
                    data-testid="hero-3d-stage"
                    className="relative h-[215px] w-full sm:h-[310px] lg:h-[385px]"
                  >
                    <Furniture3DCanvas
                      ref={canvasRef}
                      kind={activeKind}
                      speciesId={selectedSpecies}
                      explodeFactor={scrollSyncEnabled ? undefined : explodePercent / 100}
                      cameraPreset={cameraPreset}
                      autoRotate={autoRotate}
                      stageTheme="obsidian"
                      paused={modalOpen}
                      ariaLabel={`Interactive 3D view of ${activeProduct.name} crafted in ${activeSpeciesObj.name}`}
                    />

                    {/* Subtle Compact Explode Readout (bottom-left, solid surface, never blocks upper furniture layers) */}
                    {(activeActIndex === 1 || (!scrollSyncEnabled && explodePercent >= 15)) && (
                      <div className="pointer-events-none absolute bottom-3 left-3 hidden rounded-lg border border-white/12 bg-[#141413]/92 px-2.5 py-1.5 text-[10px] text-[#FAF8F3] sm:block">
                        <span className="font-mono font-semibold tracking-wider text-[#E6A37E] uppercase">
                          Exploded Joinery ·{' '}
                          <span ref={layerBadgePctRef}>
                            {scrollSyncEnabled ? latestScrollPctRef.current : explodePercent}%
                          </span>
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Collapsible Bottom Control Dock (Solid dark surface, zero backdrop-blur) */}
                  <div className="border-t border-white/10 bg-[#1B1917] px-3 py-2 sm:px-3.5 sm:py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      {/* Piece Tabs */}
                      <div
                        className="no-scrollbar flex items-center gap-1.5 overflow-x-auto"
                        role="group"
                        aria-label="Select 3D furniture showcase piece"
                      >
                        {HERO_3D_SHOWCASE_ITEMS.map((item, idx) => {
                          const active = idx === selectedShowcaseIndex;
                          return (
                            <button
                              key={item.productId}
                              type="button"
                              onClick={() => handleSelectShowcase(idx)}
                              aria-pressed={active}
                              className={`min-h-[30px] shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer sm:min-h-[32px] sm:px-3 ${
                                active
                                  ? 'bg-[#C8521A] text-white'
                                  : 'border border-white/15 bg-[#141413] text-[#C7BFAF] hover:border-white/35 hover:text-white'
                              }`}
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => setDockExpanded((prev) => !prev)}
                        aria-expanded={dockExpanded}
                        className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-full border border-white/15 px-2.5 py-1 text-[11px] font-medium text-[#C7BFAF] hover:text-white cursor-pointer sm:min-h-[32px]"
                      >
                        <span className="hidden sm:inline">
                          {dockExpanded ? 'Hide Studio' : 'Studio Controls'}
                        </span>
                        <span className="sm:hidden">{dockExpanded ? 'Hide' : 'Controls'}</span>
                        {dockExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    {dockExpanded && (
                      <div className="mt-2 grid grid-cols-1 gap-2.5 border-t border-white/10 pt-2 sm:mt-2.5 sm:grid-cols-12 sm:items-center sm:gap-3 sm:pt-2.5">
                        {/* Exploded Layers Slider */}
                        <div className="sm:col-span-4">
                          <div className="flex items-center justify-between text-[11px]">
                            <label
                              htmlFor="hero-explode-slider"
                              className="font-medium text-[#FAF8F3]"
                            >
                              Explode Layers
                            </label>
                            <span
                              ref={explodeValueRef}
                              className="font-mono text-[#E6A37E] tabular-nums"
                            >
                              {scrollSyncEnabled ? latestScrollPctRef.current : explodePercent}%
                            </span>
                          </div>
                          <input
                            ref={explodeInputRef}
                            id="hero-explode-slider"
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            defaultValue={0}
                            onChange={(e) => handleManualExplodeChange(Number(e.target.value))}
                            className="furni-range mt-1 w-full"
                          />
                        </div>

                        {/* Philippine Species Swatches */}
                        <div className="sm:col-span-4">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#9C9486]">Timber</span>
                            <span className="font-medium text-[#FAF8F3]">
                              {activeSpeciesObj.name}
                            </span>
                          </div>
                          <div
                            className="mt-1 flex items-center gap-1.5"
                            role="group"
                            aria-label="Choose 3D Philippine timber species"
                          >
                            {TREE_SPECIES.map((sp) => {
                              const selected = sp.id === selectedSpecies;
                              return (
                                <button
                                  key={sp.id}
                                  type="button"
                                  onClick={() => setSelectedSpecies(sp.id)}
                                  aria-label={`Switch 3D wood to ${sp.name}`}
                                  aria-pressed={selected}
                                  title={sp.name}
                                  className={`h-5 w-5 shrink-0 rounded-full border transition-transform cursor-pointer ${
                                    selected
                                      ? 'scale-110 border-white ring-2 ring-[#C8521A]'
                                      : 'border-white/25 hover:scale-105'
                                  }`}
                                  style={{ backgroundColor: sp.toneHex }}
                                />
                              );
                            })}
                          </div>
                        </div>

                        {/* Camera Presets */}
                        <div className="flex flex-nowrap items-center justify-start gap-1 sm:col-span-4 sm:justify-end">
                          {CAMERA_PRESETS.map((preset) => {
                            const active = cameraPreset === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => setCameraPreset(preset.id)}
                                aria-pressed={active}
                                className={`whitespace-nowrap rounded-lg border px-2 py-1 text-[10px] font-medium transition-colors cursor-pointer ${
                                  active
                                    ? 'border-[#E6A37E] bg-[#C8521A]/20 text-[#E6A37E]'
                                    : 'border-white/12 bg-[#141413] text-[#C7BFAF] hover:text-white'
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Overlapping Floating 4-Column Feature Card */}
      <div className="relative z-10 mx-auto -mt-7 max-w-6xl px-4 sm:-mt-11 sm:px-6">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[#141413]/12 bg-[#141413]/12 shadow-[0_18px_42px_rgba(20,20,19,0.12)] sm:grid-cols-4">
          <div className="flex flex-col items-center justify-center bg-[#FAF8F3] px-3 py-4 text-center sm:px-4 sm:py-5">
            <Truck className="h-5 w-5 text-[#C8521A]" strokeWidth={1.75} aria-hidden="true" />
            <p className="mt-2 text-xs font-semibold text-[#141413] sm:mt-2.5 sm:text-sm">Free Freight</p>
            <p className="mt-0.5 text-[11px] text-[#6B655C] sm:text-xs">On Orders Over ₱25,000</p>
          </div>

          <div className="flex flex-col items-center justify-center bg-[#FAF8F3] px-3 py-4 text-center sm:px-4 sm:py-5">
            <Trees className="h-5 w-5 text-[#C8521A]" strokeWidth={1.75} aria-hidden="true" />
            <p className="mt-2 text-xs font-semibold text-[#141413] sm:mt-2.5 sm:text-sm">8 Native Woods</p>
            <p className="mt-0.5 text-[11px] text-[#6B655C] sm:text-xs">Narra, Kamagong & More</p>
          </div>

          <div className="flex flex-col items-center justify-center bg-[#FAF8F3] px-3 py-4 text-center sm:px-4 sm:py-5">
            <ShieldCheck
              className="h-5 w-5 text-[#C8521A]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <p className="mt-2 text-xs font-semibold text-[#141413] sm:mt-2.5 sm:text-sm">Secure Payment</p>
            <p className="mt-0.5 text-[11px] text-[#6B655C] sm:text-xs">Card, GCash, Bank & COD</p>
          </div>

          <div className="flex flex-col items-center justify-center bg-[#FAF8F3] px-3 py-4 text-center sm:px-4 sm:py-5">
            <Sparkles className="h-5 w-5 text-[#C8521A]" strokeWidth={1.75} aria-hidden="true" />
            <p className="mt-2 text-xs font-semibold text-[#141413] sm:mt-2.5 sm:text-sm">Interactive 3D</p>
            <p className="mt-0.5 text-[11px] text-[#6B655C] sm:text-xs">Inspect Layers & Grain</p>
          </div>
        </div>
      </div>
    </section>
  );
}
