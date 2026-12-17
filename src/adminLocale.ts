import { RequestError } from './types';
import type { Locale } from './locale';

const hu: Record<string, string> = {
  'Public board': 'Nyilvános oldal', 'Sign out': 'Kijelentkezés', 'The stories start here.': 'Itt kezdődnek a történetek.',
  'STAFF ENTRANCE': 'SZERVEZŐI BEJÁRAT', 'Behind the bar.': 'A pult mögött.',
  'A little preparation. A lot of adventure.': 'Egy kis előkészület. Rengeteg kaland.',
  'Sign in to get the next gathering ready.': 'Jelentkezz be a következő találkozó előkészítéséhez.',
  'Username': 'Felhasználónév', 'Password': 'Jelszó', 'Opening the door…': 'Ajtónyitás…', 'Enter the staff room': 'Belépés a szervezői felületre',
  'For invited admins and GMs only. Need access? Ask your event host. There is no public registration.': 'Csak meghívott szervezők és mesélők számára. Hozzáférésért keresd a találkozó szervezőjét. Nyilvános regisztráció nincs.',
  'Back to the quest board': 'Vissza a küldetéstáblához', "THE INNKEEPER'S DESK": 'A FOGADÓS ASZTALA',
  'Make room for adventure.': 'Készíts helyet a kalandnak.', 'Trusted staff': 'Szervező',
  'Synthetic demo · All hosts, attendees, and events are fictional. Demo login: innkeeper / DemoOnly!Tavern2027.': 'Kitalált bemutató · Minden szervező, résztvevő és esemény fiktív. Bemutató belépés: innkeeper / DemoOnly!Tavern2027.',
  'Try again': 'Újrapróbálom', 'Opening the ledger…': 'A nyilvántartás megnyitása…', 'Staff sections': 'Szervezői menüpontok',
  'Gatherings & rosters': 'Találkozók és névsorok', 'Welcome board': 'Üdvözlő oldal',
  'The gathering ledger': 'Találkozók nyilvántartása', 'New gathering': 'Új találkozó',
  'Public now': 'Nyilvános', 'Staff only': 'Csak szervezőknek',
  "Only one gathering can be public. Publishing another keeps this one's tables and rosters safely in the ledger.": 'Egyszerre csak egy találkozó lehet nyilvános. Egy másik közzétételekor az itteni asztalok és névsorok megmaradnak a nyilvántartásban.',
  'Selected gathering': 'Kiválasztott találkozó', 'Tables & guest lists': 'Asztalok és vendéglisták',
  'Guest contact details are private to staff. Cancelling removes the reservation and immediately frees the seat.': 'A vendégek elérhetőségeit csak a szervezők látják. Lemondáskor a foglalás törlődik, és a hely azonnal felszabadul.',
  'Add an adventure': 'Kaland hozzáadása', 'Add adventure': 'Kaland hozzáadása', 'reservations': 'foglalás', 'A good story takes a good host.': 'Egy jó történethez jó házigazda kell.',
  'The welcome board': 'Az üdvözlő oldal', 'English is optional. When it is missing, guests see the Hungarian message.': 'Az angol szöveg nem kötelező. Ha hiányzik, a vendégek a magyar szöveget látják.',
  'Welcome message (Hungarian)': 'Üdvözlő üzenet (magyar)', 'Welcome message (English, optional)': 'Üdvözlő üzenet (angol, nem kötelező)',
  'Facebook event link (optional)': 'Facebook-esemény linkje (nem kötelező)', 'Save welcome board': 'Üdvözlő oldal mentése',
  'FORMATTED PREVIEW · HUNGARIAN': 'FORMÁZOTT ELŐNÉZET · MAGYAR', 'FORMATTED PREVIEW · ENGLISH': 'FORMÁZOTT ELŐNÉZET · ANGOL',
  'Gathering details': 'A találkozó adatai', 'A new chapter': 'Új fejezet',
  'English is optional. Guests see Hungarian when an English field is blank. Existing English-only copy is still used when Hungarian is missing.': 'Az angol szöveg nem kötelező. Az üres angol mezők helyett a magyar szöveg jelenik meg. Ha nincs magyar szöveg, a meglévő angol változat látható.',
  'Date': 'Dátum', 'Gathering name (Hungarian)': 'Találkozó neve (magyar)', 'Gathering name (English, optional)': 'Találkozó neve (angol, nem kötelező)',
  'Time (Hungarian)': 'Időpont (magyar)', 'Time (English, optional)': 'Időpont (angol, nem kötelező)',
  'Venue (Hungarian)': 'Helyszín (magyar)', 'Venue (English, optional)': 'Helyszín (angol, nem kötelező)',
  'Edit details': 'Adatok szerkesztése', 'Save details': 'Adatok mentése', 'Create draft': 'Piszkozat létrehozása', 'Unpublish': 'Elrejtés', 'Publish gathering': 'Találkozó közzététele',
  'Hide this gathering from guests? Existing reservations are kept.': 'Elrejted ezt a találkozót a vendégek elől? A meglévő foglalások megmaradnak.',
  'Publish the saved gathering and its tables? Any current public gathering becomes staff-only. Save any edited details first.': 'Közzéteszed a mentett találkozót és asztalait? A jelenleg nyilvános találkozó csak a szervezők számára marad látható. Előbb mentsd a módosításokat.',
  'Confirm unpublish': 'Elrejtés megerősítése', 'Confirm publish': 'Közzététel megerősítése', 'Never mind': 'Mégsem',
  'GM': 'Mesélő', 'free': 'szabad', 'Edit adventure': 'Kaland szerkesztése', 'Private roster': 'Bizalmas névsor',
  'A fresh party is waiting to happen. No reservations yet.': 'Egy új csapat még összeállásra vár. Egyelőre nincs foglalás.',
  'Free this seat?': 'Felszabadítod ezt a helyet?', 'Yes, cancel': 'Igen, lemondom', 'Keep': 'Megtartom', 'Cancel seat': 'Foglalás lemondása',
  'Adventure title (Hungarian)': 'Kaland címe (magyar)', 'Adventure title (English, optional)': 'Kaland címe (angol, nem kötelező)',
  'Game system / type (Hungarian)': 'Játékrendszer / típus (magyar)', 'Game system / type (English, optional)': 'Játékrendszer / típus (angol, nem kötelező)',
  'Short introduction (Hungarian)': 'Rövid ismertető (magyar)', 'Short introduction (English, optional)': 'Rövid ismertető (angol, nem kötelező)',
  'Level & experience (Hungarian)': 'Szint és tapasztalat (magyar)', 'Level & experience (English, optional)': 'Szint és tapasztalat (angol, nem kötelező)',
  'Keywords (Hungarian, optional)': 'Kulcsszavak (magyar, nem kötelező)', 'Keywords (English, optional)': 'Kulcsszavak (angol, nem kötelező)',
  'Separate keywords with commas. They appear on the public adventure card.': 'A kulcsszavakat vesszővel válaszd el. A nyilvános kalandkártyán jelennek meg.',
  'GM name': 'Mesélő neve', 'Seats (1–20)': 'Helyek száma (1–20)', 'Board order (0–99)': 'Sorrend a táblán (0–99)',
  'Expanded adventure details (Hungarian)': 'Kaland részletes leírása (magyar)', 'Expanded adventure details (English, optional)': 'Kaland részletes leírása (angol, nem kötelező)',
  'House illustration': 'Beépített illusztráció', 'The whispering woods': 'A suttogó erdő', 'The peculiar moon': 'A különös hold', "The dragon's supper": 'A sárkány vacsorája',
  'The salt & stars': 'Só és csillagok', 'The old watchtower': 'Az öreg őrtorony',
  'Or upload an illustration (JPEG, PNG, WebP · 5 MB max)': 'Vagy tölts fel illusztrációt (JPEG, PNG, WebP · legfeljebb 5 MB)',
  'Remove uploaded image and use the house illustration': 'Feltöltött kép eltávolítása és beépített illusztráció használata',
  'Uploaded images stay private until their gathering is published. Only upload images you have permission to use.': 'A feltöltött képek a találkozó közzétételéig nem nyilvánosak. Csak olyan képet tölts fel, amelynek használatára jogosult vagy.',
  'Save adventure': 'Kaland mentése', 'Changes saved.': 'Módosítások mentve.',
  'Welcome board updated.': 'Az üdvözlő oldal frissült.', 'Gathering published. The previous gathering is now staff-only.': 'A találkozó nyilvános. Az előző találkozó már csak a szervezők számára látható.',
  'Gathering is now staff-only.': 'A találkozó már csak a szervezők számára látható.', 'Reservation cancelled. The seat is available again.': 'A foglalást lemondtad. A hely ismét szabad.',
  'Your change was saved, but the ledger could not be refreshed. Reload before making further changes.': 'A módosítást mentettük, de a nyilvántartást nem sikerült frissíteni. További módosítás előtt töltsd újra az oldalt.',
  'Please check this field.': 'Ellenőrizd ezt a mezőt.',
  'Please check the required fields and their lengths.': 'Ellenőrizd a kötelező mezőket és a megadott adatok hosszát.',
  'Use an HTTPS Facebook event link.': 'HTTPS-protokollú Facebook-eseménylinket adj meg.',
  'Choose a valid event date.': 'Adj meg érvényes dátumot.', 'Add at least one table before publishing.': 'Közzététel előtt adj hozzá legalább egy asztalt.',
  'Capacity must be 1–20 and order must be 0–99.': 'A férőhelyek száma 1–20, a sorrend 0–99 között lehet.',
  'Capacity cannot be lower than the number of booked seats.': 'A férőhelyek száma nem lehet kevesebb a foglalt helyek számánál.',
  'This item no longer exists.': 'Ez az elem már nem létezik.',
};

export function adminText(locale: Locale, text: string) {
  return locale === 'hu' ? hu[text] || text : text;
}

export function adminError(locale: Locale, error: unknown, login = false) {
  const isHu = locale === 'hu';
  if (!(error instanceof RequestError)) return isHu ? 'Váratlan hiba történt. Próbáld újra.' : 'Something went wrong. Please try again.';
  if (error.status === 0) return isHu ? 'Nem sikerült kapcsolódni. Ellenőrizd az internetkapcsolatot, majd próbáld újra.' : 'Could not connect. Check your connection and try again.';
  if (login && (error.status === 400 || error.status === 401)) return isHu ? 'Sikertelen bejelentkezés. Ellenőrizd a felhasználónevet és a jelszót.' : 'Sign-in failed. Check your username and password.';
  if (error.message.startsWith('Provide ') && error.message.endsWith(' in English or Hungarian.')) return isHu ? 'A kötelező mezőket magyarul vagy angolul add meg.' : error.message;
  if (hu[error.message]) return adminText(locale, error.message);
  if (error.status === 401 || error.status === 403) return isHu ? 'A munkamenet lejárt, vagy nincs jogosultságod. Jelentkezz be újra.' : 'Your session expired or access was denied. Sign in again.';
  if (error.status === 429) return isHu ? 'Túl sok próbálkozás. Várj egy kicsit, majd próbáld újra.' : 'Too many attempts. Wait a little and try again.';
  if (error.status === 400 || error.status === 413) return isHu ? 'Ellenőrizd a mezőket és a feltöltött fájlt, majd próbáld újra.' : 'Check the fields and uploaded file, then try again.';
  return isHu ? 'A kérés nem sikerült. Próbáld újra.' : 'The request failed. Please try again.';
}
