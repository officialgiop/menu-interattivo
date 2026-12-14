# Menu interattivo — Piano di implementazione del prototipo

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prototipo dimostrativo di un menu digitale per ristoranti: menu cliente immersivo con assistente, pannello ristoratore (Servizio + Configurazione) e pagina demo affiancata, tutto nel browser senza server.

**Architecture:** App web a pagina singola con tre strati separati: (a) archivio dati locale (`localStorage` + IndexedDB per i media, sincronizzato tra schede con `BroadcastChannel`); (b) logica pura di dominio e assistente (filtri, percorso guidato, domanda libera, suggerimenti), testata con Vitest; (c) schermate React. Rotte con `HashRouter` (`#/`, `#/admin`, `#/demo`) per funzionare su qualunque hosting statico; la demo affianca due `<iframe>` delle altre due rotte.

**Tech Stack:** Node 26, Vite 6, React 19, TypeScript 5 (strict), react-router-dom 7, Vitest + @testing-library/react + jsdom, fake-indexeddb (solo test), idb-keyval (IndexedDB). Nessuna libreria UI: CSS puro con variabili. Font Google: Cormorant Garamond + Inter.

**Spec:** `docs/superpowers/specs/2026-12-14-menu-interattivo-design.md`

## Global Constraints

- Tutti i testi dell'interfaccia sono in **italiano**.
- Menu cliente e pannello Servizio progettati per **375–430 px** di larghezza; Configurazione per il computer ma usabile da telefono.
- **Tema cliente scuro** (sfondo `#0f0d0b`, testo `#f5efe6`, accento oro `#e3b873` sovrascrivibile da `identity.accent`); titoli in Cormorant Garamond, testi in Inter. Transizioni ≤ 300 ms, nessuna animazione decorativa.
- **Allergeni:** i 14 del Reg. UE 1169/2011. Un piatto con `allergens === null` (non dichiarati) **non si può salvare**; `[]` significa "Nessuno". Ovunque si mostrano allergeni compare il testo esatto: `Per allergie chiedi conferma al personale`.
- L'assistente (percorso, domanda libera, suggerimenti) **non cita mai** piatti non presenti o non disponibili, e non deduce mai allergeni.
- Suggerimenti spontanei: **massimo 3 per sessione**, almeno **60 000 ms** tra due, mai entro **3 000 ms** da uno scorrimento, la nota svanisce dopo **6 000 ms**.
- Nessuna ordinazione o pagamento: "Il mio ordine" mostra il testo esatto `Mostra questa lista al cameriere`.
- Prezzi in euro, formato italiano (`18 €`, `12,50 €`); l'input accetta sia virgola sia punto.

## Review Focus

1. **Piatto senza foto** (es. piatto del giorno creato al volo senza scattarla): la slide immersiva mostra uno sfondo sfumato con il nome, mai un'immagine rotta. → test in Task 8.
2. **Video che non si carica** (offline, link morto): si passa alla prima foto del piatto o allo sfondo sfumato. → test in Task 8.
3. **Categoria svuotata** da esauriti o filtri: messaggio gentile, non schermata vuota. → test in Task 4 (selettore) e Task 8 (UI).
4. **Piatto in "Il mio ordine" diventato esaurito o eliminato:** resta in lista marcato "Non più disponibile" ed è escluso dal totale. → test in Task 7.
5. **Prezzo inserito come `12,50`, `12.5`, `abc` o vuoto:** i primi due diventano `12.5`, gli altri sono rifiutati con messaggio. → test in Task 1.

---

## Struttura dei file

```
index.html, package.json, vite.config.ts, tsconfig.json, .gitignore
src/
  main.tsx                     # monta <App/>
  App.tsx                      # HashRouter: / → ClientApp, /admin → AdminApp, /demo → DemoPage
  styles/theme.css             # variabili, font, reset
  domain/
    types.ts                   # tutti i tipi di dati
    allergens.ts               # elenco 14 allergeni (id, etichetta, icona)
    validation.ts              # validateDish, parsePrice
    selectors.ts               # filtri, ordinamenti, piatti visibili
    format.ts                  # formatPrice
  data/seed.ts                 # Osteria del Borgo
  store/
    menuStore.ts               # archivio + sincronizzazione
    media.ts                   # IndexedDB per foto/video caricati
    useMenu.ts                 # hook React
    orderStore.ts              # "Il mio ordine" (per dispositivo)
  assistant/
    path.ts                    # percorso guidato
    freeQuestion.ts            # domanda libera simulata
    nudges.ts                  # regole suggerimenti spontanei
  client/                      # schermate cliente
    ClientApp.tsx, Welcome.tsx, ImmersiveView.tsx, DishSlide.tsx, MediaView.tsx,
    IndexSheet.tsx, DishDetailsSheet.tsx, WineSheet.tsx, FilterChips.tsx,
    OrderSheet.tsx, AssistantSheet.tsx, NudgeToast.tsx, Sheet.tsx
  admin/
    AdminApp.tsx, ServicePanel.tsx, DailySpecialForm.tsx, AllergenPicker.tsx,
    PriceEditor.tsx, ConfigPanel.tsx, CategoriesEditor.tsx, DishEditor.tsx,
    OffersEditor.tsx, IdentityEditor.tsx
  demo/DemoPage.tsx
tests/                         # stessi nomi dei moduli, *.test.ts(x)
```

---

### Task 1: Progetto, tipi, allergeni, validazione

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `.gitignore`, `src/main.tsx`, `src/App.tsx` (rotte vuote con segnaposto), `src/styles/theme.css`, `src/domain/types.ts`, `src/domain/allergens.ts`, `src/domain/validation.ts`, `src/domain/format.ts`
- Test: `tests/domain/validation.test.ts`, `tests/domain/format.test.ts`

**Interfaces:**
- Produces (in `types.ts`):
```ts
export type AllergenId = 'glutine'|'crostacei'|'uova'|'pesce'|'arachidi'|'soia'|'latte'
  |'frutta_guscio'|'sedano'|'senape'|'sesamo'|'solfiti'|'lupini'|'molluschi';
export type Tag = 'vegetariano'|'vegano'|'leggero'|'piccante'|'bambini';
export type Course = 'antipasto'|'primo'|'secondo'|'contorno'|'dolce'|'bibita'|'vino';
export type WineType = 'rosso'|'bianco'|'bollicine'|'rosato'|'dolce';
export interface MediaRef { kind: 'image'|'video'; src: string }   // src: URL http(s) oppure "idb:<id>"
export interface Category { id: string; name: string; course: Course; order: number; hidden: boolean }
export interface WineInfo { type: WineType; glassPrice: number|null; bottlePrice: number|null; winery: string; region: string; vintage: number|null }
export interface Pairing { wineId: string|null; sideId: string|null; reason: string }
export interface Dish {
  id: string; categoryId: string; name: string; shortDescription: string; longDescription: string;
  price: number|null;            // null solo per i vini (usano WineInfo)
  media: MediaRef[]; allergens: AllergenId[]|null; tags: Tag[];
  available: boolean; pushed: boolean; dailySpecial: boolean; order: number;
  pairing: Pairing|null; wine: WineInfo|null;
}
export interface Offer { id: string; title: string; description: string; price: number; dishIds: string[]; active: boolean }
export interface Identity { name: string; logo: MediaRef|null; accent: string }
export interface MenuState { schemaVersion: 1; identity: Identity; categories: Category[]; dishes: Dish[]; offers: Offer[] }
export interface Filters { glutenFree: boolean; lactoseFree: boolean; vegetarian: boolean; vegan: boolean }
```
- Produces: `ALLERGENS: { id: AllergenId; label: string; icon: string }[]` (14 voci, etichette italiane, icona = emoji o carattere); `ALLERGEN_DISCLAIMER = 'Per allergie chiedi conferma al personale'`.
- Produces: `parsePrice(input: string): number|null`; `validateDish(d: Dish): string[]` (elenco di messaggi d'errore in italiano, vuoto = valido); `formatPrice(n: number): string`; `dishPrice(d: Dish): number|null` (per i vini: `glassPrice ?? bottlePrice`).

- [ ] **Step 1: Inizializza git e il progetto.** `git init`, crea il progetto Vite React-TS a mano o con `npm create vite@latest . -- --template react-ts`, aggiungi le dipendenze dello stack, script `dev`, `build`, `test` (`vitest run`), `typecheck` (`tsc --noEmit`). `.gitignore` con `node_modules`, `dist`, `.superpowers/`. Vitest con ambiente `jsdom`.
- [ ] **Step 2: Scrivi i test che falliscono**

```ts
// tests/domain/validation.test.ts
test('parsePrice accetta virgola e punto', () => {
  expect(parsePrice('12,50')).toBe(12.5); expect(parsePrice('12.5')).toBe(12.5); expect(parsePrice(' 18 ')).toBe(18);
});
test('parsePrice rifiuta testo, vuoto e negativi', () => {
  expect(parsePrice('abc')).toBeNull(); expect(parsePrice('')).toBeNull(); expect(parsePrice('-3')).toBeNull();
});
test('allergeni non dichiarati bloccano il salvataggio', () => {
  expect(validateDish({ ...baseDish, allergens: null })).toContain('Dichiara gli allergeni (anche "Nessuno")');
});
test('allergeni vuoti = Nessuno, valido', () => { expect(validateDish({ ...baseDish, allergens: [] })).toEqual([]); });
test('nome obbligatorio', () => { expect(validateDish({ ...baseDish, name: ' ' })).toContain('Inserisci il nome'); });
test('prezzo obbligatorio per i non-vini', () => { expect(validateDish({ ...baseDish, price: null })).toContain('Inserisci il prezzo'); });
test('vino senza prezzo calice né bottiglia non valido', () => {
  expect(validateDish({ ...baseWine, wine: { ...baseWine.wine!, glassPrice: null, bottlePrice: null } })).toContain('Inserisci il prezzo al calice o alla bottiglia');
});
test('ALLERGENS ha 14 voci uniche', () => { expect(new Set(ALLERGENS.map(a => a.id)).size).toBe(14); });
// tests/domain/format.test.ts
test('formatPrice', () => { expect(formatPrice(18)).toBe('18 €'); expect(formatPrice(12.5)).toBe('12,50 €'); });
```
- [ ] **Step 3: Esegui** `npm test` → FAIL (moduli mancanti).
- [ ] **Step 4: Implementa** tipi, `allergens.ts`, `validation.ts`, `format.ts`. `theme.css` con le variabili dei Global Constraints e import dei font.
- [ ] **Step 5: Esegui** `npm test && npm run typecheck && npm run build` → tutto verde.
- [ ] **Step 6: Commit** `git add -A && git commit -m "Progetto, tipi di dominio, allergeni e validazione"`

---

### Task 2: Dati di esempio "Osteria del Borgo"

**Files:**
- Create: `src/data/seed.ts`
- Test: `tests/data/seed.test.ts`

**Interfaces:**
- Consumes: tipi e `validateDish` da Task 1.
- Produces: `export const SEED: MenuState`.

Contenuti (spec §5): categorie in quest'ordine con questi `course`: Antipasti/antipasto, Primi/primo, Secondi/secondo, Contorni/contorno, Dolci/dolce, Bibite/bibita, Vini/vino. Le offerte stanno in `offers`, non in una categoria. Foto da `https://images.unsplash.com/photo-…?w=900&q=70`, video da clip verticali Pexels (URL diretto `.mp4`). Verifica a mano nel browser che ogni URL usato si carichi.

- [ ] **Step 1: Scrivi i test che falliscono**

```ts
test('ogni piatto è valido', () => { for (const d of SEED.dishes) expect(validateDish(d), d.name).toEqual([]); });
test('5-7 piatti per ogni categoria di cibo', () => { /* antipasto, primo, secondo, contorno, dolce: 5 ≤ n ≤ 7 */ });
test('10-12 vini con tutti e tre i tipi rosso, bianco, bollicine', () => { /* ... */ });
test('4-5 bibite e 1-2 offerte attive', () => { /* ... */ });
test('abbinamenti puntano a piatti esistenti del tipo giusto', () => {
  // pairing.wineId → dish con wine != null; pairing.sideId → dish in categoria course 'contorno'
});
test('almeno 3 piatti con video e ogni piatto con almeno una immagine', () => { /* ... */ });
test('esattamente un piatto del giorno e almeno 4 piatti spinti, tutti disponibili', () => { /* ... */ });
test('almeno 2 piatti per categoria di cibo senza glutine e almeno 2 vegetariani tra antipasti+primi+secondi', () => { /* il percorso guidato deve avere materiale */ });
test('offerte puntano a piatti esistenti', () => { /* ... */ });
```
- [ ] **Step 2: Esegui** `npx vitest run tests/data` → FAIL.
- [ ] **Step 3: Scrivi `SEED`** rispettando i test; identità `{ name: 'Osteria del Borgo', logo: null, accent: '#e3b873' }`; un'offerta "Menu degustazione · 4 portate + 2 calici · 55 €".
- [ ] **Step 4: Esegui** `npx vitest run tests/data` → PASS.
- [ ] **Step 5: Commit** `git add src/data tests/data && git commit -m "Dati di esempio Osteria del Borgo"`

---

### Task 3: Archivio dati, sincronizzazione, media, hook React

**Files:**
- Create: `src/store/menuStore.ts`, `src/store/media.ts`, `src/store/useMenu.ts`
- Test: `tests/store/menuStore.test.ts`, `tests/store/media.test.ts`

**Interfaces:**
- Consumes: `MenuState`, `SEED`.
- Produces:
```ts
// menuStore.ts — singleton di modulo
export const STORAGE_KEY = 'menu-demo:state';
export function getState(): MenuState;                         // da localStorage; se assente, corrotto o schemaVersion diverso → SEED
export function update(mutator: (draft: MenuState) => void): void; // clona (structuredClone), applica, salva, notifica locale + BroadcastChannel('menu-demo')
export function subscribe(listener: (s: MenuState) => void): () => void;
export function resetDemo(): void;                             // torna a SEED e notifica
// media.ts
export async function saveMedia(file: Blob): Promise<MediaRef>; // immagini ridimensionate a lato lungo max 1600 px JPEG q 0.82 (nei test jsdom: salva il blob così com'è se canvas non disponibile); video salvati tali e quali; ritorna { kind, src: 'idb:<uuid>' }
export async function resolveMedia(ref: MediaRef): Promise<string>; // http → sé stesso; idb → object URL (in cache per id)
// useMenu.ts
export function useMenu(): MenuState;                          // useSyncExternalStore su subscribe/getState
export function useMediaUrl(ref: MediaRef|null): string|null;
```
Ricezione: un messaggio dal canale o un evento `storage` su `STORAGE_KEY` rilegge `localStorage` e notifica i listener.

- [ ] **Step 1: Scrivi i test che falliscono**

```ts
test('stato iniziale = SEED', () => { localStorage.clear(); expect(getState().identity.name).toBe('Osteria del Borgo'); });
test('update salva e notifica', () => {
  const seen: MenuState[] = []; const off = subscribe(s => seen.push(s));
  update(s => { s.dishes[0].available = false; });
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).dishes[0].available).toBe(false);
  expect(seen.at(-1)!.dishes[0].available).toBe(false); off();
});
test('json corrotto o schemaVersion diverso → SEED', () => { localStorage.setItem(STORAGE_KEY, '{oops'); expect(getState().dishes.length).toBe(SEED.dishes.length); });
test('messaggio da altra scheda aggiorna i listener', () => {
  // simula: scrivi direttamente in localStorage, poi new BroadcastChannel('menu-demo').postMessage('changed'); attendi; il listener vede il nuovo stato
});
test('resetDemo ripristina SEED', () => { update(s => { s.dishes = []; }); resetDemo(); expect(getState().dishes.length).toBe(SEED.dishes.length); });
// media.test.ts (import 'fake-indexeddb/auto')
test('saveMedia + resolveMedia ritorna un URL', async () => { const ref = await saveMedia(new Blob(['x'], { type: 'video/mp4' })); expect(ref.src).toMatch(/^idb:/); expect(await resolveMedia(ref)).toMatch(/^blob:/); });
test('resolveMedia lascia invariati gli URL http', async () => { expect(await resolveMedia({ kind: 'image', src: 'https://a/b.jpg' })).toBe('https://a/b.jpg'); });
```
(jsdom non ha `URL.createObjectURL`: stubbalo nel setup dei test.)
- [ ] **Step 2: Esegui** `npx vitest run tests/store` → FAIL.
- [ ] **Step 3: Implementa** i tre moduli.
- [ ] **Step 4: Esegui** `npx vitest run tests/store` → PASS.
- [ ] **Step 5: Commit** `git add src/store tests/store && git commit -m "Archivio locale con sincronizzazione tra schede e media in IndexedDB"`

---

### Task 4: Selettori e filtri

**Files:**
- Create: `src/domain/selectors.ts`
- Test: `tests/domain/selectors.test.ts`

**Interfaces:**
- Produces:
```ts
export const NO_FILTERS: Filters;
export function matchesFilters(d: Dish, f: Filters): boolean;  // glutenFree → !allergens.includes('glutine'); lactoseFree → !'latte'; vegetarian → tags has vegetariano|vegano; vegan → tags has vegano
export function visibleCategories(s: MenuState): Category[];   // non nascoste, per order
export function visibleDishes(s: MenuState, categoryId: string, f: Filters): Dish[]; // disponibili + filtri; ordine: dailySpecial, poi pushed, poi order
export function emptyCategoryMessage(c: Category, f: Filters): string; // es. 'Nessun piatto senza glutine tra i dolci, chiedi allo staff'; senza filtri: 'Al momento non ci sono piatti disponibili in questa categoria'
export function dailySpecial(s: MenuState): Dish|null;          // solo se disponibile
export function activeOffers(s: MenuState): Offer[];            // attive e con tutti i piatti esistenti
export function dishById(s: MenuState, id: string): Dish|undefined;
export function wineFor(s: MenuState, d: Dish): Dish|null;      // pairing.wineId se il vino esiste ed è disponibile
export function sideFor(s: MenuState, d: Dish): Dish|null;
```
Con più filtri attivi, `emptyCategoryMessage` li elenca uniti da " e " (es. "senza glutine e vegani"); usa il nome della categoria in minuscolo.

- [ ] **Step 1: Scrivi i test che falliscono** — casi: esauriti esclusi; ordine giorno > spinti > `order`; filtro glutine esclude piatti con `glutine`; vegano implica vegetariano ma non viceversa; categoria nascosta esclusa; categoria svuotata → messaggio esatto `'Nessun piatto senza glutine tra i dolci, chiedi allo staff'`; `wineFor` → null se il vino è esaurito; `activeOffers` esclude offerte non attive.
- [ ] **Step 2: Esegui** `npx vitest run tests/domain/selectors.test.ts` → FAIL.
- [ ] **Step 3: Implementa.**
- [ ] **Step 4: Esegui** → PASS.
- [ ] **Step 5: Commit** `git commit -m "Selettori: piatti visibili, filtri, abbinamenti"` (dopo `git add`).

---

### Task 5: Assistente — percorso guidato

**Files:**
- Create: `src/assistant/path.ts`
- Test: `tests/assistant/path.test.ts`

**Interfaces:**
- Consumes: selettori di Task 4, `dishPrice`.
- Produces:
```ts
export interface PathAnswers {
  hunger: 'spuntino'|'normale'|'tanta';
  allergens: AllergenId[];                 // esclusione rigida
  diet: 'vegetariano'|'vegano'|null;
  wine: 'rosso'|'bianco'|'bollicine'|'fai_tu'|'niente';
  budget: 30|50|null;                      // a persona
}
export interface PathItem { course: Course; dishId: string; reason: string }
export interface PathResult { items: PathItem[]; wineId: string|null; total: number; overBudget: boolean }
export function buildPath(s: MenuState, a: PathAnswers, avoid?: string[]): PathResult|null; // avoid: firme di percorsi già mostrati
export function swapItem(s: MenuState, a: PathAnswers, current: PathResult, course: Course): PathResult; // stesso percorso, quella portata sostituita con la candidata successiva valida (ciclica); vino ricalcolato
export function pathSignature(p: PathResult): string;
export function dishScore(d: Dish): number;   // usato anche da Task 6 e Task 7
```

Regole (decisioni del piano, da implementare esattamente):
- Portate per fame: `spuntino` → una tra primo e secondo (la migliore per punteggio); `normale` → antipasto + secondo + dolce (se il secondo non ha candidati, primo); `tanta` → antipasto + primo + secondo + dolce.
- Candidati di una portata: disponibili, senza allergeni esclusi, conformi alla dieta.
- Punteggio piatto: `dailySpecial` 3 + `pushed` 2 + (ha `pairing`) 1.
- Si enumerano tutte le combinazioni (al massimo 7⁴): si sceglie la combinazione con punteggio totale massimo e `total ≤ budget`, escludendo le firme in `avoid`; a parità di punteggio, il totale più basso. Se nessuna rientra nel budget → la combinazione più economica con `overBudget: true`. Se una portata non ha candidati la si salta; se nessuna portata ha candidati → `null`.
- Piatto principale = secondo, altrimenti primo, altrimenti il primo elemento.
- Vino: `niente` → null; altrimenti il vino abbinato al principale se disponibile e del tipo scelto (`fai_tu` = qualsiasi); altrimenti un vino spinto disponibile di quel tipo; altrimenti il primo disponibile di quel tipo; altrimenti null. Prezzo del vino = `glassPrice ?? bottlePrice`, incluso in `total`.
- `reason`: `'Piatto del giorno'` se dailySpecial; `'Consigliato dallo chef'` se pushed; altrimenti `pairing.reason` se non vuota; altrimenti `shortDescription`.

- [ ] **Step 1: Scrivi i test che falliscono** (stato costruito a mano nel test, non SEED):
  - `tanta` dà 4 portate nell'ordine antipasto, primo, secondo, dolce;
  - nessun piatto con `glutine` quando `allergens: ['glutine']`, anche se è il piatto del giorno;
  - `vegano` esclude piatti solo `vegetariano`;
  - il piatto del giorno è scelto a parità di condizioni;
  - budget 30 rispettato quando possibile (`total ≤ 30`, `overBudget false`); con budget impossibile → `overBudget true` e combinazione più economica;
  - vino abbinato usato se del tipo giusto; con `wine: 'bianco'` e abbinato rosso → un bianco; `niente` → `wineId null`;
  - piatto esaurito mai scelto; `avoid` con la firma del migliore → un percorso diverso;
  - `swapItem` cambia solo la portata indicata.
- [ ] **Step 2: Esegui** → FAIL. **Step 3: Implementa.** **Step 4: Esegui** → PASS.
- [ ] **Step 5: Commit** `git commit -m "Assistente: percorso guidato"` (dopo `git add`).

---

### Task 6: Assistente — domanda libera simulata

**Files:**
- Create: `src/assistant/freeQuestion.ts`
- Test: `tests/assistant/freeQuestion.test.ts`

**Interfaces:**
- Produces:
```ts
export interface Answer { kind: 'answer'|'fallback'; text: string; dishIds: string[] } // dishIds: max 3, solo disponibili
export const FALLBACK_TEXT = 'Non sono sicuro di aver capito. Ti va di farti guidare in tre tocchi?';
export function answerQuestion(s: MenuState, question: string): Answer;
```
Algoritmo: normalizza (minuscolo, senza accenti, punteggiatura → spazio). Riconosci, in quest'ordine di priorità:
1. **Allergeni di un piatto:** se la domanda nomina un allergene o "allergen" **e** un piatto (nome o parola del nome ≥ 4 lettere) → testo: `'<Nome> contiene: <etichette>.'` oppure `'<Nome> non contiene allergeni dichiarati.'`, seguito sempre da `' ' + ALLERGEN_DISCLAIMER + '.'`; `dishIds: [id]`.
2. **Vincoli** (si combinano): esigenze (`senza glutine|celiac` → glutenFree; `senza lattosio|intollerant` → lactoseFree; `vegetarian` → vegetarian; `vegan` → vegan); portata (`antipast`, `primi|pasta|risott`, `secondi|carne`, `pesce` → piatti con allergene `pesce`, `molluschi` o `crostacei`, `dolc|dessert`, `contorn`, `vino|vini|calice` più `rosso|bianco|bollicin|spumant|prosecco`, `bere|bibit`); `leggero`, `piccante`, `bambin` → tag; prezzo `sotto|meno di|massimo|entro N` → prezzo ≤ N.
3. **Ingredienti:** parole ≥ 4 lettere (escluse parole vuote italiane: "cosa, avete, vorrei, qualcosa, consigli, piatto, piatti, questo, quello, sono, della, delle…") trovate in nome o descrizioni.
4. **Consiglio generico** (`consigli|cosa prendo|cosa mi|specialita|buono`) senza altri vincoli → piatto del giorno + piatti spinti.

Se almeno un vincolo o ingrediente è riconosciuto: candidati disponibili che li soddisfano tutti, ordinati per `dishScore` (Task 5), massimo 3. Testo: frase da cameriere costruita con un modello per tipo (es. `'Senza glutine ti consiglio questi:'`, `'Per un rosso, guarda qui:'`, `'Sotto i 15 €:'`); se i candidati sono 0 → `'Al momento non ho nulla che corrisponda, ma chiedi pure allo staff.'` con `dishIds: []` e `kind: 'answer'`. Se nulla è riconosciuto → `{ kind: 'fallback', text: FALLBACK_TEXT, dishIds: [] }`.

- [ ] **Step 1: Scrivi i test che falliscono:** "cosa avete senza glutine?" → solo piatti senza glutine, ≤ 3; "un rosso sotto i 40 euro" → solo vini rossi con prezzo ≤ 40; "c'è glutine nei tagliolini?" → testo contiene "contiene" e il disclaimer; "ciao come va" → fallback; piatto esaurito mai in `dishIds`; "qualcosa al tartufo" → trova il piatto col tartufo nella descrizione; "consigliami qualcosa" → include il piatto del giorno; domanda vegana senza risultati → testo "Al momento non ho nulla…".
- [ ] **Step 2–4:** FAIL → implementa → PASS.
- [ ] **Step 5: Commit** `git commit -m "Assistente: domanda libera basata su regole"` (dopo `git add`).

---

### Task 7: Suggerimenti spontanei e "Il mio ordine"

**Files:**
- Create: `src/assistant/nudges.ts`, `src/store/orderStore.ts`
- Test: `tests/assistant/nudges.test.ts`, `tests/store/orderStore.test.ts`

**Interfaces:**
```ts
// nudges.ts — logica pura
export type NudgeEvent = { type: 'open' } | { type: 'favorite'; dishId: string } | { type: 'orderChanged' };
export interface NudgeContext { now: number; lastScrollAt: number; shownCount: number; lastShownAt: number|null; suggestedIds: string[]; orderDishIds: string[]; filters: Filters }
export interface Nudge { id: string; text: string; dishId: string }
export type NudgeDecision = { action: 'show'; nudge: Nudge } | { action: 'defer' } | { action: 'none' };
export const NUDGE_LIMITS = { maxPerSession: 3, minGapMs: 60_000, scrollQuietMs: 3_000, visibleMs: 6_000 };
export function decideNudge(s: MenuState, e: NudgeEvent, ctx: NudgeContext): NudgeDecision;
// orderStore.ts — localStorage 'menu-demo:order'
export interface OrderLine { dishId: string; qty: number }
export function getOrder(): OrderLine[]; export function toggleFavorite(dishId: string): void; export function setQty(dishId: string, qty: number): void; // qty 0 rimuove
export function clearOrder(): void; export function subscribeOrder(l: (o: OrderLine[]) => void): () => void;
export interface OrderView { groups: { course: Course; lines: { dish: Dish|null; dishId: string; qty: number; unavailable: boolean }[] }[]; total: number }
export function orderView(s: MenuState, o: OrderLine[]): OrderView; // eliminato o esaurito → unavailable true, escluso dal totale
export function useOrder(): OrderLine[];
```
Regole `decideNudge`: `none` se `shownCount ≥ 3` o `now - lastShownAt < 60000`; `defer` se `now - lastScrollAt < 3000`. Candidati: `open` → piatto del giorno, altrimenti prima offerta attiva (dishId = primo piatto dell'offerta, testo `'Stasera: <titolo>'`), testo `'Stasera lo chef consiglia: <nome>'`; `favorite` → vino abbinato non in ordine (`'Con questo, un calice di <vino>?'`), altrimenti contorno abbinato non in ordine (`'Con questo, un contorno di <nome>?'`); `orderChanged` → se l'ordine ha un primo o un secondo e nessun dolce → dolce spinto disponibile, altrimenti il primo dolce disponibile (`'Ti lascio spazio per <nome>?'`). Esclusi: piatti non disponibili, già in `suggestedIds`, non conformi a `filters`. Nessun candidato → `none`.

- [ ] **Step 1: Scrivi i test che falliscono** per ognuna delle regole sopra (limite 3, intervallo 60 s, rinvio dopo scorrimento, nessun suggerimento ripetuto, vino non suggerito se esaurito, dolce non suggerito se già un dolce in ordine, rispetto filtri) e per `orderView` (piatto esaurito → `unavailable` ed escluso dal totale; piatto eliminato → `dish null`, `unavailable`; quantità moltiplica il prezzo; i vini usano `dishPrice`).
- [ ] **Step 2–4:** FAIL → implementa → PASS.
- [ ] **Step 5: Commit** `git commit -m "Suggerimenti spontanei e lista Il mio ordine"` (dopo `git add`).

---

### Task 8: Menu cliente — benvenuto, vista immersiva, indice, dettagli

**Files:**
- Create: `src/client/ClientApp.tsx`, `Welcome.tsx`, `ImmersiveView.tsx`, `DishSlide.tsx`, `MediaView.tsx`, `IndexSheet.tsx`, `DishDetailsSheet.tsx`, `WineSheet.tsx`, `FilterChips.tsx`, `Sheet.tsx`; modifica `src/App.tsx`
- Test: `tests/client/MediaView.test.tsx`, `tests/client/ImmersiveView.test.tsx`

**Interfaces:**
- Consumes: `useMenu`, `useMediaUrl`, selettori, `useOrder`/`toggleFavorite`.
- Produces: `<ClientApp/>`; `<MediaView media={MediaRef[]} title={string}/>`; `<Sheet open onClose title>` (pannello dal basso riutilizzato in Task 9); stato client `{ screen: 'welcome'|'immersive', categoryId, dishIndex, filters }` in `ClientApp`, filtri salvati in `sessionStorage`.

Comportamento (spec §6.1): benvenuto con identità, piatto del giorno e offerte attive, filtri, pulsante per entrare nelle categorie. Vista immersiva: una slide per piatto a tutto schermo con scroll-snap verticale; categorie cambiate con swipe orizzontale (soglia 60 px, rapporto orizzontale/verticale > 1,5) o toccando il nome in alto; da tastiera ↑↓ ←→. In alto: categoria `n/N`, pulsante indice, icona ordine con contatore. Colonna destra: ♡ (pieno se in ordine), 🍷 (solo se `wineFor` non è null), ⓘ. In basso: etichetta "★ Piatto del giorno" o "Consigliato dallo chef", nome, prezzo, descrizione breve, chip esigenze, icone allergeni. Indice: filtri rapidi in alto, schede categorie più una scheda finale "Offerte" (titolo, prezzo, descrizione, piatti inclusi toccabili), righe (miniatura, nome, prezzo, icone allergeni); tocco → chiude e salta al piatto. Dettagli: descrizione lunga, allergeni con icona ed etichetta (o "Nessun allergene dichiarato"), disclaimer, contorno abbinato. WineSheet: nome, cantina/regione/annata, prezzo calice/bottiglia, `pairing.reason`, ♡. Filtri attivi → barra visibile "Filtro: senza glutine ✕". La barra dell'assistente in basso è un segnaposto che Task 9 collega. Colore d'accento da `identity.accent`.

- [ ] **Step 1: Scrivi i test che falliscono**

```tsx
test('MediaView senza media mostra lo sfondo sfumato col titolo', () => { render(<MediaView media={[]} title="Risotto" />); expect(screen.getByTestId('media-fallback')).toHaveTextContent('Risotto'); });
test('MediaView: errore del video → mostra la prima immagine', () => {
  render(<MediaView media={[{ kind: 'video', src: 'https://x/v.mp4' }, { kind: 'image', src: 'https://x/i.jpg' }]} title="T" />);
  fireEvent.error(screen.getByTestId('media-video')); expect(screen.getByTestId('media-image')).toHaveAttribute('src', 'https://x/i.jpg');
});
test('MediaView: errore immagine → sfondo sfumato', () => { /* ... */ });
test('piatto esaurito sparisce dalla vista immersiva quando lo stato cambia', () => { /* render ClientApp sulla categoria, update(available=false), atteso: nome non presente */ });
test('categoria svuotata dal filtro mostra il messaggio', () => { /* filtro glutenFree su categoria di soli piatti con glutine → testo di emptyCategoryMessage */ });
test('disclaimer allergeni presente nei dettagli', () => { /* apri ⓘ → 'Per allergie chiedi conferma al personale' */ });
```
- [ ] **Step 2: Esegui** `npx vitest run tests/client` → FAIL.
- [ ] **Step 3: Implementa** i componenti. Video: `autoPlay muted loop playsInline`, `poster` = prima immagine se c'è.
- [ ] **Step 4: Esegui** test → PASS; `npm run typecheck`.
- [ ] **Step 5: Verifica nel browser** con `npm run dev`, viewport 390×844: scorrimento verticale e orizzontale, indice, dettagli, vino, filtri, video in riproduzione. Annota e correggi ciò che non va.
- [ ] **Step 6: Commit** `git commit -m "Menu cliente: benvenuto, vista immersiva, indice e dettagli"` (dopo `git add`).

---

### Task 9: Menu cliente — "Il mio ordine", assistente, suggerimenti

**Files:**
- Create: `src/client/OrderSheet.tsx`, `src/client/AssistantSheet.tsx`, `src/client/NudgeToast.tsx`; modifica `ClientApp.tsx`, `ImmersiveView.tsx`
- Test: `tests/client/AssistantSheet.test.tsx`, `tests/client/OrderSheet.test.tsx`

**Interfaces:**
- Consumes: `buildPath`, `swapItem`, `pathSignature`, `answerQuestion`, `FALLBACK_TEXT`, `decideNudge`, `NUDGE_LIMITS`, `orderView`, `setQty`, `clearOrder`, `<Sheet>`.

Comportamento (spec §6.2–6.3):
- **OrderSheet:** gruppi per portata, quantità ± , righe "Non più disponibile" in grigio, totale indicativo, testo `Mostra questa lista al cameriere`, pulsante "Svuota".
- **AssistantSheet:** quattro domande, una alla volta, con chip (la domanda allergeni è multi-scelta: in evidenza glutine, latte, frutta a guscio, crostacei, pesce, uova + "Altri…" che mostra tutti i 14; più Vegetariano, Vegano, Nessuna); risultato "Ecco il tuo percorso" con righe (miniatura, nome, `reason`, prezzo, "Cambia"), riga vino, totale, avviso se `overBudget` (`'Il percorso più vicino al tuo budget'`), "♡ Aggiungi tutto", "Ricomincia" (passa le firme già viste in `avoid`). Sotto: casella "Oppure chiedimi quello che vuoi…", risposta con testo e fino a 3 schede toccabili che portano al piatto; per `fallback` un pulsante "Guidami" che apre il percorso. Se `buildPath` dà `null`: `'Non trovo piatti adatti alle tue scelte: chiedi pure allo staff.'`.
- **NudgeToast:** `ClientApp` tiene il `NudgeContext` della sessione (in memoria), aggiorna `lastScrollAt` agli scorrimenti, chiama `decideNudge` su apertura, ♡ e cambi d'ordine; su `defer` riprova dopo `scrollQuietMs`. Nota sopra la barra, chiusura con swipe o ✕, svanisce dopo `visibleMs`, tocco → apre il piatto.

- [ ] **Step 1: Scrivi i test che falliscono:** completare le 4 domande con allergene glutine → nessun piatto con glutine nel risultato; "Cambia" sostituisce una sola riga; "Aggiungi tutto" mette nell'ordine piatti e vino; domanda "ciao" → testo fallback e pulsante "Guidami"; OrderSheet mostra "Non più disponibile" e il totale esclude quella riga; il testo `Mostra questa lista al cameriere` è presente.
- [ ] **Step 2–4:** FAIL → implementa → PASS.
- [ ] **Step 5: Verifica nel browser** a 390×844: percorso completo, domanda libera con 5 domande diverse, suggerimento all'apertura, al ♡ e dopo un secondo senza dolce; verifica che non compaia un quarto suggerimento.
- [ ] **Step 6: Commit** `git commit -m "Menu cliente: ordine, assistente e suggerimenti discreti"` (dopo `git add`).

---

### Task 10: Pannello — Servizio e piatto del giorno al volo

**Files:**
- Create: `src/admin/AdminApp.tsx`, `ServicePanel.tsx`, `DailySpecialForm.tsx`, `AllergenPicker.tsx`, `PriceEditor.tsx`; modifica `src/App.tsx`
- Test: `tests/admin/ServicePanel.test.tsx`, `tests/admin/DailySpecialForm.test.tsx`

**Interfaces:**
- Consumes: `useMenu`, `update`, `saveMedia`, `useMediaUrl`, `validateDish`, `parsePrice`, `ALLERGENS`.
- Produces: `<AllergenPicker value={AllergenId[]|null} onChange />` (griglia di 14 + "Nessuno"; finché `null` mostra "Da dichiarare"), `<PriceEditor value onCommit />`, riutilizzati in Task 11. `AdminApp` ha due schede, "Servizio" e "Configurazione"; si apre su Servizio se larghezza < 900 px, altrimenti su Configurazione.

Comportamento (spec §7.1): ricerca, schede categorie (vini e bibite compresi), riga per piatto: miniatura, nome, prezzo toccabile (`PriceEditor`: campo con tastiera decimale, Invio o ✓ conferma, errore se `parsePrice` è null), interruttore Disponibile/Esaurito, stella Spingi, badge ★ se piatto del giorno, menu "…" con "Rendi piatto del giorno" (toglie il flag dagli altri). Pulsante in evidenza "+ Piatto del giorno": modulo con nome, prezzo, categoria (solo cibo), foto (`<input type="file" accept="image/*" capture="environment">`), descrizione breve facoltativa, `AllergenPicker`; il salvataggio è bloccato finché `validateDish` ha errori, mostrati sotto i campi; al salvataggio crea il piatto con `dailySpecial: true`, `available: true`, e toglie il flag agli altri. Ogni tocco = una chiamata `update`.

- [ ] **Step 1: Scrivi i test che falliscono:** un tocco sull'interruttore porta `available` a false nello stato; un tocco sulla stella porta `pushed` a true; prezzo `12,50` salvato come 12.5, `abc` mostra errore e non salva; modulo piatto del giorno senza allergeni → pulsante Salva disabilitato con messaggio "Dichiara gli allergeni (anche \"Nessuno\")"; con "Nessuno" salva e il nuovo piatto è l'unico `dailySpecial`.
- [ ] **Step 2–4:** FAIL → implementa → PASS.
- [ ] **Step 5: Verifica nel browser:** `#/admin` e `#/` in due schede; segna un piatto esaurito e verifica che sparisca nell'altra scheda senza ricaricare; crea un piatto del giorno con foto da file.
- [ ] **Step 6: Commit** `git commit -m "Pannello Servizio e piatto del giorno al volo"` (dopo `git add`).

---

### Task 11: Pannello — Configurazione

**Files:**
- Create: `src/admin/ConfigPanel.tsx`, `CategoriesEditor.tsx`, `DishEditor.tsx`, `OffersEditor.tsx`, `IdentityEditor.tsx`
- Test: `tests/admin/DishEditor.test.tsx`, `tests/admin/ConfigPanel.test.tsx`

**Interfaces:**
- Consumes: `AllergenPicker`, `PriceEditor`, `saveMedia`, `validateDish`, `update`, `resetDemo`.

Comportamento (spec §7.2): a sinistra le sezioni (Identità, Categorie, Piatti, Offerte), a destra l'editor; sotto 900 px diventano schermate in sequenza.
- **Categorie:** rinomina, sposta su/giù (pulsanti, niente trascinamento), nascondi.
- **Piatti:** elenco per categoria con filtro; azioni crea, modifica, duplica (nome + " (copia)"), elimina (conferma), sposta su/giù. `DishEditor`: tutti i campi di `Dish`; se la categoria è `vino` mostra i campi `WineInfo` al posto del prezzo; media: aggiungi foto/video da file o da link, rimuovi, porta in prima posizione; abbinamento: select del vino (solo vini) e del contorno (solo contorni) più il campo "perché"; salvataggio bloccato da `validateDish`.
- **Offerte:** titolo, descrizione, prezzo, selezione multipla dei piatti, attiva.
- **Identità:** nome, logo da file, colore d'accento (`<input type="color">`).
- **Ripristina demo:** conferma "Tutte le modifiche andranno perse", poi `resetDemo()`.

- [ ] **Step 1: Scrivi i test che falliscono:** nuovo piatto senza allergeni non salvabile; vino: mostra calice/bottiglia e nasconde il prezzo; abbinamento salva `pairing.wineId`; la select dei vini elenca solo vini; duplica crea un piatto con " (copia)" e id diverso; ripristina demo dopo conferma riporta il numero di piatti del SEED; il cambio nome del locale si riflette in `identity.name`.
- [ ] **Step 2–4:** FAIL → implementa → PASS.
- [ ] **Step 5: Verifica nel browser** a 1280×800 e a 390×844.
- [ ] **Step 6: Commit** `git commit -m "Pannello Configurazione: categorie, piatti, abbinamenti, offerte, identità"` (dopo `git add`).

---

### Task 12: Pagina demo affiancata e verifica finale

**Files:**
- Create: `src/demo/DemoPage.tsx`; modifica `src/App.tsx`; crea `README.md` (come avviarla e come fare la demo, in italiano)
- Test: `tests/demo/DemoPage.test.tsx`

Comportamento (spec §7.3): fondo neutro, due cornici da telefono 390×844 (scalate per stare in altezza nella finestra) con `<iframe src="#/">` a sinistra, etichetta "Il cliente", e `<iframe src="#/admin">` a destra, etichetta "Il ristoratore"; sotto, il pulsante "Ripristina demo" e il link "Apri il menu a schermo intero". La sincronizzazione arriva da Task 3 (stessa origine). Le cornici si mettono una sotto l'altra sotto i 900 px.

- [ ] **Step 1: Scrivi il test che fallisce:** la pagina contiene due iframe con `src` che terminano in `#/` e `#/admin`, e le etichette "Il cliente" e "Il ristoratore".
- [ ] **Step 2–4:** FAIL → implementa → PASS.
- [ ] **Step 5: Verifica completa:** `npm test && npm run typecheck && npm run build`, tutto verde. Poi `npm run preview` e, su `#/demo` a 1440×900, esegui lo scenario della spec §1: sfoglia, percorso guidato con "senza glutine", domanda libera, ♡ con suggerimento del vino; a destra segna il piatto del giorno esaurito → sparisce a sinistra; crea un nuovo piatto del giorno → compare a sinistra. Ripeti il menu su `#/` a 390×844.
- [ ] **Step 6: Commit** `git commit -m "Pagina demo affiancata e README"` (dopo `git add`).
