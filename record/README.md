# Record

Zwei Modi für 150 Songs. Der Kartenmodus lädt die Spotify-Hörprobe zur Nummer 001–150. Die Lösung bleibt bis zum Aufdecken verborgen.

## GitHub Pages

Die Dateien liegen direkt im Stammverzeichnis. In Settings → Pages „Deploy from a branch“ wählen, danach main und /(root). Der QR-Code muss auf die veröffentlichte Pages-URL zeigen.

## Zu zweit

Ein Gerät erstellt einen Raum und teilt den Code oder Link. Wer dran ist, zieht die verdeckte Karte in die eigene Zeitreihe (oder tippt auf ein Plus) und deckt sie auf. Zehn richtig eingeordnete Karten gewinnen, sobald beide gleich oft dran waren. Die Startkarte zählt nicht. Bei Gleichstand geht es weiter.

PeerJS Cloud vermittelt die Verbindung, danach sprechen beide Geräte direkt miteinander. Das erste Gerät verwaltet Spielstand, Songstart und Chat. Beides liegt nur im Sitzungsspeicher der beiden Browser. Kurzes Wechseln der App oder Neuladen ist möglich, die Geräte verbinden sich selbst wieder. „Menü“ beendet die Partie. Manche Netzwerke blockieren WebRTC. Spotify kann die Verfügbarkeit der Hörproben ändern.

## Entwicklung

Record.tsx (Seiten, Verbindung, Regeln), Board.tsx (Spielfeld, Ton, Chat), songs.json und fotos.json (Foto je Kartennummer) sind die Quellen für app.js. Nach Änderungen die Versionsnummer hinter app.js und style.css in index.html erhöhen. Die gebaute Version ist direkt spielbar. Zum Neubauen in einem Arbeitsverzeichnis mit React 19, React DOM 19 und esbuild die folgenden Befehle verwenden.

```sh
npm install --no-save react@19 react-dom@19 esbuild
npx esbuild Record.tsx --bundle --minify --outfile=app.js --define:process.env.NODE_ENV='"production"'
```

Die statische Seite verwendet PeerJS 1.5.5, React, React DOM, Oswald, Fraunces, Jost und DM Mono. Lizenztexte liegen im Projekt.
