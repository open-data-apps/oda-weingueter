/*
 * Weingüter & Weingenuss – App-Logik (DZT Knowledge Graph)
 *
 * Full-Page Map & Modern Glassmorphism UI
 *  - 100vw × 100vh Edge-to-Edge Canvas
 *  - Schwebende Header-Glassbar mit Schnellsuche, Umschaltern und Burger-Menü
 *  - Interaktive Filter-Pills mit Live-Zählern (Familie, Indoor, Outdoor, Kostenlos)
 *  - Einklappbarer Seiten-Drawer links mit Karten-Synchronisation
 *  - Zuschaltbarer Vollbild-Katalog-Modus (3-Spalten-Fotogitter)
 *  - Leaflet.markercluster mit präzisen, zentrierten SVG-Drop-Pins
 *  - Diskrete Schwebepille für Schale-4-Methodik, Lizenzen & Rechtliches
 *
 * Datenzugriff:
 *  - Im ODAS-Livebetrieb ausschließlich über den internen Store-Relay:
 *    GET <appPath>/dzt?path=ts/v1/kg/sparql?query=...
 *  - Lokale synthetische Demo-Fixture wird ausschließlich auf localhost geladen.
 */

let swInstanzZaehler = 0;
const swInstances = new Map();

/**
 * Lifecycle-Hook der ODAS-Base: Wird beim Verlassen der Seite aufgerufen.
 */
function onPageLeave(page) {
  if (typeof window.__swActiveLightboxCleanup === "function") {
    window.__swActiveLightboxCleanup();
  }
  document.body.classList.remove("sw-app-fullscreen");

  // Alle aktiven Bootstrap Modals sauber schliessen
  try {
    document.querySelectorAll(".modal.show").forEach((modalEl) => {
      if (window.bootstrap && window.bootstrap.Modal) {
        const inst = window.bootstrap.Modal.getInstance(modalEl);
        if (inst) inst.hide();
      }
    });
  } catch (err) {
    console.warn("Fehler beim Schließen aktiver Modals:", err);
  }

  // Backdrops und Klassen restlos aufräumen
  document.querySelectorAll(".modal-backdrop, .offcanvas-backdrop").forEach((b) => b.remove());
  document.body.classList.remove("modal-open");
  document.body.style.removeProperty("overflow");
  document.body.style.removeProperty("padding-right");

  // Unterbrochene Ladungen verwerfen und ihre Karte freigeben; nur die fertig
  // geladene, gecachte Instanz behält Wrapper und Karte für die Rückkehr.
  swInstances.forEach((state) => {
    if (state === window.__swCachedState) return;
    state.disposed = true;
    if (state.map) {
      try { state.map.remove(); } catch (_) {}
    }
    state.map = null;
  });

  // Startseiten-Wrapper detachen und im globalen Cache für die blitzschnelle Rückkehr aufbewahren
  const mainContent = document.getElementById("main-content");
  if (mainContent) {
    const wrapper = mainContent.querySelector(".sw-fullscreen-wrapper");
    if (wrapper) {
      window.__swCachedAppWrapper = wrapper;
      wrapper.remove();
    }
  }
}

/**
 * Stellt sicher, dass das Bootstrap-Offcanvas-Menü global als direktes Kind von document.body
 * eingehängt ist (verhindert CSS-Transform-Stacking-Context-Probleme auf Sekundärseiten)
 */
function ensureGlobalOffcanvasSetup() {
  if (typeof document === "undefined" || !document.getElementById) return;
  const offcanvasNav = document.getElementById("offcanvasNavbar");
  if (offcanvasNav && offcanvasNav.parentElement !== document.body) {
    document.body.appendChild(offcanvasNav);
  }
}

/**
 * Hook der ODAS-Base: Eigenes Template für Sekundärseiten (Beschreibung, Kontakt, Impressum, Datenschutz)
 */
function renderPageOverride(page) {
  if (page === "startseite") return null;

  // Offcanvas an document.body und QR-Code Menüpunkt sicherstellen
  ensureGlobalOffcanvasSetup();
  setTimeout(() => ensureQrNavMenuItem(), 0);

  const titles = {
    beschreibung: "Über diese App & Methodik",
    kontakt: "Kontakt & Ansprechpartner",
    impressum: "Impressum",
    datenschutz: "Datenschutzerklärung"
  };

  const svgIcons = {
    beschreibung: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    kontakt: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>',
    impressum: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 7h10"/><path d="M7 12h10"/><path d="M7 17h6"/></svg>',
    datenschutz: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>'
  };

  const title = titles[page] || "Information";
  const icon = svgIcons[page] || svgIcons.beschreibung;

  let rawContent = "";
  if (typeof configData !== "undefined" && configData && configData[page]) {
    rawContent = configData[page];
  } else {
    rawContent = "Informationen für diese Seite sind derzeit nicht verfügbar.";
  }

  const formattedContent = Array.isArray(rawContent)
    ? (typeof normalizeMultilineValue === "function" ? normalizeMultilineValue(rawContent) : rawContent.join("<br>"))
    : rawContent;

  return `
    <div class="sw-secondary-wrapper">
      <div class="sw-secondary-card" id="secondarySites">
        <div class="sw-secondary-nav-bar">
          <a href="#startseite" class="sw-secondary-back-link" title="Zurück zur Kartenansicht">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
            <span>Zurück zur Karte</span>
          </a>
          <div class="sw-secondary-badge">DZT &bull; ODAS</div>
        </div>
        <div class="sw-secondary-header">
          <span class="sw-secondary-icon">${icon}</span>
          <h2 class="sw-secondary-title">${title}</h2>
        </div>
        <div class="sw-secondary-body">
          ${formattedContent}
        </div>
      </div>
    </div>
  `;
}

// ===========================================================================
// 3-Stufen Geocoding Engine
// ===========================================================================
let GEMEINDEN_LOOKUP = null;

function getOdasAssetPath(fileName) {
  const pathname = String(window.location.pathname || "/");
  const appDirectory = pathname.replace(/\/index\.html$/i, "").replace(/\/+$/, "");
  const appIsSiblingOfAssets = appDirectory.split("/").pop() === "app";
  return `${appIsSiblingOfAssets ? "../" : ""}assets/${fileName}`;
}

function validCoordinates(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

// Gemeinsamer, unveränderlicher Ladecache für alle Instanzen (Lazy-Singleton):
// nur nach erfolgreichem Laden belegt; Fehlschläge werden nicht gecacht.
async function loadGemeindenLookup(fetchFn) {
  if (GEMEINDEN_LOOKUP) return GEMEINDEN_LOOKUP;
  const geladen = await ladeGemeindenVerzeichnis(fetchFn);
  if (!geladen) return {};
  GEMEINDEN_LOOKUP = geladen;
  return GEMEINDEN_LOOKUP;
}

async function ladeGemeindenVerzeichnis(fetchFn) {
  const effectiveFetch = fetchFn || (typeof fetch !== "undefined" ? fetch : null);
  if (!effectiveFetch) return null;
  try {
    const resp = await effectiveFetch(getOdasAssetPath("gemeinden.json"));
    if (!resp || !resp.ok) return null;
    const data = await resp.json();
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    return data;
  } catch (_) {
    return null;
  }
}

async function resolveCoordinates(ort, configdata = {}, fetchFn = null) {
  const rawLat = configdata.latitude == null ? "" : String(configdata.latitude).trim();
  const rawLng = configdata.longitude == null ? "" : String(configdata.longitude).trim();
  const hasLat = rawLat !== "";
  const hasLng = rawLng !== "";
  if (hasLat !== hasLng) {
    throw new Error("Latitude und Longitude müssen gemeinsam konfiguriert werden.");
  }
  if (hasLat && hasLng) {
    const cfgLat = Number(rawLat);
    const cfgLng = Number(rawLng);
    if (!validCoordinates(cfgLat, cfgLng)) {
      throw new Error("Die konfigurierten Koordinaten sind ungültig oder außerhalb des erlaubten Bereichs.");
    }
    return { lat: cfgLat, lng: cfgLng, source: "config" };
  }

  const cleanOrt = String(ort || "").trim().toLocaleLowerCase("de-DE");
  if (!cleanOrt) {
    throw new Error("Bitte konfigurieren Sie einen Ort oder ein vollständiges Koordinatenpaar.");
  }

  const cacheKey = `sw_geo_v2_${cleanOrt}`;
  try {
    if (typeof sessionStorage !== "undefined") {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && validCoordinates(parsed.lat, parsed.lng)) {
          return { lat: parsed.lat, lng: parsed.lng, source: parsed.source || "offline" };
        }
      }
    }
  } catch (_) {}

  const lookup = await loadGemeindenLookup(fetchFn);
  const coords = lookup && lookup[cleanOrt];
  if (Array.isArray(coords) && validCoordinates(Number(coords[0]), Number(coords[1]))) {
    const result = { lat: Number(coords[0]), lng: Number(coords[1]), source: "offline" };
    try {
      if (typeof sessionStorage !== "undefined") sessionStorage.setItem(cacheKey, JSON.stringify(result));
    } catch (_) {}
    return result;
  }

  const effectiveFetch = fetchFn || (typeof fetch !== "undefined" ? fetch : null);
  if (effectiveFetch) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&city=${encodeURIComponent(cleanOrt)}&country=Germany&limit=1`;
      const resp = await effectiveFetch(url, { headers: { "Accept": "application/json" } });
      if (resp && resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data) && data.length > 0) {
          const lat = Number(data[0] && data[0].lat);
          const lng = Number(data[0] && data[0].lon);
          if (validCoordinates(lat, lng)) {
            const result = { lat, lng, source: "nominatim" };
            try {
              if (typeof sessionStorage !== "undefined") sessionStorage.setItem(cacheKey, JSON.stringify(result));
            } catch (_) {}
            return result;
          }
        }
      }
    } catch (err) {
      console.warn("Geocoding-Abruf fehlgeschlagen:", err);
    }
  }

  throw new Error(`Der Standort „${String(ort).trim()}“ konnte nicht aufgelöst werden. Bitte Ort oder Koordinaten in der Instanz-Konfiguration prüfen.`);
}

function normalizeRadiusKm(value) {
  const radius = Number(value);
  return [5, 10, 25, 50, 100].includes(radius) ? radius : 25;
}

function getConfiguredRadiusKm(configdata = {}) {
  return normalizeRadiusKm(configdata.radiusKm);
}

if (typeof window !== "undefined") {
  window.resolveCoordinates = resolveCoordinates;
}
if (typeof globalThis !== "undefined") {
  globalThis.resolveCoordinates = resolveCoordinates;
}

// F-149/F-150: Delegierter Klick-Handler statt Inline-JavaScript mit Datenwerten.
// POI-IDs und Rohdaten-JSON liegen HTML-escapad in data-Attributen; der Browser
// dekodiert sie beim dataset-Zugriff zurück in den Originalwert, ohne dass ein
// JavaScript-Kontext mit untrusted Daten entsteht.
function registerSwCopyHandler() {
  if (window.__swCopyHandlerInstalled) return;
  window.__swCopyHandlerInstalled = true;
  document.addEventListener("click", (event) => {
    const el = event.target instanceof Element ? event.target.closest("[data-sw-copy]") : null;
    if (!el) return;
    const text = el.dataset.swCopy || "";
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => { el.textContent = "Kopiert!"; }).catch(() => {});
    }
  });
}

function registerSwActionHandler(root, state) {
  registerSwCopyHandler();
  if (typeof root.__swActionCleanup === "function") root.__swActionCleanup();
  const handleSwActions = (event) => {
    const el = event.target instanceof Element ? event.target.closest("[data-sw-action]") : null;
    if (!el) return;
    const poiId = el.dataset.swPoiId || "";
    if (el.dataset.swAction === "open-detail") openDetailModal(state, poiId);
    else if (el.dataset.swAction === "focus-poi") focusPoiOnMap(state, poiId);
  };
  const handleSwActionKeys = (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const card = event.target instanceof Element
      ? event.target.closest(".sw-catalog-card[data-sw-action], .sw-clean-card[data-sw-action]")
      : null;
    if (!card || event.target !== card) return;
    event.preventDefault();
    const poiId = card.dataset.swPoiId || "";
    if (card.dataset.swAction === "open-detail") openDetailModal(state, poiId);
    else if (card.dataset.swAction === "focus-poi") focusPoiOnMap(state, poiId);
  };
  root.addEventListener("click", handleSwActions);
  root.addEventListener("keydown", handleSwActionKeys);
  root.__swActionCleanup = () => {
    root.removeEventListener("click", handleSwActions);
    root.removeEventListener("keydown", handleSwActionKeys);
    root.__swActionCleanup = null;
  };
}

/**
 * Hauptfunktion der ODAS-Anwendung
 */
async function app(configdata = {}, enclosingHtmlDivElement) {
  const root = enclosingHtmlDivElement;

  // 1. Cache-Prüfung: Falls Startseite in dieser Browsersitzung bereits geladen wurde
  if (window.__swCachedAppWrapper && window.__swCachedState && !window.__swCachedState.disposed) {
    root.innerHTML = "";
    root.appendChild(window.__swCachedAppWrapper);
    document.body.classList.add("sw-app-fullscreen");

    const offcanvasNav = document.getElementById("offcanvasNavbar");
    if (offcanvasNav && offcanvasNav.parentElement !== document.body) {
      document.body.appendChild(offcanvasNav);
    }

    if (window.__swCachedState.map) {
      setTimeout(() => {
        try {
          window.__swCachedState.map.invalidateSize();
        } catch (_) {}
      }, 50);
    }
    ensureQrNavMenuItem(window.__swCachedState);
    registerSwActionHandler(root, window.__swCachedState);
    return "";
  }

  let coords;
  try {
    coords = await resolveCoordinates(configdata.ort, configdata);
  } catch (error) {
    renderCoordinateError(root, error);
    return "";
  }

  const uid = "sw_" + ++swInstanzZaehler;

  // Viewport Fullscreen Lock für Startseite aktivieren
  document.body.classList.add("sw-app-fullscreen");

  // Bootstrap Offcanvas-Menü aus ausgeblendetem Header an document.body umhängen
  const offcanvasNav = document.getElementById("offcanvasNavbar");
  if (offcanvasNav && offcanvasNav.parentElement !== document.body) {
    document.body.appendChild(offcanvasNav);
  }
  ensureQrNavMenuItem();

  // Vorherige Instanz im selben DOM-Container bereinigen
  const prev = swInstances.get(root);
  if (prev) {
    prev.disposed = true;
    if (prev.map) {
      try { prev.map.remove(); } catch (_) {}
      prev.map = null;
    }
  }

  // Instanz-Zustand
  const state = {
    uid,
    root,
    config: configdata,
    disposed: false,
    appendedModals: [],
    ort: String(configdata.ort || "").trim() || "Ausgewählter Standort",
    lat: coords.lat,
    lng: coords.lng,
    coordSource: coords.source,
    umkreis: getConfiguredRadiusKm(configdata),
    standardSprache: String(configdata.standardSprache || "de").trim().toLowerCase() === "en" ? "en" : "de",
    standardFilter: String(configdata.standardFilter || "alle").trim(),
    allPois: [],
    filteredPois: [],
    markerMap: new Map(),
    map: null,
    clusterGroup: null,
    centerMarker: null,
    drawerCollapsed: false,
    catalogMode: false,
    page: 0,
    pageSize: 10,
    sortBy: "dist_asc",
    filters: {
      search: "",
      wineType: "alle" // alle | weingut | vinothek | besen | weinstube | probe
    }
  };

  swInstances.set(root, state);

  // Standard-Filter anwenden
  const stdF = state.standardFilter;
  if (["weingut", "vinothek", "besen", "weinstube", "probe"].includes(stdF)) {
    state.filters.wineType = stdF;
  }

  // Delegierte Detail-/Fokus-Aktionen registrieren (keine Inline-JS-Senken)
  registerSwActionHandler(root, state);

  // Initiales Layout rendern (Ladezustand)
  renderInitialLayout(state);

  try {
    // Leaflet & Markercluster Skripte & Styles sicherstellen
    await ensureLeafletAndClusterLoaded();

    // Daten abrufen (DZT Relay oder Fallback-Fixture)
    const rawPois = await loadDztData(state);
    if (state.disposed) return;
    state.sourceLimitReached = !state.demoMode && rawPois.length >= 300;
    updateSourceNotice(state);

    // Normalisieren & nach Distanz sortieren
    state.allPois = rawPois
      .map((p) => normalizeDztPoi(p, state.lat, state.lng, state.standardSprache))
      .filter((p) => p && (p.distanceKm == null || p.distanceKm <= state.umkreis));
    state.allPois.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));

    // Karte initialisieren
    await initLeafletMap(state);

    // Filter anwenden & UI befüllen
    applyFilters(state);
    updateFilterCounts(state);
    updateMapMarkers(state);
    renderDrawerList(state);
    hideLoadingOverlay(state);
    ensureQrNavMenuItem(state);

    // Im globalen Cache für sofortigen Rücksprung sichern
    window.__swCachedState = state;
    window.__swCachedAppWrapper = state.root.querySelector(".sw-fullscreen-wrapper");
    return "";
  } catch (error) {
    if (state.disposed) return "";
    hideLoadingOverlay(state);
    console.error("Fehler beim Laden der Weinorte:", error);
    renderErrorMessage(state, error.message);
    return "";
  }
}

function hideLoadingOverlay(state) {
  const u = state.uid;
  const overlay = state.root.querySelector(`#${u}-loading-overlay`);
  if (!overlay) return;
  overlay.classList.add("sw-fade-out");
  setTimeout(() => {
    if (overlay && overlay.parentNode) {
      overlay.style.display = "none";
    }
  }, 400);
}

// ===========================================================================
// Vendor Loader für Leaflet & Markercluster
// ===========================================================================

function markiereGeladen(el) {
  if (el && el.dataset) el.dataset.geladen = "ja";
}

function istGeladen(el) {
  return !!(el && el.dataset && el.dataset.geladen === "ja");
}

function loadStylesheetOnce(id, href) {
  const vorhanden = document.getElementById(id);
  if (vorhanden) {
    if (istGeladen(vorhanden)) return Promise.resolve();
    if (vorhanden.dataset && vorhanden.dataset.fehlgeschlagen === "ja") {
      vorhanden.parentNode && vorhanden.parentNode.removeChild(vorhanden);
    } else {
      return new Promise((resolve, reject) => {
        vorhanden.addEventListener("load", () => { markiereGeladen(vorhanden); resolve(); }, { once: true });
        vorhanden.addEventListener("error", () => reject(new Error(`Stylesheet konnte nicht geladen werden: ${href}`)), { once: true });
      });
    }
  }
  return new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = href;
    link.onload = () => {
      markiereGeladen(link);
      resolve();
    };
    link.onerror = () => {
      if (link.dataset) link.dataset.fehlgeschlagen = "ja";
      reject(new Error(`Stylesheet konnte nicht geladen werden: ${href}`));
    };
    document.head.appendChild(link);
  });
}

function loadScriptOnce(id, src, readyCheck) {
  if (readyCheck && readyCheck()) return Promise.resolve();
  const vorhanden = document.getElementById(id);
  if (vorhanden) {
    if (istGeladen(vorhanden)) return Promise.resolve();
    if (vorhanden.dataset && vorhanden.dataset.fehlgeschlagen === "ja") {
      vorhanden.parentNode && vorhanden.parentNode.removeChild(vorhanden);
    } else {
      return new Promise((resolve, reject) => {
        vorhanden.addEventListener("load", () => { markiereGeladen(vorhanden); resolve(); }, { once: true });
        vorhanden.addEventListener("error", () => {
          if (vorhanden.dataset) vorhanden.dataset.fehlgeschlagen = "ja";
          reject(new Error(`Skript konnte nicht geladen werden: ${src}`));
        }, { once: true });
      });
    }
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.id = id;
    script.src = src;
    script.onload = () => {
      markiereGeladen(script);
      resolve();
    };
    script.onerror = () => {
      if (script.dataset) script.dataset.fehlgeschlagen = "ja";
      reject(new Error(`Skript konnte nicht geladen werden: ${src}`));
    };
    document.head.appendChild(script);
  });
}

async function ensureLeafletAndClusterLoaded() {
  // 1. Leaflet Stylesheet und JS laden
  await Promise.all([
    loadStylesheetOnce("leaflet-css", "vendor/leaflet/leaflet.css"),
    loadScriptOnce("leaflet-js", "vendor/leaflet/leaflet.js", () => typeof window.L !== "undefined")
  ]);

  // 2. MarkerCluster Stylesheet und JS laden
  await Promise.all([
    loadStylesheetOnce("leaflet-markercluster-css", "vendor/markercluster/MarkerCluster.css"),
    loadStylesheetOnce("leaflet-markercluster-default-css", "vendor/markercluster/MarkerCluster.Default.css"),
    loadScriptOnce("leaflet-markercluster-js", "vendor/markercluster/leaflet.markercluster.js", () => typeof window.L !== "undefined" && typeof window.L.markerClusterGroup === "function")
  ]);

  // 3. QR-Code Generator vorab laden
  ensureQrCodeLoaded().catch(() => {});
}

function ensureQrCodeLoaded() {
  const basePath = getOdasAppBasePath();
  const qrSrc = basePath ? `${basePath}/vendor/qrcode/qrcode.min.js` : "vendor/qrcode/qrcode.min.js";
  return loadScriptOnce("qrcode-js", qrSrc, () => typeof window.qrcode === "function");
}

// ===========================================================================
// DZT-Relay & Datenabruf (SPARQL ts/v1/kg/sparql)
// ===========================================================================

const DZT_SPARQL_ENDPOINT = "https://proxy.opendatagermany.io/api/ts/v1/kg/sparql";

function getOdasApiUrl(configdata, name) {
  const liste = Array.isArray(configdata && configdata.apiurls) ? configdata.apiurls : [];
  const treffer = liste.find((eintrag) => eintrag && eintrag.name === name);
  return String((treffer && treffer.url) || "").trim();
}

function normalizePreferredLanguage(value) {
  return String(value || "de").trim().toLowerCase() === "en" ? "en" : "de";
}

function wgHaversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildWgGeoQuery(lat, lng, radiusKm, box = null) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!validCoordinates(numLat, numLng)) throw new Error("Für die DZT-Abfrage sind gültige Standortkoordinaten erforderlich.");
  const radius = normalizeRadiusKm(radiusKm);
  const circle = {
    geo_shape: {
      geometry: {
        shape: { type: "circle", radius: `${radius}km`, coordinates: [numLng, numLat] },
        relation: "intersects"
      }
    }
  };
  const query = box
    ? {
        bool: {
          filter: [
            circle,
            {
              geo_shape: {
                geometry: {
                  shape: {
                    type: "envelope",
                    coordinates: [
                      [Number(box.west.toFixed(4)), Number(box.north.toFixed(4))],
                      [Number(box.east.toFixed(4)), Number(box.south.toFixed(4))]
                    ]
                  },
                  relation: "intersects"
                }
              }
            }
          ]
        }
      }
    : circle;
  return JSON.stringify({ query });
}

function compactWgSparqlQuery(readableQuery) {
  const whereIdx = readableQuery.indexOf("WHERE");
  const head = whereIdx >= 0 ? readableQuery.slice(0, whereIdx) : readableQuery;
  const resultNames = new Set([
    "?s",
    ...Array.from(head.matchAll(/\?([A-Za-z]\w*)/g), (match) => `?${match[1]}`)
  ]);
  const internalNames = new Map();
  return readableQuery.split(/("(?:\\.|[^"\\])*"|<https?:\/\/[^>]*>)/g).map((part, index) => (index % 2 ? part : part
    .replace(/\?[A-Za-z]\w*/g, (name) => {
      if (resultNames.has(name)) return name;
      if (!internalNames.has(name)) internalNames.set(name, `?v${internalNames.size.toString(36)}`);
      return internalNames.get(name);
    })
    .replace(/\s+/g, " ").replace(/\s*([{}();,.=])\s*/g, "$1").replace(/\s+\?/g, "?").trim()
  )).join("");
}

function buildWgRelayUrl(endpointPath, readableQuery) {
  const query = compactWgSparqlQuery(readableQuery);
  const path = `${endpointPath}?query=${encodeURIComponent(query)}`;
  return `${getOdasAppBasePath()}/dzt?path=${encodeURIComponent(path)}`;
}

async function fetchWgSparql(endpointPath, readableQuery) {
  const relayUrl = buildWgRelayUrl(endpointPath, readableQuery);
  const response = await fetch(relayUrl, { headers: { "Accept": "application/sparql-results+json" } });

  if (response.status === 401 || response.status === 403) {
    throw new Error("Der Zugang zum DZT Knowledge Graph wurde abgelehnt (API-Key im Store prüfen).");
  }
  if (response.status === 429) {
    throw new Error("Das Abfragelimit der DZT-Schnittstelle wurde erreicht. Bitte versuchen Sie es später erneut.");
  }
  if (!response.ok) {
    throw new Error(`DZT-Schnittstelle antwortet mit Status HTTP ${response.status}`);
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    throw new Error(`Die DZT-Schnittstelle liefert kein gültiges JSON: ${error.message}`);
  }
  if (!data || !data.results || !Array.isArray(data.results.bindings)) {
    throw new Error("Die DZT-Schnittstelle liefert eine unerwartete JSON-Antwortstruktur; erwartet wird results.bindings.");
  }
  return data.results.bindings;
}

/* Der DZT-Connector liefert ohne con:limit wechselnde Teilmengen und kappt bei
 * con:limit 10000 hart bei 10.000 Geo-Objekten. Kreise >= 10.000 Geo-Objekte werden
 * deshalb vorab in Teilflächen aufgeteilt (Muster oda-veranstaltungskalender). */
async function planWgGeoQueries(endpointPath, lat, lng, radiusKm) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  const radius = normalizeRadiusKm(radiusKm);
  const winkel = radius / 6371;
  const latDelta = (winkel * 180 / Math.PI) * 1.01;
  const lonDelta = (Math.asin(Math.min(1, Math.sin(winkel) / Math.cos(numLat * Math.PI / 180))) * 180 / Math.PI) * 1.01;
  const umkreisBox = {
    west: numLng - lonDelta,
    east: numLng + lonDelta,
    south: numLat - latDelta,
    north: numLat + latDelta
  };

  const teile = async (box, tiefe) => {
    const geoQuery = buildWgGeoQuery(numLat, numLng, radius, box);
    const query = `PREFIX inst: <http://www.ontotext.com/connectors/elasticsearch/instance#>
PREFIX con: <http://www.ontotext.com/connectors/elasticsearch#>
SELECT ?wgGeoTotal WHERE {
  ?search a inst:dzt-geo-shapes ;
    con:query ${JSON.stringify(geoQuery)} ;
    con:limit 1 ;
    con:totalHits ?wgGeoTotal .
}`;
    const bindings = await fetchWgSparql(endpointPath, query);
    const wert = bindings[0] && bindings[0].wgGeoTotal;
    const total = wert && String(wert.value).trim() !== "" ? Number(wert.value) : NaN;
    if (!Number.isSafeInteger(total) || total < 0) {
      throw new Error("Die DZT-Schnittstelle liefert eine unerwartete Geo-Trefferzahl.");
    }
    if (total === 0) return [];
    if (total < 10000) return [geoQuery];
    if (tiefe >= 8) {
      throw new Error("Die Geo-Abfrage kann diesen Umkreis nicht vollständig erfassen. Bitte einen kleineren Radius wählen.");
    }
    const bounds = box || umkreisBox;
    let a, b;
    if (tiefe % 2 === 0) {
      const mitte = (bounds.west + bounds.east) / 2;
      a = { ...bounds, east: mitte };
      b = { ...bounds, west: mitte };
    } else {
      const mitte = (bounds.south + bounds.north) / 2;
      a = { ...bounds, north: mitte };
      b = { ...bounds, south: mitte };
    }
    const first = await teile(a, tiefe + 1);
    const second = await teile(b, tiefe + 1);
    return first.concat(second);
  };

  return teile(null, 0);
}

// Stufe 1: Nur IDs und Koordinaten je Teilfläche (kein Kartesisches Produkt mit Bildern/Lizenzen).
function buildWineryGeoIdsQuery(lat, lng, radiusKm, geoQuery = null) {
  const geoShapeJson = geoQuery || buildWgGeoQuery(lat, lng, radiusKm);
  return `PREFIX inst: <http://www.ontotext.com/connectors/elasticsearch/instance#>
PREFIX con: <http://www.ontotext.com/connectors/elasticsearch#>
PREFIX schema: <https://schema.org/>

SELECT ?s (SAMPLE(?latVal) AS ?lat) (SAMPLE(?lngVal) AS ?lng) WHERE {
  { SELECT DISTINCT ?s WHERE {
    ?search a inst:dzt-geo-shapes ;
      con:query ${JSON.stringify(geoShapeJson)} ;
      con:limit 10000 ;
      con:entities ?s .
  } }
  ?s a schema:Winery ;
    schema:name ?nameVal .
  OPTIONAL {
    ?s schema:geo ?geo .
    ?geo schema:latitude ?latVal ; schema:longitude ?lngVal .
  }
}
GROUP BY ?s`;
}

function wgSparqlIri(value) {
  const text = String(value || "").trim();
  if (!text || /[<>\s"{}|\\^`]/.test(text)) {
    throw new Error("Die DZT-Schnittstelle liefert eine ungültige Objekt-IRI.");
  }
  return `<${text}>`;
}

// Stufe 2: Details je Paket über UNION laden (Muster oda-museums-landkarte), verhindert 504-Timeouts.
function buildWineryDetailsQuery(ids) {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new Error("Für die Detailabfrage wird mindestens eine Weingut-ID benötigt.");
  }
  const values = ids.map(wgSparqlIri).join(" ");
  return `PREFIX s: <https://schema.org/>
SELECT ?s ?name ?nameLang ?desc ?descLang ?lat ?lng ?street ?postal ?city ?free ?tel ?url ?hasMenu ?type ?publisher ?sdPublisher ?dataCredit ?dataCopyright ?dataLicense ?dataLicenseAuthor ?dataLicenseHolder ?img ?imgUrl ?imgLicense ?imgCredit ?imgCreator ?imgHolder ?imgCopyright ?imgSource WHERE {
  VALUES ?s { ${values} }
  { ?s s:name ?name BIND(LANG(?name) AS ?nameLang) }
  UNION { ?s s:description/s:text? ?desc FILTER(isLiteral(?desc)) BIND(LANG(?desc) AS ?descLang) }
  UNION { ?s a ?type }
  UNION { ?s s:geo ?g . ?g s:latitude ?lat ; s:longitude ?lng }
  UNION { ?s s:address ?a . OPTIONAL { ?a s:streetAddress ?street } OPTIONAL { ?a s:postalCode ?postal } OPTIONAL { ?a s:addressLocality ?city } }
  UNION { ?s s:telephone ?tel }
  UNION { ?s s:url ?url }
  UNION { ?s s:hasMenu ?hasMenu }
  UNION { ?s s:isAccessibleForFree ?free }
  UNION { ?s s:license ?dataLicense }
  UNION { ?s s:sdLicense ?dl . OPTIONAL { ?dl s:license ?dataLicense } OPTIONAL { ?dl s:author/s:name? ?dataLicenseAuthor FILTER(isLiteral(?dataLicenseAuthor)) } OPTIONAL { ?dl s:copyrightHolder/s:name? ?dataLicenseHolder FILTER(isLiteral(?dataLicenseHolder)) } }
  UNION { ?s s:publisher/s:name? ?publisher FILTER(isLiteral(?publisher)) }
  UNION { ?s s:sdPublisher/s:name? ?sdPublisher FILTER(isLiteral(?sdPublisher)) }
  UNION { ?s s:creditText ?dataCredit FILTER(isLiteral(?dataCredit)) }
  UNION { ?s s:copyrightNotice ?dataCopyright FILTER(isLiteral(?dataCopyright)) }
  UNION { ?s s:image ?img . ?img s:contentUrl ?imgUrl . OPTIONAL { ?img s:license ?imgLicense } OPTIONAL { ?img s:creditText ?imgCredit FILTER(isLiteral(?imgCredit)) } OPTIONAL { ?img s:creator/s:name? ?imgCreator FILTER(isLiteral(?imgCreator)) } OPTIONAL { ?img s:copyrightHolder/s:name? ?imgHolder FILTER(isLiteral(?imgHolder)) } OPTIONAL { ?img s:copyrightNotice ?imgCopyright FILTER(isLiteral(?imgCopyright)) } OPTIONAL { ?img s:url ?imgSource } }
}`;
}

function sparqlValue(binding, key, fallback = "") {
  const value = binding && binding[key] && binding[key].value;
  return value == null ? fallback : String(value);
}

function chooseWgLocalizedValue(entries, preferredLanguage = "de", fallback = "") {
  if (!entries || entries.length === 0) return fallback;
  const language = normalizePreferredLanguage(preferredLanguage);
  const byLang = (target) => entries.find((entry) => entry.language === target);
  const hit = byLang(language) || byLang("de") || byLang("") || entries[0];
  return hit ? hit.text : fallback;
}

function mergeWineryDetailBindings(orderedIds, bindings, preferredLanguage = "de") {
  const language = normalizePreferredLanguage(preferredLanguage);
  const byId = new Map();
  const ensureEntry = (id) => {
    if (!byId.has(id)) {
      byId.set(id, {
        id,
        names: [],
        descs: [],
        types: new Set(),
        lat: "",
        lng: "",
        street: "",
        postal: "",
        city: "",
        telephone: "",
        url: "",
        hasMenu: "",
        free: null,
        dataLicense: "",
        publishers: new Set(),
        sdPublishers: new Set(),
        dataCredits: new Set(),
        dataCopyrights: new Set(),
        dataLicenseAuthors: new Set(),
        dataLicenseHolders: new Set(),
        images: new Map(),
      });
    }
    return byId.get(id);
  };

  for (const id of orderedIds) ensureEntry(id);

  for (const binding of bindings) {
    if (!binding || !binding.s || typeof binding.s.value !== "string") {
      throw new Error("Die DZT-Schnittstelle enthält einen ungültigen SPARQL-Datensatz.");
    }
    const entry = ensureEntry(binding.s.value);
    const name = sparqlValue(binding, "name");
    if (name) entry.names.push({ text: name, language: sparqlValue(binding, "nameLang").toLowerCase() });
    const desc = sparqlValue(binding, "desc");
    if (desc) entry.descs.push({ text: desc, language: sparqlValue(binding, "descLang").toLowerCase() });
    const type = sparqlValue(binding, "type");
    if (type) entry.types.add(type);
    const lat = sparqlValue(binding, "lat");
    const lng = sparqlValue(binding, "lng");
    if (entry.lat === "" && lat !== "" && lng !== "") {
      entry.lat = lat;
      entry.lng = lng;
    }
    if (!entry.street) entry.street = sparqlValue(binding, "street");
    if (!entry.postal) entry.postal = sparqlValue(binding, "postal");
    if (!entry.city) entry.city = sparqlValue(binding, "city");
    if (!entry.telephone) entry.telephone = sparqlValue(binding, "tel");
    if (!entry.url) entry.url = sparqlValue(binding, "url");
    if (!entry.hasMenu) entry.hasMenu = sparqlValue(binding, "hasMenu");
    if (entry.free === null && binding.free && binding.free.value != null) {
      entry.free = binding.free.value === "true" || binding.free.value === "1";
    }
    const dataLicense = sparqlValue(binding, "dataLicense");
    if (!entry.dataLicense && dataLicense) entry.dataLicense = dataLicense;
    const publisher = sparqlValue(binding, "publisher");
    if (publisher) entry.publishers.add(publisher);
    const sdPublisher = sparqlValue(binding, "sdPublisher");
    if (sdPublisher) entry.sdPublishers.add(sdPublisher);
    const dataCredit = sparqlValue(binding, "dataCredit");
    if (dataCredit) entry.dataCredits.add(dataCredit);
    const dataCopyright = sparqlValue(binding, "dataCopyright");
    if (dataCopyright) entry.dataCopyrights.add(dataCopyright);
    const dlAuthor = sparqlValue(binding, "dataLicenseAuthor");
    if (dlAuthor) entry.dataLicenseAuthors.add(dlAuthor);
    const dlHolder = sparqlValue(binding, "dataLicenseHolder");
    if (dlHolder) entry.dataLicenseHolders.add(dlHolder);

    const imgUrl = sparqlValue(binding, "imgUrl");
    if (imgUrl) {
      const imgKey = sparqlValue(binding, "img") || imgUrl;
      if (!entry.images.has(imgKey)) {
        entry.images.set(imgKey, {
          "@type": "ImageObject",
          "schema:contentUrl": imgUrl,
          "schema:license": "",
          "schema:creditText": "",
          "schema:creator": "",
          "schema:copyrightHolder": "",
          "schema:copyrightNotice": "",
          "schema:url": "",
        });
      }
      const imgObj = entry.images.get(imgKey);
      if (!imgObj["schema:license"]) imgObj["schema:license"] = sparqlValue(binding, "imgLicense");
      if (!imgObj["schema:creditText"]) imgObj["schema:creditText"] = sparqlValue(binding, "imgCredit");
      if (!imgObj["schema:creator"]) imgObj["schema:creator"] = sparqlValue(binding, "imgCreator");
      if (!imgObj["schema:copyrightHolder"]) imgObj["schema:copyrightHolder"] = sparqlValue(binding, "imgHolder");
      if (!imgObj["schema:copyrightNotice"]) imgObj["schema:copyrightNotice"] = sparqlValue(binding, "imgCopyright");
      if (!imgObj["schema:url"]) imgObj["schema:url"] = sparqlValue(binding, "imgSource");
    }
  }

  return orderedIds.map((id) => {
    const entry = byId.get(id);
    const images = Array.from(entry.images.values());
    const dataLicenseAuthors = Array.from(entry.dataLicenseAuthors).join(" · ");
    const dataLicenseCopyrightHolders = Array.from(entry.dataLicenseHolders).join(" · ");
    return {
      "@context": { schema: "https://schema.org/" },
      "@id": entry.id,
      "@type": entry.types.size ? Array.from(entry.types) : ["https://schema.org/Winery"],
      "schema:name": chooseWgLocalizedValue(entry.names, language, "Weingut"),
      "schema:description": chooseWgLocalizedValue(entry.descs, language, ""),
      "schema:geo": entry.lat !== "" && entry.lng !== "" ? {
        "@type": "GeoCoordinates",
        "schema:latitude": Number(entry.lat),
        "schema:longitude": Number(entry.lng),
      } : null,
      "schema:address": {
        "@type": "PostalAddress",
        "schema:streetAddress": entry.street,
        "schema:postalCode": entry.postal,
        "schema:addressLocality": entry.city,
      },
      "schema:telephone": entry.telephone,
      "schema:url": entry.url,
      "schema:hasMenu": entry.hasMenu,
      "schema:license": entry.dataLicense,
      "schema:publisher": Array.from(entry.sdPublishers).join(" · ") || Array.from(entry.publishers).join(" · "),
      "schema:creditText": [
        Array.from(entry.dataCredits).join(" · "),
        dataLicenseAuthors ? `Autor: ${dataLicenseAuthors}` : "",
      ].filter(Boolean).join(" · "),
      "schema:copyrightNotice": [
        Array.from(entry.dataCopyrights).join(" · "),
        dataLicenseCopyrightHolders ? `Rechteinhaber: ${dataLicenseCopyrightHolders}` : "",
      ].filter(Boolean).join(" · "),
      "schema:image": images.length > 1 ? images : (images[0] || null),
      "schema:isAccessibleForFree": entry.free === null ? undefined : entry.free,
    };
  });
}

function chunkWineryIds(endpointPath, ids, maxBatchSize = 20, maxRelayLen = 7200) {
  const chunks = [];
  let current = [];
  for (const id of ids) {
    const candidate = current.concat([id]);
    const urlLen = buildWgRelayUrl(endpointPath, buildWineryDetailsQuery(candidate)).length;
    if (current.length > 0 && (candidate.length > maxBatchSize || urlLen > maxRelayLen)) {
      chunks.push(current);
      current = [id];
    } else {
      current = candidate;
    }
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

function isLocalDemoHost() {
  const hostname = String(window.location.hostname || "").toLowerCase();
  return hostname === "localhost" || hostname === "127.0.0.1";
}

function resolveLocalDemoAssetUrl(value) {
  if (String(value || "").trim() !== "assets/demo-weingueter.svg") return String(value || "");
  const base = window.location.href || `${window.location.origin || "http://localhost"}${window.location.pathname || "/app/"}`;
  return new URL(getOdasAssetPath("demo-weingueter.svg"), base).href;
}

function prepareLocalDemoPoi(poi) {
  if (!poi || typeof poi !== "object") return poi;
  const copy = JSON.parse(JSON.stringify(poi));
  const image = copy["schema:image"];
  const rewrite = (item) => {
    if (typeof item === "string") return resolveLocalDemoAssetUrl(item);
    if (!item || typeof item !== "object") return item;
    const contentKey = Object.prototype.hasOwnProperty.call(item, "schema:contentUrl") ? "schema:contentUrl" : "contentUrl";
    if (item[contentKey]) item[contentKey] = resolveLocalDemoAssetUrl(item[contentKey]);
    return item;
  };
  copy["schema:image"] = Array.isArray(image) ? image.map(rewrite) : rewrite(image);
  return copy;
}

async function loadDztData(state) {
  if (isLocalDemoHost()) {
    const localDemos = await getLocalDemoPoisFallback(state);
    if (localDemos.length > 0) {
      state.demoMode = true;
      console.info("Lokale Entwicklung: Verwende synthetische Demo-Weingüter aus assets/demo-weingueter.json.");
      return localDemos;
    }
  }

  const configuredEndpoint = getOdasApiUrl(state.config, "dztsparql");
  if (!configuredEndpoint) {
    state.dataSourceMissing = true;
    return [];
  }
  let endpoint;
  try {
    endpoint = new URL(configuredEndpoint);
  } catch (_) {
    throw new Error("Die konfigurierte DZT-SPARQL-Quelle ist keine gültige URL.");
  }
  if (endpoint.href !== DZT_SPARQL_ENDPOINT) {
    throw new Error(`Der dztsparql-Endpunkt muss auf ${DZT_SPARQL_ENDPOINT} zeigen.`);
  }

  const language = normalizePreferredLanguage(state.standardSprache || state.config.standardSprache);
  const cacheKey = `wg_dzt_cache_v3_${encodeURIComponent(JSON.stringify([
    configuredEndpoint,
    state.lat,
    state.lng,
    state.umkreis,
    state.ort,
    language,
  ]))}`;
  try {
    const cachedEntry = sessionStorage.getItem(cacheKey);
    if (cachedEntry) {
      const parsed = JSON.parse(cachedEntry);
      const cacheTtlMs = 2 * 60 * 60 * 1000;
      if (parsed && parsed.timestamp && Date.now() - parsed.timestamp < cacheTtlMs && Array.isArray(parsed.data)) {
        console.info(`DZT-Daten aus Session-Cache geladen (${parsed.data.length} Weinorte)`);
        return parsed.data;
      }
    }
  } catch (cacheErr) {
    console.warn("Session-Cache konnte nicht gelesen werden:", cacheErr);
  }

  const endpointPath = endpoint.pathname.replace(/^\/+api\/?/, "");
  const numLat = Number(state.lat);
  const numLng = Number(state.lng);
  const radius = normalizeRadiusKm(state.umkreis);
  const geoQueries = await planWgGeoQueries(endpointPath, numLat, numLng, radius);

  const byId = new Map();
  for (const geoQuery of geoQueries) {
    const stage1Query = buildWineryGeoIdsQuery(numLat, numLng, radius, geoQuery);
    const bindings = await fetchWgSparql(endpointPath, stage1Query);
    for (const binding of bindings) {
      if (!binding || !binding.s || typeof binding.s.value !== "string") {
        throw new Error("Die DZT-Schnittstelle enthält einen ungültigen SPARQL-Datensatz.");
      }
      const id = binding.s.value;
      if (byId.has(id)) continue;
      const latVal = sparqlValue(binding, "lat");
      const lngVal = sparqlValue(binding, "lng");
      const la = latVal !== "" ? Number(latVal) : NaN;
      const lo = lngVal !== "" ? Number(lngVal) : NaN;
      const distKm = validCoordinates(la, lo) ? wgHaversineKm(numLat, numLng, la, lo) : Infinity;
      if (Number.isFinite(distKm) && distKm > radius) continue;
      byId.set(id, { id, distKm });
    }
  }

  const selectedIds = Array.from(byId.values())
    .sort((a, b) => ((Number.isFinite(a.distKm) ? a.distKm : 1e9) - (Number.isFinite(b.distKm) ? b.distKm : 1e9)) || a.id.localeCompare(b.id))
    .slice(0, 300)
    .map((entry) => entry.id);

  let resultPois = [];
  if (selectedIds.length > 0) {
    const detailBindings = [];
    for (const chunk of chunkWineryIds(endpointPath, selectedIds)) {
      const bindings = await fetchWgSparql(endpointPath, buildWineryDetailsQuery(chunk));
      detailBindings.push(...bindings);
    }
    resultPois = mergeWineryDetailBindings(selectedIds, detailBindings, language);
  }

  try {
    sessionStorage.setItem(cacheKey, JSON.stringify({ timestamp: Date.now(), data: resultPois }));
  } catch (cacheStoreErr) {
    console.warn("Session-Cache konnte nicht geschrieben werden (z. B. Quota oder Private Mode):", cacheStoreErr);
  }
  return resultPois;
}

async function getLocalDemoPoisFallback() {
  if (!isLocalDemoHost()) return [];
  try {
    const response = await fetch(getOdasAssetPath("demo-weingueter.json"));
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data) ? data.map(prepareLocalDemoPoi) : [];
  } catch (_) {
    return [];
  }
}

function getOdasAppBasePath() {
  const p = window.location.pathname;
  const match = p.match(/^(.*\/app)(?:\/.*)?$/);
  if (match) return match[1];
  return p.replace(/\/index\.html$/, "").replace(/\/$/, "");
}

// ===========================================================================
// Klassifikation & Normalisierung
// ===========================================================================
// Klassifikation & Normalisierung für Weingüter & Weingenuss
// ===========================================================================

function classifyWinery(item) {
  if (!item) return ['weingut'];
  const name = String(item['schema:name'] || item.name || '').toLowerCase();
  const desc = String(item['schema:description'] || item.desc || item.description || '').toLowerCase();
  const text = `${name} ${desc}`;
  const types = [];

  if (/besen|strau[ßs]|hecke|besenwirtschaft|wengert h[äa]usle|besenkultur/.test(text)) {
    types.push('besen');
  }
  if (/vinothek|weinverkauf|weinhandlung|wein- und sektverkauf/.test(text)) {
    types.push('vinothek');
  }
  if (/weinstube|ausschank|gastst[äa]tte|sch[äa]nke|k[üu]fer/.test(text)) {
    types.push('weinstube');
  }
  if (/weinprobe|verkostung|tasting|degustation|kellerf[üu]hrung/.test(text)) {
    types.push('probe');
  }
  if (/weingut|winzer|kellerei|weing[äa]rtner|rebland|weinbau/.test(text) || types.length === 0) {
    types.push('weingut');
  }

  return types;
}

function schemaProperty(object, name) {
  if (!object || typeof object !== "object") return undefined;
  return object[`schema:${name}`] ?? object[`https://schema.org/${name}`] ?? object[name];
}

function readSchemaText(value) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (typeof value === "object") {
    if (value["@value"] != null) return String(value["@value"]);
    if (value["schema:name"] != null) return readSchemaText(value["schema:name"]);
    if (value.name != null) return readSchemaText(value.name);
    if (value["@id"] != null) return String(value["@id"]);
  }
  return "";
}

function readLocalizedText(value, preferredLanguage = "de") {
  const values = Array.isArray(value) ? value : [value];
  const entries = values.map((entry) => ({
    text: readSchemaText(entry),
    language: String(entry && (entry["@language"] || entry.lang || entry["xml:lang"]) || "").toLowerCase(),
  })).filter((entry) => entry.text);
  const language = normalizePreferredLanguage(preferredLanguage);
  return (entries.find((entry) => entry.language === language) ||
    entries.find((entry) => entry.language === "de") ||
    entries.find((entry) => !entry.language) || entries[0] || { text: "" }).text;
}

function readLocalizedDescription(value, preferredLanguage = "de") {
  const values = Array.isArray(value) ? value : [value];
  const entries = values.flatMap((entry) => {
    const nestedText = schemaProperty(entry, "text");
    const textValues = nestedText == null ? [entry] : (Array.isArray(nestedText) ? nestedText : [nestedText]);
    return textValues.map((textEntry) => ({
      text: readSchemaLiteralText(textEntry),
      language: String((textEntry && (textEntry["@language"] || textEntry.lang || textEntry["xml:lang"])) ||
        (entry && (entry["@language"] || entry.lang || entry["xml:lang"])) || "").toLowerCase(),
    })).filter((item) => item.text);
  });
  const language = normalizePreferredLanguage(preferredLanguage);
  return (entries.find((entry) => entry.language === language) ||
    entries.find((entry) => entry.language === "de") ||
    entries.find((entry) => !entry.language) || entries[0] || { text: "" }).text;
}

function knownImageLicense(value) {
  const raw = readSchemaText(value).trim();
  const key = raw.toLowerCase().replace(/\/+$/, "");
  const licenses = {
    "https://creativecommons.org/publicdomain/zero/1.0": { url: "https://creativecommons.org/publicdomain/zero/1.0/", label: "CC0 1.0 Universal", requiresAttribution: false, requiresSource: false },
    "cc0": { url: "https://creativecommons.org/publicdomain/zero/1.0/", label: "CC0 1.0 Universal", requiresAttribution: false, requiresSource: false },
    "cc0 1.0 universal": { url: "https://creativecommons.org/publicdomain/zero/1.0/", label: "CC0 1.0 Universal", requiresAttribution: false, requiresSource: false },
    "https://creativecommons.org/licenses/by/4.0": { url: "https://creativecommons.org/licenses/by/4.0/", label: "CC BY 4.0", requiresAttribution: true, requiresSource: true },
    "cc by 4.0": { url: "https://creativecommons.org/licenses/by/4.0/", label: "CC BY 4.0", requiresAttribution: true, requiresSource: true },
    "cc-by-4.0": { url: "https://creativecommons.org/licenses/by/4.0/", label: "CC BY 4.0", requiresAttribution: true, requiresSource: true },
    "https://creativecommons.org/licenses/by-sa/4.0": { url: "https://creativecommons.org/licenses/by-sa/4.0/", label: "CC BY-SA 4.0", requiresAttribution: true, requiresSource: true },
    "cc by-sa 4.0": { url: "https://creativecommons.org/licenses/by-sa/4.0/", label: "CC BY-SA 4.0", requiresAttribution: true, requiresSource: true },
    "https://creativecommons.org/licenses/by-nc-nd/4.0": { url: "https://creativecommons.org/licenses/by-nc-nd/4.0/", label: "CC BY-NC-ND 4.0", requiresAttribution: true, requiresSource: true },
    "https://creativecommons.org/licenses/by-nc-nd/4.0/legalcode.de": { url: "https://creativecommons.org/licenses/by-nc-nd/4.0/legalcode.de", label: "CC BY-NC-ND 4.0", requiresAttribution: true, requiresSource: true },
    "cc-by-sa-4.0": { url: "https://creativecommons.org/licenses/by-sa/4.0/", label: "CC BY-SA 4.0", requiresAttribution: true, requiresSource: true },
    "https://opensource.org/license/mit": { url: "https://opensource.org/license/mit", label: "MIT License", requiresAttribution: true, requiresSource: false },
    "mit": { url: "https://opensource.org/license/mit", label: "MIT License", requiresAttribution: true, requiresSource: false },
    "mit license": { url: "https://opensource.org/license/mit", label: "MIT License", requiresAttribution: true, requiresSource: false },
  };
  return licenses[key] || null;
}

function readAttributionText(value) {
  let text = "";
  if (typeof value === "string" || typeof value === "number") text = String(value);
  else if (value && typeof value === "object") {
    if (value["@value"] != null) text = String(value["@value"]);
    else if (schemaProperty(value, "name") != null) text = readSchemaText(schemaProperty(value, "name"));
  }
  text = text.trim();
  return text && !/^[a-z][a-z\d+.-]*:\S*$/i.test(text) ? text : "";
}

function readSchemaLiteralText(value) {
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  if (value && typeof value === "object" && value["@value"] != null) return String(value["@value"]).trim();
  return "";
}

function normalizeLicensedImage(image) {
  if (!image || typeof image !== "object") return null;
  const url = safeHttpUrl(readSchemaText(schemaProperty(image, "contentUrl") || image.url));
  const licenseInfo = knownImageLicense(schemaProperty(image, "license"));
  if (!url || !licenseInfo) return null;
  const creator = readAttributionText(schemaProperty(image, "creator"));
  const holder = readAttributionText(schemaProperty(image, "copyrightHolder"));
  const credits = [
    readAttributionText(schemaProperty(image, "creditText") || image.credit),
    creator ? `Urheber: ${creator}` : "",
    holder ? `Rechteinhaber: ${holder}` : "",
    readAttributionText(schemaProperty(image, "copyrightNotice") || image.copyright),
  ].filter(Boolean);
  const copyright = [...new Set(credits)].join(" · ");
  const explicitSourceUrl = safeHttpUrl(readSchemaText(schemaProperty(image, "url") || image.urlSource || image.sourceUrl));
  const sourceUrl = explicitSourceUrl || url;
  if (licenseInfo.requiresAttribution && !copyright) return null;
  if (licenseInfo.requiresSource && !sourceUrl) return null;
  return { url, license: licenseInfo.url, copyright, sourceUrl };
}

function normalizeDztPoi(rawPoi, refLat, refLng, preferredLanguage = "de") {
  if (!rawPoi) return null;

  const id = rawPoi["@id"] || `poi_${Math.random().toString(36).substr(2, 9)}`;
  const name = readLocalizedText(rawPoi["schema:name"] || rawPoi.name || "Weingut", preferredLanguage);
  const description = readLocalizedDescription(schemaProperty(rawPoi, "description") || "", preferredLanguage);

  // Geokoordinaten
  let lat = null;
  let lng = null;
  const geo = rawPoi["schema:geo"];
  if (geo) {
    const rawLat = geo["schema:latitude"] ?? geo["latitude"];
    const rawLng = geo["schema:longitude"] ?? geo["longitude"];
    lat = typeof rawLat === "object" ? parseFloat(rawLat["@value"]) : parseFloat(rawLat);
    lng = typeof rawLng === "object" ? parseFloat(rawLng["@value"]) : parseFloat(rawLng);
  }

  // Adresse
  const addr = rawPoi["schema:address"] || {};
  const street = addr["schema:streetAddress"] || addr["streetAddress"] || "";
  const postalCode = addr["schema:postalCode"] || addr["postalCode"] || "";
  const city = addr["schema:addressLocality"] || addr["schema:adressLocality"] || addr["addressLocality"] || "";
  const region = addr["schema:addressRegion"] || addr["addressRegion"] || "";

  const rawImages = schemaProperty(rawPoi, "image");
  const images = (Array.isArray(rawImages) ? rawImages : [rawImages])
    .map(normalizeLicensedImage)
    .filter(Boolean);
  const imageUrl = images.length ? images[0].url : "";
  const imageLicense = images.length ? images[0].license : "";
  const imageCopyright = images.length ? images[0].copyright : "";
  const dataLicenseValue = readSchemaText(rawPoi["schema:license"] || rawPoi.license);
  const dataLicense = {
    url: safeHttpUrl(dataLicenseValue) || dataLicenseValue,
    attribution: readAttributionText(rawPoi["schema:sdPublisher"] || rawPoi["schema:publisher"] || rawPoi.publisher),
  };
  const creditText = readSchemaLiteralText(rawPoi["schema:creditText"] || rawPoi.creditText);
  const copyrightNotice = readSchemaLiteralText(rawPoi["schema:copyrightNotice"] || rawPoi.copyrightNotice);

  // Distanzberechnung
  let distanceKm = null;
  if (lat !== null && lng !== null && validCoordinates(Number(refLat), Number(refLng)) && validCoordinates(lat, lng)) {
    const R = 6371; // km
    const dLat = (lat - refLat) * Math.PI / 180;
    const dLon = (lng - refLng) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(refLat * Math.PI / 180) * Math.cos(lat * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    distanceKm = Math.round(R * c * 10) / 10;
  }

  const wineCategories = classifyWinery(rawPoi);
  const telephone = rawPoi["schema:telephone"] || rawPoi.telephone || "";
  const url = rawPoi["schema:url"] || rawPoi.url || "";
  const hasMenu = rawPoi["schema:hasMenu"] || rawPoi.hasMenu || "";

  return {
    id,
    name,
    description,
    lat,
    lng,
    street,
    postalCode,
    city,
    region,
    imageUrl,
    imageLicense,
    imageCopyright,
    images,
    dataLicense,
    creditText,
    copyrightNotice,
    distanceKm,
    telephone,
    url,
    hasMenu,
    wineCategories,
    isWeingut: wineCategories.includes('weingut'),
    isVinothek: wineCategories.includes('vinothek'),
    isBesen: wineCategories.includes('besen'),
    isWeinstube: wineCategories.includes('weinstube'),
    isProbe: wineCategories.includes('probe'),
    category: wineCategories[0] || "weingut",
    raw: rawPoi
  };
}

// ===========================================================================
// Vektor SVG Drop-Pin Generator
// ===========================================================================

function createSvgPin(type, categories = []) {
  let color = "#722F37"; // Burgundy default
  let glyph = "🍷";

  if (type === "center") {
    color = "#d97706";
    glyph = "★";
  } else if (categories.includes("besen")) {
    color = "#15803d"; // Forest green for Besen / Strauße
    glyph = "🌿";
  } else if (categories.includes("vinothek")) {
    color = "#9333ea"; // Purple for Vinotheken
    glyph = "🍾";
  } else if (categories.includes("weinstube")) {
    color = "#b45309"; // Amber for Weinstuben
    glyph = "🏮";
  } else if (categories.includes("probe")) {
    color = "#0284c7"; // Blue for Tasting / Wine probe
    glyph = "🥂";
  } else if (categories.includes("weingut")) {
    color = "#881337"; // Deep wine red for Weingüter
    glyph = "🍇";
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 42" width="32" height="42" class="sw-svg-pin">
    <path d="M16 0C7.163 0 0 7.163 0 16c0 10.5 13.5 24.3 15.1 25.8a1.2 1.2 0 0 0 1.8 0C18.5 40.3 32 26.5 32 16 32 7.163 24.837 0 16 0z" fill="${color}" stroke="#ffffff" stroke-width="1.5"/>
    <circle cx="16" cy="15" r="9" fill="#ffffff"/>
    <text x="16" y="16" font-size="11" text-anchor="middle" dominant-baseline="central">${glyph}</text>
  </svg>`;
}

function renderWineBadges(poi) {
  const cats = (poi && Array.isArray(poi.wineCategories) && poi.wineCategories.length > 0) ? poi.wineCategories : ["weingut"];
  const map = {
    weingut: '<span class="badge px-2.5 py-1.5 fs-6 fw-semibold" style="background:#881337; color:#fff;">🍇 Weingut / Winzer</span>',
    vinothek: '<span class="badge px-2.5 py-1.5 fs-6 fw-semibold" style="background:#9333ea; color:#fff;">🍾 Vinothek</span>',
    besen: '<span class="badge px-2.5 py-1.5 fs-6 fw-semibold" style="background:#15803d; color:#fff;">🌿 Besenwirtschaft</span>',
    weinstube: '<span class="badge px-2.5 py-1.5 fs-6 fw-semibold" style="background:#b45309; color:#fff;">🏮 Weinstube</span>',
    probe: '<span class="badge px-2.5 py-1.5 fs-6 fw-semibold" style="background:#0284c7; color:#fff;">🥂 Weinprobe</span>'
  };
  return cats.map(c => map[c] || "").filter(Boolean).join(" ");
}

function renderWineCardBadges(poi) {
  const cats = (poi && Array.isArray(poi.wineCategories) && poi.wineCategories.length > 0) ? poi.wineCategories : ["weingut"];
  const map = {
    weingut: '<span class="sw-tag-badge sw-tag-weingut">🍇 Weingut</span>',
    vinothek: '<span class="sw-tag-badge sw-tag-vinothek">🍾 Vinothek</span>',
    besen: '<span class="sw-tag-badge sw-tag-besen">🌿 Besen</span>',
    weinstube: '<span class="sw-tag-badge sw-tag-weinstube">🏮 Weinstube</span>',
    probe: '<span class="sw-tag-badge sw-tag-probe">🥂 Weinprobe</span>'
  };
  return cats.map(c => map[c] || "").filter(Boolean).join(" ");
}

function renderDataRights(poi) {
  const rights = poi && poi.dataLicense ? poi.dataLicense : {};
  const licenseValue = String(rights.url || "").trim();
  const licenseUrl = safeHttpUrl(licenseValue);
  const licenseMarkup = licenseValue
    ? (licenseUrl
      ? `<a href="${escapeHtml(licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(licenseValue)}</a>`
      : escapeHtml(licenseValue))
    : "Im Datensatz nicht ausgewiesen";
  const attribution = String(rights.attribution || "").trim();
  const creditText = String((poi && poi.creditText) || "").trim();
  const copyrightNotice = String((poi && poi.copyrightNotice) || "").trim();
  return `<section class="sw-rights-block" aria-label="Datenrechte">
    <h6 class="fw-bold mb-2">Datenrechte</h6>
    <p class="small mb-1"><strong>Datenlizenz:</strong> ${licenseMarkup}</p>
    <p class="small ${creditText || copyrightNotice ? "mb-1" : "mb-0"}"><strong>Herausgeber:</strong> ${attribution ? escapeHtml(attribution) : "Im Datensatz nicht ausgewiesen"}</p>
    ${creditText ? `<p class="small mb-1"><strong>Credit:</strong> ${escapeHtml(creditText)}</p>` : ""}
    ${copyrightNotice ? `<p class="small mb-0"><strong>Copyright-Hinweis:</strong> ${escapeHtml(copyrightNotice)}</p>` : ""}
  </section>`;
}

function renderImageRightsMarkup(image) {
  const license = image && knownImageLicense(image.license);
  if (!license) return "";
  const licenseUrl = safeHttpUrl(license.url);
  const licenseMarkup = licenseUrl
    ? `<a href="${escapeHtml(licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(license.label)}</a>`
    : escapeHtml(license.label);
  const credit = String(image.copyright || "").trim();
  const sourceUrl = safeHttpUrl(image.sourceUrl);
  const attribution = credit
    ? `<span><strong>Bildnachweis:</strong> ${escapeHtml(credit)}</span>`
    : `<span>Bei CC0 ist keine Namensnennung erforderlich.</span>`;
  const source = sourceUrl
    ? `<span><strong>Quelle:</strong> <a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer">Bildquelle ansehen</a></span>`
    : "";
  return `<div class="sw-image-rights small" aria-label="Bildrechte"><strong>Bildlizenz:</strong> ${licenseMarkup} ${attribution} ${source}</div>`;
}

function renderSchale4SourceMarkup(state) {
  const config = state && state.config ? state.config : {};
  const stand = config.datenStand == null ? "" : String(config.datenStand).trim();
  return `<div class="mb-4">
    <h6 class="fw-bold mb-2">Methodik & Datenherkunft</h6>
    <div class="text-muted small">${config.datenquelleHinweis || "<p>Die Daten stammen aus dem offenen Knowledge Graph der Deutschen Zentrale für Tourismus (DZT).</p>"}
      ${stand ? `<p class="mt-2 mb-0"><strong>Datenstand:</strong> ${escapeHtml(stand)}</p>` : ""}
      ${config.weiterfuehrendeLinks ? `<div class="sw-related-links mt-2">${config.weiterfuehrendeLinks}</div>` : ""}
    </div>
  </div>`;
}

function updateSourceNotice(state) {
  const notice = state.root.querySelector(`#${state.uid}-source-notice`);
  if (!notice) return;
  let message = "";
  if (state.demoMode) message = "Synthetische Demodaten – keine Live-Daten";
  else if (state.dataSourceMissing) message = "Es ist keine DZT-Datenquelle konfiguriert.";
  notice.textContent = message;
  notice.hidden = !message;
}

// ===========================================================================
// Layout-Rendering & Event-Handling
// ===========================================================================

function renderInitialLayout(state) {
  const u = state.uid;
  state.root.innerHTML = `
    <div class="sw-fullscreen-wrapper" id="${u}-wrapper">
      <!-- 1. Full-Bleed Map Canvas -->
      <div id="${u}-map" class="sw-map-canvas"></div>

      <!-- Schwebender Top-Banner über der Karte (Zentriert & Voll konfigurierbar) -->
      <div class="sw-top-banner" id="${u}-top-banner">
        <h1 class="sw-top-banner-title">${escapeHtml(state.config.bannerTitel || ((state.config.titel || "Weingüter & Weingenuss") + " " + state.ort))}</h1>
        ${state.config.bannerUntertitel !== "" ? `<p class="sw-top-banner-subtitle">${escapeHtml(state.config.bannerUntertitel || "Winzerhöfe, Vinotheken & Besenwirtschaften in unserer Region")}</p>` : ""}
      </div>
      <div id="${u}-source-notice" class="sw-source-notice" role="status" hidden></div>

      <!-- 2. Schwebende Map-Aktionen oben rechts (QR-Code, Foto-Katalog & Burger-Menü) -->
      <div class="sw-map-top-actions">
        <button id="${u}-qr-toggle" class="sw-action-btn sw-btn-qr" title="App auf dem Smartphone öffnen (QR-Code)" aria-label="QR-Code für Smartphone">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>
          <span class="sw-btn-qr-text">Handy</span>
        </button>
        <button id="${u}-catalog-toggle" class="sw-btn-catalog" title="Vollbild-Fotogalerie aller Weinorte öffnen">
          <span id="${u}-catalog-btn-icon" class="sw-catalog-btn-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
          </span>
          <span id="${u}-catalog-btn-text" class="sw-catalog-btn-text">Foto-Katalog</span>
        </button>
        <button class="sw-action-btn sw-action-btn-circle" data-bs-toggle="offcanvas" data-bs-target="#offcanvasNavbar" aria-label="Menü öffnen" title="Menü öffnen">
          <span>☰</span>
        </button>
      </div>

      <!-- 3. Integrierte Cockpit-Säule links (Option 1B) -->
      <aside id="${u}-cockpit" class="sw-cockpit" aria-label="Steuerungs- und Ergebnis-Cockpit">
        <!-- Cockpit Header: Brand & Einklapp-Button -->
        <div class="sw-cockpit-header">
          <div class="sw-cockpit-brand">
            <img src="${escapeHtml(getOdasAssetPath("odas-app-icon.svg"))}" class="sw-cockpit-logo" alt="Logo">
            <div class="sw-cockpit-title-wrap">
              <h1 class="sw-cockpit-title">${escapeHtml(state.config.titel || "Weingüter & Weingenuss")}</h1>
              <p class="sw-cockpit-subtitle">${escapeHtml(state.ort)} &bull; ${state.umkreis} km Umkreis</p>
            </div>
          </div>
          <button id="${u}-cockpit-collapse-btn" class="sw-cockpit-collapse-btn" title="Cockpit einklappen" aria-label="Cockpit einklappen">
            <span class="sw-collapse-icon">◀</span>
          </button>
        </div>

        <!-- Cockpit Suche -->
        <div class="sw-cockpit-search-area">
          <div class="sw-search-wrapper">
            <span class="sw-search-icon">🔍</span>
            <input type="text" id="${u}-search" class="sw-search-input" placeholder="Nach Weingut, Vinothek, Besen suchen…" aria-label="Suche">
            <button id="${u}-search-clear" class="sw-search-clear" title="Suche löschen">✕</button>
          </div>
        </div>

        <!-- 4-KPI Grid (Schale 4) -->
        <div class="sw-cockpit-kpi-grid px-3 mb-2 d-flex gap-1" id="${u}-kpi-grid">
          <div class="p-1 rounded bg-light border text-center flex-fill" title="${escapeHtml(state.config.kpiKontext1 || 'Anzahl der geladenen Weinorte (max. 300)')}">
            <div class="fw-bold small" id="${u}-kpi-all">-</div>
            <div class="text-muted" style="font-size: 0.68rem;">🍷 Gesamt</div>
          </div>
          <div class="p-1 rounded bg-light border text-center flex-fill" title="${escapeHtml(state.config.kpiKontext2 || 'Weingüter und Winzerhöfe')}">
            <div class="fw-bold small" id="${u}-kpi-weingut">-</div>
            <div class="text-muted" style="font-size: 0.68rem;">🍇 Winzer</div>
          </div>
          <div class="p-1 rounded bg-light border text-center flex-fill" title="${escapeHtml(state.config.kpiKontext3 || 'Besenwirtschaften')}">
            <div class="fw-bold small" id="${u}-kpi-besen">-</div>
            <div class="text-muted" style="font-size: 0.68rem;">🌿 Besen</div>
          </div>
          <div class="p-1 rounded bg-light border text-center flex-fill" title="${escapeHtml(state.config.kpiKontext4 || 'Vinotheken & Weinstuben')}">
            <div class="fw-bold small" id="${u}-kpi-vinothek">-</div>
            <div class="text-muted" style="font-size: 0.68rem;">🍾 Vinothek</div>
          </div>
        </div>

        <!-- Cockpit Filter-Pills mit Live-Zählern -->
        <div class="sw-filter-pills sw-cockpit-filter-pills" id="${u}-filter-pills">
          <button class="sw-pill-btn sw-pill-alle ${state.filters.wineType === "alle" ? "active" : ""}" data-filter="alle">
            🍷 Alle <span class="sw-pill-count" id="${u}-count-alle">-</span>
          </button>
          <button class="sw-pill-btn sw-pill-weingut ${state.filters.wineType === "weingut" ? "active" : ""}" data-filter="weingut">
            🍇 Weingüter <span class="sw-pill-count" id="${u}-count-weingut">-</span>
          </button>
          <button class="sw-pill-btn sw-pill-vinothek ${state.filters.wineType === "vinothek" ? "active" : ""}" data-filter="vinothek">
            🍾 Vinotheken <span class="sw-pill-count" id="${u}-count-vinothek">-</span>
          </button>
          <button class="sw-pill-btn sw-pill-besen ${state.filters.wineType === "besen" ? "active" : ""}" data-filter="besen">
            🌿 Besen <span class="sw-pill-count" id="${u}-count-besen">-</span>
          </button>
          <button class="sw-pill-btn sw-pill-weinstube ${state.filters.wineType === "weinstube" ? "active" : ""}" data-filter="weinstube">
            🏮 Weinstuben <span class="sw-pill-count" id="${u}-count-weinstube">-</span>
          </button>
          <button class="sw-pill-btn sw-pill-probe ${state.filters.wineType === "probe" ? "active" : ""}" data-filter="probe">
            🥂 Weinproben <span class="sw-pill-count" id="${u}-count-probe">-</span>
          </button>
          <button class="sw-pill-btn sw-pill-reset" id="${u}-filter-reset" style="display: none;" title="Filter zurücksetzen">
            ↺
          </button>
        </div>

        <!-- Cockpit List Header mit Zähler & Sortierung -->
        <div class="sw-cockpit-list-header">
          <h2 class="sw-cockpit-count-title" id="${u}-drawer-count-title">Weinorte (-)</h2>
          <div class="sw-cockpit-controls">
            <div class="sw-filter-select-wrap" id="${u}-filter-select-wrap">
              <select id="${u}-filter-select" class="form-select form-select-sm sw-filter-select" aria-label="Erlebnis filtern">
                <option value="alle">🍷 Alle Weinorte</option>
                <option value="weingut">🍇 Weingüter</option>
                <option value="vinothek">🍾 Vinotheken</option>
                <option value="besen">🌿 Besenwirtschaften</option>
                <option value="weinstube">🏮 Weinstuben</option>
                <option value="probe">🥂 Weinproben</option>
              </select>
              <button id="${u}-filter-select-reset" class="sw-filter-select-reset" title="Filter zurücksetzen" aria-label="Filter zurücksetzen" style="display: none;">✕</button>
            </div>
            <select id="${u}-sort-select" class="form-select form-select-sm sw-sort-select" aria-label="Ergebnisse sortieren">
              <option value="dist_asc" selected>Entfernung</option>
              <option value="name_asc">Name (A-Z)</option>
              <option value="name_desc">Name (Z-A)</option>
            </select>
          </div>
        </div>

        <!-- Cockpit Scroll-Liste -->
        <div class="sw-cockpit-body" id="${u}-drawer-list">
          <div class="text-center py-5 text-muted">
            <div class="spinner-border spinner-border-sm text-primary mb-2" role="status"></div>
            <div>Lade Weingüter & Weingenuss…</div>
          </div>
        </div>

        <!-- Cockpit Paginierung -->
        <div class="sw-cockpit-footer">
          <button id="${u}-page-prev" class="btn btn-sm btn-outline-secondary" disabled>&laquo; Zurück</button>
          <span id="${u}-page-info" class="small fw-semibold">Seite 1</span>
          <button id="${u}-page-next" class="btn btn-sm btn-outline-secondary" disabled>Weiter &raquo;</button>
        </div>
      </aside>

      <!-- 4. Schwebende Rand-Lasche links am Bildschirmrand (Option 2A) -->
      <button id="${u}-edge-tab" class="sw-edge-tab" title="Cockpit ausklappen" aria-label="Cockpit öffnen">
        <span class="sw-edge-tab-icon"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg></span>
        <span class="sw-edge-tab-label"><strong id="${u}-edge-count">-</strong> Treffer</span>
        <span class="sw-edge-tab-arrow">›</span>
      </button>

      <!-- 5. Glassmorphism Lade-Overlay -->
      <div id="${u}-loading-overlay" class="sw-loading-overlay">
        <div class="sw-loading-card">
          <div class="sw-loading-icon-wrap">
            <img src="${escapeHtml(getOdasAssetPath("odas-app-icon.svg"))}" class="sw-loading-icon" alt="Laden…">
            <div class="sw-loading-spinner-ring"></div>
          </div>
          <h3 class="sw-loading-title">Weinorte werden geladen…</h3>
          <p class="sw-loading-subtitle">DZT Knowledge Graph & OpenStreetMap &bull; ${escapeHtml(state.ort)}</p>
        </div>
      </div>

      <!-- 6. Vollbild-Katalog-Modus -->
      <div id="${u}-catalog-overlay" class="sw-catalog-overlay">
        <div class="sw-catalog-header">
          <div>
            <h2 class="h4 mb-0 fw-bold" id="${u}-catalog-title">Weinorte Katalog</h2>
            <p class="text-muted small mb-0">Weingüter und Weingenuss-Ziele im Umkreis von ${state.umkreis} km um ${escapeHtml(state.ort)}</p>
          </div>
          <button id="${u}-catalog-back-btn" class="btn btn-outline-primary d-inline-flex align-items-center gap-2">
            <span>Zurück zur Karte</span>
          </button>
        </div>
        <div class="sw-catalog-grid" id="${u}-catalog-grid"></div>
      </div>

      <!-- 7. Diskrete Schwebepille für Schale 4 & Rechtliches -->
      <div class="sw-floating-footer">
        <button id="${u}-footer-pill" class="sw-footer-pill" title="Informationen zu Datenquellen, Methodik & Lizenzen">
          <span>Daten & Rechtliches &bull; © DZT & ODAS</span>
        </button>
      </div>

      <!-- 7b. Mobiler Floating View-Switcher (nur auf Mobile sichtbar) -->
      <button id="${u}-mobile-view-toggle" class="sw-mobile-view-toggle" aria-label="Ansicht wechseln">
        <span class="sw-mvt-icon">🍷</span>
        <span class="sw-mvt-text" id="${u}-mvt-text">Weinorte (-)</span>
      </button>

      <!-- 8. Schale-4 Modal Container -->
      <div class="modal fade" id="${u}-schale4-modal" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered modal-lg">
          <div class="modal-content border-0 shadow">
            <div class="modal-header">
              <h5 class="modal-title fw-bold">Über diese App & Datenquellen</h5>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Schließen"></button>
            </div>
            <div class="modal-body">
              ${renderSchale4SourceMarkup(state)}
              <div class="mb-4">
                <h6 class="fw-bold mb-2">Offene Schnittstellen & Lizenzen</h6>
                <ul class="small mb-0">
                  <li><strong>Knowledge Graph:</strong> <a href="https://open-data-germany.org/" target="_blank" rel="noopener noreferrer">Open Data Germany (DZT)</a></li>
                  <li><strong>SPARQL-Endpunkt:</strong> <code>https://proxy.opendatagermany.io/api/ts/v1/kg/sparql</code></li>
                  <li><strong>Geodaten:</strong> OpenStreetMap-Kacheln datenschutzfreundlich eingebunden</li>
                </ul>
              </div>
              <div class="border-top pt-3 text-muted small">
                <p class="mb-1">${escapeHtml(state.config.fusszeile || "© 2026 | App und Daten: DZT Knowledge Graph & ODAS | Entwicklung: Ondics GmbH")}</p>
                <p class="mb-0">Weitere Angaben finden Sie im <a href="#impressum" class="sw-internal-page-link text-primary fw-semibold">Impressum</a> und in der <a href="#datenschutz" class="sw-internal-page-link text-primary fw-semibold">Datenschutzerklärung</a>.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 9. Detail-Modal Container (Vollbild / XL Hero) -->
      <div class="modal fade" id="${u}-detail-modal" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered modal-xl modal-dialog-scrollable">
          <div class="modal-content border-0 shadow-lg overflow-hidden" id="${u}-detail-modal-content"></div>
        </div>
      </div>
    </div>
  `;

  // Modals direkt an document.body anhängen, um Stacking-Context-Konflikte mit Bootstrap-Backdrops zu vermeiden
  const schale4Modal = state.root.querySelector(`#${u}-schale4-modal`);
  const detailModal = state.root.querySelector(`#${u}-detail-modal`);
  if (schale4Modal) {
    document.body.appendChild(schale4Modal);
    state.appendedModals.push(schale4Modal);
  }
  if (detailModal) {
    document.body.appendChild(detailModal);
    state.appendedModals.push(detailModal);
  }

  // Event Listener binden
  bindHeaderEvents(state);
  bindDrawerEvents(state);
  bindCatalogEvents(state);
}

// ===========================================================================
// Event-Bindings
// ===========================================================================

function bindHeaderEvents(state) {
  const u = state.uid;
  const searchInput = state.root.querySelector(`#${u}-search`);
  const searchClear = state.root.querySelector(`#${u}-search-clear`);
  const filterPills = state.root.querySelector(`#${u}-filter-pills`);
  const resetBtn = state.root.querySelector(`#${u}-filter-reset`);
  const catalogToggle = state.root.querySelector(`#${u}-catalog-toggle`);
  const footerPill = state.root.querySelector(`#${u}-footer-pill`);

  // Sucheingabe
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      state.filters.search = searchInput.value.trim().toLowerCase();
      if (searchClear) {
        searchClear.style.display = state.filters.search ? "block" : "none";
      }
      state.page = 0;
      applyFilters(state);
      updateFilterCounts(state);
      updateMapMarkers(state);
      renderDrawerList(state);
      if (state.catalogMode) renderCatalogGrid(state);
    });
  }

  // Suche löschen
  if (searchClear) {
    searchClear.addEventListener("click", () => {
      if (searchInput) searchInput.value = "";
      state.filters.search = "";
      searchClear.style.display = "none";
      state.page = 0;
      applyFilters(state);
      updateFilterCounts(state);
      updateMapMarkers(state);
      renderDrawerList(state);
      if (state.catalogMode) renderCatalogGrid(state);
    });
  }

  // Filter-Pills Klicks
  if (filterPills) {
    filterPills.addEventListener("click", (e) => {
      const btn = e.target.closest(".sw-pill-btn");
      if (!btn || btn.id === `${u}-filter-reset`) return;

      const filterType = btn.dataset.filter;
      if (filterType === "alle") {
        state.filters.wineType = "alle";
      } else {
        state.filters.wineType = state.filters.wineType === filterType ? "alle" : filterType;
      }

      state.page = 0;
      applyFilters(state);
      updateFilterCounts(state);
      updateMapMarkers(state);
      renderDrawerList(state);
      if (state.catalogMode) renderCatalogGrid(state);
    });
  }

  // Filter zurücksetzen
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      state.filters.search = "";
      state.filters.wineType = "alle";
      if (searchInput) searchInput.value = "";
      if (searchClear) searchClear.style.display = "none";
      state.page = 0;
      applyFilters(state);
      updateFilterCounts(state);
      updateMapMarkers(state);
      renderDrawerList(state);
      if (state.catalogMode) renderCatalogGrid(state);
    });
  }

  // Mobiles Themen-Dropdown Event-Handling
  const filterSelect = state.root.querySelector(`#${u}-filter-select`);
  const filterSelectReset = state.root.querySelector(`#${u}-filter-select-reset`);

  if (filterSelect) {
    filterSelect.addEventListener("change", () => {
      state.filters.wineType = filterSelect.value || "alle";
      state.page = 0;
      applyFilters(state);
      updateFilterCounts(state);
      updateMapMarkers(state);
      renderDrawerList(state);
      if (state.catalogMode) renderCatalogGrid(state);
      scrollToTopOfCockpit(state);
    });
  }

  if (filterSelectReset) {
    filterSelectReset.addEventListener("click", (e) => {
      e.stopPropagation();
      state.filters.wineType = "alle";
      if (filterSelect) filterSelect.value = "alle";
      state.page = 0;
      applyFilters(state);
      updateFilterCounts(state);
      updateMapMarkers(state);
      renderDrawerList(state);
      if (state.catalogMode) renderCatalogGrid(state);
      scrollToTopOfCockpit(state);
    });
  }

  // QR-Code Toggle Button (Handy)
  const qrToggle = state.root.querySelector(`#${u}-qr-toggle`);
  if (qrToggle) {
    qrToggle.addEventListener("click", () => {
      openQrModal(state);
    });
  }

  // Katalog Toggle Button
  if (catalogToggle) {
    catalogToggle.addEventListener("click", () => {
      toggleCatalogMode(state);
    });
  }

  // Burgermenü Button -> Offcanvas öffnen
  const burgerBtn = state.root.querySelector(`[data-bs-target="#offcanvasNavbar"]`);
  if (burgerBtn) {
    burgerBtn.addEventListener("click", (e) => {
      e.preventDefault();
      const target = document.getElementById("offcanvasNavbar");
      if (target && window.bootstrap) {
        const oc = window.bootstrap.Offcanvas.getOrCreateInstance(target);
        oc.show();
      }
    });
  }

  // Footer Pill -> Schale-4 Modal
  if (footerPill) {
    footerPill.addEventListener("click", () => {
      const modalEl = document.getElementById(`${u}-schale4-modal`);
      if (modalEl && window.bootstrap) {
        const modal = window.bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
      }
    });
  }

  // Interne Modal-Links zu Impressum & Datenschutz: Modal schließen und Hash routen
  const schale4ModalEl = document.getElementById(`${u}-schale4-modal`);
  if (schale4ModalEl) {
    schale4ModalEl.querySelectorAll(".sw-internal-page-link").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const targetHref = link.getAttribute("href") || "#impressum";
        if (window.bootstrap && window.bootstrap.Modal) {
          const inst = window.bootstrap.Modal.getOrCreateInstance(schale4ModalEl);
          schale4ModalEl.addEventListener("hidden.bs.modal", () => {
            window.location.hash = targetHref;
          }, { once: true });
          inst.hide();
        } else {
          window.location.hash = targetHref;
        }
      });
    });
  }

  // Mobiler Floating View-Switcher (Karte vs. Liste)
  const mobileToggle = state.root.querySelector(`#${u}-mobile-view-toggle`);
  if (mobileToggle) {
    mobileToggle.addEventListener("click", () => {
      const wrapper = state.root.querySelector(`#${u}-wrapper`);
      if (!wrapper) return;
      if (wrapper.classList.contains("sw-mobile-mode-list")) {
        exitMobileListMode(state);
      } else {
        enterMobileListMode(state);
      }
    });
  }
}

function exitMobileListMode(state) {
  const u = state.uid;
  const wrapper = state.root.querySelector(`#${u}-wrapper`);
  if (wrapper) wrapper.classList.remove("sw-mobile-mode-list");

  const cockpit = state.root.querySelector(`#${u}-cockpit`);
  if (cockpit) cockpit.classList.remove("sw-cockpit-collapsed");
  state.drawerCollapsed = false;

  const edgeTab = state.root.querySelector(`#${u}-edge-tab`);
  if (edgeTab) edgeTab.classList.remove("visible");

  state.root.classList.remove("sw-cockpit-is-collapsed");

  const mobileToggle = state.root.querySelector(`#${u}-mobile-view-toggle`);
  if (mobileToggle) {
    const iconSpan = mobileToggle.querySelector(".sw-mvt-icon");
    const textSpan = mobileToggle.querySelector(".sw-mvt-text");
    if (iconSpan) iconSpan.innerText = "🍷";
    const count = state.filteredPois ? state.filteredPois.length : 0;
    if (textSpan) textSpan.innerText = `Weinorte (${count})`;
  }

  if (state.map) {
    setTimeout(() => {
      try { state.map.invalidateSize(); } catch (_) {}
    }, 100);
  }
}

function enterMobileListMode(state) {
  const u = state.uid;
  const wrapper = state.root.querySelector(`#${u}-wrapper`);
  if (wrapper) wrapper.classList.add("sw-mobile-mode-list");

  const cockpit = state.root.querySelector(`#${u}-cockpit`);
  if (cockpit) cockpit.classList.remove("sw-cockpit-collapsed");
  state.drawerCollapsed = false;

  const edgeTab = state.root.querySelector(`#${u}-edge-tab`);
  if (edgeTab) edgeTab.classList.remove("visible");

  state.root.classList.remove("sw-cockpit-is-collapsed");

  const mobileToggle = state.root.querySelector(`#${u}-mobile-view-toggle`);
  if (mobileToggle) {
    const iconSpan = mobileToggle.querySelector(".sw-mvt-icon");
    const textSpan = mobileToggle.querySelector(".sw-mvt-text");
    if (iconSpan) iconSpan.innerText = "🗺️";
    if (textSpan) textSpan.innerText = "Karte";
  }
}

function scrollToTopOfCockpit(state) {
  const u = state.uid;
  const cockpit = state.root.querySelector(`#${u}-cockpit`);
  const listEl = state.root.querySelector(`#${u}-drawer-list`);
  if (cockpit) cockpit.scrollTo({ top: 0, behavior: "smooth" });
  if (listEl) listEl.scrollTo({ top: 0, behavior: "smooth" });
}

function bindDrawerEvents(state) {
  const u = state.uid;
  const cockpit = state.root.querySelector(`#${u}-cockpit`);
  const collapseBtn = state.root.querySelector(`#${u}-cockpit-collapse-btn`);
  const edgeTab = state.root.querySelector(`#${u}-edge-tab`);
  const prevBtn = state.root.querySelector(`#${u}-page-prev`);
  const nextBtn = state.root.querySelector(`#${u}-page-next`);
  const sortSelect = state.root.querySelector(`#${u}-sort-select`);

  function setCockpitState(collapsed) {
    state.drawerCollapsed = collapsed;
    if (cockpit) {
      cockpit.classList.toggle("sw-cockpit-collapsed", collapsed);
    }
    if (edgeTab) {
      edgeTab.classList.toggle("visible", collapsed);
    }
    if (collapsed) {
      state.root.classList.add("sw-cockpit-is-collapsed");
    } else {
      state.root.classList.remove("sw-cockpit-is-collapsed");
    }
  }

  // Für externe Aufrufe (z.B. aus Detail-Modal) am state exponieren
  state.setCockpitState = setCockpitState;

  if (collapseBtn) {
    collapseBtn.addEventListener("click", () => {
      if (window.innerWidth <= 768) {
        exitMobileListMode(state);
      } else {
        setCockpitState(true);
      }
    });
  }

  if (edgeTab) {
    edgeTab.addEventListener("click", () => {
      setCockpitState(false);
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", () => {
      const val = sortSelect.value;
      state.sortBy = val;
      if (val === "name_asc") {
        state.filteredPois.sort((a, b) => a.name.localeCompare(b.name, "de"));
      } else if (val === "name_desc") {
        state.filteredPois.sort((a, b) => b.name.localeCompare(a.name, "de"));
      } else if (val === "dist_asc") {
        state.filteredPois.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
      }
      state.page = 0;
      renderDrawerList(state);
      if (state.catalogMode) renderCatalogGrid(state);
      scrollToTopOfCockpit(state);
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      if (state.page > 0) {
        state.page--;
        renderDrawerList(state);
        scrollToTopOfCockpit(state);
      }
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      const totalPages = Math.ceil(state.filteredPois.length / state.pageSize);
      if (state.page < totalPages - 1) {
        state.page++;
        renderDrawerList(state);
        scrollToTopOfCockpit(state);
      }
    });
  }
}

function bindCatalogEvents(state) {
  const u = state.uid;
  const backBtn = state.root.querySelector(`#${u}-catalog-back-btn`);
  if (backBtn) {
    backBtn.addEventListener("click", () => {
      toggleCatalogMode(state, false);
    });
  }
}

function toggleCatalogMode(state, forceState) {
  const u = state.uid;
  state.catalogMode = typeof forceState === "boolean" ? forceState : !state.catalogMode;

  const overlay = state.root.querySelector(`#${u}-catalog-overlay`);
  const toggleBtn = state.root.querySelector(`#${u}-catalog-toggle`);
  const btnIcon = state.root.querySelector(`#${u}-catalog-btn-icon`);
  const btnText = state.root.querySelector(`#${u}-catalog-btn-text`);

  const mobileToggle = state.root.querySelector(`#${u}-mobile-view-toggle`);
  if (mobileToggle) {
    mobileToggle.style.display = state.catalogMode ? "none" : "";
  }

  if (state.catalogMode) {
    if (overlay) overlay.classList.add("active");
    if (toggleBtn) toggleBtn.classList.add("active");
    if (btnIcon) btnIcon.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"></polygon><line x1="8" y1="2" x2="8" y2="18"></line><line x1="16" y1="6" x2="16" y2="22"></line></svg>';
    if (btnText) btnText.textContent = "Zur Karte";
    renderCatalogGrid(state);
  } else {
    if (overlay) overlay.classList.remove("active");
    if (toggleBtn) toggleBtn.classList.remove("active");
    if (btnIcon) btnIcon.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>';
    if (btnText) btnText.textContent = "Foto-Katalog";
    if (state.map) {
      setTimeout(() => state.map.invalidateSize(), 200);
    }
  }
}

// ===========================================================================
// Filterlogik & Live-Zähler
// ===========================================================================

function applyFilters(state) {
  const search = (state.filters.search || "").trim().toLowerCase();
  const wineType = state.filters.wineType || "alle";

  state.filteredPois = state.allPois.filter(poi => {
    // Freitextsuche
    if (search) {
      const full = `${poi.name} ${poi.description} ${poi.city} ${poi.street} ${(poi.wineCategories || []).join(" ")}`.toLowerCase();
      if (!full.includes(search)) return false;
    }

    // Erlebnisfilter
    if (wineType === "weingut" && !poi.isWeingut) return false;
    if (wineType === "vinothek" && !poi.isVinothek) return false;
    if (wineType === "besen" && !poi.isBesen) return false;
    if (wineType === "weinstube" && !poi.isWeinstube) return false;
    if (wineType === "probe" && !poi.isProbe) return false;

    return true;
  });

  // Sortierung anwenden
  const sortBy = state.sortBy || "dist_asc";
  if (sortBy === "name_asc") {
    state.filteredPois.sort((a, b) => a.name.localeCompare(b.name, "de"));
  } else if (sortBy === "name_desc") {
    state.filteredPois.sort((a, b) => b.name.localeCompare(a.name, "de"));
  } else if (sortBy === "dist_asc") {
    state.filteredPois.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
  }
}

function updateFilterCounts(state) {
  const u = state.uid;
  const search = (state.filters.search || "").trim().toLowerCase();

  // Zähler berechnen unter Berücksichtigung der aktuellen Freitextsuche
  let totalAll = 0, countWeingut = 0, countVinothek = 0, countBesen = 0, countWeinstube = 0, countProbe = 0;
  state.allPois.forEach(poi => {
    if (search) {
      const full = `${poi.name} ${poi.description} ${poi.city} ${poi.street} ${(poi.wineCategories || []).join(" ")}`.toLowerCase();
      if (!full.includes(search)) return;
    }
    totalAll++;
    if (poi.isWeingut) countWeingut++;
    if (poi.isVinothek) countVinothek++;
    if (poi.isBesen) countBesen++;
    if (poi.isWeinstube) countWeinstube++;
    if (poi.isProbe) countProbe++;
  });

  // KPIs aktualisieren (Schale 4)
  const kpiAll = state.root.querySelector(`#${u}-kpi-all`);
  const kpiWeingut = state.root.querySelector(`#${u}-kpi-weingut`);
  const kpiBesen = state.root.querySelector(`#${u}-kpi-besen`);
  const kpiVinothek = state.root.querySelector(`#${u}-kpi-vinothek`);

  if (kpiAll) kpiAll.textContent = state.allPois.length;
  if (kpiWeingut) kpiWeingut.textContent = state.allPois.filter(p => p.isWeingut).length;
  if (kpiBesen) kpiBesen.textContent = state.allPois.filter(p => p.isBesen).length;
  if (kpiVinothek) kpiVinothek.textContent = state.allPois.filter(p => p.isVinothek || p.isWeinstube).length;

  // Pills Zähler schreiben
  const cAlle = state.root.querySelector(`#${u}-count-alle`);
  const cWeingut = state.root.querySelector(`#${u}-count-weingut`);
  const cVinothek = state.root.querySelector(`#${u}-count-vinothek`);
  const cBesen = state.root.querySelector(`#${u}-count-besen`);
  const cWeinstube = state.root.querySelector(`#${u}-count-weinstube`);
  const cProbe = state.root.querySelector(`#${u}-count-probe`);

  if (cAlle) cAlle.textContent = totalAll;
  if (cWeingut) cWeingut.textContent = countWeingut;
  if (cVinothek) cVinothek.textContent = countVinothek;
  if (cBesen) cBesen.textContent = countBesen;
  if (cWeinstube) cWeinstube.textContent = countWeinstube;
  if (cProbe) cProbe.textContent = countProbe;

  // Active Klassen setzen
  const activeType = state.filters.wineType || "alle";
  const pills = state.root.querySelectorAll(".sw-pill-btn");
  pills.forEach(p => {
    const f = p.dataset.filter;
    if (f) {
      p.classList.toggle("active", f === activeType);
    }
  });

  // Reset Button sichtbar wenn Suche oder Filter aktiv
  const isAnyActive = !!search || activeType !== "alle";
  const resetBtn = state.root.querySelector(`#${u}-filter-reset`);
  if (resetBtn) resetBtn.style.display = isAnyActive ? "inline-flex" : "none";

  // Mobiles Dropdown aktualisieren
  const filterSelect = state.root.querySelector(`#${u}-filter-select`);
  const filterSelectReset = state.root.querySelector(`#${u}-filter-select-reset`);
  if (filterSelect) {
    filterSelect.value = activeType;
    filterSelect.classList.toggle("sw-filter-active", activeType !== "alle");
    if (filterSelectReset) {
      filterSelectReset.style.display = activeType !== "alle" ? "inline-flex" : "none";
    }

    const optAlle = filterSelect.querySelector('option[value="alle"]');
    const optWeingut = filterSelect.querySelector('option[value="weingut"]');
    const optVinothek = filterSelect.querySelector('option[value="vinothek"]');
    const optBesen = filterSelect.querySelector('option[value="besen"]');
    const optWeinstube = filterSelect.querySelector('option[value="weinstube"]');
    const optProbe = filterSelect.querySelector('option[value="probe"]');

    if (optAlle) optAlle.textContent = `🍷 Alle Weinorte (${totalAll})`;
    if (optWeingut) optWeingut.textContent = `🍇 Weingüter (${countWeingut})`;
    if (optVinothek) optVinothek.textContent = `🍾 Vinotheken (${countVinothek})`;
    if (optBesen) optBesen.textContent = `🌿 Besenwirtschaften (${countBesen})`;
    if (optWeinstube) optWeinstube.textContent = `🏮 Weinstuben (${countWeinstube})`;
    if (optProbe) optProbe.textContent = `🥂 Weinproben (${countProbe})`;
  }

  // Trefferzahlen in Cockpit & Tab
  const drawerCount = state.root.querySelector(`#${u}-drawer-count-title`);
  const edgeCount = state.root.querySelector(`#${u}-edge-count`);
  const mvtText = state.root.querySelector(`#${u}-mvt-text`);
  const countText = `${state.filteredPois.length}`;

  if (drawerCount) drawerCount.textContent = `Weinorte (${countText})`;
  if (edgeCount) edgeCount.textContent = countText;
  if (mvtText) {
    const wrapper = state.root.querySelector(`#${u}-wrapper`);
    if (wrapper && wrapper.classList.contains("sw-mobile-mode-list")) {
      mvtText.textContent = "Karte";
    } else {
      mvtText.textContent = `Weinorte (${countText})`;
    }
  }
}

// ===========================================================================
// Leaflet Map & Markercluster Integration
// ===========================================================================

async function initLeafletMap(state) {
  if (state.map || state.disposed) return;
  const u = state.uid;
  const mapEl = state.root.querySelector(`#${u}-map`);
  if (!mapEl) return;

  // Leaflet-Karte initialisieren
  state.map = L.map(mapEl, {
    center: [state.lat, state.lng],
    zoom: 11,
    zoomControl: false // zoom control wird unten rechts platziert
  });

  // Home / Reset Control unten rechts
  const HomeControl = L.Control.extend({
    options: { position: "bottomright" },
    onAdd: function() {
      const container = L.DomUtil.create("div", "sw-home-control-bar leaflet-bar");
      const btn = L.DomUtil.create("button", "sw-map-home-btn", container);
      btn.type = "button";
      btn.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>`;
      btn.title = `Ausgangsansicht (${escapeHtml(state.ort)}) wiederherstellen`;
      btn.setAttribute("aria-label", "Karte auf Ausgangsansicht zurücksetzen");
      L.DomEvent.disableClickPropagation(btn);
      L.DomEvent.disableScrollPropagation(btn);
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        state.map.flyTo([state.lat, state.lng], 11, { duration: 0.8 });
        state.map.closePopup();
      });
      return container;
    }
  });
  // 1. Zoom-Control unten rechts (zuerst hinzufügen)
  L.control.zoom({ position: "bottomright" }).addTo(state.map);

  // 2. Home / Reset Control DANACH hinzufügen, damit Leaflet es ÜBER dem Zoom-Control einhängt!
  state.map.addControl(new HomeControl());

  // OpenStreetMap Kacheln
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(state.map);

  // Markercluster-Gruppe
  if (typeof L.markerClusterGroup === "function") {
    state.clusterGroup = L.markerClusterGroup({
      maxClusterRadius: 45,
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
      iconCreateFunction: (cluster) => {
        const count = cluster.getChildCount();
        let sizeClass = "small";
        if (count >= 50) sizeClass = "large";
        else if (count >= 15) sizeClass = "medium";

        return L.divIcon({
          html: `<div><span>${count}</span></div>`,
          className: `marker-cluster marker-cluster-${sizeClass}`,
          iconSize: L.point(40, 40)
        });
      }
    });
    state.map.addLayer(state.clusterGroup);
  }

  // Zentrum / Heimatgemeinde Marker
  const centerIcon = L.divIcon({
    className: "sw-custom-svg-marker",
    html: createSvgPin("center", []),
    iconSize: [32, 42],
    iconAnchor: [16, 42],
    popupAnchor: [0, -42]
  });

  state.centerMarker = L.marker([state.lat, state.lng], { icon: centerIcon }).addTo(state.map);
  state.centerMarker.bindPopup(`
    <div class="p-1 text-center">
      <strong>${escapeHtml(state.ort)}</strong><br>
      <span class="text-muted small">Ausgangspunkt (${state.umkreis} km Umkreis)</span>
    </div>
  `);
}

function updateMapMarkers(state) {
  if (!state.map) return;
  const u = state.uid;

  if (state.clusterGroup) {
    state.clusterGroup.clearLayers();
  }
  state.markerMap.clear();

  state.filteredPois.forEach(poi => {
    if (!validCoordinates(poi.lat, poi.lng)) return;

    const svgHtml = createSvgPin("poi", poi.wineCategories);
    const pinIcon = L.divIcon({
      className: "sw-custom-svg-marker",
      html: svgHtml,
      iconSize: [32, 42],
      iconAnchor: [16, 42],
      popupAnchor: [0, -42]
    });

    const popupHtml = `
      <div style="min-width: 210px; max-width: 250px;">
        ${poi.imageUrl ? `<img src="${escapeHtml(poi.imageUrl)}" style="width:100%; height:90px; object-fit:cover; border-radius:6px; margin-bottom:8px;">` : ""}
        <h6 class="fw-bold mb-1" style="font-size:0.9rem;">${escapeHtml(poi.name)}</h6>
        <div class="text-muted small mb-2">${escapeHtml(poi.city || "")} ${poi.distanceKm !== null ? `&bull; <strong>${poi.distanceKm} km</strong>` : ""}</div>
        <div class="d-flex flex-wrap gap-1 mb-2">
          ${renderWineCardBadges(poi)}
        </div>
        <button class="btn btn-sm btn-primary w-100 py-1" data-sw-action="open-detail" data-sw-poi-id="${escapeHtml(poi.id)}">
          Details ansehen
        </button>
      </div>
    `;

    const marker = L.marker([poi.lat, poi.lng], { icon: pinIcon }).bindPopup(popupHtml);
    state.markerMap.set(poi.id, marker);

    if (state.clusterGroup) {
      state.clusterGroup.addLayer(marker);
    } else {
      marker.addTo(state.map);
    }
  });

  // Bounds anpassen wenn Punkte vorhanden
  if (state.filteredPois.length > 0 && state.map) {
    const validCoords = state.filteredPois.filter(p => validCoordinates(p.lat, p.lng)).map(p => [p.lat, p.lng]);
    if (validCoords.length > 0) {
      validCoords.push([state.lat, state.lng]);
      state.map.fitBounds(validCoords, { padding: [80, 80], maxZoom: 13 });
    }
  }
}

function focusPoiOnMap(state, poiId) {
  const marker = state.markerMap.get(poiId);
  const poi = state.allPois.find(p => p.id === poiId);
  if (!poi || !state.map) return;

  // Wenn Katalog-Modus aktiv ist, schließen
  if (state.catalogMode) {
    toggleCatalogMode(state, false);
  }

  // Auf Mobile: Listenmodus verlassen, damit Karte sichtbar wird
  exitMobileListMode(state);

  if (marker && state.clusterGroup) {
    state.clusterGroup.zoomToShowLayer(marker, () => {
      marker.openPopup();
    });
  } else if (validCoordinates(poi.lat, poi.lng)) {
    state.map.setView([poi.lat, poi.lng], 15);
  }
}

// ===========================================================================
// Trefferliste im Drawer (Links)
// ===========================================================================

function renderDrawerList(state) {
  const u = state.uid;
  const listEl = state.root.querySelector(`#${u}-drawer-list`);
  const prevBtn = state.root.querySelector(`#${u}-page-prev`);
  const nextBtn = state.root.querySelector(`#${u}-page-next`);
  const pageInfo = state.root.querySelector(`#${u}-page-info`);

  if (!listEl) return;

  const total = state.filteredPois.length;
  if (total === 0) {
    listEl.innerHTML = `
      <div class="text-center py-5 text-muted">
        <div class="h5 mb-2">Keine Treffer</div>
        <p class="small mb-0">Bitte Filtereinstellungen anpassen oder Suchbegriff ändern.</p>
      </div>
    `;
    if (prevBtn) prevBtn.disabled = true;
    if (nextBtn) nextBtn.disabled = true;
    if (pageInfo) pageInfo.textContent = "0 von 0";
    return;
  }

  const startIdx = state.page * state.pageSize;
  const pagePois = state.filteredPois.slice(startIdx, startIdx + state.pageSize);
  const totalPages = Math.ceil(total / state.pageSize);

  if (pageInfo) pageInfo.textContent = `Seite ${state.page + 1} von ${totalPages}`;
  if (prevBtn) prevBtn.disabled = state.page === 0;
  if (nextBtn) nextBtn.disabled = state.page >= totalPages - 1;

  let html = "";
  pagePois.forEach(poi => {
    html += `
      <div class="sw-clean-card" role="button" tabindex="0" aria-label="${escapeHtml(poi.name)} auf der Karte anzeigen" data-sw-action="focus-poi" data-sw-poi-id="${escapeHtml(poi.id)}">
        ${poi.imageUrl ? `
          <img src="${escapeHtml(poi.imageUrl)}" class="sw-card-thumb" alt="${escapeHtml(poi.name)}" loading="lazy">
        ` : `
          <div class="sw-card-thumb-placeholder">🍷</div>
        `}
        <div class="sw-card-content">
          <div>
            <div class="sw-card-heading" title="${escapeHtml(poi.name)}">${escapeHtml(poi.name)}</div>
            <div class="sw-card-meta">
              ${poi.city ? escapeHtml(poi.city) : ""} ${poi.distanceKm !== null ? `&bull; <strong>${poi.distanceKm} km</strong>` : ""}
            </div>
            <div class="sw-badge-row">
              ${renderWineCardBadges(poi)}
            </div>
          </div>
          <div class="sw-card-btn-row">
            <button class="sw-btn-detail-link" data-sw-action="open-detail" data-sw-poi-id="${escapeHtml(poi.id)}">
              Details ansehen &raquo;
            </button>
          </div>
        </div>
      </div>
    `;
  });

  listEl.innerHTML = html;
  listEl.scrollTop = 0;
}

// ===========================================================================
// Vollbild-Katalog-Modus (3-Spalten-Gitter)
// ===========================================================================

function renderCatalogGrid(state) {
  const u = state.uid;
  const gridEl = state.root.querySelector(`#${u}-catalog-grid`);
  const titleEl = state.root.querySelector(`#${u}-catalog-title`);

  if (!gridEl) return;

  const total = state.filteredPois.length;
  if (titleEl) titleEl.textContent = `Weinorte Katalog (${total})`;

  if (total === 0) {
    gridEl.innerHTML = `
      <div class="text-center py-5 text-muted col-12">
        <div class="h4 mb-2">Keine Weinorte gefunden</div>
        <p class="small mb-0">Bitte Filtereinstellungen anpassen.</p>
      </div>
    `;
    return;
  }

  let html = state.sourceLimitReached
    ? '<div class="sw-source-limit-notice" role="status">Die DZT-Abfrage liefert höchstens 300 Einträge (die nächstgelegenen im Umkreis); möglicherweise gibt es weitere. „Alle“ umfasst den geladenen Bestand.</div>'
    : "";
  const catalogPois = state.filteredPois;

  catalogPois.forEach((poi, idx) => {
    html += `
      <div class="sw-catalog-card" role="button" tabindex="0" aria-label="Details zu ${escapeHtml(poi.name)} öffnen" data-sw-action="open-detail" data-sw-poi-id="${escapeHtml(poi.id)}">
        <div class="sw-catalog-img-wrap">
          ${poi.imageUrl ? `
            <img src="${escapeHtml(poi.imageUrl)}" class="sw-catalog-img" alt="${escapeHtml(poi.name)}" ${idx < 12 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'} onerror="this.onerror=null; this.parentElement.innerHTML='<div class=\\'w-100 h-100 d-flex align-items-center justify-content-center bg-light text-muted fs-1\\'>🍷</div>'">
          ` : `
            <div class="w-100 h-100 d-flex align-items-center justify-content-center bg-light text-muted fs-1">🍷</div>
          `}
          ${poi.distanceKm !== null ? `
            <span class="sw-catalog-dist-badge">${poi.distanceKm} km</span>
          ` : ""}
        </div>
        <div class="sw-catalog-body">
          <h3 class="sw-catalog-card-title">${escapeHtml(poi.name)}</h3>
          <div class="text-muted small mb-2">${poi.city ? escapeHtml(poi.city) : ""} ${poi.region ? `(${escapeHtml(poi.region)})` : ""}</div>
          <p class="sw-catalog-card-desc">${escapeHtml(poi.description || "Keine Kurzbeschreibung verfügbar.")}</p>
          <div class="sw-badge-row">
            ${renderWineCardBadges(poi)}
          </div>
          <div class="sw-catalog-actions">
            <button class="btn btn-sm btn-outline-primary flex-grow-1" data-sw-action="focus-poi" data-sw-poi-id="${escapeHtml(poi.id)}">
              Auf Karte
            </button>
            <button class="btn btn-sm btn-primary flex-grow-1" data-sw-action="open-detail" data-sw-poi-id="${escapeHtml(poi.id)}">
              Details
            </button>
          </div>
        </div>
      </div>
    `;
  });

  gridEl.innerHTML = html;
}

// ===========================================================================
// Detail-Modal & ODTA JSON-LD Export (Option 3A: Vollbild/XL Hero)
// ===========================================================================

function openDetailModal(state, poiId) {
  const poi = state.allPois.find(p => p.id === poiId);
  if (!poi) return;
  const u = state.uid;

  const modalEl = document.getElementById(`${u}-detail-modal`);
  const modalContent = document.getElementById(`${u}-detail-modal-content`);
  if (!modalEl || !modalContent) return;

  const rawJson = JSON.stringify(poi.raw || {}, null, 2);

  modalContent.innerHTML = `
    ${poi.imageUrl ? `
      <div class="sw-detail-hero-wrap" id="${u}-detail-hero" style="cursor: pointer;" title="Tippen für Vollbild-Galerie">
        <img src="${escapeHtml(poi.imageUrl)}" class="sw-detail-hero-img" alt="${escapeHtml(poi.name)}">
        <div class="sw-detail-hero-gradient"></div>
        <button type="button" class="sw-detail-close-btn" data-bs-dismiss="modal" aria-label="Schließen" title="Schließen">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
        <div class="sw-detail-hero-gallery-badge">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
          <span>${(poi.images && poi.images.length > 1) ? `1 von ${poi.images.length} Fotos` : "Vollbildansicht"}</span>
          <span class="sw-gallery-zoom-hint">🔍</span>
        </div>
        <div class="sw-detail-hero-caption">
          <h2 class="sw-detail-hero-title">${escapeHtml(poi.name)}</h2>
          <div class="sw-detail-hero-subtitle">
            ${poi.city ? escapeHtml(poi.city) : ""} ${poi.region ? `(${escapeHtml(poi.region)})` : ""}
            ${poi.distanceKm !== null ? ` &bull; <strong>${poi.distanceKm} km entfernt</strong>` : ""}
          </div>
        </div>
        ${renderImageRightsMarkup(poi.images && poi.images[0])}
      </div>
    ` : `
      <div class="modal-header border-0 pb-0">
        <h3 class="modal-title fw-bold text-truncate pe-3">${escapeHtml(poi.name)}</h3>
        <button type="button" class="sw-detail-close-btn sw-detail-close-btn-inline" data-bs-dismiss="modal" aria-label="Schließen" title="Schließen">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>
    `}

    <div class="modal-body p-4">
      <div class="d-flex flex-wrap gap-2 mb-4">
        ${renderWineBadges(poi)}
      </div>

      <div class="mb-4">
        <h5 class="fw-bold mb-2">Über dieses Weingut / diesen Weinort</h5>
        <p class="text-secondary fs-6" style="line-height: 1.7;">
          ${escapeHtml(poi.description || "Für diesen Weinort liegt im DZT Knowledge Graph keine ausführliche Beschreibung vor.")}
        </p>
      </div>

      <div class="row g-3 mb-4">
        <div class="col-12 col-md-6">
          <div class="p-3 bg-light rounded-3 h-100">
            <h6 class="fw-bold mb-2">Adresse & Lage</h6>
            <div class="small text-muted">
              ${poi.street ? `<div>${escapeHtml(poi.street)}</div>` : ""}
              ${poi.postalCode || poi.city ? `<div>${escapeHtml(poi.postalCode || "")} ${escapeHtml(poi.city || "")}</div>` : ""}
              ${poi.region ? `<div>${escapeHtml(poi.region)}</div>` : ""}
              ${poi.distanceKm !== null ? `<div class="mt-2 text-primary fw-semibold">&bull; ${poi.distanceKm} km von ${escapeHtml(state.ort)} entfernt</div>` : ""}
            </div>
          </div>
        </div>
        <div class="col-12 col-md-6">
          <div class="p-3 bg-light rounded-3 h-100 d-flex flex-column justify-content-between">
            <div>
              <h6 class="fw-bold mb-2">Kontakt & Navigation</h6>
              <div class="small text-muted mb-2">
                ${poi.telephone ? `<div class="mb-1"><strong>Tel:</strong> <a href="tel:${escapeHtml(poi.telephone)}" class="text-decoration-none">${escapeHtml(poi.telephone)}</a></div>` : ""}
                ${poi.url ? `<div class="mb-1"><strong>Web:</strong> ${safeHttpUrl(poi.url) ? `<a href="${escapeHtml(safeHttpUrl(poi.url))}" target="_blank" rel="noopener noreferrer" class="text-decoration-none text-truncate d-inline-block mw-100">${escapeHtml(poi.url)}</a>` : `<span class="text-truncate d-inline-block mw-100">${escapeHtml(poi.url)}</span>`}</div>` : ""}
                ${poi.hasMenu ? `<div class="mb-1"><strong>Karte/Weine:</strong> ${safeHttpUrl(poi.hasMenu) ? `<a href="${escapeHtml(safeHttpUrl(poi.hasMenu))}" target="_blank" rel="noopener noreferrer" class="text-decoration-none">Speise- & Weinkarte ansehen ↗</a>` : `<span class="text-decoration-none">Speise- & Weinkarte ansehen ↗</span>`}</div>` : ""}
              </div>
            </div>
            ${validCoordinates(poi.lat, poi.lng) ? `
              <a href="https://www.google.com/maps/dir/?api=1&destination=${poi.lat},${poi.lng}" 
                 target="_blank" rel="noopener noreferrer" 
                 class="btn btn-sm btn-outline-secondary w-100 d-inline-flex align-items-center justify-content-center gap-1 mt-2">
                <span>Google Maps Route</span> <span>↗</span>
              </a>
            ` : `<button class="btn btn-sm btn-outline-secondary w-100 mt-2" disabled>Keine Koordinaten</button>`}
          </div>
        </div>
      </div>

      ${renderDataRights(poi)}

      <!-- ODTA Rohdaten Akkordeon -->
      <div class="accordion mb-2" id="${u}-accordion-raw">
        <div class="accordion-item border-0 bg-light rounded-3">
          <h2 class="accordion-header">
            <button class="accordion-button collapsed bg-light rounded-3 py-2 px-3 small fw-semibold text-muted" type="button" data-bs-toggle="collapse" data-bs-target="#${u}-collapse-raw">
              <span>{ } ODTA / schema.org Rohdaten (JSON-LD)</span>
            </button>
          </h2>
          <div id="${u}-collapse-raw" class="accordion-collapse collapse" data-bs-parent="#${u}-accordion-raw">
            <div class="accordion-body p-2">
              <pre class="p-2 mb-2 bg-white rounded border small" style="max-height: 200px; overflow-y: auto;"><code>${escapeHtml(rawJson)}</code></pre>
              <button class="btn btn-sm btn-outline-secondary py-1" data-sw-copy="${escapeHtml(rawJson)}">
                In Zwischenablage kopieren
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="modal-footer border-0 bg-light d-flex justify-content-between p-3">
      <button type="button" class="btn btn-primary d-inline-flex align-items-center gap-2 px-3" id="${u}-detail-show-on-map">
        <span>Auf Karte anzeigen</span>
      </button>
      <button type="button" class="btn btn-outline-secondary px-3" data-bs-dismiss="modal">Schließen</button>
    </div>
  `;

  if (window.bootstrap && window.bootstrap.Modal) {
    const modal = window.bootstrap.Modal.getOrCreateInstance(modalEl);

    const showOnMapBtn = modalContent.querySelector(`#${u}-detail-show-on-map`);
    if (showOnMapBtn) {
      showOnMapBtn.addEventListener("click", () => {
        // Modal schließen
        modal.hide();
        // Falls im Katalogmodus, zur Karte wechseln
        if (state.catalogMode) {
          toggleCatalogMode(state, false);
        }
        // Cockpit öffnen falls eingeklappt
        if (typeof state.setCockpitState === "function") {
          state.setCockpitState(false);
        }
        // Marker zentrieren und Popup öffnen
        focusPoiOnMap(state, poi.id);
      });
    }

    const closeBtns = modalContent.querySelectorAll(".sw-detail-close-btn");
    closeBtns.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
      });
    });

    const heroWrap = modalContent.querySelector(`#${u}-detail-hero`);
    if (heroWrap) {
      heroWrap.addEventListener("click", (e) => {
        if (e.target.closest("a") || e.target.closest(".sw-detail-close-btn") || e.target.closest(".sw-detail-hero-close") || e.target.closest(".btn-close")) return;
        openLightbox(poi, 0);
      });
    }

    modal.show();
  }
}

// ===========================================================================
// Vollbild-Bildergalerie / Lightbox (Entscheidung 2A)
// ===========================================================================

function openLightbox(poi, initialIndex = 0) {
  const images = (poi.images && poi.images.length > 0)
    ? poi.images
    : (poi.imageUrl ? [{ url: poi.imageUrl, license: poi.imageLicense, copyright: poi.imageCopyright }] : []);

  if (images.length === 0) return;

  let currentIndex = initialIndex;
  if (currentIndex < 0 || currentIndex >= images.length) currentIndex = 0;

  // Vorhandene Galerie samt Tastatur-Handler bereinigen
  if (typeof window.__swActiveLightboxCleanup === "function") window.__swActiveLightboxCleanup();
  const existing = document.getElementById("sw-lightbox-overlay");
  if (existing) existing.remove();

  const lightbox = document.createElement("div");
  lightbox.id = "sw-lightbox-overlay";
  lightbox.className = "sw-lightbox-overlay";
  lightbox.setAttribute("role", "dialog");
  lightbox.setAttribute("aria-label", "Vollbild Galerie");
  lightbox.innerHTML = `
    <div class="sw-lightbox-backdrop"></div>
    <div class="sw-lightbox-top-bar">
      <div class="sw-lightbox-counter">${images.length > 1 ? `${currentIndex + 1} / ${images.length}` : ""}</div>
      <button class="sw-lightbox-close-btn" aria-label="Schließen" title="Schließen (Esc)">✕</button>
    </div>
    <div class="sw-lightbox-content">
      ${images.length > 1 ? `<button class="sw-lightbox-nav-btn sw-lightbox-prev" aria-label="Vorheriges Bild" title="Vorheriges Bild (Pfeiltaste links)">‹</button>` : ""}
      <div class="sw-lightbox-img-container">
        <img src="${escapeHtml(images[currentIndex].url)}" class="sw-lightbox-img" alt="${escapeHtml(poi.name)}" />
      </div>
      ${images.length > 1 ? `<button class="sw-lightbox-nav-btn sw-lightbox-next" aria-label="Nächstes Bild" title="Nächstes Bild (Pfeiltaste rechts)">›</button>` : ""}
    </div>
    <div class="sw-lightbox-bottom-bar">
      <div class="sw-lightbox-title">${escapeHtml(poi.name)}</div>
      <div class="sw-lightbox-caption">
        ${renderImageRightsMarkup(images[currentIndex])}
      </div>
    </div>
  `;

  document.body.appendChild(lightbox);
  // Sanftes Einblenden via requestAnimationFrame
  requestAnimationFrame(() => lightbox.classList.add("sw-lightbox-open"));

  // Alle Bilder des POIs vorab im Hintergrund laden & decodieren (kein Flackern)
  images.forEach((img) => {
    if (img && img.url) {
      const pre = new Image();
      pre.src = img.url;
      if (pre.decode) pre.decode().catch(() => {});
    }
  });

  let isTransitioning = false;

  function updateImage(idx, direction = 1) {
    if (isTransitioning) return;
    if (idx < 0) idx = images.length - 1;
    if (idx >= images.length) idx = 0;
    if (idx === currentIndex) return;

    const imgEl = lightbox.querySelector(".sw-lightbox-img");
    const counterEl = lightbox.querySelector(".sw-lightbox-counter");
    const captionEl = lightbox.querySelector(".sw-lightbox-caption");

    if (!imgEl) {
      currentIndex = idx;
      return;
    }

    isTransitioning = true;
    const slideOutClass = direction > 0 ? "sw-img-slide-out-left" : "sw-img-slide-out-right";
    const slideInClass = direction > 0 ? "sw-img-slide-in-right" : "sw-img-slide-in-left";

    // 1. Altes Bild gleitet weich aus
    imgEl.classList.add(slideOutClass);

    // 2. Neues Bild vorab decodieren, damit die Dimensionen sofort stabil sind
    const nextItem = images[idx];
    const tempImg = new Image();
    tempImg.src = nextItem.url;

    const applyNewImage = () => {
      currentIndex = idx;
      imgEl.src = nextItem.url;
      if (counterEl && images.length > 1) {
        counterEl.textContent = `${currentIndex + 1} / ${images.length}`;
      }
      if (captionEl) captionEl.innerHTML = renderImageRightsMarkup(nextItem);

      // Sofortige Positionierung am Einstiegspunkt ohne Transition
      imgEl.style.transition = "none";
      imgEl.classList.remove(slideOutClass);
      imgEl.classList.add(slideInClass);
      void imgEl.offsetWidth; // Layout-Reflow erzwingen

      // Double-RAF: Stellt sicher, dass der Browser die Startposition vor der Transition rendert
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          imgEl.style.transition = "";
          imgEl.classList.remove(slideInClass);
          setTimeout(() => {
            isTransitioning = false;
          }, 220);
        });
      });
    };

    // Nach dem Ausblenden (120ms) das neue, decodierte Bild einblenden
    setTimeout(() => {
      if (tempImg.decode) {
        tempImg.decode().then(applyNewImage).catch(applyNewImage);
      } else if (tempImg.complete) {
        applyNewImage();
      } else {
        tempImg.onload = applyNewImage;
        tempImg.onerror = applyNewImage;
      }
    }, 120);
  }

  let lightboxRemovalTimer = null;
  let keydownAttached = false;
  function removeLightboxKeydown() {
    if (!keydownAttached) return;
    document.removeEventListener("keydown", handleKeydown);
    keydownAttached = false;
  }
  function cleanupLightbox() {
    removeLightboxKeydown();
    if (lightboxRemovalTimer !== null) clearTimeout(lightboxRemovalTimer);
    if (lightbox && lightbox.parentNode) lightbox.remove();
    if (window.__swActiveLightboxCleanup === cleanupLightbox) window.__swActiveLightboxCleanup = null;
  }
  function closeLightbox() {
    lightbox.classList.remove("sw-lightbox-open");
    removeLightboxKeydown();
    lightboxRemovalTimer = setTimeout(() => {
      if (lightbox && lightbox.parentNode) lightbox.remove();
      if (window.__swActiveLightboxCleanup === cleanupLightbox) window.__swActiveLightboxCleanup = null;
    }, 250);
  }

  function handleKeydown(e) {
    if (e.key === "Escape") {
      closeLightbox();
    } else if (e.key === "ArrowLeft" && images.length > 1) {
      updateImage(currentIndex - 1, -1);
    } else if (e.key === "ArrowRight" && images.length > 1) {
      updateImage(currentIndex + 1, 1);
    }
  }

  document.addEventListener("keydown", handleKeydown);
  keydownAttached = true;
  window.__swActiveLightboxCleanup = cleanupLightbox;

  // Buttons & Backdrop
  const closeBtn = lightbox.querySelector(".sw-lightbox-close-btn");
  if (closeBtn) {
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeLightbox();
    });
  }

  const backdrop = lightbox.querySelector(".sw-lightbox-backdrop");
  if (backdrop) {
    backdrop.addEventListener("click", closeLightbox);
  }

  const prevBtn = lightbox.querySelector(".sw-lightbox-prev");
  if (prevBtn) {
    prevBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      updateImage(currentIndex - 1, -1);
    });
  }

  const nextBtn = lightbox.querySelector(".sw-lightbox-next");
  if (nextBtn) {
    nextBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      updateImage(currentIndex + 1, 1);
    });
  }

  // Mobile Touch/Swipe Gesten (Option 2A & 3A)
  let touchStartX = 0;
  let touchStartY = 0;
  lightbox.addEventListener("touchstart", (e) => {
    if (e.touches && e.touches.length === 1) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }
  }, { passive: true });

  lightbox.addEventListener("touchend", (e) => {
    if (e.changedTouches && e.changedTouches.length === 1) {
      const deltaX = e.changedTouches[0].clientX - touchStartX;
      const deltaY = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(deltaX) > 40 && Math.abs(deltaX) > Math.abs(deltaY)) {
        if (deltaX < 0 && images.length > 1) {
          updateImage(currentIndex + 1, 1);
        } else if (deltaX > 0 && images.length > 1) {
          updateImage(currentIndex - 1, -1);
        }
      }
    }
  }, { passive: true });
}

// ===========================================================================
// Dynamischer QR-Code Generator & Modal (Option 4A)
// ===========================================================================

async function openQrModal(state) {
  let modalEl = document.getElementById("sw-qr-modal");
  if (!modalEl) {
    modalEl = document.createElement("div");
    modalEl.className = "modal fade sw-qr-modal";
    modalEl.id = "sw-qr-modal";
    modalEl.tabIndex = -1;
    modalEl.setAttribute("aria-hidden", "true");
    modalEl.innerHTML = `
      <div class="modal-dialog modal-dialog-centered modal-sm">
        <div class="modal-content border-0 shadow-lg text-center sw-qr-modal-content">
          <div class="modal-header border-0 pb-0 justify-content-end">
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Schließen"></button>
          </div>
          <div class="modal-body px-4 pt-1 pb-4" id="sw-qr-modal-body"></div>
        </div>
      </div>
    `;
    document.body.appendChild(modalEl);
  }

  const modalBody = modalEl.querySelector("#sw-qr-modal-body");
  if (!modalBody) return;

  try {
    await ensureQrCodeLoaded();
  } catch (err) {
    console.warn("QR code library load error:", err);
  }

  // URL dynamisch aus aktueller Instanz erzeugen (immer mit #startseite)
  const currentUrl = window.location.href.split("#")[0] + "#startseite";

  let svgHtml = "";
  if (typeof window.qrcode === "function") {
    try {
      const qr = window.qrcode(0, "M");
      qr.addData(currentUrl);
      qr.make();
      svgHtml = qr.createSvgTag({ scalable: true });
    } catch (e) {
      console.error("QR generation failed:", e);
    }
  }

  modalBody.innerHTML = `
    <div class="sw-qr-icon-wrap">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
        <rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect>
        <line x1="12" y1="18" x2="12.01" y2="18"></line>
      </svg>
    </div>
    <h3 class="h5 fw-bold text-dark mt-2 mb-1">Auf Smartphone öffnen</h3>
    <p class="small text-secondary mb-3" style="line-height: 1.4;">
      Scanne den QR-Code mit der Smartphone-Kamera, um diesen Weinführer direkt mobil aufzurufen.
    </p>
    <div class="sw-qr-svg-card mb-3">
      ${svgHtml || '<div class="text-danger small">QR-Code konnte nicht geladen werden</div>'}
    </div>
    <div class="d-flex flex-column gap-2 mt-1">
      <button class="btn btn-primary rounded-pill py-2 px-3 fw-semibold d-inline-flex align-items-center justify-content-center gap-2" id="sw-qr-copy-btn">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
        </svg>
        <span id="sw-qr-copy-text">Link kopieren</span>
      </button>
      <span class="text-muted text-truncate px-2" style="font-size: 0.75rem;" title="${escapeHtml(currentUrl)}">
        ${escapeHtml(currentUrl)}
      </span>
    </div>
  `;

  const copyBtn = document.getElementById("sw-qr-copy-btn");
  const copyText = document.getElementById("sw-qr-copy-text");
  if (copyBtn && copyText) {
    copyBtn.addEventListener("click", () => {
      const finish = () => {
        copyText.textContent = "Kopiert! ✓";
        setTimeout(() => {
          const t = document.getElementById("sw-qr-copy-text");
          if (t) t.textContent = "Link kopieren";
        }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(currentUrl).then(finish).catch(() => {
          fallbackClipboardCopy(currentUrl);
          finish();
        });
      } else {
        fallbackClipboardCopy(currentUrl);
        finish();
      }
    });
  }

  if (window.bootstrap && window.bootstrap.Modal) {
    const modalInst = window.bootstrap.Modal.getOrCreateInstance(modalEl);
    modalInst.show();
  }
}

function fallbackClipboardCopy(text) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  } catch (_) {}
}

function ensureQrNavMenuItem(state) {
  if (typeof document === "undefined" || !document.querySelector) return;
  const navList = document.querySelector("#offcanvasNavbar .navbar-nav");
  if (!navList) return;
  if (navList.querySelector(".sw-nav-item-qr")) return;

  const qrLi = document.createElement("li");
  qrLi.className = "nav-item sw-nav-item-qr";
  qrLi.innerHTML = `
    <a class="nav-link sw-nav-link-qr" href="#" role="button" aria-label="Auf Smartphone öffnen">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" class="me-2">
        <rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect>
        <line x1="12" y1="18" x2="12.01" y2="18"></line>
      </svg>
      <span>Auf Smartphone öffnen</span>
    </a>
  `;
  const link = qrLi.querySelector("a");
  if (link) {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const offcanvasEl = document.getElementById("offcanvasNavbar");
      if (offcanvasEl && window.bootstrap && window.bootstrap.Offcanvas) {
        const oc = window.bootstrap.Offcanvas.getInstance(offcanvasEl);
        if (oc) oc.hide();
      }
      openQrModal(state || window.__swCachedState);
    });
  }
  navList.appendChild(qrLi);
}

// Globales Offcanvas & Burger-Menü Setup
if (typeof document !== "undefined") {
  const initGlobalMenu = () => {
    ensureGlobalOffcanvasSetup();
    ensureQrNavMenuItem();
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGlobalMenu);
  } else {
    initGlobalMenu();
  }

  // Vor dem Öffnen in der Capture-Phase sicherstellen, dass das Offcanvas an document.body liegt
  document.addEventListener("click", (e) => {
    const toggler = e.target.closest('[data-bs-toggle="offcanvas"][data-bs-target="#offcanvasNavbar"], .navbar-toggler');
    if (toggler) {
      ensureGlobalOffcanvasSetup();
    }
  }, true);
}

// ===========================================================================
// Hilfsfunktionen & Error Rendering
// ===========================================================================

function renderCoordinateError(root, error) {
  if (!root) return;
  root.innerHTML = `<div class="container py-5"><div class="alert alert-warning" role="alert">
    <h2 class="h5">Standort kann nicht bestimmt werden</h2>
    <p class="mb-0">${escapeHtml(error && error.message ? error.message : "Bitte Ort oder Koordinaten prüfen.")}</p>
  </div></div>`;
}

function renderErrorMessage(state, message) {
  // Portfolio-Standardfehleranzeige (Variante A, E0–E15) statt eigener Fehlerbox.
  renderOdasFehler(state.root, new Error(message), {
    url: getOdasApiUrl(state.config, "dztsparql"),
    label: "SPARQL-Endpunkt (DZT)",
    typLabel: "Wissensdatenbank (SPARQL)",
    erwarteterTyp: "sparql",
  });
}

function isKeineDatenquelleKonfiguriert(targetUrl) {
  const quelle = String(targetUrl || "").trim();
  return !quelle || /^\{\{.*\}\}$/.test(quelle) || /^<.*>$/.test(quelle);
}

const TYP_BEZEICHNUNG = {
  "ckan-dkan-ds": "Tabellen-API mit Daten-ID",
  "ckan-ps": "Datensatz-API",
  "ckan-dl": "Datei-Download",
  "ods21": "Open-Data-Suche (API v2.1)",
  "wfs": "Kartendienst (WFS)",
  "sparql": "Wissensdatenbank (SPARQL)",
  "csv-zip": "Statische Datei"
}

function validateUrlTypErwartung(url, erwarteterTyp) {
  const u = String(url || "");
  if (!erwarteterTyp || isKeineDatenquelleKonfiguriert(u)) return null;
  const checks = {
    "ckan-dkan-ds": /\/api\/3\/action\/datastore_search\?resource_id=/i,
    "ckan-ps": /\/api\/3\/action\/package_show\?id=/i,
    "ckan-dl": /\/dataset\/.*\/resource\/.*\/download\//i,
    "ods21": /\/api\/explore\/v2\.1\//i,
    "wfs": /service=WFS/i,
    "sparql": /\/api\/ts\/v1\/kg\/sparql/i,
    "csv-zip": /\.(csv|json|zip)(\?|$)/i
  };
  const re = checks[erwarteterTyp];
  if (!re) return null;
  if (!re.test(u)) {
    const soll = TYP_BEZEICHNUNG[erwarteterTyp] || erwarteterTyp;
    return `Typ passt nicht: erwartet „${soll}", erhalten „${u.slice(0, 60)}…". Prüfen Sie den Hilfe-Tooltip bei „URLs zu Datenressourcen".`;
  }
  return null;
}

function classifyOdasFehler(error, kontext = {}) {
  const msg = String((error && error.message) || error || "");
  const url = String(kontext.url || "");
  const label = String(kontext.label || "Datenressource");
  const typLabel = String(kontext.typLabel || TYP_BEZEICHNUNG[kontext.erwarteterTyp] || "Datenquelle");
  if (/Keine Datenquelle konfiguriert/i.test(msg) || isKeineDatenquelleKonfiguriert(url)) {
    return {
      kind: "KEINE_QUELLE",
      titel: "Es ist keine Datenquelle konfiguriert.",
      hinweis: `Prüfen Sie unter „URLs zu Datenressourcen → ${label}", ob eine gültige ${typLabel}-URL eingetragen ist (Hilfe-Tooltip beachten).`,
      detail: msg,
      alertClass: "alert-info"
    };
  }
  if (/Typ passt nicht: erwartet/i.test(msg)) {
    return {
      kind: "TYP_MISMATCH",
      titel: msg,
      hinweis: `Diese App erwartet ${typLabel}. Korrigieren Sie die URL gemäß Hilfe-Tooltip (Beispiel dort).`,
      detail: msg,
      alertClass: "alert-danger"
    };
  }
  if (/URL origin not allowed/i.test(msg)) {
    return {
      kind: "PROXY_ORIGIN",
      titel: "ODAS-Proxy blockiert: Ziel-Origin nicht freigegeben.",
      hinweis: "Tragen Sie die Ziel-Origin als eigenen Eintrag unter „URLs zu Datenressourcen“ ein oder prüfen Sie proxyAktiv.",
      detail: msg,
      alertClass: "alert-danger"
    };
  }
  if (/ODAS-Proxy-Fehler/i.test(msg) || /kein content-String/i.test(msg)) {
    return {
      kind: "PROXY_HTTP",
      titel: msg,
      hinweis: "Prüfen Sie proxyAktiv und Erreichbarkeit im ODAS-Live-System (lokal 404 ist normal).",
      detail: msg,
      alertClass: "alert-danger"
    };
  }
  // Nur der Proxy-Helfer (Apps mit proxyAktiv) meldet "Direkter Datenabruf fehlgeschlagen".
  if (/Direkter Datenabruf fehlgeschlagen/i.test(msg)) {
    const corsHint = /Failed to fetch/i.test(msg) ? " – vermutlich CORS blockiert → im ODAS-Live proxyAktiv=ja." : "";
    return {
      kind: "DIREKT_CORS_HTTP",
      titel: msg,
      hinweis: `Prüfen Sie URL und CORS der Quelle${corsHint}`,
      detail: msg,
      alertClass: "alert-danger"
    };
  }
  if (/Failed to fetch/i.test(msg)) {
    return {
      kind: "NETZWERK",
      titel: msg,
      hinweis: "Die Quelle war nicht erreichbar. Prüfen Sie Internetverbindung und Erreichbarkeit der Quelle.",
      detail: msg,
      alertClass: "alert-danger"
    };
  }
  if (/liefert kein JSON/i.test(msg) || /HTML-Seite|CSV-|leere Antwort|unlesbaren/i.test(msg)) {
    return {
      kind: "PAYLOAD_TYP",
      titel: msg,
      hinweis: "Tragen Sie den passenden Endpunkt ein – nicht die Datensatzseite (/dataset/…) – Hilfe-Tooltip beachten.",
      detail: msg,
      alertClass: "alert-danger"
    };
  }
  if (/CKAN.*Fehler|success:false/i.test(msg)) {
    return {
      kind: "CKAN_API",
      titel: msg,
      hinweis: "Prüfen Sie Daten-ID / Datensatz-ID (existiert die Tabelle/Datei noch auf dem Portal?).",
      detail: msg,
      alertClass: "alert-danger"
    };
  }
  if (/\b404\b/.test(msg)) {
    return {
      kind: "HTTP_404",
      titel: msg,
      hinweis: "Die angefragte Adresse wurde nicht gefunden (404). Prüfen Sie, ob URL und Datensatz noch existieren. Lokal ohne ODAS gibt es weder Proxy noch Relay – Abrufe darüber enden dort mit 404.",
      detail: msg,
      alertClass: "alert-danger"
    };
  }
  return {
    kind: "UNBEKANNT",
    titel: msg || "Unbekannter Fehler beim Laden.",
    hinweis: "Prüfen Sie Konfiguration und Erreichbarkeit der Quelle.",
    detail: msg,
    alertClass: "alert-danger"
  };
}

function renderOdasFehler(container, error, kontext = {}) {
  if (!container) return;
  const typWarn = validateUrlTypErwartung(kontext.url, kontext.erwarteterTyp);
  if (typWarn && !/Typ passt nicht/i.test(String(error && error.message))) {
    error = new Error(typWarn);
  }
  const info = classifyOdasFehler(error, kontext);
  const url = String(kontext.url || "");
  const urlZeile = url ? `<p class="mb-1 small text-muted">Konfigurierte URL: <code>${escapeHtml(url.length > 80 ? url.slice(0, 80) + "…" : url)}</code></p>` : "";
  const titel = kontext.leer ? "Keine Datensätze gefunden." : info.titel;
  const alertClass = kontext.leer ? "alert-info" : info.alertClass;
  container.innerHTML = `<div class="alert ${alertClass}" role="alert"><strong>${escapeHtml(titel)}</strong><p class="mb-1">${escapeHtml(info.hinweis)}</p>${urlZeile}<details class="small"><summary>Details</summary><code>${escapeHtml(info.detail || String(error))}</code></details></div>`;
}

// Nur http(s)-URLs als Linkziele zulassen (Portfolio-Muster, Audit F-110-Klasse):
// escapeHtml allein verhindert keine "javascript:"- oder "data:"-Schemata in href.
function safeHttpUrl(value) {
  const s = String(value || "").trim();
  if (!/^https?:\/\//i.test(s)) return "";
  try {
    const url = new URL(s);
    return (url.protocol === "http:" || url.protocol === "https:") && url.hostname ? s : "";
  } catch (_) {
    return "";
  }
}

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * ODAS Lifecycle Contract: Called by app-base.js on DOMContentLoaded.
 * Vendor libraries (Leaflet, MarkerCluster) are loaded dynamically in ensureLeafletAndCluster().
 */
function addToHead() {
  return "";
}

