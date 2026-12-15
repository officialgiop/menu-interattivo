import { ALLERGEN_DISCLAIMER, ALLERGENS } from '../domain/allergens';
import { dishPrice, formatPrice } from '../domain/format';
import { isOffered, matchesFilters, NO_FILTERS } from '../domain/selectors';
import type { AllergenId, Course, Dish, Filters, MenuState, Tag, WineType } from '../domain/types';
import { dishScore } from './path';

export interface Answer { kind: 'answer' | 'fallback'; text: string; dishIds: string[] }

export const FALLBACK_TEXT = 'Non sono sicuro di aver capito. Ti va di farti guidare in tre tocchi?';
const NO_MATCH_TEXT = 'Al momento non ho nulla che corrisponda, ma chiedi pure allo staff.';
const MAX_DISHES = 3;
const ALLERGY_TEXT = 'Su allergie e intolleranze è meglio sentire il personale di sala.';

/** Minuscolo, senza accenti, punteggiatura → spazio (i decimali "12,50" diventano "12_50"). */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/(\d)[.,](\d)/g, '$1_$2')
    .replace(/[^a-z0-9_]+/g, ' ')
    .trim();
}

const STOPWORDS = new Set((
  'cosa avete vorrei vorremmo qualcosa consigli consigliami consiglio consigliate piatto piatti questo questa quello quella ' +
  'sono della delle dello degli nella nelle nello come ciao buongiorno buonasera grazie anche ancora fare vuoi volete ' +
  'potete potresti prendere prendo mangiare mangio avrei dammi quale quali quanto quanti dove perche molto poco tutto ' +
  'alla allo agli alle dalla dallo dalle dagli dell dall nell nella nello negli nelle sull sulla sullo sugli sulle ' +
  'tutti senza euro euri dentro altro altra altri hanno siete sarebbe quando dire dici vedere'
).split(' '));

const ALLERGEN_KEYWORDS: [RegExp, AllergenId][] = [
  [/glutine|celiac/, 'glutine'],
  [/lattosio|latte|latticini/, 'latte'],
  [/\buovo\b|\buova\b/, 'uova'],
  [/frutta a guscio|\bnoci\b|nocciol|mandorl|pistacch/, 'frutta_guscio'],
  [/arachid/, 'arachidi'],
  [/crostace|gamber|scamp/, 'crostacei'],
  [/\bpesce\b/, 'pesce'],
  [/mollusc|cozze|vongole|calamar|\bpolp/, 'molluschi'],
  [/\bsoia\b/, 'soia'],
  [/sesamo/, 'sesamo'],
  [/sedano/, 'sedano'],
  [/senape/, 'senape'],
  [/solfit/, 'solfiti'],
  [/lupin/, 'lupini'],
];
const ALLERGEN_WORD = /allergi|allergen/;

const allergenLabel = (id: AllergenId) => ALLERGENS.find(a => a.id === id)?.label ?? id;
const nameWords = (d: Dish) => normalize(d.name).split(' ')
  .filter(w => w.length >= 4 && !STOPWORDS.has(w) && !ALLERGEN_KEYWORDS.some(([re]) => re.test(w)));

/** Piatto nominato nella domanda (nome intero o parola del nome ≥ 4 lettere); vince chi ha più parole in comune. */
function namedDish(q: string, candidates: Dish[]): Dish | null {
  const words = q.split(' ').filter(w => w.length >= 4);
  const hits = (d: Dish) => {
    if (q.includes(normalize(d.name))) return 100;
    return nameWords(d).filter(nw => words.some(w => w.startsWith(nw) || nw.startsWith(w))).length;
  };
  let best: Dish | null = null;
  let bestHits = 0;
  for (const d of candidates) {
    const h = hits(d);
    if (h > bestHits) { best = d; bestHits = h; }
  }
  return best;
}

function allergenAnswer(d: Dish): Answer {
  const tail = ` ${ALLERGEN_DISCLAIMER}.`;
  let head: string;
  if (d.allergens === null) head = `Per ${d.name} non ho gli allergeni dichiarati.`;
  else if (d.allergens.length === 0) head = `${d.name} non contiene allergeni dichiarati.`;
  else head = `${d.name} contiene: ${d.allergens.map(allergenLabel).join(', ')}.`;
  return { kind: 'answer', text: head + tail, dishIds: [d.id] };
}

interface Parsed {
  filters: Filters;
  courses: Course[];
  fish: boolean;
  /** "carne" detta esplicitamente (per la frase d'apertura del vino abbinato). */
  meat: boolean;
  wine: boolean;
  wineType: WineType | null;
  tag: Tag | null;
  maxPrice: number | null;
  excluded: AllergenId[];
  allergyTalk: boolean;
  unhandledAllergen: boolean;
  ingredients: string[];
  generic: boolean;
}

const stem = (w: string) => (w.length >= 5 ? w.slice(0, -1) : w);

function parse(q: string, allDishes: Dish[]): Parsed {
  let rest = ` ${q} `;
  const take = (re: RegExp): boolean => {
    const hit = re.test(rest);
    if (hit) rest = rest.replace(new RegExp(re.source, 'g'), ' ');
    return hit;
  };
  const p: Parsed = {
    filters: { ...NO_FILTERS }, courses: [], fish: false, meat: / carne /.test(rest), wine: false, wineType: null, tag: null, maxPrice: null,
    excluded: [], allergyTalk: ALLERGEN_WORD.test(q), unhandledAllergen: false, ingredients: [], generic: false,
  };

  const price = rest.match(/(?:sotto|meno di|massimo|max|entro)(?: (?:i|il|le|un|a|al|l))* (\d+(?:_\d+)?)/);
  if (price) {
    p.maxPrice = Number(price[1].replace('_', '.'));
    rest = rest.replace(price[0], ' ');
  }

  // "senza <allergene>": esclusione (glutine e latte usano i filtri già esistenti).
  const item = `(?:${ALLERGEN_KEYWORDS.map(([re]) => re.source).join('|')})\\w*`;
  const list = rest.match(new RegExp(`senza ${item}(?: (?:e |ed |o )?${item})*`, 'g')) ?? [];
  for (const chunk of list) {
    for (const [re, id] of ALLERGEN_KEYWORDS) {
      if (!re.test(chunk.slice(6))) continue;
      if (id === 'glutine') p.filters.glutenFree = true;
      else if (id === 'latte') p.filters.lactoseFree = true;
      else if (!p.excluded.includes(id)) p.excluded.push(id);
    }
    rest = rest.replace(chunk, ' ');
  }
  if (take(/celiac\w*/)) p.filters.glutenFree = true;
  if (take(/intollerant\w*/)) p.filters.lactoseFree = true;
  if (take(/ vegetarian\w*/)) p.filters.vegetarian = true;
  if (take(/ vegan\w*/)) p.filters.vegan = true;

  if (take(/ ross[oi] /)) p.wineType = 'rosso';
  else if (take(/ bianc[oh]i? /)) p.wineType = 'bianco';
  else if (take(/ (?:bollicin\w*|spumant\w*|prosecco) /)) p.wineType = 'bollicine';
  else if (take(/ rosat\w* /)) p.wineType = 'rosato';
  if (take(/ (?:vino|vini|calice|calici) /) || p.wineType) p.wine = true;

  if (take(/ antipast\w* /)) p.courses.push('antipasto');
  if (take(/ (?:primo|primi|pasta|risott\w*) /)) p.courses.push('primo');
  if (take(/ (?:secondo|secondi|carne) /)) p.courses.push('secondo');
  if (take(/ (?:dolc\w*|dessert) /)) p.courses.push('dolce');
  if (take(/ contorn\w* /)) p.courses.push('contorno');
  if (take(/ (?:bere|bevand\w*) /)) p.courses.push('bibita', 'vino');
  if (take(/ bibit\w* /)) p.courses.push('bibita');
  // Con discorso di allergia, "pesce" è l'allergene (resta per il controllo successivo), non la portata.
  if (!p.allergyTalk && take(/ pesce /)) p.fish = true;

  if (take(/ legger\w* /)) p.tag = 'leggero';
  else if (take(/ piccant\w* /)) p.tag = 'piccante';
  else if (take(/ bambin\w* /)) p.tag = 'bambini';

  p.generic = take(/consigli\w*|cosa prendo|cosa mi |specialita|buono/);

  // Allergeni nominati senza "senza": mai trattati come ingredienti desiderati.
  for (const [re] of ALLERGEN_KEYWORDS) {
    if (take(new RegExp(re.source))) p.unhandledAllergen = true;
  }

  // Ingredienti: parole utili che compaiono davvero in nome o descrizioni del menu.
  const corpus = ` ${allDishes.map(d => normalize(`${d.name} ${d.shortDescription} ${d.longDescription}`)).join(' ')} `;
  p.ingredients = [...new Set(rest.split(' ').filter(w => w.length >= 4 && !STOPWORDS.has(w)))]
    .filter(w => corpus.includes(` ${stem(w)}`));
  return p;
}

const hasConstraints = (p: Parsed) =>
  Object.values(p.filters).some(Boolean) || p.courses.length > 0 || p.excluded.length > 0 || p.fish || p.wine || p.tag !== null || p.maxPrice !== null;

function matches(p: Parsed, d: Dish, course: Course | undefined): boolean {
  if (!matchesFilters(d, p.filters)) return false;
  if (p.courses.length > 0 && (course === undefined || !p.courses.includes(course))) return false;
  if (p.excluded.some(a => d.allergens === null || d.allergens.includes(a))) return false;
  if (p.fish && !(d.allergens ?? []).some(a => a === 'pesce' || a === 'molluschi' || a === 'crostacei')) return false;
  if (p.wine && d.wine === null) return false;
  if (p.wineType && d.wine?.type !== p.wineType) return false;
  if (p.tag && !d.tags.includes(p.tag)) return false;
  if (p.maxPrice !== null) {
    const price = dishPrice(d);
    if (price === null || price > p.maxPrice) return false;
  }
  const text = ` ${normalize(`${d.name} ${d.shortDescription} ${d.longDescription}`)} `;
  return p.ingredients.every(w => text.includes(` ${stem(w)}`));
}

/** Portate nominate insieme al vino: sono il contesto dell'abbinamento, non un filtro sui vini. */
const contextCourses = (p: Parsed): Course[] => p.courses.filter(c => c !== 'vino' && c !== 'bibita');
const isPairingQuestion = (p: Parsed) => p.wine && (contextCourses(p).length > 0 || p.fish);

const WINE_NOUN: Record<WineType, string> = {
  rosso: 'un rosso', bianco: 'un bianco', bollicine: 'delle bollicine', rosato: 'un rosato', dolce: 'un vino dolce',
};
const CONTEXT_LEAD: Partial<Record<Course, string>> = {
  antipasto: 'Con gli antipasti', primo: 'Con i primi', secondo: 'Con i secondi', contorno: 'Con i contorni', dolce: 'Con il dolce',
};

function pairingLead(p: Parsed): string {
  const context = p.fish ? 'Per il pesce' : p.meat ? 'Per la carne' : CONTEXT_LEAD[contextCourses(p)[0]] ?? 'Per accompagnare';
  const wine = p.wineType ? WINE_NOUN[p.wineType] : 'un buon calice';
  const price = p.maxPrice !== null ? ` sotto i ${formatPrice(p.maxPrice)}` : '';
  return `${context}, ${wine}${price}:`;
}

const WINE_LEAD: Record<WineType, string> = {
  rosso: 'Per un rosso', bianco: 'Per un bianco', bollicine: 'Per le bollicine', rosato: 'Per un rosato', dolce: 'Per un vino dolce',
};
const TAG_LEAD: Record<Tag, string> = {
  leggero: 'Se vuoi qualcosa di leggero, ti consiglio:', piccante: 'Se ti piace il piccante, prova:',
  bambini: 'Per i più piccoli, ti consiglio:', vegetariano: 'Per chi è vegetariano, ti consiglio:', vegano: 'Per chi è vegano, ti consiglio:',
};
const COURSE_LEAD: Record<Course, string> = {
  antipasto: 'Per iniziare, ti consiglio:', primo: 'Tra i primi, ti consiglio:', secondo: 'Come secondo, ti consiglio:',
  contorno: 'Come contorno, ti consiglio:', dolce: 'Per finire in dolcezza:', bibita: 'Da bere, ti consiglio:', vino: 'Per accompagnare, guarda qui:',
};

/** Frase d'apertura dal vincolo più specifico (vino/prezzo/dieta prima della portata). */
function lead(p: Parsed): string {
  const price = p.maxPrice !== null ? formatPrice(p.maxPrice) : null;
  if (p.wineType) return price ? `${WINE_LEAD[p.wineType]} sotto i ${price}:` : `${WINE_LEAD[p.wineType]}, guarda qui:`;
  if (price) return `Sotto i ${price}:`;
  if (p.filters.glutenFree) return 'Senza glutine ti consiglio questi:';
  if (p.filters.lactoseFree) return 'Senza lattosio ti consiglio questi:';
  if (p.filters.vegan) return TAG_LEAD.vegano;
  if (p.filters.vegetarian) return TAG_LEAD.vegetariano;
  if (p.excluded.length > 0) return `Senza ${p.excluded.map(a => allergenLabel(a).toLowerCase()).join(' e senza ')} ti consiglio questi:`;
  if (p.tag) return TAG_LEAD[p.tag];
  if (p.wine) return 'Per un buon calice, guarda qui:';
  if (p.fish) return 'Se vuoi il pesce, ti consiglio:';
  if (p.courses.length > 0) return COURSE_LEAD[p.courses[0]];
  return `Con ${p.ingredients.join(' e ')} ti consiglio:`;
}

/** Risposte su esigenze alimentari (senza glutine, lattosio, un allergene): sempre con l'avvertenza. */
function withDisclaimer(p: Parsed, text: string): string {
  const needs = p.filters.glutenFree || p.filters.lactoseFree || p.excluded.length > 0;
  return needs ? `${text} ${ALLERGEN_DISCLAIMER}.` : text;
}

export function answerQuestion(s: MenuState, question: string): Answer {
  const q = normalize(question);
  const visible = new Map(s.categories.filter(c => !c.hidden).map(c => [c.id, c]));
  const catOrder = (d: Dish) => visible.get(d.categoryId)?.order ?? 0;
  const candidates = s.dishes.filter(d => isOffered(s, d));
  const rank = (list: Dish[]) => [...list]
    .sort((a, b) => dishScore(b) - dishScore(a) || catOrder(a) - catOrder(b) || a.order - b.order || (a.id < b.id ? -1 : 1))
    .slice(0, MAX_DISHES).map(d => d.id);

  // 1. Allergeni di un piatto nominato.
  if (ALLERGEN_WORD.test(q) || ALLERGEN_KEYWORDS.some(([re]) => re.test(q))) {
    const named = namedDish(q, candidates);
    if (named) return allergenAnswer(named);
  }

  // 2-3. Vincoli e ingredienti.
  const p = parse(q, s.dishes);
  if (p.unhandledAllergen || (p.allergyTalk && !p.excluded.length && !p.filters.glutenFree && !p.filters.lactoseFree)) {
    return { kind: 'answer', text: `${ALLERGY_TEXT} ${ALLERGEN_DISCLAIMER}.`, dishIds: [] };
  }
  // Vino per una portata ("un rosso per la carne"): si propongono vini, prima quelli che il
  // ristoratore ha abbinato ai piatti di quella portata.
  if (isPairingQuestion(p)) {
    const context = contextCourses(p);
    const pairedWith = new Set(candidates
      .filter(d => d.wine === null && d.pairing?.wineId)
      .filter(d => {
        const course = visible.get(d.categoryId)?.course;
        if (p.fish) return (d.allergens ?? []).some(a => a === 'pesce' || a === 'molluschi' || a === 'crostacei');
        return course !== undefined && context.includes(course);
      })
      .map(d => d.pairing!.wineId!));
    const wineOnly: Parsed = { ...p, courses: [], fish: false };
    let wines = candidates.filter(d => d.wine !== null && matches(wineOnly, d, visible.get(d.categoryId)?.course));
    // Senza un colore chiesto, solo i vini che il ristoratore ha davvero abbinato (niente Barolo col pesce).
    if (!p.wineType && wines.some(w => pairedWith.has(w.id))) wines = wines.filter(w => pairedWith.has(w.id));
    const ids = [...wines]
      .sort((a, b) => Number(pairedWith.has(b.id)) - Number(pairedWith.has(a.id))
        || dishScore(b) - dishScore(a) || a.order - b.order || (a.id < b.id ? -1 : 1))
      .slice(0, MAX_DISHES).map(d => d.id);
    return ids.length > 0
      ? { kind: 'answer', text: withDisclaimer(p, pairingLead(p)), dishIds: ids }
      : { kind: 'answer', text: withDisclaimer(p, NO_MATCH_TEXT), dishIds: [] };
  }

  if (hasConstraints(p) || p.ingredients.length > 0) {
    const ids = rank(candidates.filter(d => matches(p, d, visible.get(d.categoryId)?.course)));
    return ids.length > 0
      ? { kind: 'answer', text: withDisclaimer(p, lead(p)), dishIds: ids }
      : { kind: 'answer', text: withDisclaimer(p, NO_MATCH_TEXT), dishIds: [] };
  }

  // 4. Consiglio generico: piatto del giorno e piatti spinti.
  if (p.generic) {
    const ids = rank(candidates.filter(d => d.dailySpecial || d.pushed));
    return ids.length > 0
      ? { kind: 'answer', text: 'Oggi ti consiglio:', dishIds: ids }
      : { kind: 'answer', text: NO_MATCH_TEXT, dishIds: [] };
  }

  return { kind: 'fallback', text: FALLBACK_TEXT, dishIds: [] };
}
