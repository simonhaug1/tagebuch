# Tagwerk

[Tagwerk öffnen](https://simonhaug1.github.io/tagebuch/) · Die installierbare App liegt vollständig in `docs/`.

## Lokal starten

Im Projektordner ausführen und anschließend http://127.0.0.1:8175/ öffnen.

```powershell
python -m http.server 8175 --bind 127.0.0.1 --directory docs
```

Unter Fokus auf „Offline verfügbar“ warten. Dort die Installation starten, wenn der Browser sie anbietet.

## GitHub Pages

Im gewünschten Repository den Ordner docs veröffentlichen. Als Pages-Quelle den Branch mit der App und den Ordner /docs wählen. Die App verwendet relative Pfade. Für Updates die Versionsnummer in docs/sw.js erhöhen und alle offenen App-Fenster nach dem Laden der neuen Version schließen.

## Daten

Einträge bleiben im lokalen Browserprofil. Andere Adressen, Ports und Geräte haben getrennte Daten. Es gibt keine Cloud-Sicherung und keine zusätzliche Verschlüsselung. Die Mockup-Daten werden nicht importiert. Nur mit „Tag speichern“ bestätigte Einträge bleiben nach dem Neuladen erhalten.
