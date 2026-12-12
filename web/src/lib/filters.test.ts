import { describe, expect, it } from 'vitest';
import { activeFilterCount, buildSearchQuery, emptyFilters } from './filters';

describe('buildSearchQuery', () => {
  it('is empty when no filter is set', () => {
    expect(buildSearchQuery(emptyFilters)).toBe('');
  });

  it('trims text filters and skips blank ones', () => {
    const query = buildSearchQuery({ ...emptyFilters, name: '  summit  ', venue: '   ' });
    expect(query).toBe('name=summit');
  });

  it('passes category, price bounds and sort through', () => {
    const query = buildSearchQuery({
      ...emptyFilters,
      category: 'concert',
      minPrice: '500',
      maxPrice: '2500',
      sort: 'price_asc',
    });
    const params = new URLSearchParams(query);
    expect(params.get('category')).toBe('concert');
    expect(params.get('minPrice')).toBe('500');
    expect(params.get('maxPrice')).toBe('2500');
    expect(params.get('sort')).toBe('price_asc');
  });

  it('turns date inputs into the start and end of that local day', () => {
    const params = new URLSearchParams(
      buildSearchQuery({ ...emptyFilters, from: '2027-01-01', to: '2027-01-05' }),
    );
    const from = new Date(params.get('from')!);
    const to = new Date(params.get('to')!);
    expect(from.getFullYear()).toBe(2027);
    expect(from.getMonth()).toBe(0);
    expect(from.getDate()).toBe(1);
    expect(from.getHours()).toBe(0);
    expect(to.getDate()).toBe(5);
    expect(to.getHours()).toBe(23);
  });

  it('omits the default sort so the API uses its own ordering', () => {
    expect(buildSearchQuery({ ...emptyFilters, sort: 'date' })).toBe('');
  });
});

describe('activeFilterCount', () => {
  it('counts only the filters that are set', () => {
    expect(activeFilterCount(emptyFilters)).toBe(0);
    expect(
      activeFilterCount({ ...emptyFilters, name: 'summit', category: 'conference', minPrice: '100' }),
    ).toBe(3);
  });

  it('does not count the default sort', () => {
    expect(activeFilterCount({ ...emptyFilters, sort: 'date' })).toBe(0);
  });
});
