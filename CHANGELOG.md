# Changelog – Weingüter & Weingenuss

Alle wichtigen Änderungen an dieser Open Data App werden in dieser Datei dokumentiert.

Das Format basiert auf [Keep a Changelog](https://keepachangelog.com/de/1.0.0/) und diese App folgt [Semantic Versioning](https://semver.org/lang/de/).

## 1.0.15 - 2026-12-01
- FIX: DZT-Umkreissuche setzt `con:limit 10000` und teilt Kreise ab 10.000 Geo-Objekten über `con:totalHits` räumlich in `envelope`-Teilflächen auf. Um die 8-KiB-Relay-GET-Grenze und 504-Timeouts durch kartesische `OPTIONAL`-Joins zu vermeiden, lädt die App zweistufig: zuerst IDs und Koordinaten je Teilfläche (global im Kreis gefiltert, nach Entfernung sortiert und auf höchstens 300 begrenzt), danach alle Details und Bild-/Datenrechte in `UNION`-Paketen bis 7.200 Zeichen Relay-URL (gemessen 01.12.2026 für Vaihingen/Enz: 25 km 121 Orte in 3,9 s, 50 km 266 in 11,3 s, 100 km 300 von 388 in 23,5 s).
- FIX: Katalog-Untertitel, `kpiKontext1` und Limit-Hinweis behaupten keine „Alle“- oder „Gesamtzahl“-Vollständigkeit mehr.

## 1.0.14 - 2026-11-03
- DOCS: Alte Store-Screenshots unter `docs/screenshots/archive/2026-10-13/` entfernt; sie bleiben über den Git-Tag `archive/screenshots-2026-10-13` abrufbar.

## 1.0.13 - 2026-10-27
- DOCS: Store-Katalogtext ohne Instanz-Platzhalter: Links mit Platzhalterziel erscheinen dort als Text, weil die Katalogseite keine Instanz kennt und Platzhalter nicht auflöst (Live-Befund 27.10.2026). „Über diese App“ in der App bleibt unverändert.

## 1.0.12 - 2026-10-15
- FIX: Kopfzeile bei 360 px ohne Überlauf (Template): Logo- und Burger-Spalte passen sich der Breite an, das Menü-Symbol ragt nicht mehr über den rechten Rand. Keine Änderung an App-Code oder Konfiguration.

## 1.0.11 - 2026-10-15
- DOCS: Neue Store-Screenshots: je drei Desktop- (1440 × 1000) und Mobile-Aufnahmen (390 × 844) der aktuellen App, aufgenommen auf der Dev-Instanz. Ersetzt den bisherigen Satz mit synthetischen Demodaten durch Aufnahmen mit echten DZT-Daten; bisherige Bilder nach `docs/screenshots/archive/2026-10-13/` verschoben, `assets/SCREENSHOTS.md` und README angepasst. Keine Änderung an App-Code oder Konfiguration.

## 1.0.10 - 2026-10-14
- DOCS: Datenschutzerklärung (Paket und lokale Config) mit verbindlichem Bibliotheken-Baustein und einheitlicher Liste der kontaktierten Drittanbieter (Kartenkacheln, Bildanbieter, Nominatim) versehen; README-Liste angeglichen; Markdown-Reste `**…**` in der lokalen Config behoben. Keine Änderung an der App-Logik.

## 1.0.9 - 2026-10-13
- FIX: Standard-Fehleranzeige gibt präzisere Tipps: ein „Failed to fetch“ ohne Proxy-Kontext erhält einen Netzwerk-Hinweis statt `proxyAktiv`; der 404-Hinweis gilt nur noch für echte HTTP-404-Antworten und nennt den lokal fehlenden Proxy/Relay statt pauschal „Datensatz auf dem Portal nicht gefunden“.

## 1.0.8 - 2026-10-13
- FIX: Fehler beim Laden zeigen die Portfolio-Standardfehleranzeige (`renderOdasFehler`, Variante A) mit der konfigurierten SPARQL-Quelle statt einer eigenen Fehlerbox.
- FIX: Wer die Startseite während des Ladens verlässt, verwirft die unterbrochene Ladung; ein späterer Ladefehler überschreibt die Unterseite nicht mehr, eine bereits erzeugte Karte wird freigegeben. Die fertig geladene Instanz bleibt für die schnelle Rückkehr erhalten.
- CHORE: Ladecache des Gemeindeverzeichnisses als dokumentierter Lazy-Singleton aufgeteilt; Verhalten unverändert.

## 1.0.7 - 2026-10-12
- UI: Burger-Menü und Sekundärnavigation verwenden konsistente Burgunderrot-/Wein-Akzente einschließlich Hover, Tastaturfokus und gedrückter Zustände.
- UI: Betroffene Burger-/Menübuttons haben mindestens 44px große Bedienflächen; native Menüanimation und reduzierte Bewegung bleiben erhalten.
- TEST: Echte Chrome-DevTools-Prüfung der Navigation auf Desktop und Mobile.
- DOC: Mobile-Arbeiten abgeschlossen; sechs aktuelle synthetische Storebilder und Bildnachweise für den Lieferstand 1.0.7 aktualisiert, Runtime unverändert.

## 1.0.6 - 2026-10-09
- FIX: Burger-Menü verwendet die native Bootstrap-Transition statt einer abrupt anlaufenden eigenen Kurve; reduzierte Bewegung wird nicht mehr durch `!important` überschrieben.
- TEST: Opt-in-Browserregression für native Menütransition und reduzierte Bewegung ergänzt.

## 1.0.5 - 2026-10-08
- DOC: Screenshot-Metadaten um drei aktuelle Desktop- und drei Mobile-Screenshots ergänzt; kein Laufzeitverhalten geändert.

## 1.0.4 - 2026-10-08
- FIX: Optionalen Branding-CSS-Dateilink im Paket und lokalen Konfigurationsspiegel standardmäßig leer lassen; der relative Paketpfad blockierte das Speichern im URL-Feld des ODAS-Editors.
- TEST: Regression für nicht speicherbare relative CSS-Dateilink-Vorbelegungen ergänzt.

## 1.0.3 - 2026-10-08
- FIX: Kein Demo-Fallback nach produktiven DZT-Fehlern; lokale synthetische Fixtures sind sichtbar gekennzeichnet und unter `/app/` erreichbar.
- FIX: Fehlende Quelle, ungültige Antwort und nicht auflösbarer Ort werden nicht als gültiges Ergebnis oder Ersatzregion behandelt.
- FIX: Objektbezogene Daten- und Bildnachweise durch den SPARQL-, Normalisierungs- und Darstellungsweg erhalten; Urheber und Rechteinhaber bleiben getrennte Rollen.
- FIX: Verschachtelte Beschreibungstexte gelesen und die generierte Abfrage verlustfrei für die GET-Längengrenze des Relays verkürzt (HTTP-414-Regression).
- FIX: Mobiler Demo-/Fehlerhinweis verdeckt nicht mehr die Kennzahlen.
- FIX: Alle geladenen Weinorte im Katalog erreichbar; Tastaturbedienung, Sprachwahl und Schale-4-Felder verdrahtet.
- TEST: Tests führen die produktive Runtime statt Funktionskopien aus; Regressionen für Fehler- und Rechtepfade ergänzt.
- DOC: Datenmodell, README, Datenschutz, richtige Store-Screenshots und Lizenznachweise synchronisiert; eigener Code unter MIT.
- BUILD: Ungenutztes Chart.js entfernt; eigenständiges `make test` und frische ZIPs einschließlich Lizenztext.

## 1.0.2 - 2026-10-02
- ENH: Verwendete ODAS-Dienste in `odas-services` deklariert.

## 1.0.1 - 2026-09-29

### Behoben
- **XSS über Inline-JavaScript geschlossen (Audit F-149):**
  - POI-IDs werden nicht mehr in `onclick`-Attributen eingesetzt; stattdessen HTML-escapade `data-sw-action`-/`data-sw-poi-id`-Attribute mit delegiertem Klick-Handler (`registerSwActionHandler`).
- **Nur http(s)-Linkziele in Detail-Schnellkontakten (Audit-Fix, Portfolio-Muster `safeHttpUrl`):**
  - `poi.url` und `poi.hasMenu` werden vor der `href`-Verwendung auf `http(s)` validiert; ungültige Werte erscheinen als Text statt als klickbarer Link (`javascript:`-/`data:`-Schemata sind damit als Linkziel ausgeschlossen).
- **Kopier-Button „In Zwischenablage kopieren" repariert (Audit F-150):**
  - Nutzt `data-sw-copy` statt `JSON.stringify` im `onclick`-Attribut; das Attribut brach zuvor an den JSON-Anführungszeichen (Syntaxfehler „Unexpected end of input", nichts wurde kopiert).
  - Neue Regressionstests: `tests/test_xss_regression.js`.

## [1.0.0] - 2026-09-24

### Hinzugefügt
- **Initiale Erstellung der Open Data App „Weingüter & Weingenuss“ (`oda-weingueter`):**
  - Dedizierte DZT Knowledge Graph SPARQL-Abfrage für `https://schema.org/Winery`.
  - Intelligente Klassifikations-Engine für Winzererlebnisse: *Weingüter*, *Vinotheken*, *Besen- & Straußwirtschaften*, *Weinstuben* sowie *Weinproben/Führungen*.
  - Cockpit mit 4-KPI-Kacheln (Schale 4): Gesamtanzahl, Winzer, Besenwirtschaften, Vinotheken.
  - 6 Filter-Pills mit dynamischen Live-Zählern und farbcodierten Weinthemen.
  - Detail-Modal mit Schnellkontakt (Telefon, Website, Speise-/Weinkarte) und externer Routenführung.
  - Vollbild-Katalogmodus (Fotogalerie) mit Zoom- und Direktabsprung auf die Karte.
  - Randlose Leaflet-Karte mit Markerclustering und Vektor-SVG-Pins in Burgunder- und Naturtönen.
  - Normgerechtes ODAS SVG-Icon mit Trauben, Weinblatt und stilisiertem Weinglas.
  - Lokales Datenfixture `assets/demo-weingueter.json` mit 12 authentischen Einträgen aus TouBiz und DZT.
  - Vollständige Suite automatisierter Tests für Metadaten, Fixture, Geocoding und Klassifikationslogik.
