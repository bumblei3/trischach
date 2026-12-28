# trischach — Verlauf

Dies ist der frühere Inhalt von [`STATUS.md`](../STATUS.md), unverändert
übernommen am 2026-12-10 (nur Überschriften eine Ebene tiefer). `STATUS.md`
ist seitdem eine kurze Ist-Seite; die ausführlichen Absätze einer Runde
(Ursache, Messung, Verifikation) kommen ab jetzt oben in diese Datei.

Zeitangaben und Commit-Bezüge gelten für ihren Tag, nicht für heute.

## 2026-12-23 — Zeichen für Duell und verlorene Kämpfe

Gewonnene und verlorene Kämpfe unterschieden sich nur durch Grün und Rot. Und wer im Duell überlegen
ist, erfuhr nur aus der Hinweiszeile, dass er geschlagen werden kann, nicht welche Figur es trifft.

- `duelThreats` in `js/duel-threats.ts` nennt die Felder, die erst die Duell-Regel angreifbar macht.
  Für die unterlegene Fraktion ist die Liste leer, denn ihr Gegner durfte immer schlagen.
- `setBadges` im Renderer zeichnet „!“ und „✕“ und ergänzt die Beschriftung der Zelle. Die Zeichen
  bleiben beim Drehen oben rechts. In der Wiederholung und bei KI-Zügen gibt es kein „!“.

## 2026-12-23 — Duell der letzten zwei

Die drei Fraktionen gewinnen gleich oft, aber das Duell am Ende war entschieden, bevor es begann:
Die im Schere-Stein-Papier unterlegene Fraktion konnte nichts schlagen, ohne die eigene Figur zu
verlieren. KI gegen KI mit 15 % Zufallszügen, vier Regeln für genau zwei lebende Fraktionen:

| Regel                                        | Partien | Überlegener gewinnt | Duell (Median) | Remis |
| -------------------------------------------- | ------- | ------------------- | -------------- | ----- |
| bisher                                       | 446     | 98 % ± 1            | 4 Halbzüge     | 0 %   |
| beide Figuren fallen                         | 81      | 66 % ± 12           | 13             | 27 %  |
| ohne Schere-Stein-Papier                     | 204     | 41 % ± 7            | 10             | 2 %   |
| Gleichwertiges und Stärkeres schlagen (Wahl) | 316     | 61 % ± 6            | 13             | 7 %   |
| dieselbe, neun zufällige Halbzüge am Anfang  | 500     | 74 % ± 4            | 10             | 3 %   |

Hat der Unterlegene mindestens drei Punkte mehr, gewinnt der Überlegene mit der neuen Regel noch
34 % ± 15 und 58 % ± 9, vorher 91 % ± 7. Ohne Schere-Stein-Papier gewann der Startspieler jede
zweite Partie.

- `attackResult` in `js/duel.ts` entscheidet jetzt jeden Angriff, im Spiel und in der Engine.
- Dateien bis Version 1.3 laden mit `Game.legacyDuel`, neue heißen 1.4. Ein alter Spielstand im
  Browser geht nur weiter, wenn kein Angriff darin heute anders ausginge.
- Setzt ein Zug zwei Fraktionen zugleich matt, scheidet nur die erste aus, wenn die zweite im
  Duell noch einen Ausweg hat.
- Puzzles: Fast alle spielen im Duell. 59 fielen weg (kein Matt mehr oder nicht erzwungen), 49 neue
  stammen aus Duellen im Selbstspiel. Alle 120 bestehen `scripts/validate-puzzles.ts`.

## 2026-12-23 — Kurzliste aus STATUS.md

Bisherige Zeilen aus „Erledigt“, aus [`STATUS.md`](../STATUS.md) hierher verschoben.

- 2026-12-23: Letzter Ausweg hält länger, kein falsches Remis nach Rückgängig.
- 2026-12-23: v1.21.0 veröffentlicht.
- 2026-12-23: Puzzles in drei Stufen, freitags ein schweres Tagespuzzle.
- 2026-12-23: Letzter Ausweg, nach dem Matt zurück zur entscheidenden Stelle.
- 2026-12-23: v1.20.0 veröffentlicht.
- 2026-12-23: `main.ts` weiter aufgeteilt (1770 statt 2567 Zeilen), Figurenmenü repariert.
- 2026-12-23: Kampffenster wegklickbar, „Leichter Einstieg“ läuft langsam aus.
- 2026-12-23: Matt-Puzzles: Gegner antwortet selbst, alle richtigen Züge zählen.
- 2026-12-23: v1.19.0 veröffentlicht.
- 2026-12-23: Verlauf markiert Felder, Brett am Handy ruhig, KI-Tiefe umbenannt.
- 2026-12-23: „Leichter Einstieg“, die KI setzt anfangs nicht matt.
- 2026-12-23: Partie gegen die KI aus `main.ts` nach `js/solo-game.ts` gezogen.
- 2026-12-23: Brett dreht sich auch bei früher gewählter Fraktion.
- 2026-12-23: v1.18.0 veröffentlicht.
- 2026-12-23: Rückgängig gegen die KI, Meldung beim Ausscheiden, Brett dreht sich mit.
- 2026-12-23: KI wandelt Bauern nicht mehr sofort um (#254 zurückgenommen).
- 2026-12-22: v1.17.0 veröffentlicht.
- 2026-12-22: Matt-Warnung, gefährliche Zielfelder sind gestrichelt.
- 2026-12-22: v1.16.0 veröffentlicht.
- 2026-12-22: Toter Code entfernt, der Compiler meldet jetzt Ungenutztes.
- 2026-12-22: Übersehenes Matt behoben, KI zählt Bauern bis zum nächsten Rand.
- 2026-12-22: v1.15.0 veröffentlicht.
- 2026-12-22: Bauern wandeln sich am ganzen Brettrand um.
- 2026-12-22: Ruhigeres Brett, heller Modus, Partieende richtig angezeigt.
- 2026-12-22: v1.14.0 veröffentlicht.
- 2026-12-22: Schonfrist, in den ersten zwei Runden kein Schach.
- 2026-12-22: Spielstart gegen die KI als Knöpfe, klarere Hinweise, Kampfleiste oben.
- 2026-12-22: v1.13.0 veröffentlicht.
- 2026-12-22: Startspieler wechselt mit jeder Partie.
- 2026-12-22: Wiedergabe zeigt exakt die gespielte Partie, Balken gedrittelt.
- 2026-12-22: Aufstellung für alle gleich, Eröffnungsbuch entfernt.
- 2026-12-22: v1.12.0 veröffentlicht.
- 2026-12-22: Brett und Knöpfe passen ohne Scrollen, Umwandlung für alle gleich.
- 2026-12-22: CI installiert den Browser in Sekunden statt Minuten, Cache verkleinert.
- 2026-12-22: v1.11.0 veröffentlicht.
- 2026-12-22: Toten Code und Push-Attrappen entfernt.
- 2026-12-22: Matt-Regel geklärt, der König darf nicht mehr in den eigenen Tod ziehen.
- 2026-12-22: Züge gleiten, Linie für den letzten Zug, Kampfleiste statt Fenster.
- 2026-12-22: Solo-Gegner kennt den Partieverlauf, weniger Hin- und Herziehen.
- 2026-12-22: v1.10.1 veröffentlicht.
- 2026-12-22: Lernlauf entfernt, er erreichte den Solo-Gegner nie.
- 2026-12-22: Solo-Gegner bleibt im Endspiel nicht mehr stehen (Suche ohne Zug).
- 2026-12-22: NNUE-Code entfernt (vom Spiel nie genutzt).
- 2026-12-22: Statistik und Feedback nach `js/stats-feedback.ts` gezogen.
- 2026-12-22: Replay-Steuerung nach `js/replay-controls.ts` gezogen.
- 2026-12-22: Lernlauf speichert nach jeder Partie, Fortsetzen ist wiederholbar.
- 2026-12-22: Auto-Battle-Lernen (zwei Kopien → eine) und Buch-Tab ausgelagert.
- 2026-12-22: Puzzle-Modus aus `main.ts` nach `js/puzzle-mode.ts` gezogen.
- 2026-12-22: Dependabot-Konfiguration repariert (#218), Altlasten entfernt.
- 2026-12-10: v1.10.0 getaggt; base3 nachgezogen. STATUS auf eine Seite,
  Historie nach `docs/HISTORY.md`.
- 2026-12-10: i18n Stufe 4 — Menüs, Tutorial, Puzzles, Analyse und
  Brett-Beschriftungen zweisprachig; Sweep-Skript (191 → 0).
- 2026-12-08: i18n Stufen 1–3, Matt-Brett per Tastatur/Maus,
  Lazy-Book-Guard, deterministische Engine-Tests, Tagespuzzle-E2E.

## 2026-12-23 — Zufällig geklickt

Ein Skript hat in bis zu 16 Browsern zufällig gezogen, zurückgenommen, geladen, neu gestartet,
Rolle und Automatik gewechselt, Puzzles und Dialoge geöffnet. Nach je drei Aktionen verglich es
Brett, Verlauf, Anzeigen und inneren Spielstand. Gefunden:

- `applyGameState` (Wiederholung) ließ geschlagene Figuren lebendig und `_occupiedMap` alt.
- `showCombat` brach ab, sobald `solo.generation` gewechselt hatte, und zeichnete nicht neu.
- `triggerAutoMove` verwarf veraltete Suchen, ohne neu zu starten. `autoBattleRun` verhindert
  jetzt zwei Suchen nebeneinander.
- `moveIndex` im Verlauf zählte ab 1, `jumpToMove` ab 0.
- Züge in der Wiederholung sind gesperrt, dafür gibt es „Ab hier spielen“ (`packMoves`).

Die Funde stehen als feste Tests in `tests-e2e/mixed-actions.spec.ts`. Das Zufallsskript selbst
ist nicht im Repository: Es braucht eine Minute und viele Browser.

## 2026-12-23 — Speichern, Laden und Wiederholung geprüft

Zufallspartien als TSPN gespeichert, geladen und jede Stellung verglichen. Normale Partien
stimmten, gefunden wurde trotzdem einiges:

- **Umschalten von Schere-Stein-Papier:** Die Datei kannte nur eine Einstellung für die ganze
  Partie. Züge ohne RPS tragen jetzt `[rps off]`; ältere Versionen überlesen das.
- **Export aus der Wiederholung:** Geladene Züge haben keine Figur, nur ihre Notation, und
  `formatMove` machte daraus Umwandlungen. Außerdem fehlten Startfraktion und Schonfrist, und
  die Version „1.0“ hätte beim Laden alte Regeln eingeschaltet.
- **Statistik:** `Object.assign(game, replayGame)` überschrieb `onGameOver` und `onDraw` mit
  `null`. Die Zugzahl zog außerdem die der vorigen Partie ab.
- **Zurück zur Partie** nutzt `packGame`/`unpackGame` aus `saved-game.ts`.

`tests/replay-roundtrip.test.ts` vergleicht das jetzt dauerhaft.

## 2026-12-23 — Weiterspielen nach dem Neuladen

Bisher war die laufende Partie nach einem Neuladen weg. `js/saved-game.ts` legt sie nach jedem
Zug in `localStorage` ab (`trischach-saved-game`).

- **Nur die Züge** werden gespeichert, dazu die Umwandlung und ob Schere-Stein-Papier aus war
  (`rpsOff` im Verlauf, weil man das mitten in der Partie umschalten kann). Beim Laden werden
  sie auf einem frischen Brett nachgespielt, rund 2 ms je Zug. Verlauf, Rückgängig, Schlagfolge
  und Remiszähler stimmen dadurch von selbst.
- **Nicht gespeichert:** Automatik, geladene Partien, das Blättern im Verlauf und beendete
  Partien. Gefragt wird ab drei Zügen.
- Passt ein Zug nicht mehr zu den Regeln, etwa nach einem Update, wird die Partie verworfen.
- Der Dialog nutzt `#solo-result-overlay`, deshalb wartet die KI. Escape heißt Weiterspielen.
- `tests/undo-roundtrip.test.ts` spielt nur noch vier Partien: Unter Last lief er in den Timeout.

## 2026-12-23 — Rückgängig geprüft

Zufallspartien gespielt, alles zurückgenommen und den ganzen Spielstand verglichen (136
Partien, rund 10.000 Züge), dazu sechs Partien im Browser mit Brett, Verlauf und Anzeigen.

- **Umwandlung:** Schritt und Wahl der Figur sind zwei Einträge im Verlauf. `undo()` hielt
  dazwischen an, der Bauer blieb unverwandelt auf dem letzten Feld. Der Snapshot dazwischen
  heißt jetzt `midPromotion` und wird übersprungen. Zwei ältere Tests hatten das halbe
  Zurücknehmen festgeschrieben.
- **Symbol:** `restore()` setzte den Typ zurück, aber nicht das Symbol.
- Mit beiden Korrekturen gab es in 154 weiteren Partien keine Abweichung.
  `tests/undo-roundtrip.test.ts` prüft das jetzt dauerhaft an acht Partien.

## 2026-12-23 — `ai-core.ts` aufgeteilt

2543 Zeilen, jetzt rund 1000. Reines Verschieben, die KI spielt gleich. `ai-core.ts` enthält
die Suche und reicht die Teile weiter, deshalb blieb jeder Import, wie er war.

- `ai-values.ts`: Figurenwerte, Schere-Stein-Papier, Abtausch
- `ai-personality.ts`: Spielstile und ihre Gewichte
- `ai-transposition.ts`: Zobrist-Hash und Stellungstabelle
- `ai-eval.ts`: Bewertung ohne Vorausrechnen
- `ai-moves.ts`: Züge erzeugen, ausführen, zurücknehmen, Wiederholungen

## 2026-12-23 — Letzter Ausweg hält länger, falsches Remis nach Rückgängig

Der gezeigte Zug musste nur eine Runde halten. Jetzt sucht der Worker nach dem schnellen Fund
bis zu 10 s weiter nach einem Zug, der drei Runden hält. Dieselben 67 Stellen, je vier
Wiederholungen, simulierter Mensch mit 50 % Zufallszügen:

| Zug an dieser Stelle | nach 5 weiteren Zügen noch im Spiel |
| -------------------- | ----------------------------------- |
| selbst gewählt       | 21 % (± 6)                          |
| hält eine Runde      | 35 % (± 9)                          |
| hält drei Runden     | 50 % (± 9)                          |

- Der Vorteil je Stelle beträgt 14 Punkte (± 9). Ein erster, kleiner Lauf hatte 43 und 75 %
  ergeben, das war zu optimistisch.
- **Dabei gefunden:** `undo()` setzte die Zähler für Stellungswiederholung und 50-Züge-Regel
  nicht zurück. Dreimal derselbe Zug nach „Rückgängig“ war Remis. Die Zähler stehen jetzt im
  Snapshot.

## 2026-12-23 — Frühere Matt-Warnung gemessen, nicht gebaut

Idee: schon warnen, wenn nach den Antworten beider Gegner kein sicherer Zug mehr bleibt
(`holds()` in `js/last-chance.ts`). Simulierter Mensch, 126 Partien:

- **Zu ungenau:** Von 293 Zügen mit Alarm flog der Mensch nur in 24 % binnen zwei weiterer
  Züge raus, ohne Alarm in 7 %. Drei von vier Warnungen wären also grundlos gewesen.
- **Zu häufig:** In den ersten fünf Zügen hätte fast jeder zweite Klick auf eine Figur gewarnt.
- **Zu langsam:** Eine Figur zu prüfen dauert im Mittel 0,6 s, in jedem zehnten Fall über 5 s
  (bei ausgelastetem Rechner).
- Ob der Mensch damit öfter gewinnt, blieb offen: Der Lauf war dafür zu kurz und verzerrt.

## 2026-12-23 — Schwere Puzzles

- „Matt in 2“ war immer „mittel“. Jetzt entscheidet, wie viele erste Züge zum Matt führen:
  einer heißt „schwer“ (13 Puzzles), mehrere „mittel“ (52). „Matt in 1“ bleibt „leicht“ (65).
- Bei den schweren sind 1 bis 3 % der möglichen Züge richtig, und nur zweimal schlägt der
  richtige Zug eine Figur. Ob Menschen sie wirklich schwerer finden, ist nicht gemessen.
- `scripts/puzzle-alternatives.ts` setzt die Stufe mit.

## 2026-12-23 — Letzter Ausweg nach dem Matt

„Zug zurücknehmen“ führte nach einem Matt meist in eine verlorene Stellung. Mit Matt-Warnung
hatte der simulierte Mensch in 99 von 117 Niederlagen beim letzten Zug keinen sicheren Zug
mehr. `js/last-chance.ts` geht deshalb eigene Züge zurück, bis ein anderer Zug hält: Beide
Gegner antworten mit ihrem Engine-Zug, und danach gibt es noch einen sicheren Zug.

| Letzter Ausweg vor … Zügen | 1   | 2   | 3   | 4 und mehr | keiner |
| -------------------------- | --- | --- | --- | ---------- | ------ |
| 326 Niederlagen            | 29  | 144 | 116 | 30         | 7      |

- Die Suche dauert im Mittel 1 s, in 90 % der Fälle unter 4 s. Sie läuft in einem eigenen
  Worker und endet nach 8 s oder acht Zügen. Ohne Fund bleibt „Zug zurücknehmen“.
- Grenze: „Hält“ heißt eine Runde lang gegen die Antworten der Engine, nicht für die Partie.

## 2026-12-23 — main.ts aufteilen, Schritt 6

- `main.ts` rund 1770 statt 2567 Zeilen. Eigene Dateien haben jetzt: Einstellungen
  (`settings.ts`), Engine-Anbindung (`engine-client.ts`), Figurenmenü (`context-menu.ts`),
  Hell/Dunkel (`dark-mode.ts`) und das Tutorial-Fenster (`tutorial-dialog.ts`).
- Der Automatik-Knopf wurde an acht Stellen von Hand umgeschaltet, jetzt in
  `updateAutoBattleButton()`. Die Auswahl einer Figur zeichnet nur noch `showSelection()`.
- Dabei gefunden: Das Figurenmenü hatte alte Kopien von „Rückgängig“ und „Kopieren“. Es
  nutzt jetzt denselben Code wie die Knöpfe (`tests-e2e/context-menu.spec.ts`).
- Entfernt: ungenutzte CSS-Klassen, ein Text und alte Re-Exports.

## 2026-12-23 — Leichter Einstieg läuft aus, Kampffenster wegklickbar

Der Schutz endete nach zehn eigenen Zügen auf einen Schlag, und genau dann flog der Mensch
raus. Jetzt sinkt die Chance, dass die KI ihn schont, von Zug 10 bis 20 gleichmäßig auf null
(`sparingChance`). Simulierter Mensch mit Matt-Warnung, 50 % Zufallszüge, je eine Minute:

| Schutz voll bis, aus ab | Partien | Siege | Niederlagen bei Zug 10 oder 11 |
| ----------------------- | ------- | ----- | ------------------------------ |
| 10, 10 (vorher)         | 62      | 39 %  | 42 %                           |
| 10, 20 (jetzt)          | 50      | 52 %  | 13 %                           |
| 10, 25                  | 52      | 54 %  | 9 %                            |
| 6, 20                   | 58      | 52 %  | 12 %                           |

Die Läufe sind klein. Der Rückgang bei Zug 10 und 11 ist deutlich, der Unterschied bei den
Siegen kann Zufall sein.

- Geschlossene Dialoge sind `inert` (`js/dialog-focus.ts`). `visibility: hidden` ging nicht:
  Knöpfe mit `transition: all` ließen sich beim Öffnen noch nicht fokussieren.

## 2026-12-23 — Matt-Puzzles spielbar gemacht

- **Befund:** Bei „Matt in 2“ musste der Spieler den Gegenzug selbst ziehen, und zwar genau
  den gespeicherten. Bei „Matt in 1“ stand die Lösung sichtbar im „Lösungsweg“.
- **Mehrere Lösungen:** Bei 53 der 67 „Matt in 2“ erzwingt mindestens ein weiterer erster Zug
  das Matt, bei 14 gibt es am Ende mehrere Mattzüge. Alles außer der gespeicherten Folge galt
  als falsch. `hasUniqueSolution` prüft bei zwei Zügen nur, dass es kein sofortiges Matt gibt.
- **Lösung:** `scripts/puzzle-alternatives.ts` rechnet alle weiteren ersten Züge samt Antwort
  aus und legt sie als `alternatives` in `puzzles.json` ab (gut eine Minute auf 60 Kernen).
  Nach neuen Puzzles muss es laufen. Den letzten Zug prüft das Spiel selbst.
- **Entfernt:** `self-m2-nature-nature_queen_33-1,5` und `…--5,5`, dort ist das Matt nicht
  erzwungen. Es bleiben 130 Puzzles.
- Puzzle-Züge landen nicht mehr im Verlauf der Hauptpartie.

## 2026-12-23 — Leichter Einstieg

Der erste Versuch mit Stufen wollte die Engine schwächen, das war nicht messbar (siehe
„Schwierigkeitsstufen“). Diesmal bleibt sie gleich stark und lässt nur eins: In den ersten
10 eigenen Zügen des Menschen wählt sie statt eines Matts gegen ihn ihren besten anderen
Zug (`js/easy-start.ts`). Simulierter Mensch mit Matt-Warnung gegen zwei Gegner, zwei Läufe
zusammengezählt (`scripts/mate-warning.ts --warn=1 --easy=1`):

| Zufallszüge des Menschen | normal, Siege | Leichter Einstieg, Siege |
| ------------------------ | ------------- | ------------------------ |
| 25 %                     | 40 % (220)    | 52 % (135)               |
| 50 %                     | 21 % (222)    | 33 % (150)               |

In Klammern die Partien. In den ersten fünf eigenen Zügen flog der Mensch normal in 10 bis
11 % und 22 bis 29 % der Partien raus, mit dem Einstieg nie, das ist so gebaut. 15 statt 10
Züge brachten in einem kleinen Lauf noch etwas mehr (57 und 48 %). Daten von echten
Spielern gibt es nicht.

## 2026-12-22 — KI zählt den Weg zum nächsten Rand

`promotionDepth` in `js/ai-core.ts` misst jetzt die Schritte zum nächsten Umwandlungsfeld
(`pawnStepsLeft`) statt zur fernen Ecke. Eine neue KI gegen zwei alte (33 % wäre gleich
stark): 33,9 % ± 1,6 (3219 Partien, alte Zugregel) und 35,6 % ± 2,8 (1100 Partien, neue).
Also nicht schwächer, ein Gewinn ist nicht belegt. Sie wandelt gut doppelt so oft um
(0,36 statt 0,16 je Partie). Auch die Feldwerte so zu ändern schnitt mit 29,6 % ± 6,2
nicht besser ab und blieb draußen.

## 2026-12-22 — Übersehenes Matt und übersprungener Zug

`Game._finishTurn` prüfte nur die erste Fraktion im Schach auf Matt. War eine andere
gleichzeitig matt, kam sie ohne Zug an die Reihe: rund 5 % der KI-Partien blieben so
stehen (31 von 652). Außerdem ging der Zug nach jedem Matt einmal zu oft weiter; bei
Zufallspartien verlor in 222 von 250 Fällen eine Fraktion ihren Zug. Jetzt wird
wiederholt geprüft, bis niemand mehr matt oder patt ist, und nur weitergegeben, wenn
die mattgesetzte Fraktion dran war. KI gegen KI danach (805 Partien): Feuer 35, Wasser
31, Natur 34 %, als 1. / 2. / 3. am Zug 38 / 32 / 30 % (vorher 41 / 31 / 26 %).

Partien exportieren Version 1.3, ältere laden mit `Game.legacyMate`. Die Puzzle-Prüfung
baute auf dem übersehenen Matt auf und zählte normale Matts nicht. Richtig gezählt
haben 30 Puzzles mehrere Lösungen oder keine; sie sind entfernt.

## 2026-12-23 — KI-Bauern zurückgenommen

#254 (`pawnStepsLeft`) ist zurückgenommen, `promotionDepth` misst wieder den Weg zur fernen
Ecke. Beim Durchspielen fiel auf, dass Eckbauern sofort zur nächsten Grundreihe liefen.
KI gegen KI mit 15 % Zufallszügen, Schonfrist an:

| Bewertung      | Partien | mit Umwandlung | erste (Median) | Siege als 1. / 2. / 3. |
| -------------- | ------- | -------------- | -------------- | ---------------------- |
| #254           | 195     | 96 %           | Zug 4          | 36 / 33 / 30 %         |
| zurückgenommen | 215     | 33 %           | Zug 19         | 37 / 32 / 32 %         |

Die Messung zu #254 nannte 0,36 Umwandlungen je Partie und hatte das nicht gezeigt. Wer die
Bauernbewertung wieder anfasst, sollte den Zeitpunkt der ersten Umwandlung mitmessen.

## 2026-12-22 — Matt-Warnung für Menschen

`js/mate-danger.ts` prüft nach dem Auswählen einer Figur jedes Zielfeld: Könnte ein Gegner
danach sofort mattsetzen? Solche Felder sind gestrichelt. Beim zweiten Gegner gilt der
Zug des ersten als nicht geschehen. Gemessen mit `scripts/mate-warning.ts`: ein
simulierter Mensch (25 % Zufallszüge) gegen zwei KIs, mit Warnung meidet er markierte
Felder, solange es andere gibt.

| Variante     | Partien | nach höchstens 5 eigenen Zügen raus | gewonnen |
| ------------ | ------- | ----------------------------------- | -------- |
| ohne Warnung | 155     | 28 %                                | 19 %     |
| mit Warnung  | 123     | 11 %                                | 49 %     |

Ein echter Mensch beachtet die Warnung nicht immer, der Gewinn ist also eine Obergrenze.
Rund 40 % der Züge wären betroffen, und nur etwa jede fünfte Drohung führte zum Matt.
Deshalb wird markiert statt nachgefragt.

## 2026-12-22 — Umwandlung am ganzen Rand

Bauern wandeln sich jetzt auf der Grundreihe jedes Gegners um (`r === 7`, `q === 2`,
`q + r === -2`), je Fraktion 16 Felder, je nach Weg nach 2 bis 8 Schritten. Das ersetzt
die Regel „acht Schritte zu zwei Feldern“ aus v1.12.0. KI gegen KI mit 15 %
Zufallszügen, Schonfrist an:

| Regel       | n   | Feuer / Wasser / Natur | Siege als 1. / 2. / 3. | Partien mit Umwandlung |
| ----------- | --- | ---------------------- | ---------------------- | ---------------------- |
| zwei Felder | 322 | 33 / 30 / 33 %         | 38 / 32 / 26 %         | 0 %                    |
| ganzer Rand | 520 | 35 / 32 / 31 %         | 41 / 31 / 26 %         | 27 %                   |

Partien exportieren Version 1.2; 1.1 lädt mit `Game.cornerPromotion`. Dabei behoben:
Der Zobrist-Hash nahm bei einer Umwandlung eine Dame statt des Bauern vom Startfeld, und
ein Matt durch die neue Figur zählte erst nach dem nächsten Zug. Die Bauernbewertung
(`pawnAdvance`) misst weiter den Weg zur fernen Ecke.

## 2026-12-22 — Schonfrist gegen das frühe Matt

Jede Fraktion hatte zwei Läuferzüge, die ihr Opfer im allerersten Zug mattsetzen.
Verglichen wurden Schonfristen und andere Grundreihen (alle 5040 auf ein Matt im
ersten Zug geprüft, 2250 davon ohne). KI gegen KI mit 15 % Zufallszügen:

| Variante                         | n   | Erstes Ausscheiden (Median) | Siege als 1. / 2. / 3. |
| -------------------------------- | --- | --------------------------- | ---------------------- |
| ohne Schonfrist                  | 502 | Zug 5                       | 15 / 72 / 13 %         |
| 1 Runde                          | 350 | Zug 16                      | 26 / 44 / 27 %         |
| 2 Runden (umgesetzt)             | 467 | Zug 18                      | 40 / 25 / 31 %         |
| König und Dame überall getauscht | 178 | Zug 24                      | 17 / 31 / 47 %         |

Ein simulierter Mensch mit 25 % Zufallszügen war ohne Schonfrist in 39 % der Partien
nach höchstens fünf eigenen Zügen ausgeschieden, mit ihr in 17 %.

## 2026-12-22 — Startspieler wechselt

Mit der fairen Aufstellung bleibt die Zugfolge: Der Zweite gewinnt 38 % der Partien, der
Erste 30 %, der Dritte 31 % (1025 Partien, ±3). Bei festem Start mit Feuer war das immer
Wasser. `js/starting-faction.ts` merkt sich den nächsten Starter im Browser, sobald eine
Partie läuft; ein Neustart ohne Zug ändert nichts. Partien speichern ihn als `[Start]`,
ohne Angabe beginnt Feuer.

## 2026-12-22 — Wiedergabe exakt, Balken gedrittelt

Die Partienotation nannte nur das Zielfeld. Beim Laden und bei jedem Klick in den
Verlauf wurde die Figur geraten: von 218 Zufallspartien endete eine einzige richtig. Ab
Version 1.1 steht das Startfeld dabei (`fire_Pawn_-4,6:-4,5`). Außerdem wurden `>#`,
`<+` und `[… eliminated]` als eigene Züge gelesen und verschoben die Zählung, und eine
Umwandlung in Turm, Läufer oder Springer wurde zur Dame. Dateien mit 1.0 bleiben
ungenau, weil ihnen das Startfeld fehlt.

Der Bewertungsbalken setzte die schwächste Fraktion immer auf null und war bei
Gleichstand fast leer. Jetzt zeigt er Anteile: je ein Drittel am Start.

## 2026-12-22 — Faire Aufstellung, Eröffnungsbuch entfernt

Wassers Grundreihe steht jetzt wie bei Feuer und Natur, nur gedreht: König auf `2,1`,
Dame auf `2,2`. Die Figuren-IDs bleiben, die 166 Puzzles auch. Gemessen mit drei
gleichen Gegnern (Tiefe 3, 150 ms, zufällige Eröffnung, 1025 entschiedene Partien):
Feuer 34 %, Wasser 33 %, Natur 33 %. Vorher waren es 21 / 37 / 41 %.

Das Eröffnungsbuch kannte die neue Startstellung nicht, sein Generator war schon
gelöscht, und der Solo-Gegner lief immer ohne. Entfernt sind `js/opening-book*.ts`, die
drei JSON-Dateien, der Reiter, das Lernen aus Auto-Partien und der Puzzle-Generator im
Browser, der nur aus dem Buch schöpfte. `--no-book` im Bench entfällt.

Partien exportieren jetzt Version 1.1. Dateien mit 1.0 starten mit alter Aufstellung und
alter Umwandlung (`Game.legacyRules`); 115 Zufallspartien aus v1.11.0 zeigen damit
denselben Endstand wie in v1.11.0.

## 2026-12-22 — Umwandlung für alle gleich

Natur wandelte auf der ganzen Spalte `q === 2` um, einem Seitenrand mit acht Feldern,
je nach Bauer 2 bis 8 Schritte entfernt. Feuer und Wasser brauchten immer 8 Schritte
zu zwei Feldern. Jetzt gilt für Natur `q + r === 7`; `tests/eval-symmetry.test.ts`
prüft die Drehung. Die Bauernterme in `js/ai-core.ts` nutzen dafür `pawnAdvance` und
`pawnFile` statt eigener Achsen je Fraktion. Drei Puzzles beruhten auf der alten Regel
und sind entfernt, die übrigen 166 bestehen `scripts/validate-puzzles.ts`.

**Fairness gemessen** (drei gleiche Gegner, Tiefe 3, 150 ms, zufällige Eröffnung,
gewonnene Partien ohne Remis):

| Aufstellung                          | Partien | Feuer | Wasser | Natur |
| ------------------------------------ | ------- | ----- | ------ | ----- |
| wie ausgeliefert                     | 891     | 21 %  | 37 %   | 41 %  |
| König und Dame von Wasser vertauscht | 952     | 31 %  | 33 %   | 37 %  |

Bei Wasser stehen König und Dame spiegelverkehrt zu den anderen beiden. Die Aufstellung
ist nicht geändert. Wer beginnt und die Umwandlungsregel ändern die Quoten kaum.

## 2026-12-22 — Aufgeräumt

18 alte Messprotokolle, `scripts/ab-maxn.ts`, `scripts/ab-personalities.ts` und der
Puzzle-Plan vom Juli sind entfernt und liegen weiter im Tag `v1.11.0`. Die Ergebnisse
stehen in `bench/README.md`. Ältere Absätze unten nennen die Dateien noch. Aus
`js/types.ts` sind doppelte und ungenutzte Definitionen verschwunden, dazu drei
Funktionen, die nur noch Tests aufriefen.

## 2026-12-22 — Brett passt ins Fenster

- Ab 901 px Breite stehen die Knöpfe links, Fraktionen und Verlauf rechts. Die
  Brettbreite folgt aus der Fensterhöhe (`--board-ratio` setzt `_calcBounds`).
  Bei 1280×720 lag die Grundreihe von Feuer vorher unter dem Bildrand.
- Zugleiste und Coach-Hinweis zeigten denselben Text und sind jetzt eine Leiste.
- Verlauf: Beim Schlagen stand zweimal das Zielfeld, weil die Figur vor dem
  Aufschreiben schon gezogen war.
- Analyse: `evaluateBoard` zieht jeden gegnerischen König ab, bei zwei lebenden
  Gegnern stand deshalb immer „Matt−“ da. `relativeScore` zeigt den Vorsprung vor
  dem Schnitt der Gegner.
- `tests-e2e/layout.spec.ts` prüft vier Fenstergrößen, das gedrehte Brett und das
  Handy.

## 2026-12-22 — Bewertung behandelt alle Fraktionen gleich

- **Fehler:** `evaluateBoard` rechnete mit der falschen Brettmitte (0,2 statt
  −5/3, 10/3), beim König sogar mit 0,0. Der Fortschritt der Bauern zählte für
  alle in der Laufrichtung von Feuer, und alle sieben Bauern von Wasser galten in
  der Grundstellung als Mehrfachbauern. Der Balken zeigte deshalb am Start Wasser
  vorn und Feuer fast bei null.
- **Fix:** Mitte, Fortschritt (`pawnAdvance`) und Linie (`pawnFile`) gelten je
  Fraktion. `tests/eval-symmetry.test.ts` dreht das Brett um je ein Drittel und
  verlangt gleiche Werte.
- **Messung:** gleich stark. Neu gegen alt, Weg wie im Browser (serialisiert, ohne
  Buch), 3 bis 9 Zufallszüge, Tiefe 3, 250 ms:

| Besetzung           | entschiedene Partien | gewinnt |
| ------------------- | -------------------- | ------- |
| 1× neu gegen 2× alt | 648                  | 33,2 %  |
| 1× alt gegen 2× neu | 648                  | 33,2 %  |

Gleich stark wären 33,3 %, die Unsicherheit liegt bei rund ±3,6 Punkten.

- **Feuer gewinnt seltener,** mit alter wie neuer Bewertung: Spielen drei gleiche
  Gegner, holt Feuer rund ein Sechstel der entschiedenen Partien. Ursache offen.
- **Nicht geändert:** Naturbauern wandeln schon auf `q === 2` um und brauchen dafür
  je nach Startfeld 2 bis 8 Schritte, Feuer und Wasser immer 8.

## 2026-12-22 — Matt-Regel: kein Königszug in den eigenen Tod

- **Fehler:** Griff der König eine überlegene Figur an, fiel er selbst. Danach
  gab es keinen König und damit kein Schach mehr, der Zug galt als legal. War er
  der einzige, meldete das Spiel kein Matt.
- **Fix:** `legalMoveCheck` lehnt den Zug ab, im Regelwerk und in der Engine.
- **Puzzles:** 107 der 151 waren danach nicht mehr gültig: Zug verboten, Lösung
  nicht mehr spielbar oder nicht eindeutig. 44 bleiben, 125 sind neu.
  `tests/shipped-puzzles.test.ts` prüft ab jetzt, dass alle lösbar sind.
- **Bewusst nicht geändert:** Auch Figuren, die am König scheitern würden, geben
  Schach. Sonst könnte die unterlegene Fraktion im Duell nie mattsetzen. Wer
  seine Beute ausschaltet, steht danach immer seinem Jäger gegenüber; der erste
  Königsfang wäre praktisch eine Niederlage.

## 2026-12-22 — Züge sichtbar gemacht

Rückmeldung aus dem Spiel: Bei „Automatisch“ war nicht zu sehen, wie sich die
Figuren bewegen. Sie sprangen, der nächste Zug kam nach 0,4 s, und beim Schlagen
lag das Kampffenster sofort über dem Brett.

- `renderPiece` lässt eine Figur vom alten Feld gleiten (CSS, 0,6 s).
  `slideAttacker` zeigt den Angriff, bevor der Kampf aufgelöst wird.
- Letzter Zug mit Verbindungslinie und kräftigerer Markierung.
- 1 s Pause nach KI-Zügen, auch zwischen den beiden Gegnern im Solo-Spiel.
- Kampffenster nach 0,7 s, bei „Automatisch“ als Leiste unten.
- „Animationen aus“ und reduzierte Bewegung schalten das Gleiten ab.

## 2026-12-22 — Solo-Gegner kennt den Partieverlauf

- **Fehler:** Der Worker bekam die Partie ohne Zug- und Stellungsverlauf. Der
  Abzug für Rückzieher und Wiederholungen war im Solo-Spiel daher wirkungslos.
- **Fix:** `serializeGameForWorker` (jetzt in `js/ai.ts`) schickt beides mit.
- **Messung** auf denselben 1983 Stellungen: vermeidbare Rückzieher 89 → 28, bei
  mehr als 24 Figuren 23 → 0. Der Rest entsteht in der tieferen Suche am Ende.
- **Benchmarks messen einen anderen Gegner:** Der Worker lädt auch kein
  Eröffnungsbuch, `scripts/engine-strength.ts` schon. Messungen zum Solo-Gegner
  müssen über `serializeGameForWorker` und `deserializeGame` laufen.
- **Matt-Schutz, zweiter Versuch, nicht gemergt:** Über diesen Weg gewann er
  gegen zwei heutige Gegner 42 % (252 Partien, sechs Zufallszüge), nach ein bis
  drei Zufallszügen aber nur 34 bis 39 % (je 84 bis 96), bei 33 % Gleichstand.
  Aus der Grundstellung waren es 22 %, dort gibt es aber nur rund 20
  verschiedene Partien. Zu wenig für eine Stufe „Schwer“.

## 2026-12-22 — Schwierigkeitsstufen: gemessen, nicht gebaut

Ziel waren drei Stufen (Leicht, Mittel, Schwer), die ab dem ersten Zug wirken.
Bedingung für den Merge: Die Stufen trennen sich im Turnier klar. Das taten sie
nicht. Gemessen wurde ein Platz A gegen zwei Plätze B, gleich stark wären 33 %.

| A gegen 2× B                                            | Partien | A gewinnt |
| ------------------------------------------------------- | ------- | --------- |
| heutige Engine gegen „jeder Zug absichtlich schlechter“ | 18      | 28 %      |
| Matt-Schutz gegen heutige Engine                        | 36      | 58 %      |
| Matt-Schutz gegen „Leicht“, mit Eröffnungsbuch          | 48      | 23 %      |
| Matt-Schutz gegen „Leicht“, ohne Eröffnungsbuch         | 48      | 40 %      |
| schlichte Bewertung + Matt-Schutz gegen „Leicht“        | 54      | 52 %      |
| dieselbe gegen „Mittel“                                 | 54      | 45 %      |
| „Mittel“ gegen „Leicht“                                 | 54      | 35 %      |

Bei rund 50 Partien liegt die Unsicherheit bei etwa ±13 Punkten, und es wurden
mehrere Varianten probiert. Die Zahlen zeigen Richtungen, keine Stärken.

- **Absichtliche Fehler machen die Engine nicht messbar schwächer.** Ihre
  Bewertung sagt über den Partieausgang zu wenig aus.
- **Partien enden früh:** meist nach 20 bis 35 Halbzügen durch Matt. Die Engine
  prüft nie, ob ihr eigener Zug ein Matt zulässt.
- **Das Eröffnungsbuch schadet vermutlich.** Das passt zum Kommentar in
  `scripts/engine-strength.ts` (10 % mit, 35 % ohne Buch).
- **Regel-Eigenheit:** Ein König darf eine Figur schlagen, gegen die er im RPS
  verliert, und scheidet dabei aus. Solche Züge gelten als legal, daher meldet
  `isCheckmateInternal` kein Matt, obwohl nur noch der Selbstmord bleibt.

## 2026-12-22 — Lernlauf entfernt

- Der Einstellungs-Tab „Lernen“ mit dem Massenlauf (bis 500 KI-Partien) ist
  weg, samt `js/auto-battle-learning.ts`, Texten, Styles und Einstellungen.
- **Grund:** Der Solo-Gegner rechnet im Worker, und dorthin wurde Gelerntes nie
  geschickt. Nach einem Neuladen gilt außerdem `max(Buchgewicht, Siege)`, bei
  Buchgewichten bis 100 ändern ein paar Siege also nichts.
- **Geblieben:** „Automatisch“ lernt weiter aus seinen eigenen Partien. Der Tab
  „Eröffnungsbuch“ zeigt das an und kann es exportieren oder zurücksetzen.

## 2026-12-22 — Engine: Solo-Gegner blieb im Endspiel stehen

- **Symptom:** `iterativeDeepening()` lieferte in manchen Endspielen keinen
  Zug. Im Solo-Modus gibt der Gegner dann auf (`soloGaveUp`), das Brett steht.
- **Ursache:** Eine Suchrunde kann ohne Zug enden, etwa wenn die
  Wiederholung mit offenem Fenster den eben gespeicherten Schranken-Eintrag
  trifft. Dieses leere Ergebnis überschrieb den Zug der vorigen Runde.
- **Messung** (Zufallspartien, ab 24 Steinen): vorher je nach Partie und Tiefe
  0 bis 64 % der Stellungen ohne Zug, nachher 0 von 547, alle Züge legal.
- **Fix:** Der zuletzt gefundene Zug bleibt erhalten. Die Spielstärke wurde
  nicht neu gemessen.
- Der wacklige Test `AI prefers winning captures` läuft jetzt mit stehender Uhr
  über die Tiefen 1 bis 4. Er wackelte, weil Tiefe 4 die freie Dame nicht
  sofort schlägt (Maximax) und das Ergebnis vom Rechnertempo abhing.
- Nebenbei: Eine noch ladende Stellungsanalyse schreibt nach „Neues Spiel“
  nichts mehr ins ausgeblendete Feld (ließ einen E2E-Test wackeln).
- `tests/main.test.ts` simuliert nur noch Timer, nicht mehr die Uhr. Mit
  stehender Uhr hatte die Suche kein Zeitlimit, einzelne Tests liefen
  minutenlang. Die Datei braucht jetzt 28 statt rund 90 Sekunden.

## 2026-12-22 — NNUE-Code entfernt

- `js/nnue.ts` und `scripts/gen-nnue-data.ts`, `nnue-eval.ts`, `nnue-train.ts`
  (703 Zeilen) gelöscht. Das Spiel hat sie nie geladen, und NNUE brachte in
  den Messungen keinen Gewinn.
- Zurückholen: `git checkout 99c23f0 -- js/nnue.ts scripts/gen-nnue-data.ts scripts/nnue-eval.ts scripts/nnue-train.ts`

## 2026-12-22 — main.ts aufteilen, Schritt 4: Statistik und Feedback

- Statistik-Übersicht und Feedback-Formular liegen in `js/stats-feedback.ts`.
- Die Kopie des Coach-Loaders in `main.ts` ist weg, genutzt wird
  `js/coach-loader.ts`. Dazu 13 ungenutzte DOM-Abfragen und tote Importe
  entfernt. Kein geändertes Verhalten.
- Stand nach vier Schritten: `main.ts` rund 2700 statt 4849 Zeilen,
  `initEventListeners()` unter 600 statt 2394. Weiteres Zerlegen lohnt nicht.

## 2026-12-22 — main.ts aufteilen, Schritt 3: Replay-Steuerung

- Partie laden, Blättern, Abspielen, Export und Stellungsanalyse liegen in
  `js/replay-controls.ts`. Der doppelte Block „Auto-Battle stoppen“ ist jetzt
  `stopAutoPlay()` in `main.ts`. Kein geändertes Verhalten.

## 2026-12-22 — Lernlauf: nichts geht beim Unterbrechen verloren

- Gelerntes wird jetzt nach jeder Partie gespeichert statt erst am Ende. Vorher
  zählte „Fortsetzen“ nach einem Neuladen die alten Partien mit, ihr
  Lerneffekt war aber weg.
- Scheitert das Fortsetzen, bleibt der Knopf für einen neuen Versuch sichtbar.
- „Zuletzt kompiliert“ im Buch-Tab folgt der Sprache, statt immer das deutsche
  Datumsformat zu zeigen.
- Die Tests dazu schlagen ohne den Fix fehl.

## 2026-12-22 — main.ts aufteilen, Schritt 2: Auto-Battle-Lernen

- „Starten“ und „Fortsetzen“ waren zwei Kopien mit je 223 Zeilen, 181 davon
  identisch. Beide nutzen jetzt `runLearning()` in
  `js/auto-battle-learning.ts`. Die lokale `boardHash`-Kopie ist weg, genutzt
  wird die aus `opening-book.ts`.
- Der Eröffnungsbuch-Tab liegt unverändert in `js/opening-book-tab.ts`.
- Drei neue Tests halten das Verhalten fest: Fortsetzen mit schon gespielten
  Partien und ein Engine-Fehler bei Start und Fortsetzen. Sie liefen zuerst
  gegen den alten Code grün.
- **Bekannt, nicht geändert:** (1) Gelernte Gewichte werden erst am Ende des
  Laufs gespeichert. Nach einem Neuladen zählt „Fortsetzen“ die alten Partien
  mit, ihr Lerneffekt ist aber verloren. (2) Scheitert das Fortsetzen, bleiben
  beide Knöpfe bis zum Neuladen unsichtbar.

## 2026-12-22 — main.ts aufteilen, Schritt 1: Puzzle-Modus

- `initEventListeners()` war 2394 Zeilen lang. Der Puzzle-Modus (rund 680
  Zeilen) liegt jetzt in `js/puzzle-mode.ts` hinter
  `createPuzzleMode({ puzzleOverlay, addToLog })`. `escapeHtml` und
  `showHintToast` haben eigene Module, weil beide Seiten sie brauchen.
- Reine Verschiebung ohne Verhaltensänderung. Die doppelte Kopie des
  RPS-Puzzle-Loaders in `main.ts` ist weg, genutzt wird
  `js/rps-puzzle-loader.ts`.
- `main.ts` hat 4128 statt 4849 Zeilen, `main.js` bleibt bei 24,0 KB gzip.
- **Verifikation:** Node 24, Unit 1116/1116, E2E 49/49, Typecheck, Lint und
  Build grün.

## 2026-12-22 — Dependabot repariert, aufgeräumt

- **Dependabot (#218):** `update-type` unter `allow` ist kein gültiger
  Schlüssel. GitHub verwarf deshalb seit dem 2026-06-14 jede neue Fassung der
  `dependabot.yml` und nutzte die letzte gültige weiter. Major-Sperre und
  Gruppierung (#211) waren nie aktiv. Beleg: Das Job-Log vom 2026-12-21 kennt
  nur die alte Gruppe `major-updates`. Die fehlenden Labels `dependencies` und
  `npm` sind angelegt.
- **Entfernt:** `icons/generate-icons.js` (identisch mit der `.cjs`, unter
  `"type": "module"` nicht lauffähig), `.eslintrc.json` (aktiv ist
  `eslint.config.js`), `tournament-results.json` (Turnier vom 2026-06-13, ohne
  Verweis), `vite-node` (unbenutzt).
- **CI:** `npm audit` erzeugt bei Funden jetzt eine sichtbare Warnung, statt
  still zu bestehen. Es blockiert weiterhin nicht.
- **Behalten:** `opening-book.json`, laut Metadaten die Quelle von
  `opening-book.compiled.json`.
- **Verifikation:** Node 24, Unit 1116/1116, E2E 49/49, Typecheck, Lint und
  Build grün.

## Bis 2026-12-10 (ehemals STATUS.md)

`main` enthält seit `v1.6.0` (2026-08-24) **182 Commits** und ist als `v1.10.0` auf GitHub
veröffentlicht (2026-12-10; davor `v1.9.1` am 2026-12-08). v1.10.0 macht die Oberfläche
komplett zweisprachig (i18n-Stufen 1–4). Zusätzlich: Code-Splitting komplett (coach.ts + rps-puzzle.ts lazy
geladen), `chore/node-engines`-Branch gemerged (Node 24, ESLint flat config, vitest 4.x),
`tspn-viewer.html` gelöscht. main.js **25,4 KB gzip** (gemessen 25.365 B).

- Statistik-Dashboard + Feedback-Kanal. Engine-Arbeit ist **abgeschlossen geparkt** —
  alle verbleibenden Hebel gemessen negativ/flach (Details unten). **Grund dafür ist
  jetzt belegt: die Suche ist Maximax, nicht Minimax** (siehe Root-Cause unten).

### Gesundheit

Alle Gates grün (Node 24, CI-Version):

| Gate       | Befehl                   | Ergebnis                   |
| ---------- | ------------------------ | -------------------------- |
| Typecheck  | `npm run typecheck`      | grün                       |
| Lint       | `npm run lint`           | grün                       |
| Unit-Tests | `npm test`               | 1116/1116 (67 Files)       |
| E2E        | `npm run test:e2e`       | 49/49                      |
| Coverage   | `npm test -- --coverage` | 99.9% Stmts / 92.8% Branch |
| Build      | `npm run build`          | grün, main ≈ 24.0 KB gzip  |

**Node-Version:** CI pinnt Node 24. Lokal **nicht** Node 26 verwenden — die
happy-dom-Umgebung stellt dort kein `localStorage` bereit, was 90 Unit-Tests
fälschlich rot macht (`Cannot read properties of undefined (reading 'clear')`).
`package.json` pinnt inzwischen `"engines": { "node": ">=24 <25" }` — CI fährt Node 24,
das Feld ist also nicht mehr offen.

### Engine-Stärke (gemessen 2026-10-20, depth 3, seed 12345)

**Vorab (2026-11-19): der Bench maß eine andere Engine als die App.** Der Bench startete
ohne `loadOpeningBook()`, die App lädt das kompilierte Eröffnungsbuch (88 Positionen)
vor dem ersten Zug. Gleiche Flags (n=20, depth 3, vs depth1, seed 12345): **35,0 %**
ohne Buch, **10,0 %** mit Buch. Der Buchzweig entscheidet also über Sieg/Niederlage.
Seither lädt der Bench das Buch wie die App (`--no-book` stellt die alte Messung her);
neues Artefakt `bench/engine-strength-book-on-depth3-n20-depth1-repeats5.txt`
(Mittel 27,0 %, **Spread 20,0 pp** → Aussage weiterhin nicht möglich).

**Kernzahl (Buch aus, 35,0 %): die Engine ist so stark wie _ein_ Gegner, nicht stärker.**
Gegen depth1 (n=20) ergibt jeder Lauf **35,0 % (W7/L13, −108 Elo)** — bei Routing 16/30 wie
24/45, bei Budget 400 ms, 800 ms und Default, und in fünf Wiederholungen mit
**Spread 0,0 pp** (`bench/engine-strength-depth3-n20-depth1-repeats5.txt`,
`bench/engine-strength-routing-16-30-vs-24-45.txt`). Fairness-Niveau bei drei Fraktionen
ist 33 % → **kein Vorteil gegen depth1**.

| Gegner   | n=20, Buch aus                                   | n=20, Buch an (App)                         |
| -------- | ------------------------------------------------ | ------------------------------------------- |
| depth1   | 35,0 % / −108 [−268..52] (stabil, Spread 0,0 pp) | 10,0–45,0 %, Mittel 27,0 % (Spread 20,0 pp) |
| random   | 59,0 % Mittel (Spread 52,5–65,0 %, 12,5 pp)      | nicht gemessen                              |
| material | 36,3 % / −98 [−210..14] (alter Stand n=40)       | nicht gemessen                              |

**Der Bench ist nicht reproduzierbar, solange die Zeit-Deadline greift.** Die Suche ist
wall-clock-budgetiert (`searchDeadline`), die erreichte Tiefe hängt also von der
Maschinenlast ab. Belege: identischer Befehl, gleicher Seed, gleicher Code lieferte gegen
random 40,0 % (Artefakt vom 20.10., 12:57, Leerlauf) _und_ 72,5 % (Lauf unter Last), sowie
mit `--budget=400`, n=10: 50 % / 50 % / 60 %; die 5-Lauf-Reihe mit dem neuen Budget streut
52,5–65,0 % (12,5 pp, `bench/engine-strength-depth3-n20-random-repeats5.txt`). Gegen depth1
ist das Ergebnis stabil
(kurze Partien) — deshalb ist 35,0 % die belastbare Zahl und **alle random-Zahlen in
diesem Dokument sind Rauschen**, inklusive der alten 62,5 % (n=40, v1.5.0), die sich mit
keiner Konfiguration bei n=20 wiederfindet. Einzelläufe sind keine Evidenz: der Bench hat
jetzt `--repeats=N` (Mittel + Spread + Warnung bei >5 pp) und `--budget=N`.

**Konsequenz (2026-10-20): Zug-Budget gesenkt.** Es lag bei 1500–5500 ms und wurde bis
4 s lang ausgenutzt (⌀ 1776 ms, max 4048 ms laut Trace vom 19.10.) — für den Spieler reine
Wartezeit, denn das Ergebnis ändert sich messbar nicht. Neue Skala 200–600 ms (+150
Königscheck, +150 bei <5 Zügen), `MAX_SEARCH_MS` 4000 → 1500. Nebeneffekt: Unit-Suite
15 s → 7,5 s, Benches wieder bezahlbar.

**Wichtig — Score-Semantik bei 3 Fraktionen:** Der Bench wertet „letzte überlebende
Fraktion gewinnt". Bei _drei_ Fraktionen ist das Fairness-Niveau **33 %**, nicht 50 %.
Ein Score von 58.3% gegen random heißt also: Engine 58.3%, jeder der beiden Gegner
~20.8% — klar überlegen. Ein Score von 33.3% gegen depth1 heißt: die Engine gewinnt
exakt so oft wie jeder einzelne Gegner — **kein Vorteil**.

### Root-Cause des Plateaus: die Suche ist Maximax, nicht Minimax (2026-11-19)

`minimax()` (js/ai-core.ts) hat **keine Vorzeichenumkehr**: `alpha = Math.max(alpha,
bestScore)` in _jedem_ Knoten, und die Rekursion holt `result.score` unverändert. Auch
Gegner-Knoten maximieren also die Bewertung der eigenen Fraktion — die Gegner werden
als _Mitspieler_ modelliert. `quiesce()` unterscheidet die Seiten dagegen korrekt
(`currentFaction === maximizingFaction`), aber die Hauptscheidung fehlt.

Beleg (Minimalposition, Feuer-Dame hängt, Wasser-Dame schlägt sie mit RPS-Vorteil;
`minimax(depth=1, maximizingFaction=FIRE, currentFaction=WATER)`):

| Größe                               | Wert                    |
| ----------------------------------- | ----------------------- |
| Bestes Blatt für Feuer (kooperativ) | −99.654,4               |
| Schlimmstes Blatt für Feuer (Min)   | −109.883,8              |
| `minimax()` liefert                 | **−99.654,4** → Maximum |

Konsequenz: mehr Tiefe kann nichts bringen, weil die gegnerischen Züge in der
Vorhersage die eigene Fraktion _helfen_. Genau das erklärt das tote „KI-Tiefe"-Regler,
das Plateau bei jeder Suchverbesserung und die flachen Ergebnisse aller bisherigen
Search-Experimente.

**Gegentest (paranoider Minimax) — gemessen negativ, geparkt.**
`minimaxAdversarial` / `iterativeDeepeningAdversarial` (js/ai-core.ts, experimentell,
nicht verdrahtet) setzt Gegner-Knoten auf Minimum. Ergebnis n=20, depth 3, seed 12345,
Buch aus:

| Gegner | shipped  | adversarial                       |
| ------ | -------- | --------------------------------- |
| depth1 | 35,0 %   | **17,5 %** (W0/L13/D7, −269)      |
| random | ~40–72 % | **12,5–20,0 %** (W1/L16/D3, −338) |

Artefakte: `bench/engine-strength-adversarial-depth3-n20-{depth1,random}.txt`.
Lehr: In einem 3-Parteien-Kingmaker-Spiel ist die Paranoid-Annahme (beide Gegner
koordinieren) falsch — sie macht die Engine passiv, und selbst `random` schlägt sie
klar. (`random` ist wall-clock-abhängig: identische Flags lieferten je nach
Maschinenlast 12,5 % und 20,0 % — der Abstand zu shipped bleibt davon unberührt.)
Kontext `--adversarial` im Bench belässt die Experimentier-Funktion abrufbar, ohne sie
in Produktion zu verdrahten.

#### Warum Suchtiefe sich nicht auszahlt: Minimax lief nie (2026-10-19)

depth 3 gegen depth 1 ergibt 35.0% (n=40) bzw. 33.3% (n=12) — ohne signifikanten
Abstand zum Fairness-Niveau. Die Ursache ist **nicht** die Eval-Qualität, sondern die
Routing-Schwelle in `calculateBestMove` (`ai-core.ts`) — **und** die Tatsache, dass der
dann laufende „Minimax" ein Maximax ist (Root-Cause-Sektion oben):

    if (pieceCount > 16 || usableActions.length > 30) -> greedyBestMove (1-Ply)

Bei 45 Startfiguren und 20–60 legalen Zügen je Fraktion greift das **immer**. Über
eine ganze Partie instrumentiert gemessen: **BOOK=0, GREEDY(1-Ply)=13, MINIMAX=0**.
Der komplette Suchstapel (Alpha-Beta, TT, SEE, LMR, Probcut, Pondering) war in echten
Partien toter Code — und der UI-Regler „KI-Tiefe" (1–4) wird nie gelesen.

Folge: Die Engine spielt faktisch 1-Ply-Greedy und verbraucht **2 ms** ihres
1500–4000-ms-Zeitbudgets. Partien enden nach 13 Plies (8/8 identisch); im Trace zieht
der water-König in Zug 10 aus dem Lager, um eine Queen zu schlagen — genau der Fehler,
den eine 2-Ply-Suche verbietet.

**Hebel getestet und geparkt** (2026-10-19): Schwelle auf `> 44 || > 100` angehoben.

| Metrik           | vorher           | nachher                            |
| ---------------- | ---------------- | ---------------------------------- |
| Pfad             | Greedy 13/13     | Greedy 4, Minimax 20               |
| Partielänge      | 13 Plies         | 24 Plies                           |
| Zugzeit          | 2 ms             | 1776 ms (max 4048 = MAX_SEARCH_MS) |
| Tests            | 46 s             | 139 s (859/859 grün)               |
| vs random (n=12) | 58.3% (7W/5L/0D) | 66.7% (7W/3L/2D)                   |
| vs depth1 (n=12) | 33.3% (4W/8L/0D) | 37.5% (2W/5L/5D)                   |

Bewertung: **flach → geparkt.** Kein signifikanter Gewinn (beide CIs überlappen 0);
bei depth1 sind die **Siege von 4 auf 2 gesunken**, der Score-Gewinn stammt allein
aus Remis (0 → 5, zählen als 0.5) — die Engine gewinnt nicht mehr, sie spielt
vorsichtiger. Verdacht: die Remis sind der Pendel-Fehlmodus von 2026-07-20, gegen den
`greedyBestMove` `REVERSAL_PENALTY`/`SEEN_POSITION_PENALTY` bekam — `minimax` hat
`kingmakerTerm` gar nicht (nur `evaluateBoard` an den Blättern).

Details: `bench/middlegame-search-2026-10-19.log`. Nächste Bausteine, falls je wieder
aufgegriffen: (1) `kingmakerTerm` + `captureReplyPenalty` in die minimax-*Blatt*bewertung
(nicht in die Pruning-Stellen futility/razoring/probcut, dort ist `evaluateBoard` eine
statische Schätzung), (2) Zeitbudget auf ~400 ms senken, sonst ist keine Messung mit
vertretbarem Aufwand möglich.

#### Korrektur einer Fehldiagnose (2026-10-19)

Die README behauptete eine **Inversion** (Engine _schlechter_ vs random als vs depth1:
27.5% vs 48.8%). Das war der Stand **vor** dem Kingmaker-Fix. Der Kingmaker-Fix hob
vs random von 32.5% auf 62.5% — die Inversion ist damit **behoben**, die Reihenfolge
ist heute normal (besser gegen random als gegen depth1).

Die veralteten README-Zahlen haben zu einer Fehldiagnose geführt (Verdacht auf
Bewertungs-/Suchbug, also ein Korrektheitsproblem). Tatsächlich liegt ein
**Plateau** vor, kein Bug. Lehre: Engine-Aussagen nur gegen das Bench-Artefakt
prüfen, nie gegen Prosa — Doku driftet, Logs nicht.

### Engine-Hebel: ERSCHÖPFT (Session-Abschluss 2026-08-22)

Alle nach dem Kingmaker-Stand getesteten Hebel sind gemessen negativ/flach:

| Hebel                                            | Ergebnis                                                                                                                                                                                                                                 |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Maxⁿ / Maxⁿ-TT (d3, n40)                         | flach (32.5%), ~20x langsamer — geparkt                                                                                                                                                                                                  |
| MGD2 depth2-Minimax                              | vs random 22.5%/−215; vs depth1 31.3%/−137 — negativ                                                                                                                                                                                     |
| Tablebase-Coverage                               | ≤4-Stein-Zone wird in echten Partien NIE erreicht: erste Eliminierung bei 19–30 Steinen (20-Spiele-Inventur, seed 12345). Vorhandene TBs werden praktisch nie probed.                                                                    |
| Post-Elim-Minimax                                | **10.0% / −382 vs random** (Kingmaker-Baseline 62.5%) — klar negativ; iterativeDeepening kollabiert bei großem Branching                                                                                                                 |
| NNUE inkl. RPS-Features (Encoding v2)            | Elo −26 (d2) / −17 (d3), CI überlappt 0 — geparkt                                                                                                                                                                                        |
| TD(λ)-Training                                   | 0% Gradient in 3P-Selbstspiel (Spiele enden fast nie durch Eliminierung)                                                                                                                                                                 |
| Matt/Patt-Parität in `simulateMove` (2026-11-19) | Korrekt gebaut (904/904 Unit, 35/35 E2E, illegaler-Zug-Test sauber) — 32 % vs. 37 % Baseline (60/Arm, 2,46× Suchzeit, CIs überlappend) → revertiert; Ursache: `calculateBestMove` routet bei >24 Figuren zu Greedy, die Suche trägt kaum |
| KI-Persönlichkeits-Profile (2026-11-19)          | balanced 35 % (Default) / tactical 35 % / aggressive 25 % / defensive 25 % (20 Partien gegen depth1) — Default bleibt                                                                                                                    |

Single-Game-Trace (`scripts/analyze-one-game.ts`, inkl. Bugfix: Engine-Zug
muss angewendet werden): Such-Qualität sauber — 37/38 Turns diff=0 → die
Engine wählt konsequent ihren besten Kandidaten. Der Engpass ist die
Eval-Qualität, und jede Methode, eine bessere zu LERNEN, scheitert an der
3P-Struktur (keine terminalen Labels, Kingmaker bricht 2P-Tricks).

### Infrastruktur-Notizen

- **Bundle-Gate-Historie** (`.github/workflows/ci-cd.yml`): 29000 → 31000 (#141,
  Statistik-Dashboard) → 33000 (Feedback-Kanal). Real heute: main.js **23,6 KB gzip**
  (gemessen 23.635 B, Marge ~9,4 KB), nachdem puzzle.ts/replay.ts/analysis.ts in eigene Chunks gewandert sind.
  Das Gate läuft im
  `e2e-tests`-Job **vor** den E2E-Tests; ein zu niedriger Wert macht alle offenen PRs
  rot, ohne dass je ein Test lief. Bei Feature-Zuwächsen mitziehen.
- **`package.json`:** 145 transitive Pseudo-Dependencies entfernt (2026-10-19). Die
  App hat faktisch null Runtime-Dependencies (nur `fs`/`path`/`process` sowie
  `vite`/`vitest`/`@playwright/test` aus devDeps). `npm audit`: 0 (komplett, auch
  devDeps — Stand 2026-12-07 nach dem konsolidierten Bump; `ws`/`cross-spawn`
  per `npm audit fix` innerhalb der Ranges angehoben). `@vitest/coverage-v8`
  entfernt (ungenutzt: Provider ist `istanbul`, siehe vitest.config.js).
- **`tspn-viewer.html` (2026-10-20):** gelöscht (war 42 KB, kaputt — importierte nicht existierende `.js`-Dateien, kein Vite-Entry, nicht deployt). Reparieren oder löschen war die Empfehlung; gelöscht.
- **`engines`-Feld** ist gesetzt (`>=24 <25`) — siehe Node-Hinweis oben.
- **Modus-Chunks (2026-10-20):** `puzzle.ts`, `replay.ts` und `analysis.ts` liegen in
  eigenen Chunks — main.js 30.7 → **24.7 KB gzip** (Gate-Marge ~8 KB). Sie werden nach
  `initApp()` im Hintergrund vorgeladen (`prefetchLazyModes` in `js/main.ts`, Loader in
  `js/*-loader.ts`), weil ein Fetch **erst beim Klick** im Vite-Dev-Server unter Last
  sporadisch mit „Failed to fetch dynamically imported module“ scheitert: das
  Puzzle-Overlay blieb dann leer und zwei E2E-Tests liefen in den Timeout — nur in der
  vollen Suite, nie isoliert. Absicherung: Vorladung + `server.warmup` in
  `vite.config.ts` + Retry (`js/lazy-retry.ts`). Der Browser cacht einen
  fehlgeschlagenen Module-Fetch, ein Retry mit **identischem** Specifier greift deshalb
  nicht immer — die Vorladung ist die eigentliche Absicherung.
- **Code-Splitting (2026-10-20):** `js/rps-puzzle.ts` (10 KB) und `js/coach.ts` sind jetzt **lazy geladen** via `js/rps-puzzle-loader.ts` und `js/coach-loader.ts` (retryImport + warmup). main.js 30.7 → **24.7 KB gzip** → nach dem Merge der `chore/node-engines`-Branch weiter auf **23.03 KB gzip** (83.71 KB raw). `puzzle.ts`, `replay.ts`, `analysis.ts` waren schon vorher in eigenen Chunks. Der Bundle-Gate hat ~8 KB Marge.
- **Flaky-Test entschärft (2026-10-20):** `tests/main.test.ts > triggerAutoMove delays if
game state is not SELECT_PIECE` lief in CI in den Timeout (gemessen 621 s statt 160 ms;
  der `unit-tests`-Job 305 s statt 27 s). Die Ursache war zwei Sessions lang falsch
  verortet (erst „Combat-Timer bei 2200 ms", dann „localStorage"); belegt ist sie erst
  mit Instrumentierung (`[DIAG-CB]`-Log im gefeuerten Callback + Stacktrace am
  Such-Eintritt):

  1. **Stale Modul-Instanzen.** `vi.resetModules()` in `beforeEach` gibt jedem Test eine
     frische `main.ts`, aber die alten Instanzen bleiben mit ihrer laufenden `init()`-
     Promise-Kette am Leben. Ihr `setTimeout` löst zur _Aufrufzeit_ über das globale
     Objekt auf — also auf die Uhr des **aktuellen** Tests. Ein `triggerAutoMove`-Timer
     einer alten Instanz (dort ist `autoBattleActive` noch `true`, das Spiel steht auf
     `select_piece`) feuert deshalb mitten im Flush eines späteren Tests und läuft an
     dessen Guard vorbei.
  2. **Die Such-Deadline fällt unter Fake-Timern aus.** Die Suche ist über
     `Date.now()` budgetiert (`searchStart`/`searchDeadline` in `ai-core.ts`), und
     `vi.useFakeTimers()` friert `Date.now()` **und** `performance.now()` **und**
     `process.hrtime` ein (nachgemessen). Ohne Worker (Test-DOM) läuft
     `calculateBestMoveWorker` → `calculateBestMoveParallel` **synchron**; die Deadline
     greift nie, die Suche ist unbeschränkt. Der Test-Timeout kann nicht feuern, solange
     die Schleife den Event-Loop blockiert — daher die 621 s.

  Fix: der Test flusht keine Fake-Zeit mehr, sondern prüft die Verzögerung direkt
  (`moveHistory` unverändert + `vi.getTimerCount() > 0`), plus `localStorage.clear()`
  gegen den persistierten `autoBattle`-Wert und `isAutoBattleActive()` (neu exportiert)
  als explizite Vorbedingung. Verifiziert: 18 parallele Läufe unter Last (vorher 14/18
  Hänger) und die volle Suite im CI-Pool ohne Hänger.

### Positionsanalyse ohne geladene Partie (2026-12-07)

Die Analyse-Lücke ist geschlossen — der zweite Versuch (69f57db) wurde zurecht
revertiert: er entfernte nur den Controller-Guard am Handler, der Button lag
aber weiterhin im versteckten `#replay-controls`-Container (`display: none` bis
eine TSPN-Partie geladen wird). Jetzt richtig herum:

- Eigener Button `#analyze-btn` („🔍 Analysieren“) in der Spiele-Leiste —
  immer sichtbar, ruft `renderReplayAnalysis()` auf der aktuellen Stellung auf.
- Das Panel `#replay-analysis` liegt jetzt **außerhalb** von `#replay-controls`
  (direkt danach in der Section), sonst bliebe es ohne geladene Partie
  unsichtbar. Die Replay-Steuerung selbst wird dadurch nicht eingeblendet —
  Playback braucht weiterhin einen Controller (`soloUiBlocked()` unverändert).
- Der Guard am `#replay-analyze`-Handler ist entfernt (die Analyse bewertet
  `game`, nicht den Controller); `restartGame()` räumt eine angezeigte Analyse
  der alten Partie jetzt mit weg (Panel + Text zurückgesetzt).
- Abgesichert: `tests/control-labels.test.ts` (Button vor dem Container, Panel
  dahinter, kein Toast-Guard mehr) und `tests-e2e/analyze-current.spec.ts`
  (Ergebnis ohne geladene Partie, Controls bleiben versteckt, Neustart räumt auf).

### ai-core-Coverage gehoben (2026-12-07)

`ai-core.ts` war mit 87,0 % Stmts / 76,4 % Branch die schwächste Datei im Repo.
Neue `tests/ai-core-coverage.test.ts` (51 Tests) deckt die bisher ungetesteten
exportierten Helfer und Einstiegspunkte ab: Tie-Break- und
Persönlichkeits-Getter, TT (`ttProbe`/`ttStore`/`ttStats`, Bounds,
Kollisionen, Age-Sweep), `isCheckEscape`/`getCheckEscapeType` (Flucht,
Schachgeber-Schlag, Block), `progressPenalty`, Zeitbudget-Zweige
(Schach/<5 Züge/>40 Züge), SEE-Kanten, das nur vom Bench genutzte
Adversarial-/Parallel-Entry (`iterativeDeepeningAdversarial`,
`searchRootSubset`), TT-Rekonstruktions-Fälle in `minimax`,
Buchzug-Handling in `calculateBestMove`, Ponder-Guards,
Kingmaker-/Reply-Helfer und Eval-Terme (Bauernfortschritt, 2v1-RPS).
Zusätzlich toter Code entfernt: `getZobristPieceKey` war ein nie genutztes
Duplikat von `getZobristPieceKeyAt`.

Gemessen danach: `ai-core.ts` **96,0 % Stmts / 86,8 % Branch / 100 % Funcs /
97,1 % Lines** (vorher 87,0 / 76,4 / 91,6 / 89,0), Gesamt-Coverage
96,5 % / 87,2 %. Übrig bleiben 53 Zeilen — konzentriert auf
Ponder-Aspiration/-Timing-Pfade und Search-Pruning-Interna
(Futility/Razoring/Probcut/LMR-Re-Search); die sind wall-clock-abhängig und
wurden bewusst nicht mit Timing-Tricks erzwungen.

### opening-book-Coverage & reparierte Schein-Tests (2026-12-07)

`opening-book.ts` war mit 92,4 % Stmts / 83,8 % Branch die nächste Lücke —
und vier Bestandstests deckten ihre Pfade nur vorgeblich ab (alle vier
asserteten am Ende nur, dass „irgendwas“ passiert):

1. **Promotion in `buildOpeningBook`:** Der Mock lieferte
   `{action:"promotion"}` ohne das `promotion`-Flag, auf das der Code
   verzweigt, und prüfte `selectedPiece` erst _nach_ dem Zug (MockGame
   löscht es beim Zug). Jetzt: Auswahl vor dem Super-Aufruf gemerkt,
   Ergebnis mit `promotion: true`, und der Test assertet die
   `completePromotion("queen")`-Aufrufe selbst.
2. **404 in `loadLearnedDataFromFile`:** Der Test verließ sich auf
   happy-dom-fetch für eine nicht existierende Datei — der wirft, statt
   `!ok` aufzulösen, also lief nur der Catch-Pfad. Jetzt deterministischer
   Fetch-Stub mit `{ok:false,status:404}`.
3. **Gültige Learned-Daten:** Das Payload hatte Objekte statt
   `LearnedVariation[]`-Arrays; `loadLearnedData` warf beim Iterieren und
   landete im Catch, bevor das Erfolgs-Log erreicht war. Jetzt echtes
   Array-Payload plus Assertion, dass der Eintrag in `getLearnedData()`
   landet.
4. **`pickBookMove`-Fallback:** Der Alt-Test tötete alle Figuren bis auf
   eine — damit änderte sich der Hash und der Zug war nie im Buch; die
   Assertion stand unter `if (move)` und griff nie. Jetzt Hash-stabiler
   Stub (`getAlivePieces` liefert die volle Stellung, `pieces` ohne die
   gewählte Figur) mit fixiertem `Math.random`, plus Null-Fall bei
   komplett fehlenden Buchfiguren. Dazu ein Invalid-Line-Test für
   `buildOpeningBook` (leerer Mock-Game → Warnung + Abbruch statt Throw).

Gemessen danach: `opening-book.ts` **99,0 % Stmts / 90,4 % Branch /
100 % Funcs / 100 % Lines** (vorher 92,4 / 83,8 / 96,9 / 93,1),
Gesamt-Coverage 96,9 % / 87,7 %. Übrig bleiben exakt 2 Statements —
beide nachweislich unerreichbar: `if (!moveStr) continue` (hartcodierte
Buchzeilen enthalten keine leeren Einträge) und `if (!entry) return null`
im `pickBookMove`-Fallback (durch den vorangegangenen Non-Null-Check
garantiert). Keine Produktionsänderung in diesem Schritt.

### Tastatur-Bedienung des Bretts (2026-12-07)

Roadmap-Punkt „Tastatur- & Screenreader-Bedienung“ war nur halb umgesetzt:
jede der 66 Zellen hatte `tabindex="0"` (66 Tab-Stops), Enter/Space ging,
aber Pfeiltasten liefen ins Leere — obwohl der Hilfe-Toast „←/→ Nav, F Flip,
C Copy“ versprach (umgesetzt war global nur D/Esc/?). Das `aria-label` der
Zelle nannte nur Koordinaten + Zone, nie die Figur; das `<svg>` trug
`role="img"`, was Nachfahren für AT als präsentational markiert.

Jetzt (`js/board.ts`, `css/style.css`, `index.html`, Hilfe-Text in `js/main.ts`):

- **Roving Tabindex:** genau eine Zelle ist Tab-Stopp; Fokus/Klick ziehen den
  Stopp mit. Sichtbarer Fokus aufs Polygon (`.hex-cell:focus .hex-polygon`).
- **Pfeiltasten:** Nachbarwahl über den besten Winkel zum Bildschirm-Vektor,
  um die aktuelle Brett-Rotation gedreht — bei 120° zeigt „Rechts“ auf die
  Zelle, die auf dem gedrehten Brett rechts liegt. Am Rand bleibt der Fokus.
- **Figuren-Labels:** `renderPiece`/`removePiece`/`animateMove` pflegen das
  Zellen-`aria-label` („Hex -3,7, Feuer König“); die Figuren-`g` ist
  `aria-hidden`. `<svg role="group">` statt `img`.
- Hilfe-Text sagt jetzt nur noch, was der globale Handler wirklich tut
  (Pfeiltasten/Enter laufen über die Zelle selbst).

Abgesichert: `tests/board-keyboard.test.ts` (12 Tests: Roving, 4 Richtungen,
Rand, Rotation 120°, Fokus-/Klick-Sync, Enter/Space, Label-Lebenszyklus) und
`tests-e2e/board-keyboard.spec.ts` (Fokus-Wanderung + Enter-Auswahl + Label im
echten Chromium). Die Fokusführung _in_ Dialogen ist inzwischen umgesetzt
(siehe nächster Abschnitt).

### Deaktivierte E2E-Specs aktiviert (2026-12-07)

Zwei Specs lagen seit jeher mit `_`-Prefix im Baum (`_board-smoke.spec.ts`,
`_live-site.spec.ts`) und liefen in **keiner** Suite — Playwright ignoriert
Dateien mit `_`-Prefix bei der Discovery. Ausgerechnet die `_live-site` sollte
den #24-Blank-Board-Fehler (absolute Asset-URLs → 404 unter dem Pages-Subpath)
abfangen. Schlimmer: selbst beim Direktaufruf wäre sie ein Schein-Test gewesen —
ihr Server servierte `dist/` auch für Pfade _außerhalb_ von `/trischach/`,
sodass ein `/main.js` aus einem `base:"/"`-Build lokal gefunden worden wäre und
der Test grün bliebe.

Jetzt aktiviert und Pages-echt (`tests-e2e/live-site.spec.ts`,
`board-smoke.spec.ts`): der Server liefert nur unter `/trischach/` aus,
alles am Domain-Root ist 404 (wie auf einer Pages-Projektseite); fehlt
`dist/`, skippt die Spec sichtbar statt an einem stale Build zu scheitern
(CI baut im `e2e-tests`-Job vor Playwright, läuft dort also echt). Server wird
jetzt im `finally` geschlossen. Verifiziert per Negativkontrolle: Build mit
`vite build --base=/` → Spec **rot** (404 auf `/main.js`, leeres Brett);
regulärer Build → grün (135 Figuren-Elemente, einziger 404 ist das optionale
`opening-book.learned.json`). `board-smoke` wartet jetzt per `expect.poll`
statt fixer 1500 ms. Volle Suite gemessen: 38/38 E2E grün, inkl. beider Specs.

### Fokus-Fallen in Dialogen (2026-12-07)

Alle modalen Overlays hatten weder Fokus-Einstieg noch -Falle noch -Rückgabe:
öffnen ließ den Fokus, wo er war (meist auf dem Brett hinter dem Dialog),
Tab wanderte durch die Seite hinter der geöffneten Modalität. Jetzt
(`js/dialog-focus.ts`, verdrahtet in `initEventListeners`):

- `watchDialogOverlay` hängt per MutationObserver an der `.visible`-Klasse
  aller vier Overlays (Settings, Puzzle-/Stats-/Feedback-Dialog, Promotion,
  Tutorial) — egal, welche der vielen Stellen öffnet/schließt. Beim Öffnen:
  Fokus auf konfiguriertes Erstziel (Settings: aktiver Tab; Tutorial:
  Weiter-Button pro Schritt; Promotion: erste Figur; Puzzle: Schließen-Button).
  Beim Schließen: Fokus zurück auf den Opener.
- Tab/Shift+Tab zirkulieren im Container (Capture-Handler auf `document`);
  Unsichtbares (inaktive Settings-Tabs) wird per `checkVisibility`
  ausgeschlossen. Nur ein Dialog trappt gleichzeitig.
- Inhaltswechsel bei offenem Dialog (Tutorial-Schritte) fokussiert nach,
  behält aber das ursprüngliche Rückgabe-Ziel.
- Escape: Settings und Puzzle-Overlay schließen per Trap über ihren
  Schließen-Button (_wichtig_: der globale Shortcut-Handler ignoriert Tasten
  aus Formularfeldern, Escape aus einem Settings-Input heraus schloss vorher
  gar nicht). Tutorial schließt weiter global per Escape.
- Promotion-Overlay trägt jetzt `role="dialog" aria-modal="true"`
  mit deutschem `aria-label`.

Abgesichert: `tests/dialog-focus.test.ts` (14 Tests) und
`tests-e2e/dialog-focus.spec.ts` (echtes Chromium: 30× Tab bleibt im
Settings-Dialog, Escape schließt aus einem Input heraus und restauriert den
Fokus auf den Settings-Button). main.js 23.635 → 24.398 B gzip (Gate 33.000).

### Service Worker repariert (2026-12-07)

Die PWA war offline komplett kaputt — drei Fehler übereinander, alle
unsichtbar, weil `tests-e2e/base.ts` den SW für die ganze Suite stubbt:

1. **Precache-Liste verrottet:** Die Handliste in `sw.js` führte noch die
   Chunk-Namen von vor dem Code-Splitting; die echten Chunks (`game2.js`,
   `board2.js`, `ai-core2.js`, `puzzle.js`, `main.css`, …) fehlten.
2. **Absolute Root-Pfade:** `/main.js` & Co. laufen unter dem Pages-Subpath
   `/trischach/` ins 404 — `cache.addAll()` verwirft dann die _komplette_
   Installation.
3. **Promise als Cache:** Die Strategien bekamen `caches.open()` (eine
   Promise) als `cache` übergeben und riefen darauf `.match()` — jeder
   Request unter SW-Kontrolle warf → `net::ERR_FAILED`. Erster Besuch ging
   (noch kein Controller), jeder Reload war leer. Zusätzlich war die
   Worker-Bypass-Erkennung subpath-blind (exakter Pfadvergleich) und hätte
   als Suffix-Regex den Main-Thread-Import von `ai-core2.js` mitgerissen
   (Modulgraph offline tot).

Fix: Precache-Liste wird beim Build aus dem echten `dist/` generiert
(`scripts/precache-list.mjs` + Injection in `scripts/copy-assets.mjs`,
33 Einträge, alles scope-relative `./…`-Pfade, SW selbst nicht precached);
Strategien öffnen den Cache selbst; Navigationen fallen offline auf die
precachte `index.html` zurück (URL-Key-Mismatch `/trischach/` vs.
`/trischach/index.html`); Worker-Bypass nur noch für den Worker-Einstieg
und nachweislich worker-interne Requests (`clientId` → `type==="worker"`).
`CACHE_VERSION` v4 → v5. Bewusst _nicht_ precached: der gehashte
Worker-Chunk unter `assets/` (Worker geht weiterhin per Pass-through
ans Netz und fällt offline auf den Main-Thread-Fallback zurück).

Abgesichert: `tests/sw-precache.test.ts` (7 Tests: Generator-Vertrag +
Template-Kontrakt) und `tests-e2e/sw-offline.spec.ts` (echter SW unter
`/trischach/`: Precache vollständig, Offline-Reload rendert 135
Figuren-Elemente/66 Zellen aus dem Cache; vor dem Fix rot). Der Test
importiert bewusst _nicht_ `./base` (dessen SW-Stub verdeckte den Defekt).

### Gelerntes Eröffnungsbuch wird mit ausgeliefert (2026-12-07)

`opening-book.learned.json` (89 Selfplay-Stellungen, `updated` 2026-06-14)
lag committet im Repo, wurde aber nie nach `dist/` kopiert — das Weighted
Learning war in Produktion seit jeher tot (404 bei jedem Laden, nur geloggt;
`./base` faked `opening-book*.json` in E2E mit `{}` und verdeckte es).
Jetzt kopiert `copy-assets.mjs` die Datei mit, der SW-Precache führt sie
(34 Einträge). Abgesichert: `live-site.spec.ts` prüft per Node-Fetch gegen
den Subpath-Server (HTTP 200 + >0 Stellungen; Negativkontrolle per
Entfernen der Datei verifiziert) und `tests/sw-precache.test.ts` den
Precache-Eintrag.

### Spielername-Handoff (2026-12-07)

base3 speichert ein lokales Spielerprofil und übergibt den Namen per
`?spieler=…` an allen Spiel-Buttons. Empfang hier: `js/playerProfile.ts`
(bereinigen, unter `trischach-player-name` speichern, Parameter aus der URL
entfernen — andere wie die PWA-Shortcuts bleiben stehen). Der Name wirkt im
Feedback-Kontext (Issue-Entwurf: „Spieler: …“), wenn vorhanden; ohne Parameter
gilt der gespeicherte Name. Speicherfehler sind kein Showstopper. Kein Konto,
keine Übertragung — Gegenstück zu Schach9x9 (dort zusätzlich in der Kopfzeile
angezeigt, PR #339). Gemessen danach: `vitest` 64 Dateien / 1006 Tests,
E2E 40/40, Build grün (main 24.668 B gzip, Gate 33.000).

### Zugliste per Tastatur bedienbar (2026-12-07)

Die Einträge der Zugliste („Klicken zum Anspringen“) waren `<div>`s mit
nur-Klick-Handler — für Tastatur/Screenreader unsichtbar. Jetzt echte
`<button type="button">` an beiden Erzeugungsstellen (`addToLog` und der
TSPN-Lade-Pfad; dort hatten Einträge vorher gar keinen Handler, obwohl sie
klickbar aussahen), mit deutschem `aria-label` („Zu Zug N springen: …“) und
CSS-Reset (font/color/width/border), damit sie aussehen wie bisher.
Fokus-Sichtbarkeit kommt aus der globalen `button:focus-visible`-Regel.
Abgesichert: `tests-e2e/move-log-keyboard.spec.ts` (Fokus + Enter öffnet
die Replay-Steuerung, Tag/Label-Assertion) — die bestehenden
Klick-Specs (`move-log-jump`) laufen unverändert grün mit. Danach gemessen:
Unit 1006/1006 (64 Files), E2E 41/41, main 24.755 B gzip.

### Schrift selbst gehostet + SW-Registrierungs-Race (2026-12-07)

Outfit kommt jetzt per Fontsource (`@fontsource/outfit`, Latin-Subsets der
Gewichte 300–800) statt von Google Fonts: keine externen Requests mehr,
CSP ohne `googleapis`/`gstatic` (`font-src 'self'`), 6 woff2 (~96 KB) im
dist-Root und im SW-Precache (40 Einträge). `font-display: swap` wie vorher.

Der Fontwechsel deckte eine latente Race in `js/pwa.ts` auf: Die
Registrierung hing an einem `window.load`-Listener — das Modul läuft aber
hinter `main.ts` (Top-Level-Await, Modulreihenfolge) und kann erst
_ausgeführt_ werden, wenn `load` (mit den schnellen lokalen Fonts)
längst gefeuert hat. Der Listener verpasste das Ereignis, der SW wurde
nie registriert (das langsame Google-CSS hatte das kaschiert; reproduziert
per Offline-Test, der vorher rot war). Fix: bei `readyState === "complete"`
sofort registrieren, sonst load-Listener (`once`). Abgesichert:
`tests/pwa.test.ts` (readyState-complete-Regressionstest),
`tests/sw-precache.test.ts` (woff2 im Precache, keine Google-Fonts in
index.html) und `sw-offline.spec.ts` (Fonts im Precache + Offline-Reload).

### Mess-Integrität

- Autoritative Artefakte: `bench/engine-strength-depth3-n20-depth1-repeats5.txt` (stabil),
  `bench/engine-strength-routing-16-30-vs-24-45.txt` (Routing-Vergleich);
  historisch/nur noch als Rauschen lesbar: `bench-current.log` (v1.5.0),
  `bench/cr-vs-*-n40.log`, `bench/km-vs-*-n40.log` sowie
  `bench/engine-strength-baseline-depth3-n20-random.txt` (40 %).
- **Regel 1:** Keine Engine-Stärke-Behauptung ohne Bench-Artefakt im Tree — und keine
  Aussage aus Prosa (README) ableiten, siehe Fehldiagnose oben.
- **Regel 2 (neu): Einzelläufe sind keine Evidenz.** Die Suche ist wall-clock-budgetiert,
  gleiche Flags liefern unterschiedliche Zahlen. Immer `--repeats=N` (≥3) fahren und
  Mittel + Spread berichten; Spread >5 pp heißt „Aussage unmöglich". Gegen `random` streut
  es stark (Partien bis 200 Plies), gegen `depth1` ist es stabil — für Engine-Aussagen
  daher `depth1` bevorzugen. Umgekehrt gilt: solange die Deadline greift, ist ein Lauf
  auch nicht als „gleich/ungleich" interpretierbar.
- `scripts/engine-strength.ts` ist nicht als npm-Script hinterlegt und läuft in keiner
  CI. Aufruf:
  `npx tsx scripts/engine-strength.ts --games=20 --depth=3 --opponent=depth1 --repeats=5`
  (optional `--budget=N`, `--seed=N`, `--max-plies=N`). Einzellauf-Format bleibt
  kompatibel zu den alten Artefakten.

### Cleanup-Historie (2026-08-22)

- Gelöschte Branches: 4 bereits gemergte (`feat/greedy-kingmaker`,
  `feat/middlegame-capture-reply`, `feat/middlegame-d2`,
  `fix/zobrist-rps-attack-main`) + 4 geparkte Negative
  (`feat/m1-paranoid-only`, `feat/maxn-true`, `feat/midgame-depth2`,
  `feat/middlegame-minimax-experiment` lokal+remote).
- `fix/zobrist-rps-attack` verworfen: enthielt einen zweiten, divergenten
  Zobrist-Fix (main hat `934e02f`) plus Maxn/MGD2-Experimente — alle tot.
- Bench-Logs ausgedünnt: nur Logs, die STATUS.md-Behauptungen stützen.
  Maxn-Zwischenvarianten (leafeval/commit/fixed-engside) entfernt.
- Verbleibende Experiment-Artefakte (Negativ-Belege): `bench/maxn-tt-fixed-vs-depth1-n10.log`,
  `bench/mgd2-vs-{random,depth1}-n40.log`, `bench/pe-minimax-vs-random-n10.log`.
- **NNUE radikal entfernt** (6eb6533): js/nnue.ts, Gewichte, UI-Toggle,
  9 Skripte, 4 Testdateien, CI nnue-gate-Job, npm-Scripts, Pläne —
  ~3500 Zeilen. Suche ruft jetzt direkt `evaluateBoard` auf.
  Elo-Helfer leben in `scripts/elo-common.ts` weiter.
- Repo-Bug gefixt: getrackter node_modules-Self-Symlink aus Index (5378f24).
- **Tablebase-System entfernt** (b44b0fd): 5 JSONs (~500KB), js/tablebase.ts,
  gen-tablebase.ts, Probe-Hook im minimax, init-Wiring. Grund: die ≤4-Stein-
  Probe-Zone wird in echten Partien nie erreicht (erste Eliminierung bei
  19–30 Steinen) — totes Bundle-Gewicht + irreführende "perfect play"-Doku.
- **pwa.ts abgedeckt** (2faf5db): 8 Unit-Tests für den bisher ungetesteten
  PWA-Bootstrap (SW-Registrierung, Update-Zyklus, Install-Prompt-Flow).
  pwa.ts jetzt bei 100% Line-Coverage.

### NNUE-Distillation — versucht, negativ (2026-11-19)

Der Plan (`docs/plans/2026-11-19-nnue-datengen.md`, im Tag `v1.11.0`) ist umgesetzt: Phasen 1–3
(Datengenerator, Netz aus `6eb6533^` gerettet, Distillations-Trainer) laufen;
Phase 4 (Einbindung + Bench-A/B) wurde nicht angegangen, weil die
Ausgangslage negativ ist.

Auswertung (`scripts/nnue-eval.ts`, 653 frische Stellungen): **Korrelation
0,601** zum Engine-Ziel, MAE 5,6 (Ziel-Skala ±10), 0,104 ms/Eval. Weder
Qualität noch Durchsatz belegen einen Ertrag.

Zwei Ursachen, die der Plan nicht kannte:

1. **Label-Konstanz durch König-Basis-Offset.** `getMaterialValue` bewertet
   Könige mit `baseValue * 100` (~1e5); da jede Fraktion zwei fremde Könige
   sieht, ist `evaluateBoard` in der Anfangsstellung für **alle** Fraktionen
   ~−100 000. Die Ziele sind praktisch konstant (32/53 gesättigt), die
   Information steckt im Rest (~±1e3) — die erste tanh-Kompression zerstörte
   sie. Erst die Relativierung auf die Ausgangsstellung brachte den Loss von
   99,99 auf 32,6.
2. **Kein Ertrag trotz Korrelation.** 0,6 ist zu unscharf für eine
   Bewertungsersetzung, und 0,104 ms/Eval ist nicht günstiger als die
   bestehende statische Eval.

Artefakte: `scripts/gen-nnue-data.ts`, `scripts/nnue-train.ts`,
`scripts/nnue-eval.ts`, `js/nnue.ts` (wiederhergestellt, ungenutzt),
`data/nnue/` (ignoriert). Energie gehört nach schach9x9 (M1.1 +230 Elo,
NNUE-Datengen läuft dort).

### Touch-Registrierung über echte Events abgesichert (2026-12-07)

Die Touch-Handler des Bretts (`_onTouchStart/_Move/_End`, Zwei-Finger-Rotation)
wurden bisher nur über Direktaufrufe der Privatmethoden getestet — die
eigentliche Registrierung in `_setupTouchHandling` (`js/board.ts` Z. 208–220)
hatte **0 % Coverage**. Ein Tippfehler im Eventnamen oder eine entfernte
Registrierung wäre in der ganzen Suite grün geblieben, obwohl „Swipe-to-Rotate“
ein Headline-Feature (README) ist.

Neu in `tests/board.test.ts` (Suite „touch listeners via dispatched events“,
5 Tests): echte `Event`s mit `changedTouches` werden per `dispatchEvent` aufs
SVG geschickt und nur öffentliches Verhalten geprüft — Zwei-Finger-Geste
rotiert auf 90° und snappt bei `touchend` auf 120°, `touchcancel` beendet
ebenfalls mit Snap (50° → 0°), `touchstart` ruft `preventDefault` nur bei zwei
Fingern, Einzelfinger rotiert nie, `contextmenu` aufs Brett wird verhindert.

Negativkontrolle: `"touchstart"` → `"touchstrat"` in der Registrierung →
exakt die 3 Zwei-Finger-Tests rot, alle 52 bisherigen Board-Tests grün
(belegt zusätzlich, dass die Alt-Suite die Registrierung nicht prüfte);
Mutation revertiert, kein Produktionscode geändert.

Gemessen danach: `board.ts` 97,8 % → **99,2 % Stmts**, Funcs 89,4 % → **100 %**;
Gesamt-Coverage 97,1 % Stmts / 99,8 % Funcs. Unit 1014/1014 (64 Files),
E2E 41/41, main.js weiterhin 24.774 B gzip (Gate 33.000). Dieselbe Gelegenheit
genutzt: README-Qualitätszahlen (959/60 Tests, 37 E2E, alte Coverage- und
Bundle-Werte) auf den gemessenen Stand gezogen.

### Replay spielte Promotionen nicht aus (2026-12-07, Bugfix)

Echter Bug, über die Coverage-Restzeilen in `replay.ts` gefunden: Eine
Promotion landet im TSPN als **eigener Token ohne Ziel**
(`fire_Promotion=R`, direkt nach dem Bauernzug), der Bauernzug selbst trägt
`promotion: false`. Beide Wiedergabe-Schleifen — `replayGame`-Generator und
`ReplayController.precomputeStates` (der auch über
`reconstructGameFromTSPN` der UI-Ladepfad ist) — prüften
`result.promotion && move.promotion` auf dem Bauernzug und sprangen über den
Promotion-Token wegen `target == null` hinweg. Folge: Replay einer exportierten
Partie mit Promotion zeigte einen Bauern statt Dame/Turm, und
`pendingPromotion` hing über allen Folgeschritten (Analyse-Schritte danach
wären falsch). Die beiden Guard-Zeilen waren seit jeher unabgedeckt — Format-
und Parse-Tests der Promotion existierten, nur die Ausführung nicht.

Fix (`js/replay.ts`): `isPromotionOnlyEntry` erkennt
`action === "promotion"` bzw. `promotion: true` ohne Ziel; der Promotion-Token
schließt die pending Promotion jetzt mit seinem `promotionType` ab (Fallback
`queen`), bleibt aber ein eigener Schritt. Die Kombi-Form (`=Q` direkt am
Zug-Token) läuft weiter über den alten Zweig.

Abgesichert mit drei Integrationstests gegen eine echte `Game`-Instanz
(`parseTSPN → replayGame`: Bauer wird Turm; `→ ReplayController`: Dame;
Kombi-Token: Dame). Vor dem Fix rot (`'pawn'` statt `'rook'`/`'queen'`),
danach grün. Setup-Falle dabei: Könige nicht benachbart platzieren — beidseitiges
Schach lässt dem Bauern keine legalen Züge, der Test scheitert dann aus dem
falschen Grund. Gemessen danach: `replay.ts` Branch 84,7 % → 86,1 %, Unit
1017/1017 (64 Files), E2E 41/41, main.js unverändert 24.774 B gzip (Replay ist
ein Lazy-Chunk).

### Eliminierte Steine dem falschen Capturer zugeordnet (2026-12-07, Bugfix)

Wieder ein echter Bug, diesmal über die unabgedeckten Callback-Aufrufe in
`game.ts` gefunden: `_selectTarget` ruft `_nextTurn()` **vor** der
Matt/Patt-Eliminierungs-Schleife auf. Der Push der eliminierten Steine in
`capturedPieces[this.currentFaction]` lud daher im Bucket der **nächsten**
Fraktion in der Zugreihenfolge — entgegen dem Kommentar „captured by the
winning faction“. Beleg (Scratch-Skript, Matt durch Wasser): alle sechs
Feuer-Steine landeten in `capturedPieces.nature`, `capturedPieces.water` blieb
leer. Betroffen ist jede Matt-/Patt-Eliminierung (nicht der Kampf-Schlag, der
korrekt dem Angreifer zuordnet); Anzeige/Statistik geschlagener Steine schrieb
sie der falschen Fraktion zu, und Snapshots für Undo übernahmen die falsche
Zuordnung.

Fix: `moverFaction` wird vor `_nextTurn()` gemerkt und der Push nutzt ihn.
Die Callback-Aufrufe an den übrigen Stellen (Z. 199/222/422/433/689) waren
zwar korrekt verdrahtet, aber nie mit gesetztem Callback ausgeführt worden —
Verhalten (`result`/`state`) war getestet, die Verdrahtung nicht (dieselbe
Lehre wie beim Remis-Dashboard).

Abgesichert mit sechs Tests in `tests/game-callbacks.test.ts`: `onElimination`
bei Matt (inkl. Attribution an Wasser) und Patt (Attribution an Feuer),
`onGameOver` bei Matt-Eliminierung bis zur letzten Fraktion und nach
Promotion, `onUpdate` nach normaler Promotion (inkl. Zugwechsel) sowie
Undo-`onUpdate` + `capturedPieces`-Wiederaufbau aus einem Snapshot, der
bereits einen früheren Schlag enthält. Vor dem Fix zwei rot (Attribution und
eine falsche `inCheck`-Annahme im Test selbst, korrigiert). Gemessen danach:
`game.ts` hat nur noch ein unabgedecktes Statement (Z. 773, Guard in der
Angriffs-Klassifikation), Unit 1023/1023 (64 Files), E2E 41/41, main.js
unverändert 24.774 B gzip.

### RPS-Puzzle: immer dasselbe, immer Feuer (2026-12-07, Bugfix)

Spieler-sichtbarer Bug im Solo-RPS-Taktik-Modus, gefunden über die
unabgedeckten `labelFaction`-Zweige: Die UI fragt `generateRpsPuzzles(1)` pro
Runde — auch der „Neues Puzzle“-Button. Die Enumeration war aber fixiert
(Zellen `slice(0, 12)` in fester Reihenfolge, Fraktionen sequenziell), also
lieferte jeder Aufruf deterministisch dasselbe erste Feuer-Puzzle. Schlimmer:
selbst bei `count=500` waren **alle** Puzzles Feuer-am-Zug (Scratch-Beleg:
Seitenverteilung 500× fire), weil die erste Fraktion das Kontingent
vollschrieb, bevor Wasser/Natur an der Reihe waren. Die Rationale-Labels
„eine Feuer/Wasser Figur“ waren entsprechend unerreichbar. (Der E2E-Kommentar
ging von einer „randomly generated position“ aus — Zufall existierte nicht.)

Fix in `js/rps-puzzle.ts`: `generateRpsPuzzles(count, seed?)` mit
mulberry32-PRNG (Default: Zufalls-Seed pro Aufruf) nur zur Mischung der
Suchreihenfolge; Buckets werden pro Fraktion gesammelt und Round-Robin
interleaved. Der UI-Aufruf bleibt `generateRpsPuzzles(1)` — jetzt wirklich
pro Klick zufällig; größere Counts sind ausgewogen (30 → 10/10/10 gemessen).

Abgesichert: Seed-Variation der Puzzle-ID, Round-Robin-Reihenfolge
`[fire, water, nature]` plus alle drei Rationale-Labels über die öffentliche
API; dazu Deserialisierungs-Guards (leere Einträge/`null`-fen) und
`evaluateRpsMove` mit exaktem „Ungültige Position.“ (ein Bestandstest matchte
per Regex `/Ungültig/` nur „Ungültiger Zug.“ und ließ den Zweig dunkel).
Rest in `rps-puzzle.ts`: nur noch Z. 195 (`labelFaction`-„?“-Fallback,
unerreichbar, weil `deriveRpsPuzzle` Defender und Ziel in derselben Instanz
hat) und der defensive Defender-Guard in `attacksWithOutcome`.

Mitgefixt im selben Schritt: vier Dialog-Fokus-Verträge (Aktivierung bei
bereits sichtbarem Overlay, Doppel-Watch ist No-op inkl. Disconnect,
`checkVisibility`-Filter, Nicht-Tab-Tasten ändern den Fokus nicht) —
`dialog-focus.ts` jetzt 100 % Statements/Lines. Gemessen: Unit 1032/1032
(64 Files), E2E 41/41, Gesamt-Coverage 97,5 %/88,5 %/100 %, main.js unverändert
24.774 B gzip (rps-puzzle ist ein Lazy-Chunk).

### Storage-Fehler-Tests waren Schein-Tests (+ Replay-String-Koordinaten)

Die beiden `game-stats`-Tests für Save-/Reset-Fehler stubbten
`Storage.prototype` — und bestanden in der Suite **ohne je den
catch-Zweig zu erreichen** (Coverage 0 Hits auf beiden Warn-Zeilen, im
Einzeltest dagegen 1 Hit). Empirisch nachgestellt: In happy-dom greift ein
Prototype-Stub nur, solange `setItem` noch nie echt aufgerufen wurde; danach
schlägt er leer durch, Persistenz und Reset funktionieren real, und die
Assertions (`totalGames` 0 nach Reset) bestehen über den falschen Pfad.
Dazu ein Kopierfehler im Alt-Test: `Storage.prototype.removeItem = orig`,
wobei `orig` die **setItem**-Funktion war. Instanz-Zuweisungen/`delete` auf
dem happy-dom-Proxy erwiesen sich als kontextabhängig (Proxy-`deleteProperty`-
Trap wirft) — der deterministische Weg ist der komplette Global-Ersatz per
`vi.stubGlobal("localStorage", fake)` mit Warn-Spy und Persistenz-Assertion
über die Fake-Map.

Mitgenommen: `playerProfile`-Guards getestet (`getItem`-Wurf in
`resolvePlayerName`, `localStorage`-Getter-Wurf in `defaultStorage`,
`window`-undefined in `receivePlayerNameFromUrl`, Symbol-Eingabe in
`playerNameFromSearch`) — Datei jetzt 100 % Statements/Lines. Dazu kleiner
Konsistenz-Fix in `replay.ts`: `toHexOrNull` parst jetzt `"q,r"`-Strings
(`formatMove` akzeptierte sie schon, die Wiedergabe übersprang solche Züge
still); Nicht-Koordinaten wie ein Promotions-Symbol bleiben `null`. Plus
Controller-`=Q`-Promotions-Test und `loadGameFromFile`-Reject-Pfad sowie
`formatMove`-String-Test. In `analysis.ts`: nicht-endliche Scores rendern
„–“, PV-Bau bricht sauber ab, wenn die nächste Fraktion keinen Zug hat
(Stalemate-Position über die echte Engine) — Datei 100 % Statements.

Gemessen: Unit 1042/1042 (64 Files), E2E 41/41, Gesamt-Coverage
97,8 %/88,9 %/100 %, main.js unverändert 24.774 B gzip.

### Letzte erreichbare Guards geschlossen (2026-12-07)

Zuerst ein Audit statt Coverage-Jagd: Jede interaktive ID in `index.html`
ist verdrahtet (`install-btn` in `pwa.ts`, `ob-stats` ist nur der
Grid-Wrapper um die verdrahteten `ob-*`-Werte) — kein totes Element.

Dann die verbliebenen erreichbaren Guards mit Tests geschlossen:
Board-Long-Press wird bei `pointerup`/`pointerleave` vor 500 ms abgebrochen
(`clearTimeout`-Pfad; Fire- und Contextmenu-Pfade existierten schon);
Replay überspringt Züge mit `null`-/Nicht-Koordinaten-Ziel statt sie
auszuführen, führt Live-History-Einträge mit `action:"promotion"` aus,
behandelt einen Promotion-Token ohne pending Promotion als harmlosen
Schritt, der Controller überspringt `null`-Einträge, `serializeGame`
überspringt `null`-Einträge, `wrapLine` flusht die aktuelle Zeile vor einem
übergroßen Wort; der Coach überspringt Angriffs-Hexes ohne Defender
(stale `validAttacks`) und fällt auf das Ziel-Listing zurück;
`isPromotionCell` gibt für unbekannte Fraktionen `false` (Default-Zweig).
Der unerreichbare `else`-Zweig in `serializeGame` (Buffer-Länge am
Schleifenkopf ist immer 0 oder 1; der „dritte Fraktion“-Kommentar war
falsch) ist entfernt — `replay.ts` jetzt 100 % Lines.

Bewusst offen als defensiv/unerreichbar dokumentiert: `categorizeAttacks`-
Defender-Guard in `game.ts` (nur mit stale Occupied-Map erreichbar),
`_onTouchMove`-Längen-Guard und Pfeiltasten-ohne-Nachbar in `board.ts`,
`labelFaction`-"?"-Fallback und Defender-Guard in `attacksWithOutcome`
(`rps-puzzle.ts`), die zwei als unerreichbar belegten Statements in
`opening-book.ts` und die Wall-Clock-Pruning-Stellen in `ai-core.ts`.

Gemessen: Unit 1052/1052 (64 Files), E2E 41/41, Gesamt-Coverage
98,2 %/89,5 %/100 %, main.js unverändert 24.774 B gzip.

### SoundManager: Absturz ohne Web Audio (2026-12-07, Bugfix)

`_init()` rief `new Ctor()` auch dann auf, wenn weder `AudioContext` noch
`webkitAudioContext` existiert — ein `TypeError` mitten im Zug-Flow
(headless, SSR, eingebettete Webview). Der `createOscillator`-Guard in
`_playTone` kam erst danach und half nicht. Dazu war die Datei aus der
Coverage ausgeschlossen („hard to unit test“), und die Bestandstests
asserteten nur „ein Konstruktor wurde aufgerufen“ — keine
Knoten-Verdrahtung, Frequenzen, Sequenzen oder Fallbacks.

Fix: `_init()` bleibt ohne Konstruktor still (`ctx` bleibt `null`,
`_playTone` kehrt zurück), ein werfender Konstruktor wird abgefangen, und
das `exponentialRamp`-Ziel ist auf ≥ 1 Hz geclampt (Ramp auf ≤ 0 wirft
`RangeError`; alle heutigen Slides sind positiv, der Clamp schützt künftige
Aufrufer). Tests zeichnen jetzt jeden erzeugten Oszillator/Gain auf und
prüfen Typ, Frequenz, Gain-Hüllkurve, Connect-Kette und Stop-Zeit,
Slide-Ramps, Arpeggio-Reihenfolgen (`playWin`/`playPromotion`),
Sequenz-Abbruch bei Toggle aus im Flug, den `webkitAudioContext`-Fallback,
den No-AudioContext- und den Werf-Konstruktor-Fall sowie den nackten
Kontext ohne `createOscillator`. `js/sounds.ts` ist aus der
Coverage-Exclude-Liste genommen: 63/63 Statements, 26/26 Funktionen.

Gemessen: Unit 1061/1061 (64 Files), E2E 41/41, Gesamt-Coverage
98,2 %/89,5 %/100 %, main.js 24.785 B gzip (+11 B für die Guards).

### Rotate-Button schattete die persistierte Rotation (2026-12-07, Bugfix)

Beim Settings-Audit gefunden (alle anderen Regler sind sauber verdrahtet:
`applySettings` und die Change-Handler decken RPS, Ton, Tiefe,
Persönlichkeit, Animationen und „Spiele als“ ab): `initEventListeners`
deklarierte ein **lokales** `let currentBoardRotation = 0`, das die
Modulvariable schattete, die `applySettings` aus den persistierten
Settings setzt. Wer mit gespeicherter Rotation 240° neu lud und „Rotieren“
klickte, sprang auf 120° statt auf 360°/0° weiter — und speicherte den
falschen Wert. Der Bestandstest klickte nur aus dem frischen Zustand
(0 → 120 → 240) und sah den Schatten nie. (Gegenrichtung des Audits —
Code-referenzierte IDs gegen `index.html` — war sauber; kein totes
Element, keine fehlende ID.)

Fix: lokale Deklaration entfernt; der Handler schaltet jetzt die
Modulvariable. Abgesichert in `tests/main.test.ts` mit Seed
(`boardRotation: 240` im localStorage vor dem Import, Async-Init bis zum
sichtbaren `rotate(240deg)` geflushed): ein Klick muss auf
`rotate(360deg)` führen und 360 speichern. Vor dem Fix rot (120 statt
360). Gemessen: Unit 1062/1062 (64 Files), E2E 41/41, main.js 24.787 B gzip.

### Korrupte Settings vergifteten Rotation und Tiefe dauerhaft (2026-12-07, Bugfix)

`loadSettings` mergte den Storage-Blob ungeprüft über die Defaults — die
einzige Validierung im Settings-Umfeld war `parseHumanFaction`. Folgen
eines handeditierten oder truncierten Blobs: `boardRotation: "abc"` wird
NaN, und NaN + 120 bleibt NaN — die Rotation ist für immer kaputt (es gibt
keinen Settings-Reset-Knopf bis auf manuelles Storage-Leeren);
`aiDepth: "x"` rendert „KI: undefined“ und setzt `MAX_DEPTH` auf NaN;
eine unbekannte Persönlichkeit leert das Select. Ein Scan nach weiteren
Schatten-Deklarationen von Modul-`let`-Variablen in `main.ts` fand keine
zweite — der Rotations-Schatten war der einzige.

Fix: `sanitizeSettings` validiert feldweise beim Laden (Tiefe ganzzahlig
1–4, Rotation endlich → %360, Persönlichkeit Whitelist, Booleans
typgeprüft, AB-Zahlen endlich > 0, `abPersonalities` gefiltert) — gleiches
Muster wie `parseHumanFaction`.

Abgesichert in `tests/main.test.ts`: Seed mit korrupter Rotation und
gültigen Werten (Tiefe 2, Persönlichkeit tactical); der Flush wartet
deterministisch auf `applySettings` (Label „KI: Mittel“ ist nur danach
erreichbar — feste Microtask-Flushes liefen nachweislich vakuum grün,
Negativkontrolle per Stash: ohne Fix `rotate(NaNdeg)` statt 120°). Gültige
Seed-Werte überleben die Sanitisierung unverändert. Gemessen: Unit
1063/1063 (64 Files), E2E 41/41, main.js 25.016 B gzip (Gate 33.000 B).

### Auto-Battle-Ergebnis nach Restart ins frische Spiel angewendet (2026-12-07, Bugfix)

`triggerAutoMove` prüfte `autoBattleActive`/Spielzustand nur beim
Timer-Start. Nach den awaits (Opening-Book-Import, `stopPondering`,
Worker-Suche) wurde das Ergebnis ungeprüft angewendet und sogar neu
geplant: Ein Restart (oder Stopp) während der Suche ließ den Zug in der
frischen Partie landen — deterministische Piece-IDs machen den Lookup
erfolgreich, und das Ziel aus der alten Stellung ist in der neuen oft
legal. `playSoloMove` hatte den Schutz längst (Generation + Fraktion +
History-Länge, via `cancelSoloSearch`), der Auto-Battle-Pfad nicht.
Gleiches Muster, kleinere Folgen, im Combat-Overlay-Timer: Nach Restart
innerhalb der 2,2-s-Anzeige schrieb er Status/Sounds/Lern-Daten der
alten Partie auf das frische Spiel.

Fix: Generation und Fraktion werden vor den awaits eingefangen; nach der
Suche wird bei geänderter Generation, ausgeschaltetem Auto-Battle oder
gewanderter Fraktion verworfen statt angewendet. Der Combat-Timer kehrt
nach dem Ausblenden sofort zurück, wenn die Generation gewechselt hat.

Abgesichert in `tests/main.test.ts`: Auto-Battle starten, 400-ms-Timer
feuern (Callback hängt am ersten await), Restart klicken, alle Timer
settlen lassen — Move-Log muss leer bleiben, Status ist der frische
Anfangszustand. Vor dem Fix rot (1 Eintrag im frischen Spiel). Gemessen:
Unit 1064/1064 (64 Files), E2E 41/41, main.js 25.057 B gzip.

### Learning-Schleife: falscher Gewinner, hängende Draws, Crash bei korruptem State (2026-12-07, Bugfix)

Drei Fehler in beiden duplizierten `playGame`-Schleifen (Run + Resume) der
Auto-Battle-Learning-Funktion:

1. **Gewinner falsch bestimmt.** Die Finish-Logik prüfte
   `alive.length === 1` über die lebenden **Steine** — der Gewinner hat fast
   immer mehr als einen Stein übrig, also landete praktisch jede entschiedene
   Partie als Draw in der Statistik, und `learnFromGame` bekam
   `winnerFaction = null` und schrieb falsche Outcomes ins Eröffnungsbuch.
2. **Draws hingen.** `draw_repetition`/`draw_50move` waren kein
   Finish-Kriterium: Die Schleife rechnete bis `maxMoves` weiter
   (`handleCellClick` ist im Draw-Zustand ein No-op, `moveCount` zählt
   trotzdem hoch) — bei Tiefe 4 minutenlanges Weiterrechnen statt sofortiger
   Draw-Wertung. Ein `null`-Move der Engine (kein legaler Zug) resolvite
   ohne Statistik, Lernen und Fortschritt.
3. **Korrupter Learn-State crashte den Resume.** `loadLearnState` gab das
   JSON ungeprüft zurück; `stats: null` warf im `setTimeout`-Callback
   (`stats.draws++` auf null) — die aufhängende Promise ließ den
   Fortschrittsbalken für immer stehen (Negativkontrolle per Stash:
   `TypeError: Cannot read properties of null (reading 'draws')`).

Fix: `learningWinnerFaction()` in `opening-book.ts` bestimmt den Gewinner
aus den eliminierten Fraktionen (genau eine lebende Fraktion); beide
Schleifen teilen eine `finishGame()`-Logik (Draw-Zustände inklusive,
`!action` läuft durchs selbe Finish); `loadLearnState` validiert
feldweise (endliche Zahlen, `completedGames` geklemmt, Stats mit
Defaults, Arrays gefiltert).

Abgesichert: Helper-Tests; Learning-Lauf in `main.test.ts` (1 Spiel,
`maxMoves` 5 → „Fertig!“ + Unentschieden 1); Resume mit `stats:null`-Seed
läuft zu „Fortgesetzt & abgeschlossen“ durch statt zu crashen. Gemessen:
Unit 1068/1068 (64 Files), E2E 41/41, main.js 25.294 B gzip.

### Worker-Pool ohne Timeout und ohne Call-ID-Prüfung (2026-12-07, Bugfix)

Der Parallel-Pfad von `calculateBestMoveWorker` (Auto-Battle) hatte zwei
Lücken, die der Single-Worker-Pfad (`requestEngineMove`) längst geschlossen
hatte: **Kein Timeout.** Stirbt ein Pool-Worker mitten in der Suche,
hängt das Promise für immer — Auto-Battle steht still, und weder Toggle
noch Restart heilen das (der Pool überlebt beides; nur ein Reload hilft).
Und die erzeugte `callId` wurde weder an die Worker geschickt noch geprüft:
`subsetResult` spiegelte sie nicht zurück (anders als `result`), sodass ein
verspätetes Teilergebnis eines früheren Calls einen späteren Call
verfälschen konnte. Die Legacy- und Degenerate-Pfade über den gemeinsamen
`pendingWorkerCallback`-Slot hatten ebenfalls kein Timeout.

Fix: Der Worker spiegelt die `callId` jetzt auch bei `subsetResult`; der
Main-Thread sendet sie im Pool-Pfad mit und verwirft Ergebnisse mit
fremder ID vor dem Zähler-Dekrement. Ein 15-s-Pool-Timeout resolved mit
dem besten Teilergebnis oder einer Main-Thread-Suche; die Legacy-Pfade
sind über `armLegacyTimeout` mit demselben Fallback gesichert (Muster wie
`requestEngineMove`s `onError`).

Abgesichert: Worker-Echo-Test (`callId: 42` wird zurückgespiegelt; vorher
rot mit `undefined`). Der Pool-Timeout selbst ist im Unit-Harness nicht
erreichbar (happy-dom kann keine Worker spawnen, der Pfad nutzt den
Main-Thread-Fallback) — Regressionsschutz läuft über die E2E-Auto-Battle-
Specs in Chromium mit echten Workern plus Typecheck. Gemessen: Unit
1069/1069 (64 Files), E2E 41/41, main.js 25.391 B gzip.

### Persistiertes Auto-Battle war ein Zombie-Zustand (2026-12-07, Bugfix)

`applySettings` setzte bei `autoBattle: true` nur Flag und Button
(„Automatisch stoppen“, aktiv) — die Schleife wurde nie gestartet. Nach
einem Reload mit aktivem Auto-Battle behauptete die UI Aktivität, während
das Spiel stillstand; gestartet wurde die Schleife ausschließlich über
Toggle-Button und `?autobattle=true`-Shortcut. Zweite Inkonsistenz: Der
Stop-Button im Combat-Overlay speicherte den Stopp nicht (alle anderen
Stop-Pfade schon) — ein Reload erweckte Auto-Battle wieder.

Fix: `applySettings` resumed die Schleife, wenn Auto-Battle persistiert
aktiv ist (außer bei `game_over`); der Combat-Stop-Button speichert
`autoBattle: false` wie der Toggle-Handler.

Abgesichert in `tests/main.test.ts`: Seed `autoBattle: true` vor Import,
deterministisch auf `applySettings` warten (Button aktiv), dann muss ein
Zug im Log landen — vorher rot mit 0 Zügen. Der Test wartet nur auf den
ersten Zug (ein fixes 20-s-Advance spielte ~50 echte Suchen) und räumt
den Seed ab, damit Folgetests nicht im Resume landen. Gemessen: Unit
1070/1070 (64 Files), E2E 41/41, main.js 25.403 B gzip.

### restore() nullte den onPromotion-Callback (2026-12-07, Bugfix)

Beim Undo-Audit gefunden: `Game.restore()` setzte `this.onPromotion = null`
— der einzige Subscriber-Callback, den Undo tötete; alle anderen
(`onUpdate`, `onGameOver`, `onElimination`, `onDraw`) blieben erhalten.
Subscriber-Wiring gehört nicht zum Snapshot-State. Die Produktions-UI
reagiert auf `result.promotion` in `handleCellClick` und nutzt den
Callback nicht selbst, daher kein Live-Softlock — aber jeder Konsument
des Callbacks verliert nach dem ersten Undo alle weiteren
Promotion-Benachrichtigungen.

Fix: Zeile entfernt (mit Kommentar, warum Callbacks nicht zum
Snapshot-State gehören). Abgesichert per Callback-Test: Promotion →
`completePromotion` → zweimal Undo (die Completion hat einen eigenen
Snapshot) → erneut promovieren ruft den Callback ein zweites Mal auf.
Vorher rot (1 statt 2 Aufrufe). Gemessen: Unit 1071/1071 (64 Files),
E2E 41/41, main.js unverändert 25.403 B gzip.

### Pondering entfernt: totes Feature, falsche Werbung (2026-12-07)

Das Pondering war ein Phantom-Feature: `main.ts` rief `startPondering`
nie auf (die beiden Aufrufstellen waren auskommentiert, weil die
Main-Thread-Variante die UI einfriert), und die Worker-Variante wurde
nie beauftragt — trotzdem wartete `triggerAutoMove` bei **jedem**
Auto-Battle-Zug auf `stopPondering()` (garantiert `null`, also nur ein
unnötiges await) und die README warb damit („Denkt während Gegnerzug“,
Roadmap als erledigt markiert). Dazu kamen ~270 Zeilen
Ponder-State-Maschinerie in `ai-core.ts`, die `startPonder`/`stopPonder`-
Handler im Worker und elf Tests, die ausschließlich diesen toten Pfad
prüften.

Entfernt (Muster wie NNUE/Tablebase): Ponder-Sektion in `ai-core.ts`,
Worker-Handler und Re-Exports in `ai-worker.ts`/`ai.ts`, Ponder-Branch
in `triggerAutoMove` (direkt `calculateBestMoveWorker`), die
auskommentierten Aufrufe und `ponderReady`/`ponderResult`-Log-Zweige in
`main.ts`, die Ponder-Tests in `ai-features`/`ai-core-coverage`/
`ai-worker`. README wirbt nicht mehr damit; Eintrag unter „Bewusst
entfernt“ vermerkt die Entscheidung. Eine echte Worker-Pondering-Variante
bleibt eine mögliche künftige Baustelle — dann mit Bench-Nachweis statt
Prosa.

Gemessen: Unit 1060/1060 (11 Ponder-Tests entfernt), E2E 41/41,
Gesamt-Coverage 98,5 %/90,0 %/100 % (ai-core ohne die toten Zeilen
98,2 % Lines), main.js 25.345 B gzip.

### Undo während laufender Engine-Suche ließ Auto-Battle lautlos sterben (2026-12-07, Bugfix)

Der Undo-Button rief nur `game.undo()` + `updateUI()` — ohne die
Generation zu bumpen, die alle asynchronen Continuations (`playSoloMove`,
`triggerAutoMove` mit seinem neuen Stale-Guard, Combat-Overlay-Timer)
gegen veraltete Positionen absichert. Landete ein Undo während einer
laufenden Worker-Suche, verwirft der Guard das Ergebnis zwar (Fraktion
passt nicht mehr), aber die Auto-Battle-Kette plant sich nicht neu —
der Button behauptete weiter „Automatisch stoppen“, während nichts mehr
spielte. Im Combat-Overlay schrieb der Timer der alten Partie (Sounds,
Status, Lernen) auf die zurückgesetzte Stellung.

Fix nach dem `restartGame`-Muster: Der Undo-Handler ruft
`cancelSoloSearch()` (Generation++), blendet das Combat-Overlay aus,
aktualisiert die UI und startet die Auto-Battle-Kette bei aktivem
Auto-Battle explizit neu.

Abgesichert in `tests/main.test.ts`: Erster Auto-Zug landet, nächster
400-ms-Tick feuert die Suche an, Undo klicken, dann muss ein weiterer
Zug geloggt werden. Ehrliche Grenze: Das exakte Worker-Suchfenster ist im
Unit-Harness nicht erreichbar (`spawnWorker` ist im Test-DOM
ausgeschaltet, die Suche läuft synchron auf dem Main-Thread) — der Test
deckt das Import-Fenster und die Handler-Verdrahtung ab; die
Generation-Mechanik selbst ist durch die Stale-Guard-Tests der
Vorrunde belegt. Gemessen: Unit 1061/1061 (64 Files), E2E 41/41,
main.js 25.362 B gzip.

### Deterministische ai-core-Restzeilen geschlossen (2026-12-07)

Von den 41 unabgedeckten Statements in `ai-core.ts` waren entgegen der
bisherigen STATUS-Notiz („wall-clock-abhängig, bewusst nicht erzwungen“)
14 deterministisch erreichbar — jetzt mit Tests in
`ai-core-coverage.test.ts` geschlossen: die Zeitbudget-Stufen 300/400 ms
(Könige-Setup mit Queen im bewegungsarmen Band, sonst verfälschen die
±150-ms-Justierungen den Tier-Wert), die Pawn-Forward-Stufen in
`evaluatePawnStructure` (0.25-Tier) und `evaluateEndgame`
(0.6-Tier +80 spät, 0.15-Tier +10 — Deltas gegen dieselbe Stellung ohne
Tier-Bonus), die `isActionReversal`-Guards (der Scan läuft vom
Listenende — fehlerhafte Einträge gehören ans Ende, sonst wird der
gültige zuerst gefunden), die `minimaxAdversarial`-Terminals
(`game_over`, keine Aktionen, Timeout-Sample bei 256 Knoten per
Deadline in der Vergangenheit deterministisch), die
Single-Action-Shortcuts in beiden Iterative-Deepening-Varianten
(Pawn am Apex mit genau einem Zug — von (0,5) aus sind es drei),
der Stale-Defender-Skip in `getAllActions` (Verteidiger aus `pieces[]`
entfernt, Karte noch stale), der Diagonal-Block in
`getCheckEscapeType` (Turm statt Läufer: Läufer-Diagonalen sind im
Hex-System andere Vektoren als die axiale (1,-1)-Richtung), die
Check-Escape-Zeile der Minimax-Ordnung und der q-Achsen-Block,
`captureReplyPenalty` ohne Occupied-Map sowie die leere Worker-Gruppe
in `calculateBestMoveParallel` (3 Aktionen, 4 Worker).

Bewusst offen bleiben: ProbCut/Razoring-Interna und die
Deadline-Breaks (wall-clock-abhängig), die Typ-Tiebreaks der
getAllActions-/Adversarial-Ordnung (SEE 0 gibt es nur bei
König×König, und der geschlagene König ist immer Schach-Geber — die
Escape-Stufe entscheidet vorher; konstruktionsbedingt unerreichbar), der
SEE-Counter-Break (konstruktionsbedingt unerreichbar: Counter- und
Recapture-Value sind immer der Typ des Angreifers), der
Kingmaker-Neutralfall und das `otherFaction`-Guard in der
2v1-Dynamik (beide Listen kommen aus derselben Quelle),
`getCheckEscapeType` ohne König (`isKingdomCheck` impliziert einen
lebenden), der `categorizeAttacks`-Defender-Guard in `game.ts` (nur
mit stale Map), der One-shot-Book-Build in `calculateBestMove`
(Modulzustand `_bookBuilt`).

Gemessen: Unit 1093/1093 (64 Files), E2E 41/41, Gesamt-Coverage
99,0 %/91,3 %/100 %, ai-core 98,7 % Lines, main.js 25.454 B gzip
(unverändert, reine Teständerungen).

### Worker-Pool wird erst bei erstem Gebrauch gespawnt (2026-12-07)

Startup-Kosten gesenkt: `initAIWorker` spawnte beim Laden den
Legacy-Worker plus bis zu vier Pool-Worker — jeder lädt das volle
ai-core-Modul (~44 KB im Build-Artefakt), auch in Sitzungen, in denen
nie Auto-Battle gespielt wird (Hotseat). Der Pool wird jetzt per
`ensureWorkerPool()` beim ersten Pool-Einsatz in
`calculateBestMoveWorker` gespawnt (Flag-geschützt, ein einmaliger
Versuch); bis dahin fällt der Aufruf auf den Legacy-Single-Worker-Pfad
zurück — Worker queuen Nachrichten bis zum Modul-Load, und die
Persönlichkeit kommt wie bisher per `ready`-Handler. Fehlerverhalten
unverändert (`spawnWorker` → `null` → Main-Thread-Fallback,
`IS_TEST_DOM` unberührt).

Verifiziert: Unit 1075/1075, E2E 41/41 (die Auto-Battle-Specs in Chromium
üben den echten Pool ab dem ersten Zug), main.js 25.396 B gzip.

### Escape im Tutorial markierte nie „fertig“ (2026-12-07, Bugfix)

Der globale Escape-Handler rief nur `hideTutorial()` — verstecken ohne
`markTutorialDone()`. Wer das Erststart-Tutorial per Escape schloss,
bekam es bei jedem Load erneut serviert (Auto-Show nach 400 ms), während
der „Überspringen“-Button korrekt persistierte. Jetzt beendet Escape auf
dem offenen Tutorial wie Überspringen/Los-geht's (`finishTutorial()` mit
Persistenz); ist das Tutorial nicht offen, bleibt es beim bloßen
Ausblenden — ein zufälliges Escape anderswo markiert nie ein ungesehenes
Tutorial als fertig. Wiederansehen bleibt jederzeit über den
Settings-Button möglich.

Abgesichert in `tests/main.test.ts`: Escape ohne offenes Tutorial setzt
kein Flag; Öffnen + Escape setzt `trischach-tutorial-done=1` und blendet
aus (vorher rot: Flag blieb `null`). Gemessen: Unit 1076/1076 (64 Files),
E2E 41/41, main.js 25.407 B gzip.

### Puzzle-Persistenz validiert beim Laden (2026-12-07, Bugfix)

Die Puzzle-Loader gaben geparstes JSON ungeprüft weiter — formkorrupte
(aber parsebare) Blobs crashten Konsumenten: `loadPuzzles` lieferte ein
Objekt statt Array (`findIndex` im Solve-Pfad wirft), `loadProgress`
falsche Feldtypen (`userMoves: "nope"` crasht beim nächsten Push,
`isComplete: "yes"` ist truthy-ohne-boolean), der Daily-Cache reichte ein
Objekt ohne `fen`/`solution` ans Brett weiter (für einen Tag kaputt, bis
das Datum rollte), und Streak/Stats behielten negative Zahlen sowie ein
numerisches `lastSolvedDate`. Ungültiges JSON war dagegen schon immer
abgefangen — es fehlte nur die Formprüfung danach.

Jetzt validieren alle Loader an der Ladegrenze (gleiches Muster wie
Settings-/Learn-State-Sanitisierung): `loadPuzzles` nur Arrays mit
Objekten (string `id` + `fen`), `loadProgress` nur Objekte mit
feldweise sanitisierten Werten (Index ≥ 0 ganzzahlig, `userMoves` nur
Array, Booleans strikt `=== true`, ID nur String), Daily-Cache nur mit
`id`/`fen`/`solution`-Form sonst Regenerierung, Streak/Stats-Zahlen
auf ≥ 0 geklemmt, `bestTimeSeconds` nur endlich ≥ 0 oder `null`,
`lastSolvedDate` nur String oder `null`.

Abgesichert in `tests/puzzle-state.test.ts` (fünf neue Fälle, alle vorher
rot): Nicht-Array-JSON → `[]`, gemischte Einträge → gefiltert,
Progress-Feldtypen sanitisiert + Nicht-Objekt → `null`, malformter
Daily-Cache → Regenerierung statt Weitergabe, negative Streak-/Stats-
Werte geklemmt. Gemessen: Unit 1081/1081 (64 Files), E2E 41/41,
main.js unverändert 25.407 B gzip (Puzzle ist ein Lazy-Chunk).

### loadLearnedData validiert seine Eingabe (2026-12-07, Bugfix)

`loadLearnedData` iterierte die `positions` ungeprüft: ein String als
`positions` wurde zeichenweise iteriert, Nicht-Array-Variationen warfen
mid-merge (`learned.move` auf undefined), und fehlende/nicht-numerische
Stats erzeugten NaN-Gewichte (`Math.max(10, NaN) = NaN`) — die
Buch-Auswahl lief danach gewichtslos. Die Caller (Storage/Datei) fingen
den Wurf zwar ab, aber nach Teil-Merge ins Buch, und der direkte
Export-Aufruf crashte. Betroffen sind der localStorage- und der
Datei-Ladepfad — beides untrusted Input (handeditierter/truncierter
Storage, defektes Build-Artefakt).

Jetzt validiert die Funktion an der Grenze selbst: `positions` muss ein
Record sein (kein Array), Variationen nur Arrays, Einträge nur mit
`move` (String-`pieceId`, endliche `targetQ`/`targetR`), Stats numerisch
≥ 0 sonst 0. Der Hash-Eintrag wird erst beim ersten gültigen Eintrag
angelegt (keine leeren Hüllen), die Sortierung pro Hash bleibt.

Abgesichert mit vier Tests (alle vorher rot): Non-Record-`positions`
ignoriert statt Wurf, gemischte Einträge (String-Variationen +
move-lose Einträge werden übersprungen, gültige angewendet), fehlende
Stats → 0 mit Weight 10 statt NaN, korrupter Storage-Eintrag überlebt
`loadLearnedDataFromStorage` ohne Teil-Merge. Gemessen: Unit 1085/1085
(64 Files), E2E 41/41, main.js unverändert 25.407 B gzip.

### Puzzle-Generierung stellte die Engine-Konfiguration um (2026-12-07, Bugfix)

`findMatePuzzle` setzte pro Tiefeniteration die globale Engine auf
Tiefe 2–6 und Persönlichkeit „tactical“ — und restaurierte nie. Nach
jedem `generatePuzzlesFromBook`-Lauf (Daily-Fallback bei fehlendem
`puzzles.json`, Puzzle-Generierung) spielte die Engine mit Tiefe 6 und
taktischer Persönlichkeit weiter, egal was der Settings-Slider sagte
(die UI zeigte weiterhin die alten Werte). `analyzePosition` macht
denselben Save/Restore um seine Suche — das Muster existierte, wurde
hier nur nicht angewandt.

Fix: `prevDepth`/`prevPersonality` sichern und in `finally`
restaurieren (deckt auch den Immediate-Mate-Return ab); die tote
`originalDepth`-Variable entfernt.

Abgesichert in `tests/puzzle-state.test.ts` mit einer matelosen
Buchstellung (keine Feuer-Steine → jede Tiefeniteration sofort `null`):
danach müssen Tiefe und Persönlichkeit die vom Aufrufer gesetzten
Werte sein (vorher rot: Tiefe 6, `tactical`). Gemessen: Unit 1086/1086
(64 Files), E2E 41/41, main.js unverändert 25.407 B gzip (Puzzle ist ein
Lazy-Chunk).

### Learning-Läufe stellten die Engine-Konfiguration des Users um (2026-12-07, Bugfix)

Gleicher Fehler wie beim Puzzle-Fix von eben, zweite Stelle: Beide
Learning-Handler (Run + Resume) konfigurierten die geteilte
Main-Thread-Engine mit ihrer eigenen Tiefe (`abDepth`, Default 4) und
den Learning-Persönlichkeiten pro Spiel — und stellten danach nichts
wieder her. Nach einem Learning-Lauf spielte die Solo-Engine mit
Tiefe 4 und der letzten Learning-Persönlichkeit weiter, während der
Settings-Slider weiter die User-Werte zeigte. (`analyzePosition` macht
denselben Save/Restore um seine Suche — das Muster existierte, wurde
hier nur nicht angewandt.)

Fix: Beide Handler sichern `getAIDepth()`/`getPersonality()` vor dem
`try` und restaurieren sie im `finally` (auch im Fehlerpfad).

Abgesichert in `tests/main.test.ts`: Der bestehende Learning-Lauf seedet
jetzt abweichende User-Werte (Tiefe 2, „defensive“) und asserted danach
beide Werte unverändert. Wichtig war die deterministische
Flush-Synchronisation über das Depth-Label („KI: Mittel“ nur nach
gelaufenem `applySettings`) — ein fixer Microtask-Flush ließ die
Init-Kette und den Handler um die geteilte Konfiguration wettrennen
und den Test vakuum grün laufen (per Debug-Logs nachgewiesen, bis die
Flush-Bedingung stand). Gemessen: Unit 1086/1086 (64 Files), E2E 41/41,
main.js 25.428 B gzip.

### Darkmode war der einzige ungeschützte Storage-Zugriff (2026-12-07, Bugfix)

`loadDarkModePreference` und `toggleDarkMode` lasen/schrieben
`localStorage` ohne try/catch — der einzige ungeschützte Konsument in
`main.ts` (Settings, Stats, Learn-State, Skin, Tutorial und
Spielerprofil sind alle guarded). Bei blockiertem Storage (Sandbox-
Iframe ohne `allow-same-origin`, Privatmodus) wirft schon der Zugriff
einen SecurityError: Beim Laden mitten in `initEventListeners` würde er
Skin- und Tutorial-Verdrahtung danach mit-abbrechen; beim Toggle-Klick
blieb die Button-Klasse hinter dem bereits geflippten Attribut zurück.

Fix: Ladezugriff guarded (Fallback Default-Theme), Schreiben über
`persistDarkMode()` mit Warnung; DOM-Flip und Button-Sync passieren
unabhängig vom Persistieren, wie überall sonst im Modul.

Abgesichert in `tests/main.test.ts` mit werfendem Storage-Fake
(`vi.stubGlobal`): Import überlebt mit Default-Theme, Toggle flippt
trotzdem auf „light“ (vorher: SecurityError aus der Init). Gemessen:
Unit 1087/1087 (64 Files), E2E 41/41, main.js 25.464 B gzip.

### Letzte ungeschützte Storage-Zugriffe geschlossen (2026-12-07, Bugfix)

Nach dem Darkmode-Fix blieben fünf ungeschützte `localStorage`-Stellen:
`getDailyPuzzle` las das Datums-Flag außerhalb jedes try (blockierter
Storage → abgelehnte Promise, Daily-Puzzle-Button tot);
`loadOpeningBookStats` las den Learned-Key ungeguarded — der äußere
catch überschrieb selbst die korrekt gerenderten Compiled-Stats mit
„Fehler“; Export-/Reset-Handler des Eröffnungsbuchs warfen im
Click-Handler (Reset meldete Erfolg über nicht gelöschte Daten hinweg
bzw. gar nicht ehrlich); und beide Learning-Handler schrieben die
gelernten Daten per Hand-rolled `setItem` im Haupt-try — ein
Quota-Fehler ließ den fertigen Lauf als Fehler enden, obwohl gelernt
worden war.

Jetzt sind alle fünf guarded wie der Rest des Moduls: Daily-Datum mit
Fallback-Regenerierung, Learned-Key mit Fallback `null` (Compiled-Stats
bleiben stehen, Learned fällt auf „0“), Export meldet ehrlich
„keine Daten“, Reset meldet ehrlich „fehlgeschlagen“ statt falsch zu
löschen, und beide Learning-Saves laufen über das guarded
`saveLearnedDataToStorage()` aus `opening-book.ts`.

Abgesichert mit werfendem Storage-Fake (beide Male vorher rot):
`getDailyPuzzle` resolved statt zu rejecten; Opening-Book-Stats zeigen
Compiled-Zahlen und Learned-„0“ statt „Fehler“, Export meldet
„keine Daten“, Reset meldet ehrlich „fehlgeschlagen“. Gemessen: Unit
1089/1089 (64 Files), E2E 41/41, main.js 25.448 B gzip.

### Dismissed Install-Prompt ließ toten Button zurück (2026-12-07, Bugfix)

Der Install-Button blieb nach einem abgelehnten Prompt sichtbar — und
sein nächster Klick war kaputt: Das `beforeinstallprompt`-Event ist
single-use, ein zweites `prompt()` wirft `InvalidStateError` (fängt jetzt
sogar der bestehende Test nicht ab, weil er das alte Verhalten mit
„button stays visible“ pinnete). Nach Dismiss blieb also ein sichtbarer,
aber toter Button zurück.

Fix: Der Prompt wird beim Klick sofort verbraucht (`deferredPrompt = null`
vor dem await) und der Button ausgeblendet; `prompt()`/`userChoice` laufen
in try/catch. Ein späteres `beforeinstallprompt`-Event macht den Button
wieder sichtbar (Listener unverändert), und `appinstalled` räumt weiter
alles ab. Der Bestands-Test ist auf den Spec-Vertrag umgeschrieben:
Dismiss → Button weg, zweiter Klick ist No-op (Prompt-Zähler bleibt 1).

Gemessen: Unit 1089/1089 (64 Files), E2E 41/41, main.js 25.454 B gzip.

### Replay-Exit beim Neustart + tote Replay-Verdrahtungen (2026-12-08, Bugfix)

Nach dem Laden einer TSPN-Partie (oder Sprung in der Zugliste) blieb die
Replay-Leiste für immer sichtbar: `hideReplayControls()` war definiert,
aber nie gerufen, und `restartGame()` blendete sie nicht aus. Folgen:
Die sichtbare Leiste (`display:flex`) ließ `soloUiBlocked()` die Solo-KI
für den Rest der Sitzung blockieren, und ein laufender
Replay-Playback-Timer steppte den alten Controller weiter in die frische
Partie.

Jetzt beendet `restartGame()` den Replay-Modus (Leiste aus,
`window.replayController` gelöscht — der Timer stoppt über seinen
`!c`-Guard), die vier Step-Handler (Erste/Zurück/Weiter/Letzte) guard-en
gegen fehlenden Controller wie die Export-Handler, und die tote
`hideReplayControls()`-Funktion ist entfernt. Daneben:
`cancelSoloSearch()` in beiden Replay-Ladepfaden (wie bei Restart/Undo)
und die tote Modul-Dublette des File-Inputs entfernt — nur das
verdrahtete Input in `initEventListeners` bleibt.

Abgesichert per Mutationsprobe (beide neuen Unit-Tests ohne Fix rot):
exakt ein File-Input nach Init; Neustart versteckt die Leiste, löscht
den Controller, Klick auf Replay-Weiter danach ist No-op. E2E: Sprung →
Neustart → Controls versteckt. SW-Cache v7 (Deploy bei Push auf main;
cache-first braucht den Bump, damit installierte PWAs den Fix sehen).

Gemessen: Unit 1095/1095 (64 Files), E2E 42/42, Coverage unverändert
99,0 %/91,3 %, main.js 25.466 B gzip.

### Toter Produktionscode entfernt, den nur Tests pinnen (2026-12-08, Cleanup)

Dead-Function-Scan über `js/`: `replayStep` (main.ts — die Handler
duplizieren die Logik selbst), `BoardRenderer.highlightCheck`/
`clearCheck` (Produktion nutzt `highlightCells` mit derselben Klasse),
`BoardRenderer.animateMove` (nie gerufen — Züge rendern via
`renderPiece`), `SoundManager.playTick`/`playAIThinking`,
`ReplayController.getCurrentMove`, `setWorkerPersonality` (der
Nachrichtenpfad läuft über `applyIncomingPersonality`) und
`types.createHex` hatten keine Produktions-Call-Sites mehr — nur Tests
hielten sie am Leben. Entfernt samt der 9 pinenden Tests; die
Check-Highlight-Abdeckung läuft unverändert über
`highlightCells`/`clearHighlights`. UI-Versprechen (Hilfe-Toast,
Promotion-Tasten), Schatten-`let`-Scan, Storage-Keys und
E2E-Discovery (42 Tests in 16 Files) gegeneinander geprüft: keine
Lücke gefunden.

Gemessen: Unit 1086/1086 (64 Files), E2E 42/42, Coverage 99,0 %/91,4 %,
main.js 25.436 B gzip. SW-Cache v8.

### Matt-Puzzles waren unspielbar — FEN-Parser, Zuganwendung, Restore (2026-12-08, Bugfix)

Drei Verdrahtungsfehler machten den Matt-Modus in Produktion praktisch
unspielbar, während isolierte Unit-Tests grün pinnen, was nie verdrahtet
war:

1. `main.ts` hatte einen zweiten, simplen FEN-Parser. Die ausgelieferten
   Puzzles nutzen das reiche Hash-Format mit Stück-IDs
   (`Frfire_rook_0:-7,7|...#1`) — der Parser las die Koordinaten als NaN
   und rekonstruierte ein leeres Brett für jedes ausgelieferte und
   Tages-Puzzle. `deserializePuzzleFEN` delegiert jetzt an
   `reconstructGameFromHash` aus `puzzle.ts` (beide Formate, exakte
   Stück-Identitäten).
2. `handlePuzzleBoardClick` suchte `.cell`/`data-hex-key`; die Zellen
   sind `.hex-cell` mit data-q/data-r — Zellklicks registrierten nie.
   Außerdem wendete ein korrekter Zug nur `puzzleState` an, nie das
   Brett. Der Handler sucht jetzt `.hex-cell`/data-q/r, der Klick auf
   den Verteidiger einer Capture zählt als Zielklick, und korrekte Züge
   landen per `applyPuzzleSolutionMove` über `handleCellClick` auf dem
   Brett (Promotion-Fallback Dame wie in Auto-Battle).
3. Fortschritt wurde nur beim Öffnen gespeichert und nie
   wiederhergestellt — „Fortsetzen" war nach Reload tot, und selbst im
   Speicher zeigte Resume die Anfangsposition. Jetzt speichert jeder
   Zug/Hint/Reset/Abbruch (`abandonPuzzle` löscht wirksam), das volle
   Puzzle reist im Progress-Blob mit (Pool-Lookup per ID als Fallback),
   `restorePuzzleProgress()` läuft beim Öffnen des Menüs, und Resume
   spielt die Lösungszüge bis zum gespeicherten Index nach (Fallback
   Frischstart bei inkonsistentem Index).

Abgesichert: neue E2E-Spec `puzzle-play` (generiertes Puzzle rendert
Figuren; Reload → Fortsetzen sichtbar, Position nach Zug 1, Zug 2
landet per Transform-Vergleich auf dem Brett) + 4 Restore-Unit-Tests;
der alte Test, der das Nicht-Persistieren pinnete, schreibt jetzt das
persistierte Verhalten fest. Mutationsprobe: ohne Prod-Fix beide E2E
rot. SW-Cache v9.

Gemessen: Unit 1090/1090 (64 Files), E2E 44/44, Coverage unverändert
99,0 %/91,4 %, main.js 25.479 B gzip.

### Neutral-Bucket der RPS-Angriffe entfernt (2026-12-08, Cleanup)

`categorizeAttacks` führte einen dritten Bucket `neutral` für Angriffe,
deren Verteidiger dieselbe Fraktion hat wie der Angreifer. Der Bucket
war per Konstruktion immer leer: `getValidMoves` pusht ein Feld
ausschließlich über den isEnemy-Check (`faction !== piece.faction`) in
`attacks`. Empirisch verifiziert über alle 151 ausgelieferten
Puzzle-Stellungen plus Anfangsstellung: 2.414 Angriffe, 0
gleichfraktionell. Entfernt aus `categorizeAttacks`, den
`rpsAttacks`-Typen (`types.ts`), `RpsBuckets` (`coach.ts`), den
Highlight-Aufrufen in `main.ts` (Titel-`apply` + 2× `highlightCells`)
und den Tests (drei `neutral.length === 0`-Asserts ersetzt durch eine
explizite Form-Assertion). Das `RPSResult`-„neutral" als
Engine-Perspektive (Material-Multiplikator, quickSee) ist ein anderes
Konzept und bleibt. SW-Cache v10.

Gemessen: Unit 1090/1090 (64 Files), E2E 44/44, Coverage 99,0 %/91,4 %,
main.js 25.456 B gzip.

### Init-Poll-Flake gehärtet + PWA-Fehlerpfade getestet (2026-12-08, Tests)

Der Rotate-Persistenz-Test wurde in CI einmal rot (parallele Runs
desselben SHA beim v1.9.1-Release): Die Async-Init-Kette braucht reale
Event-Loop-Turns, und die 200er-Poll-Schleife lief unter Last schneller
durch, als die Kette settelte — `expected '' to be 'rotate(240deg)'`,
exakt die Signatur, die eine Cap-0-Mutation reproduziert. Die fünf
10-ms-Init-Loops in `main.test.ts` laufen jetzt über den zentralen
Helper `waitForInitCondition` (Cap 5000, bricht bei erfüllter Bedingung
ab); die drei 450-ms-Engine-Polls bleiben unverändert bei 200. Dazu
zwei PWA-Tests für die bisher ungedeckte catch-Zeile: `prompt()` und
`userChoice` ablehnend → Warnung, Button weg, Prompt verbraucht
(Mutation ohne catch: beide rot). `pwa.ts` jetzt 100 % Statements.
Keine Produktionsänderung, kein SW-Bump nötig.

Gemessen: Unit 1092/1092 (64 Files), E2E 44/44, Coverage 99,1 %/91,4 %,
main.js unverändert 25.456 B gzip.

### Invariante Guards entfernt, defensive dokumentiert (2026-12-08, Cleanup)

Vier per Konstruktion unerreichbare Guards entfernt: die doppelte
Touch-Längenprüfung in `_onTouchMove` (Map-Größe ist am Eingang bereits
geprüft), den `!best`-Guard in `_moveFocusByArrow` (`HEX_DIRECTIONS`
ist eine nicht-leere Konstante, alle Scores endlich — `best` wird mit
dem ersten Eintrag initialisiert), den `!entry`-Guard in
`pickBookMove` (`getBookMoves` liefert null oder ein nicht-leeres
Array) und den null-Zweig in `coordToString` (einziger Caller
`formatMove` kehrt ohne Ziel vorher zurück; Signatur verengt). Bewusst
behalten und hier dokumentiert: die beiden `!defender`-Guards in
`game.ts`/`rps-puzzle.ts` (Occupied-Map-Kohärenz ist eine
funktionsübergreifende Invariante, der Guard kostet nichts), das
`!moveStr` in `opening-book.ts` (Schutz vor korrupten Spieldaten),
der Label-Fallback „?" im RPS-Puzzle und der `!added`-Break als
Terminationsschutz des Generators. SW-Cache v12.

Gemessen: Unit 1092/1092 (64 Files), E2E 44/44, Coverage 99,2 %/91,5 %
(ai-core-Suchzweige streuen läuferabhängig um ±1–2 Branches),
main.js 25.457 B gzip.

### Matt-Puzzle-Brett: Tastatur und echte Mausklicks verdrahtet (2026-12-08, Bugfix)

Das Matt-Puzzle-Brett war das einzige Brett ohne
`onCellClick`-Verdrahtung: Tastatur (Enter/Leertaste auf fokussierter
Zelle) tat nichts, und echte Mausklicks liefen über einen
DOM-closest-Handler, der Figuren per `data-piece-id` suchte — Figuren
rendern aber mit `pointer-events:none`, sodass echte Klicks auf der
Zelle darunter landen und der erste Klick aufs Zugstück als Falscher
Zug zählte (der synthetische dispatchEvent-E2E-Test maskierte beides).
Jetzt ist `activatePuzzleHex` der einzige Aktivierungspfad (pointerdown
und Enter via `onCellClick`, wie auf Haupt- und RPS-Brett): erwartete
Figur wählen, Verteidiger auf dem Zielhex als Capture-Klick, leeres Hex
als Zugversuch. Der Click-Listener ist entfernt. Die E2E spielt jetzt
Zug 2 per Tastatur und Zug 3 (Matt) mit echten Mausklicks bis zum
Gelöst-Screen; Mutation ohne den Umbau: Tastatur-Strecke rot.
SW-Cache v13.

Gemessen: Unit 1092/1092 (64 Files), E2E 44/44, Coverage unverändert
99,2 %/91,5 %, main.js 25.343 B gzip.

### Toter Razor-Zweig entfernt, Futility/Probcut getestet (2026-12-08, Cleanup+Tests)

Die Razoring-Reduktion in `minimax` war per Konstruktion
unerreichbar: Ihre Margen (300/500 auf Tiefe 1/2) liegen über
Futilitys (150/300) bei jeder anwendbaren Tiefe, und Futility steht in
derselben Loop-Iteration davor und prunt dieselben ruhigen Züge
komplett weg — die Razor-Bedingung konnte nie feuern (Mutation
`razorReduction = 0` läuft identisch durch). Entfernt samt
`RAZOR_MARGINS`; die Suchformeln verlieren den Term, das Verhalten ist
unverändert. Stattdessen sind jetzt die beiden lebenden Schienen
getestet: Futility (Alpha über static+Marge prunt alle ruhigen Züge:
fail-soft −Infinity, nur der Root-TT-Store) und Probcut (statische
Eval 150 über Beta bestätigt die erste Capture-Probe bei exakt Beta
ohne Vollsuche). Beide per Mutation als diskriminierend verifiziert
(ohne Futility endlicher Score, ohne Probcut ≠ Beta). SW-Cache v14.

Gemessen: Unit 1094/1094 (64 Files), E2E 44/44, Coverage
99,4 %/91,8 %, main.js unverändert 25.343 B gzip.

### Daily-Puzzle-E2E: Lösen + Streak verdrahtet getestet (2026-12-08, Tests)

Der Tagespuzzle-Fluss (Menü → Tagespuzzle → Lösung spielen → Streak)
hatte keine E2E-Abdeckung — nur der Generate-Fluss war getestet, die
Streak-Verdrahtung in `showPuzzleResult` gar nicht. Die neue Spec
repliziert die deterministische Tagesauswahl aus `puzzle.ts` (FNV-1a
über das ISO-Datum + Wochentag-Tier), spielt die komplette
Lösungslinie per Tastatur und assertet danach die GELÖST-Markierung
und „Tages-Serie: 1" im Menü. Mutation (Streak-Aufruf aus): Test fällt
am GELÖST-Assert. Keine Produktionsänderung, kein SW-Bump nötig.

Gemessen: Unit 1094/1094 (64 Files), E2E 45/45, Coverage unverändert
99,4 %/91,8 %, main.js unverändert 25.343 B gzip.

### ai-core-Restbranchen: invariante Guards raus, Timeouts getestet (2026-12-08, Cleanup+Tests)

Sechs per Konstruktion unerreichbare Guards/Zweige in ai-core entfernt,
verhaltensidentisch: der `!action`-Guard in minimax (das Array kommt
von getAllActions, das nie undefined pusht), der SEE-Counter-Break
(beide Checks lesen denselben `getSeeValue(attacker.type)` — alle
gültigen Typen > 0), die beiden Ordering-Fallbacks (quickSee eines
Angriffs ist nie 0: `(victimVal − attackerVal/10)·100` trifft mit den
SEE-Tabellenwerten nie 0, Disadvantage −10000), der
`!otherFaction`-Guard in evaluateBoard (bei 2 lebenden Fraktionen
existiert immer ein Gegner) sowie `!king` in getCheckEscapeType
(isKingdomCheck läuft voran und impliziert den lebenden König) und die
toten Enden in kingmakerTerm (distinkte Fraktionen ⇒ immer
advantage/disadvantage). Erreichbare Timeout-Pfade jetzt getestet:
minimaxAdversarial mit abgelaufener Deadline fällt fail-soft auf
{timeout, −Infinity, null} zurück; iterativeDeepeningAdversarial mit
abgelaufenem Budget liefert die Fallback-Action unberührt (0
TT-Stores) — beide per Mutation diskriminierend (ohne Propagation
endlicher Score; mit 60-s-Budget Depth-1-Best statt Fallback).
Bewusst verbleibend dokumentiert: LMR-Re-Search-Pfadstrafe (braucht
präparierte Umkehrungs-Stellung), die wanduhr-abhängigen
iterativeDeepening-Breaks (welcher feuert, ist Timing-Sache) und der
stille Dev-Pfad buildOpeningBook (0 Einträge gegen die aktuelle
Game-Implementierung; Produktion nutzt das kompilierte Buch).
SW-Cache v15.

Gemessen: Unit 1096/1096 (64 Files), E2E 45/45, Coverage
99,7 %/92,5 %, main.js unverändert 25.343 B gzip.

### Iterative-Deepening-Deadline-Breaks getestet (2026-12-08, Tests)

Die beiden Loop-Top-Deadline-Breaks (iterativeDeepening und seine
Adversarial-Variante) waren die letzten ungedeckten
Statement-Zeilen in ai-core neben der LMR-Pfadstrafe und dem
Dev-Book-Build. Jetzt deterministisch getestet statt auf
Wanduhr-Timing zu hoffen: Gezähltes Date.now-Mock (Start normal,
Loop-Top-Check Zukunft) — vor dem Check gibt es exakt zwei
Date.now-Aufrufe, der Break feuert vor Tiefe 1, die
Fallback-Action kommt unberührt zurück und nodesSearched bleibt 0.
Mutation (Break entfernt): Der Hard-Ceiling-Timeout ersetzt ihn mit
identischem Rückgabewert — erst nodesSearched (1 statt 0) macht den
Unterschied sichtbar; beide Tests fallen mit der Mutation. Übrig als
dokumentierte Restlücken: die LMR-Pfadstrafe (Stellung, in der der
Umkehrzug nach Abzug vorne bleibt, ist geometrisch kaum zu bauen)
und der Timeout-Else-Break in iterativeDeepening (wanduhr-abhängig,
welcher Break feuert). Keine Produktionsänderung, kein SW-Bump nötig.

Gemessen: Unit 1098/1098 (64 Files), E2E 45/45, Coverage
99,8 %/92,5 %, main.js unverändert 25.343 B gzip.

### Lazy-Book-Build-Guard gefixt (2026-12-08, Bugfix)

`calculateBestMove` prüfte `game.constructor.init` — eine statische
Property, die es nie gibt (`init` ist eine Prototyp-Methode): Der
Lazy-Build der Hardcoded-Dev-Linien war in jeder Umgebung tot, die
Zeile entsprechend ungedeckt. (Eine frühere Probe meldete „0
Einträge" — das war dieser Guard, nicht der Build selbst; direkt
aufgerufen produziert `buildOpeningBook` 30 Positionen.) Fix:
Instanz-Check (`game.init`) plus Leer-Prüfung — die Dev-Linien bauen
nur noch, wenn kein kompiliertes Buch geladen ist, sodass das
gemessene Produktionsverhalten (kompiliertes Buch via
`pickBookMove`) unverändert bleibt; im Worker (serialisiertes Spiel
ohne init) wird weiterhin übersprungen. Neue isolierte Testdatei
(frische Modulregistry, `_bookBuilt=false`) assertet den
Erstaufruf-Pfad: legale Action zurück, `OPENING_BOOK` von 0 auf >0
gefüllt — vor dem Fix war genau diese Assertion rot. SW-Cache v16.

Gemessen: Unit 1099/1099 (65 Files), E2E 45/45, Coverage
99,8 %/92,6 %, main.js 25.344 B gzip.

### Coverage-Restbestand final klassifiziert (2026-12-08, Doku)

Die frische Vollmessung zeigt repo-weit exakt 6 ungedeckte
Statements: die LMR-Re-Search-Pfadstrafe in ai-core (Zeile 2150) plus
die fünf defensiven Guards der vorherigen Runde (game/rps
!defender, opening-book !moveStr, RPS-Label-Fallback,
!added-Break). Zur LMR-Zeile ist die Spur jetzt erschöpft
dokumentiert: Instrumentierte Brute-Force über alle Hexes
(Gegnerdame nur vom Umkehr-Hex schlagbar, übrige Angriffsfelder
blockiert) fand genau einen statisch validen Kandidaten (W=−3,1 mit
12 Blockern); in der Root-Suche kollabiert dessen reduzierter Score
auf −Infinity (TT-/Fenster-Interaktion der vorangehenden Züge),
sodass der Re-Search dort nie feuert — und eine frühere präparierte
Stellung traf die Zeile zwar, der Umkehrzug war nach Abzug aber
nicht Root-best (Gleichstand vor Abzug), sodass die Zeile von außen
unbeobachtbar bleibt. Die Schwester-Abzüge in der normalen Suche
sind getestet; die Zeile bleibt bewusst als dokumentierte Lücke
stehen, statt einen Schein-Test zu schreiben, der die Mutation
nicht sieht. Generator-Skripte (gen-puzzles/validate-puzzles) gegen
den aktuellen Stand verifiziert: Pool 151/151 valide, Generator
produziert reproduzierbar (Zwei-Spiele-Rauchtest). README-
Bundlewerte auf die gemessenen Chunk-Größen korrigiert (main
25,3 KB, ai-core 7,9 KB, ai-worker 0,8 KB, puzzle 4,4 KB).

Gemessen: Unit 1100/1100 (65 Files), E2E 45/45, Coverage
99,8 %/92,6 %, main.js unverändert 25.344 B gzip.

### IterativeDeepening-Timeout-Break getestet (2026-12-08, Tests)

Der Timeout-Else-Break in iterativeDeepening (die letzte ungedeckte
Zeile in ai-core neben der LMR-Pfadstrafe) ist jetzt
deterministisch getestet statt wanduhr-abhängig: Gezähltes
Date.now-Mock — Aufruf 2 ist der Loop-Top-Check (Normalzeit, kein
Break), Aufruf 3 der Hard-Ceiling-Check im Depth-1-minimax-Root
(Zukunftszeit → Timeout-Rückgabe) — der Else-Break hält die
Fallback-Action, nodesSearched bleibt 1 und die Call-Zahl exakt 3.
Mutation (Else-Break entfernt): Die Schleife läuft in den
Depth-2-Loop-Top-Check (Call 4) — der Test fällt über die
Call-Anzahl, obwohl die zurückgegebene Action identisch bleibt.
Übrig als dokumentierte Lücke bleibt nur die LMR-Pfadstrafe im
Re-Search (eine Stellung, in der der Umkehrzug nach Abzug vorne
bleibt, ist geometrisch kaum zu bauen — Brute-Force über alle
ausgelieferten Puzzle-Stellungen fand keinen root-best-relevanten
Treffer). Keine Produktionsänderung, kein SW-Bump nötig.

Gemessen: Unit 1100/1100 (65 Files), E2E 45/45, Coverage
99,8 %/92,6 %, main.js unverändert 25.344 B gzip.

### i18n Stufe 1: Sprachschalter für statische UI-Texte (2026-12-08, Feature)

Neuer Sprachschalter (Einstellungen → Sprache, Deutsch/English,
persistent in `trischach-language`): Alle statischen Texte der
index.html — Hauptbuttons, Replay-Leiste, Settings-Dialog inkl. Tabs,
Optionen und Eröffnungsbuch-Panel — plus title/aria-label der
Hauptbedienelemente, Dokumenttitel und html-lang wechseln mit.
Dynamische, zur Laufzeit erzeugte Texte (Toasts, Menüs, Tutorial,
Analyse, Status- und Zugtexte, Labels mit verschachtelten Inputs)
bleiben in Stufe 1 deutsch; sie per Schlüssel-Wörterbuch
nachzuziehen ist der nächste Schritt. Die Wörterbücher leben in
`js/i18n.ts` (by-id); ein Vollständigkeits-Test pinnt jeden Eintrag
gegen index.html, und die E2E prüft Umschalten plus Persistenz beim
Start (Mutation ohne die Anfangs-Anwendung: Startup-Test rot).
SW-Cache v17.

Gemessen: Unit 1105/1105 (66 Files), E2E 47/47, Coverage
99,8 %/92,7 %, main.js 27.910 B gzip (Wörterbücher im Main-Chunk).

### i18n Stufe 2: dynamische Kerntexte zweisprachig (2026-12-08, Feature)

Die häufigsten Laufzeit-Texte laufen jetzt über den zentralen
`t()`-Helfer aus i18n.ts (Sprachzustand via `setUiLanguage`, beim
Umschalten und Start gesetzt): Auto-Battle-Button (alle Setzstellen
über `autoBattleButtonText`), KI-Tiefe-Label, Zuganzeige +
Fraktionsnamen (Fraktions-Header in den Panels statisch mitgezogen),
Gewinner-Text, KI-denkt-Status, Tastatur-Hilfe-Toast,
Puzzle-Hinweis und Statistik-Label. Beim Umschalten refreshen
`refreshDynamicLanguageTexts` + `updateUI` die Anzeige sofort.
Bewusst weiter deutsch bleiben Coach-Nachrichten,
Combat-Overlay-Sätze, Menüs/Toasts im Übrigen, Tutorial,
Analyse-Texte und alle Labels mit verschachtelten Inputs (Stufe 3).
Zwei Init-Fallen aus der Stufe-1-Verdrahtung mitgefunden und
behoben: textContent-No-op-Zuweisungen überspringen (happy-dom setzt
sonst die Select-Auswahl zurück) und das Tiefe-Label aus der
Engine-Tiefe statt aus loadSettings speisen (sonst zeigt es den
persistierten Wert, bevor applySettings die Engine gesetzt hat).
Mutation (setUiLanguage im Change-Handler entfernt): dynamische
E2E-Asserts rot, statische bleiben grün. SW-Cache v18.

Gemessen: Unit 1106/1106 (66 Files), E2E 47/47, Coverage
99,8 %/92,7 %, main.js 28.444 B gzip.

### i18n Stufe 3: Coach- und Combat-Texte zweisprachig (2026-12-08, Feature)

Coach-Nachrichten (coach.ts) und das Combat-Overlay (main.ts) laufen
jetzt über `t()` aus i18n.ts: Coach-Zeilen (Schach-Warnung, Zielwahl
mit RPS-Zählung, keine Züge, Umwandlung, Zuganzeige), RPS-Tooltips
(describeRps/rpsCaptureTitle), Combat-Ergebniszeilen (besiegt/wehrt
ab, Eliminierung, Matt, Patt, Schach, Gewinner), Nachteils-Confirm
und Ungültiges-Feld-Feedback. Beim Umschalten refreshen
`refreshDynamicLanguageTexts` + `updateUI` die Anzeige (Coach-Strip
inklusive). Weiter deutsch bleiben Menüs/Toasts im Übrigen,
Tutorial- und Analyse-Texte (Stufe 4). Nebenbei ein latenter Crash
behoben, den der neue Combat-Test aufdeckte: `applyRpsHexTitles`
rief `coachApi()` ohne Lade-Guard — ein Klick vor dem Lazy-Load der
Coach-Chunks warf; jetzt kehrt die Funktion nach dem Coord-Reset
zurück, wenn das Modul noch nicht da ist. Mutation
(setUiLanguage im Change-Handler entfernt): dynamische E2E-Asserts
rot, statische bleiben grün. SW-Cache v19.

Gemessen: Unit 1109/1109 (66 Files), E2E 47/47, Coverage
99,8 %/92,7 %, main.js 25.365 B gzip (i18n-Wörterbücher als
Shared-Chunk ausgelagert, +4.247 B separat).

### i18n Stufe 4: Menüs, Tutorial, Puzzles, Analyse zweisprachig (2026-12-10, Feature)

Alle übrigen Laufzeit-Texte laufen über `t()` aus i18n.ts: Statistik,
Feedback-Formular, Danke-Seite und GitHub-Entwurf (game-feedback.ts),
Puzzle-Menü, Puzzle-Liste, Matt-Puzzle und Ergebnis, RPS-Taktik inklusive
Begründungen (rps-puzzle.ts), Tutorial (tutorial.ts), Analyse-Panel und
RPS-Erklärung (analysis.ts), Lern- und Eröffnungsbuch-Meldungen samt
Datumsformat (`uiLocale()`), Kontextmenü, Umwandlung, Zugliste,
Replay-Zähler und die Kopieren-Rückmeldung. Statische Reste ohne id
(Untertitel, „Am Zug:“, die drei „schlägt …“-Hinweise, Gruppen-Labels
Spiel/Datei/Modi und ihre aria-labels, Umwandlungs-Dialog) haben ids und
Einträge in den Static-Wörterbüchern. Die Screenreader-Beschriftung der
Felder (board.ts) speichert Fraktion und Figur statt fertigen Text;
`refreshCellLabels()` schreibt sie beim Sprachwechsel neu. Helfer:
`pieceName`, `factionName`, `difficultyName`, `uiLocale`.

**Nachweis:** `scripts/i18n-sweep.mjs` startet die App auf Englisch,
öffnet 25 Ansichten (Tutorial, Figurwahl, Kontextmenü, Statistik,
Feedback, Puzzles, RPS-Taktik, alle Einstellungs-Tabs, Analyse,
Automatik) und listet sichtbare deutsche Texte und Attribute: vorher
191, jetzt 0. Neuer Unit-Test `tests/i18n-stage4.test.ts`: gleiche
Platzhalter in de/en, jeder literale `t("…")`-Schlüssel in js/ existiert
(Mutation `puzzleHint` → `puzzleHnt`: Test rot), Helfer, Tutorial,
Feedback-Entwurf, Analyse und Brett-Labels auf Englisch. Zwei neue
E2E-Fälle in `language.spec.ts` (Stufe-4-Texte auf Englisch, Rückweg
nach Deutsch). Die Wortlaut-Tests in `settings-labels`/`control-labels`
prüfen die deutschen Texte jetzt im Wörterbuch statt im Quelltext von
main.ts.

Nebenbei: Der Feedback-Entwurf trug fest `version: "1.9.1"` ein, jetzt
aus `package.json`. Das Kontextmenü zeigte interne Namen
(`pawn (fire)`). SW-Cache v20.

Gemessen (Node 24): Unit 1116/1116 (67 Files), E2E 49/49, Coverage
99,85 %/92,84 %. **Kosten:** Start-JS 46.972 → 50.709 B gzip
(+3,7 KB). Die Wörterbücher hängen jetzt am Brett-Chunk (board.ts
importiert i18n.ts), und die Texte von Tutorial und Puzzles, die vorher
in Lazy-Chunks lagen, stehen in der gemeinsamen Tabelle. main.js selbst
24.016 B gzip.
