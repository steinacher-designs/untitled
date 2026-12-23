# Record

Zwei Modi für 150 Songs. Der Kartenmodus lädt die Spotify-Hörprobe zur Nummer 001–150. Die Lösung bleibt bis zum Aufdecken verborgen.

## GitHub Pages

Die Dateien liegen direkt im Stammverzeichnis. In Settings → Pages „Deploy from a branch“ wählen, danach main und /(root). Der QR-Code muss auf die veröffentlichte Pages-URL zeigen.

## Zu zweit

Ein Gerät erstellt einen Raum und teilt den Code oder Link. Auf dem anderen Gerät beitreten. Kurzes Wechseln der App oder Neuladen ist möglich, die Geräte verbinden sich selbst wieder. „Menü“ beendet die Partie. PeerJS Cloud vermittelt die Verbindung. Das erste Gerät verwaltet den Spielstand im Arbeitsspeicher. Manche Netzwerke blockieren WebRTC. Für Hörproben ist Internet erforderlich. Spotify kann die Verfügbarkeit ändern.

## Entwicklung

Record.tsx und songs.json sind die Quellen für app.js. Die gebaute Version ist direkt spielbar. Zum Neubauen in einem Arbeitsverzeichnis mit React 19, React DOM 19 und esbuild die folgenden Befehle verwenden.

```sh
npm install --no-save react@19 react-dom@19 esbuild
npx esbuild Record.tsx --bundle --minify --outfile=app.js --define:process.env.NODE_ENV='"production"'
```

Die statische Seite verwendet PeerJS 1.5.5, React, React DOM, Oswald und Fraunces. Lizenztexte liegen im Projekt.
