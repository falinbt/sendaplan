import type { PoiCategory } from '../types/route';

export interface PoiCategoryMeta {
  id: PoiCategory;
  label: string;
  shortLabel: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  emoji: string;
}

export const POI_CATEGORIES: Record<PoiCategory, PoiCategoryMeta> = {
  water_potable: {
    id: 'water_potable',
    label: 'Agua potable',
    shortLabel: 'Potable',
    color: '#0284c7',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-700',
    borderClass: 'border-sky-200',
    emoji: '💧',
  },
  water_non_potable: {
    id: 'water_non_potable',
    label: 'Agua NO potable',
    shortLabel: 'No potable',
    color: '#b45309',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-300',
    emoji: '🚱',
  },
  highlight: {
    id: 'highlight',
    label: 'Sitios que merecen la pena',
    shortLabel: 'Sitios top',
    color: '#ca8a04',
    bgClass: 'bg-yellow-50',
    textClass: 'text-yellow-800',
    borderClass: 'border-yellow-300',
    emoji: '⭐',
  },
  paid_attraction: {
    id: 'paid_attraction',
    label: 'Sitios de pago (entrada)',
    shortLabel: 'De pago',
    color: '#9333ea',
    bgClass: 'bg-purple-50',
    textClass: 'text-purple-800',
    borderClass: 'border-purple-200',
    emoji: '🎟️',
  },
  shelter: {
    id: 'shelter',
    label: 'Refugios',
    shortLabel: 'Refugios',
    color: '#92400e',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-200',
    emoji: '🛖',
  },
  viewpoint: {
    id: 'viewpoint',
    label: 'Miradores',
    shortLabel: 'Miradores',
    color: '#4f46e5',
    bgClass: 'bg-indigo-50',
    textClass: 'text-indigo-700',
    borderClass: 'border-indigo-200',
    emoji: '👁️',
  },
  shop: {
    id: 'shop',
    label: 'Tiendas / Super',
    shortLabel: 'Tiendas',
    color: '#059669',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-700',
    borderClass: 'border-emerald-200',
    emoji: '🛒',
  },
  pharmacy: {
    id: 'pharmacy',
    label: 'Farmacias',
    shortLabel: 'Farmacias',
    color: '#dc2626',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-700',
    borderClass: 'border-rose-200',
    emoji: '➕',
  },
  escape: {
    id: 'escape',
    label: 'Puntos de escape (Plan B)',
    shortLabel: 'Plan B',
    color: '#ea580c',
    bgClass: 'bg-orange-50',
    textClass: 'text-orange-700',
    borderClass: 'border-orange-300',
    emoji: '🚨',
  },
};

export const ALL_POI_CATEGORIES: PoiCategory[] = [
  'water_potable',
  'water_non_potable',
  'highlight',
  'paid_attraction',
  'viewpoint',
  'shelter',
  'shop',
  'pharmacy',
  'escape',
];
