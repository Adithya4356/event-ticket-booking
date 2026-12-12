export type SortKey = 'date' | 'price_asc' | 'price_desc' | 'name';

export interface EventFilters {
  name: string;
  venue: string;
  category: string;
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
  sort: SortKey;
}

export const emptyFilters: EventFilters = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
  sort: 'date',
};

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'date', label: 'Soonest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name A-Z' },
];

const setIfPresent = (params: URLSearchParams, key: string, value: string): void => {
  const trimmed = value.trim();
  if (trimmed) params.set(key, trimmed);
};

/** `<input type="date">` gives a plain day; the API wants an instant. */
const startOfDay = (day: string): string => new Date(`${day}T00:00:00`).toISOString();
const endOfDay = (day: string): string => new Date(`${day}T23:59:59`).toISOString();

export function buildSearchQuery(filters: EventFilters): string {
  const params = new URLSearchParams();

  setIfPresent(params, 'name', filters.name);
  setIfPresent(params, 'venue', filters.venue);
  setIfPresent(params, 'category', filters.category);
  if (filters.from) params.set('from', startOfDay(filters.from));
  if (filters.to) params.set('to', endOfDay(filters.to));
  setIfPresent(params, 'minPrice', filters.minPrice);
  setIfPresent(params, 'maxPrice', filters.maxPrice);
  if (filters.sort !== 'date') params.set('sort', filters.sort);

  return params.toString();
}

export function activeFilterCount(filters: EventFilters): number {
  const keys: (keyof EventFilters)[] = [
    'name',
    'venue',
    'category',
    'from',
    'to',
    'minPrice',
    'maxPrice',
  ];
  return keys.filter((key) => String(filters[key]).trim().length > 0).length;
}
