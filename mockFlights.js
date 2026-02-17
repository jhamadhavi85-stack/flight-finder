/**
 * Mock flight data generator.
 * Simulates realistic flight pricing with day-of-week and advance-purchase effects.
 * Drop-in replaceable with a real API (Google Flights / Skyscanner) later.
 */

const AIRLINES = [
  { code: 'UA', name: 'United Airlines' },
  { code: 'DL', name: 'Delta Air Lines' },
  { code: 'AA', name: 'American Airlines' },
  { code: 'BA', name: 'British Airways' },
  { code: 'LH', name: 'Lufthansa' },
  { code: 'AF', name: 'Air France' },
  { code: 'JL', name: 'Japan Airlines' },
  { code: 'SQ', name: 'Singapore Airlines' },
];

const TIMES = [
  '06:15', '07:30', '08:45', '09:00', '10:20', '11:35',
  '12:50', '13:15', '14:40', '15:55', '17:10', '18:25',
  '19:40', '20:55', '22:10',
];

// Seed a deterministic but varied random from a string
function hashSeed(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

// Seeded pseudo-random
function seededRandom(seed) {
  let s = seed;
  return function () {
    s = (s * 16807 + 0) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generate mock flights for a given route and date.
 * @param {string} origin - 3-letter airport code
 * @param {string} destination - 3-letter airport code
 * @param {string} date - ISO date string (YYYY-MM-DD)
 * @param {number} maxStops - max allowed layovers
 * @returns {Array} list of mock flight options
 */
function generateFlights(origin, destination, date, maxStops) {
  const seed = hashSeed(`${origin}${destination}${date}`);
  const rng = seededRandom(seed);

  const d = new Date(date + 'T00:00:00');
  const dayOfWeek = d.getDay(); // 0=Sun … 6=Sat

  // Price factors
  const baseFare = 180 + rng() * 400; // $180–$580 base
  const dayFactor = [1.05, 0.88, 0.82, 0.85, 0.90, 1.12, 1.08][dayOfWeek]; // Tue/Wed cheap
  const advanceDays = Math.max(1, (d - new Date()) / 86400000);
  const advanceFactor = advanceDays < 7 ? 1.4 : advanceDays < 21 ? 1.1 : advanceDays < 45 ? 0.95 : 1.0;

  // Generate 2–5 flights
  const count = 2 + Math.floor(rng() * 4);
  const flights = [];

  for (let i = 0; i < count; i++) {
    const airline = AIRLINES[Math.floor(rng() * AIRLINES.length)];
    const stops = Math.floor(rng() * (maxStops + 1));
    const departTime = TIMES[Math.floor(rng() * TIMES.length)];

    // Duration in minutes
    const baseDuration = 120 + Math.floor(rng() * 600); // 2h–12h
    const stopDuration = stops * (45 + Math.floor(rng() * 90)); // 45–135 min per stop
    const totalMinutes = baseDuration + stopDuration;
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;

    // Arrival time
    const [dh, dm] = departTime.split(':').map(Number);
    const arriveTotal = dh * 60 + dm + totalMinutes;
    const arriveH = Math.floor(arriveTotal / 60) % 24;
    const arriveM = arriveTotal % 60;
    const arriveTime = `${String(arriveH).padStart(2, '0')}:${String(arriveM).padStart(2, '0')}`;
    const nextDay = arriveTotal >= 1440;

    // Price
    const stopDiscount = stops === 0 ? 1.25 : stops === 1 ? 1.0 : 0.85;
    const variance = 0.85 + rng() * 0.3;
    const price = Math.round(baseFare * dayFactor * advanceFactor * stopDiscount * variance);

    flights.push({
      airline: airline.name,
      airlineCode: airline.code,
      flightNo: `${airline.code}${100 + Math.floor(rng() * 900)}`,
      origin,
      destination,
      date,
      departTime,
      arriveTime: arriveTime + (nextDay ? '+1' : ''),
      duration: `${hours}h ${mins}m`,
      stops,
      price,
    });
  }

  return flights.sort((a, b) => a.price - b.price);
}

module.exports = { generateFlights };
