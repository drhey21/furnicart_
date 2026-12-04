import type {
  FurnitureCategory,
  FurnitureProduct,
  SvgFurnitureVariant,
  TreeSpeciesId,
} from './catalog.ts';

export type Furniture3DKind =
  | 'dining-chair'
  | 'dining-table'
  | 'platform-bed'
  | 'boucle-sofa'
  | 'credenza'
  | 'lounge-chair'
  | 'nightstand'
  | 'writing-desk'
  | 'bookshelf'
  | 'coffee-table'
  | 'bar-stool'
  | 'king-bed';

export type CameraPresetId = 'three-quarter' | 'front' | 'side' | 'top';

export interface CameraPresetConfig {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: CameraPresetConfig[] = [
  {
    id: 'three-quarter',
    label: '3/4 View',
    position: [2.45, 1.56, 2.55],
    target: [0, 0.62, 0],
  },
  {
    id: 'front',
    label: 'Front',
    position: [0, 0.95, 2.95],
    target: [0, 0.56, 0],
  },
  {
    id: 'side',
    label: 'Side',
    position: [2.95, 0.95, 0],
    target: [0, 0.56, 0],
  },
  {
    id: 'top',
    label: 'Top',
    position: [0.01, 3.1, 0.65],
    target: [0, 0.48, 0],
  },
];

export function getCameraPreset(id: CameraPresetId): CameraPresetConfig {
  return CAMERA_PRESETS.find((preset) => preset.id === id) ?? CAMERA_PRESETS[0];
}

const PRODUCT_ID_TO_3D_KIND: Record<string, Furniture3DKind> = {
  'prod-kuro-dining-chair': 'dining-chair',
  'prod-sora-dining-table': 'dining-table',
  'prod-komorebi-platform-bed': 'platform-bed',
  'prod-nuvola-boucle-sofa': 'boucle-sofa',
  'prod-kashi-slatted-credenza': 'credenza',
  'prod-atelier-lounge-chair': 'lounge-chair',
  'prod-nori-bedside-nightstand': 'nightstand',
  'prod-line-studio-desk': 'writing-desk',
  'prod-tana-tall-bookshelf': 'bookshelf',
  'prod-monolith-coffee-table': 'coffee-table',
  'prod-hako-counter-stool': 'bar-stool',
  'prod-kyoto-canopy-bed': 'king-bed',
};

export function resolveFurniture3DKind(
  product: Pick<FurnitureProduct, 'id' | 'category' | 'svgVariant' | 'name'>
): Furniture3DKind {
  if (product.id && PRODUCT_ID_TO_3D_KIND[product.id]) {
    return PRODUCT_ID_TO_3D_KIND[product.id];
  }

  const variant: SvgFurnitureVariant | undefined = product.svgVariant;
  if (variant) {
    return variant;
  }

  const nameLower = product.name.toLowerCase();
  if (nameLower.includes('stool')) return 'bar-stool';
  if (nameLower.includes('coffee')) return 'coffee-table';
  if (nameLower.includes('nightstand') || nameLower.includes('bedside')) return 'nightstand';
  if (nameLower.includes('bookcase') || nameLower.includes('bookshelf') || nameLower.includes('shelf')) {
    return 'bookshelf';
  }
  if (nameLower.includes('credenza') || nameLower.includes('sideboard') || nameLower.includes('cabinet')) {
    return 'credenza';
  }
  if (nameLower.includes('king')) return 'king-bed';
  if (nameLower.includes('lounge')) return 'lounge-chair';

  const byCategory: Record<Exclude<FurnitureCategory, 'All'>, Furniture3DKind> = {
    Chairs: 'lounge-chair',
    Beds: 'platform-bed',
    Tables: 'dining-table',
    Sofas: 'boucle-sofa',
    Storage: 'credenza',
    Desks: 'writing-desk',
  };

  return byCategory[product.category] ?? 'lounge-chair';
}

export function getExplodedLayersForKind(kind: Furniture3DKind): string[] {
  switch (kind) {
    case 'dining-chair':
      return ['01. Steam-Bent Backrest', '02. Woven Cord Seat', '03. Timber Apron', '04. Tapered Legs'];
    case 'lounge-chair':
      return ['01. Wool Boucle Cushions', '02. Paddle Armrests', '03. Brass Joinery Pins', '04. Angled Timber Frame'];
    case 'dining-table':
      return ['01. Ceramic Centerpiece', '02. Solid Timber Planks', '03. Recessed Apron Rail', '04. Splayed Legs'];
    case 'coffee-table':
      return ['01. Tabletop Accent', '02. Thick Timber Slab', '03. Mortise Stretchers', '04. Twin Plinth Base'];
    case 'platform-bed':
    case 'king-bed':
      return ['01. Linen Mattress & Pillows', '02. Plank Headboard', '03. Floating Side Rails', '04. Recessed Plinth'];
    case 'boucle-sofa':
      return ['01. Boucle Back & Seat Cushions', '02. Timber Rail & Armrests', '03. Center Support Beam', '04. Matte Black Legs'];
    case 'credenza':
      return ['01. Sculptural Top Accent', '02. Tambour Slatted Doors', '03. Solid Timber Carcass', '04. Steel Plinth Frame'];
    case 'nightstand':
      return ['01. Ceramic Bedside Lamp', '02. Soft-Close Drawer', '03. Rounded Timber Case', '04. Tapered Base'];
    case 'writing-desk':
      return ['01. Desk Folio & Accent', '02. Solid Slab Top', '03. Dual Under-Mount Drawers', '04. A-Frame Legs'];
    case 'bookshelf':
      return ['01. Brass Lock Pins', '02. Chamfered Timber Shelves', '03. Studio Books & Objects', '04. Vertical Uprights'];
    case 'bar-stool':
      return ['01. Dished Saddle Seat', '02. Brass Tenon Wedges', '03. Matte Steel Footrest', '04. Splayed Timber Legs'];
  }
}

export interface HeroShowcaseItem {
  productId: string;
  label: string;
  subtitle: string;
  defaultSpecies: TreeSpeciesId;
}

export const HERO_3D_SHOWCASE_ITEMS: HeroShowcaseItem[] = [
  {
    productId: 'prod-atelier-lounge-chair',
    label: 'Lounge Chair',
    subtitle: 'Soraia Sculpted Timber',
    defaultSpecies: 'narra',
  },
  {
    productId: 'prod-nuvola-boucle-sofa',
    label: 'Boucle Sofa',
    subtitle: 'Nuvola 3-Seater',
    defaultSpecies: 'acacia',
  },
  {
    productId: 'prod-sora-dining-table',
    label: 'Dining Table',
    subtitle: 'Sora 6-Seater Slab',
    defaultSpecies: 'kamagong',
  },
  {
    productId: 'prod-komorebi-platform-bed',
    label: 'Platform Bed',
    subtitle: 'Komorebi Low Plinth',
    defaultSpecies: 'molave',
  },
  {
    productId: 'prod-kashi-slatted-credenza',
    label: 'Credenza',
    subtitle: 'Kashi Tambour Console',
    defaultSpecies: 'tanguile',
  },
];

export type ScrollStoryActId = 'silhouette' | 'anatomy' | 'configure';

export interface ScrollStoryAct {
  id: ScrollStoryActId;
  index: 0 | 1 | 2;
  stepLabel: string;
  navLabel: string;
  kicker: string;
  headline: string;
  description: string;
  targetProgress: number;
}

export const SCROLL_STORY_ACTS: ScrollStoryAct[] = [
  {
    id: 'silhouette',
    index: 0,
    stepLabel: '01',
    navLabel: 'Silhouette',
    kicker: '01 · Spatial Timber Craft',
    headline: 'Solid Timber Architecture, Built in Layers',
    description:
      'Scroll down to reveal internal joinery and floating timber layers, or drag the 3D stage anytime to orbit 360°.',
    targetProgress: 0.04,
  },
  {
    id: 'anatomy',
    index: 1,
    stepLabel: '02',
    navLabel: 'Joinery',
    kicker: '02 · Exploded Anatomy',
    headline: 'Mortise Joinery, Cord Weave & Brass Pins',
    description:
      'Every piece separates cleanly into four balanced structural layers—solid frame, hand-fitted hardware, upholstery, and plinth.',
    targetProgress: 0.48,
  },
  {
    id: 'configure',
    index: 2,
    stepLabel: '03',
    navLabel: 'Configure',
    kicker: '03 · Timber Studio',
    headline: 'Eight Philippine Hardwoods, Live in Peso',
    description:
      'Swap native wood tones from Narra to Kamagong, inspect dimensions and customer reviews, then add custom seller builds to your cart.',
    targetProgress: 0.88,
  },
];

export interface ScrollStoryState {
  progress: number;
  activeActIndex: 0 | 1 | 2;
  explodeFactor: number;
  turntableYaw: number;
  elevationOffset: number;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function smoothstep01(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Pure scrollytelling timeline calculator mapping normalized scroll progress (0..1)
 * to active narrative act, exploded joinery factor, and 3D turntable yaw angle.
 */
export function computeScrollStoryState(rawProgress: number): ScrollStoryState {
  const progress = clamp01(rawProgress);

  let activeActIndex: 0 | 1 | 2 = 0;
  if (progress >= 0.68) {
    activeActIndex = 2;
  } else if (progress >= 0.28) {
    activeActIndex = 1;
  }

  // Explode curve:
  // 0.00 -> 0.22 : assembled (0.00)
  // 0.22 -> 0.46 : smoothly opens up to 0.72
  // 0.46 -> 0.58 : holds open for joinery inspection (0.72)
  // 0.58 -> 0.84 : smoothly reassembles smoothly
  // 0.84 -> 1.00 : settles cleanly at 0.00
  let explodeFactor = 0;
  if (progress < 0.22) {
    explodeFactor = 0;
  } else if (progress < 0.46) {
    const t = smoothstep01((progress - 0.22) / (0.46 - 0.22));
    explodeFactor = t * 0.72;
  } else if (progress <= 0.58) {
    explodeFactor = 0.72;
  } else if (progress < 0.84) {
    const t = smoothstep01((progress - 0.58) / (0.84 - 0.58));
    explodeFactor = 0.72 * (1 - t);
  } else {
    explodeFactor = 0;
  }

  // Smooth orbital sweep across 165 degrees (~2.88 rad) as user scrolls through the 3 acts
  const turntableYaw = smoothstep01(progress) * (Math.PI * 0.92);

  // Subtle architectural buoyancy while exploded
  const elevationOffset = explodeFactor * 0.035;

  return {
    progress,
    activeActIndex,
    explodeFactor: Math.round(explodeFactor * 1000) / 1000,
    turntableYaw: Math.round(turntableYaw * 1000) / 1000,
    elevationOffset: Math.round(elevationOffset * 1000) / 1000,
  };
}

