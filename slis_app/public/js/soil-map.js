/* ============================================================
   soil-map.js
   Place at:  your_app/public/js/soil-map.js

   Works in two modes:
   1. File drag-drop / browse  — always available
   2. Frappe API               — if window.frappe exists and
                                  FRAPPE_API_METHOD is set below
   ============================================================ */

   "use strict";

   // ── Configuration ────────────────────────────────────────────
   // Set this to your whitelisted Python method that returns GeoJSON,
   // or leave as null to disable API mode.
   const FRAPPE_API_METHOD = null;
   // Example: "your_app.api.get_soil_geojson"
   
   // IDW settings
   const IDW_POWER   = 2;
   const GRID_COLS   = 120;
   const GRID_ROWS   = 120;
   
   // Keys to exclude from numeric parameter detection
   const EXCLUDE_KEYS = new Set([
     "ogc_fid", "sl_no_", "longitude", "latitude", "f33", "f34",
     "survey_no", "farmer_nam", "district", "taluk", "village_na",
   ]);
   
   // Rating values recognised as categorical
   const RATING_VALUES = new Set(["L", "M", "H", "S", "D", "N", "MAc", "SAc"]);
   
   // Colour stops: blue → yellow → red
   const COLOR_STOPS = [
     [44,  123, 182],
     [255, 255, 191],
     [215, 25,  28 ],
   ];
   
   // Friendly labels for known property keys
   const PARAM_LABELS = {
     p2o5: "Phosphorus (P₂O₅)", p_h: "pH",        k:   "Potassium (K)",
     n:    "Nitrogen (N)",       oc_: "Org. Carbon", zn:  "Zinc (Zn)",
     fe:   "Iron (Fe)",          cu:  "Copper (Cu)", mn:  "Manganese (Mn)",
     b:    "Boron (B)",          s:   "Sulphur (S)", ec:  "Elec. Conductivity",
   };
   
   function paramLabel(key) {
     return PARAM_LABELS[key] || key.toUpperCase();
   }
   
   // ── State ────────────────────────────────────────────────────
   let map            = null;
   let rasterOverlay  = null;
   let clickMarker    = null;
   let geoData        = null;
   let activeParam    = null;
   let params         = [];       // detected numeric params
   let rasterMeta     = null;     // { min, max } of current raster (sample percentile range)
   let idwPoints      = [];       // filtered points for active param
   let computeTimer   = null;
   
   // ── DOM refs ─────────────────────────────────────────────────
   const dropzone       = document.getElementById("dropzone");
   const mapEl          = document.getElementById("map");
   const controls       = document.getElementById("controls");
   const paramSelect    = document.getElementById("paramSelect");
   const toggleIDW      = document.getElementById("toggleIDW");
   const toggleMarkers  = document.getElementById("toggleMarkers");
   const computingBadge = document.getElementById("computingBadge");
   const resultBadge    = document.getElementById("resultBadge");
   const pointCount     = document.getElementById("pointCount");
   const legend         = document.getElementById("legend");
   const legendTitle    = document.getElementById("legendTitle");
   const legendBar      = document.getElementById("legendBar");
   const legendMin      = document.getElementById("legendMin");
   const legendMax      = document.getElementById("legendMax");
   const loadBtn        = document.getElementById("loadBtn");
   const fileInput      = document.getElementById("fileInput");
   const apiHint        = document.getElementById("apiHint");
   
   // ── Utility: maths ───────────────────────────────────────────
   
   function idwInterpolate(points, lng, lat) {
     let weightedSum = 0, totalWeight = 0;
     for (const pt of points) {
       const dx = pt.lng - lng;
       const dy = pt.lat - lat;
       const dist = Math.sqrt(dx * dx + dy * dy);
       if (dist === 0) return pt.value;
       const w = 1 / Math.pow(dist, IDW_POWER);
       weightedSum += w * pt.value;
       totalWeight += w;
     }
     return totalWeight === 0 ? 0 : weightedSum / totalWeight;
   }
   
   function valueToColor(t) {
     const n   = COLOR_STOPS.length - 1;
     const pos = Math.max(0, Math.min(1, t)) * n;
     const i   = Math.min(Math.floor(pos), n - 1);
     const f   = pos - i;
     const [r1, g1, b1] = COLOR_STOPS[i];
     const [r2, g2, b2] = COLOR_STOPS[i + 1];
     return [
       Math.round(r1 + f * (r2 - r1)),
       Math.round(g1 + f * (g2 - g1)),
       Math.round(b1 + f * (b2 - b1)),
     ];
   }
   
   function computePercentileRange(points) {
     const sorted = [...points.map(p => p.value)].sort((a, b) => a - b);
     const n  = sorted.length;
     const lo = sorted[Math.floor(n * 0.05)] ?? sorted[0];
     const hi = sorted[Math.ceil(n * 0.95 - 1)] ?? sorted[n - 1];
     return { min: lo, max: hi === lo ? lo + 1 : hi };
   }
   
   function colorForValue(value, min, max) {
     const range = max - min || 1;
     const t = Math.max(0, Math.min(1, (value - min) / range));
     const [r, g, b] = valueToColor(t);
     return { css: `rgb(${r},${g},${b})`, t };
   }
   
   // ── Utility: GeoJSON helpers ─────────────────────────────────
   
   function detectNumericParams(features) {
     const counts = {};
     features.forEach(({ properties: p }) => {
       Object.entries(p).forEach(([k, v]) => {
         if (EXCLUDE_KEYS.has(k)) return;
         if (typeof v === "number" && !isNaN(v)) counts[k] = (counts[k] || 0) + 1;
       });
     });
     return Object.entries(counts)
       .filter(([, c]) => c >= 3)
       .sort((a, b) => b[1] - a[1])
       .map(([k]) => k);
   }
   
   function getBounds(features) {
     let minLng = Infinity, maxLng = -Infinity;
     let minLat = Infinity, maxLat = -Infinity;
     features.forEach(({ geometry: { coordinates: [lng, lat] } }) => {
       if (lng < minLng) minLng = lng;
       if (lng > maxLng) maxLng = lng;
       if (lat < minLat) minLat = lat;
       if (lat > maxLat) maxLat = lat;
     });
     const pad = 0.02;
     return { minLng: minLng - pad, maxLng: maxLng + pad, minLat: minLat - pad, maxLat: maxLat + pad };
   }
   
   // ── Raster canvas builder ────────────────────────────────────
   
   function buildRasterCanvas(points, bounds, sampleMin, sampleMax) {
     const canvas   = document.createElement("canvas");
     canvas.width   = GRID_COLS;
     canvas.height  = GRID_ROWS;
     const ctx      = canvas.getContext("2d");
     const imgData  = ctx.createImageData(GRID_COLS, GRID_ROWS);
     const range    = sampleMax - sampleMin || 1;
   
     for (let row = 0; row < GRID_ROWS; row++) {
       const lat = bounds.maxLat - (row / (GRID_ROWS - 1)) * (bounds.maxLat - bounds.minLat);
       for (let col = 0; col < GRID_COLS; col++) {
         const lng = bounds.minLng + (col / (GRID_COLS - 1)) * (bounds.maxLng - bounds.minLng);
         const v   = idwInterpolate(points, lng, lat);
         const t   = Math.max(0, Math.min(1, (v - sampleMin) / range));
         const [r, g, b] = valueToColor(t);
         const idx = (row * GRID_COLS + col) * 4;
         imgData.data[idx]     = r;
         imgData.data[idx + 1] = g;
         imgData.data[idx + 2] = b;
         imgData.data[idx + 3] = 180;
       }
     }
   
     ctx.putImageData(imgData, 0, 0);
     return canvas.toDataURL();
   }
   
   // ── Legend ───────────────────────────────────────────────────
   
   function updateLegend(param, min, max) {
     const stops = COLOR_STOPS.map(([r, g, b]) => `rgb(${r},${g},${b})`).join(",");
     legendTitle.textContent  = paramLabel(param);
     legendBar.style.background = `linear-gradient(to right, ${stops})`;
     legendMin.textContent    = min.toFixed(2);
     legendMax.textContent    = max.toFixed(2);
     legend.style.display     = "block";
   }
   
   // ── Marker layer ─────────────────────────────────────────────
   
   let markerLayer = null;
   
   function buildMarkerLayer(features, param, min, max) {
     if (markerLayer) { markerLayer.remove(); markerLayer = null; }
   
     const group = L.layerGroup();
   
     features.forEach((feature, i) => {
       const [lng, lat] = feature.geometry.coordinates;
       const props = feature.properties;
       const val   = props[param];
   
       let fillColor = "#555e72";
       if (typeof val === "number" && !isNaN(val)) {
         fillColor = colorForValue(val, min, max).css;
       }
   
       const marker = L.circleMarker([lat, lng], {
         radius:      5,
         fillColor,
         color:       "rgba(255,255,255,0.5)",
         weight:      1,
         fillOpacity: 0.95,
       });
   
       marker.bindPopup(buildSamplePopup(props, param), {
         maxWidth: 260,
         className: "sm-popup-wrap",
       });
   
       group.addLayer(marker);
     });
   
     markerLayer = group;
     if (toggleMarkers.checked) markerLayer.addTo(map);
   }
   
   function buildSamplePopup(props, activeParam) {
     let html = `<div class="sm-popup">`;
   
     if (props.farmer_nam) {
       html += `<div class="sm-popup__name">${props.farmer_nam}</div>`;
     }
   
     const loc = [props.village_na, props.taluk].filter(Boolean).join(", ");
     if (loc) html += `<div class="sm-popup__location">${loc}</div>`;
   
     html += `<hr class="sm-popup__divider" />`;
   
     // Numeric params
     params.forEach(p => {
       const v   = props[p];
       const active = p === activeParam ? " sm-popup__row--active" : "";
       const display = (typeof v === "number" && !isNaN(v)) ? Number(v).toFixed(2) : "—";
       html += `
         <div class="sm-popup__row${active}">
           <span class="sm-popup__key">${paramLabel(p)}</span>
           <span class="sm-popup__val">${display}</span>
         </div>`;
     });
   
     // Categorical ratings
     const ratings = Object.entries(props).filter(
       ([k, v]) => !EXCLUDE_KEYS.has(k) && typeof v === "string" && RATING_VALUES.has(v)
     );
   
     if (ratings.length > 0) {
       html += `<hr class="sm-popup__divider" />`;
       html += `<div class="sm-popup__section-label">Ratings</div>`;
       ratings.forEach(([k, v]) => {
         const cls = v === "H" ? "sm-popup__rating--high"
                   : (v === "L" || v === "D") ? "sm-popup__rating--low"
                   : "sm-popup__rating--mid";
         html += `
           <div class="sm-popup__row">
             <span class="sm-popup__key">${k}</span>
             <span class="sm-popup__rating ${cls}">${v}</span>
           </div>`;
       });
     }
   
     html += `</div>`;
     return html;
   }
   
   // ── Raster overlay ───────────────────────────────────────────
   
   function applyRaster(dataUrl, bounds) {
     if (rasterOverlay) { rasterOverlay.remove(); rasterOverlay = null; }
     if (!dataUrl) return;
   
     const lb = [[bounds.minLat, bounds.minLng], [bounds.maxLat, bounds.maxLng]];
     rasterOverlay = L.imageOverlay(dataUrl, lb, { opacity: 0.75 });
     if (toggleIDW.checked) rasterOverlay.addTo(map);
   }
   
   // ── Click-to-interpolate ─────────────────────────────────────
   
   function handleMapClick(e) {
     if (!idwPoints.length || !rasterMeta) return;
   
     const { lat, lng } = e.latlng;
     const value = idwInterpolate(idwPoints, lng, lat);
     const { css: dotColor } = colorForValue(value, rasterMeta.min, rasterMeta.max);
   
     // Toolbar badge
     resultBadge.textContent = `📍 ${paramLabel(activeParam)}: ${value.toFixed(3)}`;
     resultBadge.style.display = "inline-flex";
   
     // Remove previous click marker
     if (clickMarker) { clickMarker.remove(); clickMarker = null; }
   
     // Crosshair icon
     const icon = L.divIcon({
       className: "",
       html: `<div style="
         width:18px;height:18px;border-radius:50%;
         border:2.5px solid #fff;background:${dotColor};
         box-shadow:0 0 0 2px rgba(0,0,0,0.5),0 2px 8px rgba(0,0,0,0.4);
         position:relative;
       ">
         <div style="position:absolute;top:50%;left:-8px;width:6px;height:1.5px;background:#fff;transform:translateY(-50%)"></div>
         <div style="position:absolute;top:50%;right:-8px;width:6px;height:1.5px;background:#fff;transform:translateY(-50%)"></div>
         <div style="position:absolute;left:50%;top:-8px;height:6px;width:1.5px;background:#fff;transform:translateX(-50%)"></div>
         <div style="position:absolute;left:50%;bottom:-8px;height:6px;width:1.5px;background:#fff;transform:translateX(-50%)"></div>
       </div>`,
       iconSize: [18, 18],
       iconAnchor: [9, 9],
     });
   
     const popup = `
       <div class="sm-interp-popup">
         <div class="sm-interp-popup__title">📍 Interpolated value</div>
         <div class="sm-interp-popup__coords">${lat.toFixed(5)}°N, ${lng.toFixed(5)}°E</div>
         <hr style="border:none;border-top:1px solid rgba(255,255,255,0.08);margin:6px 0;" />
         <div class="sm-interp-popup__value-row">
           <span style="color:#8b92a8;">${paramLabel(activeParam)}</span>
           <span>
             <span class="sm-interp-popup__dot" style="background:${dotColor};"></span>
             <span class="sm-interp-popup__value">${value.toFixed(3)}</span>
           </span>
         </div>
         <div class="sm-interp-popup__range">Range: ${rasterMeta.min.toFixed(2)} – ${rasterMeta.max.toFixed(2)}</div>
         <div class="sm-interp-popup__note">IDW estimate · click elsewhere to update</div>
       </div>`;
   
     clickMarker = L.marker([lat, lng], { icon })
       .bindPopup(popup, { maxWidth: 240, className: "sm-popup-wrap" })
       .addTo(map)
       .openPopup();
   
     clickMarker.on("popupclose", () => {
       resultBadge.style.display = "none";
     });
   }
   
   // ── Compute IDW for current param ────────────────────────────
   
   function computeForParam(param) {
     // Clear state
     if (rasterOverlay) { rasterOverlay.remove(); rasterOverlay = null; }
     if (clickMarker)   { clickMarker.remove(); clickMarker = null; }
     resultBadge.style.display   = "none";
     computingBadge.style.display = "inline-flex";
     legend.style.display         = "none";
   
     if (computeTimer) clearTimeout(computeTimer);
   
     computeTimer = setTimeout(() => {
       const bounds = getBounds(geoData.features);
   
       const points = geoData.features
         .map(f => ({
           lng:   f.geometry.coordinates[0],
           lat:   f.geometry.coordinates[1],
           value: f.properties[param],
         }))
         .filter(pt => typeof pt.value === "number" && !isNaN(pt.value));
   
       idwPoints = points;
   
       if (points.length < 3) {
         computingBadge.style.display = "none";
         return;
       }
   
       // Use raw sample percentile range — NOT grid min/max
       const { min, max } = computePercentileRange(points);
       rasterMeta = { min, max };
   
       // Rebuild markers with correct colours
       buildMarkerLayer(geoData.features, param, min, max);
   
       // Build raster
       const dataUrl = buildRasterCanvas(points, bounds, min, max);
       applyRaster(dataUrl, bounds);
   
       updateLegend(param, min, max);
       computingBadge.style.display = "none";
     }, 50);
   }
   
   // ── Load GeoJSON ─────────────────────────────────────────────
   
   function loadGeoJSON(json) {
     if (!json?.features?.length) { alert("No features found."); return; }
   
     const features = json.features.filter(
       f => f.geometry?.type === "Point" && f.geometry.coordinates?.length >= 2
     );
     if (!features.length) { alert("No Point features found."); return; }
   
     geoData = { ...json, features };
     params  = detectNumericParams(features);
   
     if (!params.length) { alert("No numeric soil properties detected."); return; }
   
     // Show map, hide drop zone
     dropzone.style.display = "none";
     mapEl.style.display    = "block";
     controls.style.display = "flex";
   
     // Init Leaflet map if first load
     if (!map) {
       map = L.map("map", { zoomControl: true });
       L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
         attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
         maxZoom: 19,
       }).addTo(map);
       map.on("click", handleMapClick);
     }
   
     // Fit map to data
     const b = getBounds(features);
     map.fitBounds([[b.minLat, b.minLng], [b.maxLat, b.maxLng]]);
   
     // Populate param dropdown
     paramSelect.innerHTML = "";
     params.forEach(p => {
       const opt = document.createElement("option");
       opt.value       = p;
       opt.textContent = paramLabel(p);
       paramSelect.appendChild(opt);
     });
   
     pointCount.textContent = `${features.length} sample points`;
   
     // Change load button to reset
     loadBtn.textContent = "Load new file";
   
     // Compute first param
     activeParam = params[0];
     computeForParam(activeParam);
   }
   
   // ── UI events ────────────────────────────────────────────────
   
   // Param switch
   paramSelect.addEventListener("change", () => {
     activeParam = paramSelect.value;
     computeForParam(activeParam);
   });
   
   // IDW overlay toggle
   toggleIDW.addEventListener("change", () => {
     if (!rasterOverlay) return;
     if (toggleIDW.checked) rasterOverlay.addTo(map);
     else rasterOverlay.remove();
   });
   
   // Markers toggle
   toggleMarkers.addEventListener("change", () => {
     if (!markerLayer) return;
     if (toggleMarkers.checked) markerLayer.addTo(map);
     else markerLayer.remove();
   });
   
   // Load button — always opens file picker
   loadBtn.addEventListener("click", () => fileInput.click());
   
   // File input
   fileInput.addEventListener("change", e => {
     const file = e.target.files[0];
     if (!file) return;
     const reader = new FileReader();
     reader.onload = ev => {
       try { loadGeoJSON(JSON.parse(ev.target.result)); }
       catch { alert("Could not parse file as GeoJSON."); }
     };
     reader.readAsText(file);
     fileInput.value = "";
   });
   
   // Drag and drop on dropzone
   dropzone.addEventListener("dragover",  e => { e.preventDefault(); dropzone.classList.add("drag-over"); });
   dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag-over"));
   dropzone.addEventListener("drop", e => {
     e.preventDefault();
     dropzone.classList.remove("drag-over");
     const file = e.dataTransfer.files[0];
     if (!file) return;
     const reader = new FileReader();
     reader.onload = ev => {
       try { loadGeoJSON(JSON.parse(ev.target.result)); }
       catch { alert("Could not parse file as GeoJSON."); }
     };
     reader.readAsText(file);
   });
   
   // ── Frappe API mode ──────────────────────────────────────────
   // If a Frappe API method is configured, offer a button to load from DB.
   
   if (FRAPPE_API_METHOD && typeof frappe !== "undefined") {
     apiHint.innerHTML = `
       Or <a href="#" id="apiLoadLink" style="color:var(--accent);text-decoration:none;font-weight:500;">
         load from database ↗
       </a>`;
   
     document.getElementById("apiLoadLink").addEventListener("click", e => {
       e.preventDefault();
       apiHint.textContent = "Fetching from database…";
       frappe.call({
         method: FRAPPE_API_METHOD,
         callback: r => {
           if (r.message) {
             loadGeoJSON(r.message);
           } else {
             apiHint.textContent = "No data returned from API.";
           }
         },
         error: () => {
           apiHint.textContent = "API call failed. Check the console.";
         },
       });
     });
   }
   