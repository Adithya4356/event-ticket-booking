import { notFoundError } from '../errors';

/** Route params arrive as strings; anything that is not a positive integer is a 404. */
export function parseId(raw: string | undefined, label: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw notFoundError(`${label} not found`);
  }
  return id;
}
