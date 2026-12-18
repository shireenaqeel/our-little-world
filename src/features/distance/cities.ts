/**
 * Cities you can pick as home in long-distance mode. Only the name and a
 * rounded point are stored, enough for the distance between you.
 */
export type City = { name: string; country: string; tz: string; lat: number; lng: number };

export const CITIES: City[] = [
  { name: 'London', country: 'United Kingdom', tz: 'Europe/London', lat: 51.5, lng: -0.1 },
  { name: 'Manchester', country: 'United Kingdom', tz: 'Europe/London', lat: 53.5, lng: -2.2 },
  { name: 'Birmingham', country: 'United Kingdom', tz: 'Europe/London', lat: 52.5, lng: -1.9 },
  { name: 'Edinburgh', country: 'United Kingdom', tz: 'Europe/London', lat: 56.0, lng: -3.2 },
  { name: 'Glasgow', country: 'United Kingdom', tz: 'Europe/London', lat: 55.9, lng: -4.3 },
  { name: 'Dublin', country: 'Ireland', tz: 'Europe/Dublin', lat: 53.3, lng: -6.3 },
  { name: 'Paris', country: 'France', tz: 'Europe/Paris', lat: 48.9, lng: 2.4 },
  { name: 'Berlin', country: 'Germany', tz: 'Europe/Berlin', lat: 52.5, lng: 13.4 },
  { name: 'Munich', country: 'Germany', tz: 'Europe/Berlin', lat: 48.1, lng: 11.6 },
  { name: 'Amsterdam', country: 'Netherlands', tz: 'Europe/Amsterdam', lat: 52.4, lng: 4.9 },
  { name: 'Brussels', country: 'Belgium', tz: 'Europe/Brussels', lat: 50.8, lng: 4.4 },
  { name: 'Madrid', country: 'Spain', tz: 'Europe/Madrid', lat: 40.4, lng: -3.7 },
  { name: 'Barcelona', country: 'Spain', tz: 'Europe/Madrid', lat: 41.4, lng: 2.2 },
  { name: 'Lisbon', country: 'Portugal', tz: 'Europe/Lisbon', lat: 38.7, lng: -9.1 },
  { name: 'Rome', country: 'Italy', tz: 'Europe/Rome', lat: 41.9, lng: 12.5 },
  { name: 'Milan', country: 'Italy', tz: 'Europe/Rome', lat: 45.5, lng: 9.2 },
  { name: 'Zurich', country: 'Switzerland', tz: 'Europe/Zurich', lat: 47.4, lng: 8.5 },
  { name: 'Vienna', country: 'Austria', tz: 'Europe/Vienna', lat: 48.2, lng: 16.4 },
  { name: 'Prague', country: 'Czechia', tz: 'Europe/Prague', lat: 50.1, lng: 14.4 },
  { name: 'Warsaw', country: 'Poland', tz: 'Europe/Warsaw', lat: 52.2, lng: 21.0 },
  { name: 'Stockholm', country: 'Sweden', tz: 'Europe/Stockholm', lat: 59.3, lng: 18.1 },
  { name: 'Oslo', country: 'Norway', tz: 'Europe/Oslo', lat: 59.9, lng: 10.8 },
  { name: 'Copenhagen', country: 'Denmark', tz: 'Europe/Copenhagen', lat: 55.7, lng: 12.6 },
  { name: 'Helsinki', country: 'Finland', tz: 'Europe/Helsinki', lat: 60.2, lng: 24.9 },
  { name: 'Athens', country: 'Greece', tz: 'Europe/Athens', lat: 38.0, lng: 23.7 },
  { name: 'Istanbul', country: 'Türkiye', tz: 'Europe/Istanbul', lat: 41.0, lng: 29.0 },
  { name: 'Moscow', country: 'Russia', tz: 'Europe/Moscow', lat: 55.8, lng: 37.6 },
  { name: 'Kyiv', country: 'Ukraine', tz: 'Europe/Kiev', lat: 50.5, lng: 30.5 },
  { name: 'Cairo', country: 'Egypt', tz: 'Africa/Cairo', lat: 30.0, lng: 31.2 },
  { name: 'Casablanca', country: 'Morocco', tz: 'Africa/Casablanca', lat: 33.6, lng: -7.6 },
  { name: 'Lagos', country: 'Nigeria', tz: 'Africa/Lagos', lat: 6.5, lng: 3.4 },
  { name: 'Nairobi', country: 'Kenya', tz: 'Africa/Nairobi', lat: -1.3, lng: 36.8 },
  {
    name: 'Johannesburg',
    country: 'South Africa',
    tz: 'Africa/Johannesburg',
    lat: -26.2,
    lng: 28.0,
  },
  { name: 'Cape Town', country: 'South Africa', tz: 'Africa/Johannesburg', lat: -33.9, lng: 18.4 },
  { name: 'Dubai', country: 'United Arab Emirates', tz: 'Asia/Dubai', lat: 25.2, lng: 55.3 },
  { name: 'Abu Dhabi', country: 'United Arab Emirates', tz: 'Asia/Dubai', lat: 24.5, lng: 54.4 },
  { name: 'Doha', country: 'Qatar', tz: 'Asia/Qatar', lat: 25.3, lng: 51.5 },
  { name: 'Riyadh', country: 'Saudi Arabia', tz: 'Asia/Riyadh', lat: 24.7, lng: 46.7 },
  { name: 'Jeddah', country: 'Saudi Arabia', tz: 'Asia/Riyadh', lat: 21.5, lng: 39.2 },
  { name: 'Kuwait City', country: 'Kuwait', tz: 'Asia/Kuwait', lat: 29.4, lng: 48.0 },
  { name: 'Muscat', country: 'Oman', tz: 'Asia/Muscat', lat: 23.6, lng: 58.4 },
  { name: 'Tehran', country: 'Iran', tz: 'Asia/Tehran', lat: 35.7, lng: 51.4 },
  { name: 'Karachi', country: 'Pakistan', tz: 'Asia/Karachi', lat: 24.9, lng: 67.0 },
  { name: 'Lahore', country: 'Pakistan', tz: 'Asia/Karachi', lat: 31.5, lng: 74.3 },
  { name: 'Islamabad', country: 'Pakistan', tz: 'Asia/Karachi', lat: 33.7, lng: 73.0 },
  { name: 'Delhi', country: 'India', tz: 'Asia/Kolkata', lat: 28.6, lng: 77.2 },
  { name: 'Mumbai', country: 'India', tz: 'Asia/Kolkata', lat: 19.1, lng: 72.9 },
  { name: 'Bengaluru', country: 'India', tz: 'Asia/Kolkata', lat: 13.0, lng: 77.6 },
  { name: 'Hyderabad', country: 'India', tz: 'Asia/Kolkata', lat: 17.4, lng: 78.5 },
  { name: 'Chennai', country: 'India', tz: 'Asia/Kolkata', lat: 13.1, lng: 80.3 },
  { name: 'Kolkata', country: 'India', tz: 'Asia/Kolkata', lat: 22.6, lng: 88.4 },
  { name: 'Pune', country: 'India', tz: 'Asia/Kolkata', lat: 18.5, lng: 73.9 },
  { name: 'Ahmedabad', country: 'India', tz: 'Asia/Kolkata', lat: 23.0, lng: 72.6 },
  { name: 'Jaipur', country: 'India', tz: 'Asia/Kolkata', lat: 26.9, lng: 75.8 },
  { name: 'Lucknow', country: 'India', tz: 'Asia/Kolkata', lat: 26.8, lng: 80.9 },
  { name: 'Chandigarh', country: 'India', tz: 'Asia/Kolkata', lat: 30.7, lng: 76.8 },
  { name: 'Kochi', country: 'India', tz: 'Asia/Kolkata', lat: 10.0, lng: 76.3 },
  { name: 'Dhaka', country: 'Bangladesh', tz: 'Asia/Dhaka', lat: 23.8, lng: 90.4 },
  { name: 'Kathmandu', country: 'Nepal', tz: 'Asia/Kathmandu', lat: 27.7, lng: 85.3 },
  { name: 'Colombo', country: 'Sri Lanka', tz: 'Asia/Colombo', lat: 6.9, lng: 79.9 },
  { name: 'Bangkok', country: 'Thailand', tz: 'Asia/Bangkok', lat: 13.8, lng: 100.5 },
  { name: 'Kuala Lumpur', country: 'Malaysia', tz: 'Asia/Kuala_Lumpur', lat: 3.1, lng: 101.7 },
  { name: 'Singapore', country: 'Singapore', tz: 'Asia/Singapore', lat: 1.3, lng: 103.8 },
  { name: 'Jakarta', country: 'Indonesia', tz: 'Asia/Jakarta', lat: -6.2, lng: 106.8 },
  { name: 'Manila', country: 'Philippines', tz: 'Asia/Manila', lat: 14.6, lng: 121.0 },
  { name: 'Ho Chi Minh City', country: 'Vietnam', tz: 'Asia/Ho_Chi_Minh', lat: 10.8, lng: 106.7 },
  { name: 'Hanoi', country: 'Vietnam', tz: 'Asia/Ho_Chi_Minh', lat: 21.0, lng: 105.8 },
  { name: 'Hong Kong', country: 'Hong Kong', tz: 'Asia/Hong_Kong', lat: 22.3, lng: 114.2 },
  { name: 'Shanghai', country: 'China', tz: 'Asia/Shanghai', lat: 31.2, lng: 121.5 },
  { name: 'Beijing', country: 'China', tz: 'Asia/Shanghai', lat: 39.9, lng: 116.4 },
  { name: 'Shenzhen', country: 'China', tz: 'Asia/Shanghai', lat: 22.5, lng: 114.1 },
  { name: 'Taipei', country: 'Taiwan', tz: 'Asia/Taipei', lat: 25.0, lng: 121.6 },
  { name: 'Seoul', country: 'South Korea', tz: 'Asia/Seoul', lat: 37.6, lng: 127.0 },
  { name: 'Tokyo', country: 'Japan', tz: 'Asia/Tokyo', lat: 35.7, lng: 139.7 },
  { name: 'Osaka', country: 'Japan', tz: 'Asia/Tokyo', lat: 34.7, lng: 135.5 },
  { name: 'Sydney', country: 'Australia', tz: 'Australia/Sydney', lat: -33.9, lng: 151.2 },
  { name: 'Melbourne', country: 'Australia', tz: 'Australia/Melbourne', lat: -37.8, lng: 145.0 },
  { name: 'Brisbane', country: 'Australia', tz: 'Australia/Brisbane', lat: -27.5, lng: 153.0 },
  { name: 'Perth', country: 'Australia', tz: 'Australia/Perth', lat: -32.0, lng: 115.9 },
  { name: 'Auckland', country: 'New Zealand', tz: 'Pacific/Auckland', lat: -36.8, lng: 174.8 },
  { name: 'Honolulu', country: 'United States', tz: 'Pacific/Honolulu', lat: 21.3, lng: -157.9 },
  {
    name: 'Los Angeles',
    country: 'United States',
    tz: 'America/Los_Angeles',
    lat: 34.1,
    lng: -118.2,
  },
  {
    name: 'San Francisco',
    country: 'United States',
    tz: 'America/Los_Angeles',
    lat: 37.8,
    lng: -122.4,
  },
  {
    name: 'San Diego',
    country: 'United States',
    tz: 'America/Los_Angeles',
    lat: 32.7,
    lng: -117.2,
  },
  { name: 'Seattle', country: 'United States', tz: 'America/Los_Angeles', lat: 47.6, lng: -122.3 },
  {
    name: 'Las Vegas',
    country: 'United States',
    tz: 'America/Los_Angeles',
    lat: 36.2,
    lng: -115.1,
  },
  { name: 'Phoenix', country: 'United States', tz: 'America/Phoenix', lat: 33.4, lng: -112.1 },
  { name: 'Denver', country: 'United States', tz: 'America/Denver', lat: 39.7, lng: -105.0 },
  { name: 'Dallas', country: 'United States', tz: 'America/Chicago', lat: 32.8, lng: -96.8 },
  { name: 'Houston', country: 'United States', tz: 'America/Chicago', lat: 29.8, lng: -95.4 },
  { name: 'Austin', country: 'United States', tz: 'America/Chicago', lat: 30.3, lng: -97.7 },
  { name: 'Chicago', country: 'United States', tz: 'America/Chicago', lat: 41.9, lng: -87.6 },
  { name: 'Minneapolis', country: 'United States', tz: 'America/Chicago', lat: 45.0, lng: -93.3 },
  { name: 'Atlanta', country: 'United States', tz: 'America/New_York', lat: 33.7, lng: -84.4 },
  { name: 'Miami', country: 'United States', tz: 'America/New_York', lat: 25.8, lng: -80.2 },
  {
    name: 'Washington, D.C.',
    country: 'United States',
    tz: 'America/New_York',
    lat: 38.9,
    lng: -77.0,
  },
  { name: 'Philadelphia', country: 'United States', tz: 'America/New_York', lat: 40.0, lng: -75.2 },
  { name: 'Boston', country: 'United States', tz: 'America/New_York', lat: 42.4, lng: -71.1 },
  { name: 'New York', country: 'United States', tz: 'America/New_York', lat: 40.7, lng: -74.0 },
  { name: 'Vancouver', country: 'Canada', tz: 'America/Vancouver', lat: 49.3, lng: -123.1 },
  { name: 'Calgary', country: 'Canada', tz: 'America/Edmonton', lat: 51.0, lng: -114.1 },
  { name: 'Toronto', country: 'Canada', tz: 'America/Toronto', lat: 43.7, lng: -79.4 },
  { name: 'Montreal', country: 'Canada', tz: 'America/Toronto', lat: 45.5, lng: -73.6 },
  { name: 'Mexico City', country: 'Mexico', tz: 'America/Mexico_City', lat: 19.4, lng: -99.1 },
  { name: 'Bogotá', country: 'Colombia', tz: 'America/Bogota', lat: 4.7, lng: -74.1 },
  { name: 'Lima', country: 'Peru', tz: 'America/Lima', lat: -12.0, lng: -77.0 },
  { name: 'Santiago', country: 'Chile', tz: 'America/Santiago', lat: -33.4, lng: -70.7 },
  {
    name: 'Buenos Aires',
    country: 'Argentina',
    tz: 'America/Argentina/Buenos_Aires',
    lat: -34.6,
    lng: -58.4,
  },
  { name: 'São Paulo', country: 'Brazil', tz: 'America/Sao_Paulo', lat: -23.6, lng: -46.6 },
  { name: 'Rio de Janeiro', country: 'Brazil', tz: 'America/Sao_Paulo', lat: -22.9, lng: -43.2 },
];

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Cities whose name or country starts a word with the query, best first. */
export function searchCities(query: string, limit = 8): City[] {
  const q = fold(query.trim());
  if (!q) return [];
  const starts = (s: string) =>
    fold(s)
      .split(/[\s,.-]+/)
      .some((w) => w.startsWith(q));
  const score = (c: City) =>
    fold(c.name).startsWith(q) ? 0 : starts(c.name) ? 1 : starts(c.country) ? 2 : 3;
  return CITIES.map((c) => ({ c, s: score(c) }))
    .filter((x) => x.s < 3)
    .sort((a, b) => a.s - b.s || a.c.name.localeCompare(b.c.name))
    .slice(0, limit)
    .map((x) => x.c);
}

export const cityByName = (name: string | null | undefined) =>
  name ? CITIES.find((c) => c.name === name) : undefined;
