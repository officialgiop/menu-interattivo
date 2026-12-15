import type { AllergenId, Dish, MediaRef, MenuState, Pairing, Tag, WineInfo } from '../domain/types';

const img = (photoId: string): MediaRef => ({
  kind: 'image',
  src: `https://images.unsplash.com/photo-${photoId}?w=900&q=70`,
});
const vid = (pexelsId: number): MediaRef => ({
  kind: 'video',
  src: `https://videos.pexels.com/video-files/${pexelsId}/${pexelsId}-hd_720_1280_24fps.mp4`,
});

interface DishInput {
  id: string;
  cat: string;
  order: number;
  name: string;
  short: string;
  long: string;
  price: number;
  media: MediaRef[];
  allergens: AllergenId[];
  tags?: Tag[];
  pushed?: boolean;
  dailySpecial?: boolean;
  pairing?: Pairing;
}

const dish = (i: DishInput): Dish => ({
  id: i.id,
  categoryId: i.cat,
  name: i.name,
  shortDescription: i.short,
  longDescription: i.long,
  price: i.price,
  media: i.media,
  allergens: i.allergens,
  tags: i.tags ?? [],
  available: true,
  pushed: i.pushed ?? false,
  dailySpecial: i.dailySpecial ?? false,
  order: i.order,
  pairing: i.pairing ?? null,
  wine: null,
});

interface WineInput {
  id: string;
  order: number;
  name: string;
  short: string;
  long: string;
  media: MediaRef[];
  wine: WineInfo;
  pushed?: boolean;
}

const wine = (i: WineInput): Dish => ({
  id: i.id,
  categoryId: 'cat-vini',
  name: i.name,
  shortDescription: i.short,
  longDescription: i.long,
  price: null,
  media: i.media,
  allergens: ['solfiti'],
  tags: [],
  available: true,
  pushed: i.pushed ?? false,
  dailySpecial: false,
  order: i.order,
  pairing: null,
  wine: i.wine,
});

const A = 'cat-antipasti';
const P = 'cat-primi';
const S = 'cat-secondi';
const C = 'cat-contorni';
const D = 'cat-dolci';
const B = 'cat-bibite';

const dishes: Dish[] = [
  // ───────── Antipasti ─────────
  dish({
    id: 'd-tagliere-borgo', cat: A, order: 0, name: 'Tagliere del Borgo', price: 18,
    short: 'Salumi toscani, pecorino stagionato e mostarda di fichi.',
    long: 'Prosciutto crudo tagliato a coltello, finocchiona, lardo di Colonnata e pecorino di fossa, accompagnati da mostarda di fichi e miele di castagno. Servito con schiacciata calda.',
    media: [img('1541529086526-db283c563270'), img('1486297678162-eb2a19b0a32d')],
    allergens: ['glutine', 'latte', 'senape', 'solfiti'],
    pairing: { wineId: 'w-chianti', sideId: 'd-pappardelle-ragu', altWineIds: ['w-montepulciano'], winesReason: 'Due rossi morbidi e fruttati, il Chianti Classico e il Montepulciano, sgrassano i salumi e sposano la sapidità del pecorino.', reason: 'La freschezza e il tannino morbido del Chianti Classico sgrassano i salumi e sposano il pecorino.' },
  }),
  dish({
    id: 'd-battuta-fassona', cat: A, order: 1, name: 'Battuta di Fassona al coltello', price: 17, pushed: true,
    short: 'Carne cruda piemontese, tuorlo marinato e nocciole tostate.',
    long: 'Fassona piemontese battuta al coltello, condita con olio extravergine, scorza di limone e capperi di Pantelleria. Completata da tuorlo marinato e nocciole del Piemonte tostate.',
    media: [img('1546010361-3b7b468209e3')],
    allergens: ['uova', 'senape', 'frutta_guscio', 'solfiti'],
    pairing: { wineId: 'w-franciacorta', sideId: 'd-carbonara', altWineIds: ['w-prosecco'], winesReason: 'Le bollicine, Franciacorta o Prosecco, puliscono il palato e bilanciano la dolcezza della carne cruda.', reason: 'Le bollicine fini del Franciacorta puliscono il palato e bilanciano la dolcezza della carne cruda.' },
  }),
  dish({
    id: 'd-vellutata-piselli', cat: A, order: 2, name: 'Vellutata di piselli e menta', price: 12,
    short: 'Crema di piselli primaverili con grissino croccante.',
    long: 'Piselli freschi stufati con cipolla di Tropea e finiti con menta e un filo di olio extravergine. Serviti con grissino fatto in casa e un cucchiaio di stracciatella.',
    media: [img('1626200419199-391ae4be7a41')],
    allergens: ['glutine', 'latte', 'sedano'], tags: ['vegetariano', 'leggero'],
    pairing: { wineId: 'w-vermentino', sideId: 'd-risotto-asparagi', altWineIds: ['w-gavi'], winesReason: 'Vermentino e Gavi, due bianchi freschi e sapidi, rinfrescano la dolcezza dei piselli e ne esaltano la menta.', reason: 'Il Vermentino, sapido e floreale, rinfresca la dolcezza dei piselli e ne esalta la menta.' },
  }),
  dish({
    id: 'd-insalata-ceci', cat: A, order: 3, name: 'Insalata di ceci, avocado e verdure croccanti', price: 13,
    short: 'Ceci toscani, avocado, pomodorini e germogli, limone e olio nuovo.',
    long: 'Ceci cotti a bassa temperatura, avocado, pomodorini datterini, ravanelli, germogli freschi e semi di zucca tostati, conditi con limone e olio extravergine nuovo. Un piatto fresco, sazia senza appesantire.',
    media: [img('1512621776951-a57141f2eefd')],
    allergens: [], tags: ['vegetariano', 'vegano', 'leggero'],
    pairing: { wineId: 'w-gavi', sideId: 'd-farfalle-pesto', altWineIds: ['w-verdicchio'], winesReason: 'Gavi e Verdicchio, bianchi di buona acidità, sostengono la freschezza dell\'avocado e del limone.', reason: 'Un bianco di buona acidità come il Gavi sostiene la freschezza dell\'avocado e del limone.' },
  }),
  dish({
    id: 'd-polpettine-vitello', cat: A, order: 4, name: 'Polpettine di vitello alla piastra', price: 14,
    short: 'Piccole polpette dorate su letto di rucola selvatica.',
    long: 'Vitello piemontese e mortadella, impastati con pane, parmigiano e noce moscata, scottati alla piastra e serviti con rucola e una salsa leggera al pomodoro.',
    media: [img('1529042410759-befb1204b468')],
    allergens: ['glutine', 'uova', 'latte', 'sedano'], tags: ['bambini'],
    pairing: { wineId: 'w-montepulciano', sideId: 'd-lasagna', altWineIds: ['w-chianti'], winesReason: 'Montepulciano e Chianti Classico, rossi morbidi e fruttati, accompagnano la sapidità della carne senza coprirla.', reason: 'Il Montepulciano, morbido e fruttato, accompagna la sapidità della carne senza coprirla.' },
  }),

  // ───────── Primi ─────────
  dish({
    id: 'd-spaghettoni-burrata', cat: P, order: 0, name: 'Spaghettoni, burrata e guanciale croccante', price: 18,
    short: 'Spaghettoni di Gragnano, burrata pugliese, asparagi e guanciale.',
    long: 'Spaghettoni trafilati al bronzo mantecati con punte di asparago, completati con burrata pugliese e guanciale croccante. Cremoso, sapido, con una nota verde.',
    media: [vid(6222175), img('1481931098730-318b6f776db0')],
    allergens: ['glutine', 'latte'],
    pairing: { wineId: 'w-verdicchio', sideId: 'd-tagliata', altWineIds: ['w-vermentino'], winesReason: 'Verdicchio e Vermentino, sapidi e floreali, reggono la cremosità della burrata.', reason: 'Il Verdicchio, con la sua sapidità e il finale di mandorla, regge la cremosità della burrata.' },
  }),
  dish({
    id: 'd-carbonara', cat: P, order: 1, name: 'Spaghetti alla carbonara', price: 17, pushed: true,
    short: 'Guanciale croccante, tuorli, pecorino romano e pepe nero.',
    long: 'Ricetta romana senza panna: tuorli di galline ruspanti, pecorino romano DOP, guanciale croccante e pepe nero macinato al momento. Mantecata sul fuoco, servita subito.',
    media: [vid(6216452), img('1612874742237-6526221588e3')],
    allergens: ['glutine', 'uova', 'latte'], tags: ['bambini'],
    pairing: { wineId: 'w-pinotgrigio', sideId: 'd-maiale-mele', altWineIds: ['w-verdicchio'], winesReason: 'Pinot Grigio e Verdicchio, asciutti e minerali, tagliano la ricchezza di uova e pecorino.', reason: 'Il Pinot Grigio, asciutto e minerale, taglia la ricchezza di uova e pecorino.' },
  }),
  dish({
    id: 'd-risotto-asparagi', cat: P, order: 2, name: 'Risotto agli asparagi e Parmigiano 36 mesi', price: 19,
    short: 'Carnaroli mantecato, asparagi di stagione e scaglie di Parmigiano.',
    long: 'Riso Carnaroli tostato e cotto in brodo vegetale, mantecato con burro e Parmigiano Reggiano 36 mesi. Asparagi verdi a rondelle e punte croccanti per finire.',
    media: [img('1476124369491-e7addf5db371')],
    allergens: ['latte', 'sedano', 'solfiti'], tags: ['vegetariano'], pushed: true,
    pairing: { wineId: 'w-gavi', sideId: 'd-cotoletta', altWineIds: ['w-pinotgrigio'], winesReason: 'Gavi e Pinot Grigio, minerali e agrumati, ripuliscono la cremosità del risotto e valorizzano gli asparagi.', reason: 'Il Gavi, minerale e agrumato, ripulisce la cremosità del risotto e valorizza gli asparagi.' },
  }),
  dish({
    id: 'd-risotto-gamberi', cat: P, order: 3, name: 'Risotto ai gamberi rossi e limone', price: 22, dailySpecial: true,
    short: 'Gamberi rossi di Mazara, bisque leggera e scorza di limone.',
    long: 'Carnaroli mantecato con una bisque dei carapaci dei gamberi, finito con gamberi rossi di Mazara appena scottati e scorza di limone di Sorrento.',
    media: [img('1551326844-4df70f78d0e9')],
    allergens: ['crostacei', 'latte', 'sedano', 'solfiti'],
    pairing: { wineId: 'w-vermentino', sideId: 'd-salmone', altWineIds: ['w-franciacorta'], winesReason: 'Il Vermentino accompagna la dolcezza dei gamberi e riprende il limone; il Franciacorta ne sottolinea la finezza con le sue bollicine.', reason: 'La sapidità del Vermentino accompagna la dolcezza dei gamberi e riprende l\'agrume del limone.' },
  }),
  dish({
    id: 'd-pappardelle-ragu', cat: P, order: 4, name: 'Pappardelle al ragù di cinghiale', price: 20, pushed: true,
    short: 'Pasta all\'uovo tirata a mano con ragù di cinghiale al Chianti.',
    long: 'Pappardelle fresche tirate a mano ogni mattina, condite con un ragù di cinghiale marinato nel vino rosso e cotto lentamente per quattro ore con ginepro e alloro.',
    media: [vid(6221656), img('1551183053-bf91a1d81141')],
    allergens: ['glutine', 'uova', 'sedano', 'solfiti'],
    pairing: { wineId: 'w-brunello', sideId: 'd-brasato', altWineIds: ['w-barolo'], winesReason: 'Brunello e Barolo hanno la struttura giusta per un ragù di selvaggina lungamente cotto.', reason: 'Un Brunello di Montalcino ha la struttura giusta per un ragù di selvaggina lungamente cotto.' },
  }),
  dish({
    id: 'd-lasagna', cat: P, order: 5, name: 'Lasagna della domenica', price: 16,
    short: 'Sfoglia all\'uovo, ragù alla bolognese e besciamella.',
    long: 'Sfoglia verde tirata a mattarello, ragù di manzo e maiale cotto sei ore, besciamella setosa e Parmigiano Reggiano. Gratinata al forno finché non si forma la crosticina.',
    media: [img('1574894709920-11b28e7367e3')],
    allergens: ['glutine', 'uova', 'latte', 'sedano'], tags: ['bambini'],
    pairing: { wineId: 'w-chianti', sideId: 'd-cotoletta', altWineIds: ['w-montepulciano'], winesReason: 'L\'acidità del Chianti Classico e la morbidezza del Montepulciano bilanciano la ricchezza di ragù e besciamella.', reason: 'L\'acidità del Chianti Classico bilancia la ricchezza di ragù e besciamella.' },
  }),
  dish({
    id: 'd-farfalle-pesto', cat: P, order: 6, name: 'Farfalle al pesto di basilico e pomodorini', price: 15,
    short: 'Pesto genovese fatto al mortaio con pomodorini datterini.',
    long: 'Pesto preparato al mortaio con basilico genovese DOP, pinoli, Parmigiano e olio ligure, con pomodorini datterini confit. Un piatto estivo e profumato.',
    media: [img('1473093295043-cdd812d0e601')],
    allergens: ['glutine', 'latte', 'frutta_guscio'], tags: ['vegetariano', 'bambini'],
    pairing: { wineId: 'w-vermentino', sideId: 'd-cotoletta', altWineIds: ['w-gavi'], winesReason: 'Vermentino e Gavi, bianchi freschi e aromatici, sono i compagni naturali del basilico.', reason: 'Il Vermentino, ligure di carattere, è il compagno naturale del basilico.' },
  }),

  // ───────── Secondi ─────────
  dish({
    id: 'd-tagliata', cat: S, order: 0, name: 'Tagliata di controfiletto con rucola e Grana', price: 26, pushed: true,
    short: 'Manzo scottato alla brace, rucola, scaglie di Grana e sale di Maldon.',
    long: 'Controfiletto di manzo piemontese frollato 30 giorni, scottato alla brace, affettato e servito con rucola selvatica, scaglie di Grana Padano e sale di Maldon.',
    media: [img('1558030006-450675393462')],
    allergens: ['latte'],
    pairing: { wineId: 'w-barolo', sideId: 'd-patate-forno', altWineIds: ['w-brunello'], winesReason: 'Barolo e Brunello hanno tannino e struttura per la carne alla brace.', reason: 'Il Barolo ha tannino e struttura per la carne alla brace; le patate al rosmarino completano il piatto.' },
  }),
  dish({
    id: 'd-cotoletta', cat: S, order: 1, name: 'Cotoletta alla milanese', price: 24,
    short: 'Costoletta di vitello con osso, impanata e dorata nel burro chiarificato.',
    long: 'Costoletta di vitello con l\'osso, battuta, impanata e fritta nel burro chiarificato, come vuole la tradizione milanese. Servita con spicchio di limone.',
    media: [img('1599921841143-819065a55cc6')],
    allergens: ['glutine', 'uova', 'latte'], tags: ['bambini'],
    pairing: { wineId: 'w-franciacorta', sideId: 'd-insalata-mista', altWineIds: ['w-chianti'], winesReason: 'Il Franciacorta rinfresca la panatura; il Chianti Classico ne sostiene la sapidità con la sua acidità.', reason: 'Le bollicine del Franciacorta rinfrescano la panatura; l\'insalata mista alleggerisce il piatto.' },
  }),
  dish({
    id: 'd-brasato', cat: S, order: 2, name: 'Brasato di manzo al Barolo', price: 25,
    short: 'Guancia di manzo brasata per otto ore nel Barolo, con il suo fondo.',
    long: 'Guancia di manzo marinata una notte nel Barolo con verdure e spezie, poi brasata lentamente per otto ore. Si scioglie in bocca, accompagnata dal suo fondo di cottura ridotto.',
    media: [img('1529692236671-f1f6cf9683ba')],
    allergens: ['sedano', 'solfiti'],
    pairing: { wineId: 'w-barolo', sideId: 'd-patate-forno', altWineIds: ['w-amarone'], winesReason: 'Barolo e Amarone, ampi e speziati, ripetono e amplificano le note del brasato.', reason: 'Vino in cottura e nel bicchiere: il Barolo ripete e amplifica le note speziate del brasato.' },
  }),
  dish({
    id: 'd-salmone', cat: S, order: 3, name: 'Salmone scottato con verdure di stagione', price: 23,
    short: 'Trancio di salmone norvegese, verdure croccanti e agrumi.',
    long: 'Trancio di salmone cotto a bassa temperatura e scottato sulla pelle, servito su tagliolini di zucchine e carote, con emulsione di lime e olio extravergine.',
    media: [img('1519708227418-c8fd9a32b7a2')],
    allergens: ['pesce'], tags: ['leggero'],
    pairing: { wineId: 'w-pinotgrigio', sideId: 'd-spinaci', altWineIds: ['w-vermentino'], winesReason: 'Pinot Grigio e Vermentino, bianchi puliti e sapidi, accompagnano il pesce senza coprirlo.', reason: 'Un bianco friulano pulito accompagna il pesce senza coprirlo; gli spinaci saltati ne completano il gusto.' },
  }),
  dish({
    id: 'd-maiale-mele', cat: S, order: 4, name: 'Costoletta di maiale con mele caramellate', price: 21,
    short: 'Maiale nero grigliato, mele renette e broccoletti ripassati.',
    long: 'Costoletta di maiale nero grigliata, accompagnata da mele renette caramellate al burro, cipolla brasata e broccoletti ripassati in padella con aglio e peperoncino.',
    media: [img('1432139555190-58524dae6a55')],
    allergens: ['latte'],
    pairing: { wineId: 'w-verdicchio', sideId: 'd-verdure-grigliate', altWineIds: ['w-pinotgrigio'], winesReason: 'Verdicchio e Pinot Grigio, freschi e sapidi, contrastano la dolcezza delle mele e la succosità del maiale.', reason: 'La freschezza del Verdicchio contrasta la dolcezza delle mele e la succosità del maiale.' },
  }),

  // ───────── Contorni ─────────
  dish({
    id: 'd-patate-forno', cat: C, order: 0, name: 'Patate al forno con rosmarino', price: 7,
    short: 'Patate novelle croccanti, rosmarino e aglio in camicia.',
    long: 'Patate novelle tagliate a spicchi, arrostite in forno con rosmarino fresco, aglio in camicia e olio extravergine fino a doratura.',
    media: [img('1518977676601-b53f82aba655')],
    allergens: [], tags: ['vegetariano', 'vegano', 'bambini'],
    pairing: { wineId: 'w-chianti', sideId: null, reason: 'Il Chianti Classico, di buon tannino, sostiene la croccantezza e il rosmarino delle patate.' },
  }),
  dish({
    id: 'd-spinaci', cat: C, order: 1, name: 'Spinaci saltati all\'aglio', price: 7,
    short: 'Spinaci freschi ripassati in padella con aglio e olio.',
    long: 'Spinaci novelli saltati in padella con aglio, olio extravergine e un pizzico di peperoncino.',
    media: [img('1576045057995-568f588f82fb')],
    allergens: [], tags: ['vegetariano', 'vegano', 'leggero'],
    pairing: { wineId: 'w-pinotgrigio', sideId: null, reason: 'Un Pinot Grigio asciutto e pulito accompagna la sapidità degli spinaci saltati all\'aglio.' },
  }),
  dish({
    id: 'd-panzanella', cat: C, order: 2, name: 'Panzanella toscana', price: 8,
    short: 'Pane raffermo, pomodori maturi, cipolla rossa e basilico.',
    long: 'Pane toscano raffermo ammollato, pomodori maturi, cetriolo, cipolla rossa di Certaldo e basilico, conditi con aceto di vino rosso e olio extravergine.',
    media: [img('1592417817098-8fd3d9eb14a5')],
    allergens: ['glutine', 'solfiti'], tags: ['vegetariano', 'vegano', 'leggero'],
    pairing: { wineId: 'w-vermentino', sideId: null, reason: 'La freschezza sapida del Vermentino riprende il pomodoro e il basilico della panzanella.' },
  }),
  dish({
    id: 'd-verdure-grigliate', cat: C, order: 3, name: 'Verdure grigliate di stagione', price: 8,
    short: 'Zucchine, melanzane e peperoni alla brace.',
    long: 'Selezione di verdure di stagione grigliate e condite con olio extravergine, aceto balsamico di Modena IGP ed erbe aromatiche.',
    media: [img('1590779033100-9f60a05a013d')],
    allergens: ['solfiti'], tags: ['vegetariano', 'vegano', 'leggero'],
    pairing: { wineId: 'w-verdicchio', sideId: null, reason: 'Il Verdicchio, sapido e di buona acidità, esalta il gusto affumicato delle verdure alla griglia.' },
  }),
  dish({
    id: 'd-insalata-mista', cat: C, order: 4, name: 'Insalata mista dell\'orto', price: 6,
    short: 'Foglie tenere, pomodori, carote e ravanelli.',
    long: 'Insalatine novelle, pomodori, carote, cetrioli e ravanelli dell\'orto, conditi al momento con olio extravergine e limone.',
    media: [img('1540420773420-3366772f4999')],
    allergens: [], tags: ['vegetariano', 'vegano', 'leggero'],
    pairing: { wineId: 'w-gavi', sideId: null, reason: 'Il Gavi, minerale e agrumato, resta leggero con le verdure fresche dell\'orto.' },
  }),

  // ───────── Dolci ─────────
  dish({
    id: 'd-tiramisu', cat: D, order: 0, name: 'Tiramisù della casa', price: 9, pushed: true,
    short: 'Savoiardi, caffè, mascarpone e cacao amaro.',
    long: 'La ricetta classica: savoiardi inzuppati nel caffè espresso, crema di mascarpone e uova freschissime, cacao amaro. Preparato ogni mattina.',
    media: [img('1571877227200-a0d98ea607e9')],
    allergens: ['glutine', 'uova', 'latte'], tags: ['vegetariano'],
    pairing: { wineId: 'w-moscato', sideId: null, reason: 'Il Moscato d\'Asti, dolce e appena frizzante, accompagna il mascarpone senza appesantirlo e rinfresca il cacao.' },
  }),
  dish({
    id: 'd-panna-cotta', cat: D, order: 1, name: 'Panna cotta ai frutti rossi', price: 8,
    short: 'Panna cotta alla vaniglia con fragole e lamponi.',
    long: 'Panna fresca e baccello di vaniglia del Madagascar, cotta lentamente e servita con frutti rossi freschi marinati nello zucchero.',
    media: [img('1488477181946-6428a0291777')],
    allergens: ['latte'], tags: ['bambini'],
    pairing: { wineId: 'w-moscato', sideId: null, reason: 'Il Moscato d\'Asti, dolce e delicato, accompagna la cremosità della panna cotta e il frutto rosso.' },
  }),
  dish({
    id: 'd-torta-limone', cat: D, order: 2, name: 'Tarte al limone meringata', price: 8,
    short: 'Frolla burrosa, crema al limone di Sorrento e meringa dorata.',
    long: 'Base di frolla al burro, crema al limone di Sorrento e meringa italiana fiammeggiata al momento.',
    media: [img('1519915028121-7d3463d20b13')],
    allergens: ['glutine', 'uova', 'latte'], tags: ['vegetariano'],
    pairing: { wineId: 'w-prosecco', sideId: null, reason: 'Le bollicine del Prosecco Brut rinfrescano l\'agrume e bilanciano la dolcezza della meringa.' },
  }),
  dish({
    id: 'd-crostatine', cat: D, order: 3, name: 'Crostatine ai frutti di bosco', price: 8,
    short: 'Frolla croccante, crema chantilly e frutti di bosco.',
    long: 'Piccole crostate di pasta frolla, riempite con crema chantilly alla vaniglia e frutti di bosco freschi.',
    media: [img('1620980776848-84ac10194945')],
    allergens: ['glutine', 'uova', 'latte'], tags: ['vegetariano', 'bambini'],
    pairing: { wineId: 'w-moscato', sideId: null, reason: 'Il Moscato d\'Asti, dolce e aromatico, si sposa con la frutta di bosco e la frolla.' },
  }),
  dish({
    id: 'd-torta-pistacchio', cat: D, order: 4, name: 'Torta al pistacchio e lamponi', price: 9,
    short: 'Pan di Spagna al pistacchio di Bronte, crema e lamponi.',
    long: 'Pan di Spagna al pistacchio di Bronte, crema leggera alla vaniglia e lamponi freschi.',
    media: [img('1565958011703-44f9829ba187')],
    allergens: ['glutine', 'uova', 'latte', 'frutta_guscio'], tags: ['vegetariano'],
    pairing: { wineId: 'w-prosecco', sideId: null, reason: 'Il Prosecco, fresco e fruttato, alleggerisce la ricchezza del pistacchio.' },
  }),
  dish({
    id: 'd-gelato', cat: D, order: 5, name: 'Gelato artigianale', price: 7,
    short: 'Tre gusti a scelta: fior di latte, fragola, vaniglia.',
    long: 'Gelato preparato ogni giorno in laboratorio. Tre gusti a scelta tra fior di latte, fragola e vaniglia.',
    media: [img('1497034825429-c343d7c6a68f')],
    allergens: ['latte', 'uova'], tags: ['vegetariano', 'bambini'],
    pairing: { wineId: 'w-prosecco', sideId: null, reason: 'Un calice di Prosecco ben freddo rinfresca il palato dopo la dolcezza del gelato.' },
  }),

  // ───────── Bibite ─────────
  dish({
    id: 'd-acqua', cat: B, order: 0, name: 'Acqua minerale 75 cl', price: 3,
    short: 'Naturale o frizzante.', long: 'Acqua minerale in bottiglia di vetro da 75 cl, naturale o frizzante.',
    media: [img('1523362628745-0c100150b504')], allergens: [], tags: [],
  }),
  dish({
    id: 'd-birra', cat: B, order: 1, name: 'Birra artigianale 33 cl', price: 6,
    short: 'Bionda artigianale italiana, fresca e beverina.', long: 'Birra artigianale lager, equilibrata e beverina, servita in bottiglia da 33 cl.',
    media: [img('1608270586620-248524c67de9')], allergens: ['glutine'], tags: [],
  }),
  dish({
    id: 'd-cola', cat: B, order: 2, name: 'Cola in vetro', price: 4,
    short: 'Servita con ghiaccio e limone.', long: 'Cola in bottiglia di vetro, servita con ghiaccio e una fetta di limone.',
    media: [img('1581636625402-29b2a704ef13')], allergens: [], tags: ['bambini'],
  }),
  dish({
    id: 'd-spremuta', cat: B, order: 3, name: 'Spremuta d\'arancia', price: 5,
    short: 'Arance rosse di Sicilia spremute al momento.', long: 'Arance di Sicilia spremute al momento, senza zuccheri aggiunti.',
    media: [img('1600271886742-f049cd451bba')], allergens: [], tags: ['leggero'],
  }),
  dish({
    id: 'd-limonata', cat: B, order: 4, name: 'Limonata ai frutti rossi', price: 5,
    short: 'Limone, frutti rossi e timo, fatta in casa.', long: 'Limonata della casa con succo di limone, purea di frutti rossi e timo fresco.',
    media: [img('1595981267035-7b04ca84a82d')], allergens: [], tags: ['bambini'],
  }),
];

const wines: Dish[] = [
  wine({
    id: 'w-barolo', order: 0, name: 'Barolo Serralunga d\'Alba',
    short: 'Rosso strutturato di Nebbiolo: rosa, spezie e tannino fitto.',
    long: 'Nebbiolo in purezza da vigneti di Serralunga d\'Alba. Profumi di rosa, viola e liquirizia, tannino fitto e lungo finale. Ideale con carni brasate e arrosti.',
    media: [img('1553361371-9b22f78e8b1d')], pushed: true,
    wine: { type: 'rosso', glassPrice: 15, bottlePrice: 68, winery: 'Fontanafredda', region: 'Piemonte', vintage: 2019 },
  }),
  wine({
    id: 'w-brunello', order: 1, name: 'Brunello di Montalcino',
    short: 'Sangiovese di grande eleganza, ciliegia matura e sottobosco.',
    long: 'Sangiovese Grosso affinato a lungo in botti grandi. Note di ciliegia, cuoio e spezie dolci, con tannino elegante e persistente.',
    media: [img('1470158499416-75be9aa0c4db')], pushed: true,
    wine: { type: 'rosso', glassPrice: 16, bottlePrice: 78, winery: 'Col d\'Orcia', region: 'Toscana', vintage: 2018 },
  }),
  wine({
    id: 'w-amarone', order: 2, name: 'Amarone della Valpolicella Classico',
    short: 'Potente e vellutato, con ciliegia sotto spirito e cacao.',
    long: 'Uve Corvina e Rondinella appassite per oltre tre mesi. Sentori di ciliegia sotto spirito, cacao e spezie. Rosso da meditazione o da formaggi stagionati.',
    media: [img('1474722883778-792e7990302f')],
    wine: { type: 'rosso', glassPrice: 18, bottlePrice: 85, winery: 'Masi', region: 'Veneto', vintage: 2019 },
  }),
  wine({
    id: 'w-chianti', order: 3, name: 'Chianti Classico Riserva',
    short: 'Sangiovese fresco e sapido, amarena e violetta.',
    long: 'Sangiovese con piccole aggiunte di Canaiolo, affinato 24 mesi. Profumi di amarena, violetta e tabacco, ottima acidità: un vino da tutto pasto.',
    media: [img('1506377247377-2a5b3b417ebb')],
    wine: { type: 'rosso', glassPrice: 9, bottlePrice: 42, winery: 'Castello di Volpaia', region: 'Toscana', vintage: 2020 },
  }),
  wine({
    id: 'w-montepulciano', order: 4, name: 'Montepulciano d\'Abruzzo Modà',
    short: 'Rosso morbido e fruttato, prugna e spezie dolci.',
    long: 'Montepulciano in purezza, succoso e morbido, con note di prugna matura, mora e un finale speziato. Versatile e di facile beva.',
    media: [img('1586370434639-0fe43b2d32e6')],
    wine: { type: 'rosso', glassPrice: 7, bottlePrice: 28, winery: 'Talamonti', region: 'Abruzzo', vintage: 2021 },
  }),
  wine({
    id: 'w-vermentino', order: 5, name: 'Vermentino di Sardegna Costamolino',
    short: 'Bianco sapido e floreale, agrumi e macchia mediterranea.',
    long: 'Vermentino fresco e sapido, con profumi di fiori bianchi, agrumi e mandorla. Perfetto con pesce, crostacei e verdure.',
    media: [img('1566995541428-f2246c17cda1')],
    wine: { type: 'bianco', glassPrice: 7, bottlePrice: 30, winery: 'Argiolas', region: 'Sardegna', vintage: 2023 },
  }),
  wine({
    id: 'w-gavi', order: 6, name: 'Gavi del Comune di Gavi',
    short: 'Cortese minerale e agrumato, di grande freschezza.',
    long: 'Cortese in purezza, elegante e minerale, con note di mela verde, cedro e fiori bianchi. Freschezza e sapidità lo rendono ideale con antipasti e risotti.',
    media: [img('1515779122185-2390ccdf060b')],
    wine: { type: 'bianco', glassPrice: 9, bottlePrice: 40, winery: 'La Scolca', region: 'Piemonte', vintage: 2022 },
  }),
  wine({
    id: 'w-verdicchio', order: 7, name: 'Verdicchio dei Castelli di Jesi Classico',
    short: 'Bianco marchigiano sapido, con finale di mandorla.',
    long: 'Verdicchio da vigneti collinari, di bella struttura, con note di pesca bianca, erbe e un finale di mandorla amara.',
    media: [img('1504279577054-acfeccf8fc52')],
    wine: { type: 'bianco', glassPrice: 7, bottlePrice: 32, winery: 'Umani Ronchi', region: 'Marche', vintage: 2022 },
  }),
  wine({
    id: 'w-pinotgrigio', order: 8, name: 'Pinot Grigio',
    short: 'Pulito e minerale, pera e fiori di campo.',
    long: 'Pinot Grigio friulano di grande pulizia: pera, fiori di campo e una vena minerale. Beva asciutta e precisa.',
    media: [img('1528823872057-9c018a7a7553')],
    wine: { type: 'bianco', glassPrice: 9, bottlePrice: 40, winery: 'Jermann', region: 'Friuli-Venezia Giulia', vintage: 2023 },
  }),
  wine({
    id: 'w-franciacorta', order: 9, name: 'Franciacorta Brut Cuvée Prestige',
    short: 'Metodo classico cremoso, fine perlage e note di pane tostato.',
    long: 'Chardonnay, Pinot Nero e Pinot Bianco, rifermentati in bottiglia e affinati almeno 30 mesi sui lieviti. Perlage fine, sentori di crosta di pane e agrumi.',
    media: [img('1578911373434-0cb395d2cbfb')], pushed: true,
    wine: { type: 'bollicine', glassPrice: 12, bottlePrice: 58, winery: 'Ca\' del Bosco', region: 'Lombardia', vintage: null },
  }),
  wine({
    id: 'w-prosecco', order: 10, name: 'Valdobbiadene Prosecco Superiore Brut Rustico',
    short: 'Fresco e fragrante, mela verde e fiori d\'acacia.',
    long: 'Prosecco Superiore di Valdobbiadene, secco e fragrante, con note di mela, pera e fiori d\'acacia. Ottimo come aperitivo e con piatti delicati.',
    media: [img('1558001373-7b93ee48ffa0')],
    wine: { type: 'bollicine', glassPrice: 7, bottlePrice: 30, winery: 'Nino Franco', region: 'Veneto', vintage: null },
  }),
  wine({
    id: 'w-moscato', order: 11, name: 'Moscato d\'Asti',
    short: 'Dolce e appena frizzante, pesca, salvia e fiori d\'arancio.',
    long: 'Moscato Bianco di Canelli, a bassa gradazione e leggermente frizzante. Profumi di pesca, salvia e zagara, dolcezza fresca: il compagno ideale di dolci al cucchiaio e crostate.',
    media: [img('1543418219-44e30b057fea')],
    wine: { type: 'dolce', glassPrice: 6, bottlePrice: 26, winery: 'Saracco', region: 'Piemonte', vintage: 2023 },
  }),
];

/**
 * Versione dei dati di esempio: aumentarla quando il SEED cambia, così i dati salvati con una
 * versione precedente vengono scartati al prossimo avvio.
 */
export const SEED_VERSION = 9;

export const SEED: MenuState = {
  schemaVersion: 1,
  seedVersion: SEED_VERSION,
  identity: {
    name: 'Osteria del Borgo', logo: null, accent: '#e3b873',
    info: {
      address: 'Via del Borgo 12, Firenze',
      phone: '+39 055 123 4567',
      hours: 'Lun–Ven 12–15 · 19–23\nSab–Dom 12–23:30',
      wifiName: 'OsteriaDelBorgo',
      wifiPassword: 'benvenuti2026',
    },
  },
  categories: [
    { id: 'cat-antipasti', name: 'Antipasti', course: 'antipasto', order: 0, hidden: false },
    { id: 'cat-primi', name: 'Primi', course: 'primo', order: 1, hidden: false },
    { id: 'cat-secondi', name: 'Secondi', course: 'secondo', order: 2, hidden: false },
    { id: 'cat-contorni', name: 'Contorni', course: 'contorno', order: 3, hidden: false },
    { id: 'cat-dolci', name: 'Dolci', course: 'dolce', order: 4, hidden: false },
    { id: 'cat-bibite', name: 'Bibite', course: 'bibita', order: 5, hidden: false },
    { id: 'cat-vini', name: 'Vini', course: 'vino', order: 6, hidden: false },
  ],
  dishes: [...dishes, ...wines],
  offers: [
    {
      id: 'o-degustazione', title: 'Menu degustazione', price: 55, active: true,
      description: '4 portate e 2 calici. Battuta di Fassona, risotto agli asparagi, tagliata di controfiletto e tiramisù, con due calici scelti dal Maître.',
      dishIds: ['d-battuta-fassona', 'd-risotto-asparagi', 'd-tagliata', 'd-tiramisu'],
    },
    {
      id: 'o-pranzo', title: 'Pranzo del Borgo', price: 24, active: true,
      description: 'Spaghetti alla carbonara, tiramisù della casa e acqua minerale. Dal lunedì al venerdì a pranzo.',
      dishIds: ['d-carbonara', 'd-tiramisu', 'd-acqua'],
    },
  ],
};
