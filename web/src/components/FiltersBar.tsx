import { useState } from 'react';
import { CATEGORIES, SORT_OPTIONS, type EventFilters, type SortKey } from '../lib/filters';
import { SearchIcon } from './icons';

interface FiltersBarProps {
  filters: EventFilters;
  onChange: (filters: EventFilters) => void;
  activeCount: number;
  onReset: () => void;
}

export default function FiltersBar({ filters, onChange, activeCount, onReset }: FiltersBarProps) {
  // On phones the detail filters start collapsed so the first event is visible sooner.
  const [expanded, setExpanded] = useState(false);

  const set = <K extends keyof EventFilters>(key: K, value: EventFilters[K]) =>
    onChange({ ...filters, [key]: value });

  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input !pl-10"
            placeholder="Search events by name"
            value={filters.name}
            onChange={(event) => set('name', event.target.value)}
            aria-label="Search events by name"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            className="input flex-1 sm:w-44 sm:flex-none"
            value={filters.sort}
            onChange={(event) => set('sort', event.target.value as SortKey)}
            aria-label="Sort events"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn-ghost whitespace-nowrap sm:hidden"
            onClick={() => setExpanded((current) => !current)}
            aria-expanded={expanded}
          >
            Filters{activeCount > 0 ? ` (${activeCount})` : ''}
          </button>
          <button
            type="button"
            className="btn-ghost hidden whitespace-nowrap sm:inline-flex"
            onClick={onReset}
            disabled={activeCount === 0 && filters.sort === 'date'}
          >
            Reset{activeCount > 0 ? ` (${activeCount})` : ''}
          </button>
        </div>
      </div>

      <div
        className={`mt-3 grid-cols-1 gap-3 sm:grid sm:grid-cols-2 lg:grid-cols-5 ${
          expanded ? 'grid' : 'hidden'
        }`}
      >
        <div>
          <label className="label" htmlFor="filter-venue">
            Venue
          </label>
          <input
            id="filter-venue"
            className="input"
            placeholder="Any venue"
            value={filters.venue}
            onChange={(event) => set('venue', event.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="filter-category">
            Category
          </label>
          <select
            id="filter-category"
            className="input"
            value={filters.category}
            onChange={(event) => set('category', event.target.value)}
          >
            <option value="">All categories</option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="filter-from">
            From
          </label>
          <input
            id="filter-from"
            type="date"
            className="input"
            value={filters.from}
            onChange={(event) => set('from', event.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="filter-to">
            To
          </label>
          <input
            id="filter-to"
            type="date"
            className="input"
            value={filters.to}
            onChange={(event) => set('to', event.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="filter-min">
              Min ₹
            </label>
            <input
              id="filter-min"
              type="number"
              min={0}
              className="input"
              placeholder="0"
              value={filters.minPrice}
              onChange={(event) => set('minPrice', event.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="filter-max">
              Max ₹
            </label>
            <input
              id="filter-max"
              type="number"
              min={0}
              className="input"
              placeholder="Any"
              value={filters.maxPrice}
              onChange={(event) => set('maxPrice', event.target.value)}
            />
          </div>
        </div>
        <div className="flex justify-end sm:hidden">
          <button type="button" className="btn-ghost" onClick={onReset}>
            Reset filters
          </button>
        </div>
      </div>
    </section>
  );
}
