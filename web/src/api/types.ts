export type Role = 'user' | 'admin';
export type EventStatus = 'upcoming' | 'started';
export type BookingStatus = 'confirmed' | 'cancelled';

export interface User {
  id: number;
  email: string;
  role: Role;
  createdAt: string;
}

export interface Event {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  price: number;
  totalSeats: number;
  seatsBooked: number;
  seatsAvailable: number;
  status: EventStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Booking {
  id: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: Event;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  price: number;
  totalSeats: number;
}
