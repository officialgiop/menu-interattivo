# Menu interattivo — prototipo dimostrativo

Prototipo di un menu digitale per ristoranti, pensato per essere mostrato ai ristoratori. Contiene:

- il **menu del cliente**: immersivo, a schermo intero, con filtri, assistente (percorso guidato e domanda libera), suggerimenti del vino e lista "Il mio ordine" da mostrare al cameriere;
- il **pannello del ristoratore**: "Servizio" (piatto del giorno, esaurito/disponibile, prezzi) e "Configurazione" (categorie, piatti, abbinamenti, offerte, identità);
- la **pagina demo**: i due schermi affiancati in due telefoni, sincronizzati in tempo reale.

Tutto gira nel browser, senza server. Il locale d'esempio è "Osteria del Borgo".

## Avvio

```bash
npm install
npm run dev        # sviluppo, di solito su http://localhost:5173
npm run build      # versione di produzione in dist/
npm run preview    # prova la versione di produzione
npm test           # test automatici
```

La cartella `dist/` è statica e funziona su qualunque hosting (anche da sottocartella).

## Le tre pagine

| Indirizzo | Cosa mostra |
| --- | --- |
| `#/` | Il menu del cliente (pensato per telefono) |
| `#/admin` | Il pannello del ristoratore (Servizio e Configurazione) |
| `#/demo` | Telefono del cliente a sinistra, pannello del ristoratore a destra |

## La demo in 5 minuti

Apri `#/demo` sul computer (finestra larga, schermo intero del browser).

1. **Sfoglia** il menu a sinistra: scorri le portate, apri l'indice, guarda le foto.
2. **Percorso guidato**: apri l'assistente e scegli "senza glutine": compaiono solo piatti compatibili.
3. **Domanda libera**: scrivi una domanda, ad esempio "cosa mi consigli con il pesce?".
4. **Cuore con suggerimento vino**: metti il ♡ a un piatto e attendi il suggerimento dell'abbinamento (compare dopo lo scorrimento; i suggerimenti sono distanziati di almeno un minuto, quindi se è appena comparso quello di benvenuto aspetta un po').
5. **Dal pannello a destra** (scheda Servizio): segna il piatto del giorno come esaurito. A sinistra sparisce subito.
6. **Crea un nuovo piatto del giorno con foto** dal pannello a destra. Compare subito a sinistra.
7. **Ripristina demo** (pulsante sotto i telefoni) per ripartire da capo. Per mostrare il menu a tutto schermo usa "Apri il menu a schermo intero".

## Limiti noti

- I dati restano **solo nel browser** (localStorage e IndexedDB): nessun salvataggio online, nessun account.
- La sincronizzazione tra menu e pannello funziona **solo sullo stesso dispositivo e browser**.
- Foto e video presi dal web richiedono **connessione a Internet**; se non si caricano, si ripiega su uno sfondo sfumato.
- La domanda libera dell'assistente è **basata su regole**, non su un modello linguistico: capisce un insieme limitato di richieste.
- Non c'è ordinazione né pagamento: "Il mio ordine" è solo una lista da mostrare al cameriere.
- Gli allergeni sono quelli dichiarati dal ristoratore; l'assistente non li deduce mai.

## Verso la versione con server

Per passare dal prototipo al prodotto servono: un archivio centrale al posto di localStorage/IndexedDB (stessa forma dei dati, in `src/domain/types.ts`), accesso protetto per il pannello del ristoratore, sincronizzazione in tempo reale tra più dispositivi (WebSocket o simili), caricamento dei media su un servizio di storage e, se desiderato, un assistente basato su un modello linguistico che rispetti le stesse regole (mai piatti non disponibili, mai allergeni dedotti). La separazione in tre strati (dati, logica di dominio, schermate) è pensata per sostituire solo il primo.
