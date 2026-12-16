import { beforeEach, describe, expect, test, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ClientApp } from '../../src/client/ClientApp';
import { DishDetailsSheet } from '../../src/client/DishDetailsSheet';
import { resetDemo, update } from '../../src/store/menuStore';
import { getOrder } from '../../src/store/orderStore';
import { ALLERGEN_DISCLAIMER } from '../../src/domain/allergens';
import { emptyCategoryMessage, NO_FILTERS } from '../../src/domain/selectors';

/** Il cambio vista sta nella barra in basso: selettore «Foto» / «Lista». */
const switchView = (name: string) => { fireEvent.click(screen.getByRole('button', { name })); };
const toList = () => switchView('Menu lista');
const toScroll = () => switchView('Menu foto');
import { SEED } from '../../src/data/seed';

// Questi test verificano l'avvertenza sugli allergeni: la accendono, perché nell'app è spenta (SHOW_ALLERGEN_DISCLAIMER).
vi.mock('../../src/domain/allergens', async (importOriginal) => {
  const m = await importOriginal<typeof import('../../src/domain/allergens')>();
  return { ...m, SHOW_ALLERGEN_DISCLAIMER: true, disclaimerTail: () => ` ${m.ALLERGEN_DISCLAIMER}.` };
});


beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetDemo();
});

function enterCategory(name: string) {
  const nav = screen.getByRole('navigation', { name: 'Categorie' });
  fireEvent.click(within(nav).getByRole('button', { name: new RegExp(`^${name}`) }));
}

describe('Benvenuto', () => {
  test('mostra identità, piatto del giorno e offerte attive', () => {
    render(<ClientApp />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Osteria del Borgo');
    expect(screen.getByText('★ Piatto del giorno')).toBeInTheDocument();
    expect(screen.getAllByText('Risotto ai gamberi rossi e limone').length).toBeGreaterThan(0);
    expect(screen.getByText('Menu degustazione')).toBeInTheDocument();
    expect(screen.getByText('Pranzo del Borgo')).toBeInTheDocument();
  });

  test('i filtri restano nella sessione', () => {
    const { unmount } = render(<ClientApp />);
    fireEvent.click(screen.getByRole('button', { name: 'Senza glutine' }));
    unmount();
    render(<ClientApp />);
    expect(screen.getByRole('button', { name: 'Senza glutine' })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('Vista immersiva', () => {
  test('una slide per piatto, prima i consigliati, contatore n/N', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    const slides = screen.getAllByTestId('dish-slide');
    expect(slides).toHaveLength(5);
    expect(slides[0]).toHaveTextContent('Battuta di Fassona al coltello');
    expect(slides[0]).toHaveTextContent('Consigliato dallo chef');
    expect(screen.getByText('1/5')).toBeInTheDocument();
  });

  test('piatto esaurito: resta in fondo alla categoria, "Finito per oggi", senza Salva', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    act(() => update(s => { s.dishes.find(d => d.id === 'd-battuta-fassona')!.available = false; }));
    const slides = screen.getAllByTestId('dish-slide');
    expect(slides).toHaveLength(5);
    const last = slides[slides.length - 1]!;
    expect(last).toHaveTextContent('Battuta di Fassona al coltello');
    expect(last).toHaveTextContent('Finito per oggi');
    expect(within(last).queryByRole('button', { name: /Salva nella mia selezione/ })).toBeNull();
    expect(within(last).getByRole('button', { name: 'Dettagli' })).toBeInTheDocument();
  });

  test('indicatore di avanzamento: un puntino per piatto, quello attuale in evidenza', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    const dots = document.querySelectorAll('.progress__dot');
    expect(dots).toHaveLength(5);
    expect(dots[0]).toHaveClass('is-current');
  });

  test('filtro per allergene: tocco su un allergeno toglie i piatti che lo contengono', () => {
    render(<ClientApp />);
    fireEvent.click(screen.getByRole('button', { name: /Allergeni/ }));
    fireEvent.click(screen.getByRole('button', { name: /Uova/ }));
    expect(screen.getByRole('button', { name: /Allergeni \(1\)/ })).toBeInTheDocument();
    enterCategory('Antipasti');
    expect(screen.getAllByTestId('dish-slide').every(sl => !sl.textContent!.includes('Battuta di Fassona'))).toBe(true);
    expect(screen.getByText(/senza uova/)).toBeInTheDocument();
  });

  test('categoria svuotata dal filtro mostra il messaggio', () => {
    act(() => update(s => {
      for (const d of s.dishes) if (d.categoryId === 'cat-dolci') d.allergens = ['glutine', 'latte'];
    }));
    render(<ClientApp />);
    fireEvent.click(screen.getByRole('button', { name: 'Senza glutine' }));
    enterCategory('Dolci');
    const dolci = SEED.categories.find(c => c.id === 'cat-dolci')!;
    expect(screen.getByText(emptyCategoryMessage(dolci, { ...NO_FILTERS, glutenFree: true }))).toBeInTheDocument();
    expect(screen.queryAllByTestId('dish-slide')).toHaveLength(0);
  });

  test('filtro attivo: barra visibile che si chiude con ✕', () => {
    render(<ClientApp />);
    fireEvent.click(screen.getByRole('button', { name: 'Senza glutine' }));
    enterCategory('Antipasti');
    expect(screen.getByText('Filtro: senza glutine')).toBeInTheDocument();
    expect(screen.getAllByTestId('dish-slide')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Togli i filtri' }));
    expect(screen.queryByText('Filtro: senza glutine')).toBeNull();
    expect(screen.getAllByTestId('dish-slide')).toHaveLength(5);
  });

  test('swipe orizzontale oltre 60 px cambia categoria, uno verticale no', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    const view = screen.getByTestId('immersive');
    // Troppo verticale: rapporto 80/70 < 1,5
    fireEvent.touchStart(view, { touches: [{ clientX: 300, clientY: 400 }] });
    fireEvent.touchEnd(view, { changedTouches: [{ clientX: 220, clientY: 330 }] });
    expect(screen.getAllByTestId('dish-slide')[0]).toHaveTextContent('Battuta di Fassona');
    // Troppo corto
    fireEvent.touchStart(view, { touches: [{ clientX: 300, clientY: 400 }] });
    fireEvent.touchEnd(view, { changedTouches: [{ clientX: 250, clientY: 400 }] });
    expect(screen.getAllByTestId('dish-slide')[0]).toHaveTextContent('Battuta di Fassona');
    // Verso sinistra → categoria successiva
    fireEvent.touchStart(view, { touches: [{ clientX: 300, clientY: 400 }] });
    fireEvent.touchEnd(view, { changedTouches: [{ clientX: 200, clientY: 420 }] });
    expect(screen.getByRole('button', { name: /^Primi/, current: true })).toBeInTheDocument();
    // Verso destra → torna indietro
    fireEvent.touchStart(view, { touches: [{ clientX: 100, clientY: 400 }] });
    fireEvent.touchEnd(view, { changedTouches: [{ clientX: 200, clientY: 400 }] });
    expect(screen.getByRole('button', { name: /^Antipasti/, current: true })).toBeInTheDocument();
  });

  test('tastiera: → cambia categoria, ↓ passa al piatto successivo', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(screen.getByText('2/5')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('button', { name: /^Primi/, current: true })).toBeInTheDocument();
    expect(screen.getByText('1/7')).toBeInTheDocument();
  });

  test('↓ con scorrimento animato: gli eventi scroll intermedi non fanno rimbalzare l\'indice', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    // jsdom non ha layout: altezza e posizione della colonna simulate.
    const feed = screen.getByTestId('immersive').querySelector('.feed') as HTMLDivElement;
    let top = 0;
    Object.defineProperty(feed, 'clientHeight', { configurable: true, value: 800 });
    Object.defineProperty(feed, 'scrollTop', { configurable: true, get: () => top, set: v => { top = v; } });
    const scrollTo = vi.fn();
    feed.scrollTo = scrollTo as unknown as typeof feed.scrollTo;

    fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(screen.getByText('2/5')).toBeInTheDocument();
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 800, behavior: 'smooth' });
    top = 300; fireEvent.scroll(feed);               // a metà strada: arrotonda ancora alla prima slide
    expect(screen.getByText('2/5')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowDown' }); // secondo ↓ prima dell'arrivo
    expect(screen.getByText('3/5')).toBeInTheDocument();
    top = 900; fireEvent.scroll(feed);
    expect(screen.getByText('3/5')).toBeInTheDocument();
    top = 1600; fireEvent.scroll(feed);              // arrivato
    expect(screen.getByText('3/5')).toBeInTheDocument();
    top = 2400; fireEvent.scroll(feed);              // poi il dito scorre da sé: l'indice segue
    expect(screen.getByText('4/5')).toBeInTheDocument();
  });

  test('tocco sul nome di una categoria in alto la apre', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    fireEvent.click(screen.getByRole('button', { name: /^Dolci/ }));
    expect(screen.getByRole('button', { name: /^Dolci/, current: true })).toBeInTheDocument();
  });

  test('♡ aggiunge a "La mia selezione" e aggiorna il contatore', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    fireEvent.click(screen.getAllByRole('button', { name: 'Salva nella mia selezione' })[0]);
    expect(getOrder()).toEqual([{ dishId: 'd-battuta-fassona', qty: 1 }]);
    expect(screen.getAllByRole('button', { name: 'Togli dalla mia selezione' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: /^La mia selezione/ })).toHaveTextContent('1');
  });

  test('🍷 solo se c\'è un vino abbinato disponibile; apre la scheda del vino', () => {
    render(<ClientApp />);
    enterCategory('Bibite');
    expect(screen.queryAllByRole('button', { name: 'Vino abbinato' })).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: /^Antipasti/ }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Vino abbinato' })[0]);
    const sheet = screen.getByRole('dialog');
    expect(sheet).toHaveTextContent('Franciacorta Brut Cuvée Prestige');
    expect(sheet).toHaveTextContent("Ca' del Bosco");
    expect(sheet).toHaveTextContent('Calice 12');
    expect(sheet).toHaveTextContent('Franciacorta o Prosecco');
  });

  test('vino esaurito mentre la sua scheda è aperta: la scheda si chiude e → funziona ancora', async () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    fireEvent.click(screen.getAllByRole('button', { name: 'Vino abbinato' })[0]); // Battuta → Franciacorta
    expect(screen.getByRole('dialog')).toHaveTextContent('Franciacorta Brut Cuvée Prestige');
    act(() => update(s => { for (const id of ['w-franciacorta', 'w-prosecco']) s.dishes.find(d => d.id === id)!.available = false; }));
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('button', { name: /^Primi/, current: true })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('piatto eliminato mentre i dettagli sono aperti: swipe di nuovo attivo', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    fireEvent.click(screen.getAllByRole('button', { name: 'Dettagli' })[0]); // Battuta
    act(() => update(s => { s.dishes = s.dishes.filter(d => d.id !== 'd-battuta-fassona'); }));
    const view = screen.getByTestId('immersive');
    fireEvent.touchStart(view, { touches: [{ clientX: 300, clientY: 400 }] });
    fireEvent.touchEnd(view, { changedTouches: [{ clientX: 200, clientY: 410 }] });
    expect(screen.getByRole('button', { name: /^Primi/, current: true })).toBeInTheDocument();
  });

  test('disclaimer allergeni presente sulla slide e nei dettagli', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    expect(within(screen.getAllByTestId('dish-slide')[0]).getByText(ALLERGEN_DISCLAIMER)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Dettagli' })[0]);
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByText(ALLERGEN_DISCLAIMER)).toBeInTheDocument();
    expect(sheet).toHaveTextContent('Frutta a guscio');
    expect(sheet).toHaveTextContent('Fassona piemontese battuta al coltello');
  });

  test('dettagli: contorno abbinato e "Nessun allergene dichiarato"', () => {
    render(<ClientApp />);
    enterCategory('Secondi');
    fireEvent.click(screen.getAllByRole('button', { name: 'Dettagli' })[0]); // Tagliata
    expect(screen.getByRole('dialog')).toHaveTextContent('Patate al forno con rosmarino');
    fireEvent.keyDown(window, { key: 'Escape' });
    return waitFor(() => expect(screen.queryByRole('dialog')).toBeNull()).then(() => {
      fireEvent.click(screen.getByRole('button', { name: /^Antipasti/ }));
      fireEvent.click(screen.getAllByRole('button', { name: 'Dettagli' })[3]); // Insalata di ceci, allergens []
      expect(screen.getByRole('dialog')).toHaveTextContent('Nessun allergene dichiarato');
    });
  });
});

describe('Vista a lista', () => {
  test('si passa alla lista con il pulsante: righe della categoria corrente; tocco → scheda del piatto sopra la lista', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    toList();
    const list = screen.getByTestId('listview');
    fireEvent.click(within(list).getByRole('button', { name: /Polpettine di vitello alla piastra/ }));
    expect(within(screen.getByRole('dialog')).getByRole('heading', { name: /Polpettine di vitello alla piastra/ })).toBeInTheDocument();
    expect(screen.getByTestId('listview')).toBeInTheDocument();
  });

  test('categorie e scheda finale "Offerte" con piatti toccabili', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    toList();
    const list = screen.getByTestId('listview');
    const tabs = within(list).getAllByRole('tab');
    expect(tabs[tabs.length - 1]).toHaveTextContent('Offerte');
    fireEvent.click(tabs[tabs.length - 1]);
    expect(list).toHaveTextContent('Menu degustazione');
    expect(list).toHaveTextContent('4 portate e 2 calici');
    fireEvent.click(within(list).getAllByRole('button', { name: /Tiramisù della casa/ })[0]);
    expect(within(screen.getByRole('dialog')).getByRole('heading', { name: /Tiramisù della casa/ })).toBeInTheDocument();
  });

  test('si torna allo scorrimento nella categoria scelta in lista; la scelta resta per la sessione', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    toList();
    fireEvent.click(within(screen.getByTestId('listview')).getByRole('tab', { name: 'Primi' }));
    toScroll();
    expect(screen.getByRole('button', { name: /^Primi/, current: true })).toBeInTheDocument();
    expect(screen.queryByTestId('listview')).toBeNull();
    toList();
    fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    // Tornato al benvenuto, "Sfoglia il menu" riapre la vista scelta per ultima.
    fireEvent.click(screen.getByRole('button', { name: 'Sfoglia il menu' }));
    expect(screen.getByTestId('listview')).toBeInTheDocument();
  });

  test('la lista spiega che i piatti si toccano: frase d\'aiuto e freccia; la frase sparisce dopo il primo piatto aperto', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    toList();
    const list = screen.getByTestId('listview');
    expect(list).toHaveTextContent('Tocca un piatto per foto, dettagli e vino');
    expect(list.querySelectorAll('.row__chev').length).toBeGreaterThan(0);
    fireEvent.click(within(list).getByRole('button', { name: /Polpettine di vitello alla piastra/ }));
    expect(screen.getByTestId('listview')).not.toHaveTextContent('Tocca un piatto per foto');
    expect(screen.getByTestId('listview').querySelectorAll('.row__chev').length).toBeGreaterThan(0);
  });

  test('al primo accesso si parte dallo scorrimento; la scelta della lista resta al ritorno in home', () => {
    render(<ClientApp />);
    fireEvent.click(screen.getByRole('button', { name: 'Sfoglia il menu' }));
    expect(screen.getByTestId('immersive')).toBeInTheDocument();
    toList();
    fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(screen.queryByRole('button', { name: /Preferisci/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Sfoglia il menu' }));
    expect(screen.getByTestId('listview')).toBeInTheDocument();
  });

});

describe('Etichetta dei piatti consigliati', () => {
  test('usa quella scelta dal ristoratore su slide e scheda; senza, quella predefinita', () => {
    update(s => { s.identity.pushedLabel = 'La scelta di Marco'; });
    render(<ClientApp />);
    enterCategory('Antipasti');
    const slides = document.querySelectorAll('.slide');
    expect(slides[0]).toHaveTextContent('La scelta di Marco');
    expect(slides[0]).not.toHaveTextContent('Consigliato dallo chef');
    fireEvent.click(screen.getAllByRole('button', { name: /Dettagli/ })[0]);
    expect(screen.getByRole('dialog')).toHaveTextContent('La scelta di Marco');
  });
});

describe('Doppio tocco sulla foto', () => {
  const tap = (el: Element, x = 100, y = 200) => {
    fireEvent.pointerDown(el, { clientX: x, clientY: y });
    fireEvent.pointerUp(el, { clientX: x, clientY: y });
  };
  test('salva il piatto con un cuore che appare; un secondo doppio tocco non lo toglie', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    const slide = document.querySelector('[data-testid="dish-slide"]')!;
    tap(slide);
    expect(getOrder()).toEqual([]); // un tocco solo non fa nulla
    tap(slide);
    expect(getOrder()).toHaveLength(1);
    expect(slide.querySelector('.like-burst')).not.toBeNull();
    tap(slide); tap(slide);
    expect(getOrder()).toHaveLength(1);
  });
  test('toccare i pulsanti o scorrere non conta come doppio tocco', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    const slide = document.querySelector('[data-testid="dish-slide"]')!;
    const btn = within(slide as HTMLElement).getByRole('button', { name: 'Dettagli' });
    tap(btn); tap(btn);
    expect(getOrder()).toEqual([]);
    fireEvent.pointerDown(slide, { clientX: 100, clientY: 300 });
    fireEvent.pointerUp(slide, { clientX: 100, clientY: 120 }); // scorrimento
    tap(slide);
    expect(getOrder()).toEqual([]);
  });
});

describe('Prezzi', () => {
  test('sul menu del cliente i prezzi sono in oro e senza il simbolo dell\'euro', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    const price = document.querySelector('.slide__price')!;
    expect(price).toHaveTextContent(/^\d+(,\d\d)?$/);
    expect(document.querySelector('.slide__price')!.textContent).not.toContain('€');
    toList();
    const rows = [...document.querySelectorAll('.row__price')];
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every(r => !r.textContent!.includes('€'))).toBe(true);
  });
});

describe('Scheda del piatto', () => {
  const openDetails = (name: RegExp) => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    toList();
    fireEvent.click(within(screen.getByTestId('listview')).getByRole('button', { name }));
    return screen.getByRole('dialog');
  };

  test('foto in alto e messaggio del Maître con l\'abbinamento (senza pulsante doppio)', () => {
    const sheet = openDetails(/Battuta di Fassona/);
    expect(sheet.querySelector('.details__photo img')).not.toBeNull();
    const note = within(sheet).getByTestId('maitre-note');
    expect(note).toHaveTextContent('Il Maître consiglia');
    expect(note).toHaveTextContent('Con questo, come primo Spaghetti alla carbonara e un calice di Franciacorta');
    expect(within(sheet).queryByRole('button', { name: 'Vino abbinato' })).toBeNull();
  });

  test('con vino e contorno: il Maître li consiglia insieme e sotto si salvano al volo', () => {
    render(<ClientApp />);
    enterCategory('Secondi');
    toList();
    fireEvent.click(within(screen.getByTestId('listview')).getByRole('button', { name: /Cotoletta alla milanese/ }));
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByTestId('maitre-note')).toHaveTextContent(/come contorno .+ e un calice di /);
    fireEvent.click(within(sheet).getByRole('button', { name: /^Salva nella mia selezione: Insalata/ }));
    expect(within(sheet).getByRole('button', { name: /^Togli dalla mia selezione: Insalata/ })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: /^Salva nella mia selezione: Franciacorta|^Salva nella mia selezione: \w/ })).toBeInTheDocument();
  });

  test('un contorno o un vino aperti dalla scheda si sovrappongono; chiudendoli si torna alla scheda di prima', () => {
    render(<ClientApp />);
    enterCategory('Secondi');
    toList();
    fireEvent.click(within(screen.getByTestId('listview')).getByRole('button', { name: /Cotoletta alla milanese/ }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    const body = document.querySelector('.sheet__body') as HTMLElement;
    body.scrollTop = 120;
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Insalata mista dell'orto/ }));
    const dialogs = screen.getAllByRole('dialog', { hidden: true })
    expect(dialogs).toHaveLength(2);
    expect(dialogs[0]).toHaveAttribute('aria-label', 'Cotoletta alla milanese');
    expect(dialogs[1]).toHaveAttribute('aria-label', "Insalata mista dell'orto");
    expect(document.querySelectorAll('.sheet-layer')[0]).toHaveAttribute('aria-hidden', 'true');
    fireEvent.keyDown(window, { key: 'Escape' }); // chiude solo la scheda in cima
    const back = screen.getAllByRole('dialog');
    expect(back).toHaveLength(1);
    expect(back[0]).toHaveAttribute('aria-label', 'Cotoletta alla milanese');
    expect((document.querySelector('.sheet__body') as HTMLElement).scrollTop).toBe(120);
  });

  test('da "Dettagli" sulla slide la foto non si ripete', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    fireEvent.click(screen.getAllByRole('button', { name: 'Dettagli' })[0]);
    const sheet = screen.getByRole('dialog');
    expect(sheet.querySelector('.details__photo')).toBeNull();
    expect(within(sheet).getByTestId('maitre-note')).toBeInTheDocument();
  });

  test('il messaggio del Maître non è un pulsante: il vino si apre dalla sua riga, con calice e bottiglia', () => {
    const sheet = openDetails(/Battuta di Fassona/);
    expect(within(sheet).getByTestId('maitre-note').tagName).not.toBe('BUTTON');
    fireEvent.click(within(sheet).getByTestId('maitre-note'));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    const row = within(sheet).getByRole('button', { name: /^Franciacorta/ });
    expect(row).toHaveTextContent(/Calice 12 · Bottiglia \d+/);
    fireEvent.click(row);
    // Si apre la scheda del vino, sopra quella del piatto.
    const open = screen.getAllByRole('dialog');
    expect(open[open.length - 1]).toHaveAttribute('aria-label', 'Franciacorta Brut Cuvée Prestige');
  });

  test('il pulsante VINO mostra solo i vini consigliati per quel piatto (uno o più), ciascuno salvabile', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    fireEvent.click(screen.getAllByRole('button', { name: 'Vino abbinato' })[0]);
    const sheet = screen.getByRole('dialog');
    expect(sheet).toHaveTextContent('Il Maître consiglia');
    expect(sheet).not.toHaveTextContent('Battuta di Fassona');
    expect(sheet).toHaveTextContent('I vini per questo piatto');
    expect(sheet).toHaveTextContent('Franciacorta o Prosecco'); // la descrizione vale per entrambi i vini
    expect(sheet).toHaveTextContent('Franciacorta Brut Cuvée Prestige');
    expect(sheet).toHaveTextContent('Valdobbiadene Prosecco');
    expect(within(sheet).queryByRole('button', { name: /Salva nella mia selezione: Battuta/ })).toBeNull();
    expect(within(sheet).queryByText('Salva tutti e due')).toBeNull();
    fireEvent.click(within(sheet).getByRole('button', { name: /^Salva nella mia selezione: Franciacorta/ }));
    expect(within(sheet).getByRole('button', { name: /^Togli dalla mia selezione: Franciacorta/ })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: /^Salva nella mia selezione: Valdobbiadene/ })).toBeInTheDocument();
  });


  test('un vino non ha il messaggio di abbinamento', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    toList();
    fireEvent.click(within(screen.getByTestId('listview')).getByRole('tab', { name: /^Vini/ }));
    const first = within(screen.getByTestId('listview')).getAllByRole('button').find(b => b.classList.contains('row'))!;
    fireEvent.click(first);
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).queryByTestId('maitre-note')).toBeNull();
    expect(within(sheet).queryByRole('button', { name: 'Vino abbinato' })).toBeNull();
  });
});

describe('Rifiniture (revisione finale)', () => {
  test('uno swipe che parte dalla fila delle categorie non cambia categoria (M3)', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    const strip = screen.getByRole('navigation', { name: 'Categorie del menu' });
    fireEvent.touchStart(strip, { touches: [{ clientX: 300, clientY: 80 }] });
    fireEvent.touchEnd(strip, { changedTouches: [{ clientX: 150, clientY: 80 }] });
    fireEvent.pointerDown(strip, { pointerType: 'mouse', button: 0, clientX: 300, clientY: 80 });
    fireEvent.pointerUp(strip, { pointerType: 'mouse', clientX: 150, clientY: 80 });
    expect(screen.getByRole('button', { name: /^Antipasti/, current: true })).toBeInTheDocument();
  });

  test('il logo, se c\'è, compare nel benvenuto e nella barra in alto (I3)', async () => {
    update(s => { s.identity.logo = { kind: 'image', src: 'https://example.test/logo.png' }; });
    render(<ClientApp />);
    const logo = await screen.findByRole('img', { name: 'Osteria del Borgo' });
    expect(logo).toHaveAttribute('src', 'https://example.test/logo.png');
    expect(screen.getByRole('heading', { level: 1 })).toContainElement(logo);
    enterCategory('Antipasti');
    const brand = screen.getByRole('button', { name: /Osteria del Borgo, torna al benvenuto/ });
    expect(await within(brand).findByRole('img', { name: 'Osteria del Borgo' })).toHaveAttribute('src', 'https://example.test/logo.png');
  });

  test('il pulsante Home in alto riporta al benvenuto', () => {
    render(<ClientApp />);
    enterCategory('Antipasti');
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Osteria del Borgo');
    expect(screen.getByRole('button', { name: 'Sfoglia il menu' })).toBeInTheDocument();
  });

  test('senza logo resta il nome', () => {
    render(<ClientApp />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Osteria del Borgo');
    expect(screen.queryByRole('img', { name: 'Osteria del Borgo' })).toBeNull();
  });

  test('il colore del testo sull\'accento si adatta al colore scelto', () => {
    update(s => { s.identity.accent = '#1a237e'; });
    const { container } = render(<ClientApp />);
    const root = container.querySelector('.client') as HTMLElement;
    expect(root.style.getPropertyValue('--accent')).toBe('#1a237e');
    expect(root.style.getPropertyValue('--on-accent')).toBe('#ffffff');
  });

  test('dettagli di un piatto esaurito: "Esaurito", niente aggiunta (M5)', () => {
    const carbonara = { ...SEED.dishes.find(d => d.id === 'd-carbonara')!, available: false };
    render(<DishDetailsSheet dish={carbonara} onClose={() => {}} onOpenDish={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Salva nella mia selezione' })).toBeNull();
    const btn = screen.getByRole('button', { name: /Esaurito/ });
    expect(btn).toBeDisabled();
    fireEvent.click(btn);
    expect(getOrder()).toEqual([]);
  });
});

describe('Home: il locale', () => {
  test('mostra orari, indirizzo, Wi-Fi e il pulsante Chiama', () => {
    render(<ClientApp />);
    const sec = screen.getByRole('heading', { name: 'Il locale' }).closest('section')!;
    expect(sec).toHaveTextContent('Lun–Ven');
    expect(within(sec).getByRole('link', { name: /Via del Borgo 12/ })).toHaveAttribute('href', expect.stringContaining('maps.google.com'));
    expect(within(sec).getByRole('link', { name: /Chiama/ })).toHaveAttribute('href', 'tel:+390551234567');
    expect(within(sec).getByRole('button', { name: 'Copia la password del Wi-Fi' })).toBeInTheDocument();
  });

  test('senza informazioni il blocco non compare', () => {
    act(() => update(s => { delete s.identity.info; }));
    render(<ClientApp />);
    expect(screen.queryByRole('heading', { name: 'Il locale' })).toBeNull();
  });
});

describe('Barra in basso: Menu', () => {
  test('"Foto" porta alla vista fotografica, anche dalla lista; sulla home la barra non c\'è', () => {
    render(<ClientApp />);
    expect(screen.queryByRole('button', { name: 'Menu foto' })).not.toBeInTheDocument(); // sulla home niente barra
    fireEvent.click(screen.getByRole('button', { name: 'Sfoglia il menu' }));
    expect(screen.getByTestId('immersive')).toBeInTheDocument();
    toList();
    expect(screen.getByTestId('listview')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Menu foto' }));
    expect(screen.getByTestId('immersive')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Menu lista' })).toHaveTextContent('Lista');
  });
});


describe('Filtri accanto a Home', () => {
  test('il pulsante apre il pannello, e scelto un filtro ne mostra il numero', () => {
    render(<ClientApp />);
    fireEvent.click(screen.getByRole('button', { name: 'Sfoglia il menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Filtri (0)' }));
    const sheet = screen.getByRole('dialog', { name: 'Filtri' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Vegetariano' }));
    expect(screen.getByRole('button', { name: 'Filtri (1)' })).toBeInTheDocument();
  });
});
