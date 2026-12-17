import {
  Baby,
  Banknote,
  Bike,
  Briefcase,
  Bus,
  Car,
  Clapperboard,
  Coffee,
  Dumbbell,
  Ellipsis,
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
  Store,
  TrendingUp,
  Tv,
  Users,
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
  bike: Bike,
  tv: Tv,
  family: Users,
  store: Store,
  other: Ellipsis,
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
  /** Subcategories only: the id of the main category they sit under, e.g. Fuel under Transport. */
  parent?: string
}

/** Main categories of one kind, in list order. */
export function mainCategories(categories: Category[], kind: CategoryKind): Category[] {
  const ids = new Set(categories.map((c) => c.id))
  return categories.filter((c) => c.kind === kind && !(c.parent && ids.has(c.parent)))
}

/** The subcategories under one main category. */
export function subcategories(categories: Category[], parentId: string): Category[] {
  return categories.filter((c) => c.parent === parentId)
}

/** The main category a transaction counts toward: the parent for a subcategory, else itself. */
export function mainCategoryId(categories: Category[], id: string | undefined): string | undefined {
  if (!id) return id
  const c = categories.find((x) => x.id === id)
  return c?.parent && categories.some((x) => x.id === c.parent) ? c.parent : id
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
  { id: 'food', name: 'Food & Drinks', kind: 'expense', icon: 'utensils', color: '#D2572B' },
  { id: 'coffee', name: 'Coffee & Snacks', kind: 'expense', icon: 'coffee', color: '#D2572B', parent: 'food' },
  { id: 'transport', name: 'Transport', kind: 'expense', icon: 'bus', color: '#2479B5' },
  { id: 'fuel', name: 'Fuel', kind: 'expense', icon: 'fuel', color: '#2479B5', parent: 'transport' },
  { id: 'ride-hailing', name: 'Ride-hailing', kind: 'expense', icon: 'bike', color: '#2479B5', parent: 'transport' },
  { id: 'shopping', name: 'Shopping', kind: 'expense', icon: 'bag', color: '#7A4BC4' },
  { id: 'bills', name: 'Bills & Utilities', kind: 'expense', icon: 'receipt', color: '#0E8F7E' },
  { id: 'electricity', name: 'Electricity', kind: 'expense', icon: 'zap', color: '#0E8F7E', parent: 'bills' },
  { id: 'internet', name: 'Internet & Phone', kind: 'expense', icon: 'wifi', color: '#0E8F7E', parent: 'bills' },
  { id: 'entertainment', name: 'Entertainment', kind: 'expense', icon: 'movie', color: '#7A4BC4' },
  { id: 'subscriptions', name: 'Subscriptions', kind: 'expense', icon: 'tv', color: '#7A4BC4', parent: 'entertainment' },
  { id: 'health', name: 'Health', kind: 'expense', icon: 'health', color: '#C23B5A' },
  { id: 'education', name: 'Education', kind: 'expense', icon: 'school', color: '#2E9E4F' },
  { id: 'family', name: 'Family', kind: 'expense', icon: 'family', color: '#1F5FBF' },
  { id: 'charity', name: 'Charity & Donations', kind: 'expense', icon: 'hand-heart', color: '#2E9E4F' },
  { id: 'admin', name: 'Admin Fees', kind: 'expense', icon: 'percent', color: '#4A5268' },
  { id: 'other-expense', name: 'Other', kind: 'expense', icon: 'other', color: '#4A5268' },
  { id: 'salary', name: 'Salary', kind: 'income', icon: 'briefcase', color: '#2E9E4F', payday: true },
  { id: 'bonus', name: 'Bonus', kind: 'income', icon: 'growth', color: '#0E8F7E' },
  { id: 'business', name: 'Business', kind: 'income', icon: 'store', color: '#1F5FBF' },
  { id: 'gifts', name: 'Gifts', kind: 'income', icon: 'gift', color: '#7A4BC4' },
  { id: 'other-income', name: 'Other', kind: 'income', icon: 'other', color: '#4A5268' },
]
