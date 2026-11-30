Die Wahlkneipe bringt ein wenig Spielspaß in die starre Politik. Inspiriert von klassischen Arcade Automaten, lädt die Wahlkneipe dazu ein, die bunten Knöpfe zu drücken und so den aktuellen Wahl-O-Maten zu bedienen. Oft entstehen hier kleine Diskussionen zwischen Menschen aller Generationen. Diese sind aber auch schnell wieder vorbei, wenn der Knopf gedrückt wird und die nächste Frage erscheint. Am Ende erhält man ein individuelles Cocktailrezept auf Basis der eigenen Wahlentscheidungen.

Wie schmeckt deine Meinung?

## Optionale Portfolio-Anbindung

Der normale Automatenbetrieb bleibt unverändert: `npm start`, Tastatur/Knöpfe und
Electron-Bondrucker verwenden weiterhin den vorhandenen Ablauf.

Nur wenn die Webseite als iframe mit `?portfolio=1` geladen wird, aktiviert
[portfolio-bridge.js](./portfolio-bridge.js) eine zusätzliche Schnittstelle:

- Protokoll: `wahlkneipe:portfolio:v1`; Verbindung über `connect` / `ready`.
- Nur der tatsächliche Elternframe auf `https://cheriseba.github.io` oder einem
  lokalen HTTP-Loopback-Ursprung darf Befehle senden. Weitere eigene Domains
  müssen ausdrücklich in `allowedOrigin` ergänzt werden.
- `input` mit `command` (`ja`, `neutral`, `nein`, `back`, `important`, `info`, `help`)
  und `phase` (`down`, `up`) bildet die vorhandene Tastaturbedienung ab.
- Es ist nur eine Bridge-Taste gleichzeitig gedrückt; `release`, Fokusverlust
  und das Verlassen der Seite lösen gehaltene Tasten. System-Tastenkombinationen
  werden nicht als eigene Remote-Befehle angeboten.
- In dieser aktiven Verbindung gehen die tatsächlich erzeugten Bonabschnitte
  als `receipts` an das Portfolio. Die Original-Druckgestaltung wird für
  80-mm-Vorschauen verwendet; Bilder/Schriften und die vollständige Höhe werden
  berücksichtigt. Auch Abbruchbons bleiben erhalten.
- Ohne aktive Portfolio-Verbindung bleibt der vorhandene Druckerpfad erhalten.
  Die Bridge ersetzt weder `receiptPrinter` noch Electron-Preload, IPC oder
  Druckkonfiguration und speichert keine zusätzlichen Antworten.

Die Klasse `portfolio-embedded` aktiviert ausschließlich im eingebetteten Spiel
ein kompakteres Versionsmenü mit dauerhaft sichtbarer Menüsteuerung. Die
Fragenlinie wird innerhalb der tatsächlichen Inhaltsbreite bemessen, damit Info
und Gewichtung nicht über den rechten Rand hinauslaufen. Eine etwas größere
Frageschrift gleicht den höheren Portfolio-Blickausschnitt mit sichtbarem
Automatenschriftzug aus; die eigenständige Ansicht bleibt unverändert. Digitale Bons übernehmen
zusätzlich die originalen `@font-face`-Definitionen mit absoluten Schrift-URLs;
die vorhandene Bradley-Hand-Datei wird entsprechend ihrem WOFF-Format geladen.

Die zwei Wahlkarten auf dem ersten Bildschirm bleiben kompakt, statt wie die
vollständige Versionsauswahl die gesamte verfügbare Menühöhe auszufüllen.
`portfolioBridge.answerAccepted()` meldet nach einer angenommenen Quizantwort
`type: "answer"` an das verbundene Portfolio. Dort wird der kurze Klick abgespielt.
Menübedienung und blockierte Antworten senden dieses Signal nicht.
Ohne aktive Einbettung bleibt der Aufruf ohne Wirkung; Geräteklänge und Druckablauf
des eigenständigen Spiels werden nicht ersetzt.

Die Dateien `portfolio-bridge.js`, `index.html`, `style.css` und `script.js` gemeinsam auf
GitHub Pages veröffentlichen. Bridge-Prüfungen ohne zusätzliche Abhängigkeiten:

```sh
node --test portfolio-bridge.test.js
```

Die Wahlkneipe schafft etwas, das in unserer Gesellschaft immer seltener wird. Egal wo sie steht, sie bringt die Menschen miteinander ins Gespräch. Viele haben Angst, über Politik zu diskutieren. Man könnte etwas Falsches sagen und ausgeschlossen werden oder aus Unwissenheit ins Stottern geraten. Durch den spielerischen Impuls werden all diese Ängste erst einmal beiseite gelegt und die Menschen gehen offen auf die Wahlkneipe zu.
Ob es aus der einfachen Lust heraus ist, einen Spielautomaten zu bedienen, zu erfahren, welcher Cocktail am Ende bei ihnen herauskommt oder wirklich aus Interesse am Wahl-O-Maten ist am Anfang irrelevant. Egal aus welchem Interesse - einmal am Automaten angekommen, ist es politisch. Und plötzlich ist es auch nicht mehr beängstigend. Die Starthilfe die die Wahlkneipe gibt ist der Grundstein für Auseinandersetzung. Und Auseinandersetzung miteinander ist der Grundstein für eine funktionierende Demokratie.
