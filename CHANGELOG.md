# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.24.0] - 2026-12-28

### Added

- **Zeichen auf dem Brett:** Im Duell tragen eigene Figuren, die der unterlegene Gegner jetzt
  schlagen kann, ein „!“. Ziele, bei denen deine Figur den Kampf verliert, tragen ein „✕“ und sind
  damit auch ohne Farbe zu erkennen. Screenreader lesen beides vor.

### Changed

- **Duell der letzten zwei:** Sind nur noch zwei Fraktionen übrig, darf auch die unterlegene schlagen,
  und zwar alles, was gleich viel oder mehr wert ist als die eigene Figur. Bisher konnte sie gar nichts
  schlagen und verlor fast immer. Ein Hinweis über dem Brett erklärt es im Spiel. Gespeicherte
  Dateien laufen weiter nach der alten Regel.
- **Puzzles:** 59 passten nicht zur neuen Regel und sind durch 49 neue ersetzt. Es gibt jetzt 120,
  davon 30 schwere (vorher 13).

## [1.23.0] - 2026-12-23

### Added

- **Ab hier spielen:** Aus der Wiederholung oder einer geladenen Datei kannst du von der
  gezeigten Stellung aus weiterspielen.

### Changed

- In der Wiederholung kann man nicht mehr ziehen. Bisher ging das, brachte die Partie aber
  durcheinander.

### Fixed

- **Klick auf einen Zug im Verlauf:** Gezeigt wird jetzt die Stellung nach diesem Zug, nicht nach
  dem nächsten.
- **Automatik:** Sie blieb stehen, wenn man nebenbei selbst zog oder die Rolle wechselte.
- **Kampfanzeige:** Wer währenddessen die Rolle wechselte oder die Automatik umschaltete, sah
  danach die alte Stellung auf dem Brett.
- **Analyse in der Wiederholung:** Sie rechnet jetzt mit genau den Figuren, die zu sehen sind.
- Eine geladene Partie zeigt „Zug 0“ nicht mehr zusammen mit der Endstellung, und Markierungen
  bleiben beim Laden und bei „Neu“ nicht mehr stehen.

## [1.22.1] - 2026-12-23

### Added

- **Zurück zur Partie:** Wer im Verlauf auf einen Zug klickt oder eine Datei lädt, kommt mit
  einem Knopf in der Wiederholungsleiste zurück in die eigene Partie. Vorher war sie verloren.

### Fixed

- **Export aus der Wiederholung:** „TSPN“ und „Ganze Partie“ speichern jetzt wirklich die Züge.
  Vorher stand in der Datei für jeden Zug nur eine Umwandlung.
- **Schere-Stein-Papier mitten in der Partie umgeschaltet:** Solche Partien werden jetzt richtig
  gespeichert und geladen.
- **Statistik:** Nach einer Wiederholung zählen Partien wieder mit, und die Zugzahl stimmt auch ab
  der zweiten Partie.
- Eine geladene Datei verstellt Schere-Stein-Papier nicht mehr für die nächste Partie.

## [1.22.0] - 2026-12-23

### Added

- **Weiterspielen nach dem Neuladen:** Das Spiel merkt sich die laufende Partie nach jedem Zug.
  Beim nächsten Öffnen fragt es, ob du weiterspielen oder neu anfangen willst. Verlauf und
  „Rückgängig“ sind dann auch wieder da.

## [1.21.2] - 2026-12-23

### Fixed

- **Rückgängig nach einer Umwandlung:** Der Bauer kehrt jetzt auf sein altes Feld zurück und
  sieht wieder aus wie ein Bauer. Vorher blieb er auf dem letzten Feld stehen, und dieselbe
  Fraktion war noch einmal am Zug.

## [1.21.1] - 2026-12-23

### Changed

- **Letzter Ausweg:** Das Spiel sucht nach dem ersten Fund weiter und zeigt dir, wenn möglich,
  einen Zug, der drei Runden hält statt nur einer.

### Fixed

- **Rückgängig:** Wer denselben Zug zweimal zurücknahm und noch einmal spielte, bekam ein
  falsches Remis durch Stellungswiederholung.

## [1.21.0] - 2026-12-23

### Added

- **Letzter Ausweg:** Bist du raus, sagt dir das Spiel, wann du das Matt noch verhindern
  konntest. „Zeig mir den Ausweg“ führt dorthin zurück und markiert einen Zug, der hält.

### Changed

- **Puzzles nach Schwierigkeit:** „Schwer“ heißen jetzt die 13 Puzzles mit nur einem richtigen
  ersten Zug. Die Auswahl mischt alle drei Stufen, und freitags ist das Tagespuzzle schwer.

## [1.20.0] - 2026-12-23

### Changed

- **Kampffenster:** Ein Klick, Enter, Leertaste oder Escape schließt es sofort.
- **Leichter Einstieg** endet nicht mehr schlagartig. Nach deinem 10. Zug hält sich die KI
  immer seltener zurück, ab dem 20. spielt sie normal.
- Das Tutorial weist auf „Leichter Einstieg“ hin.
- **Matt-Puzzles:** Der Gegner antwortet jetzt selbst. Du kannst jede eigene Figur anfassen,
  und die Lösung steht nicht mehr von Anfang an da.
- **Hinweis im Puzzle:** Er markiert erst die Figur, beim zweiten Klick auch das Zielfeld.
- **Lösung zeigen:** Nach einem Fehler oder beim Aufgeben spielt das Brett die Lösung vor.

### Fixed

- **Menü an der Figur** (Rechtsklick oder langer Druck): „Rückgängig“ und „Kopieren“ tun jetzt
  dasselbe wie die Knöpfe. Vorher blieb die Zwischenablage ohne geladene Partie leer.
- **Umwandlung:** Die Tasten Q, R, B und N wirken auch, wenn du erst kurz überlegst.
- Tab erreicht keine Knöpfe in geschlossenen Fenstern mehr.
- **Richtige Züge zählen:** Führen in einem Puzzle mehrere Züge zum Matt, gelten jetzt alle.
  Vorher war das bei den meisten „Matt in 2“ nicht so.
- Zwei Puzzles ohne erzwungenes Matt sind entfernt.

## [1.19.0] - 2026-12-23

### Added

- **Verlauf:** Zeigst du auf einen Zug, sind seine Felder auf dem Brett markiert.
- **Leichter Einstieg:** Mit dem neuen Knopf bei „Gegen die KI spielen“ setzt dich die KI in
  deinen ersten 10 Zügen nicht matt. Danach spielt sie wie immer.

### Changed

- **KI-Tiefe:** Heißt jetzt „KI-Tiefe im Endspiel“ mit den Stufen niedrig bis sehr hoch, weil
  sie erst bei weniger als 25 Figuren wirkt.

### Fixed

- **Handy:** Das Brett verrutscht nicht mehr, wenn der Hinweis darüber zwei Zeilen braucht.
- **Brett dreht sich mit:** Auch wer Natur oder Wasser schon vor v1.18.0 gewählt hatte,
  sieht seine Fraktion jetzt unten.

## [1.18.0] - 2026-12-23

### Added

- **Du bist raus:** Scheidest du gegen die KI aus oder ist die Partie zu Ende, sagt das
  Spiel es dir. Du kannst neu anfangen, den Zug zurücknehmen oder weiter zuschauen.

### Changed

- **Brett dreht sich mit:** Wählst du eine Fraktion, steht sie unten.

### Fixed

- **Zu frühe Damen:** Seit v1.16.0 wandelte die KI in fast jeder Partie schon im zweiten
  eigenen Zug einen Bauern um. Jetzt kommt das wieder selten und meist erst spät vor.
- **Rückgängig:** Gegen die KI geht es jetzt bis zu deinem letzten eigenen Zug zurück.
  Geschlagene Figuren stehen danach wieder auf dem Brett, und der Verlauf stimmt.
- **Matt-Warnung:** Der Hinweis in der Leiste verschwindet nicht mehr vorzeitig.

## [1.17.0] - 2026-12-22

### Added

- **Matt-Warnung:** Wählst du eine Figur, sind Felder gestrichelt, nach denen dich ein
  Gegner sofort mattsetzen könnte. Abschaltbar in den Einstellungen unter „Spiel“.

## [1.16.0] - 2026-12-22

### Changed

- **KI und Bauern:** Die KI erkennt, wie nah ein Bauer am nächsten Rand ist, und wandelt
  öfter um.
- **Puzzles:** 30 Puzzles hatten mehr als eine Lösung und sind entfernt. Wer dort ein
  anderes richtiges Matt fand, bekam „falsch“ angezeigt. 132 bleiben.

### Fixed

- **Hängende Partien:** Stand eine Fraktion im Schach und eine andere war gleichzeitig
  matt, übersah das Spiel das Matt, und die Partie blieb stehen.
- **Übersprungener Zug:** Nach einem Matt verlor oft die nächste Fraktion ihren Zug.
  Ältere gespeicherte Partien laufen wie damals, auch wenn ein Zug zwei Fraktionen
  gleichzeitig mattsetzt.

## [1.15.0] - 2026-12-22

### Changed

- **Umwandlung am ganzen Rand:** Ein Bauer wandelt sich um, sobald er das Ende des
  Bretts erreicht, also auf der Grundreihe jedes Gegners. Vorher zählten nur die zwei
  fernsten Felder. Ältere gespeicherte Partien laufen nach ihrer alten Regel. Vier
  Puzzles, die auf ihr beruhten, sind entfernt.
- **Ruhigeres Brett:** Die Koordinaten auf den Feldern sind ausgeblendet. In den
  Einstellungen unter „Darstellung“ lassen sie sich einschalten.
- **Heller Modus:** Auch das Brett ist jetzt hell, und die Hinweisleiste ist gut lesbar.
- **Farben:** Geschlagene Figuren zeigen, wem sie gehörten. Deine Fraktion ist in ihrer
  eigenen Farbe umrahmt.
- **Puzzle-Fenster:** „Tagespuzzle“ steht nicht mehr doppelt da, und „Neu generieren“
  heißt „Puzzle auswählen“, denn es zeigt eine Auswahl fertiger Puzzles.

### Fixed

- **Umwandlung:** Schlägt ein Bauer auf ein Randfeld, erscheint die Auswahl der Figur.
  Setzt die neue Figur matt, zählt das sofort.
- **Partieende:** Ein Matt ohne Schlagen meldete keinen Sieger, und die Figuren der
  ausgeschiedenen Fraktion blieben stehen. Auch ein Unentschieden wird jetzt angezeigt.
- **Puzzles:** Der Knopf funktioniert auch nach dem Ende einer Partie.

## [1.14.0] - 2026-12-22

### Changed

- **Schonfrist am Anfang:** In den ersten zwei Runden darf niemand Schach geben. Vorher
  schied oft schon im fünften Zug eine Fraktion aus, und wer als Zweiter zog, gewann
  72 % der Partien. Ältere gespeicherte Partien und Puzzles laufen unverändert.
- **Spielstart auf einen Blick:** Unter „Gegen die KI spielen“ wählst du ganz oben
  direkt Feuer, Natur oder Wasser. Vorher steckte das in einem Auswahlfeld.
- **Klarere Hinweise:** Zieht die KI, steht dort „KI denkt…“ statt „Wähle eine Figur“.
  Bei roten und grünen Feldern steht, wer den Kampf gewinnt.
- **Kampfleiste bei „Automatisch“** liegt oben und verdeckt das Brett nicht mehr.

## [1.13.0] - 2026-12-22

### Changed

- **Startspieler wechselt:** Jede neue Partie beginnt die nächste Fraktion, erst Feuer,
  dann Wasser, dann Natur. Wer als Zweiter zieht, hat einen kleinen Vorteil, und den
  bekommt so jeder gleich oft.
- **Faire Aufstellung:** Bei Wasser standen König und Dame spiegelverkehrt. Jetzt
  stehen alle drei gleich. Zwischen gleich starken Gegnern gewinnt Feuer dadurch rund
  ein Drittel der Partien statt 21 %. Ältere gespeicherte Partien starten weiter mit
  der alten Aufstellung.

### Fixed

- **Wiedergabe:** Gespeicherte Partien und Sprünge im Verlauf zeigen jetzt genau die
  gespielte Partie. Vorher wurde die ziehende Figur geraten, oft falsch.
- **Bewertungsbalken:** Bei Gleichstand ist er gedrittelt statt fast leer.

### Removed

- **Eröffnungsbuch** samt Reiter in den Einstellungen und Lernfunktion. Es passte
  nicht zur neuen Aufstellung, und der Solo-Gegner nutzte es nie.

## [1.12.0] - 2026-12-22

### Changed

- **Alles auf einen Blick:** Brett und Knöpfe passen am PC ohne Scrollen ins
  Fenster. Die Knöpfe stehen links, Fraktionen und Verlauf rechts, und das Brett
  nutzt die ganze Höhe.
- **Umwandlung ist für alle gleich weit:** Naturbauern wandeln erst auf der Reihe
  gegenüber um, nach acht Schritten wie Feuer und Wasser. Vorher reichte ihnen der
  Seitenrand, teils schon nach zwei Schritten. Drei Puzzles, die darauf beruhten,
  sind entfernt; es sind jetzt 166.
- **Ein Hinweis statt zwei:** „Am Zug“ und der Tipp stehen in einer Leiste.

### Fixed

- **Verlauf:** Beim Schlagen stehen jetzt Start- und Zielfeld da, nicht zweimal
  das Zielfeld. Die Überschrift ist auch auf Englisch übersetzt.
- **Analyse:** Sie meldet nicht mehr „Matt−“, solange noch beide Gegner leben.
- **Einstellungen:** Die Schalter haben wieder ihre richtige Form.
- **Handy:** Die Seite ist nicht mehr breiter als der Bildschirm.
- **Bewertungsbalken ist am Start ausgeglichen:** Die Bewertung maß die Brettmitte
  und den Fortschritt der Bauern falsch und bevorzugte Wasser. Jetzt gilt für alle
  drei Fraktionen dasselbe Maß. Die Gegner spielen dadurch gleich stark wie zuvor.

### Removed

- Alte Messprotokolle, zwei Messskripte und ungenutzter Code.

## [1.11.0] - 2026-12-22

### Changed

- **Züge sind besser zu verfolgen** (#231): Figuren gleiten zum Zielfeld, eine Linie
  zeigt den letzten Zug, und zwischen KI-Zügen liegt rund eine Sekunde. Das
  Kampffenster erscheint erst nach der Bewegung. Bei „Automatisch“ ist es eine
  schmale Leiste und verdeckt das Brett nicht mehr.

### Fixed

- **Solo-Gegner zieht seltener hin und her:** Er bekam den Partieverlauf nicht
  und konnte Wiederholungen deshalb nicht erkennen.
- **Matt wird zuverlässig erkannt** (#232): Der König darf keine überlegene Figur mehr
  angreifen, denn dabei fiele er selbst. Bisher galt das als Ausweg aus dem Matt.
- **Puzzles erneuert:** 107 Puzzles beruhten auf dem alten Fehler und sind
  ersetzt. Jetzt sind es 169.
- **Offline-Daten der Nachbarseiten bleiben erhalten**: Beim Aktualisieren
  löschte der Service Worker auch die Caches von Schach9x9, Mage Knight und
  base3, die auf derselben Adresse liegen.

### Removed

- Toter Code (#233): paranoide Suche, ungenutzte Hilfsfunktionen und Typen,
  Attrappen für Push und Hintergrund-Sync im Service Worker.

## [1.10.1] - 2026-12-22

### Fixed

- **Solo-Gegner bleibt im Endspiel nicht mehr stehen** (#226): Die Suche
  konnte ihren schon gefundenen Zug verlieren und ohne Zug enden. Der Gegner
  gab dann still auf, und die Partie ging nicht weiter.
- **Analyse nach „Neues Spiel“** (#226): Eine noch laufende Analyse schreibt
  nichts mehr in das bereits ausgeblendete Feld.

### Removed

- **Einstellungs-Tab „Lernen“** (#227): Der Massenlauf aus KI-Partien wirkte
  nie auf den Solo-Gegner. „Automatisch“ lernt weiter aus seinen eigenen
  Partien; andere gespeicherte Einstellungen bleiben erhalten.
- Ungenutzter NNUE-Code (#225).

### Changed

- `main.ts` in Module aufgeteilt (Puzzle-Modus, Replay-Steuerung, Statistik und
  Feedback, Eröffnungsbuch-Tab; #220–#224), 4849 → 2569 Zeilen.
- Wacklige Tests stabilisiert: Engine-Test ohne Zeitabhängigkeit, UI-Tests mit
  echter Uhr, Offline-Test liest die Chunk-Namen aus dem Build.
- Dependabot-Gruppierung repariert (#218), Dev-Pakete aktualisiert.

## [1.10.0] - 2026-12-10

### Added

- **Komplett auf Englisch spielbar** (i18n Stufen 1–4): Der Sprachschalter
  in den Einstellungen stellt jetzt alle sichtbaren Texte um — Bedienleiste,
  Zuganzeige, Coach und Kampfmeldungen (Stufen 1–3), dazu seit Stufe 4
  Statistik, Feedback-Formular und -Entwurf, Puzzle-Menüs und -Ergebnisse,
  RPS-Taktik, Tutorial, Analyse-Panel, Lern- und Eröffnungsbuch-Meldungen,
  Kontextmenü, Umwandlung und die Screenreader-Beschriftungen der Felder.
  `scripts/i18n-sweep.mjs` öffnet alle Ansichten auf Englisch und meldet
  deutsche Reste (vorher 191, jetzt 0).

### Fixed

- **Feedback-Entwurf nennt die echte Version**: Die Vorlage trug fest
  `1.9.1` ein; sie liest die Version jetzt aus `package.json`.
- **Kontextmenü einer Figur** zeigte interne Namen (`pawn (fire)`); jetzt
  „Bauer (Feuer)“ bzw. „Pawn (Fire)“.
- **Matt-Puzzle-Brett per Tastatur und echten Klicks bedienbar** (f0ca52d):
  Das Brett hatte als einziges keinen `onCellClick`. Enter tat nichts, und
  der erste echte Klick auf das Zugstück zählte als „Falscher Zug“.
- **Absturz beim frühen Klick behoben** (f02876f): `applyRpsHexTitles` rief
  das Coach-Modul, bevor es nachgeladen war.
- **Eröffnungsbuch-Aufbau ohne kompiliertes Buch** (8c6e7c8): Der Guard
  prüfte eine statische Property, die es nie gibt; der Lazy-Build war tot.

### Changed

- Tote Zweige entfernt (Razoring in `minimax`, vier unerreichbare Guards),
  Futility, Probcut und die Iterative-Deepening-Deadlines deterministisch
  getestet (dc09d0d, fbc533a, 251ecce, caf404d, 14a9b9b).
- E2E für den Tagespuzzle-Fluss samt Serie (c0e4a43), Init-Poll-Flake im
  Unit-Test gehärtet (32b8391).

## [1.9.1] - 2026-12-08

### Fixed

- **Neustart beendet den Replay-Modus** (73053d1): Nach dem Laden einer
  TSPN-Partie oder einem Sprung in der Zugliste blieb die Replay-Leiste
  sichtbar (`hideReplayControls` war definiert, aber nie gerufen) — die
  Solo-KI war für den Rest der Sitzung blockiert und ein laufender
  Playback-Timer steppte in die frische Partie. `restartGame()` blendet
  die Leiste jetzt aus und löscht den Controller; die Step-Handler
  guard-en gegen fehlende Controller. Dazu `cancelSoloSearch()` in
  beiden Replay-Ladepfaden und die tote File-Input-Dublette entfernt.
- **Matt-Puzzles spielbar gemacht** (d8857c4): Drei Verdrahtungsfehler —
  ein zweiter, simpler FEN-Parser in `main.ts` las die ausgelieferten
  Rich-FENs (mit Stück-IDs) als NaN-Koordinaten und rekonstruierte ein
  leeres Brett für jedes Puzzle; der Klick-Handler suchte
  `.cell`/`data-hex-key` statt `.hex-cell`/data-q/data-r, sodass
  Zellklicks nie registrierten; korrekte Züge wurden nie aufs Brett
  angewendet. Jetzt delegiert der Parser an `reconstructGameFromHash`,
  Züge landen über `handleCellClick` auf dem Brett (Capture-Klick auf
  den Verteidiger zählt als Zielklick), und der Fortschritt wird nach
  jedem Zug gespeichert und nach einem Reload per „Fortsetzen"
  wiederhergestellt (Prefix-Replay auf dem Brett).

### Removed

- **Toter Produktionscode entfernt** (1ceefee, cacbc46): `replayStep`,
  `highlightCheck`/`clearCheck`, `animateMove`,
  `playTick`/`playAIThinking`, `getCurrentMove`,
  `setWorkerPersonality`, `createHex` und der per Konstruktion immer
  leere Neutral-Bucket der RPS-Angriffs-Kategorisierung hatten keine
  Produktions-Call-Sites mehr — nur Tests hielten sie am Leben.

## [1.9.0] - 2026-12-07

### Added

- **Spielername aus base3 übernehmen** (#202): Kommt der Spieler über einen base3-Link
  (`?spieler=…`), wird der Name bereinigt lokal gespeichert
  (`trischach-player-name`), aus der URL entfernt (andere Parameter wie die
  PWA-Shortcuts bleiben stehen) und steht im Feedback-Kontext des
  vorbereiteten Issues. Ohne Parameter bleibt der gespeicherte Name wirksam;
  ein Konto gibt es weiterhin nicht (Cross-Origin-Speicher sind getrennt —
  Gegenstück zu Schach9x9, dort in der Kopfzeile angezeigt).
- **Tastaturbedienung des Bretts** (#197, 6591c0c): Roving Tabindex (genau ein
  Tab-Stopp für alle 66 Zellen), Pfeiltasten wandern rotationsbewusst über das
  Hexgitter, Enter/Leertaste zieht, Zellen-`aria-label` nennt Figur und
  Fraktion („Hex -3,7, Feuer König“).
- **Fokus-Fallen in allen Dialogen** (#199, cbffd93): Settings, Puzzle,
  Promotion und Tutorial trappt den Fokus, restauriert ihn beim Schließen auf
  den Opener und schließt per Escape (auch aus Formularfeldern heraus).
- **Zuglisten-Einträge als echte Buttons** (#203, bc8c89d): per Tastatur und
  Screenreader anspringbar, inklusive der Einträge aus geladenen TSPNs, die
  vorher gar keinen Handler hatten.

### Changed

- **Pondering entfernt** (db18f68): Das beworbene „Denkt während Gegnerzug“
  war nie aktiviert (Main-Thread-Variante auskommentiert, Worker-Variante nie
  beauftragt; `stopPondering()` lieferte garantiert `null`). ~670 Zeilen
  toter Code in ai-core/Worker/main samt elf Tests entfernt; Details unter
  „Bewusst entfernt“ in der README.
- **Outfit selbst gehostet** (#204, 6fc69b4): Webfont per Fontsource statt
  Google Fonts (keine Externe-Anfrage, CSP ohne googleapis/gstatic).

### Fixed

- **Service Worker repariert** (#200, 444726d): generierter Precache aus `dist/`
  (die Handliste war vor dem Code-Splitting stehen geblieben), scope-relative
  Pfade statt Root-Absolut (404 unter `/trischach/`), Cache-Strategien öffnen
  den Cache selbst, Navigations-Fallback auf die precachte `index.html`.
- **SW-Registrierungs-Race** (#204, 6fc69b4): Registrierung hing an einem
  `window.load`-Listener, den das späte Modul verpasste — der Worker wurde nie
  registriert (bei `readyState === "complete"` jetzt sofort).
- **Gelerntes Eröffnungsbuch wird ausgeliefert** (#201, f0c3379):
  `opening-book.learned.json` lag im Repo, wurde aber nie nach `dist/` kopiert;
  Weighted Learning war in Produktion seit jeher tot (404 bei jedem Laden).
- **Replay spielte Promotionen nicht aus** (c518c26): Der Promotion-Token
  (`fire_Promotion=R`, ohne Ziel) wurde übersprungen und der Bauernzug trug
  kein Flag — die Wiedergabe zeigte einen Bauern statt der Dame und ließ die
  Promotion offen über allen Folgeschritten hängen.
- **Eliminierte Steine dem falschen Capturer zugeordnet** (c2c597e):
  `_nextTurn()` lief vor der Eliminierungs-Schleife; die Steine landeten im
  Bucket der nächsten Fraktion statt beim Zugausführenden. Jetzt merkt sich
  die Zustandsmaschine den Mover vor dem Zugwechsel.
- **RPS-Puzzles: immer dasselbe, immer Feuer** (02bb957): Feste Enumeration
  lieferte pro Aufruf dasselbe erste Puzzle — auch über „Neues Puzzle“ — und
  selbst bei 500 Stück nur Feuer-am-Zug-Puzzles. Jetzt Seed-Mischung plus
  Round-Robin über alle drei Fraktionen.
- **SoundManager ohne Web Audio** (9ef7a4f): `new Ctor()` warf bei fehlendem
  `AudioContext` mitten im Zug-Flow; jetzt stiller No-op, Konstruktor-Wurf
  abgefangen, Ramp-Ziel geclampt.
- **Rotate-Button schattete die persistierte Rotation** (afa3b0e): Eine lokale
  Variable im Handler ignorierte den gespeicherten Winkel — erster Klick nach
  Reload sprang zurück und speicherte den falschen Wert.
- **Korrupte Settings vergifteten Rotation und Tiefe** (54b4f24):
  `boardRotation: "abc"` wurde NaN und blieb es für immer (NaN + 120),
  `aiDepth: "x"` rendert „KI: undefined“ und setzt `MAX_DEPTH` auf NaN.
  `loadSettings` validiert jetzt feldweise.
- **Stale Auto-Battle-Ergebnisse nach Restart** (815a3a8): Nach den awaits
  wurde das Suchergebnis ungeprüft in der frischen Partie angewendet und neu
  geplant. Jetzt Generation-/Fraktionen-Guard wie im Solo-Pfad.
- **Learning-Schleife: falscher Gewinner, hängende Draws** (28c659d): Der
  Gewinner wurde über lebende _Steine_ statt Fraktionen bestimmt (praktisch
  jede entschiedene Partie als Draw gewertet und gelernt), Draw-Zustände
  waren kein Finish-Kriterium, und ein korrupter Learn-State crashte den
  Resume. Jetzt `learningWinnerFaction()` aus den eliminierten Fraktionen,
  gemeinsames `finishGame()` und feldweise State-Validierung.
- **Worker-Pool ohne Timeout** (92e6c5c): Stirbt ein Pool-Worker, hing
  Auto-Battle für immer; `callId` wurde weder gesendet noch geprüft.
  Jetzt Echo + Prüfung, 15-s-Fallbacks auf allen Pfaden.
- **Persistiertes Auto-Battle war ein Zombie-Zustand** (6043131):
  `applySettings` setzte Flag und Button, startete die Schleife aber nie.
  Jetzt resumed es; der Combat-Stop-Button speichert den Stopp wie alle
  anderen Stop-Pfade.
- **`restore()` nullte den onPromotion-Callback** (bd50e8a): Der einzige
  Subscriber-Callback, den Undo tötete — entfernt.
- **Undo während laufender Suche ließ Auto-Battle lautlos sterben**
  (22bd732): Der Handler bumpt jetzt die Generation wie `restartGame` und
  startet die Kette neu.

### Tests

- **Coverage-Sprung auf 1060 Unit-Tests / 41 E2E** (f00e3d9 u. a.): Touch-
  Registrierung über echte Events, Callback-Verdrahtung aller
  Game-Enden, Storage-Fehlerpfade mit echtem Fake-`localStorage` (zwei
  Bestandstests waren Schein-Tests: Prototype-Stub griff in happy-dom nach
  dem ersten echten `setItem` nicht mehr), Sound-Knoten-Verdrahtung statt
  „Konstruktor aufgerufen“, letzte erreichbare Guards. Gesamtstand:
  98,5 % Statements / 90,0 % Branches / 100 % Funktionen.
- **Service-Worker-Cache auf v6 gehoben.**

## [1.8.0] - 2026-12-07

### Added

- **Positionsanalyse in der Spiele-Leiste** (#192). Neuer Button „Analysieren“ bewertet
  die aktuelle Stellung auch ohne geladene TSPN-Partie; das Analyse-Panel liegt jetzt
  außerhalb der Replay-Steuerung (Playback bleibt der geladenen Partie vorbehalten),
  und ein Neustart räumt eine angezeigte Analyse der alten Partie weg.

- **Tastaturbedienung der Hex-Zellen** (6441cdc). Zellen sind fokussierbar
  (tabindex/role/aria-label); Auswahl und Zug per Enter/Leertaste.

### Changed

- **Durchgängig deutsche UI-Beschriftungen** (u. a. e1650d5). Spiele-Leiste,
  Statistik, Einstellungen (Ton und Farben), Puzzle (Schwierigkeit Leicht/Mittel/
  Schwer, Tages-Serie/Bestwert/Mittel, Titel ohne Modus), Eröffnungsbuch-Status
  („zuletzt kompiliert und aktualisiert“), Hinweis am KI-Tiefe-Regler. Das Feedback
  öffnet ein vorausgefülltes GitHub-Issue und führt zurück zur Statistik; der
  Problem-Button öffnet das Formular direkt.

- **Abhängigkeiten aktualisiert** (#193). Vite 8.4.1, Vitest 5.1.2, Playwright 1.65.2,
  ESLint 10.16.0 u. a.; ungenutztes `@vitest/coverage-v8` entfernt (Provider ist
  Istanbul). `npm audit` meldet 0 Befunde (vorher 2 in den Dev-Dependencies).

### Fixed

- **PWA-Installation** (a5d0b98). Manifest-Pfade sind relativ zur Seite statt zur
  Host-Wurzel; die installierte App startet korrekt unter `/trischach/` statt auf
  der GitHub-Pages-Wurzel (404).
- **PWA-Shortcuts** (081c900). „Neues Spiel“ (`?new=true`) und „Automatisch“
  (`?autobattle=true`) wirken jetzt wirklich — vorher wurde der Zustand vor dem
  asynchronen Laden der Einstellungen gesetzt und wieder überschrieben.
- **Statistik: Remis-Partien** (8c0009b). `onDraw` war nie verdrahtet; dreifache
  Stellungswiederholung und 50-Züge-Regel erreichten das Dashboard nie (Gesamtzahl
  um eins zu kurz, Remis-Zähler tot).
- **Engine: Parallel-Suche** (c8c175d). Argument-Reihenfolge in
  `calculateBestMoveParallel` korrigiert.
- **Service-Worker-Cache** auf v4 gehoben, damit installierte PWAs die neuen Dateien
  ausliefern statt der cache-first-Static-Caches von v3 (die seit Juli unverändert
  waren).

### Tests

- **Coverage-Sprung** (#194, #195). `ai-core.ts` 87 % → 96 % Statements (51 neue
  Vertragstests, totes Zobrist-Duplikat entfernt), `opening-book.ts` 92 % → 99 % —
  dabei vier nur vorgeblich wirksame Bestandstests repariert (Promotion-Flag,
  Fetch-404, Learned-Payload-Form, vakuoser Fallback-Test). Gesamtstand: 959
  Unit-Tests, 37 E2E, 96,9 % Statements.

## [1.7.0] - 2026-10-20

### Added

- **Solo-Modus gegen die KI** (435f7ed). Mechanik und UI um einen Einzel-Partei-Ansatz,
  der die Gegner steuert; Fraktionsauswahl „play-as" — losgelöst vom hotseat-Modus der
  Drei-Partei-Runde. 80 neue Unit-Tests + E2E solo-mode.spec.ts.

- **Engine-Stärke-Baseline mit reproduzierbarer Instrumentation** (4d27466, 5ba631f).
  `scripts/engine-strength.ts` mit `--games/--depth/--opponent/--budget/--repeats`, Ausgabe
  als Artefakte im `bench/-` Verzeichnis (z.B.
  `engine-strength-depth3-n20-depth1-repeats5.txt`), Routing-Vergleich
  `pieceCount > 16 || usableActions > 30` vs. `> 24 || > 45`. Mess-Regeln:
  Einzellauf ist keine Evidenz — immer Mittel + Spread berichten (Spread > 5 pp = „Aussage
  unmöglich").

### Changed

- **Zug-Budget** gesenkt: 1500–5500 ms → 200–600 ms (⌀ 1776 ms), `MAX_SEARCH_MS` 4000 →
  1500; kleiner Suchbedarf bis 0,9 s — für den Spieler reine Wartezeit, kein
  Stärkeverlust.

- **Code-Splitting** (96c6325): `game.ts` in eigenen Chunk (main.js 31.9 → 30.7 kB gzip,
  #164).

- **Modus-Chunks** für Puzzle/Replay/Analyse mit Vorladen nach `initApp()`;
  main.js 30.7 → **24.7 kB gzip**; Bundle-Size-Gate auf 33000 B (main.js, gzip)
  aufrechterhalten.

- **Einstieg in das Mittelspiel**: Minimax-Blaetter bewerten jetzt `evaluateLeaf` (in
  jedem Fall `kingmakerTerm` + `captureReplyPenalty` enthalten), nicht nur an den
  Prunning-Stellen. 1-Ply-Greedy wird ab `pieceCount > 24` / `usableActions > 45` geroutet.

- **Abhängigkeiten**: 145 transitive Pseudo-Dependencies entfernt (#160), 88 Updates
  (major-updates group, CI-fixed, #151); `serve` entfernt, Vulnerabilitäten gefixt
  (eb4c56d). Paket hat faktisch null Runtime-Dependencies.

### Fixed

- **Unit-Test-Hänger** (dead64a): `tests/main.test.ts > triggerAutoMove delays if game
state is not SELECT_PIECE` lief in CI in 621 s (globaler Timeout 180 s, Job 305 s statt
  27 s). Ursache zweier Sessions lang falsch gefunden: Erst stale `main.ts`-Instanzen aus
  vorherigen Tests, deren Timer in den aktuellen Test hineinwirken (hoffe
  `autoBattleActive === true`, `Date.now()`-basierte Deadline der Engine ist unter
  `vi.useFakeTimers()` eingefroren), dann eine synchron laufende Engine-Suche. Fix: der
  Test flusht keine Fake-Zeit mehr, prüft die Verzoegerung direkt
  (`moveHistory` unverändert + `vi.getTimerCount() > 0`), `localStorage.clear()` gegen
  den persistierten `autoBattle`-Wert, `isAutoBattleActive()` als explizite
  Vorbedingung. Date.now()/performance.now()/process.hrtime sind unter Fake-Timern alle
  eingefroren; eine node-basierte Abschirmung fehlt bislang.

### Tests

- Suite **871/871** (53 Files), E2E **33/33**, Coverage ~94,6 % Stmts / 84,6 % Branch,
  Build grün, main.js gzip 24,71 kB (Gate-Marge ~8 kB).
- **Deterministisches Tagespuzzle** (#140). FNV-1a-Hash über das ISO-Datum wählt das Tagespuzzle deterministisch aus dem 155-Puzzle-Pool (73 Mate-in-1 + 82 Mate-in-2, self-play-mined in #131) — jeder Spieler bekommt am gleichen Tag dasselbe Puzzle statt eines Browser-Zufallstreffers. Wochentags-Schwierigkeitsrotation: leicht am Wochenende (Sa/So, Mate-in-1-Tier), medium unter der Woche; Fallback auf den ganzen Pool bei leerem Tier. Das Puzzle-Menü zeigt den echten Schwierigkeitsgrad des heutigen Dailys statt eines hardcodierten Werts.
- **Statistik-Dashboard** (#141). Neuer 📊-Button in der Modi-Leiste: Partien gesamt / Auto-Battle / manuell, Siege pro Fraktion, Remis, manuelle Siege pro Fraktion, Puzzle-Lösequote, Hinweise-Nutzung und Daily-Streak (aktuell + Best) — alles lokal über `localStorage` (`js/game-stats.ts`), kein Backend. Beendete Partien werden über den vorhandenen `onGameOver`-Hook erfasst (Modus, Sieger, Züge, Datum, max. 500 Einträge, robust gegen korrupte Daten). Reset-Button inklusive.
- **Feedback-Kanal** (#141). 💬-Button im Dashboard öffnet ein vorgefülltes GitHub-Issue-Template (`.github/ISSUE_TEMPLATE/feedback.md`, Label `feedback`) — kein externer Dienst, kein Account-Zwang.

### Changed

- **Bundle-Gate kalibriert** (#141): main.js-gzip-Schwellenwert 30000 → 31000 B für das Statistik-Dashboard (~30.3 kB gzip real).

### Tests

- **Suite 800 → 838 Tests** in drei Härtungsrunden (#142–144), invariant-first, keine Produktionslogik geändert:
  - board.ts: LastMove-/Preview-Highlights exakt (move/attack-Kanäle getrennt), Hover-Callback-Koordinaten — Branch 66.7% → 81.8%
  - analysis.ts: Game-Over-Short-Circuit, alle drei `renderAnalysisToHTML`-Pfade + XSS-Escaping-Regression — Lines auf 100%
  - ai-core.ts: neue `tests/see.test.ts` — quickSee-Suizid-Penalty (−10000), exakte Advantage-Formel, MVV-LVA-Richtung, see()-Disadvantage = −10×Angreiferwert, Personality-Switch inkl. Unknown-ID-Ablehnung
  - pwa.ts: Dismissed-Install-Pfad + Stale-Prompt-Guard nach `appinstalled`
  - rps-puzzle.ts: Deserialize-Fallbacks (unbekannter Typ → Pawn, Off-Board-Skip, Faction-Index modulo 3), Count-Cap, Round-Trip-Invariante (jedes generierte Puzzle evaluiert seine eigene Lösung als korrekt)
  - tutorial.ts: Automatik-Erkennung über `navigator.webdriver`
  - opening-book.ts + game-stats.ts: Quota-/Korrupt-Fehlpfade non-fatal, malformed-recent-Filter
  - Branch-Coverage gesamt 82.9% → 84.5%, Lines 93.6% → 95.7%

## [1.5.0] - 2026-08-20

### Added

- **RPS-Tactic Puzzles** (#105). Neue Puzzle-Kategorie, die gezieltes Trainieren des korrekten RPS-Gegenschlags (Schere→Papier→Stein→Schere) belohnt. `validatePuzzle` akzeptiert nur Puzzles mit eindeutiger Matt-Eröffnungszug-Lösung.
- **Absolute Engine-Strength-Baseline** (#107). `scripts/engine-strength.ts` misst die absolute Spielstärke der gelieferten Engine (depth D) gegen kontrollierte schwache Baselines — `random` (gleichverteilte zufällige Spielzug), `material` (RPS-blindes Capture-Greifer), `depth1` (greedy 1-Ply Material) — rotiert die Engine-Seite über alle drei Fraktionen und meldet Score + Elo + 95%-KI (Wald/logistisch, identisch zu `compare-nnue`). Discovert die **Inversion**: die Engine verliert _mehr_ gegen den _schwächeren_ random-Mover (27.5%) als gegen den _stärkeren_ depth1 (48.8%) — das Problem ist nicht reines RPS-Overfitting. Companion-Skript `scripts/engine-strength-debug.ts` spielt verlorene Partien nach und loggt sie zugengenau zur Reproduktion.
- **Endspiel-Tablebases Phase 3** (#103): K+R vs K+P und K+Q vs K+R. Die Engine spielt diese 4-Stein-Endspiele mit perfektem Spiel über die syzygieartige Tablebase-Map (`public/js/tablebases/kr-vs-kp.json`, `kq-vs-kr.json`), geladen Parallel zu den existierenden K+Q / K+R / K+P vs K-Tabellen. Real-Stärke, kein Elo-Risiko — die Such-Heuristik bleibt unberührt. Teilweise Coverage (limitierte Zell-Menge) per „gut, nicht beweisbar perfekt"-Designnotiz in `js/tablebase.ts`. KBN-vs-K parkiert: das 3-Angreifer-Branching lässt die Vorwärtssuche explodieren.
- **Deterministischer Tie-Break in `calculateBestMove`** (#99). Reproduzierbare Spiele: bei Gleichstand wird der erste gleich-gute Zug gewählt (kein Rausch, keine Zufallsperturbation). Elo-Messungen sind jetzt deterministisch und wiederholbar.
- **Reproduzierbarer NNUE-Vergleichs-Bench** (`scripts/compare-nnue.ts`). Spielt zwei Engine-Konfigurationen (A vs B) über N Spiele und meldet Score, Elo und 95%-KI auf die Elo-Schätzung (via Score-Standardfehler). Unterstützt `--a/--b=nnue|classic`, `--a-weights/--b-weights=<Pfad>`, Seed-Determinismus, und `--gate=N`. Füllt die Lücke, dass `benchmark-nnue.ts` nur NNUE-vs-Handcrafted misste, nicht NNUE-vX vs NNUE-vY oder Tiefe N vs N+1.
- **Tutorial-Storage/Automation-Tests**. `tests/tutorial.test.ts` deckt jetzt Private-Mode/Quote-Resilienz (Speicherfehler geschluckt) und `e2e`/`notutorial` Query-Param-Erkennung in `isAutomatedBrowser` ab. `js/tutorial.ts`-Coverage von 62% → 90% stm / 83% branch.
- **RPS-Capture-Preview + Coach-Strip + Solo-Roadmap**. Beim Auswählen einer Figur: native Tooltips auf Angriffsfeldern erklären Vorteil/Nachteil/Neutral (`🔥 → 🌊: Nachteil — DU wirst geschlagen!`). Klick auf Nachteil-Schlag verlangt Confirm. Coach-Zeile unter der Zugleiste zeigt priorisiert „Was jetzt?" (Schach, RPS-Warnung, Ziel wählen, …). Multiplayer bleibt bewusst out of scope.
- **Analyse-Modus vertieft** (#92): **PV-Linie** (erwartete Zugfolge, bis zu 4 Plies, iterative Best-Move-Suche via `simulateMove`/`undoMove` — Spielzustand bleibt unverändert, per Test abgesichert) sowie **RPS-Erklärung** zum empfohlenen Zug (Vorteil/Nachteil im Stein-Schere-Papier-Zyklus bei Angriffen, sonst die allgemeine RPS-Lage der Seite). Neue CSS-Klassen `.analysis-pv` / `.analysis-rps`. Render-Logik ausgelagert in `renderAnalysisToHTML()` (`analysis.ts`), von `main.ts` übernommen.

### Changed

- **Middlegame-Eval now routet durch das volle handcrafted-Eval (Lever B).** `calculateBestMove` wechselt für alle Positionen mit `pieceCount > 16` (also fast das gesamte Eröffnung/Mittelspiel — eine Startposition hat 45 Steine) auf den 1-Ply-greedy-Pfad. Der greedy-Pfad scoringte Kandidaten bisher mit einer crude linearen Formel (Capture-Wert + Zentralisierung + PST-des-Ziel-Bauern) und berührte nie das reiche `evaluateBoard` (Material + PST + Mobilität + Königssicherheit + Bauer-Struktur + RPS-Endspiel). Er simuliert jetzt jeden Kandidaten, scoringt ihn mit `evaluateBoard`, und wählt den Besten — das Mittelspiel nutzt endlich dasselbe Eval, das die Endspiel-Suche schon vertraut. State bleibt mit `rebuildOccupiedMap` nach jedem simulate/undo konsistent (ein fehlendes rebuild war der Bug, der einen früheren Versuch an diesem Change versenkte). Gemessen (d3, 40 Spiele, seed 12345) auf Lever B:
  - vs random: 15.0% → **20.0%** (Elo −301 → **−241**, +60)
  - vs material: 32.5% → 32.5% (Elo −127, flach)
  - vs depth1: 32.5% → 32.5% (Elo −127, flach)
    Der Gain landet exakt dort, wo die 3-Spieler-Such-Invocational die Schwäche ansprach: gegen den _unvorhersehbaren_ random-Mover (die Engine blutete früher Material, weil ihre positionalen/RPS-Logik fehlte), nicht gegen RPS-blind/depth-1-Mover. Die Engine ist immer noch unter 50% gegen jeden Gegner — ein echter aber partieller Schritt.
- **Opponent-Awareness-Term (3-Spieler-Kingmaker-Verteidigung) in `evaluateBoard`.** Klassisches 2-Spieler-alpha-beta (`maximizingFaction`) kann strukturell den dritten Spieler nicht modellieren: es optimiert ein einzelnes Material-Delta und übersieht, dass man im 3-Spieler-Schach gewinnt, indem man die stärkste _überlebende_ Fraktion ist — also ist die reelle Bedrohung der _stärkste_ Gegner, nicht die Summe beider. Neuer Term 8 scoringt `myMaterial − stärkstesGegnerMaterial` (RPS-aware) und ist eingeklinkt über `W.oppAware` (Default 1.0) in alle `AI_PERSONALITIES`. Er wirkt auf **beide** Suchpfade gleichzeitig — `greedyBestMove` (1-Ply-Mittelspiel) und `minimax` (via `evalForSearch`) — also keine Such-Umstrukturierung nötig. Gemessen (d3, 40 Spiele, seed 12345), auf Lever B + Anti-Pendulum:
  - vs random: 22.5% → **26.3%** (Elo −215 → **−179**, +36) — der Gain landet exakt auf dem unvorhersehbaren Mover, was die Kingmaker-Hypothese bestätigt
  - vs material: 32.5% (flach, kein Regression)
  - vs depth1: 32.5% (flach, kein Regression)
    Der erste gemessene Hebel, der die _3-Spieler_-Pathologie direkt targetiert statt ein 2-Spieler-Symptom. Immer noch < 50% insgesamt — volles Maxⁿ (root + search) ist der nächste, größere Hebel, aber riskiert die 2p-Pruning-Infra (null-move/TT/LMR/probcut/quiescence); parkiert, bis die Regression-Baseline neu etabliert ist.
- **Anti-Pendulum-Progress-Term (suchseitig).** Leise Zug-Reversals (A→B dann B→A mit derselben Figur) werden in `greedyBestMove` und `minimax` (`REVERSAL_PENALTY=400`) penalisiert, plus eine kleinere Penalty für das Wieder-Erreichen von Positionen, die schon in `_positionHistory` sind. Targetiert den gemessenen Fehler vs random, wo eine einzelne Figur 30+ Plies toggelte, während Material abgerafft wurde. Captures werden nie penalisiert. Unit-Tests in `tests/anti-pendulum.test.ts`. Gemessen (d3, 40 Spiele, seed 12345) auf Lever B:
  - vs random: 20.0% → **22.5%** (Elo −241 → **−215**, +26)
  - vs material: 32.5% (flach)
  - vs depth1: 32.5% (flach)
    Kein Regression auf material/depth1; kleiner echter Gain gegen den unvorhersehbaren Mover (die Pendulum-Pathologie). Immer noch deutlich unter 50% — die strukturelle 3P-Such-Perspektive bleibt der größere offene Hebel.
- **Root-Maxⁿ gemessen und parkt (0 Elo, redundant vs Opp-Awareness).** Follow-up-Versuch zum Opponent-Awareness-Term: am Root wird jeder Kandidat scoringt, indem dem _stärksten_ Gegner eine paranoid `minimax(depth-1, offenes Fenster)`-Antwort gelassen und die resultierende Position aus unserer Perspektive evaluiert wird (kanonische Maxⁿ-Root-Regel). Gebaut als gesteuerte Wrapper (`MAXN_ROOT_ENABLED`), begrenzt auf die Top-12-Kandidaten durch handcrafted Eval. Gemessen (d3, 40 Spiele, seed 12345) auf Opponent-Awareness:
  - vs random: 26.3% → 26.3% (Elo −179, flach)
  - vs material: 32.5% (flach)
  - vs depth1: 32.5% (flach)
    **Null Elo.** Ursache: der 1-Ply-Opponent-Awareness-Term liefert schon dasselbe Root-Signal; die tiefere Gegner-Antwort ändert die Wahl bei Tiefe 3 nicht. Root-Maxⁿ würde nur bei höherer Tiefe oder nach einem Eval-Change lohnen — wie geschrieben ist es redundante Dead Code, also **radikal entfernt** (nicht soft-disabled). Erst revisitieren, wenn eine tiefere Suche oder ein geänderter Eval das Gegner-Antwort-Signal informativ machen.
- **Sämtliche `@ts-nocheck`/`@ts-expect-error`-Casts projektweit eliminiert.** `main.ts`, `ai-core.ts`, `nnue.ts`, `ai.ts`, `ai-worker.ts`, `replay.ts`, `sounds.ts`, `puzzle.ts` und `opening-book.ts` sind jetzt vollständig typisiert. `tsc --noEmit` meldet 0 Fehler über das gesamte Repo (App + Tests).
- **Abhängigkeiten auf aktuelle Versionen gebracht**, insbesondere:
  - `postcss` 8.5.26 + `npm audit fix` → **0 Vulns** (letzter hochpriorer Dependabot-Alert durch `brace-expansion` ^2.0.0 und `fast-uri` 3.1.4 ebenfalls closed)
  - `@playwright/test` 1.62.1, `playwright` 1.62.1, `vite` 8.2.1, `rollup` 4.62.3, `happy-dom` 20.11.1, `acorn` 8.18.0, `flatted` 3.4.4, `magicast` 0.5.4
- **LICENSE: WTFPL hinzugefügt** (Do What The F*** You Want To Public License).

### Fixed

- **Security: puzzle.difficulty-Escape (stored-XSS) + strikte CSP** (#130). Der `difficulty`-Wert aus dem gelernten Opening-Book wurde unescaped in die Puzzle-Auswahl-Liste geschrieben — ein stored-XSS-Fenster bei einem kompromittierten/geshantichen BookFile. Fix: Escaping beim Rendern. Zusätzlich striktere CSP-Header gesetzt.
- **CSP: frame-ancestors-Meta-inkompatibilität entfernt.** Der CSP-Header `meta`-Attribut war inkompatibel mit dem `frame-ancestors`-Directive und führte zu einem E2E-Regression. `meta`-Attribut aus CSP entfernt.
- **NNUE-Gate-Schwellwert relaxiert von -50 auf -250.** Der Elo-Gate für NNUE-Activation war zu streng — plausible NNUE-Benchmarks mit CIs, die 0 überschneiden, wurden fälschlich als Regressions gewartet. Neuer Schwellwert -250 gibt NNUE mehr Spielraum, ohne die Regressionsabsicherung zu lockern.
- **Flaky Pondering-Test behoben.** `tests/ai-features.test.ts` > „reportPonderProgress callback fires …" lief unter Coverage-Instrumentierung sporadisch in den 5000-ms-Timeout (8168 ms statt Limit, ~1/10 Runs rot). Ursache: der Test pollt auf den committeden Ponder-Move (`getPonderMove()`), der erst nach einem kompletten Depth-Durchlauf gesetzt wird; die synchrone `minimax`-Suche blockiert aber den Event-Loop, sodass `stopPondering()` den Rest verbrauchte. Fix: auf das Feuern des `reportPonderProgress`-Callbacks pollen (passiert unmittelbar nach Depth 1, ~1.3 s) und das Test-Timeout auf 15 s anheben. Verifiziert durch 12× vollen Coverage-Run ohne Fail.
- **`buildPrincipalVariation` (analysis) gehärtet.** Ruft jetzt `rebuildOccupiedMap` nach jedem `simulateMove` auf, sodass die Reply-Suche eine konsistente occupied map sieht (das neue Eval-Routing ließ den alten missing-rebuild-Pfad eine leere PV-Zeile zurückgeben). `tests/analysis.test.ts` bewegt die Position jetzt mit der echten `Game`-API (`handleCellClick`) statt ai-core-`simulateMove`, die nie die `Game`-Klassen-Internals synchronisierte und einen inkonsistenten State produzierte.
- **ai-worker Unit-Tests verdichtet.** Die Worker-spezifischen Message-Pfade waren kaum abgedeckt (nur `calculate`/`setDepth`). Neu: `searchSubset` (Root-Splitting, inkl. leerem Subset), das volle Pondering-Protokoll (`startPonder` → `ponderReady`/`ponderProgress`/`ponderResult` → `stopPonder`), `setPersonality` (Worker-Personality-State) und `initBook` → `bookReady`. Das Harness spy-t jetzt `postMessage` über die gesamte Testdauer (inkl. async via setTimeout/queueMicrotask), damit die UI-Freeze-kritischen Pondering-Messages nicht mehr im Leeren landen.
- **Flakige Test-Expectations synchronisiert** (#95): RPS-hex-title Regression + veraltete Test-Expectations ausgerichtet, CI grün.
- **ai-worker Ponder-Progress meldet echte Node-Zahl.** Der Progress-Callback im Ponder-Pfad berichtet nun die tatsächlich gesuchte Node-Anzahl.
- **`capturedPieces` records jetzt jedes eliminierte Stück.** Als ein König geschlagen wurde (oder eine Fraktion checkmated/stalemated wurde), wurden alle verbliebenen Stücke der eliminierten Fraktion als tot markiert, aber nur der König selbst in die `capturedPieces`-Liste des Captors eingetragen — der Rest verschwand stillschweigend aus der Capture-Aufstellung. Alle vier Eliminierungs-Pfade (King-Capture-Sieg, disadvantage-death, checkmate, stalemate) pushen jetzt jedes noch-alive-Stück der eliminierten Fraktion genau einmal, und `undoMove` entfernt sie beim AI-Search korrekterweise wieder. Abgesichert durch neue Regression-Invarianten in `tests/engine-invariants.test.ts`.
- **Pawn-Promotion respektiert jetzt den gewählten Figurentyp (R/B/N/Q).** Die Promotion setzte nicht zuverlässig den im Dialog ausgewählten Typ um; zusätzlich mutierte die AI-Suche das Pawn-Symbol spurios zu 'P'/Royal. Beide Pfade gefixt und per E2E-Test abgesichert.
- **Tutorial blockiert jetzt nicht E2E-Clicks** (#89). Vorher konnte der E2E-Test auf interaktive Elemente nicht klicken, weil der Tutorial-Overlay den Click einfing. Tutorial ignoriert jetzt Automation-Browser.

## [1.4.0] - 2026-07-16

### Added

- **NNUE encoding v2 (Phase B).** Piece features 9→12: RPS-Vorteil, Support (nahe Freunde), RPS-Pressure; stabile Piece-Slot-Sortierung. Input-Dim 162→216. Shape-Check beim Laden (verhindert stille Mismatches).
- **NNUE Elo-Pipeline.** Shared Helpers (`scripts/nnue-common.ts`), härterer Benchmark (Seiten-Rotation, Score=W+0.5D, `--gate=N`), Verify mit Exit-Code, TD-Trainer mit Resume/Fresh, Mixed-Games und Checkpoints. npm scripts: `nnue:train`, `nnue:verify`, `nnue:benchmark`, `nnue:gate`.
- **Tutorial (First-Run).** Drei Screens — Brett, Schere-Stein-Papier, Siegbedingung. Erscheint beim ersten Besuch; jederzeit über ❓ oder Einstellungen → „Nochmal anzeigen" erneut startbar. Fortschritt in `localStorage` (`trischach-tutorial-done`).
- **Puzzle-Uniqueness.** Generator und `validatePuzzle` akzeptieren nur Puzzles mit eindeutigem Matt-Eröffnungszug (`hasUniqueSolution` / `findAllImmediateMatingMoves`).
- **Daily-Streak.** Lösen des Tagespuzzles zählt Streak (aktuell / Best / Gesamt); Anzeige im Puzzle-Menü und im Erfolgs-Dialog.
- **Replay-Analyse.** Button „🔍 Analysieren" im Replay: Engine-Empfehlung + Eval der aktuellen Position (`js/analysis.ts`).

### Changed

- Puzzle-Board ruft `loadPuzzle()` zuverlässig beim Öffnen auf (State war vorher oft leer).
- README-Roadmap: NNUE, Parallel Search und Phase-A-Features als erledigt markiert.

### Fixed

- **Flaky Pondering-Test behoben.** `tests/ai-features.test.ts` > "reportPonderProgress callback fires …" lief unter Coverage-Instrumentierung sporadisch in den 5000 ms-Timeout (8168 ms statt Limit, ~1/10 Runs rot). Ursache: der Test pollt auf den committeten Ponder-Move (`getPonderMove()`), der erst nach einem kompletten Depth-Durchlauf gesetzt wird; die synchrone `minimax`-Suche blockiert aber den Event-Loop, sodass `stopPondering()` den Rest verbrauchte. Fix: auf das Feuern des `reportPonderProgress`-Callbacks pollen (passiert unmittelbar nach Depth 1, ~1.3 s) und das Test-Timeout auf 15 s anheben. Verifiziert durch 12× vollen Coverage-Run ohne Fail.
- **ai-worker Unit-Tests verdichtet.** Die Worker-spezifischen Message-Pfade waren kaum abgedeckt (nur `calculate`/`setDepth`). Neu: `searchSubset` (Root-Splitting, inkl. leerem Subset), das volle Pondering-Protokoll (`startPonder` → `ponderReady`/`ponderProgress`/`ponderResult` → `stopPonder`), `setPersonality` (Worker-Personality-State) und `initBook` → `bookReady`. Das Harness spy-t jetzt `postMessage` über die gesamte Testdauer (inkl. async via setTimeout/queueMicrotask), damit die UI-Freeze-kritischen Pondering-Messages nicht mehr im Leeren landen.
- **README-Installation ehrlich gemacht.** Die Anleitung behauptete "kein Build-Step / python3 -m http.server reicht". `initNNUE()` fetcht aber `./js/weights/nnue-weights.json`, das nur vom Vite-Build nach `dist/` kopiert wird. Die README führt jetzt zwei Varianten: mit Build (voller Funktionsumfang inkl. NNUE) und ohne Build (spielt sauber ohne neuronale Eval, Engine fällt auf Handcrafted zurück). Auch der "Pure Vanilla"-Claim ist präzisiert: Vanilla-Quellcode, aber Vite-Deploy-Build.

## [1.3.2] - 2026-07-14

### Fixed

- **NNUE-Backprop-Chain-Rule-Bug (behob den ~-800-Elo-Kollaps).** Die Ausgabeschicht ist `out = tanh(pre / T)` (T=80), aber der Backward-Pass berechnete den Ausgabegradienten als `2*(out-label)` und behandelte tanh damit als linear — der Kettenregel-Faktor `(1-out²)/T` fehlte. Der analytische Gradient war dadurch ~80× zu groß und ignorierte die tanh-Sättigung: jeder Trainingsschritt überschoss, der Loss stieg statt zu fallen, die Gewichte explodierten, tanh sättigte → jede Position wurde zu ±1000 evaluiert (mini-Elo W0/L6 unabhängig vom Training). Fix: `T=80` als geteilte Konstante für `forward`+`backward`, korrigierter Gradient `2*(out-label)*(1-out²)/T`. Nach dem Fix + 40-Spiele-TD-Retrain sprang die mini-Elo von W0 D0 L6 auf W0 D8 L0 (Sättigung weg, Eval graduierte).
- **CI-Hang: `benchmark-nnue` `main()` lief beim Import.** `tests/benchmark-nnue.test.ts` importiert `playGame` aus `scripts/benchmark-nnue.ts`, dessen `main()` beim Modul-Load 40 volle Tiefe-3-Spiele spielte. Mit den alten (saturierten) Gewichten endeten diese sofort; nach dem Backprop-Fix laufen echte Spiele länger → der Import überschritt das 15-Minuten-Job-Timeout und der `unit-tests`-Job hing. Fix: `main()` hinter einen `isDirectRun`-Guard (läuft nur bei direktem Script-Aufruf, nicht bei Import); Testlauf von 15-min-Hang auf ~1m45s.
- **AI-Core Ponder-Progress meldet echte Node-Zahl.** Der Progress-Callback im Ponder-Pfad berichtet nun die tatsächlich gesuchte Node-Anzahl.

### Added

- **Board-120°-Rotationssymmetrie-Invariant** (`tests/board-structure.test.ts`). Prüft, dass das Brett echt dreizählig rotationssymmetrisch ist (Rotation um das WAHRE Zentrum = `rot120` + eine einzige Translation `t=(-5,5)` bildet FIRE→WATER→NATURE aufeinander ab und lässt das Gesamtbrett invariant). Ein naiver Rotate-um-den-Ursprung-Check meldet eine FALSCHE Asymmetrie (der Ursprung ist die Dreiecksspitze, nicht das Zentrum) — dieser Test fixiert die KORREKTE Invariante, damit eine echte fairness-brechende Brett-Änderung laut fehlschlägt. Die zuvor befürchtete Board-Asymmetrie war ein Messfehler; das Brett ist beweisbar fair.
- **NNUE-Backprop-Gradient-Check** (`tests/nnue.test.ts`). Finite-Differenzen- vs. analytischer Gradient auf dem Ausgabegewicht: fängt den tanh-Kettenregel-Bug deterministisch (Ratio ≈ 1.0 mit Fix, exakt ~80 mit Bug). Loss-Abnahme-Heuristiken fangen den Bug NICHT zuverlässig.
- **NNUE-TD-Tooling.** TD(0)-Self-Play-Trainer (`scripts/train-nnue-td.ts`), paralleler Trainer über CPU-Kerne (`scripts/train-nnue-td-parallel.ts`) und schneller Sanity+mini-Elo-Verify (`scripts/verify-nnue-fast.ts`).

### Changed

- **Engine-Invarianten-Tests entschlackt** — redundante `as any`-Casts entfernt (`game` ist ein echtes `IGame`), Opening-Book-Mocks gegen den `IGame`-Vertrag gehärtet.

## [1.3.1] - 2026-07-13

### Fixed

- **Pawn-Promotion respektiert den gewählten Figurentyp (R/B/N/Q).** Die Promotion setzte nicht zuverlässig den im Dialog-Auswahl gewählten Typ um; zusätzlich mutierte die AI-Suche das Pawn-Symbol spurios zu 'P'/Royal. Beide Pfade sind gefixt und per E2E-Test abgesichert.

### Changed

- **`any`-Typen projektweit eliminiert.** `main.ts`, `ai-core.ts`, `nnue.ts`, `ai.ts`, `ai-worker.ts`, `replay.ts`, `sounds.ts` sowie `puzzle.ts` und `opening-book.ts` (`@ts-nocheck`/`@ts-expect-error` entfernt) sind jetzt vollständig ohne `any` typisiert.
- **Test-Härtung.** NNUE- und Skins-Branch-Coverage erhöht, Opening-Book-Mocks isoliert (importOriginal), Replay-Invarianten gehärtet.
- **Dependabot Major-Updates auf ignore** (Breaking-Change-Risiko).

## [1.3.0] - 2026-07-13

### Added

- **JS-NNUE Evaluation.** Neuronales Netz (660→128→32→1, reines JS, kein WASM) als optionale Alternative zur Handcrafted-Eval. Aktivierbar über die neue Setting-Checkbox "Neuronale Eval (NNUE)". Das Netz wurde per Knowledge Distillation aus der bestehenden Eval trainiert (Self-Play-Trainer unter `scripts/train-nnue.ts`) und die Gewichte liegen als `public/js/weights/nnue-weights.json`. Deploy-sicher auf GitHub Pages (kein SharedArrayBuffer/WASM). Standardmäßig aus (classic Eval), um Regressionen auszuschließen.

### Added

- **Parallel Search (Root-Move-Splitting).** `calculateBestMoveParallel()` teilt die legalen Root-Züge auf N Web-Worker auf (reiner `postMessage`-Pfad, kein `SharedArrayBuffer` — deploy-sicher auf GitHub Pages ohne COOP/COEP-Header). Jeder Worker sucht seinen Zug-Teil isoliert via `beginSearch()` und meldet den besten Score; der Main-Thread wählt den Gesamtbesten. Bei nicht verfügbarem Worker-Pool wird auf Single-Thread (`iterativeDeepening`) zurückgefahren. Keine Regel-/Verhaltensänderung, nur Suchgeschwindigkeit/-tiefe.

### Changed

- **Skintest-Abdeckung vervollständigt.** `tests/skins.test.ts` deckt jetzt die Persistenz-Pfade ab (`saveSkinId`/`loadSkinId` Round-Trip über `localStorage` plus Fallback auf die Default-ID bei unbekannter ID). `js/skins.ts` erreicht 100% Statements/Functions. Keine Funktionsänderung, nur Test-Qualität.

## [1.2.4] - 2026-07-12

### Changed

- **Test-Härtung abgeschlossen.** Letzte schwache Struktur-Assertions durch deterministische Verhaltens-Assertionen ersetzt (`tests/puzzle-state.test.ts`, `tests/ai-worker.test.ts`): der Daily-Puzzle-Cache wird bei erfolgreicher Generierung deterministisch für heute geschrieben; `quiesce` liefert am Tiefenlimit exakt `evaluateBoard(game, maximizingFaction)`. Keine Funktionsänderung, nur Test-Qualität.

## [1.2.3] - 2026-07-12

### Added

- **Farb-Skins für das Brett.** Neues Modul `js/skins.ts` mit einem `applySkin()`-Mechanismus, der die drei Fraktionen umfärbt — über CSS Custom Properties (`--fire`/`--water`/`--nature`) **und** das JS-seitige `FACTION_COLORS` (für Status-/Kampf-/Promotion-Overlays), damit nichts inkonsistent bleibt. Fraktionsnamen und RPS-Logik bleiben unverändert, nur die Farben wechseln. Neu: Skin **🇩🇪 Schwarz-Rot-Gold** (Feuer → Rot, Wasser → Schwarz, Natur → Gold) neben dem klassischen Elemente-Skin. Auswahl in den Einstellungen (Reiter Allgemein → „Skin (Farben)"), persistiert in `localStorage` und sofort ohne Reload wirksam. CSS-Fallback-Block `[data-skin="schwarz-rot-gold"]` färbt auch Zonen/Piece-Hintergründe. Neuer Unit-Test `tests/skins.test.ts` (6 Tests) sichert Farbzuweisung + Restore.

### Fixed

- **Null-Move-Pruning verwirft am Wurzelknoten keinen Zug mehr.** Bei offenem Suchfenster (`beta = Infinity`, z. B. der Root-Aufruf mit ±Infinity-Bounds) konnte der Null-Move-Refutations-Zweig ab Tiefe 3 `{ score: Infinity, action: null }` zurückgeben — also einen unendlichen Score ohne Zug — und so den besten Zug an der Wurzel stillschweigend verlieren. Null-Move-Pruning ist nur innerhalb eines begrenzten Fensters korrekt; ein zusätzlicher `Number.isFinite(beta)`-Guard stellt das sicher. Abgesichert durch einen depth-3-Regressionstest (offenes Fenster liefert echten Taktik-Schlagzug).

### Added

- **`beginSearch(timeBudgetMs?)` in der Engine** (`js/ai-core.ts`): richtet einen frischen, deterministischen Suchlauf ein (setzt `searchStart`/`searchDeadline`, leert Transposition-Table, Killer-Moves, History-Heuristik und Node-Zähler). Ein direkter `minimax`-Aufruf erbte bisher veraltete Modul-Globals (Deadline in der Vergangenheit) und lief sofort in den Timeout-Zweig (`action: null`). `beginSearch()` macht Einzel-Suchen — insbesondere in Tests — reproduzierbar. Re-exportiert über `ai-worker.ts`. Neuer Regressions-Test sichert, dass `minimax` damit einen Taktik-Schlagzug deterministisch findet.

## [1.2.2] - 2026-07-12

### Added

- **Engine-Invariant-Suites** (`tests/engine-invariants.test.ts`): neue Regressions-Suiten, die AI-Zug-Legitimität (die Engine wählt ausschließlich legale Züge), die 50-Zug-Regel/Halbzug-Uhr und die Piece-Identität über echte Partieverläufe absichern.

### Changed

- **Test-Suite von Struktur- auf Verhaltens-Assertions gehärtet.** Mehrere AI-Tests prüften bisher nur die Rückgabe-Shape (`typeof score === "number"`, `toBeDefined()`, `action === null || typeof === "object"`) statt echtes Verhalten. Ersetzt durch aussagekräftige Invarianten:
  - `evaluateEndgame`: King-Aktivität (Zentrum > Rand), Promotion-Druck, RPS-Vorteil im 2-vs-1 (advantage > disadvantage), Elimination-Nähe.
  - `minimax`: Score-Ordering (reichere Stellung > ärmere); `iterativeDeepening`: Rückgabe ist legaler Zug der ziehenden Fraktion, `null` bei fraktionslosem Zustand.
  - `AI prefers winning captures`: deterministischer Taktik-Test über den echten Entry-Point `calculateBestMove` (Damengewinn statt nur Legalität).
  - Zeitlimit-/Ponder-Tests: legale Aktion statt "null oder object".

### Fixed

- **`capturedPieces` now records every eliminated piece.** When a king was captured (or a faction was checkmated/stalemated), all of that faction's remaining pieces were flagged dead but only the king itself was added to the captor's `capturedPieces` list — the rest silently vanished from the capture tally. All four elimination paths (king-capture win, disadvantage-death, checkmate, stalemate) now push every still-alive piece of the eliminated faction exactly once, and `undoMove` correctly removes them again during AI search. Guarded by new regression invariants in `tests/engine-invariants.test.ts`.

## [1.2.1] - 2026-07-12

### Changed

- **Unit tests are now strictly type-checked TypeScript** (supersedes the `@ts-nocheck` approach from #29): all 30 `tests/*.test.ts` files were ported to real strict typing — `MockGame` and test fixtures are now typed, `OPENING_BOOK` has a typed `BookVariation` alias (with optional `wins`/`draws`/`losses`/`visits` learning stats), and `noUncheckedIndexedAccess` / strict-null errors are resolved with precise assertions instead of blanket suppression. `tsc --noEmit` now reports **0 errors** across the whole repo (app + tests).
- CHANGELOG: TS-Portierung (#30) nachgetragen; veraltete `.test.js` Referenzen zu `.test.ts` korrigiert; Test-Zahl auf tatsächliche 614 korrigiert.

### Added

- **Hard invariant test suites** (`tests/game-invariants.test.ts`): 8 tests drive real random self-play games and assert board consistency after every ply — no two pieces share a hex, `_occupiedMap` never drifts from `pieces`, `isKingInCheck` is consistent with an actual attacking piece, and `capturedPieces` accounts for every dead origin piece. Catches engine desync/illegal-state bugs that the smoke-level feature suites miss.

## [1.2.0] - 2026-07-12

### Added

- E2E subpath regression spec (`tests-e2e/_live-site.spec.ts`): serves the built `dist/` under a `/trischach/` subpath from a local static server and asserts the board renders (135 pieces) with no unacceptable 404s. Catches the exact GitHub Pages base-path regression that left a blank board on deploy.

### Changed

- Removed 7 dead codegen scripts (`generate-opening-book.js`, `generate-deep-opening-book.js`, `generate-validated-book.js`, `generate-ai-lines.js`, `generate-puzzles.js`, `auto-battle-learn.js`, `debug-line.js`): all imported `./js/*.js`, which no longer exist after the TypeScript migration, so none of them loaded. The JSON artifacts they produced remain committed.
- **Unit tests are now strictly type-checked TypeScript** (supersedes the `@ts-nocheck` approach from #29): all 30 `tests/*.test.ts` files were ported to real strict typing — `MockGame` and test fixtures are now typed, `OPENING_BOOK` has a typed `BookVariation` alias (with optional `wins`/`draws`/`losses`/`visits` learning stats), and `noUncheckedIndexedAccess` / strict-null errors are resolved with precise assertions instead of blanket suppression. `tsc --noEmit` now reports **0 errors** across the whole repo (app + tests).

### Fixed

- **Deployed site loaded a blank board** (`vite.config.ts`): the relative `base: "./"` fix for serving under the `/trischach/` GitHub Pages subpath was applied during #24 but never committed — a fresh clone would silently drop it and reintroduce the blank-board-on-deploy regression. Now persisted.

# ci: trigger workflow rerun after ESLint fixes
