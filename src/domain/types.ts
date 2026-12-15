export type AllergenId = 'glutine'|'crostacei'|'uova'|'pesce'|'arachidi'|'soia'|'latte'
  |'frutta_guscio'|'sedano'|'senape'|'sesamo'|'solfiti'|'lupini'|'molluschi';
export type Tag = 'vegetariano'|'vegano'|'leggero'|'piccante'|'bambini';
export type Course = 'antipasto'|'primo'|'secondo'|'contorno'|'dolce'|'bibita'|'vino';
export type WineType = 'rosso'|'bianco'|'bollicine'|'rosato'|'dolce';
export interface MediaRef { kind: 'image'|'video'; src: string }   // src: URL http(s) oppure "idb:<id>"
export interface Category { id: string; name: string; course: Course; order: number; hidden: boolean }
export interface WineInfo { type: WineType; glassPrice: number|null; bottlePrice: number|null; winery: string; region: string; vintage: number|null }
/** `sideId`: il piatto consigliato della portata successiva (antipasto→primo, primo→secondo, secondo→contorno). */
export interface Pairing { wineId: string|null; sideId: string|null; reason: string; /** Altri vini che stanno bene con il piatto, oltre a `wineId`. */ altWineIds?: string[]; /** Perché stanno bene i vini insieme: si mostra quando i vini consigliati sono più d'uno. */ winesReason?: string }
export interface Dish {
  id: string; categoryId: string; name: string; shortDescription: string; longDescription: string;
  price: number|null;            // null solo per i vini (usano WineInfo)
  media: MediaRef[]; allergens: AllergenId[]|null; tags: Tag[];
  available: boolean; pushed: boolean; dailySpecial: boolean; order: number;
  pairing: Pairing|null; wine: WineInfo|null;
}
export interface Offer { id: string; title: string; description: string; price: number; dishIds: string[]; active: boolean }
/** Informazioni pratiche mostrate nella home: ogni voce è facoltativa. */
export interface VenueInfo { address?: string; phone?: string; /** Una riga per fascia (es. «Lun–Ven 12–15»). */ hours?: string; wifiName?: string; wifiPassword?: string }
export interface Identity { name: string; logo: MediaRef|null; accent: string; /** Etichetta dei piatti consigliati (predefinita: «Consigliato dallo chef»). */ pushedLabel?: string; info?: VenueInfo }
export interface MenuState { schemaVersion: 1; seedVersion?: number; identity: Identity; categories: Category[]; dishes: Dish[]; offers: Offer[] }
export interface Filters {
  glutenFree: boolean; lactoseFree: boolean; vegetarian: boolean; vegan: boolean;
  /** Allergeni da evitare: restano solo i piatti che non li contengono (e con allergeni dichiarati). */
  avoid?: AllergenId[];
}
