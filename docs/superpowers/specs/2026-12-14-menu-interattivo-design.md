# Menu interattivo per ristoranti — Prototipo dimostrativo

*Documento di progetto · 14 dicembre 2026*

## 1. Perché

I menu via QR code oggi sono quasi sempre un PDF illeggibile sul telefono. L'idea è un servizio, da proporre a più ristoranti, che lo sostituisca con:

- **per il cliente al tavolo:** un menu da esplorare (foto, video, allergeni, vini abbinati, piatto del giorno) affiancato da un assistente che aiuta a scegliere. Deve essere un'esperienza mai vista ma sobria, elegante e facile;
- **per il ristoratore:** un pannello per configurare tutto, soprattutto per fare cambi all'ultimo minuto in pochi secondi.

Questa prima versione è un **prototipo dimostrativo da mostrare ai ristoratori**, per convincerli e capire se l'idea funziona. Non è un prodotto pronto per clienti veri.

**Il prototipo funziona se**, in una demo di 5 minuti, un ristoratore:
1. sfoglia il menu e dice "wow, ma è semplice";
2. vede che l'assistente consiglia piatti e vini sensati;
3. vede che segnare un piatto come esaurito o "da spingere" richiede un tocco e si riflette subito sul menu del cliente.

## 2. Obiettivi, non-obiettivi, anti-obiettivi

**Obiettivi**
- Menu cliente in stile "immersivo" (direzione B scelta in fase di bozze), con indice compatto.
- Assistente ibrido: percorso guidato a tocchi + domanda libera + suggerimenti spontanei discreti.
- Pannello ristoratore in due parti: *Servizio* (telefono, in sala) e *Configurazione* (computer).
- Una modalità demo che mostra cliente e pannello affiancati e sincronizzati in tempo reale.

**Non-obiettivi (per questa versione)**
- Ordinazioni o pagamenti dall'app: il cliente prepara una lista da mostrare al cameriere.
- Account, login, più ristoranti reali, server, hosting.
- AI vera per la domanda libera: le risposte sono generate da regole sui dati del menu (vedi §6.3).
- Lingue diverse dall'italiano.
- Funzionamento offline garantito: le foto e i video di esempio sono caricati dal web.

**Anti-obiettivi (se succede, il prototipo ha fallito anche se "funziona")**
- L'assistente cita un piatto o un vino che non è nel menu, o dà un'informazione sugli allergeni diversa da quella inserita dal ristoratore.
- I suggerimenti spontanei sembrano pubblicità: troppo frequenti, invadenti, bloccano lo schermo.
- Il ristoratore deve cercare o fare più di due tocchi per segnare un piatto esaurito.
- L'effetto "immersivo" rende lento trovare qualcosa di preciso.

## 3. Vincoli

- **Allergeni:** sono obbligatori per legge (Reg. UE 1169/2011, 14 allergeni). Nel pannello non si può salvare un piatto senza aver dichiarato gli allergeni, anche "nessuno". L'assistente li riporta e basta, senza mai dedurli. Accanto agli allergeni compare sempre "Per allergie chiedi conferma al personale".
- **Nessun server:** tutti i dati vivono nel browser del dispositivo. La sincronizzazione in tempo reale avviene solo tra schede o finestre dello stesso dispositivo.
- **Pensato per il telefono:** il menu cliente e il pannello Servizio vanno progettati prima di tutto per schermi da telefono (circa 375-430 px di larghezza). La Configurazione è pensata per il computer ma deve restare usabile.

## 4. Strade considerate

| Strada | Pro | Contro |
|---|---|---|
| **1. App web + piccolo servizio online** (Supabase, Vercel, API Claude) | Due telefoni veri sincronizzati, AI vera, QR da lasciare al ristoratore, base per il prodotto | Tre account da creare, chiave API a pagamento, più tempo |
| **2. App web tutta sul dispositivo** ✅ | La più veloce, zero account, zero costi | Sincronizzazione solo sullo stesso dispositivo; domanda libera simulata |
| **3. Artifact di Claude** | Dati condivisi e AI forniti dalla piattaforma | Chi la apre probabilmente deve avere un accesso Claude; non riutilizzabile per il prodotto |

**Scelta: strada 2**, decisa dal committente per partire in fretta. Per compensare il limite di un solo dispositivo, la demo principale avviene in una **vista affiancata** (§7.3). Il codice va organizzato in modo che passare alla strada 1 in seguito (dati su server, AI vera) richieda di sostituire solo lo strato dati e lo strato "assistente", non le schermate (§8).

## 5. Contenuti di esempio

*Scelta del progettista:* un ristorante finto ma credibile, **"Osteria del Borgo"**, cucina italiana di livello medio-alto.
- Categorie: Antipasti, Primi, Secondi, Contorni, Dolci, Bibite, Vini, Offerte.
- Circa 5-7 piatti per categoria del cibo, 10-12 vini (rossi, bianchi, bollicine, ciascuno con prezzo al calice e/o alla bottiglia), 4-5 bibite, 1-2 offerte (es. "Menu degustazione 4 portate + 2 calici · 55 €").
- Ogni piatto ha descrizione breve, prezzo, almeno una foto, allergeni, etichette (vegetariano, vegano, leggero, piccante…) e, dove ha senso, un vino e un contorno abbinati con una riga sul perché.
- Almeno 3-4 piatti hanno un video breve (clip verticali libere da diritti, es. Pexels), gli altri usano la foto.
- Piatto del giorno e piatti "spinti" già impostati, in modo che la demo parta "viva".
- Un pulsante **"Ripristina demo"** nel pannello riporta tutto allo stato iniziale.

## 6. Lato cliente

### 6.1 Navigazione (direzione B "immersivo")
- **Tema scuro**, caratteri Cormorant Garamond (titoli) e Inter (testi), accento oro caldo. Sobrio: niente animazioni gratuite, transizioni morbide e brevi.
- **Un piatto per schermata**, con foto o video a tutto schermo (il video parte in automatico senza audio, in loop). In basso: nome, prezzo, descrizione breve, etichette allergeni ed esigenze.
- **Scorri in su/giù** per passare al piatto successivo o precedente della stessa categoria. **Scorri a sinistra/destra** (o tocca il nome della categoria in alto) per cambiare categoria.
- **All'apertura** il menu parte da una schermata di benvenuto con il piatto del giorno e le offerte attive. Da lì si entra nelle categorie.
- **Ordine dei piatti in una categoria:** prima quelli "spinti", poi gli altri. I piatti esauriti non compaiono.
- **Etichette discrete:** "★ Piatto del giorno", "Consigliato dallo chef" (per i piatti spinti).
- **Azioni sul piatto (colonna a destra):**
  - ♡ aggiunge o toglie il piatto da "Il mio ordine";
  - 🍷 apre il vino abbinato (nome, prezzo, una riga sul perché, pulsante ♡);
  - ⓘ apre i dettagli: descrizione completa, tutti gli allergeni con icona e nome, contorno abbinato.
- **Indice:** un pulsante in alto apre la **lista compatta** della categoria corrente (nome, prezzo, icone allergeni, foto miniatura), con le altre categorie raggiungibili da schede in alto. Toccando una riga si salta al piatto in vista immersiva. Serve a chi sa già cosa vuole, come la carta dei vini.
- **Filtri rapidi** (nell'indice e nella schermata di benvenuto): Senza glutine, Senza lattosio, Vegetariano, Vegano. Quando un filtro è attivo vale anche per la vista immersiva, con un'indicazione visibile del filtro in corso. Se un filtro svuota una categoria, compare un messaggio gentile ("Nessun piatto senza glutine tra i dolci, chiedi allo staff") invece di una schermata vuota *(scelta del progettista)*.

### 6.2 "Il mio ordine"
- Un'icona in alto con il numero di piatti salvati apre la lista: piatti raggruppati per portata, quantità modificabile, totale indicativo.
- Testo chiaro: "Mostra questa lista al cameriere". Nessun invio, nessun pagamento.
- La lista resta salvata sul dispositivo finché il cliente non la svuota.

### 6.3 Assistente
È sempre raggiungibile dalla barra in basso, "Chiedi al sommelier…", che apre un pannello dal basso.

**Percorso guidato (esperienza principale)**
1. Che fame hai? — Spuntino (1 portata) / Normale (2-3) / Tanta (antipasto + primo + secondo + dolce)
2. Allergie o esigenze? — scelta multipla tra i 14 allergeni più comuni in evidenza (glutine, lattosio, frutta a guscio, crostacei, pesce, uova) con "altri…" per vederli tutti, più Vegetariano, Vegano e Nessuna
3. Vino? — Rosso / Bianco / Bollicine / Fai tu / Niente vino
4. Budget a persona? — ~30 € / ~50 € / Senza limiti

**Risultato:** "Ecco il tuo percorso". Una portata per riga con foto piccola, prezzo e una riga di motivazione, più un calice abbinato e il totale. Pulsanti: "♡ Aggiungi tutto", "Cambia" su ogni riga (propone l'alternativa successiva valida), "Ricomincia".

**Regole di composizione** (deterministiche):
- solo piatti disponibili;
- esclusione **rigida** dei piatti che contengono un allergene selezionato, o che non rispettano vegetariano/vegano;
- rispetto del budget, se possibile; altrimenti mostra il percorso più vicino e lo dice;
- preferenza, a parità di condizioni, per: piatto del giorno > piatti spinti > abbinamenti configurati > gli altri;
- il vino è quello abbinato dal ristoratore al piatto principale del percorso, se rispetta il tipo scelto; altrimenti un vino di quel tipo tra quelli spinti o, in mancanza, il primo disponibile;
- nel budget a persona il vino conta come prezzo al calice *(scelta del progettista)*;
- un po' di varietà: "Cambia" e "Ricomincia" non ripropongono subito la stessa combinazione.

**Domanda libera (simulata)**
- Una casella "Oppure chiedimi quello che vuoi…" sotto il percorso guidato.
- Le risposte sono generate **da regole sui dati del menu**, non da un'AI. Riconoscono parole chiave per esigenze (senza glutine, vegetariano…), tipo di piatto o portata, vino e colore, "leggero", "piccante", "per bambini", "dolce", "cosa mi consigli", nomi di piatti o ingredienti presenti nelle descrizioni, budget ("sotto i 20 euro").
- La risposta è una frase breve in tono da cameriere esperto più 1-3 schede di piatti toccabili, che portano al piatto.
- Se la domanda non viene capita: "Non sono sicuro di aver capito. Ti va di farti guidare in tre tocchi?", con un pulsante verso il percorso guidato. **Mai** inventare piatti, prezzi o allergeni.
- Le domande sugli allergeni ricevono sempre i dati del piatto più "chiedi conferma al personale".
- Nel codice questo componente è un "motore di risposte" con un'interfaccia semplice (domanda + stato del menu → testo + piatti citati), così da poterlo sostituire con un'AI vera in futuro.

**Suggerimenti spontanei (discreti)**
- Compaiono come una piccola nota sopra la barra dell'assistente, che svanisce da sola dopo circa 6 secondi o si chiude con uno swipe. Toccandola si apre il piatto suggerito.
- **Al massimo 3 per sessione**, almeno ~60 secondi tra uno e l'altro, mai durante uno scorrimento in corso (si attende qualche secondo di pausa).
- Momenti previsti:
  - all'apertura: piatto del giorno o un'offerta attiva;
  - al ♡ su un piatto che ha un vino o un contorno abbinato non ancora in lista: "Con questo, un calice di X?";
  - quando "Il mio ordine" contiene un secondo o un primo ma nessun dolce: "Ti lascio spazio per il [dolce spinto]?".
- Possono essere suggeriti solo piatti disponibili, spinti o con un abbinamento configurato, e mai uno che va contro i filtri attivi del cliente.

## 7. Lato ristoratore

Si raggiunge con un indirizzo separato (es. `/admin`). Nel prototipo non c'è login.

### 7.1 Servizio (telefono, in sala)
È la schermata iniziale del pannello sul telefono.
- In alto: ricerca per nome e schede delle categorie.
- Una riga per piatto: miniatura, nome, prezzo, interruttore **Disponibile/Esaurito** (un tocco), stella **Spingi** (un tocco), indicatore se è piatto del giorno.
- **Prezzo:** tocco sul prezzo → campo numerico → conferma. Il prezzo cambia subito.
- **Piatto del giorno al volo:** un pulsante in evidenza apre un modulo corto: nome, prezzo, categoria, foto (scattata dal telefono o scelta dalla galleria), descrizione breve facoltativa, **allergeni obbligatori** (griglia di 14 icone + "Nessuno"). Si salva come piatto e viene marcato piatto del giorno.
- Si può anche promuovere a piatto del giorno un piatto esistente, con un tocco lungo o il menu "…".
- Ogni modifica compare subito nel menu cliente aperto sullo stesso dispositivo, senza ricaricare.

### 7.2 Configurazione (computer)
- **Categorie:** rinomina, riordina, nascondi.
- **Piatti** (tutte le categorie, vini e bibite compresi): crea, modifica, duplica, elimina, riordina. Campi: nome, descrizione breve e lunga, prezzo (per i vini: calice e/o bottiglia, tipo, cantina, regione, annata), foto (una o più, da file), video (da file o link), allergeni obbligatori, etichette, disponibile, spinto, piatto del giorno.
- **Abbinamenti:** su ogni piatto si scelgono un vino e/o un contorno abbinati, con una riga facoltativa "perché".
- **Offerte:** titolo, descrizione, prezzo, piatti inclusi, attiva/non attiva.
- **Identità del locale:** nome, logo e colore d'accento. Il venditore può così presentarsi da un ristoratore con il *suo* nome sul menu. *(scelta del progettista)*
- **Ripristina demo.**
- Foto e video caricati da file restano salvati nel browser (vedi §8).

### 7.3 Modalità demo affiancata
Una pagina (es. `/demo`) pensata per il computer o il tablet del venditore: **due cornici da telefono una accanto all'altra**, a sinistra il menu cliente e a destra il pannello Servizio. Sono vere app che condividono i dati, quindi un tocco a destra cambia subito quello che si vede a sinistra. È il momento clou della presentazione.

## 8. Come è fatto (scelte del progettista)

- **App web** a pagina singola, costruita con **Vite + React + TypeScript**, con tre percorsi: `/` (menu cliente), `/admin` (pannello), `/demo` (vista affiancata).
- **Dati:** un unico stato del ristorante (categorie, piatti, offerte, impostazioni) salvato nel browser. Testi e impostazioni in `localStorage`. Foto e video caricati dall'utente in **IndexedDB**, perché troppo grandi per `localStorage`. Dati iniziali da un file JSON di esempio.
- **Sincronizzazione:** le schede e le cornici dello stesso dispositivo si aggiornano a vicenda tramite `BroadcastChannel` (con l'evento `storage` come riserva).
- **Strati separati:** (a) archivio dati con un'interfaccia unica (leggi, salva, iscriviti ai cambi), (b) motore dell'assistente (percorso, domanda libera, suggerimenti), (c) schermate. Passare in futuro a server e AI vera vuol dire sostituire (a) e (b).
- **Media di esempio:** foto da Unsplash e video da Pexels, collegati via link (serve la connessione durante la demo).
- **Pubblicazione per la demo:** sito statico, apribile in locale o caricabile su qualunque hosting statico.

## 9. Lasciato a chi costruisce

- Dettagli grafici (spaziature, icone degli allergeni, animazioni) entro la direzione B.
- Scelta precisa di foto, video e testi del ristorante di esempio.
- Gesti esatti e scorciatoie da tastiera per usare la demo dal computer (frecce per scorrere).
- Librerie di supporto (gestione gesti, IndexedDB), purché leggere.
