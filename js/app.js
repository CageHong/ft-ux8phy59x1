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
const STORAGE_KEY_NIGHTS = "familytrip_nights";
const STORAGE_KEY_EXTRA = "familytrip_extra";

const DEFAULT_WHO_CHOICES = ["爸", "媽", "姊"];
const DEFAULT_NIGHTS_CHOICES = ["不去", "當天來回", "1 晚", "2 晚"];
/* 郊外晚數「不去」常數（要和 nightsChoices 的第一個選項一致，不計入想去列表數字） */
const NIGHTS_NOT_GOING = DEFAULT_NIGHTS_CHOICES[0];
const DEFAULT_CITY_CHOICES = ["布拉格", "維也納", "布達佩斯", "斯徒加特", "慕尼黑", "薩爾斯堡"];
const DEFAULT_DAYS_CHOICES = ["7 天以內", "8～10 天", "11～12 天", "13～14 天"];

/* 機場飛機 inline SVG（不使用 emoji，確保跨平台顯示一致） */
const AIRPLANE_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 16v-2l-8-5V3.5A1.5 1.5 0 0 0 11.5 2 1.5 1.5 0 0 0 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/></svg>`;

/* 回全區房子 inline SVG（D46） */
const HOME_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 3 11h2.5v9h5v-6h3v6h5v-9H21L12 3.5z"/></svg>`;

/* 疲累程度對應格數（D45：輕鬆 1 格、普通 2 格、較累 3 格） */
const EFFORT_LEVEL_MAP = {
  "輕鬆": 1,
  "普通": 2,
  "較累": 3
};

function renderEffortHtml(effortStr, showText = false) {
  if (!effortStr) return showText ? "—" : "";
  const level = EFFORT_LEVEL_MAP[effortStr] || 0;
  if (level === 0) {
    return showText ? `<span class="effort-tag">${escapeHtml(effortStr)}</span>` : "";
  }
  const dotsHtml = [1, 2, 3].map(i => {
    const isFilled = i <= level;
    return `<span class="effort-cell ${isFilled ? "is-filled" : "is-empty"}">${isFilled ? "●" : "○"}</span>`;
  }).join("");
  const textHtml = showText ? `<span class="effort-label-text">${escapeHtml(effortStr)}</span>` : "";
  return `
    <span class="effort-meter ${showText ? "with-text" : ""}" role="img" aria-label="疲累程度：${escapeHtml(effortStr)}">
      <span class="effort-dots" aria-hidden="true">${dotsHtml}</span>${textHtml}
    </span>
  `;
}

/* 執行期狀態（所有地點與景點文字皆由 fetch('data/places.json') 載入；表單設定由 fetch('data/form.json') 載入） */
let placesData = [];
let placeMap = new Map();
let attractionLookup = new Map(); // attrId -> { place, attraction }
let formConfig = null;
let map = null;
let allPlacesBounds = null;
let placeMarkersLayer = null;
let attractionMarkersLayer = null;
let subitemMarker = null;
let activeSubitemData = null; // { placeId, attractionId, index, subitem }
let currentAttractionPlaceId = null;
let currentFocusTarget = null; // { lat, lng, zoom } 或 { type: "bounds", bounds, extraPadding }
let lastNonListHash = "#/";
let wishlistActiveTab = "spots"; // "spots" | "extra"

function hasValidCoords(obj) {
  return Boolean(
    obj &&
    typeof obj.lat === "number" &&
    Number.isFinite(obj.lat) &&
    typeof obj.lng === "number" &&
    Number.isFinite(obj.lng)
  );
}

/* ==========================================================================
   1. localStorage 想去列表、名字與郊外晚數管理
   ========================================================================== */
function getWhoChoices() {
  if (formConfig && Array.isArray(formConfig.whoChoices) && formConfig.whoChoices.length > 0) {
    return formConfig.whoChoices;
  }
  return DEFAULT_WHO_CHOICES;
}

function getNightsChoices() {
  if (formConfig && Array.isArray(formConfig.nightsChoices) && formConfig.nightsChoices.length > 0) {
    return formConfig.nightsChoices;
  }
  return DEFAULT_NIGHTS_CHOICES;
}

function getCityChoices() {
  if (formConfig && Array.isArray(formConfig.cityChoices) && formConfig.cityChoices.length > 0) {
    return formConfig.cityChoices;
  }
  return DEFAULT_CITY_CHOICES;
}

function getDaysChoices() {
  if (formConfig && Array.isArray(formConfig.daysChoices) && formConfig.daysChoices.length > 0) {
    return formConfig.daysChoices;
  }
  return DEFAULT_DAYS_CHOICES;
}

function getExtraData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_EXTRA);
    if (!raw) return { city: "", days: "", notes: "" };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { city: "", days: "", notes: "" };
    }
    const cityChoices = getCityChoices();
    const daysChoices = getDaysChoices();
    const city = (typeof parsed.city === "string" && cityChoices.includes(parsed.city)) ? parsed.city : "";
    const days = (typeof parsed.days === "string" && daysChoices.includes(parsed.days)) ? parsed.days : "";
    const notes = typeof parsed.notes === "string" ? parsed.notes : "";
    return { city, days, notes };
  } catch (_e) {
    return { city: "", days: "", notes: "" };
  }
}

function saveExtraData(partial) {
  const current = getExtraData();
  const next = {
    city: partial && typeof partial.city === "string" ? partial.city : current.city,
    days: partial && typeof partial.days === "string" ? partial.days : current.days,
    notes: partial && typeof partial.notes === "string" ? partial.notes : current.notes
  };
  try {
    localStorage.setItem(STORAGE_KEY_EXTRA, JSON.stringify(next));
  } catch (_e) {
    /* ignore */
  }
  return next;
}

function toggleExtraChoice(field, choice) {
  const current = getExtraData();
  const nextVal = current[field] === choice ? "" : choice;
  saveExtraData({ [field]: nextVal });
  return nextVal;
}

function countExtraFilled(extraObj) {
  const data = extraObj || getExtraData();
  let count = 0;
  if (data.city) count++;
  if (data.days) count++;
  if (data.notes && data.notes.trim() !== "") count++;
  return count;
}

function countPositiveNights(nightsMap) {
  if (!nightsMap || typeof nightsMap !== "object") return 0;
  return Object.values(nightsMap).filter(val => Boolean(val) && val !== NIGHTS_NOT_GOING).length;
}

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
    const raw = localStorage.getItem(STORAGE_KEY_NAME) || "";
    const choices = getWhoChoices();
    /* 存的值不在 whoChoices 裡（舊版自由輸入的名字）就當作沒選 */
    return choices.includes(raw) ? raw : "";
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

function getNightsMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NIGHTS);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const choices = getNightsChoices();
    const cleaned = {};
    Object.keys(parsed).forEach(placeId => {
      const val = parsed[placeId];
      if (typeof val === "string" && choices.includes(val)) {
        const place = placeMap.get(placeId);
        if (!placeMap.size || (place && place.type === "countryside")) {
          cleaned[placeId] = val;
        }
      }
    });
    return cleaned;
  } catch (_e) {
    return {};
  }
}

function getPlaceNights(placeId) {
  return getNightsMap()[placeId] || "";
}

function togglePlaceNights(placeId, choice) {
  const mapObj = getNightsMap();
  if (mapObj[placeId] === choice) {
    delete mapObj[placeId];
  } else {
    mapObj[placeId] = choice;
  }
  try {
    localStorage.setItem(STORAGE_KEY_NIGHTS, JSON.stringify(mapObj));
  } catch (_e) {
    /* ignore */
  }
  updateWishlistBadge();
  return mapObj[placeId] || "";
}

function updateWishlistBadge() {
  const countEl = document.getElementById("wishlist-count");
  if (countEl) {
    const validIds = getWishlistItems().filter(id => attractionLookup.has(id));
    const nightsCount = countPositiveNights(getNightsMap());
    countEl.textContent = String(validIds.length + nightsCount);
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
        <span class="legend-label-major">主要城市</span>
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
   3. 標籤防重疊排版與優先序隱藏機制（緊貼 8 方位，通用於全區地名與城市內景點）
   ========================================================================== */
function rectsOverlap(r1, r2, pad = 2) {
  return !(
    r1.right + pad < r2.left ||
    r1.left - pad > r2.right ||
    r1.bottom + pad < r2.top ||
    r1.top - pad > r2.bottom
  );
}

function runCollisionFreeLabelLayout(items) {
  if (!map || items.length === 0) return;

  const mapSize = map.getSize();
  const mapW = mapSize.x || window.innerWidth;
  const mapH = mapSize.y || window.innerHeight;
  /* 手機版若有底部滑出卡片，將可視高度上限設在卡片頂端上方，避免標籤被排進卡片遮擋區 */
  const occlusion = getMobilePanelOcclusionHeight();
  const visibleBottom = Math.max(120, mapH - occlusion - 6);

  const placedLabelRects = [];
  /* 右上角「想去列表（n）」與左上角 Leaflet 縮放控制項也列為障礙區，避免標籤被浮動按鈕蓋住 */
  const uiControlObstacles = [];
  const mapEl = map.getContainer();
  const mapClientRect = mapEl ? mapEl.getBoundingClientRect() : null;
  if (mapClientRect) {
    [".wishlist-fab", ".leaflet-control-zoom", ".leaflet-control-overview"].forEach(sel => {
      const ctrlEl = document.querySelector(sel);
      if (ctrlEl && !ctrlEl.hidden) {
        const cr = ctrlEl.getBoundingClientRect();
        if (cr.width > 0 && cr.height > 0) {
          uiControlObstacles.push({
            left: cr.left - mapClientRect.left,
            right: cr.right - mapClientRect.left,
            top: cr.top - mapClientRect.top,
            bottom: cr.bottom - mapClientRect.top
          });
        }
      }
    });
  }

  /* 把畫面上所有標記的圓點（含沒顯示標籤的標記）也當成障礙物 */
  const allPinObstacles = items.map(item => {
    const r = item.pinRadius || 7;
    return {
      item,
      rect: {
        left: item.pt.x - r,
        right: item.pt.x + r,
        top: item.pt.y - r,
        bottom: item.pt.y + r
      }
    };
  });

  /* 標籤最近邊緣距離標記邊緣固定 4px（不超過 6px），斜角為 3px（對角距離約 4.2px <= 6px） */
  const CARDINAL_GAP = 4;
  const DIAGONAL_GAP = 3;

  function buildItemCandidates(item) {
    const { pt, w, h, pinRadius } = item;
    const r = pinRadius || 7;
    /* 候選位置的順序嚴格固定：右、左、上、下、四個斜角（右上、左上、右下、左下） */
    return [
      /* 1. 右 */
      { dx: r + CARDINAL_GAP, dy: Math.round(-h / 2) },
      /* 2. 左 */
      { dx: -(r + CARDINAL_GAP + w), dy: Math.round(-h / 2) },
      /* 3. 上 */
      { dx: Math.round(-w / 2), dy: -(r + CARDINAL_GAP + h) },
      /* 4. 下 */
      { dx: Math.round(-w / 2), dy: r + CARDINAL_GAP },
      /* 5. 右上 */
      { dx: r + DIAGONAL_GAP, dy: -(r + DIAGONAL_GAP + h) },
      /* 6. 左上 */
      { dx: -(r + DIAGONAL_GAP + w), dy: -(r + DIAGONAL_GAP + h) },
      /* 7. 右下 */
      { dx: r + DIAGONAL_GAP, dy: r + DIAGONAL_GAP },
      /* 8. 左下 */
      { dx: -(r + DIAGONAL_GAP + w), dy: r + DIAGONAL_GAP }
    ];
  }

  /* 預先計算每個項目的有效候選方位數（不超出邊界、不碰浮動按鈕、不碰 ★ 重點圓點），同優先序時讓受限較多的項目（例如較寬或夾在邊界與其他 ★ 圓點間的 ★ 標籤）先挑位置 */
  items.forEach(item => {
    const cands = buildItemCandidates(item);
    let validCount = 0;
    for (const cand of cands) {
      const rect = {
        left: item.pt.x + cand.dx,
        right: item.pt.x + cand.dx + item.w,
        top: item.pt.y + cand.dy,
        bottom: item.pt.y + cand.dy + item.h
      };
      if (rect.left < 4 || rect.right > mapW - 4 || rect.top < 4 || rect.bottom > visibleBottom) {
        continue;
      }
      let blocked = false;
      for (const uiObs of uiControlObstacles) {
        if (rectsOverlap(rect, uiObs, 2)) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      for (const pinObs of allPinObstacles) {
        if (pinObs.item === item) continue;
        if (rectsOverlap(rect, pinObs.rect, 2)) {
          if (pinObs.item.isImportantPin || !item.canCoverNormalPins) {
            blocked = true;
            break;
          }
        }
      }
      if (!blocked) validCount++;
    }
    item.validCandidateCount = validCount;
  });

  items.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.canCoverNormalPins && b.canCoverNormalPins && a.validCandidateCount !== b.validCandidateCount) {
      return a.validCandidateCount - b.validCandidateCount;
    }
    return a.pt.y - b.pt.y;
  });

  items.forEach(item => {
    const { pt, w, h, labelEl } = item;
    const candidates = buildItemCandidates(item);

    const chosenCandidates = [];

    for (let candIdx = 0; candIdx < candidates.length; candIdx++) {
      const cand = candidates[candIdx];
      const rect = {
        left: pt.x + cand.dx,
        right: pt.x + cand.dx + w,
        top: pt.y + cand.dy,
        bottom: pt.y + cand.dy + h
      };

      /* 檢查是否超出地圖可視邊界 */
      if (rect.left < 4 || rect.right > mapW - 4 || rect.top < 4 || rect.bottom > visibleBottom) {
        continue;
      }

      /* 0. 檢查是否與左上角縮放按鈕或右上角「想去列表」浮動按鈕重疊 */
      let hasUiOverlap = false;
      for (const uiObs of uiControlObstacles) {
        if (rectsOverlap(rect, uiObs, 2)) {
          hasUiOverlap = true;
          break;
        }
      }
      if (hasUiOverlap) continue;

      /* 1. 硬性零重疊檢查：標籤之間絕對不能重疊 */
      let hasLabelOverlap = false;
      for (const placed of placedLabelRects) {
        if (rectsOverlap(rect, placed, 2)) {
          hasLabelOverlap = true;
          break;
        }
      }
      if (hasLabelOverlap) continue;

      /* 2. 檢查與其他標記圓點的重疊情況 */
      let hasImportantPinOverlap = false;
      let normalPinOverlapCount = 0;

      for (const pinObs of allPinObstacles) {
        if (pinObs.item === item) continue;
        if (rectsOverlap(rect, pinObs.rect, 2)) {
          if (pinObs.item.isImportantPin) {
            hasImportantPinOverlap = true;
            break;
          } else {
            normalPinOverlapCount++;
          }
        }
      }

      /* 無論哪種標籤，都不能蓋住 ★ 重點圓點（或全區地點圓點、查看中／子項目圓點） */
      if (hasImportantPinOverlap) continue;

      if (item.canCoverNormalPins) {
        /* ★ 標籤與查看中的景點：先找不壓到任何圓點的方位；找不到時可蓋住一般景點圓點（選蓋到最少圓點的方位） */
        if (normalPinOverlapCount === 0) {
          chosenCandidates.push({ dx: cand.dx, dy: cand.dy, rect, normalPinOverlapCount: 0, candIdx });
          break;
        }
        chosenCandidates.push({ dx: cand.dx, dy: cand.dy, rect, normalPinOverlapCount, candIdx });
      } else {
        /* 一般／已加入景點的標籤：避開所有圓點 */
        if (normalPinOverlapCount > 0) continue;
        chosenCandidates.push({ dx: cand.dx, dy: cand.dy, rect, normalPinOverlapCount: 0, candIdx });
        break;
      }
    }

    let chosen = null;
    if (chosenCandidates.length > 0) {
      chosenCandidates.sort((a, b) => {
        if (a.normalPinOverlapCount !== b.normalPinOverlapCount) {
          return a.normalPinOverlapCount - b.normalPinOverlapCount;
        }
        return a.candIdx - b.candIdx;
      });
      chosen = chosenCandidates[0];
    }

    if (chosen) {
      /* 找到第一個不重疊的緊貼位置 → 顯示標籤 */
      placedLabelRects.push(chosen.rect);
      labelEl.classList.remove("is-hidden-label");
      labelEl.style.setProperty("--label-dx", `${chosen.dx}px`);
      labelEl.style.setProperty("--label-dy", `${chosen.dy}px`);
    } else {
      /* 所有緊貼位置都會重疊 → 依優先順序藏起標籤文字（圓點保留） */
      labelEl.classList.add("is-hidden-label");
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

    placeWraps.forEach(wrap => {
      const placeId = wrap.getAttribute("data-place-id");
      const place = placeMap.get(placeId);
      const labelEl = wrap.querySelector(".place-label");
      if (!place || !labelEl || !hasValidCoords(place)) return;

      const pt = map.latLngToContainerPoint([place.lat, place.lng]);
      const w = labelEl.offsetWidth || 56;
      const h = labelEl.offsetHeight || 22;
      /* 機場標記圓框半徑 11px，主要城市、次要城市、郊外圓點半徑皆為 6.5px（取 7px） */
      const pinRadius = place.type === "airport" ? 11 : 7;

      items.push({
        priority: placeTypePriority[place.type] ?? 4,
        pt,
        w,
        h,
        pinRadius,
        labelEl,
        isImportantPin: true,
        canCoverNormalPins: false
      });
    });

    items.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.pt.y - b.pt.y;
    });

    runCollisionFreeLabelLayout(items);
  }

  /* 2. 城市內景點與子項目標籤（當進入城市或景點層時） */
  const attrWraps = Array.from(document.querySelectorAll(".attr-pin-wrap"));
  const subitemWrap = document.querySelector(".subitem-pin-wrap");
  if ((attrWraps.length > 0 || subitemWrap) && currentAttractionPlaceId) {
    const place = placeMap.get(currentAttractionPlaceId);
    if (!place || !Array.isArray(place.attractions)) return;

    const wishlistSet = new Set(getWishlistItems());
    const route = parseHashRoute();
    const activeAttrId = route.view === "attraction" ? route.attractionId : null;

    const items = [];

    if (subitemWrap && activeSubitemData && hasValidCoords(activeSubitemData.subitem)) {
      const labelEl = subitemWrap.querySelector(".attr-label");
      if (labelEl) {
        const pt = map.latLngToContainerPoint([
          activeSubitemData.subitem.lat,
          activeSubitemData.subitem.lng
        ]);
        const w = labelEl.offsetWidth || 64;
        const h = labelEl.offsetHeight || 22;
        items.push({
          priority: -1,
          pt,
          w,
          h,
          pinRadius: 6,
          labelEl,
          isImportantPin: true,
          canCoverNormalPins: true
        });
      }
    }

    attrWraps.forEach(wrap => {
      const attrId = wrap.getAttribute("data-attr-id");
      const attr = place.attractions.find(a => a.id === attrId);
      const labelEl = wrap.querySelector(".attr-label");
      if (!attr || !labelEl || attr.theme || !hasValidCoords(attr)) return;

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

      const isActiveOrImportant = attr.id === activeAttrId || Boolean(attr.important);

      items.push({
        priority,
        pt,
        w,
        h,
        pinRadius,
        labelEl,
        isImportantPin: isActiveOrImportant,
        canCoverNormalPins: isActiveOrImportant
      });
    });

    items.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.pt.y - b.pt.y;
    });

    runCollisionFreeLabelLayout(items);
  }
}

/* ==========================================================================
   4. 地圖初始化、中心對齊（扣除手機底部卡片高度）與標記圖層顯隱
   ========================================================================== */
function isMobileViewport() {
  return window.innerWidth < 768;
}

function parseCssRemOrPx(varName, fallbackPx) {
  const rootStyle = getComputedStyle(document.documentElement);
  const raw = (rootStyle.getPropertyValue(varName) || "").trim();
  if (!raw) return fallbackPx;
  const num = parseFloat(raw);
  if (!Number.isFinite(num)) return fallbackPx;
  if (raw.endsWith("rem")) {
    const rootFontSize = parseFloat(rootStyle.fontSize) || 16;
    return Math.round(num * rootFontSize);
  }
  return Math.round(num);
}

function getMobilePanelOcclusionHeight() {
  if (!isMobileViewport()) return 0;
  const panel = document.getElementById("panel");
  if (!panel || panel.classList.contains("is-closed")) return 0;
  /* 若正處於高度 CSS transition 過渡中，直接依目標狀態 class 與 CSS 變數計算高度，確保地圖對齊精準 */
  const peekPx = parseCssRemOrPx("--panel-peek-height", 60);
  if (panel.classList.contains("is-peek")) {
    return peekPx;
  }
  const vh = window.innerHeight || document.documentElement.clientHeight || 800;
  if (panel.classList.contains("is-full")) {
    const reservePx = parseCssRemOrPx("--panel-full-top-reserve", 120);
    return Math.min(Math.round(vh * 0.86), Math.max(peekPx, vh - reservePx));
  }
  const measured = panel.offsetHeight;
  if (measured > peekPx + 10 && measured < Math.round(vh * 0.7)) return measured;
  return Math.round(vh * 0.52);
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
    if (!hasValidCoords(place)) return;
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
      const targetHash = `#/${place.id}`;
      if (window.location.hash === targetHash) {
        handleRoute();
      } else {
        location.hash = targetHash;
      }
    });
    marker.addTo(placeMarkersLayer);
  });

  requestAnimationFrame(updateMapLabelsLayout);
}

function clearSubitemMarker() {
  if (subitemMarker && map) {
    if (map.hasLayer(subitemMarker)) {
      map.removeLayer(subitemMarker);
    }
  }
  subitemMarker = null;
  activeSubitemData = null;
  requestAnimationFrame(updateMapLabelsLayout);
}

function renderSubitemMarker(place, attraction, index, sub) {
  if (!map || !hasValidCoords(sub)) return;
  if (subitemMarker && map.hasLayer(subitemMarker)) {
    map.removeLayer(subitemMarker);
  }
  activeSubitemData = {
    placeId: place.id,
    attractionId: attraction.id,
    index,
    subitem: sub
  };

  const icon = L.divIcon({
    className: "subitem-marker-icon",
    html: `
      <div class="subitem-pin-wrap" data-subitem-index="${escapeHtml(String(index))}">
        <div class="subitem-pin"></div>
        <span class="attr-label is-subitem">${escapeHtml(sub.name)}</span>
      </div>
    `,
    iconSize: [26, 26],
    iconAnchor: [13, 13]
  });

  subitemMarker = L.marker([sub.lat, sub.lng], {
    icon,
    zIndexOffset: 1000
  }).addTo(map);

  requestAnimationFrame(updateMapLabelsLayout);
}

function clearAttractionMarkers() {
  clearSubitemMarker();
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
    /* 主題項目（theme: true）或無座標景點不在地圖上畫標記 */
    if (attr.theme || !hasValidCoords(attr)) return;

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
          <div class="${pinClasses}">${starChar}</div>
          ${badgeHtml}
          <span class="${labelClasses}">${escapeHtml(labelPrefix + attr.name + labelSuffix)}</span>
        </div>
      `,
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });

    /* 疊放順序（D39）：查看中 (900) > 一般／已加入 (500) > ★ (200)，讓被 ★ 標籤蓋住的一般景點圓點疊在 ★ 標籤上面且可直接點擊 */
    const marker = L.marker([attr.lat, attr.lng], {
      icon,
      zIndexOffset: isActive ? 900 : (isImportant ? 200 : 500)
    });

    marker.on("click", () => {
      const targetHash = `#/${place.id}/${attr.id}`;
      if (window.location.hash === targetHash) {
        handleRoute();
      } else {
        location.hash = targetHash;
      }
    });
    marker.addTo(attractionMarkersLayer);
  });

  requestAnimationFrame(updateMapLabelsLayout);
}

function focusAttractionDefaultView(place, attraction) {
  if (!map || !attraction) return;
  if (!attraction.theme && hasValidCoords(attraction)) {
    focusMapPoint(attraction.lat, attraction.lng, 16);
    return;
  }
  /* 主題項目（或無自身座標景點）：框住全部有座標的子項目範圍，但不畫子項目標記 */
  const validSubs = Array.isArray(attraction.includes)
    ? attraction.includes.filter(s => hasValidCoords(s))
    : [];
  if (validSubs.length >= 2) {
    const subBounds = L.latLngBounds(validSubs.map(s => [s.lat, s.lng]));
    focusMapBounds(subBounds, [36, 36]);
  } else if (validSubs.length === 1) {
    focusMapPoint(validSubs[0].lat, validSubs[0].lng, 15);
  } else if (hasValidCoords(place)) {
    focusMapPoint(place.lat, place.lng, typeof place.zoom === "number" ? place.zoom : 13);
  }
}

function selectSubitem(place, attraction, index) {
  const includes = Array.isArray(attraction.includes) ? attraction.includes : [];
  const sub = includes[index];
  if (!sub) return;

  const isSameSelected = Boolean(
    activeSubitemData &&
    activeSubitemData.placeId === place.id &&
    activeSubitemData.attractionId === attraction.id &&
    activeSubitemData.index === index
  );

  const itemEls = document.querySelectorAll(".include-item[data-subitem-index]");

  if (isSameSelected) {
    /* 再點同一列：收起該子項目標記，並恢復景點卡預設視野 */
    clearSubitemMarker();
    itemEls.forEach(el => {
      el.classList.remove("is-selected");
      const btn = el.querySelector(".include-select-btn");
      if (btn) btn.setAttribute("aria-pressed", "false");
    });
    focusAttractionDefaultView(place, attraction);
    return;
  }

  /* 點選某個子項目 */
  itemEls.forEach(el => {
    const idx = Number(el.getAttribute("data-subitem-index"));
    const selected = idx === index;
    el.classList.toggle("is-selected", selected);
    const btn = el.querySelector(".include-select-btn");
    if (btn) btn.setAttribute("aria-pressed", selected ? "true" : "false");
  });

  if (!hasValidCoords(sub)) {
    clearSubitemMarker();
    return;
  }

  renderSubitemMarker(place, attraction, index, sub);

  if (attraction.theme || !hasValidCoords(attraction)) {
    /* 主題項目的子項目：維持框住全部子項目的範圍，只加上選中那一處的標記，不拉近到單一處 */
    focusAttractionDefaultView(place, attraction);
  } else {
    /* 一般景點的子項目：若座標與母景點相同則用 focusMapPoint，否則用 focusMapBounds 讓它和母景點都在畫面內 */
    const sameCoords =
      Math.abs(attraction.lat - sub.lat) < 1e-5 &&
      Math.abs(attraction.lng - sub.lng) < 1e-5;
    if (sameCoords) {
      focusMapPoint(sub.lat, sub.lng, 16);
    } else {
      const pairBounds = L.latLngBounds([
        [attraction.lat, attraction.lng],
        [sub.lat, sub.lng]
      ]);
      focusMapBounds(pairBounds, [48, 48]);
    }
  }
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

function renderDescriptionHtml(guide, fallbackText) {
  if (guide && typeof guide === "object") {
    const paragraphs = Array.isArray(guide.paragraphs)
      ? guide.paragraphs.filter(p => typeof p === "string" && p.trim() !== "")
      : [];
    const trivia = guide.trivia && typeof guide.trivia === "object" && guide.trivia.text
      ? guide.trivia
      : null;

    if (paragraphs.length > 0 || trivia) {
      const parasHtml = paragraphs
        .map(p => `<p class="card-summary">${escapeHtml(p)}</p>`)
        .join("");
      const triviaLabelHtml = trivia && trivia.label
        ? `<strong class="guide-trivia-label">${escapeHtml(trivia.label)}：</strong>`
        : "";
      const triviaHtml = trivia
        ? `<div class="guide-trivia style-a">${triviaLabelHtml}<span>${escapeHtml(trivia.text)}</span></div>`
        : "";
      return `<div class="guide-block">${parasHtml}${triviaHtml}</div>`;
    }
  }
  if (fallbackText) {
    return `<p class="card-summary">${escapeHtml(fallbackText)}</p>`;
  }
  return "";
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

function setPanelPeekTitle(titleText) {
  const titleEl = document.getElementById("panel-peek-title");
  if (titleEl) {
    titleEl.textContent = titleText || "";
  }
}

function openPanel(full = false) {
  const panel = document.getElementById("panel");
  const layout = document.getElementById("app-layout");
  panel.classList.remove("is-closed", "is-peek");
  if (layout) {
    layout.classList.add("has-open-panel");
    layout.classList.remove("is-panel-peek");
  }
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
  panel.classList.remove("is-full", "is-peek");
  if (layout) {
    layout.classList.remove("has-open-panel", "is-panel-peek");
  }
}

/* ==========================================================================
   6. 各層畫面渲染（第 0 層、城市卡、內容準備中卡、景點卡、想去列表）
   ========================================================================== */
function renderOverviewPanel() {
  closePanelOnMobile();
  setPanelPeekTitle("");
  setPanelNavigation([], "#/");
  const contentEl = document.getElementById("panel-content");
  contentEl.innerHTML = `
    <div class="empty-hint-box">
      <p>點地圖上的地點查看介紹與景點，將喜歡的地方加入想去列表。</p>
    </div>
  `;
}

function renderAirportCard(place) {
  openPanel(false);
  setPanelPeekTitle(place.name);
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
  if (place.direct) {
    const directClass = place.direct === "需轉機" ? "meta-tag" : "meta-tag tag-direct";
    tags.push(`<span class="${directClass}">${escapeHtml(place.direct)}</span>`);
  }
  const tagsHtml = tags.length > 0 ? `<div class="meta-tags">${tags.join("")}</div>` : "";

  let transportHtml = "";
  if (Array.isArray(place.transport) && place.transport.length > 0) {
    const items = place.transport.map(t =>
      `<li>到${escapeHtml(t.to)}：${escapeHtml(t.mode)}${escapeHtml(t.time)}</li>`
    ).join("");
    transportHtml = `
      <div class="transport-box">
        <div class="transport-title">到市區／城市</div>
        <ul class="transport-list">${items}</ul>
      </div>
    `;
  }

  const contentEl = document.getElementById("panel-content");
  contentEl.innerHTML = `
    <div class="card-title-row">
      <h1 class="card-title">${escapeHtml(place.name)}${localHtml}</h1>
      ${tagsHtml}
    </div>
    ${place.summary ? `<p class="card-summary">${escapeHtml(place.summary)}</p>` : ""}
    ${transportHtml}
  `;
  contentEl.scrollTop = 0;
}

function renderPreparingCard(place) {
  openPanel(false);
  setPanelPeekTitle(place.name);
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
  setPanelPeekTitle(place.name);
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

  /* 郊外卡「想住幾晚」（D19）：放在建議晚數標籤那一列的下方，不要放在簡介上面 */
  let nightsPickerHtml = "";
  if (place.type === "countryside") {
    const selectedNight = getPlaceNights(place.id);
    const nightsBtnsHtml = getNightsChoices().map(choice => {
      const isSelected = choice === selectedNight;
      return `
        <button
          type="button"
          class="choice-btn ${isSelected ? "is-selected" : ""}"
          data-nights-choice="${escapeHtml(choice)}"
          aria-pressed="${isSelected ? "true" : "false"}"
        >${escapeHtml(choice)}</button>
      `;
    }).join("");
    nightsPickerHtml = `
      <div class="nights-picker-box">
        <div class="nights-picker-label">想住幾晚</div>
        <div class="choice-btn-group" role="group" aria-label="想住幾晚">${nightsBtnsHtml}</div>
      </div>
    `;
  }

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
      const themeHtml = attr.theme ? `<span class="theme-tag">主題</span>` : "";
      const addedHtml = wishlistSet.has(attr.id)
        ? `<span class="added-indicator">✓ 已加入</span>`
        : "";
      const effortHtml = attr.effort
        ? renderEffortHtml(attr.effort, false)
        : "";

      return `
        <li class="spot-item">
          <a class="spot-link" href="#/${escapeHtml(place.id)}/${escapeHtml(attr.id)}">
            <span class="spot-name-wrap">${starHtml}<span>${escapeHtml(attr.name)}</span>${themeHtml}</span>
            <span class="spot-right-meta">${addedHtml}${effortHtml}</span>
          </a>
        </li>
      `;
    }).join("");

    return `
      <div class="spot-group">
        <div class="spot-group-title">
          <span>${escapeHtml(group.category)}</span>
          <span class="spot-group-col-label">疲累度</span>
        </div>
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
    ${nightsPickerHtml}
    ${renderDescriptionHtml(place.guide, place.summary)}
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

  contentEl.querySelectorAll("[data-nights-choice]").forEach(btn => {
    btn.addEventListener("click", () => {
      const choice = btn.getAttribute("data-nights-choice");
      if (!choice) return;
      const nowSelected = togglePlaceNights(place.id, choice);
      contentEl.querySelectorAll("[data-nights-choice]").forEach(b => {
        const isSel = b.getAttribute("data-nights-choice") === nowSelected;
        b.classList.toggle("is-selected", isSel);
        b.setAttribute("aria-pressed", isSel ? "true" : "false");
      });
    });
  });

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
  setPanelPeekTitle(`${attraction.important ? "★ " : ""}${attraction.name}`);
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
  const themeTagHtml = attraction.theme ? `<span class="theme-tag">主題</span>` : "";

  /* 主題項目說明文字（D35） */
  const themeNoticeHtml = attraction.theme
    ? `<p class="theme-notice">選這項表示想做這件事，去哪一處之後再決定</p>`
    : "";

  /* 子項目（D34）：標題「包含」，每列中文名＋當地名稱（.en-place），旁有小的「地圖 ↗」連結 */
  let includesHtml = "";
  if (Array.isArray(attraction.includes) && attraction.includes.length > 0) {
    const itemsHtml = attraction.includes.map((sub, idx) => {
      const subLocalHtml = sub.nameLocal
        ? ` <span class="en-place">${escapeHtml(sub.nameLocal)}</span>`
        : "";
      const subGmapsHtml = hasValidCoords(sub)
        ? `<a class="subitem-gmaps-link" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(sub.lat)},${encodeURIComponent(sub.lng)}" target="_blank" rel="noopener noreferrer">地圖 ↗</a>`
        : "";

      return `
        <li class="include-item" data-subitem-index="${idx}">
          <button type="button" class="include-select-btn" data-subitem-btn="${idx}" aria-pressed="false">
            <span class="include-pin-indicator" aria-hidden="true"></span>
            <span class="include-name-text">${escapeHtml(sub.name)}${subLocalHtml}</span>
          </button>
          ${subGmapsHtml}
        </li>
      `;
    }).join("");

    includesHtml = `
      <div class="includes-box">
        <div class="includes-title">包含</div>
        <ul class="includes-list">${itemsHtml}</ul>
      </div>
    `;
  }

  /* 主題項目或無座標景點沒有整體的 Google 地圖連結；有 website 時加「官網 ↗」（D42） */
  const extLinks = [];
  if (!attraction.theme && hasValidCoords(attraction)) {
    const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(attraction.lat)},${encodeURIComponent(attraction.lng)}`;
    extLinks.push(`
      <a class="gmaps-link" href="${escapeHtml(gmapsUrl)}" target="_blank" rel="noopener noreferrer">
        在 Google 地圖開啟 ↗
      </a>
    `);
  }
  if (attraction.website && String(attraction.website).trim() !== "") {
    extLinks.push(`
      <a class="gmaps-link website-link" href="${escapeHtml(String(attraction.website).trim())}" target="_blank" rel="noopener noreferrer">
        官網 ↗
      </a>
    `);
  }
  const extLinksBlockHtml = extLinks.length > 0
    ? `<div class="ext-links-row">${extLinks.join("")}</div>`
    : "";

  const inWishlist = isAttractionInWishlist(attraction.id);

  const contentEl = document.getElementById("panel-content");
  contentEl.innerHTML = `
    ${renderPhotoHtml(attraction.photo, attraction.name)}
    <div class="card-title-row">
      <h1 class="card-title">${starHtml}${escapeHtml(attraction.name)}${localHtml}</h1>
      ${themeTagHtml}
    </div>
    ${renderDescriptionHtml(attraction.guide, attraction.intro)}
    ${themeNoticeHtml}
    ${includesHtml}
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
        <span class="detail-value">${renderEffortHtml(attraction.effort, true)}</span>
      </div>
    </div>
    ${extLinksBlockHtml}
    <button type="button" id="btn-want-toggle" class="btn-want-toggle ${inWishlist ? "state-added" : "state-default"}">
      ${inWishlist ? "✓ 已加入（再按一次移除）" : "〔這個想去〕"}
    </button>
  `;
  contentEl.scrollTop = 0;

  contentEl.querySelectorAll("[data-subitem-btn]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.getAttribute("data-subitem-btn"));
      if (Number.isInteger(idx)) {
        selectSubitem(place, attraction, idx);
      }
    });
  });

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

function buildPrefilledFormUrl(userName, selectedEntries, nightsMap, extraData) {
  if (!formConfig || !formConfig.formUrl) return "";
  const params = [`usp=pp_url`];
  if (formConfig.who && userName) {
    params.push(`${formConfig.who}=${encodeURIComponent(userName)}`);
  }

  /* 每個勾選的景點一組，同一地點重複同一個 entry；景點用 places.json 的 name（不要加 ★、不要用 id） */
  placesData.forEach(place => {
    const entryKey = formConfig.places && formConfig.places[place.id];
    if (!entryKey) return;
    const placeEntries = selectedEntries.filter(e => e.place.id === place.id);
    placeEntries.forEach(({ attraction }) => {
      params.push(`${entryKey}=${encodeURIComponent(attraction.name)}`);
    });
  });

  /* 郊外點想住幾晚：有選才放（含「不去」照樣預填到表單） */
  placesData.forEach(place => {
    if (place.type !== "countryside") return;
    const nightChoice = nightsMap && nightsMap[place.id];
    const nightEntryKey = formConfig.nights && formConfig.nights[place.id];
    if (nightChoice && nightEntryKey) {
      params.push(`${nightEntryKey}=${encodeURIComponent(nightChoice)}`);
    }
  });

  /* 其他問題：最想去的城市、總天數、還有什麼想說的（有填才放，全部 encodeURIComponent） */
  const extra = extraData || getExtraData();
  if (formConfig.city && extra.city) {
    params.push(`${formConfig.city}=${encodeURIComponent(extra.city)}`);
  }
  if (formConfig.days && extra.days) {
    params.push(`${formConfig.days}=${encodeURIComponent(extra.days)}`);
  }
  if (formConfig.notes && extra.notes && extra.notes.trim() !== "") {
    params.push(`${formConfig.notes}=${encodeURIComponent(extra.notes)}`);
  }

  return `${formConfig.formUrl}?${params.join("&")}`;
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
  const nightsMap = getNightsMap();

  /* 依地點分組（維持 placesData 順序）；只選了晚數（含「不去」）、沒勾景點的郊外點也要出現在列表 */
  const placeGroups = [];
  placesData.forEach(place => {
    const items = validEntries.filter(e => e.place.id === place.id);
    const nightChoice = place.type === "countryside" ? (nightsMap[place.id] || "") : "";
    if (items.length > 0 || nightChoice) {
      placeGroups.push({ place, items, nightChoice });
    }
  });

  const groupsHtml = placeGroups.length === 0
    ? `
      <div class="empty-hint-box">
        <p>目前還沒有加入任何景點。可以點地圖上的城市或景點，按〔這個想去〕加入列表。</p>
      </div>
    `
    : placeGroups.map(group => {
      const nightsHtml = group.nightChoice
        ? `<div class="wishlist-group-nights">想住幾晚：${escapeHtml(group.nightChoice)}</div>`
        : "";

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

      const listBlockHtml = group.items.length > 0
        ? `<ul class="wishlist-items">${rowsHtml}</ul>`
        : "";

      return `
        <div class="wishlist-group">
          <div class="wishlist-group-title">${escapeHtml(group.place.name)}</div>
          ${nightsHtml}
          ${listBlockHtml}
        </div>
      `;
    }).join("");

  const savedName = getUserName();
  const whoButtonsHtml = getWhoChoices().map(choice => {
    const isSelected = choice === savedName;
    return `
      <button
        type="button"
        class="choice-btn ${isSelected ? "is-selected" : ""}"
        data-who-choice="${escapeHtml(choice)}"
        aria-pressed="${isSelected ? "true" : "false"}"
      >${escapeHtml(choice)}</button>
    `;
  }).join("");

  const extra = getExtraData();
  const extraCount = countExtraFilled(extra);

  const cityButtonsHtml = getCityChoices().map(choice => {
    const isSelected = choice === extra.city;
    return `
      <button
        type="button"
        class="choice-btn ${isSelected ? "is-selected" : ""}"
        data-extra-city="${escapeHtml(choice)}"
        aria-pressed="${isSelected ? "true" : "false"}"
      >${escapeHtml(choice)}</button>
    `;
  }).join("");

  const daysButtonsHtml = getDaysChoices().map(choice => {
    const isSelected = choice === extra.days;
    return `
      <button
        type="button"
        class="choice-btn ${isSelected ? "is-selected" : ""}"
        data-extra-days="${escapeHtml(choice)}"
        aria-pressed="${isSelected ? "true" : "false"}"
      >${escapeHtml(choice)}</button>
    `;
  }).join("");

  const isSpotsTab = wishlistActiveTab !== "extra";
  const countTotal = validEntries.length + countPositiveNights(nightsMap);
  setPanelPeekTitle(`想去列表（${countTotal}）`);
  const contentEl = document.getElementById("panel-content");
  contentEl.innerHTML = `
    <div class="card-title-row">
      <h1 class="card-title">想去列表（${countTotal}）</h1>
    </div>
    <div class="form-field">
      <div class="form-label">你是誰</div>
      <div class="choice-btn-group" role="group" aria-label="你是誰">
        ${whoButtonsHtml}
      </div>
    </div>
    <div class="choice-btn-group wishlist-tabs" role="tablist" aria-label="想去列表分頁">
      <button
        type="button"
        role="tab"
        class="choice-btn ${isSpotsTab ? "is-selected" : ""}"
        data-wishlist-tab="spots"
        aria-selected="${isSpotsTab ? "true" : "false"}"
      >想去的景點</button>
      <button
        type="button"
        role="tab"
        class="choice-btn ${!isSpotsTab ? "is-selected" : ""}"
        data-wishlist-tab="extra"
        aria-selected="${!isSpotsTab ? "true" : "false"}"
      >
        <span>其他問題</span>
        <span id="extra-tab-badge" class="tab-filled-badge" ${extraCount > 0 ? "" : "hidden"}>${extraCount}</span>
      </button>
    </div>
    <div id="wishlist-tab-spots" class="attractions-section" ${isSpotsTab ? "" : "hidden"}>
      ${groupsHtml}
    </div>
    <div id="wishlist-tab-extra" class="extra-questions-section" ${!isSpotsTab ? "" : "hidden"}>
      <div class="form-field">
        <div class="form-label">最想去的城市</div>
        <div class="choice-btn-group" role="group" aria-label="最想去的城市">
          ${cityButtonsHtml}
        </div>
      </div>
      <div class="form-field">
        <div class="form-label">總天數</div>
        <div class="form-subhint">從台灣出發到回到台灣</div>
        <div class="choice-btn-group" role="group" aria-label="總天數">
          ${daysButtonsHtml}
        </div>
      </div>
      <div class="form-field">
        <label class="form-label" for="extra-notes-input">還有什麼想說的</label>
        <textarea
          id="extra-notes-input"
          class="form-textarea"
          rows="4"
          placeholder="例如：其他想去的景點、想做的事"
        >${escapeHtml(extra.notes)}</textarea>
      </div>
    </div>
    <div class="submit-block">
      <button type="button" id="btn-submit-form" class="btn-submit-form"></button>
      <p id="submit-hint" class="submit-hint"></p>
    </div>
  `;
  contentEl.scrollTop = 0;

  const submitBtn = document.getElementById("btn-submit-form");
  const submitHint = document.getElementById("submit-hint");
  const extraBadgeEl = document.getElementById("extra-tab-badge");
  const tabSpotsEl = document.getElementById("wishlist-tab-spots");
  const tabExtraEl = document.getElementById("wishlist-tab-extra");
  const notesInputEl = document.getElementById("extra-notes-input");

  function updateExtraTabBadge() {
    if (!extraBadgeEl) return;
    const filled = countExtraFilled();
    if (filled > 0) {
      extraBadgeEl.textContent = String(filled);
      extraBadgeEl.hidden = false;
    } else {
      extraBadgeEl.textContent = "";
      extraBadgeEl.hidden = true;
    }
  }

  function updateSubmitState() {
    const currentName = getUserName();
    const currentNightsMap = getNightsMap();
    const hasSelections = validEntries.length > 0 || Object.keys(currentNightsMap).length > 0;
    const hasFormConfig = Boolean(
      formConfig &&
      typeof formConfig.formUrl === "string" &&
      formConfig.formUrl.trim() !== "" &&
      formConfig.who &&
      formConfig.places &&
      formConfig.nights
    );

    const missingReasons = [];
    if (!currentName) missingReasons.push("請先選你是誰");
    if (!hasSelections) missingReasons.push("還沒勾景點，也還沒選住幾晚");

    if (!hasFormConfig) {
      submitBtn.disabled = true;
      submitBtn.textContent = "表單準備中";
      submitHint.textContent = missingReasons.length > 0
        ? `${missingReasons.join("；")}。`
        : "Google 表單準備中，設定完成後即可送出。";
      return;
    }

    if (missingReasons.length > 0) {
      submitBtn.disabled = true;
      submitBtn.textContent = "送出選擇（開啟 Google 表單）";
      submitHint.textContent = `${missingReasons.join("；")}。`;
      return;
    }

    submitBtn.disabled = false;
    submitBtn.textContent = "送出選擇（開啟 Google 表單）";
    submitHint.textContent = "會開啟 Google 表單，已經幫你填好。確認沒問題後按最下面的「提交」。";
  }

  contentEl.querySelectorAll("[data-who-choice]").forEach(btn => {
    btn.addEventListener("click", () => {
      const choice = btn.getAttribute("data-who-choice");
      if (!choice) return;
      saveUserName(choice);
      contentEl.querySelectorAll("[data-who-choice]").forEach(b => {
        const isSel = b.getAttribute("data-who-choice") === choice;
        b.classList.toggle("is-selected", isSel);
        b.setAttribute("aria-pressed", isSel ? "true" : "false");
      });
      updateSubmitState();
    });
  });

  contentEl.querySelectorAll("[data-wishlist-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      const tab = btn.getAttribute("data-wishlist-tab");
      if (tab !== "spots" && tab !== "extra") return;
      wishlistActiveTab = tab;
      const showSpots = tab === "spots";
      if (tabSpotsEl) tabSpotsEl.hidden = !showSpots;
      if (tabExtraEl) tabExtraEl.hidden = showSpots;
      contentEl.querySelectorAll("[data-wishlist-tab]").forEach(b => {
        const isSel = b.getAttribute("data-wishlist-tab") === tab;
        b.classList.toggle("is-selected", isSel);
        b.setAttribute("aria-selected", isSel ? "true" : "false");
      });
    });
  });

  contentEl.querySelectorAll("[data-extra-city]").forEach(btn => {
    btn.addEventListener("click", () => {
      const choice = btn.getAttribute("data-extra-city");
      if (!choice) return;
      const nowSelected = toggleExtraChoice("city", choice);
      contentEl.querySelectorAll("[data-extra-city]").forEach(b => {
        const isSel = b.getAttribute("data-extra-city") === nowSelected;
        b.classList.toggle("is-selected", isSel);
        b.setAttribute("aria-pressed", isSel ? "true" : "false");
      });
      updateExtraTabBadge();
    });
  });

  contentEl.querySelectorAll("[data-extra-days]").forEach(btn => {
    btn.addEventListener("click", () => {
      const choice = btn.getAttribute("data-extra-days");
      if (!choice) return;
      const nowSelected = toggleExtraChoice("days", choice);
      contentEl.querySelectorAll("[data-extra-days]").forEach(b => {
        const isSel = b.getAttribute("data-extra-days") === nowSelected;
        b.classList.toggle("is-selected", isSel);
        b.setAttribute("aria-pressed", isSel ? "true" : "false");
      });
      updateExtraTabBadge();
    });
  });

  if (notesInputEl) {
    /* 打字時只存 localStorage 與更新分頁旁的提醒，不重繪整個想去列表，避免游標跳掉或手機鍵盤收起 */
    notesInputEl.addEventListener("input", () => {
      saveExtraData({ notes: notesInputEl.value });
      updateExtraTabBadge();
    });
  }

  submitBtn.addEventListener("click", () => {
    const currentName = getUserName();
    const currentNightsMap = getNightsMap();
    const hasSelections = validEntries.length > 0 || Object.keys(currentNightsMap).length > 0;
    if (!formConfig || !formConfig.formUrl || !currentName || !hasSelections) return;
    const targetUrl = buildPrefilledFormUrl(currentName, validEntries, currentNightsMap, getExtraData());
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

let overviewControlEl = null;

function initOverviewControl() {
  if (!map) return;
  const OverviewControl = L.Control.extend({
    options: { position: "topleft" },
    onAdd() {
      const container = L.DomUtil.create("div", "leaflet-bar leaflet-control leaflet-control-overview");
      container.id = "btn-map-overview-wrap";
      container.hidden = true;
      container.innerHTML = `
        <a href="#/" id="btn-map-overview" class="btn-map-overview" role="button" aria-label="回全區地圖" title="回全區地圖">
          <span class="overview-icon" aria-hidden="true">${HOME_SVG}</span>
          <span class="overview-label">全區</span>
        </a>
      `;
      L.DomEvent.disableClickPropagation(container);
      overviewControlEl = container;
      return container;
    }
  });
  map.addControl(new OverviewControl());
}

function setOverviewControlVisible(visible) {
  if (!overviewControlEl) return;
  overviewControlEl.hidden = !visible;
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
    setOverviewControlVisible(false);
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
    wishlistActiveTab = "spots";
    setOverviewControlVisible(true);
    clearSubitemMarker();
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
    setOverviewControlVisible(true);
    clearSubitemMarker();

    if (Array.isArray(place.attractions) && place.attractions.length > 0) {
      /* 進到有景點的城市層：把全區地點標記藏起來，圖例切換為城市景點圖例，並以 focusMapBounds 框住該地點全部有座標的非主題景點 */
      hidePlaceMarkersLayer();
      renderMapLegend("city");
      renderAttractionMarkers(place, null);
      renderCityCard(place);
      const validAttrs = place.attractions.filter(a => !a.theme && hasValidCoords(a));
      if (validAttrs.length > 0) {
        const attrBounds = L.latLngBounds(validAttrs.map(a => [a.lat, a.lng]));
        focusMapBounds(attrBounds, [36, 36]);
      } else if (hasValidCoords(place)) {
        const targetZoom = typeof place.zoom === "number" ? place.zoom : 13;
        focusMapPoint(place.lat, place.lng, targetZoom);
      }
    } else if (place.type === "airport") {
      /* 機場層：保留全區圖層標記，縮放到機場並渲染機場卡 */
      clearAttractionMarkers();
      showPlaceMarkersLayer();
      renderMapLegend("overview");
      renderAirportCard(place);
      if (hasValidCoords(place)) {
        const targetZoom = typeof place.zoom === "number" ? place.zoom : 13;
        focusMapPoint(place.lat, place.lng, targetZoom);
      }
    } else {
      /* 尚無景點的「內容準備中」地點：保留該地點在全區圖層的位置顯示，維持 focusMapPoint */
      clearAttractionMarkers();
      showPlaceMarkersLayer();
      renderMapLegend("overview");
      renderPreparingCard(place);
      if (hasValidCoords(place)) {
        const targetZoom = typeof place.zoom === "number" ? place.zoom : 13;
        focusMapPoint(place.lat, place.lng, targetZoom);
      }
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
    setOverviewControlVisible(true);
    clearSubitemMarker();

    /* 進到景點層：把全區地點標記藏起來，圖例顯示城市景點圖例 */
    hidePlaceMarkersLayer();
    renderMapLegend("city");
    renderAttractionMarkers(place, attraction.id);
    renderAttractionCard(place, attraction);
    focusAttractionDefaultView(place, attraction);
  }
}

/* ==========================================================================
   8. 手機卡片把手切換（收合 is-peek ／ 半開 ／ 全開 is-full）與重新對齊
   ========================================================================== */
function setupPanelHandle() {
  const panel = document.getElementById("panel");
  const layout = document.getElementById("app-layout");
  const topBar = document.getElementById("panel-top-bar");
  const handle = document.getElementById("panel-handle");
  const peekBtn = document.getElementById("btn-peek-map");
  if (!panel || !handle) return;

  function getPanelState() {
    if (panel.classList.contains("is-peek")) return "peek";
    if (panel.classList.contains("is-full")) return "full";
    return "half";
  }

  function setPanelState(nextState) {
    if (panel.classList.contains("is-closed")) return;
    panel.classList.toggle("is-peek", nextState === "peek");
    panel.classList.toggle("is-full", nextState === "full");
    if (layout) {
      layout.classList.toggle("is-panel-peek", nextState === "peek");
    }
    /* 等待高度過渡完成後重新將目標對齊在卡片上方可視地圖中心 */
    setTimeout(() => {
      realignCurrentFocusTarget();
    }, 240);
  }

  /* 點把手／收合列：收合 → 半開；半開 → 全開；全開 → 半開 */
  handle.addEventListener("click", () => {
    const cur = getPanelState();
    if (cur === "peek") {
      setPanelState("half");
    } else if (cur === "half") {
      setPanelState("full");
    } else {
      setPanelState("half");
    }
  });

  /* 半開和全開時，按「看地圖 ▾」直接收合 */
  if (peekBtn) {
    peekBtn.addEventListener("click", e => {
      e.stopPropagation();
      setPanelState("peek");
    });
  }

  const swipeTarget = topBar || handle;
  let touchStartY = null;
  swipeTarget.addEventListener("touchstart", e => {
    if (e.touches && e.touches.length === 1) {
      touchStartY = e.touches[0].clientY;
    }
  }, { passive: true });

  swipeTarget.addEventListener("touchend", e => {
    if (touchStartY === null || !e.changedTouches || e.changedTouches.length === 0) return;
    const deltaY = e.changedTouches[0].clientY - touchStartY;
    touchStartY = null;
    const cur = getPanelState();
    if (deltaY < -35) {
      /* 往上滑：收合 → 半開 → 全開，一次一格 */
      if (cur === "peek") {
        setPanelState("half");
      } else if (cur === "half") {
        setPanelState("full");
      }
    } else if (deltaY > 35) {
      /* 往下滑：全開 → 半開 → 收合，一次一格 */
      if (cur === "full") {
        setPanelState("half");
      } else if (cur === "half") {
        setPanelState("peek");
      }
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
  initOverviewControl();
  setupPanelHandle();
  map.on("zoomend moveend", () => {
    requestAnimationFrame(updateMapLabelsLayout);
  });
  window.addEventListener("hashchange", handleRoute);
  window.addEventListener("resize", () => {
    realignCurrentFocusTarget();
  });

  try {
    const [placesResp, formResp] = await Promise.all([
      fetch("data/places.json"),
      fetch("data/form.json").catch(() => null)
    ]);

    if (formResp && formResp.ok) {
      try {
        const formData = await formResp.json();
        if (formData && typeof formData.formUrl === "string") {
          formConfig = formData;
        }
      } catch (_formErr) {
        formConfig = null;
      }
    } else {
      formConfig = null;
    }

    if (!placesResp.ok) {
      throw new Error(`HTTP ${placesResp.status}`);
    }
    const data = await placesResp.json();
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

    const validPlaces = placesData.filter(p => hasValidCoords(p));
    allPlacesBounds = validPlaces.length > 0
      ? L.latLngBounds(validPlaces.map(p => [p.lat, p.lng]))
      : null;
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
