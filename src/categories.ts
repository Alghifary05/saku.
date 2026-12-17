import {
  Baby,
  Banknote,
  Briefcase,
  Bus,
  Car,
  Clapperboard,
  Coffee,
  Dumbbell,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HandCoins,
  HandHeart,
  HeartPulse,
  House,
  PawPrint,
  Percent,
  Plane,
  Receipt,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  TrendingUp,
  Utensils,
  Wifi,
  Zap,
} from 'lucide-react'

export type CategoryKind = 'expense' | 'income'

export const CATEGORY_ICONS = {
  utensils: Utensils,
  coffee: Coffee,
  bag: ShoppingBag,
  cart: ShoppingCart,
  bus: Bus,
  car: Car,
  fuel: Fuel,
  plane: Plane,
  'hand-heart': HandHeart,
  gift: Gift,
  percent: Percent,
  receipt: Receipt,
  house: House,
  zap: Zap,
  wifi: Wifi,
  phone: Smartphone,
  health: HeartPulse,
  fitness: Dumbbell,
  movie: Clapperboard,
  game: Gamepad2,
  school: GraduationCap,
  shirt: Shirt,
  pet: PawPrint,
  baby: Baby,
  sparkles: Sparkles,
  banknote: Banknote,
  briefcase: Briefcase,
  coins: HandCoins,
  growth: TrendingUp,
} as const

export type CategoryIcon = keyof typeof CATEGORY_ICONS

export interface Category {
  id: string
  name: string
  kind: CategoryKind
  icon: CategoryIcon
  color: string
  /** Income categories only: logging one starts a new payday period. */
  payday?: boolean
  /** Payday categories: how often this pay comes, used until Saku has learned it from 3 paydays. */
  payEvery?: 'week' | 'month'
}

/** Every color carries white icons in light and dark mode. */
export const CATEGORY_COLORS = [
  '#7A4BC4', // violet
  '#C23B5A', // raspberry
  '#D2572B', // orange
  '#C99412', // ochre
  '#2E9E4F', // green
  '#0E8F7E', // teal
  '#2479B5', // sky
  '#1F5FBF', // blue
  '#4A5268', // slate
]

/** The starting set. People can rename, recolor, add and delete them in Settings. */
export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'makan', name: 'Makan', kind: 'expense', icon: 'utensils', color: '#7A4BC4' },
  { id: 'cafe', name: 'Cafe', kind: 'expense', icon: 'coffee', color: '#C23B5A' },
  { id: 'shopping', name: 'Shopping', kind: 'expense', icon: 'bag', color: '#1F5FBF' },
  { id: 'transport', name: 'Transport', kind: 'expense', icon: 'bus', color: '#2479B5' },
  { id: 'sedekah', name: 'Sedekah', kind: 'expense', icon: 'hand-heart', color: '#2E9E4F' },
  { id: 'admin', name: 'Biaya Admin', kind: 'expense', icon: 'percent', color: '#C99412' },
  { id: 'salary', name: 'Salary', kind: 'income', icon: 'banknote', color: '#0E8F7E', payday: true },
]
