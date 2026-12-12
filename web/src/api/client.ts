import type { AuthResponse, Booking, Event, EventInput, User } from './types';

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';
const TOKEN_KEY = 'ticketdock.token';

export const tokenStore = {
  get: (): string | null => localStorage.getItem(TOKEN_KEY),
  set: (token: string): void => localStorage.setItem(TOKEN_KEY, token),
  clear: (): void => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: { path: string; message: string }[],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  const token = tokenStore.get();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Is the API running on port 4000?');
  }

  if (response.status === 204) return undefined as T;

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.error?.message ?? 'Something went wrong, please try again',
      payload?.error?.details,
    );
  }
  return payload as T;
}

export const api = {
  register: (email: string, password: string) =>
    request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  login: (email: string, password: string) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  me: () => request<{ user: User }>('/auth/me'),

  searchEvents: (query: string) =>
    request<{ events: Event[]; count: number }>(`/events/search${query ? `?${query}` : ''}`),

  getEvent: (id: number) => request<{ event: Event }>(`/events/${id}`),

  createEvent: (input: EventInput) =>
    request<{ event: Event }>('/events', { method: 'POST', body: JSON.stringify(input) }),

  updateEvent: (id: number, input: Partial<EventInput>) =>
    request<{ event: Event }>(`/events/${id}`, { method: 'PUT', body: JSON.stringify(input) }),

  deleteEvent: (id: number) => request<void>(`/events/${id}`, { method: 'DELETE' }),

  addSeats: (id: number, seats: number) =>
    request<{ event: Event }>(`/events/${id}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats }),
    }),

  book: (eventId: number, tickets: number) =>
    request<{ booking: Booking; event: Event }>(`/events/${eventId}/book`, {
      method: 'POST',
      body: JSON.stringify({ tickets }),
    }),

  myBookings: () => request<{ bookings: Booking[]; count: number }>('/bookings/me'),

  cancelBooking: (bookingId: number) =>
    request<{ booking: Booking; event: Event }>(`/bookings/${bookingId}/cancel`, { method: 'POST' }),
};
