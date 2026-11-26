const FORM_CONFIG = {
  url: "",            // 例：https://docs.google.com/forms/d/e/<表單ID>/viewform
  entryName: "",      // 例：entry.123456
  entryList: ""       // 例：entry.654321
};

/* 景點分組順序（照 docs/spec.md 第 2 節「景點類別」） */
const CATEGORY_ORDER = [
  "地標與廣場",
  "宮殿城堡",
  "教堂",
  "博物館",
  "汽車",
  "自然風景",
  "觀景點",
  "遊船",
  "溫泉",
  "市集與街區",
  "一日遊"
];

const STORAGE_KEY_ITEMS = "familytrip_wishlist_items";
const STORAGE_KEY_NAME = "familytrip_wishlist_name";

/* 機場飛機 inline SVG（不使用 emoji，確保跨平台顯示一致） */
const AIRPLANE_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 16v-2l-8-5V3.5A1.5 1.5 0 0 0 11.5 2 1.5 1.5 0 0 0 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/></svg>`;

/* 執行期狀態（所有地點與景點文字皆由 fetch('data/places.json') 載入） */
let placesData = [];
let placeMap = new Map();
let attractionLookup = new Map(); // attrId -> { place, attraction }
let map = null;
let allPlacesBounds = null;
let placeMarkersLayer = null;
let attractionMarkersLayer = null;
let currentAttractionPlaceId = null;
let currentFocusTarget = null; // { lat, lng, zoom } 供手機半開/全開切換重新對齊
let lastNonListHash = "#/";

/* ==========================================================================
   1. localStorage 想去列表管理
   ========================================================================== */
function getWishlistItems() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ITEMS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(id => typeof id === "string") : [];
  } catch (_e) {
    return [];
  }
}

function saveWishlistItems(items) {
  try {
    localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(items));
  } catch (_e) {
    /* ignore storage quota errors */
  }
  updateWishlistBadge();
}

function isAttractionInWishlist(attrId) {
  return getWishlistItems().includes(attrId);
}

function toggleWishlistItem(attrId) {
  const current = getWishlistItems();
  const idx = current.indexOf(attrId);
  if (idx >= 0) {
    current.splice(idx, 1);
  } else {
    current.push(attrId);
  }
  saveWishlistItems(current);
  refreshAttractionMarkersState();
}

function removeWishlistItem(attrId) {
  const current = getWishlistItems().filter(id => id !== attrId);
  saveWishlistItems(current);
  refreshAttractionMarkersState();
}

function getUserName() {
  try {
    return localStorage.getItem(STORAGE_KEY_NAME) || "";
  } catch (_e) {
    return "";
  }
}

function saveUserName(name) {
  try {
    localStorage.setItem(STORAGE_KEY_NAME, name);
  } catch (_e) {
    /* ignore */
  }
}

function updateWishlistBadge() {
  const countEl = document.getElementById("wishlist-count");
  if (countEl) {
    const validIds = getWishlistItems().filter(id => attractionLookup.has(id));
    countEl.textContent = String(validIds.length);
  }
}

/* ==========================================================================
   2. 地圖圖例（全區 4 項 ／ 進城市後 3 項）
   ========================================================================== */
function renderMapLegend(mode) {
  const legendEl = document.getElementById("map-legend");
  if (!legendEl) return;

  if (mode === "city") {
    legendEl.innerHTML = `
      <span class="legend-item">
        <span class="legend-swatch-attr-important" aria-hidden="true">★</span>
        <span>重要景點</span>
      </span>
      <span class="legend-item">
        <span class="legend-swatch-attr-normal" aria-hidden="true"></span>
        <span>一般景點</span>
      </span>
      <span class="legend-item">
        <span class="legend-swatch-attr-added" aria-hidden="true">✓</span>
        <span>已加入</span>
      </span>
    `;
  } else {
    legendEl.innerHTML = `
      <span class="legend-item">
        <span class="legend-swatch-major" aria-hidden="true"></span>
        <span>主要城市</span>
      </span>
      <span class="legend-item">
        <span class="legend-swatch-minor" aria-hidden="true"></span>
        <span>次要城市</span>
      </span>
      <span class="legend-item">
        <span class="legend-swatch-countryside" aria-hidden="true"></span>
        <span>郊外</span>
      </span>
      <span class="legend-item">
        <span class="legend-swatch-airport" aria-hidden="true">${AIRPLANE_SVG}</span>
        <span>機場</span>
      </span>
    `;
  }
}

/* ==========================================================================
   3. 標籤防重疊排版與優先序隱藏機制（通用於全區地名與城市內景點）
   ========================================================================== */
function rectsOverlap(r1, r2, pad = 2) {
  return !(
    r1.right + pad < r2.left ||
    r1.left - pad > r2.right ||
    r1.bottom + pad < r2.top ||
    r1.top - pad > r2.bottom
  );
}

function runCollisionFreeLabelLayout(items, pinObstacles) {
  if (!map || items.length === 0) return;

  const mapSize = map.getSize();
  const mapW = mapSize.x || window.innerWidth;
  const mapH = mapSize.y || window.innerHeight;
  /* 手機版若有底部滑出卡片，將可視高度上限設在卡片頂端上方，避免標籤被排進卡片遮擋區 */
  const occlusion = getMobilePanelOcclusionHeight();
  const visibleBottom = Math.max(120, mapH - occlusion - 6);

  const centroidX = items.reduce((s, it) => s + it.pt.x, 0) / items.length;
  const centroidY = items.reduce((s, it) => s + it.pt.y, 0) / items.length;

  const placedLabelRects = [];
  const radii = [12, 18, 26, 36, 48];
  const angleSteps = [
    0, Math.PI, -Math.PI / 2, Math.PI / 2,
    -Math.PI / 4, Math.PI / 4, -3 * Math.PI / 4, 3 * Math.PI / 4,
    -Math.PI / 6, Math.PI / 6, -5 * Math.PI / 6, 5 * Math.PI / 6,
    -Math.PI / 3, Math.PI / 3, -2 * Math.PI / 3, 2 * Math.PI / 3
  ];

  items.forEach(item => {
    const { pt, w, h, labelEl, lineEl } = item;
    const outAngle = Math.atan2(pt.y - centroidY, pt.x - centroidX);

    let bestCandidate = null;
    let bestScore = Infinity;

    for (const r of radii) {
      for (const ang of angleSteps) {
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);

        let dx;
        let dy;
        if (Math.abs(cosA) > 0.45) {
          dx = cosA > 0 ? r : -(r + w);
        } else {
          dx = -w / 2 + cosA * r * 0.6;
        }

        if (Math.abs(sinA) > 0.45) {
          dy = sinA > 0 ? r : -(r + h);
        } else {
          dy = -h / 2 + sinA * r * 0.4;
        }

        const rect = {
          left: pt.x + dx,
          right: pt.x + dx + w,
          top: pt.y + dy,
          bottom: pt.y + dy + h
        };

        /* 硬性零重疊檢查：標籤之間絕對不能重疊 */
        let hasLabelOverlap = false;
        for (const placed of placedLabelRects) {
          if (rectsOverlap(rect, placed, 2)) {
            hasLabelOverlap = true;
            break;
          }
        }
        if (hasLabelOverlap) continue;

        /* 檢查是否超出地圖左右或上方邊界 */
        if (rect.left < 4 || rect.right > mapW - 4 || rect.top < 4 || rect.bottom > visibleBottom) {
          continue;
        }

        /* 檢查與標記圓點的重疊數（盡量避開圓點，若避不開則加懲罰分） */
        let pinCollisions = 0;
        for (const pinRect of pinObstacles) {
          if (rectsOverlap(rect, pinRect, 1)) {
            pinCollisions += 1;
          }
        }

        const angleDiff = Math.abs(Math.atan2(Math.sin(ang - outAngle), Math.cos(ang - outAngle)));
        const score = pinCollisions * 2000 + r * 14 + angleDiff * 8;

        if (score < bestScore) {
          bestScore = score;
          bestCandidate = { dx: Math.round(dx), dy: Math.round(dy), rect, r };
          if (pinCollisions === 0 && r <= 18) {
            break;
          }
        }
      }
      if (bestCandidate && bestScore < 350) {
        break;
      }
    }

    if (bestCandidate) {
      /* 找到零重疊位置 → 顯示標籤 */
      placedLabelRects.push(bestCandidate.rect);
      labelEl.classList.remove("is-hidden-label");
      labelEl.style.setProperty("--label-dx", `${bestCandidate.dx}px`);
      labelEl.style.setProperty("--label-dy", `${bestCandidate.dy}px`);

      if (lineEl) {
        if (bestCandidate.r >= 18) {
          const nearestX = Math.max(bestCandidate.dx, Math.min(0, bestCandidate.dx + w));
          const nearestY = Math.max(bestCandidate.dy, Math.min(0, bestCandidate.dy + h));
          lineEl.setAttribute("x1", "0");
          lineEl.setAttribute("y1", "0");
          lineEl.setAttribute("x2", String(nearestX));
          lineEl.setAttribute("y2", String(nearestY));
          lineEl.style.display = "block";
        } else {
          lineEl.style.display = "none";
        }
      }
    } else {
      /* 找不到零重疊位置 → 依優先序藏起標籤文字與引線（圓點保留） */
      labelEl.classList.add("is-hidden-label");
      if (lineEl) {
        lineEl.style.display = "none";
      }
    }
  });
}

function updateMapLabelsLayout() {
  if (!map) return;

  /* 1. 全區地名標籤（當全區地點圖層在畫面上時） */
  const placeWraps = Array.from(document.querySelectorAll(".place-pin-wrap"));
  if (placeWraps.length > 0) {
    /* 優先順序嚴格依照任務要求：主要城市 > 次要城市 > 郊外 > 機場 */
    const placeTypePriority = { major: 0, minor: 1, countryside: 2, airport: 3 };
    const items = [];
    const pinObstacles = [];

    placeWraps.forEach(wrap => {
      const placeId = wrap.getAttribute("data-place-id");
      const place = placeMap.get(placeId);
      const labelEl = wrap.querySelector(".place-label");
      const lineEl = wrap.querySelector(".place-leader-line");
      if (!place || !labelEl) return;

      /* 先暫時恢復計算尺寸 */
      const pt = map.latLngToContainerPoint([place.lat, place.lng]);
      const w = labelEl.offsetWidth || 56;
      const h = labelEl.offsetHeight || 22;
      const pinRadius = place.type === "major" || place.type === "airport" ? 11 : 7;

      items.push({
        priority: placeTypePriority[place.type] ?? 4,
        pt,
        w,
        h,
        labelEl,
        lineEl
      });
      pinObstacles.push({
        left: pt.x - pinRadius,
        right: pt.x + pinRadius,
        top: pt.y - pinRadius,
        bottom: pt.y + pinRadius
      });
    });

    items.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.pt.y - b.pt.y;
    });

    runCollisionFreeLabelLayout(items, pinObstacles);
  }

  /* 2. 城市內景點標籤（當進入城市或景點層時） */
  const attrWraps = Array.from(document.querySelectorAll(".attr-pin-wrap"));
  if (attrWraps.length > 0 && currentAttractionPlaceId) {
    const place = placeMap.get(currentAttractionPlaceId);
    if (!place || !Array.isArray(place.attractions)) return;

    const wishlistSet = new Set(getWishlistItems());
    const route = parseHashRoute();
    const activeAttrId = route.view === "attraction" ? route.attractionId : null;

    const items = [];
    const pinObstacles = [];

    attrWraps.forEach(wrap => {
      const attrId = wrap.getAttribute("data-attr-id");
      const attr = place.attractions.find(a => a.id === attrId);
      const labelEl = wrap.querySelector(".attr-label");
      const lineEl = wrap.querySelector(".place-leader-line");
      if (!attr || !labelEl) return;

      const pt = map.latLngToContainerPoint([attr.lat, attr.lng]);
      const w = labelEl.offsetWidth || 72;
      const h = labelEl.offsetHeight || 22;
      const pinRadius = attr.important ? 12 : 8;

      /* 景點標籤優先順序：當前查看中景點 (0) > ★ 重要景點 (1) > 已加入景點 (2) > 一般景點 (3) */
      let priority = 3;
      if (attr.id === activeAttrId) {
        priority = 0;
      } else if (attr.important) {
        priority = 1;
      } else if (wishlistSet.has(attr.id)) {
        priority = 2;
      }

      items.push({
        priority,
        pt,
        w,
        h,
        labelEl,
        lineEl
      });
      pinObstacles.push({
        left: pt.x - pinRadius,
        right: pt.x + pinRadius,
        top: pt.y - pinRadius,
        bottom: pt.y + pinRadius
      });
    });

    items.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.pt.y - b.pt.y;
    });

    runCollisionFreeLabelLayout(items, pinObstacles);
  }
}

/* ==========================================================================
   4. 地圖初始化、中心對齊（扣除手機底部卡片高度）與標記圖層顯隱
   ========================================================================== */
function isMobileViewport() {
  return window.innerWidth < 768;
}

function getMobilePanelOcclusionHeight() {
  if (!isMobileViewport()) return 0;
  const panel = document.getElementById("panel");
  if (!panel || panel.classList.contains("is-closed")) return 0;
  const measured = panel.offsetHeight;
  if (measured > 0) return measured;
  const vh = window.innerHeight || document.documentElement.clientHeight || 800;
  return panel.classList.contains("is-full") ? Math.round(vh * 0.86) : Math.round(vh * 0.52);
}

function focusMapPoint(lat, lng, zoom) {
  if (!map) return;
  currentFocusTarget = { lat, lng, zoom };
  map.invalidateSize();

  const occlusion = getMobilePanelOcclusionHeight();
  if (occlusion > 0) {
    /* 將目標點在投影像素座標系往下偏移 occlusion / 2，使目標落在卡片上方可視區域正中央 */
    const targetPoint = map.project([lat, lng], zoom);
    const shiftedPoint = L.point(targetPoint.x, targetPoint.y + occlusion / 2);
    const shiftedLatLng = map.unproject(shiftedPoint, zoom);
    map.setView(shiftedLatLng, zoom, { animate: false });
  } else {
    map.setView([lat, lng], zoom, { animate: false });
  }
  requestAnimationFrame(updateMapLabelsLayout);
}

function focusMapBounds(bounds, extraPadding = [28, 28]) {
  if (!map || !bounds) return;
  currentFocusTarget = { type: "bounds", bounds, extraPadding };
  map.invalidateSize();
  const occlusion = getMobilePanelOcclusionHeight();
  map.fitBounds(bounds, {
    paddingTopLeft: [extraPadding[0], extraPadding[1]],
    paddingBottomRight: [extraPadding[0], extraPadding[1] + occlusion],
    maxZoom: 15,
    animate: false
  });
  requestAnimationFrame(updateMapLabelsLayout);
}

function realignCurrentFocusTarget() {
  if (!map) return;
  const route = parseHashRoute();
  if (route.view === "overview") {
    if (allPlacesBounds) {
      map.invalidateSize();
      map.fitBounds(allPlacesBounds, { padding: [36, 36], animate: false });
      requestAnimationFrame(updateMapLabelsLayout);
    }
    return;
  }
  if (currentFocusTarget) {
    if (currentFocusTarget.type === "bounds") {
      focusMapBounds(currentFocusTarget.bounds, currentFocusTarget.extraPadding);
    } else {
      focusMapPoint(currentFocusTarget.lat, currentFocusTarget.lng, currentFocusTarget.zoom);
    }
  }
}

function showPlaceMarkersLayer() {
  if (!map || !placeMarkersLayer) return;
  if (!map.hasLayer(placeMarkersLayer)) {
    placeMarkersLayer.addTo(map);
  }
}

function hidePlaceMarkersLayer() {
  if (!map || !placeMarkersLayer) return;
  if (map.hasLayer(placeMarkersLayer)) {
    map.removeLayer(placeMarkersLayer);
  }
}

function buildPlaceMarkers() {
  if (!map) return;
  if (placeMarkersLayer) {
    placeMarkersLayer.clearLayers();
  } else {
    placeMarkersLayer = L.layerGroup().addTo(map);
  }

  /* 疊放順序：主要城市 > 次要城市 > 郊外 > 機場 */
  const zOffsetByType = { major: 600, minor: 400, countryside: 300, airport: 100 };

  placesData.forEach(place => {
    const isAirport = place.type === "airport";
    const isMajor = place.type === "major";
    /* 機場常駐標籤只顯示 nameLocal（如 PRG），其餘顯示中文名稱 */
    const labelText = isAirport ? (place.nameLocal || place.name) : place.name;
    const extraLabelClass = isAirport ? "is-airport" : (isMajor ? "is-major" : "");

    const pinHtml = isAirport
      ? `<div class="place-pin-airport" aria-hidden="true">${AIRPLANE_SVG}</div>`
      : `<div class="place-pin-dot type-${escapeHtml(place.type)}"></div>`;

    const icon = L.divIcon({
      className: "place-marker-icon",
      html: `
        <div class="place-pin-wrap" data-place-id="${escapeHtml(place.id)}">
          <svg class="place-leader-svg" aria-hidden="true">
            <line class="place-leader-line" x1="0" y1="0" x2="0" y2="0" style="display:none"></line>
          </svg>
          ${pinHtml}
          <span class="place-label ${extraLabelClass}">${escapeHtml(labelText)}</span>
        </div>
      `,
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });

    const marker = L.marker([place.lat, place.lng], {
      icon,
      zIndexOffset: zOffsetByType[place.type] || 200
    });
    marker.on("click", () => {
      location.hash = `#/${place.id}`;
    });
    marker.addTo(placeMarkersLayer);
  });

  requestAnimationFrame(updateMapLabelsLayout);
}

function clearAttractionMarkers() {
  if (attractionMarkersLayer) {
    attractionMarkersLayer.clearLayers();
  }
  currentAttractionPlaceId = null;
}

function renderAttractionMarkers(place, activeAttractionId = null) {
  if (!map) return;
  if (!attractionMarkersLayer) {
    attractionMarkersLayer = L.layerGroup().addTo(map);
  } else {
    attractionMarkersLayer.clearLayers();
  }

  if (!Array.isArray(place.attractions) || place.attractions.length === 0) {
    currentAttractionPlaceId = null;
    return;
  }

  currentAttractionPlaceId = place.id;
  const wishlistSet = new Set(getWishlistItems());

  place.attractions.forEach(attr => {
    const isImportant = Boolean(attr.important);
    const isAdded = wishlistSet.has(attr.id);
    const isActive = attr.id === activeAttractionId;

    const pinClasses = [
      "attr-pin",
      isImportant ? "is-important" : "",
      isAdded ? "is-added" : ""
    ].filter(Boolean).join(" ");

    const labelClasses = [
      "attr-label",
      isImportant ? "is-important" : "",
      isAdded ? "is-added" : ""
    ].filter(Boolean).join(" ");

    const badgeHtml = isAdded ? `<span class="attr-added-badge">✓</span>` : "";
    const starChar = isImportant ? "★" : "";
    const labelPrefix = isImportant ? "★ " : "";
    const labelSuffix = isAdded ? " ✓" : "";

    const icon = L.divIcon({
      className: "attraction-marker-icon",
      html: `
        <div class="attr-pin-wrap ${isActive ? "is-active" : ""}" data-attr-id="${escapeHtml(attr.id)}">
          <svg class="place-leader-svg" aria-hidden="true">
            <line class="place-leader-line" x1="0" y1="0" x2="0" y2="0" style="display:none"></line>
          </svg>
          <div class="${pinClasses}">${starChar}</div>
          ${badgeHtml}
          <span class="${labelClasses}">${escapeHtml(labelPrefix + attr.name + labelSuffix)}</span>
        </div>
      `,
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });

    const marker = L.marker([attr.lat, attr.lng], {
      icon,
      zIndexOffset: isActive ? 900 : (isImportant ? 500 : 200)
    });

    marker.on("click", () => {
      location.hash = `#/${place.id}/${attr.id}`;
    });
    marker.addTo(attractionMarkersLayer);
  });

  requestAnimationFrame(updateMapLabelsLayout);
}

function refreshAttractionMarkersState() {
  if (!currentAttractionPlaceId) return;
  const place = placeMap.get(currentAttractionPlaceId);
  if (!place) return;
  const route = parseHashRoute();
  const activeAttrId = route.view === "attraction" ? route.attractionId : null;
  renderAttractionMarkers(place, activeAttrId);
}

/* ==========================================================================
   5. HTML 轉義與圖片／麵包屑渲染輔助
   ========================================================================== */
function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderPhotoHtml(photoUrl, altText) {
  if (!photoUrl) {
    return `<div class="photo-box" role="img" aria-label="照片準備中">照片</div>`;
  }
  return `
    <div class="photo-box">
      <img src="${escapeHtml(photoUrl)}" alt="${escapeHtml(altText)}">
    </div>
  `;
}

function setPanelNavigation(crumbs, upHref) {
  const navEl = document.getElementById("panel-nav");
  const breadcrumbEl = document.getElementById("breadcrumb");
  const upBtn = document.getElementById("btn-up-level");

  if (!crumbs || crumbs.length === 0) {
    navEl.hidden = true;
    return;
  }

  navEl.hidden = false;
  breadcrumbEl.innerHTML = crumbs.map((c, idx) => {
    const isLast = idx === crumbs.length - 1;
    if (isLast || !c.href) {
      return `<span class="breadcrumb-current">${escapeHtml(c.label)}</span>`;
    }
    return `<a href="${escapeHtml(c.href)}">${escapeHtml(c.label)}</a><span class="breadcrumb-sep">›</span>`;
  }).join("");

  upBtn.setAttribute("href", upHref || "#/");
}

function openPanel(full = false) {
  const panel = document.getElementById("panel");
  const layout = document.getElementById("app-layout");
  panel.classList.remove("is-closed");
  if (layout) layout.classList.add("has-open-panel");
  if (full) {
    panel.classList.add("is-full");
  } else {
    panel.classList.remove("is-full");
  }
}

function closePanelOnMobile() {
  const panel = document.getElementById("panel");
  const layout = document.getElementById("app-layout");
  panel.classList.add("is-closed");
  panel.classList.remove("is-full");
  if (layout) layout.classList.remove("has-open-panel");
}

/* ==========================================================================
   6. 各層畫面渲染（第 0 層、城市卡、內容準備中卡、景點卡、想去列表）
   ========================================================================== */
function renderOverviewPanel() {
  closePanelOnMobile();
  setPanelNavigation([], "#/");
  const contentEl = document.getElementById("panel-content");
  contentEl.innerHTML = `
    <div class="empty-hint-box">
      <p>點地圖上的地點查看介紹與景點，將喜歡的地方加入想去列表。</p>
    </div>
  `;
}

function renderPreparingCard(place) {
  openPanel(false);
  setPanelNavigation(
    [
      { label: "全區", href: "#/" },
      { label: place.name }
    ],
    "#/"
  );

  const localHtml = place.nameLocal
    ? ` <span class="en-place">${escapeHtml(place.nameLocal)}</span>`
    : "";

  const contentEl = document.getElementById("panel-content");
  contentEl.innerHTML = `
    <div class="card-title-row">
      <h1 class="card-title">${escapeHtml(place.name)}${localHtml}</h1>
    </div>
    <div class="empty-hint-box">
      <p>內容準備中</p>
    </div>
  `;
  contentEl.scrollTop = 0;
}

function groupAttractionsByCategory(attractions) {
  const groupsMap = new Map();
  attractions.forEach(attr => {
    const cat = attr.category || "其他";
    if (!groupsMap.has(cat)) {
      groupsMap.set(cat, []);
    }
    groupsMap.get(cat).push(attr);
  });

  const sortedCategories = Array.from(groupsMap.keys()).sort((a, b) => {
    const idxA = CATEGORY_ORDER.indexOf(a);
    const idxB = CATEGORY_ORDER.indexOf(b);
    const orderA = idxA === -1 ? 999 : idxA;
    const orderB = idxB === -1 ? 999 : idxB;
    return orderA - orderB;
  });

  return sortedCategories.map(cat => ({
    category: cat,
    items: groupsMap.get(cat)
  }));
}

function renderCityCard(place) {
  openPanel(false);
  setPanelNavigation(
    [
      { label: "全區", href: "#/" },
      { label: place.name }
    ],
    "#/"
  );

  const localHtml = place.nameLocal
    ? ` <span class="en-place">${escapeHtml(place.nameLocal)}</span>`
    : "";

  const tags = [];
  if (place.nights) {
    tags.push(`<span class="meta-tag">${escapeHtml(place.nights)}</span>`);
  }
  if (place.direct) {
    tags.push(`<span class="meta-tag tag-direct">${escapeHtml(place.direct)}</span>`);
  }
  const tagsHtml = tags.length > 0 ? `<div class="meta-tags">${tags.join("")}</div>` : "";

  let transportHtml = "";
  if (Array.isArray(place.transport) && place.transport.length > 0) {
    const items = place.transport.map(t =>
      `<li>到${escapeHtml(t.to)}：${escapeHtml(t.mode)}${escapeHtml(t.time)}</li>`
    ).join("");
    transportHtml = `
      <div class="transport-box">
        <div class="transport-title">相鄰地點交通</div>
        <ul class="transport-list">${items}</ul>
      </div>
    `;
  }

  const attractions = Array.isArray(place.attractions) ? place.attractions : [];
  const grouped = groupAttractionsByCategory(attractions);
  const wishlistSet = new Set(getWishlistItems());

  const groupsHtml = grouped.map(group => {
    const listHtml = group.items.map(attr => {
      const starHtml = attr.important ? `<span class="c1-star">★</span>` : "";
      const addedHtml = wishlistSet.has(attr.id)
        ? `<span class="added-indicator">✓ 已加入</span>`
        : "";
      const effortHtml = attr.effort
        ? `<span class="effort-tag">${escapeHtml(attr.effort)}</span>`
        : "";

      return `
        <li class="spot-item">
          <a class="spot-link" href="#/${escapeHtml(place.id)}/${escapeHtml(attr.id)}">
            <span class="spot-name-wrap">${starHtml}<span>${escapeHtml(attr.name)}</span></span>
            <span class="spot-right-meta">${addedHtml}${effortHtml}</span>
          </a>
        </li>
      `;
    }).join("");

    return `
      <div class="spot-group">
        <div class="spot-group-title">${escapeHtml(group.category)}</div>
        <ul class="spot-list">${listHtml}</ul>
      </div>
    `;
  }).join("");

  const contentEl = document.getElementById("panel-content");
  contentEl.innerHTML = `
    <div class="card-title-row">
      <h1 class="card-title">${escapeHtml(place.name)}${localHtml}</h1>
      ${tagsHtml}
    </div>
    ${place.summary ? `<p class="card-summary">${escapeHtml(place.summary)}</p>` : ""}
    ${renderPhotoHtml(place.photo, place.name)}
    ${transportHtml}
    <button type="button" id="btn-expand-attractions" class="btn-expand-attractions">
      看景點（${attractions.length}）
    </button>
    <div id="attractions-section" class="attractions-section is-collapsed-mobile">
      ${groupsHtml}
    </div>
  `;
  contentEl.scrollTop = 0;

  const expandBtn = document.getElementById("btn-expand-attractions");
  const attrSection = document.getElementById("attractions-section");
  if (expandBtn && attrSection) {
    expandBtn.addEventListener("click", () => {
      attrSection.classList.remove("is-collapsed-mobile");
      expandBtn.hidden = true;
    });
  }
}

function renderAttractionCard(place, attraction) {
  openPanel(false);
  setPanelNavigation(
    [
      { label: "全區", href: "#/" },
      { label: place.name, href: `#/${place.id}` },
      { label: attraction.name }
    ],
    `#/${place.id}`
  );

  const localHtml = attraction.nameLocal
    ? ` <span class="en-place">${escapeHtml(attraction.nameLocal)}</span>`
    : "";
  const starHtml = attraction.important ? `<span class="c1-star">★ </span>` : "";
  const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(attraction.lat)},${encodeURIComponent(attraction.lng)}`;
  const inWishlist = isAttractionInWishlist(attraction.id);

  const contentEl = document.getElementById("panel-content");
  contentEl.innerHTML = `
    ${renderPhotoHtml(attraction.photo, attraction.name)}
    <div class="card-title-row">
      <h1 class="card-title">${starHtml}${escapeHtml(attraction.name)}${localHtml}</h1>
    </div>
    ${attraction.intro ? `<p class="card-summary">${escapeHtml(attraction.intro)}</p>` : ""}
    <div class="detail-table">
      <div class="detail-row">
        <span class="detail-label">票價</span>
        <span class="detail-value">${escapeHtml(attraction.price || "—")}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">開放時間／預約</span>
        <span class="detail-value">${escapeHtml(attraction.hours || "—")}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">疲累程度</span>
        <span class="detail-value"><span class="effort-tag">${escapeHtml(attraction.effort || "—")}</span></span>
      </div>
    </div>
    <div>
      <a class="gmaps-link" href="${escapeHtml(gmapsUrl)}" target="_blank" rel="noopener noreferrer">
        在 Google 地圖開啟 ↗
      </a>
    </div>
    <button type="button" id="btn-want-toggle" class="btn-want-toggle ${inWishlist ? "state-added" : "state-default"}">
      ${inWishlist ? "✓ 已加入（再按一次移除）" : "〔這個想去〕"}
    </button>
  `;
  contentEl.scrollTop = 0;

  const wantBtn = document.getElementById("btn-want-toggle");
  if (wantBtn) {
    wantBtn.addEventListener("click", () => {
      toggleWishlistItem(attraction.id);
      const nowAdded = isAttractionInWishlist(attraction.id);
      wantBtn.className = `btn-want-toggle ${nowAdded ? "state-added" : "state-default"}`;
      wantBtn.textContent = nowAdded ? "✓ 已加入（再按一次移除）" : "〔這個想去〕";
    });
  }
}

function buildPrefilledFormUrl(userName, selectedEntries) {
  const listText = selectedEntries
    .map(entry => `${entry.place.name}｜${entry.attraction.name}`)
    .join("\n");
  return `${FORM_CONFIG.url}?usp=pp_url&${FORM_CONFIG.entryName}=${encodeURIComponent(userName)}&${FORM_CONFIG.entryList}=${encodeURIComponent(listText)}`;
}

function renderWishlistPanel() {
  openPanel(false);
  setPanelNavigation(
    [
      { label: "全區", href: "#/" },
      { label: "想去列表" }
    ],
    lastNonListHash || "#/"
  );

  const selectedIds = getWishlistItems();
  const validEntries = selectedIds
    .map(id => attractionLookup.get(id))
    .filter(Boolean);

  /* 依地點分組（維持 placesData 順序） */
  const placeGroups = [];
  placesData.forEach(place => {
    const items = validEntries.filter(e => e.place.id === place.id);
    if (items.length > 0) {
      placeGroups.push({ place, items });
    }
  });

  const groupsHtml = placeGroups.length === 0
    ? `
      <div class="empty-hint-box">
        <p>目前還沒有加入任何景點。可以點地圖上的城市或景點，按〔這個想去〕加入列表。</p>
      </div>
    `
    : placeGroups.map(group => {
      const rowsHtml = group.items.map(({ place, attraction }) => `
        <li class="wishlist-row">
          <a class="wishlist-item-link" href="#/${escapeHtml(place.id)}/${escapeHtml(attraction.id)}">
            ${attraction.important ? "★ " : ""}${escapeHtml(attraction.name)}
          </a>
          <button type="button" class="btn-remove-item" data-remove-id="${escapeHtml(attraction.id)}">
            移除
          </button>
        </li>
      `).join("");

      return `
        <div class="wishlist-group">
          <div class="wishlist-group-title">${escapeHtml(group.place.name)}</div>
          <ul class="wishlist-items">${rowsHtml}</ul>
        </div>
      `;
    }).join("");

  const savedName = getUserName();
  const contentEl = document.getElementById("panel-content");
  contentEl.innerHTML = `
    <div class="card-title-row">
      <h1 class="card-title">想去列表（${validEntries.length}）</h1>
    </div>
    <div class="form-field">
      <label class="form-label" for="wishlist-user-name">你的名字</label>
      <input
        type="text"
        id="wishlist-user-name"
        class="form-input"
        placeholder="請輸入名字（例如：爸爸、媽媽）"
        value="${escapeHtml(savedName)}"
      >
    </div>
    <div id="wishlist-groups-wrap" class="attractions-section">
      ${groupsHtml}
    </div>
    <div class="submit-block">
      <button type="button" id="btn-submit-form" class="btn-submit-form"></button>
      <p id="submit-hint" class="submit-hint"></p>
    </div>
  `;
  contentEl.scrollTop = 0;

  const nameInput = document.getElementById("wishlist-user-name");
  const submitBtn = document.getElementById("btn-submit-form");
  const submitHint = document.getElementById("submit-hint");

  function updateSubmitState() {
    const trimmedName = (nameInput.value || "").trim();
    const hasItems = validEntries.length > 0;
    const hasFormUrl = Boolean(FORM_CONFIG.url && FORM_CONFIG.url.trim() !== "");

    const missingReasons = [];
    if (!trimmedName) missingReasons.push("請先填寫「你的名字」");
    if (!hasItems) missingReasons.push("想去列表目前是空的");

    if (!hasFormUrl) {
      submitBtn.disabled = true;
      submitBtn.textContent = "表單準備中";
      submitHint.textContent = missingReasons.length > 0
        ? `${missingReasons.join("、")}（Google 表單連結設定後即可送出）。`
        : "Google 表單準備中，設定完成後即可送出。";
      return;
    }

    if (missingReasons.length > 0) {
      submitBtn.disabled = true;
      submitBtn.textContent = "送出選擇（開啟 Google 表單）";
      submitHint.textContent = `尚無法送出：${missingReasons.join("、")}。`;
      return;
    }

    submitBtn.disabled = false;
    submitBtn.textContent = "送出選擇（開啟 Google 表單）";
    submitHint.textContent = "點擊後將在新分頁開啟已預填好的 Google 表單，確認後按提交即可。";
  }

  nameInput.addEventListener("input", () => {
    saveUserName(nameInput.value);
    updateSubmitState();
  });

  submitBtn.addEventListener("click", () => {
    const trimmedName = (nameInput.value || "").trim();
    if (!FORM_CONFIG.url || !trimmedName || validEntries.length === 0) return;
    const targetUrl = buildPrefilledFormUrl(trimmedName, validEntries);
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  });

  contentEl.querySelectorAll("[data-remove-id]").forEach(btn => {
    btn.addEventListener("click", () => {
      const attrId = btn.getAttribute("data-remove-id");
      if (!attrId) return;
      removeWishlistItem(attrId);
      renderWishlistPanel();
    });
  });

  updateSubmitState();
}

/* ==========================================================================
   7. Hash 路由解析與單一入口處理（hashchange）
   ========================================================================== */
function parseHashRoute() {
  const raw = window.location.hash || "";
  const cleaned = raw.replace(/^#\/?/, "").trim();
  if (!cleaned) {
    return { view: "overview" };
  }

  const segments = cleaned.split("/").filter(Boolean).map(s => decodeURIComponent(s));
  if (segments.length === 1 && segments[0] === "list") {
    return { view: "list" };
  }

  if (segments.length === 1) {
    return { view: "place", placeId: segments[0] };
  }

  if (segments.length === 2) {
    return { view: "attraction", placeId: segments[0], attractionId: segments[1] };
  }

  return { view: "invalid" };
}

function handleRoute() {
  if (!placesData || placesData.length === 0) return;

  const route = parseHashRoute();

  if (route.view === "invalid") {
    location.replace("#/");
    return;
  }

  if (route.view === "overview") {
    lastNonListHash = "#/";
    currentFocusTarget = null;
    clearAttractionMarkers();
    showPlaceMarkersLayer();
    renderMapLegend("overview");
    renderOverviewPanel();
    if (map && allPlacesBounds) {
      map.invalidateSize();
      map.fitBounds(allPlacesBounds, { padding: [36, 36], animate: false });
      requestAnimationFrame(updateMapLabelsLayout);
    }
    return;
  }

  if (route.view === "list") {
    renderWishlistPanel();
    realignCurrentFocusTarget();
    return;
  }

  if (route.view === "place") {
    const place = placeMap.get(route.placeId);
    if (!place) {
      location.replace("#/");
      return;
    }
    lastNonListHash = `#/${place.id}`;

    const targetZoom = typeof place.zoom === "number" ? place.zoom : 13;
    if (Array.isArray(place.attractions) && place.attractions.length > 0) {
      /* 進到有景點的城市層：把全區地點標記藏起來，避免城市圓點蓋住鄰近景點，圖例切換為城市景點圖例 */
      hidePlaceMarkersLayer();
      renderMapLegend("city");
      renderAttractionMarkers(place, null);
      renderCityCard(place);
      /* 若有景點，以所有景點的幾何中心定位（使全體景點落在上方可見地圖中央） */
      const attrBounds = L.latLngBounds(place.attractions.map(a => [a.lat, a.lng]));
      const attrCenter = attrBounds.getCenter();
      focusMapPoint(attrCenter.lat, attrCenter.lng, targetZoom);
    } else {
      /* 尚無景點的「內容準備中」地點：保留該地點在全區圖層的位置顯示 */
      clearAttractionMarkers();
      showPlaceMarkersLayer();
      renderMapLegend("overview");
      renderPreparingCard(place);
      focusMapPoint(place.lat, place.lng, targetZoom);
    }
    return;
  }

  if (route.view === "attraction") {
    const place = placeMap.get(route.placeId);
    if (!place || !Array.isArray(place.attractions)) {
      location.replace("#/");
      return;
    }
    const attraction = place.attractions.find(a => a.id === route.attractionId);
    if (!attraction) {
      location.replace("#/");
      return;
    }
    lastNonListHash = `#/${place.id}/${attraction.id}`;

    /* 進到景點層：把全區地點標記藏起來，圖例顯示城市景點圖例 */
    hidePlaceMarkersLayer();
    renderMapLegend("city");
    renderAttractionMarkers(place, attraction.id);
    renderAttractionCard(place, attraction);
    focusMapPoint(attraction.lat, attraction.lng, 16);
  }
}

/* ==========================================================================
   8. 手機卡片把手切換（半開／全開）與重新對齊
   ========================================================================== */
function setupPanelHandle() {
  const panel = document.getElementById("panel");
  const handle = document.getElementById("panel-handle");
  if (!panel || !handle) return;

  function toggleFullState(forceFull) {
    if (panel.classList.contains("is-closed")) return;
    if (typeof forceFull === "boolean") {
      panel.classList.toggle("is-full", forceFull);
    } else {
      panel.classList.toggle("is-full");
    }
    /* 等待高度過渡完成後重新將目標對齊在卡片上方可視地圖中心 */
    setTimeout(() => {
      realignCurrentFocusTarget();
    }, 240);
  }

  handle.addEventListener("click", () => {
    toggleFullState();
  });

  let touchStartY = null;
  handle.addEventListener("touchstart", e => {
    if (e.touches && e.touches.length === 1) {
      touchStartY = e.touches[0].clientY;
    }
  }, { passive: true });

  handle.addEventListener("touchend", e => {
    if (touchStartY === null || !e.changedTouches || e.changedTouches.length === 0) return;
    const deltaY = e.changedTouches[0].clientY - touchStartY;
    touchStartY = null;
    if (deltaY < -35) {
      toggleFullState(true);
    } else if (deltaY > 35) {
      toggleFullState(false);
    }
  }, { passive: true });
}

/* ==========================================================================
   9. 啟動流程（載入 data/places.json，地圖設定 zoomSnap: 0.25）
   ========================================================================== */
async function initApp() {
  map = L.map("map", {
    zoomControl: true,
    zoomSnap: 0.25
  }).setView([48.5, 14.0], 6);

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
    maxZoom: 19
  }).addTo(map);

  renderMapLegend("overview");
  setupPanelHandle();
  map.on("zoomend moveend", () => {
    requestAnimationFrame(updateMapLabelsLayout);
  });
  window.addEventListener("hashchange", handleRoute);
  window.addEventListener("resize", () => {
    realignCurrentFocusTarget();
  });

  try {
    const response = await fetch("data/places.json");
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    if (!data || !Array.isArray(data.places)) {
      throw new Error("Invalid places.json schema");
    }

    placesData = data.places;
    placeMap.clear();
    attractionLookup.clear();

    placesData.forEach(place => {
      placeMap.set(place.id, place);
      if (Array.isArray(place.attractions)) {
        place.attractions.forEach(attr => {
          attractionLookup.set(attr.id, { place, attraction: attr });
        });
      }
    });

    allPlacesBounds = L.latLngBounds(placesData.map(p => [p.lat, p.lng]));
    buildPlaceMarkers();
    updateWishlistBadge();
    handleRoute();
  } catch (_err) {
    const errorBanner = document.getElementById("error-banner");
    if (errorBanner) {
      errorBanner.hidden = false;
    }
    const contentEl = document.getElementById("panel-content");
    if (contentEl) {
      contentEl.innerHTML = `
        <div class="empty-hint-box">
          <p>資料載入失敗，請重新整理</p>
        </div>
      `;
    }
  }
}

document.addEventListener("DOMContentLoaded", initApp);
