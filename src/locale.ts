import { RequestError } from './types';
import { useState } from 'react';

export type Locale = 'hu' | 'en';
export const localeKey = 'tavern-language';

export function useLanguage() {
  const [locale, setLocale] = useState<Locale>(() => {
    try { return localStorage.getItem(localeKey) === 'en' ? 'en' : 'hu'; } catch { return 'hu'; }
  });
  function chooseLanguage(next: Locale) {
    setLocale(next);
    try { localStorage.setItem(localeKey, next); } catch { /* The current page still switches without storage. */ }
  }
  return { locale, chooseLanguage };
}

export function authored(locale: Locale, en = '', hu = '') {
  return locale === 'hu' ? hu || en : en || hu;
}

export const copy = {
  hu: {
    title: 'The Rolling Tavern · Találd meg a következő kalandod',
    home: 'The Rolling Tavern – kezdőlap',
    language: 'Nyelv', skip: 'Ugrás a kalandokhoz', nav: 'Fő navigáció',
    demo: 'Ez egy kitalált bemutató. Az események és a foglalások nem valódiak.', staffDemo: 'Nézz be a szervezői felületre',
    how: 'Hogyan működik?', findSeat: 'Helyet foglalok', guild: 'A HELYI KALANDORCÉH',
    heroFirst: 'Ma még idegenek.', heroSecond: 'Estére már ', heroEm: 'egy csapat.',
    heroCopy: 'Egy este. Néhány dobókocka.', heroCopyEnd: 'És egy történet, amiben elmerülhetsz.',
    findAdventure: 'Találd meg a következő kalandod', heroNote: 'Minden kalandornak jut hely az asztalnál.',
    artAlt: 'Hívogató, lámpafényes fogadó fenyők és lankás dombok között',
    stamp: 'AMIT ITT TALÁLSZ:', company: 'JÓ TÁRSASÁG', artCaption: 'A KALAND AZ ASZTALNÁL KEZDŐDIK',
    step1: 'Válassz kalandot', step1Note: 'Nagy kaland. Egyetlen este.',
    step2: 'Foglalj helyet', step2Note: 'Nem kell regisztrálnod.',
    step3: 'Ismerd meg a csapatod', step3Note: 'Új arcok, ismerős kockák.',
    board: 'KÜLDETÉSTÁBLA', next: 'A következő találkozó', together: 'Együtt jobb kalandozni',
    retry: 'Újrapróbálom', loading: 'Előkészítjük a dobókockákat…', facebook: 'Találkozzunk a Facebookon',
    total: (n: number) => n ? `${n} szabad hely` : 'Nincs szabad hely',
    choose: 'Válassz történetet', adventures: (n: number) => `${n} egyalkalmas kaland · Egy felejthetetlen este`,
    refreshError: 'Nem sikerült frissíteni a szabad helyek számát.', refresh: 'Frissítés',
    noTables: 'A mesélők még csiszolják a kalandokat. Nézz vissza hamarosan!',
    firstTime: 'Először dobsz kockát?', newcomer: 'Pont téged vártunk! A mesélők karaktereket hoznak, elmagyarázzák a szabályokat, és gondoskodnak róla, hogy mindenki szóhoz jusson.',
    emptyTitle: 'Hamarosan új fejezet kezdődik.', empty: 'A szervezők már tervezik a következő találkozót. Nézz vissza új kalandokért és szabad helyekért!',
    table: 'ASZTAL', gm: 'MESÉLŐD', complete: 'Teljes a csapat',
    keywords: 'Kulcsszavak', registration: 'Jelentkezés és játékosok',
    free: (n: number, capacity: number) => `${capacity} helyből ${n} szabad`,
    allWelcome: 'Minden kalandort szívesen látunk', details: 'A kaland részletei', saved: 'Hely lefoglalva',
    full: 'Betelt az asztal', saveSeat: 'Helyet foglalok', noDetails: 'A részleteket a mesélő ismerteti az asztalnál.',
    party: 'Kik ülnek az asztalnál?', noNicknames: 'Még nincs nyilvános becenév.',
    formTitle: 'Egy hely a csapatban', closeForm: 'Foglalási űrlap bezárása',
    privacy: 'Csak a legfontosabbakat kérjük. A valódi nevedet és az e-mail-címedet csak a szervezők látják.',
    nickname: 'Becenév', nicknamePlaceholder: 'Hogyan szólítsanak a többiek?',
    nicknameHelp: 'A beceneved nyilvánosan megjelenik az asztal játékosainál. Olyan nevet válassz, amit szívesen megosztasz.',
    realName: 'Valódi név (nem kötelező)', email: 'E-mail-cím', emailPlaceholder: 'te@pelda.hu',
    formHelp: 'Találkozónként egy asztalhoz foglalhatsz. Nem küldünk e-mailt.',
    cancelReservation: 'Foglalás lemondása', cancellationEmail: 'A foglaláskor megadott e-mail-cím',
    confirmCancellation: 'Lemondás megerősítése', cancelling: 'Lemondás folyamatban…',
    cancelled: 'A foglalást lemondtad. A hely ismét szabad.', bookingNotFound: 'Ehhez az e-mail-címhez nincs aktív foglalás ennél az asztalnál.',
    saving: 'Foglalás folyamatban…', submit: 'Ott leszek!', confirmed: (name: string) => `Várunk, ${name}!`,
    confirmation: (name: string) => `Sikeresen foglaltál helyet ehhez a kalandhoz: ${name}. Jegyezd fel a fenti időpontot és helyszínt – nem küldünk visszaigazoló e-mailt. Találkozunk az asztalnál!`,
    tagline: 'Jó társaság. Remek történetek. Egy hely az asztalnál.', staff: 'Szervezői felület',
    independent: 'Független közösségi találkozó. Nem áll kapcsolatban a Wizards of the Coasttal.',
    network: 'Nem sikerült elérni a fogadót. Ellenőrizd a kapcsolatot, és próbáld újra.',
    unexpected: 'Váratlan hiba történt. Próbáld újra, vagy keresd a szervezőket.',
    unavailable: 'Erre a kalandra már nem lehet helyet foglalni.', limited: 'Túl sok próbálkozás. Várj egy kicsit, majd próbáld újra.',
    invalid_fields: 'Ellenőrizd a kötelező mezőket és a megadott adatok hosszát.',
    invalid_email: 'Adj meg egy érvényes e-mail-címet.', public_nickname: 'Válassz olyan becenevet, amely nem tartalmaz e-mail-címet.',
    duplicate: 'Ezzel az e-mail-címmel már foglaltak helyet erre a találkozóra. Asztalváltáshoz először mondd le a meglévő foglalást.',
    fullError: 'Ez az asztal épp betelt. Válassz egy másik kalandot!',
  },
  en: {
    title: 'The Rolling Tavern · Find your next adventure',
    home: 'The Rolling Tavern home',
    language: 'Language', skip: 'Skip to adventures', nav: 'Main navigation',
    demo: 'A little make-believe: this is a synthetic demo. No real events or reservations.', staffDemo: 'Explore the staff room',
    how: 'How it works', findSeat: 'Find a seat', guild: 'YOUR LOCAL ADVENTURING GUILD',
    heroFirst: 'Strangers today.', heroSecond: 'A party ', heroEm: 'by tonight.',
    heroCopy: 'One evening. A handful of dice.', heroCopyEnd: 'A whole new story to get lost in.',
    findAdventure: 'Find your next adventure', heroNote: 'A table for every kind of adventurer.',
    artAlt: 'An inviting lantern-lit tavern nestled among pine trees and rolling hills',
    stamp: 'EST. FOR', company: 'GOOD COMPANY', artCaption: 'THE ADVENTURE BEGINS AT THE TABLE',
    step1: 'Pick a one-shot', step1Note: 'Big adventures. One evening.',
    step2: 'Save your seat', step2Note: 'No account. No fuss.',
    step3: 'Meet your party', step3Note: 'New faces, familiar dice.',
    board: 'THE QUEST BOARD', next: 'Your next gathering', together: 'Adventure is better together',
    retry: 'Try again', loading: 'Setting out the dice…', facebook: 'Meet us on Facebook',
    total: (n: number) => n ? `${n} ${n === 1 ? 'seat' : 'seats'} waiting` : 'No seats left',
    choose: 'Choose your story', adventures: (n: number) => `${n} ${n === 1 ? 'one-shot' : 'one-shots'} · One unforgettable evening`,
    refreshError: 'Availability could not be refreshed.', refresh: 'Refresh',
    noTables: 'The GMs are putting the finishing touches on their adventures. Check back soon.',
    firstTime: 'First time rolling the dice?', newcomer: "You're exactly who we hoped would come. Our GMs bring the characters, explain the rules, and make sure everyone has a moment to shine.",
    emptyTitle: 'The next chapter is on its way.', empty: 'Our hosts are planning the next gathering. Come back soon for fresh adventures and open seats.',
    table: 'TABLE', gm: 'YOUR GM', complete: 'Party complete',
    keywords: 'Keywords', registration: 'Registration & players',
    free: (n: number, capacity: number) => `${n} of ${capacity} ${capacity === 1 ? 'seat' : 'seats'} free`,
    allWelcome: 'All adventurers welcome', details: 'The finer details', saved: 'Seat saved',
    full: 'Table full', saveSeat: 'Save my seat', noDetails: 'Your GM will share the details at the table.',
    party: "Who's at the table", noNicknames: 'No public nicknames yet.',
    formTitle: 'A place in the party', closeForm: 'Close reservation form',
    privacy: 'Just the essentials. Your real name and email stay with the hosts, never on the quest board.',
    nickname: 'Nickname', nicknamePlaceholder: 'What should your party call you?',
    nicknameHelp: 'Your nickname will be visible in the public player list. Choose a name you’re comfortable sharing.',
    realName: 'Real name (optional)', email: 'Email', emailPlaceholder: 'you@example.com',
    formHelp: 'One table per person per gathering. No emails are sent.',
    cancelReservation: 'Cancel a reservation', cancellationEmail: 'Email used to book',
    confirmCancellation: 'Confirm cancellation', cancelling: 'Cancelling…',
    cancelled: 'Reservation cancelled. The seat is available again.', bookingNotFound: 'No active reservation at this table matches that email.',
    saving: 'Saving your seat…', submit: 'Count me in', confirmed: (name: string) => `You're in, ${name}!`,
    confirmation: (name: string) => `Your seat at ${name} is saved. Note the date and venue above — no confirmation email will follow. See you at the table!`,
    tagline: 'Good company. Great stories. A place at the table.', staff: 'Behind the bar',
    independent: 'Independent community meetup. Not affiliated with Wizards of the Coast.',
    network: 'The tavern is a little out of reach. Check your connection and try again.',
    unexpected: 'Something went wrong. Please try again or contact the hosts.',
    unavailable: 'This adventure is not open for reservations.', limited: 'Too many attempts. Wait a little and try again.',
    invalid_fields: 'Please check the required fields and their lengths.',
    invalid_email: 'Please enter a valid email address.', public_nickname: 'Choose a public nickname without an email address.',
    duplicate: 'That email already has a seat at this gathering. Cancel the existing reservation before switching tables.',
    fullError: 'This table just filled up. Please choose another adventure.',
  },
};

export function publicError(error: unknown, locale: Locale) {
  const t = copy[locale];
  if (!(error instanceof RequestError)) return t.unexpected;
  switch (error.code) {
    case 'booking_not_found': return t.bookingNotFound;
    case 'duplicate': return t.duplicate;
    case 'full': return t.fullError;
    case 'invalid_email': return t.invalid_email;
    case 'invalid_fields': return t.invalid_fields;
    case 'public_nickname': return t.public_nickname;
  }
  switch (error.status) {
    case 0: return t.network;
    case 400: case 413: return t.invalid_fields;
    case 404: return t.unavailable;
    case 429: return t.limited;
    default: return t.unexpected;
  }
}
