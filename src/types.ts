export type Gathering = { id: string; title: string; titleHu: string; date: string; time: string; timeHu: string; venue: string; venueHu: string; published: boolean };
export type Adventure = {
  id: string; event: string; title: string; system: string; intro: string; details: string;
  gm: string; level: string; capacity: number; position: number; free: number; art: string; image: string;
  titleHu: string; systemHu: string; introHu: string; detailsHu: string; levelHu: string;
  keywords: string; keywordsHu: string;
};
export type Booking = { id: string; event: string; table: string; nickname: string; realName: string; email: string };
export type PublicAdventure = Adventure & { nicknames: string[] };
type Welcome = { welcome: string; welcomeHu: string; facebook: string; demo: boolean };
export type PublicState = Welcome & { event: Gathering | null; tables: PublicAdventure[] };
export type StaffState = Welcome & { events: Gathering[]; tables: Adventure[]; bookings: Booking[] };

export class RequestError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) { super(message); this.status = status; this.code = code; }
}

export async function api<T>(path: string, options: RequestInit = {}, token = ''): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', token);
  if (typeof options.body === 'string') headers.set('Content-Type', 'application/json');
  let response: Response;
  try { response = await fetch(path, { ...options, headers }); }
  catch { throw new RequestError('The tavern is a little out of reach. Check your connection and try again.', 0); }
  if (!response.headers.get('Content-Type')?.includes('application/json')) {
    throw new RequestError('The server returned an unexpected response. Please try again or contact the hosts.', response.status);
  }
  const data = await response.json();
  if (!response.ok) throw new RequestError(data.message || 'Something went wrong. Please try again.', response.status, data.data?.reservation?.code);
  return data as T;
}

export function dateLabel(date: string, short = false, locale = 'en') {
  return new Intl.DateTimeFormat(locale, { weekday: short ? undefined : 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(`${date}T12:00:00`));
}
