/**
 * Demo data for the app: one admin, one attendee, a handful of events across
 * every category and a few bookings so "My Bookings" is not empty on first run.
 *
 * Usage: npm run seed        (resets the demo tables first)
 */
import { config } from '../src/config';
import { openDatabase } from '../src/db';
import { hashPassword } from '../src/auth/password';
import { UserRepository } from '../src/repositories/userRepository';
import { EventRepository } from '../src/repositories/eventRepository';
import { BookingRepository } from '../src/repositories/bookingRepository';

const ADMIN = { email: 'admin@incubyte.test', password: 'Admin@12345' };
const ATTENDEE = { email: 'adithya@example.com', password: 'Password123' };

/** Demo events start at believable local times rather than "now plus N days". */
const at = (days: number, hour: number, minute = 0): string => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

const EVENTS = [
  {
    code: 'SUNBURN-2027',
    name: 'Sunburn Arena Tour',
    venue: 'Nehru Stadium, Bengaluru',
    category: 'concert',
    startsAt: at(12, 19, 30),
    price: 2499,
    totalSeats: 500,
  },
  {
    code: 'BTS-2027',
    name: 'Bengaluru Tech Summit',
    venue: 'Palace Grounds, Bengaluru',
    category: 'conference',
    startsAt: at(25, 9, 30),
    price: 499,
    totalSeats: 1200,
  },
  {
    code: 'KABADDI-FINAL',
    name: 'Pro Kabaddi Finals',
    venue: 'Gachibowli Indoor Stadium, Hyderabad',
    category: 'sports',
    startsAt: at(8, 19, 0),
    price: 899,
    totalSeats: 300,
  },
  {
    code: 'MIDSUMMER-2027',
    name: "Midsummer Night's Dream",
    venue: 'Rangashankara, Bengaluru',
    category: 'theatre',
    startsAt: at(40, 18, 0),
    price: 750,
    totalSeats: 220,
  },
  {
    code: 'INDIE-NIGHTS',
    name: 'Indie Nights: The Local Train',
    venue: 'Hard Rock Cafe, Hyderabad',
    category: 'concert',
    startsAt: at(18, 20, 0),
    price: 1200,
    totalSeats: 180,
  },
  {
    code: 'AI-BUILDERS',
    name: 'AI Builders Meetup #12',
    venue: 'T-Hub, Hyderabad',
    category: 'conference',
    startsAt: at(5, 18, 30),
    price: 0,
    totalSeats: 150,
  },
  {
    code: 'CSK-FANPARK',
    name: 'CSK Fan Park: Qualifier Night',
    venue: 'Marina Beach Arena, Chennai',
    category: 'sports',
    startsAt: at(30, 19, 30),
    price: 250,
    totalSeats: 40,
  },
  {
    code: 'DJANGO-WORKSHOP',
    name: 'Django REST Workshop',
    venue: 'VIT-AP Campus, Amaravati',
    category: 'conference',
    startsAt: at(-3, 10, 0),
    price: 300,
    totalSeats: 60,
  },
];

async function main(): Promise<void> {
  const db = openDatabase(config.databasePath);

  // Demo reset: this script owns the data it writes.
  db.exec('DELETE FROM bookings; DELETE FROM events; DELETE FROM users;');

  const users = new UserRepository(db);
  const events = new EventRepository(db);
  const bookings = new BookingRepository(db);

  const admin = users.create({
    email: ADMIN.email,
    passwordHash: await hashPassword(ADMIN.password),
    role: 'admin',
  });
  const attendee = users.create({
    email: ATTENDEE.email,
    passwordHash: await hashPassword(ATTENDEE.password),
    role: 'user',
  });

  const created = EVENTS.map((event) =>
    events.create({
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      startsAt: event.startsAt,
      totalSeats: event.totalSeats,
      pricePaise: Math.round(event.price * 100),
      createdBy: admin.id,
    }),
  );

  const byCode = (code: string) => created.find((event) => event.code === code)!;

  const summit = byCode('BTS-2027');
  bookings.create({
    eventId: summit.id,
    userId: attendee.id,
    tickets: 2,
    totalPricePaise: summit.price_paise * 2,
  });

  const fanPark = byCode('CSK-FANPARK');
  bookings.create({
    eventId: fanPark.id,
    userId: attendee.id,
    tickets: 38,
    totalPricePaise: fanPark.price_paise * 38,
  });

  const indie = byCode('INDIE-NIGHTS');
  const cancelled = bookings.create({
    eventId: indie.id,
    userId: attendee.id,
    tickets: 1,
    totalPricePaise: indie.price_paise,
  });
  bookings.cancel(cancelled.id);

  console.log(`Seeded ${created.length} events, 3 bookings.`);
  console.log(`Admin:    ${ADMIN.email} / ${ADMIN.password}`);
  console.log(`Attendee: ${ATTENDEE.email} / ${ATTENDEE.password}`);
  console.log(`Database: ${config.databasePath}`);
  db.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
