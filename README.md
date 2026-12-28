# Tagwerk

[**Tagebuch öffnen**](https://simonhaug1.github.io/tagebuch/)

Tagwerk ist ein persönliches Tagebuch für Stimmung, Ernährung und Verdauung. Du entscheidest, welche Fragen du jeden Tag beantworten möchtest. In der Auswertung kannst du nach Mustern zwischen Lebensmitteln und Beschwerden suchen.

Die App läuft im Browser, lässt sich als Progressive Web App (PWA) installieren und funktioniert auch offline. Du brauchst kein Konto.

## Dein erster Eintrag

1. Wähle unter **Einstellungen → Fokus ändern** deine Schwerpunkte aus. Neben Stimmung, Ernährung und Verdauung stehen Schlaf, Bewegung und Stress zur Auswahl.
2. Öffne **Eintrag** und gehe mit **Weiter** durch die Fragen. Über **Tag nachtragen** unter **Eintrag** oder **Verlauf** siehst du fehlende Einträge der vergangenen sieben Tage. Für ältere Tage wählst du das Datum selbst aus. Bereits gespeicherte Tage öffnen sich zunächst als Übersicht.
3. Ergänze bei Bedarf eine Notiz und tippe auf **Tag speichern**. Im **Verlauf** kannst du gespeicherte Tage ansehen, bearbeiten oder löschen.

## Stimmung, Schlaf und Verdauung

- **Stimmung** — Bewerte den Tag mit einem von fünf Smileys. Ergänze Gefühle, Aktivitäten, Ereignisse oder Freitext. „Eigene Angabe“ legt einen Begriff für die Schnellauswahl an und wählt ihn sofort aus. Unter **Einstellungen → Stimmung · Schnellauswahl** kannst du Begriffe hinzufügen, ändern und löschen. Frühere Einträge behalten ihren Wortlaut.
- **Schlaf** — Halte Schlafqualität und morgendliche Erholung getrennt fest. Die üblichen Schlafzeiten für Wochentage und Wochenenden kannst du bei der Einrichtung oder unter **Einstellungen → Fokus ändern** hinterlegen. Der Aufwachtag bestimmt den Vorschlag. Übernimm ihn bei Bedarf oder trage abweichende Zeiten ein.
- **Verdauung** — Wähle „Keine Beschwerden“ oder gib an, welche Beschwerden aufgetreten sind.

Unter **Verlauf → Auswertung → Stimmung** kannst du durch Wochen, Monate und Jahre blättern. Das Jahresdiagramm zeigt Monatsmittelwerte. Tage ohne Bewertung gehen nicht in den Durchschnitt ein. Im farbigen Kalender öffnet ein Tipp den jeweiligen Tag. Die Auswertung zählt Gefühle und zeigt je Aktivität, wie viele bewertete Tage „Gut“ oder „Sehr gut“ waren.

## Ernährung und Verdauung vergleichen

Wähle unter **Verlauf → Auswertung** ein Lebensmittel und eine Beobachtung zur Verdauung, zum Beispiel **Milchprodukte** und **Blähungen**. Die beiden Ringe zeigen, an welchem Anteil der Tage du Blähungen angegeben hast.

| Gruppe | Welche Tage zählen? |
| --- | --- |
| **Mit** | Du hast Milchprodukte ausgewählt. |
| **Ohne** | Du hast andere Lebensmittel ausgewählt und Milchprodukte nicht angekreuzt. |

Tagwerk berücksichtigt die letzten **14 Tage** einschließlich heute. Nur Tage mit Angaben zu Lebensmitteln und Verdauung zählen. Wenn du keine Beschwerden hattest, wähle **Keine Beschwerden**. Eine leere Auswahl lässt den Tag aus dem Vergleich heraus.

Die Auswertung vergleicht Angaben vom selben Tag. Sie kann Hinweise auf Muster geben, aber keine Unverträglichkeit nachweisen.

## Installieren und offline nutzen

Öffne [Tagwerk](https://simonhaug1.github.io/tagebuch/) zunächst mit Internetverbindung. Sobald unter **Einstellungen** die Meldung **Offline-Funktion · Bereit** erscheint, kannst du die App auch ohne Netz öffnen.

- **Android und Desktop** — Wähle unter **Einstellungen** die Schaltfläche **Tagwerk installieren**, falls dein Browser sie anbietet. Alternativ findest du die Installation je nach Browser im Menü.
- **iPhone und iPad** — Öffne die App in Safari und wähle **Teilen → Zum Home-Bildschirm**.

## Einstellungen

Unter **Eintragsoptionen** kannst du für Ernährung, Verdauung, Schlaf, Bewegung, Stress und Essensmenge eigene Antworten hinzufügen. Wähle zum Beispiel **Ernährung**, gib „Haferflocken“ ein und tippe auf **Hinzufügen**. Entferne das Häkchen, um eine Option für neue Einträge auszublenden. Bereits gespeicherte Antworten bleiben erhalten. Eigene Lebensmittel und Beschwerden stehen auch in der Auswertung zur Auswahl.

- **Darstellung** — Wähle Dunkel, Hell oder System. Im Systemmodus folgt die App der Darstellung deines Geräts.
- **Daten & Backup** — Wähle JSON zur Wiederherstellung oder CSV zur Auswertung in Excel. Die abschaltbare monatliche Erinnerung bezieht sich auf den Start des JSON-Exports. Prüfe anschließend, ob die Datei gespeichert wurde. Speichere deine Einträge und Einstellungen als unverschlüsselte JSON-Datei an einem sicheren Ort. Beim Wiederherstellen ersetzt die Datei nach Bestätigung alle vorhandenen Einträge und Einstellungen. Die Wiederherstellung ist auch bei der ersten Einrichtung verfügbar.
- **App** — Hier siehst du die Versionsnummer und den Offline-Status. Wähle „Nach Updates suchen“. Speichere offene Einträge vor dem Neustart. Wenn eine neue Version bereitsteht, kannst du sie direkt installieren.

## Wo bleiben meine Daten?

Tagwerk speichert deine Einträge und Schwerpunkte im lokalen Browserspeicher (`localStorage`). Die App überträgt deine Einträge weder an GitHub noch an einen eigenen Server. Sie synchronisiert sie auch nicht zwischen Geräten oder Browserprofilen.

**Wenn du die Websitedaten löschst, gehen deine Einträge verloren.** Es gibt keine automatische Sicherung und keine zusätzliche Verschlüsselung durch die App. Wer Zugriff auf dein Browserprofil hat, kann die Einträge lesen.

## Lokal entwickeln

Die App besteht aus HTML, CSS und JavaScript. Ein Build-Schritt ist nicht erforderlich. Starte mit Python 3 im Stammverzeichnis des Projekts einen lokalen Webserver.

```sh
python -m http.server 8175 --bind 127.0.0.1 --directory docs
```

Öffne anschließend [die lokale App](http://127.0.0.1:8175/). Die lokale und die veröffentlichte Version verwenden getrennte Datenspeicher.

### Veröffentlichung

GitHub Pages veröffentlicht den Ordner [`docs/`](docs/) aus dem Branch `main`. Bei Änderungen an der App erhöhe die Cache-Version in [`docs/version.js`](docs/version.js). Ergänze neue Dateien, die offline verfügbar sein sollen, in der Liste `files`.

Lade die veröffentlichte App einmal online, schließe alle offenen Tagwerk-Fenster und -Tabs und öffne die App erneut, damit der neue Service Worker übernehmen kann.
