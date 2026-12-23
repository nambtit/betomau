// Generated from src/entries/app.ts by tools/build-assets.ts. Edit the source, not this file.
"use strict";
(() => {
  // src/app/dom.ts
  function byId(id, type) {
    const element = document.getElementById(id);
    if (!(element instanceof type)) throw new Error(`#${id} is missing or not a ${type.name}`);
    return element;
  }
  function findById(id, type) {
    const element = document.getElementById(id);
    return element instanceof type ? element : null;
  }
  function query(root, selector, type) {
    const element = root.querySelector(selector);
    if (!(element instanceof type)) throw new Error(`${selector} is missing or not a ${type.name}`);
    return element;
  }
  function find(root, selector, type) {
    const element = root.querySelector(selector);
    return element instanceof type ? element : null;
  }
  function queryAll(root, selector, type) {
    return [...root.querySelectorAll(selector)].filter((element) => element instanceof type);
  }
  function closest(target, selector, type) {
    const element = target instanceof Element ? target.closest(selector) : null;
    return element instanceof type ? element : null;
  }
  var app = byId("app", HTMLElement);
  var printRoot = byId("print-root", HTMLElement);
  var esc = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  var fileName = (text) => text.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
  var toastTimer;
  function toast(message, action = null) {
    const element = byId("toast", HTMLElement);
    element.textContent = message;
    element.hidden = false;
    clearTimeout(toastTimer);
    if (action) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "toast-action";
      button.textContent = action.label;
      button.addEventListener("click", () => {
        element.hidden = true;
        action.run();
      });
      element.append(" ", button);
      button.focus({ preventScroll: true });
    }
    toastTimer = setTimeout(() => {
      element.hidden = true;
    }, action ? 8e3 : 2600);
  }
  var toastHidden = () => Boolean(byId("toast", HTMLElement).hidden);
  function announce(message) {
    byId("status", HTMLElement).textContent = message;
  }
  var scriptPromises = /* @__PURE__ */ new Map();
  function loadScript(src) {
    let promise = scriptPromises.get(src);
    if (!promise) {
      promise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = src;
        script.onload = () => resolve();
        script.onerror = () => {
          scriptPromises.delete(src);
          script.remove();
          reject(new Error(`Could not load ${src}`));
        };
        document.head.appendChild(script);
      });
      scriptPromises.set(src, promise);
    }
    return promise;
  }
  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1e3);
  }
  function serialize(node) {
    return new XMLSerializer().serializeToString(node);
  }
  function debounce(run, ms) {
    let timer;
    return () => {
      clearTimeout(timer);
      timer = setTimeout(run, ms);
    };
  }
  var narrowQuery = window.matchMedia("(max-width: 699px)");

  // src/app/guards.ts
  var isRecord = (value) => typeof value === "object" && value !== null;
  var isDefined = (value) => value !== void 0;
  var isString = (value) => typeof value === "string";

  // src/app/storage.ts
  var KEY_PREFIX = "bcb:";
  function createStore(areaName) {
    const area = () => window[areaName];
    const read = (key, fallback) => {
      try {
        const value = area().getItem(KEY_PREFIX + key);
        return value === null ? fallback : JSON.parse(value);
      } catch {
        return fallback;
      }
    };
    const remove = (key) => {
      try {
        area().removeItem(KEY_PREFIX + key);
        return true;
      } catch {
        return false;
      }
    };
    return {
      get: read,
      read: (key) => read(key, null),
      set(key, value) {
        if (value === null) return remove(key);
        try {
          area().setItem(KEY_PREFIX + key, JSON.stringify(value));
          return true;
        } catch {
          return false;
        }
      },
      remove,
      keys() {
        const keys = [];
        try {
          for (let i = 0; i < area().length; i++) {
            const key = area().key(i);
            if (key?.startsWith(KEY_PREFIX)) keys.push(key.slice(KEY_PREFIX.length));
          }
        } catch {
        }
        return keys;
      },
      bytes(key) {
        try {
          const value = area().getItem(KEY_PREFIX + key);
          return value === null ? 0 : (KEY_PREFIX.length + key.length + value.length) * 2;
        } catch {
          return 0;
        }
      }
    };
  }
  var store = createStore("localStorage");
  var session = createStore("sessionStorage");

  // src/app/fills.ts
  var FILLS_LIMIT = 60;
  var FILLS_PREFIX = "fills:";
  var fillsKey = (id) => `${FILLS_PREFIX}${id}`;
  var isFill = (value) => isRecord(value) && typeof value.x === "number" && typeof value.y === "number" && (value.c === void 0 || value.c === null || typeof value.c === "string");
  function readFillRecord(id) {
    const saved = store.get(fillsKey(id), null);
    if (Array.isArray(saved)) return { t: 0, f: saved.filter(isFill) };
    if (isRecord(saved) && Array.isArray(saved.f)) return { t: Number(saved.t) || 0, f: saved.f.filter(isFill) };
    return null;
  }
  var readFills = (id) => readFillRecord(id)?.f ?? [];
  function coloredDrawings() {
    const records = [];
    for (const key of store.keys()) {
      if (!key.startsWith(FILLS_PREFIX)) continue;
      const id = key.slice(FILLS_PREFIX.length);
      const record = readFillRecord(id);
      if (record) records.push({ id, ...record });
    }
    return records.sort((a, b) => b.t - a.t);
  }
  function trimFills(limit) {
    coloredDrawings().slice(limit).forEach((record) => store.set(fillsKey(record.id), null));
  }
  function writeFills(id, fills) {
    const key = fillsKey(id);
    if (!fills.length) {
      store.set(key, null);
      return;
    }
    const isNew = readFillRecord(id) === null;
    const record = { t: Date.now(), f: fills };
    if (!store.set(key, record)) {
      trimFills(Math.floor(FILLS_LIMIT / 2));
      store.set(key, record);
    }
    if (isNew) trimFills(FILLS_LIMIT);
  }

  // src/app/catalog.ts
  var categories = [...window.CATALOG.categories];
  var pages = [...window.CATALOG.pages];
  var booklets = window.CATALOG.booklets;
  function pageId(page) {
    return `${page.c}/${page.s}`;
  }
  var pageById = new Map(pages.map((page) => [pageId(page), page]));
  var categoryById = new Map(categories.map((category) => [category.id, category]));
  var MY_CATEGORY = "my-pages";
  var isLevel = (value) => value === 1 || value === 2 || value === 3;
  var svgDataUrl = (inner) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">${inner}</svg>`)}`;
  var pageUrl = (page) => page.svg !== void 0 ? page.url ?? (page.url = svgDataUrl(page.svg)) : `pages/${page.c}/${page.s}.svg`;
  var NON_PICTURE_CATEGORIES = /* @__PURE__ */ new Set(["letters-vi", "letters-en", "numbers", "shapes", MY_CATEGORY]);
  var isPicturePage = (page) => !NON_PICTURE_CATEGORIES.has(page.c) && !page.c.startsWith("tracing-");
  var bookletPages = (booklet) => booklet.pages.filter((id) => pageById.has(id));
  async function loadDrawing(page) {
    if (page.svg !== void 0) return page.svg;
    const id = pageId(page);
    if (!window.BCB_DRAWINGS?.[id]) await loadScript(`data/${page.c}.js`);
    const drawing = window.BCB_DRAWINGS?.[id];
    if (drawing === void 0) throw new Error(`Missing drawing ${id}`);
    return drawing;
  }

  // src/app/icons.ts
  var ICONS = {
    print: '<svg viewBox="0 0 24 24"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg>',
    left: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
    right: '<svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>',
    download: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M4 21h16"/></svg>',
    dice: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.2"/><circle cx="16" cy="16" r="1.2"/><circle cx="12" cy="12" r="1.2"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    undo: '<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    eraser: '<svg viewBox="0 0 24 24"><path d="M3 17l8-8 7 7-4 4H7zM14 6l3-3 4 4-3 3"/></svg>',
    sliders: '<svg viewBox="0 0 24 24"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
    brush: '<svg viewBox="0 0 24 24"><path d="M18 3l3 3-9 9-3-3zM9 12c-3 0-5 2-5 5 0 1-1 2-2 2 2 2 7 2 8-1 1-2 1-4-1-6z"/></svg>',
    redo: '<svg viewBox="0 0 24 24"><path d="M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3"/></svg>',
    speaker: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    expand: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    camera: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
    image: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/></svg>',
    upload: '<svg viewBox="0 0 24 24"><path d="M12 15V3M7 8l5-5 5 5M4 21h16"/></svg>',
    rotateLeft: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/></svg>',
    rotateRight: '<svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/></svg>',
    zoomIn: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M11 8v6M8 11h6M21 21l-5-5"/></svg>',
    zoomOut: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M8 11h6M21 21l-5-5"/></svg>',
    cube: '<svg viewBox="0 0 24 24"><path d="M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10"/></svg>'
  };

  // src/app/i18n.ts
  var VI = {
    brand: "Bé Tô Màu",
    tagline: "Tranh tô màu cho bé 2-4 tuổi",
    printList: "Danh sách in",
    footerNote: "Tranh vẽ gốc, miễn phí cho gia đình và lớp học. In khổ A4, tô bằng bút sáp hoặc tô ngay trên máy.",
    heroTitle: "Tranh tô màu cho bé yêu",
    heroText: "{n} tranh nét to, rõ ràng, dễ tô cho bé 2-4 tuổi. Chọn tranh, thêm tên bé, in ngay khổ A4 hoặc tô màu trực tiếp trên máy.",
    random: "Tranh ngẫu nhiên",
    anotherRandom: "Đổi tranh khác",
    searchLabel: "Tìm tranh",
    search: "mèo, xe, táo...",
    allAges: "Mọi lứa tuổi",
    level1: "2 tuổi",
    level2: "3 tuổi",
    level3: "4 tuổi",
    badge1: "Từ 2 tuổi",
    badge2: "Từ 3 tuổi",
    badge3: "Từ 4 tuổi",
    topics: "Chủ đề",
    allPages: "Tất cả tranh",
    results: "Kết quả tìm kiếm",
    pagesCount: "{n} tranh",
    resultsCount: "Tìm thấy {n} tranh",
    showMore: "Xem thêm",
    noResults: "Không tìm thấy tranh nào.",
    back: "Quay lại",
    prev: "Tranh trước",
    next: "Tranh tiếp",
    print: "In tranh này",
    printShort: "In",
    addToList: "Thêm vào danh sách in",
    inList: "Bỏ khỏi danh sách in",
    addNamed: 'Thêm "{name}" vào danh sách in',
    removeNamed: 'Bỏ "{name}" khỏi danh sách in',
    downloadSvg: "Tải SVG",
    downloadPdf: "Tải PDF vừa khổ giấy",
    pdfShort: "Tải PDF",
    savePicture: "Lưu ảnh",
    makingPdf: "Đang tạo PDF...",
    safariHint: 'Safari để chừa chỗ cho tiêu đề và chân trang nên tranh in ra nhỏ hơn một chút. Bỏ chọn "Print headers and footers" khi in, hoặc bấm "Tải PDF" để in vừa khít khổ giấy.',
    colorOnScreen: "Tô màu trên máy",
    colorHint: "Chọn màu rồi chạm vào hình để tô. Màu tô cũng được in ra.",
    coloringOn: "Đã bật tô màu trên máy: chọn màu rồi chạm vào hình.",
    undo: "Hoàn tác",
    clearColors: "Xóa màu",
    cleared: 'Đã xóa màu. Bấm "Hoàn tác" để lấy lại.',
    pageOptions: "Tùy chọn trang in",
    header: "Tiêu đề trang",
    headerTitleDefault: "Bé tô màu",
    traceTitleDefault: "Bé tập tô",
    titleText: "Chữ tiêu đề",
    nameLine: "Dòng tên bé và ngày",
    childNameLabel: "Tên bé",
    childName: "Để trống cho bé tự viết",
    nameLabel: "Tên bé:",
    dateLabel: "Ngày:",
    label: "Tên tranh",
    labelStyle: "Kiểu chữ",
    labelLang: "Ngôn ngữ",
    styleOutline: "Chữ rỗng để tô",
    styleSolid: "Chữ đậm",
    styleDotted: "Chữ chấm để đồ",
    langVi: "Tiếng Việt",
    langEn: "English",
    langBoth: "Cả hai",
    upper: "Viết hoa",
    footer: "Lời khen cuối trang",
    footerTextLabel: "Lời khen",
    footerDefault: "Bé giỏi lắm!",
    stars: "Ngôi sao khen thưởng",
    frame: "Khung viền",
    frameNone: "Không",
    frameRounded: "Bo tròn",
    frameDouble: "Viền đôi",
    frameDashed: "Nét đứt",
    frameStars: "Ngôi sao",
    paper: "Khổ giấy",
    resetOptions: "Đặt lại mặc định",
    printAll: "In tất cả",
    clearList: "Xóa danh sách",
    emptyList: "Danh sách in đang trống.",
    emptyListHelp: "Bấm dấu + trên tranh để thêm, hoặc thêm cả một cuốn sách tô màu theo chủ đề.",
    toBooklets: "Xem sách theo chủ đề",
    toHome: "Chọn tranh",
    cover: "Thêm trang bìa",
    coverTitle: "Sách tô màu của bé",
    addCategory: "Thêm cả chủ đề vào danh sách in",
    added: "Đã thêm vào danh sách in",
    removed: "Đã bỏ khỏi danh sách in",
    addedN: "Đã thêm {n} tranh vào danh sách in",
    preparing: "Đang chuẩn bị trang in...",
    loading: "Đang tải...",
    loadError: "Không tải được tranh này. Hãy kiểm tra kết nối mạng rồi thử lại.",
    retry: "Thử lại",
    printListHint1: "Các tranh sẽ được in theo thứ tự này, mỗi tranh một trang, cùng tùy chọn tiêu đề, tên tranh và lời khen.",
    printListHint2: "Các tranh sẽ được in theo thứ tự này, 2 tranh mỗi trang, cùng tùy chọn tiêu đề, tên tranh và lời khen.",
    printListHint4: "Các tranh sẽ được in theo thứ tự này, 4 tranh mỗi trang, cùng tùy chọn tiêu đề, tên tranh và lời khen.",
    moveUp: "Trước",
    moveDown: "Sau",
    remove: "Bỏ",
    pageOf: "Tranh {i}/{n}",
    about: "Giới thiệu & giấy phép",
    offlineZip: "Tải bản offline (ZIP)",
    speak: "Nghe đọc tên",
    noVoice: "Máy này chưa có giọng đọc {language}.",
    kidMode: "Bé tô toàn màn hình",
    kidExit: "Bố mẹ: giữ 2 giây để thoát",
    kidGate: "Bố mẹ: chạm số {n}",
    kidGateCancel: "Tiếp tục tô",
    kidTip: 'Mẹo cho bố mẹ: để bé không lỡ tay thoát ra ngoài, hãy bật "Truy cập được hướng dẫn" trên iPhone/iPad (Cài đặt > Trợ năng) hoặc "Ghim ứng dụng" trên Android (Cài đặt > Bảo mật).',
    kidTipOk: "Đã hiểu",
    kidSaved: "Đã lưu tranh bé tô",
    close: "Đóng",
    redo: "Làm lại",
    perSheet: "Số tranh mỗi tờ",
    makeFromPhoto: "Tạo tranh từ ảnh",
    beta: "thử nghiệm",
    photoTitle: "Tạo tranh tô màu từ ảnh (thử nghiệm)",
    photoPick: "Chọn ảnh",
    photoDetail: "Độ chi tiết",
    detail1: "Đơn giản (2 tuổi)",
    detail2: "Vừa (3 tuổi)",
    detail3: "Chi tiết (4 tuổi)",
    photoName: "Tên tranh",
    photoNameDefault: "Tranh của bé",
    photoSave: "Lưu và mở tranh",
    photoWorking: "Đang vẽ tranh...",
    photoError: "Không đọc được ảnh này, hãy thử ảnh khác.",
    myPages: "Tranh của bé",
    deletePage: "Xóa tranh này",
    deleted: "Đã xóa tranh",
    storageFull: "Bộ nhớ đầy, hãy xóa bớt tranh tự tạo cũ.",
    booklets: "Sách tô màu theo chủ đề",
    addBooklet: "Thêm vào danh sách in",
    addBookletNamed: 'Thêm sách "{name}" vào danh sách in',
    bookletIn: "Đã thêm ({n})",
    bookletAdded: "Đã thêm {n} tranh vào danh sách in",
    bookletAlready: "Sách này đã có trong danh sách in",
    offlineReady: "Đã lưu toàn bộ tranh, giờ có thể dùng không cần mạng",
    eraser: "Tẩy",
    settings: "Cài đặt & dữ liệu",
    settingsIntro: "Mọi dữ liệu chỉ nằm trên máy này, không gửi đi đâu. Tại đây bạn có thể xem lại và xóa những gì trang đã lưu.",
    prefsTitle: "Tùy chọn đã lưu",
    prefsHelp: "Được giữ lại cho lần sau.",
    resetPrefs: "Đặt lại tùy chọn",
    prefsReset: "Đã đặt lại tùy chọn",
    language: "Ngôn ngữ trang",
    on: "Bật",
    off: "Tắt",
    personalTitle: "Thông tin riêng",
    personalHelp: "Được giữ cho đến khi bạn xóa.",
    empty: "(trống)",
    clear: "Xóa",
    clearedItem: "Đã xóa",
    open: "Mở",
    openList: "Mở danh sách in",
    coloredTitle: "Tranh đã tô màu",
    coloredHelp: "Màu tô được giữ cho {n} tranh tô gần nhất; tranh tô lâu nhất sẽ tự bị xóa màu.",
    noColored: "Chưa có tranh nào được tô màu.",
    clearColorsOf: 'Xóa màu tranh "{name}"',
    clearAllColors: "Xóa màu tất cả tranh",
    myPagesHelp: "Tranh tạo từ ảnh, tối đa {n} tranh.",
    noMyPages: "Chưa có tranh nào tạo từ ảnh.",
    deleteNamed: 'Xóa tranh "{name}"',
    deleteAllMine: "Xóa tất cả tranh tạo từ ảnh",
    storageTitle: "Dung lượng đã dùng",
    storageTotal: "Tổng",
    sessionTitle: "Chỉ trong lần mở này",
    sessionHelp: "Ô tìm kiếm, lọc tuổi, bật/tắt tô màu, màu đang chọn và tranh ngẫu nhiên gần nhất được quên khi đóng thẻ.",
    offlineTitle: "Bản dùng không cần mạng",
    offlineOn: "Đã lưu {n} tệp trên máy này.",
    offlineSize: "Trang đang dùng khoảng {size} bộ nhớ trên máy.",
    offlineRefreshError: "Không tải lại được, hãy kiểm tra kết nối mạng.",
    labelLangAuto: "Theo ngôn ngữ trang",
    offlineNone: "Chưa có bản lưu trên máy này.",
    offlineFile: "Trang đang mở từ tệp trên máy, đã dùng được không cần mạng.",
    offlineUnsupported: "Trình duyệt này không hỗ trợ lưu bản dùng không cần mạng.",
    offlineRefresh: "Làm mới bản offline",
    offlineRefreshing: "Đang tải lại {i}/{n} tệp...",
    offlineRefreshed: "Đã tải lại bản offline",
    offlineDelete: "Xóa bản offline",
    offlineDeleted: "Đã xóa bản offline. Trang sẽ tự lưu lại ở lần mở sau.",
    backupTitle: "Sao lưu",
    backupHelp: "Lưu tùy chọn, thông tin riêng, danh sách in và tranh tạo từ ảnh vào một tệp JSON trên máy, rồi mở lại trên máy khác.",
    exportData: "Xuất tệp sao lưu",
    importData: "Nhập tệp sao lưu",
    imported: "Đã nhập dữ liệu sao lưu",
    importError: "Tệp này không phải bản sao lưu của Bé Tô Màu.",
    dangerTitle: "Xóa tất cả",
    dangerHelp: "Xóa mọi tùy chọn, thông tin riêng, danh sách in, màu đã tô, tranh tạo từ ảnh và bản offline trên máy này.",
    clearAll: "Xóa tất cả dữ liệu",
    clearAllConfirm: "Xóa hết dữ liệu? Không thể hoàn tác.",
    clearAllYes: "Xóa hết",
    cancel: "Hủy",
    allCleared: "Đã xóa tất cả dữ liệu",
    moreOptions: "Tùy chọn thêm",
    otherFormats: "Định dạng khác",
    tabPrint: "In",
    tabColor: "Tô màu",
    tabCustom: "Tùy chỉnh",
    panelTabs: "Công cụ cho trang",
    iosTip: "Mở PDF > Chia sẻ > In",
    safariSmall: "Tranh in bị nhỏ?",
    addToListShort: "Danh sách in",
    inListShort: "Đã thêm",
    searchEmpty: 'Không tìm thấy "{q}".',
    searchTry: "Thử:",
    searchSuggestions: "Tết|con mèo|xe",
    matches: "Sách và chủ đề phù hợp",
    bookletKind: "Sách tô màu",
    topicKind: "Chủ đề",
    openBooklet: 'Xem sách "{name}"',
    selectAll: "Chọn tất cả",
    selectNone: "Bỏ chọn tất cả",
    selectPage: 'Chọn "{name}"',
    addSelected: "Thêm tranh đã chọn ({n})",
    addAll: "Thêm cả sách ({n})",
    noneSelected: "Hãy chọn ít nhất một tranh.",
    inListBadge: "Đã có trong danh sách in",
    related: "Gợi ý thêm",
    coverSheet: "Bìa",
    sheetN: "Tờ {i}",
    sheetsPreview: "Xem trước: {n} tờ in",
    coverTitleLabel: "Tên sách (trên trang bìa)",
    listCleared: "Đã xóa danh sách in",
    dragHint: "Kéo số thứ tự của tranh để đổi chỗ, hoặc dùng các nút mũi tên.",
    dragHandle: "Kéo để đổi thứ tự: {name}",
    perSheetA5: "2 (A5)",
    printListHintA5: "Các tranh sẽ được in theo thứ tự này, 2 tranh mỗi tờ: mỗi nửa tờ là một trang A5 nằm ngang có dòng tên bé, cắt theo đường nét đứt.",
    photoTip1: "Chụp một đồ chơi hoặc thú cưng trên nền trơn.",
    photoTip2: "Chụp rõ, đủ sáng, mỗi ảnh một đồ vật.",
    photoTip3: "Ảnh được xử lý ngay trên máy này, không gửi đi đâu.",
    photoBoxHelp: 'Kéo khung cho vừa quanh đồ vật rồi bấm "Vẽ tranh". Kéo các góc (hoặc chụm hai ngón tay) để đổi cỡ khung.',
    photoBox: "Khung quanh đồ vật. Phím mũi tên để di chuyển, Shift và phím mũi tên để đổi cỡ.",
    photoDraw: "Vẽ tranh",
    photoWhole: "Dùng cả ảnh",
    photoFew: "Tranh có rất ít vùng để tô. Hãy kéo khung sát quanh đồ vật hoặc chọn độ chi tiết cao hơn.",
    photoMany: 'Tranh có nhiều mảnh nhỏ. Hãy thử ảnh có nền trơn hơn, khung sát hơn hoặc độ chi tiết "Đơn giản".',
    photoResultLabel: "Tranh tô màu vẽ từ ảnh",
    version: "Phiên bản",
    updatesTitle: "Phiên bản & cập nhật",
    versionRunning: "Phiên bản đang dùng",
    versionServer: "Phiên bản mới nhất",
    versionUnknown: "Chưa biết (không kết nối được)",
    versionChecking: "Đang kiểm tra...",
    checkUpdates: "Kiểm tra cập nhật",
    upToDate: "Bạn đang dùng phiên bản mới nhất.",
    updateFound: "Đã có phiên bản mới: {v}.",
    checkError: "Không kiểm tra được, hãy kiểm tra kết nối mạng.",
    refreshSite: "Làm mới trang web",
    refreshSiteHelp: 'Nếu trang hiển thị lạ hoặc chưa lên phiên bản mới, "Làm mới trang web" sẽ xóa bản lưu của trang trên máy này rồi tải lại từ mạng. Màu đã tô, cài đặt, danh sách in và tranh của bạn vẫn được giữ nguyên.',
    refreshing: "Đang làm mới trang web...",
    versionFile: "Trang đang mở từ tệp trên máy nên không có gì để cập nhật hay làm mới. Muốn có phiên bản mới, hãy tải lại bản offline (ZIP).",
    updateReady: "Đã có phiên bản mới",
    reload: "Tải lại",
    later: "Để sau",
    threeD: "Tô màu 3D",
    threeDCard: "Xoay hình và chạm để tô: con bò, con mèo, ngôi nhà, xe ô tô.",
    threeDIntro: "Chọn một hình. Kéo để xoay, chụm hai ngón hoặc lăn chuột để phóng to, chạm vào từng phần để tô màu. In ra được hình vẽ nét của góc nhìn đang xem.",
    threeDView: "Hình 3D để tô màu. Kéo để xoay, chụm hai ngón để phóng to, chạm để tô. Phím mũi tên để xoay, phím + và - để phóng to, thu nhỏ.",
    threeDHint: "Chạm để tô màu, kéo để xoay hình.",
    modelOf: "Hình {i}/{n}",
    prevModel: "Hình trước",
    nextModel: "Hình tiếp",
    rotateLeft: "Xoay trái",
    rotateRight: "Xoay phải",
    zoomIn: "Phóng to",
    zoomOut: "Thu nhỏ",
    shading: "Đổ bóng",
    autoTurn: "Tự xoay khi bé nghỉ tay",
    partList: "Các phần của hình (dùng bàn phím)",
    partColored: "Đã tô {part}: {color}",
    partErased: "Đã xóa màu {part}",
    print3d: "In trang tô",
    savePage3d: "Lưu trang tô (PNG)",
    saveColored3d: "Lưu ảnh đã tô",
    webglError: "Máy hoặc trình duyệt này chưa hiển thị được hình 3D (cần WebGL 2). Hãy thử trình duyệt khác.",
    colored3dTitle: "Hình 3D đã tô màu",
    colored3dHelp: "Màu tô được giữ cho {n} hình 3D tô gần nhất; hình tô lâu nhất sẽ tự bị xóa màu.",
    noColored3d: "Chưa có hình 3D nào được tô màu.",
    clearAll3d: "Xóa màu tất cả hình 3D"
  };
  var EN = {
    brand: "Baby Coloring Book",
    tagline: "Coloring pages for kids aged 2-4",
    printList: "Print list",
    footerNote: "Original drawings, free for families and classrooms. Print on A4 or Letter, color with crayons or right on screen.",
    heroTitle: "Coloring pages for little ones",
    heroText: "{n} bold, simple pages that are easy to color for kids aged 2-4. Pick a page, add your child's name, print it, or color it on screen.",
    random: "Surprise me",
    anotherRandom: "Another one",
    searchLabel: "Search",
    search: "cat, car, apple...",
    allAges: "All ages",
    level1: "Age 2",
    level2: "Age 3",
    level3: "Age 4",
    badge1: "Age 2+",
    badge2: "Age 3+",
    badge3: "Age 4+",
    topics: "Topics",
    allPages: "All pages",
    results: "Search results",
    pagesCount: "{n} pages",
    resultsCount: "{n} pages found",
    showMore: "Show more",
    noResults: "No pages found.",
    back: "Back",
    prev: "Previous",
    next: "Next",
    print: "Print this page",
    printShort: "Print",
    addToList: "Add to print list",
    inList: "Remove from print list",
    addNamed: 'Add "{name}" to the print list',
    removeNamed: 'Remove "{name}" from the print list',
    downloadSvg: "Download SVG",
    downloadPdf: "Download PDF (exact paper size)",
    pdfShort: "Download PDF",
    savePicture: "Save image",
    makingPdf: "Making the PDF...",
    safariHint: 'Safari keeps room for its page headers and footers, so the sheet prints slightly smaller. Untick "Print headers and footers" in the print dialog, or use "Download PDF" for an exact fit.',
    colorOnScreen: "Color on screen",
    colorHint: "Pick a color, then tap a shape to fill it. Colors are printed too.",
    coloringOn: "Coloring on screen is on: pick a color and tap a shape.",
    undo: "Undo",
    clearColors: "Clear colors",
    cleared: 'Colors cleared. Press "Undo" to bring them back.',
    pageOptions: "Page options",
    header: "Page title",
    headerTitleDefault: "My Coloring Page",
    traceTitleDefault: "Let's trace!",
    titleText: "Title text",
    nameLine: "Name and date line",
    childNameLabel: "Child's name",
    childName: "Leave empty to write by hand",
    nameLabel: "Name:",
    dateLabel: "Date:",
    label: "Picture name",
    labelStyle: "Lettering",
    labelLang: "Language",
    styleOutline: "Outline to color",
    styleSolid: "Solid",
    styleDotted: "Dotted to trace",
    langVi: "Tiếng Việt",
    langEn: "English",
    langBoth: "Both",
    upper: "Uppercase",
    footer: "Praise at the bottom",
    footerTextLabel: "Praise text",
    footerDefault: "Great job!",
    stars: "Reward stars",
    frame: "Border",
    frameNone: "None",
    frameRounded: "Rounded",
    frameDouble: "Double",
    frameDashed: "Dashed",
    frameStars: "Stars",
    paper: "Paper",
    resetOptions: "Reset to defaults",
    printAll: "Print all",
    clearList: "Clear list",
    emptyList: "Your print list is empty.",
    emptyListHelp: "Tap + on a page to add it, or add a whole ready-made coloring book.",
    toBooklets: "See ready-made books",
    toHome: "Browse pages",
    cover: "Add a cover page",
    coverTitle: "My Coloring Book",
    addCategory: "Add whole topic to print list",
    added: "Added to print list",
    removed: "Removed from print list",
    addedN: "Added {n} pages to the print list",
    preparing: "Preparing pages...",
    loading: "Loading...",
    loadError: "This page could not be loaded. Check the internet connection and try again.",
    retry: "Try again",
    printListHint1: "Pages print in this order, one per sheet, with the same title, picture name and praise options.",
    printListHint2: "Pages print in this order, 2 per sheet, with the same title, picture name and praise options.",
    printListHint4: "Pages print in this order, 4 per sheet, with the same title, picture name and praise options.",
    moveUp: "Previous",
    moveDown: "Next",
    remove: "Remove",
    pageOf: "Page {i}/{n}",
    about: "About & licenses",
    offlineZip: "Download offline version (ZIP)",
    speak: "Say the name",
    noVoice: "This device has no {language} voice installed.",
    kidMode: "Full-screen coloring for kids",
    kidExit: "Grown-ups: hold 2 seconds to exit",
    kidGate: "Grown-ups: tap the number {n}",
    kidGateCancel: "Keep coloring",
    kidTip: "Tip for grown-ups: to keep your child from leaving by accident, turn on Guided Access on iPhone/iPad (Settings > Accessibility) or App pinning on Android (Settings > Security).",
    kidTipOk: "Got it",
    kidSaved: "Your child's coloring is saved",
    close: "Close",
    redo: "Redo",
    perSheet: "Pictures per sheet",
    makeFromPhoto: "Make a page from a photo",
    beta: "beta",
    photoTitle: "Turn a photo into a coloring page (beta)",
    photoPick: "Choose a photo",
    photoDetail: "Detail",
    detail1: "Simple (age 2)",
    detail2: "Medium (age 3)",
    detail3: "Detailed (age 4)",
    photoName: "Picture name",
    photoNameDefault: "My picture",
    photoSave: "Save and open",
    photoWorking: "Drawing your page...",
    photoError: "This photo could not be read, please try another one.",
    myPages: "My pictures",
    deletePage: "Delete this picture",
    deleted: "Picture deleted",
    storageFull: "Storage is full, please delete some older pictures.",
    booklets: "Ready-made coloring books",
    addBooklet: "Add to print list",
    addBookletNamed: 'Add the book "{name}" to the print list',
    bookletIn: "Added ({n})",
    bookletAdded: "Added {n} pages to the print list",
    bookletAlready: "This book is already in the print list",
    offlineReady: "All pages saved, the site now works without internet",
    eraser: "Eraser",
    settings: "Settings & data",
    settingsIntro: "Everything stays on this device and is never sent anywhere. Here you can review and delete what the site has saved.",
    prefsTitle: "Saved preferences",
    prefsHelp: "Kept for your next visit.",
    resetPrefs: "Reset preferences",
    prefsReset: "Preferences reset",
    language: "Site language",
    on: "On",
    off: "Off",
    personalTitle: "Personal details",
    personalHelp: "Kept until you delete them.",
    empty: "(empty)",
    clear: "Clear",
    clearedItem: "Cleared",
    open: "Open",
    openList: "Open the print list",
    coloredTitle: "Colored pages",
    coloredHelp: "Colors are kept for the {n} most recently colored pages; the oldest are cleared automatically.",
    noColored: "No page has been colored yet.",
    clearColorsOf: 'Clear the colors of "{name}"',
    clearAllColors: "Clear colors of all pages",
    myPagesHelp: "Pages made from photos, up to {n}.",
    noMyPages: "No pages made from photos yet.",
    deleteNamed: 'Delete "{name}"',
    deleteAllMine: "Delete all pages made from photos",
    storageTitle: "Storage used",
    storageTotal: "Total",
    sessionTitle: "This visit only",
    sessionHelp: "The search box, age filter, coloring on/off, the chosen color and the last random page are forgotten when the tab closes.",
    offlineTitle: "Offline copy",
    offlineOn: "{n} files saved on this device.",
    offlineSize: "The site uses about {size} of storage on this device.",
    offlineRefreshError: "Could not download again, please check the internet connection.",
    labelLangAuto: "Same as the site",
    offlineNone: "No offline copy on this device yet.",
    offlineFile: "The site is opened from a file on this device and already works offline.",
    offlineUnsupported: "This browser cannot keep an offline copy.",
    offlineRefresh: "Refresh offline copy",
    offlineRefreshing: "Downloading {i}/{n} files...",
    offlineRefreshed: "Offline copy refreshed",
    offlineDelete: "Delete offline copy",
    offlineDeleted: "Offline copy deleted. The site saves itself again on the next visit.",
    backupTitle: "Backup",
    backupHelp: "Save preferences, personal details, the print list and pages made from photos to a JSON file on this device, and open it again on another one.",
    exportData: "Export backup file",
    importData: "Import backup file",
    imported: "Backup imported",
    importError: "This file is not a Baby Coloring Book backup.",
    dangerTitle: "Delete everything",
    dangerHelp: "Deletes all preferences, personal details, the print list, colors, pages made from photos and the offline copy on this device.",
    clearAll: "Delete all data",
    clearAllConfirm: "Delete all data? This cannot be undone.",
    clearAllYes: "Delete all",
    cancel: "Cancel",
    allCleared: "All data deleted",
    moreOptions: "More options",
    otherFormats: "Other formats",
    tabPrint: "Print",
    tabColor: "Color",
    tabCustom: "Customize",
    panelTabs: "Page tools",
    iosTip: "Open the PDF > Share > Print",
    safariSmall: "Printed picture too small?",
    addToListShort: "Print list",
    inListShort: "Added",
    searchEmpty: 'Nothing found for "{q}".',
    searchTry: "Try:",
    searchSuggestions: "Christmas|cat|car",
    matches: "Matching books and topics",
    bookletKind: "Coloring book",
    topicKind: "Topic",
    openBooklet: 'Open the book "{name}"',
    selectAll: "Select all",
    selectNone: "Select none",
    selectPage: 'Select "{name}"',
    addSelected: "Add selected ({n})",
    addAll: "Add the whole book ({n})",
    noneSelected: "Select at least one page.",
    inListBadge: "Already in the print list",
    related: "More like this",
    coverSheet: "Cover",
    sheetN: "Sheet {i}",
    sheetsPreview: "Preview: {n} sheets",
    coverTitleLabel: "Book title (on the cover)",
    listCleared: "Print list cleared",
    dragHint: "Drag a picture by its number to reorder, or use the arrow buttons.",
    dragHandle: "Drag to reorder: {name}",
    perSheetA5: "2 (A5)",
    printListHintA5: "Pages print in this order, 2 per sheet: each half is a landscape A5 page with its own name line; cut along the dashed line.",
    photoTip1: "Take a photo of one toy or pet on a plain background.",
    photoTip2: "Sharp and well lit, one object per photo.",
    photoTip3: "The photo is processed on this device and never uploaded.",
    photoBoxHelp: 'Drag the box around the object, then press "Draw the page". Drag the corners (or pinch with two fingers) to resize it.',
    photoBox: "Box around the object. Arrow keys move it, Shift and arrow keys resize it.",
    photoDraw: "Draw the page",
    photoWhole: "Use the whole photo",
    photoFew: "The page has very few areas to color. Draw the box tighter around the object or choose more detail.",
    photoMany: 'The page has many small pieces. Try a plainer background, a tighter box or "Simple" detail.',
    photoResultLabel: "Coloring page drawn from the photo",
    version: "Version",
    updatesTitle: "Version & updates",
    versionRunning: "Version in use",
    versionServer: "Latest version",
    versionUnknown: "Unknown (no connection)",
    versionChecking: "Checking...",
    checkUpdates: "Check for updates",
    upToDate: "You have the latest version.",
    updateFound: "A new version is available: {v}.",
    checkError: "Could not check, please check the internet connection.",
    refreshSite: "Refresh the site",
    refreshSiteHelp: 'If the site looks wrong or does not update, "Refresh the site" deletes the copy of the site saved on this device and loads it again from the internet. Colors, settings, the print list and your pictures are kept.',
    refreshing: "Refreshing the site...",
    versionFile: "The site is opened from a file on this device, so there is nothing to update or refresh. For a newer version, download the offline version (ZIP) again.",
    updateReady: "A new version is ready",
    reload: "Reload",
    later: "Later",
    threeD: "3D coloring",
    threeDCard: "Turn the model and tap to color: cow, cat, house, car.",
    threeDIntro: "Pick a model. Drag to turn it, pinch or scroll to zoom, tap a part to color it. You can print a line drawing of the view you see.",
    threeDView: "3D model to color. Drag to turn, pinch to zoom, tap to color. Arrow keys turn it, the + and - keys zoom in and out.",
    threeDHint: "Tap to color, drag to turn the model.",
    modelOf: "Model {i}/{n}",
    prevModel: "Previous model",
    nextModel: "Next model",
    rotateLeft: "Turn left",
    rotateRight: "Turn right",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    shading: "Shading",
    autoTurn: "Turn by itself when idle",
    partList: "Parts of the model (keyboard)",
    partColored: "{part} colored {color}",
    partErased: "{part} erased",
    print3d: "Print coloring page",
    savePage3d: "Save coloring page (PNG)",
    saveColored3d: "Save colored picture",
    webglError: "This device or browser cannot show 3D models (WebGL 2 is needed). Try another browser.",
    colored3dTitle: "Colored 3D models",
    colored3dHelp: "Colors are kept for the {n} most recently colored 3D models; the oldest are cleared automatically.",
    noColored3d: "No 3D model has been colored yet.",
    clearAll3d: "Clear colors of all 3D models"
  };
  var STRINGS = { vi: VI, en: EN };
  var isLang = (value) => value === "vi" || value === "en";
  var detectLang = () => (navigator.language || "").toLowerCase().startsWith("vi") ? "vi" : "en";
  var lang = detectLang();
  var setLang = (value) => {
    lang = value;
  };
  var t = (key, vars = {}) => STRINGS[lang][key].replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? ""));
  var isStringKey = (value) => Object.prototype.hasOwnProperty.call(VI, value);
  var nameOf = (page, language = lang) => language === "vi" ? page.vi : page.en;
  var otherName = (page) => lang === "vi" ? page.en : page.vi;
  var categoryName = (category) => lang === "vi" ? category.vi : category.en;
  var bookletName = (booklet) => lang === "vi" ? booklet.vi : booklet.en;
  function applyLanguage() {
    document.documentElement.lang = lang;
    queryAll(document, "[data-i18n]", HTMLElement).forEach((el) => {
      const key = el.dataset.i18n ?? "";
      el.textContent = isStringKey(key) ? t(key) : key;
    });
    queryAll(document, "[data-lang]", HTMLElement).forEach((button) => {
      button.classList.toggle("active", button.dataset.lang === lang);
      button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
    });
  }

  // src/app/svg-geometry.ts
  function viewportTransform(svg) {
    const x = svg.x.baseVal.value;
    const y = svg.y.baseVal.value;
    const matrix = new DOMMatrix([1, 0, 0, 1, x, y]);
    const viewBox = svg.hasAttribute("viewBox") ? svg.viewBox.baseVal : null;
    if (!viewBox || viewBox.width <= 0 || viewBox.height <= 0) return matrix;
    const width = svg.width.baseVal.value;
    const height = svg.height.baseVal.value;
    const { align, meetOrSlice } = svg.preserveAspectRatio.baseVal;
    let scaleX = width / viewBox.width;
    let scaleY = height / viewBox.height;
    let shareX = 0;
    let shareY = 0;
    const alignIndex = align - SVGPreserveAspectRatio.SVG_PRESERVEASPECTRATIO_XMINYMIN;
    if (alignIndex >= 0 && alignIndex <= 8) {
      const slice = meetOrSlice === SVGPreserveAspectRatio.SVG_MEETORSLICE_SLICE;
      scaleX = scaleY = slice ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
      shareX = alignIndex % 3 / 2;
      shareY = Math.floor(alignIndex / 3) / 2;
    }
    const offsetX = (width - viewBox.width * scaleX) * shareX - viewBox.x * scaleX;
    const offsetY = (height - viewBox.height * scaleY) * shareY - viewBox.y * scaleY;
    return matrix.multiply(new DOMMatrix([scaleX, 0, 0, scaleY, offsetX, offsetY]));
  }
  function userToClient(svg) {
    const parent = svg.parentNode;
    if (!svg.ownerSVGElement || !(parent instanceof SVGGraphicsElement)) return screenMatrix(svg);
    const parentMatrix = parent instanceof SVGSVGElement ? userToClient(parent) : screenMatrix(parent);
    return parentMatrix ? parentMatrix.multiply(viewportTransform(svg)) : null;
  }
  function screenMatrix(element) {
    const matrix = element.getScreenCTM();
    return matrix ? DOMMatrix.fromMatrix(matrix) : null;
  }
  function clientToUser(svg, clientX, clientY) {
    const matrix = userToClient(svg);
    if (!matrix || !matrix.is2D || matrix.a * matrix.d - matrix.b * matrix.c === 0) return null;
    return new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
  }

  // src/app/coloring.ts
  var COLOR_NAMES = {
    "#ff4d4d": ["Đỏ", "Red"],
    "#a3202a": ["Đỏ đô", "Dark red"],
    "#ff7f6e": ["Đỏ san hô", "Coral"],
    "#ffc078": ["Cam nhạt", "Apricot"],
    "#ff9f1c": ["Cam", "Orange"],
    "#fff27a": ["Vàng chanh", "Lemon yellow"],
    "#ffd93d": ["Vàng", "Yellow"],
    "#e8b100": ["Vàng nghệ", "Gold"],
    "#c6e94a": ["Xanh nõn chuối", "Lime"],
    "#8bd346": ["Xanh lá non", "Light green"],
    "#a8e6cf": ["Xanh bạc hà", "Mint"],
    "#2fbf71": ["Xanh lá", "Green"],
    "#8a9a2b": ["Xanh ô liu", "Olive"],
    "#1d7f48": ["Xanh lá đậm", "Dark green"],
    "#2ec4b6": ["Xanh ngọc", "Teal"],
    "#b3e0ff": ["Xanh nhạt", "Light blue"],
    "#5ecbff": ["Xanh da trời", "Sky blue"],
    "#3a86ff": ["Xanh dương", "Blue"],
    "#22408f": ["Xanh tím than", "Navy"],
    "#c3a6ff": ["Tím nhạt", "Lavender"],
    "#8e5cf7": ["Tím", "Purple"],
    "#5b2a86": ["Tím đậm", "Dark purple"],
    "#ffc4dd": ["Hồng nhạt", "Light pink"],
    "#ff7eb6": ["Hồng", "Pink"],
    "#e64fb0": ["Hồng sen", "Hot pink"],
    "#ffd3b0": ["Màu da", "Peach"],
    "#e0a96d": ["Nâu nhạt", "Tan"],
    "#a0522d": ["Nâu", "Brown"],
    "#5c3a21": ["Nâu đậm", "Dark brown"],
    "#d3d3d3": ["Xám nhạt", "Light gray"],
    "#9e9e9e": ["Xám", "Gray"],
    "#1f1f1f": ["Đen", "Black"]
  };
  var colorName = (color) => COLOR_NAMES[color]?.[lang === "vi" ? 0 : 1] ?? t("eraser");
  var ERASER = "#ffffff";
  var PALETTE = [...Object.keys(COLOR_NAMES), ERASER];
  var KID_PALETTE = [
    "#ff4d4d",
    "#ff7f6e",
    "#ff9f1c",
    "#ffd93d",
    "#c6e94a",
    "#8bd346",
    "#2fbf71",
    "#1d7f48",
    "#2ec4b6",
    "#b3e0ff",
    "#5ecbff",
    "#3a86ff",
    "#22408f",
    "#c3a6ff",
    "#8e5cf7",
    "#ffc4dd",
    "#ff7eb6",
    "#e64fb0",
    "#ffd3b0",
    "#e0a96d",
    "#a0522d",
    "#9e9e9e",
    "#1f1f1f",
    ERASER
  ];
  var FIRST_COLOR = PALETTE[0] ?? ERASER;
  var isPaletteColor = (value) => typeof value === "string" && PALETTE.includes(value);
  var storedColor = session.get("color", "");
  var activeColor = isPaletteColor(storedColor) ? storedColor : FIRST_COLOR;
  var coloring = session.get("coloring", false) === true;
  var setActiveColor = (color) => {
    activeColor = color;
    session.set("color", color);
  };
  var setColoring = (on) => {
    coloring = on;
    session.set("coloring", on || null);
  };
  var resetColoringState = () => {
    coloring = false;
    activeColor = FIRST_COLOR;
  };
  var createStepHistory = () => ({ undo: [], redo: [] });
  function recordStep(stepHistory, step) {
    stepHistory.undo.push(step);
    stepHistory.redo = [];
  }
  function undoStep(stepHistory) {
    const step = stepHistory.undo.pop();
    if (!step) return false;
    step.undo();
    stepHistory.redo.push(step);
    return true;
  }
  function redoStep(stepHistory) {
    const step = stepHistory.redo.pop();
    if (!step) return false;
    step.redo();
    stepHistory.undo.push(step);
    return true;
  }
  function fillShape(stepHistory, el, color) {
    const before = el.style.fill;
    paint(el, color);
    recordStep(stepHistory, { undo: () => paint(el, before), redo: () => paint(el, color) });
  }
  var SVG_NS = "http://www.w3.org/2000/svg";
  var regionMaps = /* @__PURE__ */ new Map();
  function regionMapFor(drawing) {
    let mapPromise = regionMaps.get(drawing);
    if (!mapPromise) {
      mapPromise = loadScript("assets/regions.js").then(() => {
        if (!window.BCB_REGIONS) throw new Error("regions.js is not loaded");
        return window.BCB_REGIONS.mapDrawing(drawing);
      });
      regionMaps.set(drawing, mapPromise);
      if (regionMaps.size > 6) {
        const oldest = regionMaps.keys().next();
        if (!oldest.done) regionMaps.delete(oldest.value);
      }
    }
    return mapPromise;
  }
  function latestFills(map, fills) {
    const fillByArea = /* @__PURE__ */ new Map();
    for (const fill of fills) {
      const id = map.areaAt(fill.x, fill.y);
      if (!id) continue;
      fillByArea.delete(id);
      fillByArea.set(id, fill);
    }
    return fillByArea;
  }
  var fillLayerMarkup = (map, fills) => [...latestFills(map, fills)].map(([id, fill]) => fill.c ? `<path d="${map.path(id)}" fill="${esc(fill.c)}" fill-rule="evenodd"/>` : "").join("");
  function createPainter(page, drawingSvg, drawing) {
    const id = pageId(page);
    let fills = readFills(id);
    const layer = document.createElementNS(SVG_NS, "g");
    layer.setAttribute("data-fill-layer", "");
    drawingSvg.appendChild(layer);
    const mapPromise = regionMapFor(drawing);
    const update = async (save) => {
      const map = await mapPromise;
      layer.innerHTML = fillLayerMarkup(map, fills);
      if (save) writeFills(id, [...latestFills(map, fills).values()].filter((fill) => fill.c));
    };
    const ready = update(false).catch(() => {
    });
    return {
      ready,
      // The drawing point under a click, or null when the click is outside the drawing.
      pointFrom(event) {
        const point = clientToUser(drawingSvg, event.clientX, event.clientY);
        if (!point) return null;
        return point.x < 0 || point.y < 0 || point.x > 800 || point.y > 800 ? null : point;
      },
      // Fills the area at a drawing point and returns the fill, or null when no area is there.
      async fillAt(point, color) {
        const map = await mapPromise;
        if (!map.areaAt(point.x, point.y)) return null;
        const fill = { x: Math.round(point.x * 10) / 10, y: Math.round(point.y * 10) / 10, c: color || null };
        fills.push(fill);
        await update(true);
        return fill;
      },
      async add(fill) {
        fills.push(fill);
        await update(true);
      },
      async remove(fill) {
        const index = fills.lastIndexOf(fill);
        if (index >= 0) fills.splice(index, 1);
        await update(true);
      },
      // Removes every fill and resolves to the removed fills, for restore().
      async clear() {
        const removed = fills;
        fills = [];
        await update(true);
        return removed;
      },
      async restore(saved) {
        fills = [...saved];
        await update(true);
      }
    };
  }
  async function colorAt(event, painter, stepHistory) {
    const color = activeColor === ERASER ? "" : activeColor;
    const point = painter.pointFrom(event);
    if (point) {
      const fill = await painter.fillAt(point, color);
      if (fill) recordStep(stepHistory, { undo: () => painter.remove(fill), redo: () => painter.add(fill) });
      return;
    }
    if (isPaintable(event.target)) fillShape(stepHistory, event.target, color);
  }
  var paletteMarkup = (colors) => colors.map((color) => {
    const name = esc(colorName(color));
    const active = activeColor === color;
    return color === ERASER ? `<button type="button" class="swatch eraser${active ? " active" : ""}" data-color="${color}" title="${name}" aria-label="${name}" aria-pressed="${active}">${ICONS.eraser}</button>` : `<button type="button" class="swatch${active ? " active" : ""}" data-color="${color}" style="background:${color}" title="${name}" aria-label="${name}" aria-pressed="${active}"></button>`;
  }).join("");
  function bindPalette(root) {
    const buttons = queryAll(root, "[data-color]", HTMLElement);
    buttons.forEach((button) => button.addEventListener("click", () => {
      setActiveColor(button.dataset.color ?? "");
      buttons.forEach((b) => {
        b.classList.toggle("active", b === button);
        b.setAttribute("aria-pressed", String(b === button));
      });
    }));
  }
  var WHITE = "rgb(255, 255, 255)";
  var SHAPES = "path,circle,ellipse,rect,polygon,polyline";
  function paint(el, color) {
    if (el.dataset.whiteStroke === void 0) {
      el.dataset.whiteStroke = getComputedStyle(el).stroke === WHITE ? "1" : "0";
    }
    el.style.fill = color || "";
    if (el.dataset.whiteStroke === "1") el.style.stroke = color || "";
  }
  function isPaintable(el) {
    if (!(el instanceof SVGElement) || !el.matches(SHAPES) || !el.closest("[data-colorable]") || el.closest('[data-colorable="drawing"]')) return false;
    if (el.style.fill) return true;
    return getComputedStyle(el).fill === WHITE;
  }

  // src/app/settings.ts
  var DEFAULT_PREFERENCES = {
    paper: "a4",
    header: true,
    nameLine: true,
    label: true,
    labelStyle: "outline",
    labelLang: "auto",
    upper: false,
    footer: true,
    stars: true,
    frame: "rounded",
    cover: true,
    perSheet: 1,
    // With perSheet 2: the two pictures are landscape A5 halves with a cut line between them.
    halves: false
  };
  var DEFAULT_PERSONAL = { title: "", childName: "", footerText: "", coverTitle: "" };
  var isBoolean = (value) => typeof value === "boolean";
  var isNumber = (value) => typeof value === "number";
  var isText = (value) => typeof value === "string";
  var oneOf = (values) => (value) => values.some((known) => known === value);
  var PAPERS = ["a4", "letter"];
  var LABEL_STYLES = ["outline", "dotted", "solid"];
  var LABEL_LANGS = ["auto", "vi", "en", "both"];
  var FRAMES = ["none", "rounded", "double", "dashed", "stars"];
  var isPaper = oneOf(PAPERS);
  var isLabelStyle = oneOf(LABEL_STYLES);
  var isLabelLang = oneOf(LABEL_LANGS);
  var isFrame = oneOf(FRAMES);
  var PREFERENCE_CHECKS = {
    paper: isPaper,
    header: isBoolean,
    nameLine: isBoolean,
    label: isBoolean,
    labelStyle: isLabelStyle,
    labelLang: isLabelLang,
    upper: isBoolean,
    footer: isBoolean,
    stars: isBoolean,
    frame: isFrame,
    cover: isBoolean,
    perSheet: isNumber,
    halves: isBoolean
  };
  var PERSONAL_CHECKS = { title: isText, childName: isText, footerText: isText, coverTitle: isText };
  function pickFields(source, checks) {
    const picked = {};
    if (!isRecord(source)) return picked;
    for (const key in checks) {
      const value = source[key];
      if (checks[key](value)) picked[key] = value;
    }
    return picked;
  }
  var pickPreferences = (source) => pickFields(source, PREFERENCE_CHECKS);
  var pickPersonal = (source) => pickFields(source, PERSONAL_CHECKS);
  var defaultSettings = () => ({ ...DEFAULT_PREFERENCES, ...DEFAULT_PERSONAL });
  var settings = defaultSettings();
  function loadSettings() {
    settings = {
      ...DEFAULT_PREFERENCES,
      ...pickPreferences(store.get("settings", null)),
      ...DEFAULT_PERSONAL,
      ...pickPersonal(store.get("personal", null))
    };
  }
  function saveSettings() {
    store.set("settings", pickPreferences(settings));
    const personal = pickPersonal(settings);
    store.set("personal", Object.values(personal).some((value) => value?.trim()) ? personal : null);
  }
  function resetSettings() {
    settings = defaultSettings();
  }
  function resetPreferences() {
    Object.assign(settings, DEFAULT_PREFERENCES);
  }
  var TOGGLE_KEYS = ["header", "nameLine", "label", "upper", "footer", "stars", "cover", "halves"];
  var TEXT_KEYS = ["title", "childName", "footerText", "coverTitle"];
  function setToggle(key, on) {
    const toggleKey = TOGGLE_KEYS.find((known) => known === key);
    if (toggleKey) settings[toggleKey] = on;
  }
  function setText(key, text) {
    const textKey = TEXT_KEYS.find((known) => known === key);
    if (textKey) settings[textKey] = text;
  }
  function setChoice(key, value) {
    if (key === "paper" && isPaper(value)) settings.paper = value;
    else if (key === "labelStyle" && isLabelStyle(value)) settings.labelStyle = value;
    else if (key === "labelLang" && isLabelLang(value)) settings.labelLang = value;
    else if (key === "frame" && isFrame(value)) settings.frame = value;
  }
  function sheetLayout() {
    const perSheet = Number(settings.perSheet);
    if (perSheet === 2) return settings.halves ? "a5" : "2";
    return perSheet === 4 ? "4" : "1";
  }

  // src/app/fonts.ts
  var fontPromise = null;
  function loadFont() {
    const promise = fontPromise ?? loadScript("assets/font-data.js").then(() => {
      if (window.BCB_FONT === void 0) throw new Error("font-data.js is not loaded");
      const binary = atob(window.BCB_FONT);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return window.opentype.parse(bytes.buffer);
    });
    fontPromise = promise;
    promise.catch(() => {
      fontPromise = null;
    });
    return promise;
  }
  var strokeFontPromise = null;
  function loadLettering() {
    if (settings.labelStyle === "dotted" && !window.BCB_STROKE_FONT) {
      strokeFontPromise ?? (strokeFontPromise = loadScript("assets/stroke-font.js").catch(() => {
        strokeFontPromise = null;
      }));
    }
    return Promise.all([loadFont(), settings.labelStyle === "dotted" ? strokeFontPromise : null]).then(([font]) => font);
  }

  // src/app/lettering.ts
  var INK = "#222";
  var BUBBLE_SPACING = 0.05;
  var capRatio = (font) => (font.tables.os2?.sCapHeight || font.unitsPerEm * 0.7) / font.unitsPerEm;
  function textPath(font, text, box, capHeight, letterSpacing = 0) {
    if (!text.trim()) return null;
    const options = { letterSpacing };
    const ratio = capRatio(font);
    let size = capHeight / ratio;
    const width = font.getAdvanceWidth(text, size, options);
    if (width > box.w) size *= box.w / width;
    const path = font.getPath(text, 0, 0, size, options);
    const bb = path.getBoundingBox();
    const x = box.x + (box.w - (bb.x2 - bb.x1)) / 2 - bb.x1;
    const y = box.y + (box.h + size * ratio) / 2;
    const placed = font.getPath(text, x, y, size, options);
    return { d: placed.toPathData(1), path: placed, size };
  }
  function contains(points, [x, y]) {
    let inside = false;
    let previous = points[points.length - 1];
    for (const point of points) {
      if (!previous) break;
      const [xi, yi] = point;
      const [xj, yj] = previous;
      if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
      previous = point;
    }
    return inside;
  }
  function textPieces(path) {
    const contours = [];
    for (const command of path.commands) {
      if (command.type === "M") contours.push({ commands: [], points: [], holes: [], area: 0, parents: [] });
      const contour = contours[contours.length - 1];
      if (!contour) continue;
      contour.commands.push(command);
      if ("x" in command) contour.points.push([command.x, command.y]);
      if ("x1" in command) contour.points.push([command.x1, command.y1]);
      if ("x2" in command) contour.points.push([command.x2, command.y2]);
    }
    for (const contour of contours) {
      let area = 0;
      contour.points.forEach(([x, y], i) => {
        const next = contour.points[(i + 1) % contour.points.length];
        if (!next) return;
        const [nx, ny] = next;
        area += x * ny - nx * y;
      });
      contour.area = Math.abs(area / 2);
    }
    for (const contour of contours) {
      const [first] = contour.points;
      contour.parents = contours.filter((other) => other !== contour && other.area > contour.area && first !== void 0 && contains(other.points, first));
    }
    const outers = contours.filter((contour) => contour.parents.length % 2 === 0);
    for (const contour of contours) {
      if (contour.parents.length % 2 === 0) continue;
      const owner = contour.parents.filter((parent) => parent.parents.length % 2 === 0).sort((p, q) => p.area - q.area)[0];
      if (owner) owner.holes.push(contour);
    }
    return outers.map((outer) => {
      const piece = new window.opentype.Path();
      piece.commands = [outer, ...outer.holes].flatMap((contour) => contour.commands);
      return piece.toPathData(1);
    });
  }
  function textMarkup(font, text, box, capHeight, labelStyle, group) {
    let style = labelStyle;
    if (style === "dotted") {
      const trace = traceMarkup(text, box, capHeight, group);
      if (trace !== null) return trace;
      style = "solid";
    }
    const outline = style !== "solid";
    const result = textPath(font, text, box, capHeight, outline ? BUBBLE_SPACING : 0);
    if (!result) return "";
    const { d, path, size } = result;
    if (style === "solid") return `<path d="${d}" fill="${INK}"/>`;
    const ring = Math.max(4.5, size * 0.032);
    const outer = Math.max(2 * ring + 1, size * 0.068);
    const pieces = textPieces(path);
    return `<g data-colorable="${group}" stroke-linejoin="round">` + pieces.map((piece) => `<path d="${piece}" fill="${INK}" stroke="${INK}" stroke-width="${outer.toFixed(1)}"/>`).join("") + pieces.map((piece) => `<path d="${piece}" fill="#fff" stroke="#fff" stroke-width="${(outer - 2 * ring).toFixed(1)}"/>`).join("") + "</g>";
  }
  var TRACE_GREY = "#8c8c8c";
  var TRACE_START = "#4a4a4a";
  function traceMarkup(text, box, capHeight, group) {
    if (!text.trim()) return "";
    const strokeFont = window.BCB_STROKE_FONT;
    if (!strokeFont || !strokeFont.covers(text, "print")) return null;
    const dot = Math.max(6, capHeight * 0.06);
    const layout = strokeFont.layout(text, { x: box.x, y: box.y, width: box.w, height: box.h, metrics: "full", strokeWidth: dot * 2, scale: capHeight / 100 });
    const gap = dot * 1.9;
    const dashes = layout.strokes.flatMap((stroke) => stroke.dot ? [] : stroke.pieces).filter((piece) => piece.length > 0).map((piece) => {
      const period = piece.length / Math.max(1, Math.round(piece.length / gap)) * 0.9999;
      return `<path d="${piece.d}" stroke-dasharray="0.1 ${(period - 0.1).toFixed(2)}"/>`;
    }).join("");
    const dots = layout.strokes.filter((stroke) => stroke.dot).map((stroke) => `<path d="${stroke.d}"/>`).join("");
    const starts = layout.starts.map((start2) => `<circle cx="${start2.x}" cy="${start2.y}" r="${(dot * 0.8).toFixed(1)}"/>`).join("");
    return `<g data-trace="${group}"><g fill="none" stroke="${TRACE_GREY}" stroke-width="${dot.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round">${dashes}${dots}</g><g fill="${TRACE_START}">${starts}</g></g>`;
  }

  // src/app/sheet.ts
  var PAPER = { a4: { w: 2100, h: 2970, css: "A4 portrait" }, letter: { w: 2159, h: 2794, css: "letter portrait" } };
  function starPoints(cx, cy, r) {
    return Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 ? r * 0.5 : r;
      return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
    }).join(" ");
  }
  var star = (cx, cy, r, sw = 9) => `<polygon points="${starPoints(cx, cy, r)}" fill="#fff" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  function frameMarkup(W, H, frame) {
    const m = 90;
    const rect = (inset, sw, extra = "") => `<rect x="${m + inset}" y="${m + inset}" width="${W - 2 * (m + inset)}" height="${H - 2 * (m + inset)}" rx="${Math.max(20, 70 - inset)}" fill="none" stroke="${INK}" stroke-width="${sw}"${extra}/>`;
    switch (frame) {
      case "rounded":
        return rect(0, 10);
      case "double":
        return rect(0, 12) + rect(26, 7);
      case "dashed":
        return rect(0, 10, ' stroke-dasharray="36 26" stroke-linecap="round"');
      case "stars": {
        const corners = [[m + 20, m + 20], [W - m - 20, m + 20], [m + 20, H - m - 20], [W - m - 20, H - m - 20]];
        return rect(0, 10) + `<g data-colorable="frame">${corners.map(([x, y]) => star(x, y, 62)).join("")}</g>`;
      }
      default:
        return "";
    }
  }
  var CUT_GREY = "#9a9a9a";
  var DRAWING_MAX_SCALE = 2.6;
  var DRAWING_PAD = 10;
  function drawingMarkup(page, inner, area) {
    const inkBox2 = Array.isArray(page.b) && page.b.length === 4 ? page.b : [0, 0, 800, 800];
    const [bx, by, bw, bh] = inkBox2;
    const viewBox = [bx - DRAWING_PAD, by - DRAWING_PAD, bw + 2 * DRAWING_PAD, bh + 2 * DRAWING_PAD];
    const scale = Math.max(0.01, Math.min(area.w / viewBox[2], area.h / viewBox[3], DRAWING_MAX_SCALE));
    const width = viewBox[2] * scale;
    const height = viewBox[3] * scale;
    const x = area.x + (area.w - width) / 2;
    const y = area.y + (area.h - height) / 2;
    return `<g data-colorable="drawing"><svg x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}" viewBox="${viewBox.join(" ")}">${inner}</svg></g>`;
  }
  function labelNames(page) {
    const mode = settings.labelLang === "auto" ? lang : settings.labelLang;
    const languages = mode === "both" ? page.en && page.en !== page.vi ? ["vi", "en"] : ["vi"] : [mode];
    return languages.map((language) => {
      const name = nameOf(page, language);
      const text = settings.upper ? name.toLocaleUpperCase(language) : name;
      return { language, parts: text.split(/\s+-\s+/).filter((part) => part.trim()) };
    });
  }
  function labelLines(page) {
    const names = labelNames(page);
    const lines = names.flatMap((name, i) => (i === 0 ? name.parts : [name.parts.join(", ")]).map((text) => ({ text, primary: i === 0 })));
    const [firstLine] = lines;
    if (lines.length === 1 && firstLine) return [{ text: firstLine.text, height: 270, cap: 140 }];
    if (names.length === 1) return lines.map((line) => ({ text: line.text, height: 190, cap: 96 }));
    if (lines.length === 2) return lines.map((line) => line.primary ? { text: line.text, height: 230, cap: 118 } : { text: line.text, height: 160, cap: 76 });
    return lines.map((line) => line.primary ? { text: line.text, height: 165, cap: 84 } : { text: line.text, height: 120, cap: 58 });
  }
  var defaultTitle = (sheetPages) => t(sheetPages.length && sheetPages.every((page) => page.c.startsWith("tracing-")) ? "traceTitleDefault" : "headerTitleDefault");
  function nameLineMarkup(font, W, baseline, left = 200) {
    const nameLabel = t("nameLabel");
    const dateLabel = t("dateLabel");
    const labelSize = 58;
    const nameWidth = font.getAdvanceWidth(nameLabel, labelSize);
    const dateWidth = font.getAdvanceWidth(dateLabel, labelSize);
    const dateX = W * 0.62;
    let out = `<path d="${font.getPath(nameLabel, left, baseline, labelSize).toPathData(1)}" fill="${INK}"/>`;
    out += `<path d="${font.getPath(dateLabel, dateX, baseline, labelSize).toPathData(1)}" fill="${INK}"/>`;
    const dots = 'stroke-dasharray="0.1 22" stroke-linecap="round"';
    out += `<path d="M${left + nameWidth + 24} ${baseline + 6} H${dateX - 70}" stroke="#666" stroke-width="9" ${dots} fill="none"/>`;
    out += `<path d="M${dateX + dateWidth + 24} ${baseline + 6} H${W - left}" stroke="#666" stroke-width="9" ${dots} fill="none"/>`;
    const childName = settings.childName.trim();
    if (childName) {
      const capHeight = 48;
      const nameBaseline = baseline - 28;
      const box = { x: left + nameWidth + 30, y: nameBaseline - 50 - capHeight / 2, w: dateX - 100 - (left + nameWidth + 30), h: 100 };
      const name = textPath(font, childName, box, capHeight);
      if (name) out += `<path d="${name.d}" fill="${INK}"/>`;
    }
    return out;
  }
  function headerMarkup(font, W, top, title) {
    let out = "";
    let y = top;
    if (settings.header) {
      const titleBox = { x: 380, y, w: W - 760, h: 210 };
      out += textMarkup(font, title, titleBox, 104, "outline", "header");
      if (settings.frame !== "stars") out += `<g data-colorable="header">${star(260, y + 105, 62)}${star(W - 260, y + 105, 62)}</g>`;
      y += 230;
    }
    if (settings.nameLine) {
      out += nameLineMarkup(font, W, y + 80);
      y += 120;
    }
    return { markup: out, bottom: y };
  }
  function footerMarkup(font, W, bottom) {
    if (!settings.footer) return { markup: "", top: bottom };
    const text = settings.footerText.trim() || t("footerDefault");
    const size = 64 / capRatio(font);
    const textWidth = font.getAdvanceWidth(text, size);
    const starCount = settings.stars ? 3 : 0;
    const starGap = 120;
    const total = textWidth + (starCount ? 40 + starCount * starGap : 0);
    const x0 = (W - total) / 2;
    const baseline = bottom - 70;
    let out = `<path d="${font.getPath(text, x0, baseline, size).toPathData(1)}" fill="${INK}"/>`;
    if (starCount) {
      out += '<g data-colorable="footer">';
      for (let i = 0; i < starCount; i++) out += star(x0 + textWidth + 40 + starGap * (i + 0.5), baseline - 32, 52);
      out += "</g>";
    }
    return { markup: out, top: baseline - 120 };
  }
  var paperSize = () => PAPER[settings.paper];
  var sheetOpen = (W, H, pageIdText) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"${pageIdText ? ` data-page="${esc(pageIdText)}"` : ""}><rect width="${W}" height="${H}" fill="#fff"/>`;
  var firstPageId = (sheetPages) => sheetPages[0] ? pageId(sheetPages[0]) : "";
  function buildSheet(font, page, drawingInner) {
    const { w: W, h: H } = paperSize();
    const inner = 170;
    const title = settings.title.trim() || defaultTitle([page]);
    const header = headerMarkup(font, W, inner, title);
    const footer = footerMarkup(font, W, H - inner + 40);
    let labelMarkup = "";
    let labelTop = footer.top;
    if (settings.label) {
      const lines = labelLines(page).map((line) => settings.labelStyle === "dotted" ? { ...line, height: Math.round(line.height * 1.15) } : line);
      labelTop = footer.top - lines.reduce((sum, line) => sum + line.height, 0) - 10;
      let y = labelTop;
      lines.forEach((line, i) => {
        labelMarkup += textMarkup(font, line.text, { x: 220, y, w: W - 440, h: line.height }, line.cap, settings.labelStyle, `label${i}`);
        y += line.height;
      });
    }
    const areaTop = header.bottom + 30;
    const areaBottom = labelTop - 20;
    const area = { x: inner + 20, y: areaTop, w: W - 2 * inner - 40, h: Math.max(400, areaBottom - areaTop) };
    return sheetOpen(W, H, pageId(page)) + frameMarkup(W, H, settings.frame) + header.markup + drawingMarkup(page, drawingInner, area) + labelMarkup + footer.markup + "</svg>";
  }
  function cellLabelMarkup(font, page, box, capHeight, group) {
    const lines = labelNames(page).map((name) => name.parts.join(", "));
    const [first = "", second = ""] = lines;
    if (lines.length === 1) return textMarkup(font, first, box, capHeight, settings.labelStyle, group);
    const firstHeight = box.h * 0.56;
    return textMarkup(font, first, { ...box, h: firstHeight }, capHeight * 0.72, settings.labelStyle, group) + textMarkup(font, second, { ...box, y: box.y + firstHeight, h: box.h - firstHeight }, capHeight * 0.58, settings.labelStyle, `${group}b`);
  }
  function buildMultiSheet(font, cellPages, drawings, perSheet) {
    const { w: W, h: H } = paperSize();
    const inner = 170;
    const header = headerMarkup(font, W, inner, settings.title.trim() || defaultTitle(cellPages));
    const footer = footerMarkup(font, W, H - inner + 40);
    const columns = perSheet === 4 ? 2 : 1;
    const rows = 2;
    const gap = 60;
    const areaTop = header.bottom + 30;
    const areaBottom = footer.top - 10;
    const cellWidth = (W - 2 * inner - (columns - 1) * gap) / columns;
    const cellHeight = (areaBottom - areaTop - (rows - 1) * gap) / rows;
    const labelHeight = settings.label ? perSheet === 4 ? 150 : 190 : 0;
    let cells = "";
    cellPages.forEach((page, i) => {
      const cellX = inner + i % columns * (cellWidth + gap);
      const cellY = areaTop + Math.floor(i / columns) * (cellHeight + gap);
      cells += drawingMarkup(page, drawings[i] ?? "", { x: cellX, y: cellY, w: cellWidth, h: cellHeight - labelHeight });
      if (labelHeight) {
        const box = { x: cellX, y: cellY + cellHeight - labelHeight, w: cellWidth, h: labelHeight };
        cells += cellLabelMarkup(font, page, box, perSheet === 4 ? 62 : 80, `label${i}`);
      }
    });
    return sheetOpen(W, H, firstPageId(cellPages)) + frameMarkup(W, H, settings.frame) + header.markup + cells + footer.markup + "</svg>";
  }
  var scissorsMarkup = (x, y) => `<g fill="#fff" stroke="${CUT_GREY}" stroke-width="6" stroke-linecap="round"><path d="M${x + 22} ${y - 14} L${x + 80} ${y + 10} M${x + 22} ${y + 14} L${x + 80} ${y - 10}"/><circle cx="${x + 10}" cy="${y - 18}" r="12"/><circle cx="${x + 10}" cy="${y + 18}" r="12"/></g>`;
  function buildHalvesSheet(font, cellPages, drawings) {
    const { w: W, h: H } = paperSize();
    const half = H / 2;
    let out = sheetOpen(W, H, firstPageId(cellPages));
    cellPages.forEach((page, i) => {
      let content = frameMarkup(W, half, settings.frame);
      let top = 150;
      if (settings.nameLine) {
        content += nameLineMarkup(font, W, top + 70);
        top += 120;
      }
      const labelHeight = settings.label ? 180 : 0;
      const bottom = half - 150;
      if (labelHeight) content += cellLabelMarkup(font, page, { x: 220, y: bottom - labelHeight, w: W - 440, h: labelHeight }, 84, `label${i}`);
      content += drawingMarkup(page, drawings[i] ?? "", { x: 190, y: top + 20, w: W - 380, h: bottom - labelHeight - top - 30 });
      out += `<g transform="translate(0 ${(i * half).toFixed(1)})">${content}</g>`;
    });
    out += `<path data-cut="" d="M150 ${half} H${W - 40}" stroke="${CUT_GREY}" stroke-width="5" stroke-dasharray="28 20" fill="none"/>`;
    out += scissorsMarkup(40, half);
    return out + "</svg>";
  }
  function ribbonMarkup(cx, cy, width, height) {
    const left = cx - width / 2;
    const right = cx + width / 2;
    const top = cy - height / 2;
    const tail = height * 0.9;
    const drop = height * 0.28;
    const tailShape = (side) => {
      const x0 = side < 0 ? left + 40 : right - 40;
      const x1 = x0 + side * (tail + 40);
      return `<polygon points="${x0},${top + drop} ${x1},${top + drop} ${x1 - side * height * 0.32},${cy + drop} ${x1},${top + height + drop} ${x0},${top + height + drop}" fill="#fff" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/>`;
    };
    return `<g data-colorable="ribbon">${tailShape(-1)}${tailShape(1)}<rect x="${left}" y="${top}" width="${width}" height="${height}" rx="${height * 0.22}" fill="#fff" stroke="${INK}" stroke-width="12"/></g>`;
  }
  function heroIndex(coverPages, preferredIds = []) {
    const preferred = coverPages.findIndex((page) => isPicturePage(page) && preferredIds.includes(pageId(page)));
    return preferred >= 0 ? preferred : Math.max(0, coverPages.findIndex(isPicturePage));
  }
  function buildCover(font, coverPages, drawings, title, hero) {
    const { w: W, h: H } = paperSize();
    let out = sheetOpen(W, H, "");
    out += frameMarkup(W, H, settings.frame === "none" ? "rounded" : settings.frame);
    out += textMarkup(font, title || t("coverTitle"), { x: 260, y: 230, w: W - 520, h: 330 }, 170, "outline", "header");
    const heroPage = coverPages[hero];
    if (heroPage) out += drawingMarkup(heroPage, drawings[hero] ?? "", { x: 260, y: 620, w: W - 520, h: H - 620 - 860 });
    const ribbonY = H - 560;
    out += ribbonMarkup(W / 2, ribbonY, W - 820, 250);
    const childName = settings.childName.trim();
    if (childName) {
      out += textMarkup(font, childName, { x: 470, y: ribbonY - 110, w: W - 940, h: 220 }, 120, "outline", "label0");
    } else {
      const nameLabel = t("nameLabel");
      const size = 70;
      const width = font.getAdvanceWidth(nameLabel, size);
      const left = 500;
      const baseline = ribbonY + 30;
      out += `<path d="${font.getPath(nameLabel, left, baseline, size).toPathData(1)}" fill="${INK}"/>`;
      out += `<path d="M${left + width + 24} ${baseline + 6} H${W - 500}" stroke="#666" stroke-width="10" stroke-dasharray="0.1 26" stroke-linecap="round" fill="none"/>`;
    }
    out += `<g data-colorable="footer">${[-1, 0, 1].map((i) => star(W / 2 + i * 190, H - 270, i ? 52 : 66)).join("")}</g>`;
    return out + "</svg>";
  }
  async function buildSheets(ids, coverTitle, coverIds = []) {
    const font = await loadLettering();
    const list = ids.map((id) => pageById.get(id)).filter(isDefined);
    const drawings = await Promise.all(list.map(loadDrawing));
    const layout = sheetLayout();
    const perSheet = layout === "4" ? 4 : layout === "1" ? 1 : 2;
    const sheets = [];
    for (let start2 = 0; start2 < list.length; start2 += perSheet) {
      const sheetPages = list.slice(start2, start2 + perSheet);
      const sheetDrawings = drawings.slice(start2, start2 + perSheet);
      const [firstPage] = sheetPages;
      if (!firstPage) continue;
      const svg = layout === "1" ? buildSheet(font, firstPage, sheetDrawings[0] ?? "") : layout === "a5" ? buildHalvesSheet(font, sheetPages, sheetDrawings) : buildMultiSheet(font, sheetPages, sheetDrawings, perSheet);
      sheets.push({ svg, pages: sheetPages, cover: false });
    }
    if (settings.cover && list.length > 1) {
      const hero = heroIndex(list, coverIds);
      sheets.unshift({ svg: buildCover(font, list, drawings, coverTitle, hero), pages: list.slice(hero, hero + 1), cover: true });
    }
    return sheets;
  }
  var bookletSheets = async (ids, coverTitle, coverIds) => (await buildSheets(ids, coverTitle, coverIds)).map((sheet) => sheet.svg);

  // src/app/options.ts
  var segMarkup = (key, label, options) => `<div class="seg" data-setting="${key}" role="group" aria-label="${esc(label)}">${options.map(([value, text]) => {
    const active = String(settings[key]) === String(value) || key === "labelLang" && settings[key] === "auto" && value === lang;
    return `<button type="button" data-value="${esc(value)}" class="${active ? "active" : ""}" aria-pressed="${active}">${esc(text)}</button>`;
  }).join("")}</div>`;
  var switchMarkup = (attributes, label, on, heading = false) => {
    const tag = heading ? "h3" : "div";
    return `<${tag} class="opt-title"><label class="switch-row"><span>${esc(label)}</span><span class="switch"><input type="checkbox" role="switch" ${attributes}${on ? " checked" : ""}><span></span></span></label></${tag}>`;
  };
  var fieldMarkup = (key, label, placeholder, maxLength, extraClass = "") => `<label class="field${extraClass ? ` ${extraClass}` : ""}"><span class="field-label">${esc(label)}</span><input type="text" data-text="${key}" value="${esc(settings[key])}" placeholder="${esc(placeholder)}" maxlength="${maxLength}"></label>`;
  var twoLabels = (long, short) => `<span class="label-long" aria-hidden="true">${esc(long)}</span><span class="label-short" aria-hidden="true">${esc(short)}</span>`;
  function optionsMarkup(parts, sheetPages, nameField = true) {
    const has = (part) => parts.includes(part);
    let out = "";
    if (has("title")) out += `<div class="opt">${switchMarkup('data-toggle="header"', t("header"), settings.header)}${fieldMarkup("title", t("titleText"), defaultTitle(sheetPages), 40)}</div>`;
    if (has("name")) out += `<div class="opt">${switchMarkup('data-toggle="nameLine"', t("nameLine"), settings.nameLine)}<div id="name-slot">${nameField ? fieldMarkup("childName", t("childNameLabel"), t("childName"), 30, "name-field") : ""}</div></div>`;
    if (has("label")) {
      out += `<div class="opt">
        ${switchMarkup('data-toggle="label"', t("label"), settings.label)}
        ${segMarkup("labelStyle", t("labelStyle"), [["outline", t("styleOutline")], ["dotted", t("styleDotted")], ["solid", t("styleSolid")]])}
        ${segMarkup("labelLang", t("labelLang"), [["vi", t("langVi")], ["en", t("langEn")], ["both", t("langBoth")]])}
        <label class="check"><input type="checkbox" data-toggle="upper"${settings.upper ? " checked" : ""}> ${esc(t("upper"))}</label>
      </div>`;
    }
    if (has("praise")) {
      out += `<div class="opt">
        ${switchMarkup('data-toggle="footer"', t("footer"), settings.footer)}
        ${fieldMarkup("footerText", t("footerTextLabel"), t("footerDefault"), 40)}
        <label class="check"><input type="checkbox" data-toggle="stars"${settings.stars ? " checked" : ""}> ${esc(t("stars"))}</label>
      </div>`;
    }
    if (has("frame")) out += `<div class="opt"><div class="opt-title">${esc(t("frame"))}</div>${segMarkup("frame", t("frame"), [["none", t("frameNone")], ["rounded", t("frameRounded")], ["double", t("frameDouble")], ["dashed", t("frameDashed")], ["stars", t("frameStars")]])}</div>`;
    if (has("paper")) out += `<div class="opt"><div class="opt-title">${esc(t("paper"))}</div>${segMarkup("paper", t("paper"), [["a4", "A4"], ["letter", "Letter"]])}</div>`;
    return out;
  }
  function bindOptions(root, changed) {
    queryAll(root, "[data-toggle]", HTMLInputElement).forEach((input) => input.addEventListener("change", () => {
      const key = input.dataset.toggle ?? "";
      setToggle(key, input.checked);
      saveSettings();
      changed(key);
    }));
    queryAll(root, "[data-text]", HTMLInputElement).forEach((input) => input.addEventListener("input", () => {
      const key = input.dataset.text ?? "";
      setText(key, input.value);
      saveSettings();
      changed(key);
    }));
    queryAll(root, "[data-setting]", HTMLElement).forEach((group) => group.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
      const key = group.dataset.setting ?? "";
      setChoice(key, button.dataset.value ?? "");
      saveSettings();
      group.querySelectorAll("button").forEach((b) => {
        b.classList.toggle("active", b === button);
        b.setAttribute("aria-pressed", String(b === button));
      });
      changed(key);
    })));
  }

  // src/app/editor-panel.ts
  var isPanelTab = (value) => value === "print" || value === "color" || value === "custom";
  var PANEL_TABS = [["print", ICONS.print, "tabPrint"], ["color", ICONS.brush, "tabColor"], ["custom", ICONS.sliders, "tabCustom"]];
  var panelMarkup = (content) => `
        <aside class="panel">
          <div id="sticky-slot"></div>
          <div class="box panel-box">
            <div class="tabs" role="tablist" aria-label="${esc(t("panelTabs"))}">
              ${PANEL_TABS.map(([tab, icon, key]) => `<button type="button" role="tab" id="tab-${tab}" data-tab="${tab}" aria-controls="tabpanel-${tab}" aria-selected="false" tabindex="-1">${icon}<span>${esc(t(key))}</span></button>`).join("")}
            </div>
            <div class="tabpanel actions" role="tabpanel" id="tabpanel-print" aria-labelledby="tab-print" data-panel="print">
              <div id="print-slot">
                <div class="action-bar">
                  ${content.actionBar}
                </div>
              </div>
              ${content.print}
            </div>
            <div class="tabpanel" role="tabpanel" id="tabpanel-color" aria-labelledby="tab-color" data-panel="color" hidden>
              ${content.color}
            </div>
            <div class="tabpanel" role="tabpanel" id="tabpanel-custom" aria-labelledby="tab-custom" data-panel="custom" hidden>
              ${content.custom}
            </div>
          </div>
        </aside>`;
  var colorToolsMarkup = (hint) => `<div class="row"><button type="button" class="btn btn-green btn-big" data-action="kid-mode">${ICONS.expand}${esc(t("kidMode"))}</button></div>
              <p class="hint">${esc(hint)}</p>
              <div class="palette" role="group" aria-label="${esc(t("colorOnScreen"))}">${paletteMarkup(PALETTE)}</div>
              <div class="row color-steps">
                <button type="button" class="btn btn-ghost" data-action="undo">${ICONS.undo}${esc(t("undo"))}</button>
                <button type="button" class="btn btn-ghost" data-action="redo">${ICONS.redo}${esc(t("redo"))}</button>
                <button type="button" class="btn btn-ghost" data-action="clear">${ICONS.trash}${esc(t("clearColors"))}</button>
              </div>`;
  var formatLinksMarkup = (links) => `<div class="format-links">
                <span>${esc(t("otherFormats"))}:</span>
                ${links}
              </div>`;
  var sheetOptionsMarkup = (page) => `${optionsMarkup(["title", "name", "label", "praise", "frame", "paper"], [page])}
              <div class="opt"><button type="button" class="btn btn-ghost" data-action="reset">${esc(t("resetOptions"))}</button></div>`;
  function storedPanelTab(key) {
    const tab = session.get(key, null);
    return isPanelTab(tab) ? tab : null;
  }
  function bindPanelTabs(root, key, selected) {
    const tabButtons = queryAll(root, '.tabs [role="tab"]', HTMLElement);
    const selectTab = (tab, focus = false) => {
      for (const button of tabButtons) {
        const isSelected = button.dataset.tab === tab;
        button.setAttribute("aria-selected", String(isSelected));
        button.tabIndex = isSelected ? 0 : -1;
        if (isSelected && focus) button.focus();
      }
      queryAll(root, ".tabpanel", HTMLElement).forEach((panel) => {
        panel.hidden = panel.dataset.panel !== tab;
      });
      session.set(key, tab);
      selected(tab);
    };
    tabButtons.forEach((button, i) => {
      button.addEventListener("click", () => {
        if (isPanelTab(button.dataset.tab)) selectTab(button.dataset.tab);
      });
      button.addEventListener("keydown", (event) => {
        const moves = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabButtons.length - 1 };
        const move = moves[event.key];
        if (move === void 0) return;
        event.preventDefault();
        const tab = tabButtons[(move + tabButtons.length) % tabButtons.length]?.dataset.tab;
        if (isPanelTab(tab)) selectTab(tab, true);
      });
    });
    return selectTab;
  }
  function fitEditorToScreen() {
    const editor = app.querySelector(".editor");
    if (!(editor instanceof HTMLElement)) return;
    const update = () => {
      if (!editor.isConnected) {
        observer.disconnect();
        window.removeEventListener("resize", update);
        return;
      }
      editor.style.setProperty("--editor-top", `${Math.round(editor.getBoundingClientRect().top + window.scrollY)}px`);
    };
    const observer = new ResizeObserver(update);
    for (let element = editor; element && element !== document.body; element = element.parentElement) {
      for (let sibling = element.previousElementSibling; sibling; sibling = sibling.previousElementSibling) observer.observe(sibling);
    }
    window.addEventListener("resize", update);
    update();
  }
  function placeEditorParts() {
    const narrow = narrowQuery.matches;
    const field = app.querySelector(".editor .name-field");
    const nameSlot = app.querySelector(narrow ? "#quick-name" : "#name-slot");
    if (field && nameSlot && field.parentElement !== nameSlot) nameSlot.append(field);
    const bar = app.querySelector(".editor .action-bar");
    const barSlot = app.querySelector(narrow ? "#sticky-slot" : "#print-slot");
    if (bar && barSlot && bar.parentElement !== barSlot) barSlot.append(bar);
  }

  // src/app/nav.ts
  var showView = () => {
  };
  function setViewHandler(handler) {
    showView = handler;
  }
  function go(hash) {
    if (location.hash === hash) showView();
    else location.hash = hash;
  }

  // src/app/site-reset.ts
  var OFFLINE_CACHE_PREFIX = "be-to-mau-";
  async function removeOfflineCopy() {
    if ("serviceWorker" in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
    }
    if ("caches" in window) {
      const names = (await caches.keys()).filter((name) => name.startsWith(OFFLINE_CACHE_PREFIX));
      await Promise.all(names.map((name) => caches.delete(name)));
    }
  }
  async function refetchStartupFiles() {
    if (!location.protocol.startsWith("http")) return;
    const urls = /* @__PURE__ */ new Set([`${location.origin}${location.pathname}`]);
    document.querySelectorAll("script[src]").forEach((script) => {
      if (script instanceof HTMLScriptElement) urls.add(script.src);
    });
    document.querySelectorAll('link[rel~="stylesheet"][href]').forEach((link) => {
      if (link instanceof HTMLLinkElement) urls.add(link.href);
    });
    await Promise.all([...urls].map((url) => fetch(url, { cache: "reload" }).catch(() => null)));
  }
  async function resetSite() {
    await removeOfflineCopy().catch(() => {
    });
    await refetchStartupFiles();
  }

  // src/app/updates.ts
  var VERSION_URL = "assets/version.js";
  var CHECK_INTERVAL_MS = 10 * 60 * 1e3;
  var versionIn = (script) => script.match(/BCB_VERSION = '(\d{12})'/)?.[1] ?? null;
  var runningVersion = () => window.BCB_VERSION ?? "";
  var isHosted = () => location.protocol.startsWith("http");
  var isNewer = (candidate, current) => candidate > current;
  async function serverVersion() {
    const response = await fetch(VERSION_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const version = versionIn(await response.text());
    if (!version) throw new Error("no version in version.js");
    return version;
  }
  async function updateWorker() {
    const registration = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration().catch(() => void 0) : void 0;
    if (!registration) return false;
    await registration.update().catch(() => {
    });
    return true;
  }
  async function checkForUpdate() {
    const running = runningVersion();
    const server = await serverVersion();
    const newer = isNewer(server, running);
    if (newer && (!await updateWorker() || !isNewer(server, await controllerVersion() ?? ""))) showUpdateNotice(server);
    return { running, server, newer };
  }
  function showUpdateNotice(version) {
    if (document.body.classList.contains("kid-open")) {
      const observer = new MutationObserver(() => {
        if (document.body.classList.contains("kid-open")) return;
        observer.disconnect();
        showUpdateNotice(version);
      });
      observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
      return;
    }
    const noticeElement = findById("update-notice", HTMLElement);
    if (!noticeElement) return;
    noticeElement.innerHTML = `<p><span data-i18n="updateReady">${esc(t("updateReady"))}</span>${version ? `<span class="update-version">: ${esc(version)}</span>` : ""}</p>
    <div class="update-actions">
      <button type="button" class="btn btn-small" data-update="reload" data-i18n="reload">${esc(t("reload"))}</button>
      <button type="button" class="btn btn-ghost btn-small" data-update="later" data-i18n="later">${esc(t("later"))}</button>
    </div>`;
    noticeElement.hidden = false;
    noticeElement.querySelector('[data-update="reload"]')?.addEventListener("click", async () => {
      if (!navigator.serviceWorker?.controller) await refetchStartupFiles();
      location.reload();
    });
    noticeElement.querySelector('[data-update="later"]')?.addEventListener("click", () => {
      noticeElement.hidden = true;
      noticeElement.textContent = "";
    });
  }
  async function controllerVersion() {
    try {
      const response = await fetch(VERSION_URL);
      return response.ok ? versionIn(await response.text()) : null;
    } catch {
      return null;
    }
  }
  function watchForUpdates() {
    if (!("serviceWorker" in navigator)) return;
    let controlled = Boolean(navigator.serviceWorker.controller);
    let lastCheck = 0;
    const check = () => {
      if (!navigator.onLine || Date.now() - lastCheck < CHECK_INTERVAL_MS) return;
      lastCheck = Date.now();
      updateWorker().catch(() => {
      });
    };
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!controlled) {
        controlled = true;
        return;
      }
      controllerVersion().then((version) => {
        if (version === null || isNewer(version, runningVersion())) showUpdateNotice(version);
      });
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") check();
    });
    navigator.serviceWorker.ready.then(check).catch(() => {
    });
  }

  // src/app/offline.ts
  var registerWorker = () => navigator.serviceWorker.register("sw.js", { updateViaCache: "none" });
  var isStringArray = (value) => Array.isArray(value) && value.every((item) => typeof item === "string");
  async function offlineStatus() {
    if (!location.protocol.startsWith("http")) return { kind: "file", files: 0, bytes: 0 };
    if (!("caches" in window) || !("serviceWorker" in navigator)) return { kind: "unsupported", files: 0, bytes: 0 };
    let files = 0;
    for (const name of (await caches.keys()).filter((key) => key.startsWith(OFFLINE_CACHE_PREFIX))) {
      files += (await (await caches.open(name)).keys()).length;
    }
    const estimate = await navigator.storage?.estimate?.().catch(() => null);
    return { kind: files ? "on" : "none", files, bytes: estimate?.usage ?? 0 };
  }
  async function refreshOffline(progress) {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration) registration.update().catch(() => {
    });
    else registerWorker().catch(() => {
    });
    const script = await (await fetch("sw.js", { cache: "reload" })).text();
    const cacheName = script.match(/const CACHE = '([^']+)'/)?.[1];
    const files = JSON.parse(script.match(/const FILES = (\[[\s\S]*?\]);/)?.[1] ?? "null");
    if (!cacheName || !isStringArray(files)) throw new Error("offline file list not found");
    const cache = await caches.open(cacheName);
    let done = 0;
    for (let start2 = 0; start2 < files.length; start2 += 8) {
      await Promise.all(files.slice(start2, start2 + 8).map(async (file) => {
        const response = await fetch(file, { cache: "reload" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        await cache.put(file, response);
        done += 1;
        progress(done, files.length);
      }));
    }
    const oldNames = (await caches.keys()).filter((key) => key.startsWith(OFFLINE_CACHE_PREFIX) && key !== cacheName);
    await Promise.all(oldNames.map((name) => caches.delete(name)));
  }
  function installOffline() {
    if (location.protocol.startsWith("http")) {
      const manifest = document.createElement("link");
      manifest.rel = "manifest";
      manifest.href = "manifest.webmanifest";
      document.head.appendChild(manifest);
    }
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      const firstInstall = !navigator.serviceWorker.controller;
      watchForUpdates();
      registerWorker().then((registration) => {
        const worker = registration.installing;
        if (!worker || !firstInstall) return;
        worker.addEventListener("statechange", () => {
          if (worker.state === "activated" && toastHidden()) toast(t("offlineReady"));
        });
      }).catch(() => {
      });
    }
  }

  // src/app/print-list.ts
  var printList = [];
  var printBooklets = [];
  var setPrintList = (ids) => {
    printList = ids;
  };
  var setPrintBooklets = (ids) => {
    printBooklets = ids;
  };
  function loadPrintList() {
    const storedList = store.get("printList", []);
    printList = Array.isArray(storedList) ? [...new Set(storedList.filter(isString))].filter((id) => pageById.has(id)) : [];
    const storedBooklets = store.get("printBooklets", []);
    printBooklets = Array.isArray(storedBooklets) ? storedBooklets.filter(isString).filter((id) => booklets.some((b) => b.id === id)) : [];
  }
  var savePrintList = () => {
    if (!printList.length) printBooklets = [];
    store.set("printList", printList.length ? printList : null);
    store.set("printBooklets", printBooklets.length ? printBooklets : null);
    byId("print-count", HTMLElement).textContent = String(printList.length);
  };
  function togglePrintList(id) {
    const index = printList.indexOf(id);
    if (index >= 0) {
      printList.splice(index, 1);
      toast(t("removed"));
    } else {
      printList.push(id);
      toast(t("added"));
    }
    savePrintList();
    return index < 0;
  }
  function addToPrintList(ids) {
    const added = ids.filter((id) => pageById.has(id) && !printList.includes(id));
    printList.push(...added);
    savePrintList();
    return added.length;
  }
  var bookletInList = (booklet) => bookletPages(booklet).every((id) => printList.includes(id));
  function addBookletToPrintList(booklet, ids = bookletPages(booklet)) {
    const added = addToPrintList(ids);
    if (added) {
      printBooklets = [...printBooklets.filter((id) => id !== booklet.id), booklet.id];
      savePrintList();
    }
    return added;
  }
  function printListBooklet() {
    for (const id of [...printBooklets].reverse()) {
      const booklet = booklets.find((b) => b.id === id);
      if (booklet && printList.some((pageInList) => booklet.pages.includes(pageInList))) return booklet;
    }
    return null;
  }
  var printListTitle = () => {
    const booklet = printListBooklet();
    return booklet ? bookletName(booklet) : "";
  };
  var printListCoverIds = () => printListBooklet()?.pages ?? [];
  var printListCoverTitle = () => settings.coverTitle.trim() || printListTitle();

  // src/app/printing.ts
  function printStyles(sheetSelector) {
    const paper = paperSize();
    return `@page { size: ${paper.css}; margin: 0; }
      html, body { margin: 0; padding: 0; height: 100%; background: #fff; }
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      ${sheetSelector} { height: calc(100% - 1mm); overflow: hidden; break-inside: avoid; break-after: page; page-break-after: always; }
      ${sheetSelector}:last-child { break-after: auto; page-break-after: auto; }
      ${sheetSelector} svg { display: block; width: 100%; height: 100%; }`;
  }
  function printSheets(svgStrings) {
    document.getElementById("print-frame")?.remove();
    const frame = document.createElement("iframe");
    frame.id = "print-frame";
    frame.title = t("print");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.style.cssText = "position: fixed; right: 0; bottom: 0; width: 0; height: 0; border: 0;";
    frame.addEventListener("load", () => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    }, { once: true });
    frame.srcdoc = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(t("brand"))}</title><style>${printStyles(".sheet")}</style></head><body>` + svgStrings.map((svg) => `<div class="sheet">${svg}</div>`).join("") + "</body></html>";
    document.body.appendChild(frame);
  }
  function installPrintShortcut() {
    window.addEventListener("beforeprint", () => {
      const sheetSvg = document.querySelector("#sheet > svg");
      if (!sheetSvg) return;
      let style = findById("print-style", HTMLStyleElement);
      if (!style) {
        style = document.createElement("style");
        style.id = "print-style";
        document.head.appendChild(style);
      }
      style.textContent = `@media print { ${printStyles("#print-root .print-sheet")} }`;
      printRoot.innerHTML = `<div class="print-sheet">${serialize(sheetSvg)}</div>`;
      document.documentElement.classList.add("printing-sheet");
    });
    window.addEventListener("afterprint", () => {
      printRoot.innerHTML = "";
      document.documentElement.classList.remove("printing-sheet");
    });
  }
  function svgToCanvas(svgText, dpi) {
    return new Promise((resolve, reject) => {
      const viewBox = svgText.match(/viewBox="([^"]+)"/)?.[1];
      if (viewBox === void 0) throw new Error("SVG has no viewBox");
      const sides = viewBox.split(/\s+/).map(Number);
      const width = Math.round((sides[2] ?? NaN) / 254 * dpi);
      const height = Math.round((sides[3] ?? NaN) / 254 * dpi);
      const image = new Image();
      const url = URL.createObjectURL(new Blob([svgText], { type: "image/svg+xml" }));
      image.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("No 2D canvas");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(image, 0, 0, width, height);
        URL.revokeObjectURL(url);
        resolve(canvas);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("SVG could not be rendered"));
      };
      image.src = url;
    });
  }
  async function svgToPng(svgText, dpi) {
    const canvas = await svgToCanvas(svgText, dpi);
    return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("PNG export failed")), "image/png"));
  }
  async function sheetsToPdf(svgStrings) {
    await loadScript("assets/pdf-vector.js");
    const pdf = window.BCB_PDF;
    if (!pdf) throw new Error("pdf-vector.js is not loaded");
    const paper = paperSize();
    return pdf.sheetsToPdf(svgStrings, { widthMm: paper.w / 10, heightMm: paper.h / 10 });
  }
  async function downloadPdf(svgStrings, filename) {
    toast(t("makingPdf"));
    try {
      download(await sheetsToPdf(svgStrings), filename);
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error));
    }
  }
  var isSafari = /^((?!chrome|chromium|crios|fxios|edg|android).)*safari/i.test(navigator.userAgent);
  var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  function printButtonsMarkup(printAction, pdfAction, printLabel, pdfLabel, names = null) {
    const name = (i) => names ? ` aria-label="${esc(names[i])}"` : "";
    const print = `<button type="button" class="btn ${isIOS ? "btn-ghost" : "btn-big"}" data-action="${printAction}"${name(0)}>${ICONS.print}${printLabel}</button>`;
    const pdf = `<button type="button" class="btn ${isIOS ? "btn-big" : "btn-ghost"}" data-action="${pdfAction}"${name(1)}>${ICONS.download}${pdfLabel}</button>`;
    return isIOS ? pdf + print : print + pdf;
  }
  function printTipMarkup() {
    if (isIOS) return `<p class="hint print-tip ios-tip">${ICONS.download}<span>${esc(t("iosTip"))}</span></p>`;
    if (isSafari) return `<details class="safari-hint"><summary>${esc(t("safariSmall"))}</summary><p>${esc(t("safariHint"))}</p></details>`;
    return "";
  }

  // src/app/about.ts
  var OFFLINE_ZIP_URL = "https://github.com/nambtit/betomau/archive/refs/heads/main.zip";
  var ABOUT = {
    vi: [
      ["Bé Tô Màu là gì?", "Bộ tranh tô màu miễn phí cho bé 2-4 tuổi, vẽ mới hoàn toàn, nét to và đơn giản. Có tranh con vật, trái cây, xe cộ, chữ cái, số đếm, tập tô và sách theo chủ đề, bằng tiếng Việt và tiếng Anh."],
      ["Riêng tư", "Trang web không thu thập dữ liệu, không quảng cáo, không theo dõi. Mọi thứ chạy ngay trên máy của bạn: in, tạo PDF, tô màu và cả việc biến ảnh thành tranh. Ảnh không bao giờ được gửi đi."],
      ["Dùng không cần mạng", 'Sau lần mở đầu tiên, trang tự lưu để dùng không cần mạng; trên điện thoại có thể "Thêm vào màn hình chính". Bạn cũng có thể tải bản ZIP, giải nén và mở tệp index.html, ví dụ để chép vào USB cho lớp học.'],
      ["Giấy phép", 'Tranh vẽ: Creative Commons Ghi công 4.0 (CC BY 4.0), được dùng, in, chia sẻ và chỉnh sửa tự do, kể cả cho lớp học và trường, miễn là ghi nguồn "Bé Tô Màu". Mã nguồn: giấy phép MIT. Phông chữ Baloo 2: SIL Open Font License. Thư viện opentype.js và three.js (hình 3D): MIT.']
    ],
    en: [
      ["What is Bé Tô Màu?", "Free coloring pages for kids aged 2-4, all newly drawn with bold, simple lines: animals, fruit, vehicles, letters, numbers, tracing worksheets and themed books, in Vietnamese and English."],
      ["Privacy", "No data collection, no ads, no tracking. Everything runs on your own device: printing, PDFs, coloring and even turning photos into pages. Photos are never uploaded."],
      ["Works offline", 'After the first visit the site saves itself for offline use; on phones you can "Add to Home Screen". You can also download the ZIP, unzip it and open index.html, for example from a USB stick in a classroom.'],
      ["Licenses", 'Drawings: Creative Commons Attribution 4.0 (CC BY 4.0), free to use, print, share and adapt, including in classrooms and schools, with credit to "Bé Tô Màu". Code: MIT License. Baloo 2 font: SIL Open Font License. opentype.js and three.js (3D models): MIT.']
    ]
  };
  function renderAbout() {
    document.title = `${t("about")} - ${t("brand")}`;
    app.innerHTML = `
      <div class="section-head"><h2>${esc(t("about"))}</h2><a class="btn btn-ghost" href="#/">${ICONS.left}${esc(t("back"))}</a></div>
      <div class="about">${ABOUT[lang].map(([heading, text]) => `<section class="box"><h3>${esc(heading)}</h3><p>${esc(text)}</p></section>`).join("")}
        <p><a class="btn btn-blue" href="${OFFLINE_ZIP_URL}">${ICONS.download}${esc(t("offlineZip"))}</a>
        <a class="btn btn-ghost" href="https://github.com/nambtit/betomau">GitHub</a></p>
      </div>`;
  }

  // src/app/cards.ts
  var addButtonLabel = (page, on) => t(on ? "removeNamed" : "addNamed", { name: nameOf(page) });
  function cardMarkup(page) {
    const id = pageId(page);
    const on = printList.includes(id);
    const label = addButtonLabel(page, on);
    return `<div class="card">
      <span class="level level-${page.l}">${esc(t(`badge${page.l}`))}</span>
      <a class="thumb" href="#/p/${esc(id)}"><img src="${esc(pageUrl(page))}" alt="${esc(nameOf(page))}" loading="lazy" decoding="async"></a>
      <div class="meta">
        <span class="name">${esc(nameOf(page))}<small>${esc(otherName(page))}</small></span>
        <button type="button" class="add${on ? " on" : ""}" data-add="${esc(id)}" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${on}">${on ? ICONS.check : ICONS.plus}</button>
      </div>
    </div>`;
  }
  function bindAddButtons(root) {
    queryAll(root, "[data-add]", HTMLElement).forEach((button) => button.addEventListener("click", () => {
      const id = button.dataset.add ?? "";
      const page = pageById.get(id);
      const on = togglePrintList(id);
      button.classList.toggle("on", on);
      button.innerHTML = on ? ICONS.check : ICONS.plus;
      if (!page) return;
      const label = addButtonLabel(page, on);
      button.title = label;
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", String(on));
    }));
  }

  // src/app/booklets.ts
  function bindBookletButtons(root) {
    queryAll(root, "[data-booklet-add]", HTMLElement).forEach((button) => button.addEventListener("click", () => {
      const booklet = booklets.find((b) => b.id === button.dataset.bookletAdd);
      if (!booklet) return;
      if (bookletInList(booklet)) {
        toast(t("bookletAlready"));
        return;
      }
      toast(t("bookletAdded", { n: addBookletToPrintList(booklet) }));
      button.outerHTML = bookletAddButtonMarkup(booklet);
      query(root, `[data-booklet-add="${booklet.id}"]`, HTMLElement).addEventListener("click", () => toast(t("bookletAlready")));
      query(root, `[data-booklet-add="${booklet.id}"]`, HTMLElement).focus();
    }));
    queryAll(root, "[data-booklet-pdf]", HTMLElement).forEach((button) => button.addEventListener("click", async () => {
      const booklet = booklets.find((b) => b.id === button.dataset.bookletPdf);
      if (!booklet) return;
      const name = bookletName(booklet);
      downloadPdf(await bookletSheets(bookletPages(booklet), name), `${fileName(name)}.pdf`);
    }));
  }
  function bookletAddButtonMarkup(booklet) {
    const name = bookletName(booklet);
    return bookletInList(booklet) ? `<button type="button" class="btn btn-green" data-booklet-add="${esc(booklet.id)}" aria-pressed="true">${ICONS.check}${esc(t("bookletIn", { n: bookletPages(booklet).length }))}</button>` : `<button type="button" class="btn btn-ghost" data-booklet-add="${esc(booklet.id)}" aria-pressed="false" aria-label="${esc(t("addBookletNamed", { name }))}">${ICONS.plus}${esc(t("addBooklet"))}</button>`;
  }
  function bookletCardMarkup(booklet) {
    const previews = booklet.pages.slice(0, 4).map((id) => pageById.get(id)).filter(isDefined);
    const name = bookletName(booklet);
    return `<div class="booklet-card">
      <a class="booklet-open" href="#/b/${esc(booklet.id)}" aria-label="${esc(t("openBooklet", { name }))}">
        <span class="booklet-previews">${previews.map((page) => `<img src="${esc(pageUrl(page))}" alt="" loading="lazy">`).join("")}</span>
        <strong>${esc(name)}</strong>
        <small>${esc(t("pagesCount", { n: bookletPages(booklet).length }))}</small>
      </a>
      <div class="row">
        ${bookletAddButtonMarkup(booklet)}
        <button type="button" class="btn btn-blue" data-booklet-pdf="${esc(booklet.id)}" title="${esc(t("downloadPdf"))}" aria-label="${esc(`${t("downloadPdf")}: ${name}`)}">${ICONS.download}PDF</button>
      </div>
    </div>`;
  }
  function relatedPages(booklet, limit = 12) {
    const inBooklet = new Set(booklet.pages);
    const topicIds = [...new Set(booklet.pages.map((id) => id.split("/")[0]))];
    const byTopic = topicIds.map((topicId) => pages.filter((page) => page.c === topicId && !inBooklet.has(pageId(page)) && isPicturePage(page)));
    const related = [];
    for (let round = 0; related.length < limit && byTopic.some((list) => list.length > round); round++) {
      for (const list of byTopic) {
        const page = list[round];
        if (page && related.length < limit) related.push(page);
      }
    }
    return related;
  }
  function renderBooklet(id) {
    const booklet = booklets.find((b) => b.id === id);
    if (!booklet) {
      go("#/");
      return;
    }
    const name = bookletName(booklet);
    document.title = `${name} - ${t("brand")}`;
    const list = bookletPages(booklet).map((pageIdText) => pageById.get(pageIdText)).filter(isDefined);
    const related = relatedPages(booklet);
    const picked = /* @__PURE__ */ new Set();
    app.innerHTML = `
      <div class="topic-head">
        <a class="btn btn-ghost" href="#/booklets">${ICONS.left}${esc(t("back"))}</a>
        <h1 id="booklet-title" tabindex="-1">${esc(name)} <small>${esc(t("pagesCount", { n: list.length }))}</small></h1>
      </div>
      <div class="booklet-actions">
        <button type="button" class="btn btn-ghost" data-action="pick-all" aria-pressed="false">${ICONS.check}<span>${esc(t("selectAll"))}</span></button>
        <button type="button" class="btn btn-green" data-action="add-picked">${ICONS.plus}<span>${esc(t("addSelected", { n: 0 }))}</span></button>
        <button type="button" class="btn btn-ghost" data-action="add-all">${ICONS.plus}<span>${esc(t("addAll", { n: list.length }))}</span></button>
        <button type="button" class="btn btn-blue" data-action="booklet-pdf">${ICONS.download}<span>${esc(t("pdfShort"))}</span></button>
      </div>
      <ul class="grid pick-grid">${list.map((page) => {
      const pageIdText = pageId(page);
      return `<li class="card pick-card${printList.includes(pageIdText) ? " in-list" : ""}" data-page-card="${esc(pageIdText)}">
          <label class="pick"><input type="checkbox" data-pick="${esc(pageIdText)}"><span class="visually-hidden">${esc(t("selectPage", { name: nameOf(page) }))}</span></label>
          <span class="in-list-badge" title="${esc(t("inListBadge"))}">${ICONS.check}<span class="visually-hidden">${esc(t("inListBadge"))}</span></span>
          <a class="thumb" href="#/p/${esc(pageIdText)}"><img src="${esc(pageUrl(page))}" alt="${esc(nameOf(page))}" loading="lazy" decoding="async"></a>
          <div class="meta"><span class="name">${esc(nameOf(page))}<small>${esc(otherName(page))}</small></span></div>
        </li>`;
    }).join("")}</ul>
      ${related.length ? `<div class="section-head"><h2>${esc(t("related"))}</h2></div><div class="grid related">${related.map(cardMarkup).join("")}</div>` : ""}`;
    const addPicked = query(app, '[data-action="add-picked"]', HTMLElement);
    const pickAll = query(app, '[data-action="pick-all"]', HTMLElement);
    const showPicked = () => {
      query(addPicked, "span", HTMLElement).textContent = t("addSelected", { n: picked.size });
      const all = picked.size === list.length;
      query(pickAll, "span", HTMLElement).textContent = t(all ? "selectNone" : "selectAll");
      pickAll.setAttribute("aria-pressed", String(all));
      queryAll(app, "[data-pick]", HTMLInputElement).forEach((box) => {
        box.checked = picked.has(box.dataset.pick ?? "");
        box.closest(".pick-card")?.classList.toggle("picked", box.checked);
      });
    };
    const markInList = () => queryAll(app, "[data-page-card]", HTMLElement).forEach((card) => card.classList.toggle("in-list", printList.includes(card.dataset.pageCard ?? "")));
    queryAll(app, "[data-pick]", HTMLInputElement).forEach((box) => box.addEventListener("change", () => {
      if (box.checked) picked.add(box.dataset.pick ?? "");
      else picked.delete(box.dataset.pick ?? "");
      showPicked();
    }));
    pickAll.addEventListener("click", () => {
      if (picked.size === list.length) picked.clear();
      else list.forEach((page) => picked.add(pageId(page)));
      showPicked();
    });
    addPicked.addEventListener("click", () => {
      if (!picked.size) {
        toast(t("noneSelected"));
        return;
      }
      const ids = list.map(pageId).filter((pageIdText) => picked.has(pageIdText));
      toast(t("addedN", { n: addBookletToPrintList(booklet, ids) }));
      picked.clear();
      showPicked();
      markInList();
    });
    query(app, '[data-action="add-all"]', HTMLElement).addEventListener("click", () => {
      toast(bookletInList(booklet) ? t("bookletAlready") : t("bookletAdded", { n: addBookletToPrintList(booklet) }));
      markInList();
    });
    query(app, '[data-action="booklet-pdf"]', HTMLElement).addEventListener("click", async () => {
      downloadPdf(await bookletSheets(bookletPages(booklet), name), `${fileName(name)}.pdf`);
    });
    bindAddButtons(app);
  }

  // src/three-d/catalog.ts
  var modelEntries = [
    { id: "cow", vi: "Con bò", en: "Cow" },
    { id: "cat", vi: "Con mèo", en: "Cat" },
    { id: "house", vi: "Ngôi nhà", en: "House" },
    { id: "car", vi: "Xe ô tô", en: "Car" }
  ];
  var modelEntryById = (id) => modelEntries.find((modelEntry) => modelEntry.id === id);
  var modelThumbUrl = (id) => `assets/three-d/${id}.png`;

  // src/app/search.ts
  var normalize = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\u0111/g, "d");
  var SYNONYMS = [
    { words: ["heo", "lợn"], not: ["cá heo"] },
    { words: ["trái", "quả"], not: ["bên trái", "trái tim"] },
    { words: ["áo thun", "áo phông"] },
    { words: ["dù", "ô"], not: ["ô tô", "ô vuông", "ô cửa"] },
    { words: ["bắp", "ngô"], not: ["bắp cải", "bí ngô"] },
    { words: ["thơm", "dứa", "khóm"] },
    { words: ["muỗng", "thìa"] },
    { words: ["chén", "bát"] },
    { words: ["ly", "cốc"] },
    { words: ["nón", "mũ"] },
    { words: ["vớ", "tất"] },
    { words: ["mền", "chăn"] },
    { words: ["cọp", "hổ"] },
    { words: ["banh", "bóng"], not: ["bóng bay", "bóng đèn", "bóng râm"] },
    { words: ["xe hơi", "ô tô"] },
    { words: ["ghe", "thuyền"] },
    { words: ["đậu phộng", "lạc"] },
    { words: ["kiếng", "kính"] },
    { words: ["bông", "hoa"] }
  ];
  function synonymsOf(text) {
    const extra = [];
    for (const { words, not = [] } of SYNONYMS) {
      let rest = ` ${text.replace(/[^\p{L}\p{N}]+/gu, " ")} `;
      for (const compound of not) rest = rest.split(` ${compound} `).join(" ");
      if (words.some((word) => rest.includes(` ${word} `))) extra.push(...words);
    }
    return extra.join(" ");
  }
  var CLASSIFIERS = /* @__PURE__ */ new Set(["con", "qua", "trai", "cai", "chiec", "cay", "chu", "so", "hinh", "bong"]);
  var searchWords = (text) => ` ${normalize(text).replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
  function headWord(name, language) {
    const words = searchWords(name).trim().split(" ").filter(Boolean);
    if (language === "en") return words[words.length - 1] ?? "";
    const first = words.findIndex((word, i) => !CLASSIFIERS.has(word) || i === words.length - 1);
    return words[Math.max(0, first)] ?? "";
  }
  var isText2 = (value) => Boolean(value);
  function searchEntry(names, tags) {
    const nameText = names.filter(isText2).join(" ").toLowerCase();
    const tagText = tags.filter(isText2).join(" ").toLowerCase();
    return {
      phrases: names.filter(isText2).map(searchWords),
      names: searchWords(`${nameText} ${synonymsOf(nameText)}`),
      heads: [...(names[0] ?? "").split(/\s+-\s+/).map((part) => headWord(part, "vi")), ...(names[1] ?? "").split(/\s+-\s+/).map((part) => headWord(part, "en"))].filter(Boolean),
      tags: searchWords(`${tagText} ${synonymsOf(tagText)}`)
    };
  }
  function matchLevel(text, word) {
    if (text.includes(` ${word} `)) return 3;
    if (word.length < 2) return 0;
    if (text.includes(` ${word}`)) return 2;
    return text.includes(word) ? 1 : 0;
  }
  var queryWords = (query2) => searchWords(query2).trim().split(" ").filter(Boolean);
  function searchScore(entry, words, minLevel = 1) {
    let score = 0;
    for (const word of words) {
      const name = matchLevel(entry.names, word);
      const tag = matchLevel(entry.tags, word);
      if (Math.max(name, tag) < minLevel) return 0;
      score += name >= minLevel ? 10 * name : tag;
    }
    if (words.some((word) => entry.heads.includes(word))) score += 5;
    if (words.length > 1 && entry.phrases.some((phrase) => phrase.includes(` ${words.join(" ")} `))) score += 10;
    return score;
  }
  var bookletsByPage = /* @__PURE__ */ new Map();
  for (const booklet of booklets) {
    for (const id of booklet.pages) bookletsByPage.set(id, [...bookletsByPage.get(id) ?? [], booklet]);
  }
  var pageEntry = (page) => {
    const category = categoryById.get(page.c);
    const inBooklets = bookletsByPage.get(pageId(page)) ?? [];
    return searchEntry(
      [page.vi, page.en, page.s.replace(/-/g, " ")],
      [category?.vi, category?.en, ...category?.k ?? [], ...inBooklets.flatMap((booklet) => [booklet.vi, booklet.en, ...booklet.k ?? []]), ...page.k ?? []]
    );
  };
  var searchIndex = new Map(pages.map((page) => [page, pageEntry(page)]));
  var categoryEntries = new Map(categories.map((category) => [category, searchEntry([category.vi, category.en], category.k ?? [])]));
  var bookletEntries = new Map(booklets.map((booklet) => [booklet, searchEntry([booklet.vi, booklet.en], booklet.k ?? [])]));

  // src/app/gallery.ts
  var GALLERY_LEVELS = [0, 1, 2, 3];
  var isGalleryLevel = (value) => GALLERY_LEVELS.some((level) => level === value);
  var scoreOf = (entry, words, minLevel) => entry ? searchScore(entry, words, minLevel) : 0;
  var PAGE_SIZE = 120;
  var storedLevel = session.get("level", 0);
  var galleryState = { q: String(session.get("q", "")), level: isGalleryLevel(storedLevel) ? storedLevel : 0, limit: PAGE_SIZE };
  var saveGalleryState = () => {
    session.set("q", galleryState.q.trim() ? galleryState.q : null);
    session.set("level", galleryState.level || null);
  };
  function randomPictureId(exceptId) {
    const candidates = pages.filter((page2) => isPicturePage(page2) && pageId(page2) !== exceptId && (!galleryState.level || page2.l === galleryState.level));
    if (!candidates.length) return null;
    const page = candidates[Math.floor(Math.random() * candidates.length)];
    return page ? pageId(page) : null;
  }
  function openRandomPicture(exceptId) {
    const id = randomPictureId(exceptId);
    if (!id) return;
    session.set("random", id);
    go(`#/p/${id}`);
  }
  function filteredPages(categoryId) {
    const words = queryWords(galleryState.q);
    const candidates = pages.filter((page) => (!categoryId || page.c === categoryId) && (!galleryState.level || page.l === galleryState.level));
    if (!words.length) return candidates;
    const best = matchingCollections(1)[0];
    const inBest = (page) => best?.kind === "booklet" ? best.item.pages.includes(pageId(page)) : best?.item.id === page.c;
    return candidates.map((page, index) => {
      const score = scoreOf(searchIndex.get(page), words);
      return { page, index, score: score && inBest(page) ? score + 2 : score };
    }).filter((result) => result.score > 0).sort((a, b) => b.score - a.score || a.index - b.index).map((result) => result.page);
  }
  function matchingCollections(limit = 6) {
    const words = queryWords(galleryState.q);
    if (!words.length) return [];
    const results = [
      ...booklets.map((item, index) => ({ collection: { kind: "booklet", item }, index, score: scoreOf(bookletEntries.get(item), words, 2) })),
      ...categories.filter((item) => categoryEntries.has(item)).map((item, index) => ({ collection: { kind: "topic", item }, index: 1e3 + index, score: scoreOf(categoryEntries.get(item), words, 2) }))
    ];
    return results.filter((result) => result.score > 0).sort((a, b) => b.score - a.score || a.index - b.index).slice(0, limit).map((result) => result.collection);
  }
  function collectionCardMarkup(collection) {
    const { kind, item } = collection;
    const isBooklet = kind === "booklet";
    const previewIds = collection.kind === "booklet" ? collection.item.pages : [`${collection.item.id}/${collection.item.cover}`];
    const previewPages = previewIds.slice(0, isBooklet ? 2 : 1).map((id) => pageById.get(id)).filter(isDefined);
    const name = collection.kind === "booklet" ? bookletName(collection.item) : categoryName(collection.item);
    const count = collection.kind === "booklet" ? bookletPages(collection.item).length : collection.item.count;
    return `<a class="match-card" href="#/${isBooklet ? "b" : "c"}/${esc(item.id)}" data-match="${kind}:${esc(item.id)}">
      <span class="match-previews">${previewPages.map((page) => `<img src="${esc(pageUrl(page))}" alt="" loading="lazy">`).join("")}</span>
      <span class="match-text"><small>${esc(t(isBooklet ? "bookletKind" : "topicKind"))}</small><strong>${esc(name)}</strong><small>${esc(t("pagesCount", { n: count }))}</small></span>
    </a>`;
  }
  function emptySearchMarkup() {
    const suggestions = t("searchSuggestions").split("|");
    const topicLinks = categories.filter((category) => category.id !== MY_CATEGORY).slice(0, 12).map((c) => `<a class="chip" href="#/c/${c.id}">${esc(categoryName(c))}</a>`).join("");
    return `<div class="empty-search">
      <p class="empty">${esc(t("searchEmpty", { q: galleryState.q.trim() }))} ${esc(t("searchTry"))} ${suggestions.map((text) => `<button type="button" class="link-button" data-suggest="${esc(text)}">${esc(text)}</button>`).join(", ")}...</p>
      <div class="chips">${topicLinks}</div>
    </div>`;
  }
  function renderHome(categoryId, focusTarget) {
    const category = categoryId ? categoryById.get(categoryId) : null;
    if (categoryId && !category) {
      go("#/");
      return;
    }
    const searching = galleryState.q.trim() !== "";
    const list = filteredPages(categoryId);
    const shown = list.slice(0, galleryState.limit);
    const collections = category ? [] : matchingCollections();
    const levels = GALLERY_LEVELS.map((level) => `<button type="button" class="chip${galleryState.level === level ? " active" : ""}" data-level="${level}" aria-pressed="${galleryState.level === level}">${esc(level ? t(`level${level}`) : t("allAges"))}</button>`).join("");
    const categoryChips = categories.map((c) => `<a class="chip${c.id === categoryId ? " active" : ""}" href="#/c/${c.id}"${c.id === categoryId ? ' aria-current="page"' : ""}>${esc(categoryName(c))} <small>${c.count}</small></a>`).join("");
    const categoryCards = categories.map((c) => {
      const cover = pageById.get(`${c.id}/${c.cover}`) ?? pages.find((page) => page.c === c.id);
      return `<a class="category-card" href="#/c/${c.id}"><img src="${esc(cover ? pageUrl(cover) : "")}" alt="" loading="lazy"><strong>${esc(categoryName(c))}</strong><small>${esc(t("pagesCount", { n: c.count }))}</small></a>`;
    }).join("");
    if (category) document.title = `${categoryName(category)} - ${t("brand")}`;
    app.innerHTML = `
      ${category ? `<div class="topic-head">
        <a class="btn btn-ghost" href="#/">${ICONS.left}${esc(t("back"))}</a>
        <h1 id="topic-title" tabindex="-1">${esc(categoryName(category))} <small>${esc(t("pagesCount", { n: category.count }))}</small></h1>
        <button type="button" class="btn btn-green" data-action="add-category">${ICONS.plus}${esc(t("addCategory"))}</button>
      </div>
      <nav class="chips topic-chips" aria-label="${esc(t("topics"))}">${categoryChips}</nav>` : `<section class="hero">
        <div><h1>${esc(t("heroTitle"))}</h1><p>${esc(t("heroText", { n: pages.length }))}</p></div>
        <div class="hero-actions">
          <button type="button" class="btn btn-big" data-action="random">${ICONS.dice}${esc(t("random"))}</button>
        </div>
      </section>`}
      <div class="filters">
        <label class="search" for="search">${ICONS.search}<span class="search-label">${esc(t("searchLabel"))}</span><input type="search" id="search" value="${esc(galleryState.q)}" placeholder="${esc(t("search"))}" autocomplete="off"></label>
        <div class="chips" role="group" aria-label="${esc(t("allAges"))}">${levels}</div>
      </div>
      ${collections.length ? `<section class="matches" aria-labelledby="matches-title"><h2 id="matches-title" class="sub-title">${esc(t("matches"))}</h2><div class="match-cards">${collections.map(collectionCardMarkup).join("")}</div></section>` : ""}
      ${!category && !searching ? `<div class="section-head"><h2>${esc(t("topics"))}</h2><a class="beta-link" href="#/photo">${ICONS.camera}${esc(t("makeFromPhoto"))} <span class="beta">${esc(t("beta"))}</span></a></div><div class="categories">${categoryCards}</div>
      <a class="three-d-card" href="#/3d">
        <span class="three-d-previews">${modelEntries.map((modelEntry) => `<img src="${esc(modelThumbUrl(modelEntry.id))}" alt="" width="360" height="360" loading="lazy">`).join("")}</span>
        <span class="three-d-text"><strong>${ICONS.cube}${esc(t("threeD"))}</strong><small>${esc(t("threeDCard"))}</small></span>
      </a>` : ""}
      ${!category && !searching && booklets.length ? `<div class="section-head" id="booklets"><h2>${esc(t("booklets"))}</h2></div><div class="booklets">${booklets.map(bookletCardMarkup).join("")}</div>` : ""}
      ${!category || searching ? `<div class="section-head" id="results">
        <h2>${esc(searching ? t("results") : t("allPages"))} <small style="font-size:16px;color:var(--muted)">${esc(t("pagesCount", { n: list.length }))}</small></h2>
      </div>` : ""}
      ${shown.length ? `<div class="grid">${shown.map(cardMarkup).join("")}</div>` : searching && !collections.length ? emptySearchMarkup() : `<p class="empty">${esc(t("noResults"))}</p>`}
      ${list.length > shown.length ? `<div class="more"><button type="button" class="btn btn-ghost btn-big" data-action="more">${esc(t("showMore"))} (${list.length - shown.length})</button></div>` : ""}
    `;
    if (searching || galleryState.level) announce(t("resultsCount", { n: list.length }));
    const chipRow = find(app, ".topic-chips", HTMLElement);
    const activeChip = chipRow ? find(chipRow, ".active", HTMLElement) : null;
    if (chipRow && activeChip && chipRow.scrollWidth > chipRow.clientWidth) {
      chipRow.scrollLeft = activeChip.offsetLeft - chipRow.offsetLeft - (chipRow.clientWidth - activeChip.offsetWidth) / 2;
    }
    const search = byId("search", HTMLInputElement);
    let timer;
    search.addEventListener("input", () => {
      galleryState.q = search.value;
      galleryState.limit = PAGE_SIZE;
      saveGalleryState();
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (search.isConnected) renderHome(categoryId, "#search");
      }, 180);
    });
    queryAll(app, "[data-suggest]", HTMLElement).forEach((button) => button.addEventListener("click", () => {
      galleryState.q = button.dataset.suggest ?? "";
      galleryState.limit = PAGE_SIZE;
      saveGalleryState();
      renderHome(categoryId, "#search");
    }));
    queryAll(app, "[data-level]", HTMLElement).forEach((button) => button.addEventListener("click", () => {
      const level = Number(button.dataset.level);
      galleryState.level = isGalleryLevel(level) ? level : 0;
      galleryState.limit = PAGE_SIZE;
      saveGalleryState();
      renderHome(categoryId, `[data-level="${button.dataset.level}"]`);
    }));
    app.querySelector('[data-action="more"]')?.addEventListener("click", () => {
      galleryState.limit += PAGE_SIZE;
      const y = window.scrollY;
      renderHome(categoryId);
      window.scrollTo(0, y);
    });
    app.querySelector('[data-action="random"]')?.addEventListener("click", () => openRandomPicture(null));
    app.querySelector('[data-action="add-category"]')?.addEventListener("click", () => {
      toast(t("addedN", { n: addToPrintList(list.map(pageId)) }));
    });
    bindBookletButtons(app);
    bindAddButtons(app);
    if (focusTarget) {
      const element = app.querySelector(focusTarget);
      if (element instanceof HTMLElement) element.focus({ preventScroll: true });
      if (element instanceof HTMLInputElement) element.setSelectionRange(element.value.length, element.value.length);
      if (focusTarget === "#search" && searching && narrowQuery.matches) query(app, ".filters", HTMLElement).scrollIntoView({ block: "start" });
    }
  }

  // src/app/speech.ts
  var speechSupported = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  function loadVoices() {
    const voices = speechSynthesis.getVoices();
    if (voices.length) return Promise.resolve(voices);
    return new Promise((resolve) => {
      const done = () => resolve(speechSynthesis.getVoices());
      speechSynthesis.addEventListener("voiceschanged", done, { once: true });
      setTimeout(done, 1500);
    });
  }
  async function speakName(page) {
    if (!speechSupported) return;
    const mode = settings.labelLang === "auto" ? lang : settings.labelLang;
    const parts = mode === "both" ? [["vi", page.vi], ["en", page.en]] : [[mode, nameOf(page, mode)]];
    const voices = await loadVoices();
    speechSynthesis.cancel();
    for (const [language, text] of parts) {
      const voice = voices.find((v) => v.lang.toLowerCase().replace("_", "-").startsWith(language));
      if (!voice) {
        toast(t("noVoice", { language: language === "vi" ? t("langVi") : t("langEn") }));
        continue;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 0.85;
      speechSynthesis.speak(utterance);
    }
  }

  // src/app/kid-mode.ts
  var KID_HOLD_MS = 2e3;
  var KID_ZOOM_MAX = 3;
  var KID_ZOOM_STEP = 1.25;
  function openKidShell(options) {
    if (!KID_PALETTE.includes(activeColor)) setActiveColor(KID_PALETTE[0] ?? activeColor);
    const showTip = store.get("kidTip", false) !== true;
    const overlay = document.createElement("div");
    overlay.className = "kid-mode";
    overlay.tabIndex = -1;
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", t("kidMode"));
    overlay.innerHTML = `
      <div class="kid-stage"></div>
      <div class="kid-bar">
        <div class="kid-palette" role="group" aria-label="${esc(t("colorOnScreen"))}">${paletteMarkup(KID_PALETTE)}</div>
        <div class="kid-actions">
          <button type="button" data-kid="undo" title="${esc(t("undo"))}" aria-label="${esc(t("undo"))}">${ICONS.undo}</button>
          <button type="button" data-kid="redo" title="${esc(t("redo"))}" aria-label="${esc(t("redo"))}">${ICONS.redo}</button>
          ${options.speak ? `<button type="button" data-kid="speak" title="${esc(t("speak"))}" aria-label="${esc(t("speak"))}">${ICONS.speaker}</button>` : ""}
          ${options.tools.length ? `<div class="kid-tools">${options.tools.map((tool) => `<button type="button" data-kid-tool="${esc(tool.name)}" title="${esc(tool.label)}" aria-label="${esc(tool.label)}">${tool.icon}</button>`).join("")}</div>` : ""}
        </div>
      </div>
      ${showTip ? `<div class="kid-tip"><p>${esc(t("kidTip"))}</p><button type="button" class="btn btn-ghost" data-kid="tip-ok">${esc(t("kidTipOk"))}</button></div>` : ""}
      <button type="button" class="kid-exit" aria-label="${esc(t("kidExit"))}" title="${esc(t("kidExit"))}">${ICONS.close}</button>
      <p class="kid-exit-hint" hidden>${esc(t("kidExit"))}</p>
      <div class="kid-gate" role="alertdialog" aria-modal="true" aria-labelledby="kid-gate-title" hidden></div>`;
    const stage = query(overlay, ".kid-stage", HTMLElement);
    stage.append(options.content);
    document.body.appendChild(overlay);
    document.body.classList.add("kid-open");
    const pageParts = queryAll(document, "body > header, body > main, body > footer", HTMLElement);
    pageParts.forEach((element) => {
      element.inert = true;
    });
    overlay.requestFullscreen?.().catch(() => {
    });
    overlay.focus();
    const exit = query(overlay, ".kid-exit", HTMLElement);
    const hint = query(overlay, ".kid-exit-hint", HTMLElement);
    const gate = query(overlay, ".kid-gate", HTMLElement);
    const layout = () => {
      const padding = 24;
      const size = Math.max(100, Math.min(stage.clientWidth - padding, stage.clientHeight - padding));
      options.content.style.width = `${size}px`;
      options.content.style.height = `${size}px`;
    };
    layout();
    window.addEventListener("resize", layout);
    window.history.pushState({ kidMode: true }, "");
    let hintTimer;
    const showHint = () => {
      hint.hidden = false;
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => {
        hint.hidden = true;
      }, 3500);
    };
    const onPopState = () => {
      window.history.pushState({ kidMode: true }, "");
      showHint();
    };
    window.addEventListener("popstate", onPopState);
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      clearTimeout(hintTimer);
      window.removeEventListener("resize", layout);
      window.removeEventListener("popstate", onPopState);
      document.removeEventListener("keydown", onKey);
      const historyState = window.history.state;
      if (isRecord(historyState) && historyState.kidMode) window.history.back();
      const leftFullscreen = document.fullscreenElement ? document.exitFullscreen().catch(() => {
      }) : Promise.resolve();
      options.onLeave();
      overlay.remove();
      pageParts.forEach((element) => {
        element.inert = false;
      });
      document.body.classList.remove("kid-open");
      leftFullscreen.then(() => requestAnimationFrame(() => options.onClosed()));
    };
    const closeGate = () => {
      gate.hidden = true;
      gate.innerHTML = "";
      overlay.focus();
    };
    const openGate = () => {
      cancelHold();
      hint.hidden = true;
      const numbers = [];
      while (numbers.length < 3) {
        const n = 1 + Math.floor(Math.random() * 9);
        if (!numbers.includes(n)) numbers.push(n);
      }
      const target = numbers[Math.floor(Math.random() * 3)] ?? 0;
      gate.innerHTML = `<div class="kid-gate-box">
          <p id="kid-gate-title">${esc(t("kidGate", { n: target }))}</p>
          <div class="kid-gate-numbers">${numbers.map((n) => `<button type="button" data-gate="${n}">${n}</button>`).join("")}</div>
          <button type="button" class="btn btn-ghost" data-gate="cancel">${esc(t("kidGateCancel"))}</button>
        </div>`;
      gate.hidden = false;
      queryAll(gate, "[data-gate]", HTMLElement).forEach((button) => button.addEventListener("click", () => {
        if (button.dataset.gate === String(target)) close();
        else closeGate();
      }));
      query(gate, "[data-gate]", HTMLElement).focus();
    };
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (gate.hidden) openGate();
      else closeGate();
    };
    document.addEventListener("keydown", onKey);
    overlay.addEventListener("contextmenu", (event) => event.preventDefault());
    bindPalette(query(overlay, ".kid-palette", HTMLElement));
    const actions = {
      undo: options.undo,
      redo: options.redo,
      speak: () => options.speak?.(),
      "tip-ok": () => {
        store.set("kidTip", true);
        overlay.querySelector(".kid-tip")?.remove();
        overlay.focus();
      }
    };
    queryAll(overlay, "[data-kid]", HTMLElement).forEach((button) => button.addEventListener("click", () => actions[button.dataset.kid ?? ""]?.()));
    queryAll(overlay, "[data-kid-tool]", HTMLElement).forEach((button) => button.addEventListener("click", () => options.tools.find((tool) => tool.name === button.dataset.kidTool)?.run()));
    let holdTimer;
    const cancelHold = () => {
      clearTimeout(holdTimer);
      holdTimer = void 0;
      exit.classList.remove("holding");
    };
    exit.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      exit.classList.add("holding");
      clearTimeout(holdTimer);
      holdTimer = setTimeout(openGate, KID_HOLD_MS);
    });
    const release = () => {
      if (holdTimer === void 0) return;
      cancelHold();
      showHint();
    };
    ["pointerup", "pointerleave", "pointercancel"].forEach((type) => exit.addEventListener(type, release));
    exit.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      openGate();
    });
    return overlay;
  }
  function openKidMode(page, drawing, onClose) {
    const kidSteps = createStepHistory();
    const zoomBox = document.createElement("div");
    zoomBox.className = "kid-zoom";
    zoomBox.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" data-colorable="drawing">${drawing}</svg>`;
    let zoom = 1;
    const zoomBy = (factor) => {
      const middleX = (zoomBox.scrollLeft + zoomBox.clientWidth / 2) / zoomBox.scrollWidth;
      const middleY = (zoomBox.scrollTop + zoomBox.clientHeight / 2) / zoomBox.scrollHeight;
      zoom = Math.min(KID_ZOOM_MAX, Math.max(1, zoom * factor));
      zoomBox.style.setProperty("--kid-zoom", String(zoom));
      zoomBox.scrollLeft = middleX * zoomBox.scrollWidth - zoomBox.clientWidth / 2;
      zoomBox.scrollTop = middleY * zoomBox.scrollHeight - zoomBox.clientHeight / 2;
    };
    const overlay = openKidShell({
      content: zoomBox,
      undo: () => undoStep(kidSteps),
      redo: () => redoStep(kidSteps),
      speak: speechSupported ? () => speakName(page) : null,
      tools: [
        { name: "out", icon: ICONS.zoomOut, label: t("zoomOut"), run: () => zoomBy(1 / KID_ZOOM_STEP) },
        { name: "in", icon: ICONS.zoomIn, label: t("zoomIn"), run: () => zoomBy(KID_ZOOM_STEP) }
      ],
      onLeave: () => {
      },
      onClosed: onClose
    });
    const painter = createPainter(page, query(zoomBox, "svg", SVGSVGElement), drawing);
    query(overlay, ".kid-stage", HTMLElement).addEventListener("click", (event) => colorAt(event, painter, kidSteps));
    return overlay;
  }

  // src/app/my-pages.ts
  var MY_PAGES_LIMIT = 30;
  var myPages = [];
  var isMyPage = (value) => isRecord(value) && typeof value.s === "string" && typeof value.svg === "string" && typeof value.vi === "string";
  function syncMyPages() {
    for (let i = pages.length - 1; i >= 0; i--) {
      const page = pages[i];
      if (!page || page.c !== MY_CATEGORY) continue;
      pageById.delete(pageId(page));
      searchIndex.delete(page);
      pages.splice(i, 1);
    }
    const categoryIndex = categories.findIndex((category2) => category2.id === MY_CATEGORY);
    if (categoryIndex >= 0) categories.splice(categoryIndex, 1);
    categoryById.delete(MY_CATEGORY);
    const [newest] = myPages;
    if (!newest) return;
    const category = { id: MY_CATEGORY, vi: STRINGS.vi.myPages, en: STRINGS.en.myPages, count: myPages.length, cover: newest.s };
    categories.unshift(category);
    categoryById.set(MY_CATEGORY, category);
    const myCatalogPages = myPages.map((myPage) => ({
      c: MY_CATEGORY,
      s: myPage.s,
      vi: myPage.vi,
      en: typeof myPage.en === "string" ? myPage.en : myPage.vi,
      l: isLevel(myPage.l) ? myPage.l : 2,
      svg: myPage.svg
    }));
    pages.unshift(...myCatalogPages);
    for (const page of myCatalogPages) {
      pageById.set(pageId(page), page);
      searchIndex.set(page, searchEntry([page.vi, page.en], [STRINGS.vi.myPages, STRINGS.en.myPages]));
    }
  }
  function loadMyPages() {
    const storedPages = store.get("myPages", []);
    myPages = Array.isArray(storedPages) ? storedPages.filter(isMyPage) : [];
    syncMyPages();
  }
  function saveMyPage(name, level, svg) {
    const myPage = { s: `p${Date.now().toString(36)}`, vi: name, en: name, l: level, svg };
    const next = [myPage, ...myPages].slice(0, MY_PAGES_LIMIT);
    if (!store.set("myPages", next)) return null;
    myPages = next;
    syncMyPages();
    return pageById.get(`${MY_CATEGORY}/${myPage.s}`) ?? null;
  }
  function deleteMyPages(slugs) {
    const removed = myPages.filter((myPage) => !slugs || slugs.includes(myPage.s));
    myPages = myPages.filter((myPage) => !removed.includes(myPage));
    store.set("myPages", myPages.length ? myPages : null);
    const removedIds = removed.map((myPage) => `${MY_CATEGORY}/${myPage.s}`);
    removedIds.forEach((id) => writeFills(id, []));
    setPrintList(printList.filter((id) => !removedIds.includes(id)));
    syncMyPages();
    savePrintList();
  }

  // src/app/editor.ts
  var editorSteps = createStepHistory();
  var listButtonInner = (on) => `${on ? ICONS.check : ICONS.plus}${twoLabels(t(on ? "inList" : "addToList"), t(on ? "inListShort" : "addToListShort"))}`;
  async function renderPage(id) {
    const page = pageById.get(id);
    if (!page) {
      go("#/");
      return;
    }
    const category = categoryById.get(page.c);
    const siblings = pages.filter((p) => p.c === page.c);
    const index = siblings.indexOf(page);
    const prev = siblings[(index - 1 + siblings.length) % siblings.length];
    const next = siblings[(index + 1) % siblings.length];
    const inList = printList.includes(id);
    const isMine = page.c === MY_CATEGORY;
    const fromRandom = session.get("random", null) === id;
    editorSteps = createStepHistory();
    document.title = `${nameOf(page)} - ${t("brand")}`;
    app.innerHTML = `
      <div class="editor-head">
        <a class="btn btn-ghost back" href="#/c/${esc(page.c)}">${ICONS.left}${esc(category ? categoryName(category) : "")}</a>
        <h1>${esc(nameOf(page))}<small>${isMine ? "" : `${esc(otherName(page))} - `}${esc(t("pageOf", { i: index + 1, n: siblings.length }))}</small></h1>
        ${fromRandom ? `<button type="button" class="btn" data-action="another">${ICONS.dice}${esc(t("anotherRandom"))}</button>` : ""}
        ${speechSupported ? `<button type="button" class="btn btn-ghost" data-action="speak" title="${esc(t("speak"))}" aria-label="${esc(t("speak"))}">${ICONS.speaker}</button>` : ""}
        <a class="btn btn-ghost" href="#/p/${esc(pageId(prev ?? page))}" title="${esc(t("prev"))}" aria-label="${esc(t("prev"))}">${ICONS.left}</a>
        <a class="btn btn-ghost" href="#/p/${esc(pageId(next ?? page))}" title="${esc(t("next"))}" aria-label="${esc(t("next"))}">${ICONS.right}</a>
      </div>
      <div class="editor">
        <div class="sheet-col">
          <div class="sheet-wrap"><div class="sheet${coloring ? " coloring" : ""}" id="sheet"><p class="empty">${esc(t("loading"))}</p></div></div>
          <div class="quick-name box" id="quick-name"></div>
        </div>
        ${panelMarkup({
      actionBar: `${printButtonsMarkup("print", "pdf", twoLabels(t("print"), t("printShort")), twoLabels(t("downloadPdf"), t("pdfShort")), [t("print"), t("downloadPdf")])}
                  <button type="button" class="btn ${inList ? "btn-green" : "btn-ghost"}" data-action="toggle-list" aria-pressed="${inList}" aria-label="${esc(t(inList ? "inList" : "addToList"))}">${listButtonInner(inList)}</button>`,
      print: `${printTipMarkup()}
              ${formatLinksMarkup(`<button type="button" class="btn btn-link" data-action="png">${ICONS.image}${esc(t("savePicture"))}</button>
                <button type="button" class="btn btn-link" data-action="svg">${ICONS.download}SVG</button>`)}
              ${isMine ? `<div class="row"><button type="button" class="btn btn-ghost" data-action="delete-mine">${ICONS.trash}${esc(t("deletePage"))}</button></div>` : ""}`,
      color: colorToolsMarkup(t("colorHint")),
      custom: sheetOptionsMarkup(page)
    })}
      </div>`;
    placeEditorParts();
    fitEditorToScreen();
    app.querySelector('[data-action="another"]')?.addEventListener("click", () => openRandomPicture(id));
    app.querySelector('[data-action="speak"]')?.addEventListener("click", () => speakName(page));
    const sheet = byId("sheet", HTMLElement);
    let font;
    let drawing;
    try {
      [font, drawing] = await Promise.all([loadLettering(), loadDrawing(page)]);
    } catch {
      if (location.hash !== `#/p/${id}`) return;
      sheet.innerHTML = `<div class="load-error" role="alert"><p>${esc(t("loadError"))}</p><button type="button" class="btn" data-action="retry">${esc(t("retry"))}</button></div>`;
      queryAll(app, ".panel button, .panel input, .quick-name input", HTMLElement).forEach((control) => {
        if (control instanceof HTMLButtonElement || control instanceof HTMLInputElement) control.disabled = true;
      });
      query(sheet, '[data-action="retry"]', HTMLElement).addEventListener("click", () => renderPage(id));
      return;
    }
    if (location.hash !== `#/p/${id}`) return;
    let painter;
    const drawNow = () => {
      sheet.innerHTML = buildSheet(font, page, drawing);
      painter = createPainter(page, query(sheet, '[data-colorable="drawing"] > svg', SVGSVGElement), drawing);
      editorSteps = createStepHistory();
    };
    let drawCount = 0;
    const draw = async () => {
      const count = ++drawCount;
      font = await loadLettering();
      if (count === drawCount && sheet.isConnected) drawNow();
    };
    drawNow();
    const sheetSvg = () => {
      const element = sheet.firstElementChild;
      if (!element) throw new Error("The sheet is not drawn");
      return element;
    };
    const selectTab = bindPanelTabs(app, "panelTab", (tab) => {
      setColoring(tab === "color");
      sheet.classList.toggle("coloring", tab === "color");
    });
    selectTab(coloring ? "color" : storedPanelTab("panelTab") === "custom" ? "custom" : "print");
    sheet.addEventListener("click", (event) => {
      if (coloring) {
        colorAt(event, painter, editorSteps);
        return;
      }
      selectTab("color");
      toast(t("coloringOn"));
    });
    bindPalette(query(app, ".palette", HTMLElement));
    const showKidDone = () => {
      app.querySelector(".kid-done")?.remove();
      const panel = document.createElement("div");
      panel.className = "kid-done";
      panel.setAttribute("role", "status");
      panel.innerHTML = `<strong>${ICONS.check}<span>${esc(t("kidSaved"))}</span></strong>
        <div class="row">
          <button type="button" class="btn" data-done="print">${ICONS.print}${esc(t("printShort"))}</button>
          <button type="button" class="btn btn-blue" data-done="pdf">${ICONS.download}${esc(t("pdfShort"))}</button>
          <button type="button" class="btn btn-ghost" data-done="png">${ICONS.image}${esc(t("savePicture"))}</button>
          <button type="button" class="btn btn-ghost icon-only" data-done="close" title="${esc(t("close"))}" aria-label="${esc(t("close"))}">${ICONS.close}</button>
        </div>`;
      const sheetWrap = query(app, ".sheet-wrap", HTMLElement);
      sheetWrap.prepend(panel);
      queryAll(panel, "[data-done]", HTMLElement).forEach((button) => button.addEventListener("click", () => {
        if (button.dataset.done === "close") {
          panel.remove();
          query(app, "#tab-color", HTMLElement).focus();
        } else {
          actions[button.dataset.done ?? ""]?.();
        }
      }));
      sheetWrap.scrollIntoView({ block: "start" });
      query(panel, '[data-done="print"]', HTMLElement).focus({ preventScroll: true });
    };
    const actions = {
      print: () => printSheets([serialize(sheetSvg())]),
      "toggle-list": () => {
        togglePrintList(id);
        renderPageButtons(id);
      },
      png: async () => {
        const blob = await svgToPng(serialize(sheetSvg()), 300);
        download(blob, `${page.s}.png`);
      },
      svg: () => download(new Blob([serialize(sheetSvg())], { type: "image/svg+xml" }), `${page.s}.svg`),
      pdf: () => downloadPdf([serialize(sheetSvg())], `${page.s}.pdf`),
      undo: () => undoStep(editorSteps),
      redo: () => redoStep(editorSteps),
      // Clearing is one undoable step that brings back the drawing's colors and the colored letters.
      clear: async () => {
        const paintedShapes = queryAll(sheetSvg(), SHAPES, SVGElement).filter((el) => el.style.fill).map((el) => [el, el.style.fill]);
        const clearedPainter = painter;
        const removedFills = await clearedPainter.clear();
        paintedShapes.forEach(([el]) => paint(el, ""));
        if (!removedFills.length && !paintedShapes.length) return;
        recordStep(editorSteps, {
          undo: () => {
            paintedShapes.forEach(([el, color]) => paint(el, color));
            clearedPainter.restore(removedFills);
          },
          redo: () => {
            paintedShapes.forEach(([el]) => paint(el, ""));
            clearedPainter.clear();
          }
        });
        toast(t("cleared"));
      },
      "kid-mode": () => openKidMode(page, drawing, () => {
        drawNow();
        showKidDone();
      }),
      "delete-mine": () => {
        deleteMyPages([page.s]);
        toast(t("deleted"));
        go(myPages.length ? `#/c/${MY_CATEGORY}` : "#/");
      },
      reset: () => {
        resetSettings();
        saveSettings();
        renderPage(id);
      }
    };
    queryAll(app, ".panel [data-action]", HTMLElement).forEach((button) => button.addEventListener("click", () => actions[button.dataset.action ?? ""]?.()));
    bindOptions(query(app, ".editor", HTMLElement), draw);
    const nameInput = query(app, ".name-field input", HTMLInputElement);
    const showSheet = () => {
      if (narrowQuery.matches) app.querySelector(".sheet-wrap")?.scrollIntoView({ block: "start" });
    };
    nameInput.addEventListener("change", showSheet);
    nameInput.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      nameInput.blur();
      showSheet();
    });
  }
  function renderPageButtons(id) {
    const button = find(app, '[data-action="toggle-list"]', HTMLElement);
    if (!button) return;
    const on = printList.includes(id);
    button.className = `btn ${on ? "btn-green" : "btn-ghost"}`;
    button.setAttribute("aria-pressed", String(on));
    button.setAttribute("aria-label", t(on ? "inList" : "addToList"));
    button.innerHTML = listButtonInner(on);
  }

  // src/app/photo-page.ts
  var LEVELS = [1, 2, 3];
  async function loadPhotoEngine() {
    await loadScript("assets/photo-wasm.js");
    await loadScript("assets/photo.js");
    if (!window.BCB_PHOTO) throw new Error("photo.js is not loaded");
    return window.BCB_PHOTO;
  }
  async function decodeImage(file) {
    if ("createImageBitmap" in window) {
      try {
        return await createImageBitmap(file, { imageOrientation: "from-image" });
      } catch {
      }
    }
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1e3);
    }
  }
  var PHOTO_BOX_START = { x: 0.15, y: 0.15, width: 0.7, height: 0.7 };
  var PHOTO_BOX_MIN = 0.1;
  var PHOTO_CROP_PAD = 0.08;
  var PHOTO_MANY_AREAS = [0, 12, 30, 52];
  var clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  var imageSize = (image) => image instanceof HTMLImageElement ? { width: image.naturalWidth || image.width, height: image.naturalHeight || image.height } : { width: image.width, height: image.height };
  function cropImage(image, box) {
    const { width, height } = imageSize(image);
    const x0 = clamp(box.x - box.width * PHOTO_CROP_PAD, 0, 1);
    const y0 = clamp(box.y - box.height * PHOTO_CROP_PAD, 0, 1);
    const x1 = clamp(box.x + box.width * (1 + PHOTO_CROP_PAD), 0, 1);
    const y1 = clamp(box.y + box.height * (1 + PHOTO_CROP_PAD), 0, 1);
    const sx = Math.round(x0 * width);
    const sy = Math.round(y0 * height);
    const sw = Math.max(1, Math.round((x1 - x0) * width));
    const sh = Math.max(1, Math.round((y1 - y0) * height));
    const canvas = document.createElement("canvas");
    canvas.width = sw;
    canvas.height = sh;
    canvas.getContext("2d")?.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
    return canvas;
  }
  function createBoxEditor(stage) {
    let box = { ...PHOTO_BOX_START };
    const frame = query(stage, ".subject-box", HTMLElement);
    const show = () => {
      frame.style.left = `${(box.x * 100).toFixed(2)}%`;
      frame.style.top = `${(box.y * 100).toFixed(2)}%`;
      frame.style.width = `${(box.width * 100).toFixed(2)}%`;
      frame.style.height = `${(box.height * 100).toFixed(2)}%`;
    };
    const fromCorners = (x0, y0, x1, y1) => {
      const width = clamp(x1 - x0, PHOTO_BOX_MIN, 1);
      const height = clamp(y1 - y0, PHOTO_BOX_MIN, 1);
      return { x: clamp(x0, 0, 1 - width), y: clamp(y0, 0, 1 - height), width, height };
    };
    const pointOf = (event) => {
      const rect = stage.getBoundingClientRect();
      return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height];
    };
    const pointers = /* @__PURE__ */ new Map();
    let gesture = null;
    const distance = () => {
      const [a, b] = [...pointers.values()];
      if (!a || !b) return 0.01;
      return Math.max(0.01, Math.hypot(a[0] - b[0], a[1] - b[1]));
    };
    stage.addEventListener("pointerdown", (event) => {
      pointers.set(event.pointerId, pointOf(event));
      const corner = closest(event.target, "[data-corner]", HTMLElement)?.dataset.corner;
      if (pointers.size === 2) gesture = { kind: "pinch", box: { ...box }, distance: distance() };
      else if (corner) gesture = { kind: "corner", corner, box: { ...box }, start: pointOf(event) };
      else if (closest(event.target, ".subject-box", Element)) gesture = { kind: "move", box: { ...box }, start: pointOf(event) };
      else return;
      event.preventDefault();
      stage.setPointerCapture?.(event.pointerId);
    });
    stage.addEventListener("pointermove", (event) => {
      if (!pointers.has(event.pointerId)) return;
      const point = pointOf(event);
      pointers.set(event.pointerId, point);
      if (!gesture) return;
      const start2 = gesture.box;
      if (gesture.kind === "pinch" && pointers.size >= 2) {
        const scale = distance() / gesture.distance;
        const cx = start2.x + start2.width / 2;
        const cy = start2.y + start2.height / 2;
        const width = clamp(start2.width * scale, PHOTO_BOX_MIN, 1);
        const height = clamp(start2.height * scale, PHOTO_BOX_MIN, 1);
        box = fromCorners(cx - width / 2, cy - height / 2, cx + width / 2, cy + height / 2);
      } else if (gesture.kind === "move") {
        box = { ...start2, x: clamp(start2.x + point[0] - gesture.start[0], 0, 1 - start2.width), y: clamp(start2.y + point[1] - gesture.start[1], 0, 1 - start2.height) };
      } else if (gesture.kind === "corner") {
        let [x0, y0, x1, y1] = [start2.x, start2.y, start2.x + start2.width, start2.y + start2.height];
        const [dx, dy] = [point[0] - gesture.start[0], point[1] - gesture.start[1]];
        if (gesture.corner.includes("w")) x0 = clamp(x0 + dx, 0, x1 - PHOTO_BOX_MIN);
        else x1 = clamp(x1 + dx, x0 + PHOTO_BOX_MIN, 1);
        if (gesture.corner.includes("n")) y0 = clamp(y0 + dy, 0, y1 - PHOTO_BOX_MIN);
        else y1 = clamp(y1 + dy, y0 + PHOTO_BOX_MIN, 1);
        box = fromCorners(x0, y0, x1, y1);
      }
      show();
    });
    const release = (event) => {
      if (!pointers.delete(event.pointerId)) return;
      if (gesture?.kind === "pinch" && pointers.size === 1 || !pointers.size) gesture = null;
    };
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);
    const STEP = 0.02;
    const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    frame.addEventListener("keydown", (event) => {
      const keyMove = KEYS[event.key];
      if (keyMove === void 0) return;
      const [dx, dy] = keyMove;
      event.preventDefault();
      box = event.shiftKey ? fromCorners(box.x, box.y, box.x + box.width + dx * STEP, box.y + box.height + dy * STEP) : { ...box, x: clamp(box.x + dx * STEP, 0, 1 - box.width), y: clamp(box.y + dy * STEP, 0, 1 - box.height) };
      show();
    });
    show();
    return {
      box: () => ({ ...box }),
      reset: () => {
        box = { ...PHOTO_BOX_START };
        show();
      }
    };
  }
  function renderPhoto() {
    document.title = `${t("photoTitle")} - ${t("brand")}`;
    let image = null;
    let detail = 2;
    let result = null;
    let mode = null;
    const tips = [
      [ICONS.camera, "photoTip1"],
      ['<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/></svg>', "photoTip2"],
      ['<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>', "photoTip3"]
    ];
    app.innerHTML = `
      <div class="section-head">
        <h2>${esc(t("photoTitle"))}</h2>
        <a class="btn btn-ghost" href="#/">${ICONS.left}${esc(t("back"))}</a>
      </div>
      <ul class="photo-intro photo-tips">${tips.map(([icon, key]) => `<li>${icon}<span>${esc(t(key))}</span></li>`).join("")}</ul>
      <div class="photo-layout">
        <div class="box photo-controls">
          <label class="btn btn-big btn-blue photo-pick">${ICONS.camera}${esc(t("photoPick"))}<input type="file" id="photo-input" accept="image/*"></label>
          <div class="opt">
            <div class="opt-title" id="photo-detail-label">${esc(t("photoDetail"))}</div>
            <div class="seg" id="photo-detail" role="group" aria-labelledby="photo-detail-label">${LEVELS.map((n) => `<button type="button" data-value="${n}" class="${n === detail ? "active" : ""}" aria-pressed="${n === detail}">${esc(t(`detail${n}`))}</button>`).join("")}</div>
          </div>
        </div>
        <div class="photo-work" id="photo-work">
          <div class="photo-step" id="photo-step" hidden>
            <p class="hint">${esc(t("photoBoxHelp"))}</p>
            <div class="photo-stage" id="photo-stage">
              <canvas id="photo-canvas"></canvas>
              <div class="subject-box" tabindex="0" role="group" aria-label="${esc(t("photoBox"))}">
                ${["nw", "ne", "sw", "se"].map((corner) => `<span class="corner corner-${corner}" data-corner="${corner}"></span>`).join("")}
              </div>
            </div>
            <div class="row photo-step-actions">
              <button type="button" class="btn btn-big" id="photo-draw">${ICONS.brush}${esc(t("photoDraw"))}</button>
              <button type="button" class="btn btn-ghost" id="photo-whole">${ICONS.image}${esc(t("photoWhole"))}</button>
            </div>
          </div>
          <div class="photo-result-col">
            <div class="photo-preview" id="photo-preview"><div class="photo-placeholder">${ICONS.camera}</div></div>
            <p class="hint photo-quality" id="photo-quality" role="status" hidden></p>
            <div class="box photo-save-box">
              <div class="opt">
                <label class="opt-title" for="photo-name">${esc(t("photoName"))}</label>
                <input type="text" id="photo-name" maxlength="30" placeholder="${esc(t("photoNameDefault"))}">
              </div>
              <div class="opt"><button type="button" class="btn btn-big" id="photo-save" disabled>${ICONS.check}${esc(t("photoSave"))}</button></div>
            </div>
          </div>
        </div>
      </div>`;
    const preview = byId("photo-preview", HTMLElement);
    const quality = byId("photo-quality", HTMLElement);
    const saveButton = byId("photo-save", HTMLButtonElement);
    const step = byId("photo-step", HTMLElement);
    const boxEditor = createBoxEditor(byId("photo-stage", HTMLElement));
    const convert = async () => {
      if (!image || !mode) return;
      saveButton.disabled = true;
      quality.hidden = true;
      result = null;
      preview.innerHTML = `<p class="empty">${esc(t("photoWorking"))}</p>`;
      try {
        const engine = await loadPhotoEngine();
        const options = mode === "whole" ? { detail, scene: true } : { detail };
        const converted = await engine.toColoringPage(mode === "whole" ? image : cropImage(image, boxEditor.box()), options);
        if (!location.hash.startsWith("#/photo") || !preview.isConnected) return;
        result = converted;
        preview.innerHTML = `<svg class="photo-result" role="img" aria-label="${esc(t("photoResultLabel"))}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">${result.svg}</svg>`;
        saveButton.disabled = false;
        const hint = result.regionCount < 2 ? t("photoFew") : result.regionCount > PHOTO_MANY_AREAS[detail] ? t("photoMany") : "";
        quality.textContent = hint;
        quality.hidden = !hint;
        if (window.matchMedia("(max-width: 980px)").matches) preview.scrollIntoView({ block: "start" });
      } catch {
        result = null;
        preview.innerHTML = `<p class="empty">${esc(t("photoError"))}</p>`;
      }
    };
    const photoInput = byId("photo-input", HTMLInputElement);
    photoInput.addEventListener("change", async () => {
      const file = photoInput.files?.[0];
      if (!file) return;
      result = null;
      mode = null;
      saveButton.disabled = true;
      quality.hidden = true;
      try {
        image = await decodeImage(file);
      } catch {
        image = null;
        step.hidden = true;
        preview.innerHTML = `<p class="empty">${esc(t("photoError"))}</p>`;
        return;
      }
      const { width, height } = imageSize(image);
      const scale = Math.min(1, 1200 / Math.max(width, height));
      const canvas = byId("photo-canvas", HTMLCanvasElement);
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
      boxEditor.reset();
      step.hidden = false;
      query(app, "#photo-work", HTMLElement).classList.add("has-photo");
      preview.innerHTML = `<div class="photo-placeholder">${ICONS.brush}</div>`;
      step.scrollIntoView({ block: "nearest" });
    });
    byId("photo-draw", HTMLElement).addEventListener("click", () => {
      mode = "box";
      convert();
    });
    byId("photo-whole", HTMLElement).addEventListener("click", () => {
      mode = "whole";
      convert();
    });
    queryAll(app, "#photo-detail button", HTMLElement).forEach((button) => button.addEventListener("click", () => {
      const level = Number(button.dataset.value);
      if (isLevel(level)) detail = level;
      queryAll(app, "#photo-detail button", HTMLElement).forEach((b) => {
        b.classList.toggle("active", b === button);
        b.setAttribute("aria-pressed", String(b === button));
      });
      convert();
    }));
    saveButton.addEventListener("click", () => {
      if (!result) return;
      const name = byId("photo-name", HTMLInputElement).value.trim() || t("photoNameDefault");
      const page = saveMyPage(name, detail, result.svg);
      if (!page) {
        toast(t("storageFull"));
        return;
      }
      go(`#/p/${pageId(page)}`);
    });
  }

  // src/app/print-list-view.ts
  var isSheetLayout = (value) => value === "1" || value === "2" || value === "a5" || value === "4";
  var LAYOUT_HINTS = { "1": "printListHint1", "2": "printListHint2", a5: "printListHintA5", "4": "printListHint4" };
  var previewUrls = [];
  var previewCount = 0;
  async function renderSheetPreviews() {
    const count = ++previewCount;
    let sheets;
    try {
      sheets = await buildSheets(printList, printListCoverTitle(), printListCoverIds());
    } catch {
      return;
    }
    const strip = findById("sheet-strip", HTMLElement);
    if (count !== previewCount || !strip) return;
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
    previewUrls = sheets.map((sheet) => URL.createObjectURL(new Blob([sheet.svg], { type: "image/svg+xml" })));
    const firstNumber = sheets[0]?.cover ? 0 : 1;
    strip.innerHTML = sheets.map((sheet, i) => {
      const number = sheet.cover ? t("coverSheet") : t("sheetN", { i: i + firstNumber });
      const names = sheet.cover ? printListCoverTitle() || t("coverTitle") : sheet.pages.map((page) => nameOf(page)).join(", ");
      return `<li class="sheet-thumb${sheet.cover ? " cover" : ""}"><img src="${previewUrls[i] ?? ""}" alt="${esc(`${number}: ${names}`)}"><span class="sheet-caption"><strong>${esc(number)}</strong> ${esc(names)}</span></li>`;
    }).join("");
    byId("sheet-count", HTMLElement).textContent = t("sheetsPreview", { n: sheets.length });
  }
  function movePrintItem(from, to, focusSelector) {
    const [moved] = printList.splice(from, 1);
    if (moved !== void 0) printList.splice(to, 0, moved);
    savePrintList();
    renderPrintList(focusSelector);
  }
  function bindDragReorder(root) {
    queryAll(root, "[data-drag]", HTMLElement).forEach((handle) => handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      const from = Number(handle.dataset.drag);
      const item = handle.closest(".print-item");
      if (!item) return;
      let target = null;
      handle.setPointerCapture?.(event.pointerId);
      item.classList.add("dragging");
      const move = (moveEvent) => {
        if (moveEvent.clientY > window.innerHeight - 60) window.scrollBy(0, 16);
        else if (moveEvent.clientY < 100) window.scrollBy(0, -16);
        const over = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY)?.closest(".print-item");
        const next = over && over !== item ? over : null;
        if (target !== next) target?.classList.remove("drop-target");
        target = next;
        target?.classList.add("drop-target");
      };
      const end = (endEvent) => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", end);
        handle.removeEventListener("pointercancel", end);
        item.classList.remove("dragging");
        target?.classList.remove("drop-target");
        if (endEvent.type === "pointerup" && target) {
          movePrintItem(from, [...root.querySelectorAll(".print-item")].indexOf(target));
        }
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", end);
      handle.addEventListener("pointercancel", end);
    }));
  }
  function renderPrintList(focusSelector) {
    document.title = `${t("printList")} - ${t("brand")}`;
    const items = printList.map((id) => pageById.get(id)).filter(isDefined);
    if (!items.length) {
      app.innerHTML = `
        <div class="section-head"><h2>${esc(t("printList"))}</h2></div>
        <div class="empty-list box">
          <p><strong>${esc(t("emptyList"))}</strong> ${esc(t("emptyListHelp"))}</p>
          <div class="row">
            <a class="btn" href="#/booklets">${ICONS.book}${esc(t("toBooklets"))}</a>
            <a class="btn btn-ghost" href="#/">${ICONS.search}${esc(t("toHome"))}</a>
          </div>
        </div>`;
      return;
    }
    const layout = sheetLayout();
    const layouts = [["1", "1"], ["2", "2"], ["a5", t("perSheetA5")], ["4", "4"]];
    const hintKey = LAYOUT_HINTS[layout];
    app.innerHTML = `
      <div class="section-head">
        <h2>${esc(t("printList"))} <small style="font-size:16px;color:var(--muted)">${esc(t("pagesCount", { n: items.length }))}</small></h2>
        <div class="print-controls">${printButtonsMarkup("print-all", "pdf-all", esc(t("printAll")), esc(t("downloadPdf")))}</div>
      </div>
      ${printTipMarkup()}
      <div class="print-layout">
        <section class="box print-setup" aria-label="${esc(t("pageOptions"))}">
          <div class="opt">
            <label class="check"><input type="checkbox" id="cover-toggle"${settings.cover ? " checked" : ""}> ${esc(t("cover"))}</label>
            ${fieldMarkup("coverTitle", t("coverTitleLabel"), printListTitle() || t("coverTitle"), 40)}
          </div>
          <div class="opt">
            <div class="opt-title" id="per-sheet-label">${esc(t("perSheet"))}</div>
            <div class="seg" id="per-sheet" role="group" aria-labelledby="per-sheet-label">${layouts.map(([value, label]) => `<button type="button" data-value="${value}" class="${layout === value ? "active" : ""}" aria-pressed="${layout === value}">${esc(label)}</button>`).join("")}</div>
            <p class="hint" id="print-list-hint">${esc(t(hintKey))}</p>
          </div>
          <details class="print-options" id="print-options">
            <summary>${esc(t("pageOptions"))}</summary>
            ${optionsMarkup(["title", "name", "praise", "frame", "paper"], items)}
          </details>
          <div class="opt"><button type="button" class="btn btn-ghost" data-action="clear-list">${ICONS.trash}${esc(t("clearList"))}</button></div>
        </section>
        <section class="sheet-preview" aria-labelledby="sheet-count">
          <h3 id="sheet-count">${esc(t("preparing"))}</h3>
          <ol class="sheet-strip" id="sheet-strip"></ol>
        </section>
      </div>
      <p class="hint drag-hint">${esc(t("dragHint"))}</p>
      <ol class="print-list">${items.map((page, i) => {
      const name = nameOf(page);
      return `<li class="print-item">
          <span class="drag-handle" data-drag="${i}" title="${esc(t("dragHandle", { name }))}" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>${i + 1}</span>
          <a href="#/p/${esc(pageId(page))}" draggable="false"><img src="${esc(pageUrl(page))}" alt="${esc(name)}" loading="lazy" draggable="false"></a>
          <span class="print-name">${esc(name)}</span>
          <div class="row">
            <button type="button" class="icon-button" data-move="${i}" data-dir="-1" title="${esc(t("moveUp"))}" aria-label="${esc(`${t("moveUp")}: ${name}`)}"${i === 0 ? " disabled" : ""}>${ICONS.left}</button>
            <button type="button" class="icon-button" data-remove="${i}" title="${esc(t("remove"))}" aria-label="${esc(`${t("remove")}: ${name}`)}">${ICONS.close}</button>
            <button type="button" class="icon-button" data-move="${i}" data-dir="1" title="${esc(t("moveDown"))}" aria-label="${esc(`${t("moveDown")}: ${name}`)}"${i === items.length - 1 ? " disabled" : ""}>${ICONS.right}</button>
          </div>
        </li>`;
    }).join("")}</ol>
    `;
    const refreshPreviews = debounce(renderSheetPreviews, 300);
    const coverToggle = query(app, "#cover-toggle", HTMLInputElement);
    coverToggle.addEventListener("change", () => {
      settings.cover = coverToggle.checked;
      saveSettings();
      renderSheetPreviews();
    });
    queryAll(app, "#per-sheet button", HTMLElement).forEach((button) => button.addEventListener("click", () => {
      const value = button.dataset.value;
      if (!isSheetLayout(value)) return;
      settings.perSheet = value === "a5" ? 2 : Number(value);
      settings.halves = value === "a5";
      saveSettings();
      app.querySelectorAll("#per-sheet button").forEach((b) => {
        b.classList.toggle("active", b === button);
        b.setAttribute("aria-pressed", String(b === button));
      });
      byId("print-list-hint", HTMLElement).textContent = t(LAYOUT_HINTS[value]);
      renderSheetPreviews();
    }));
    bindOptions(query(app, ".print-setup", HTMLElement), (key) => ["title", "childName", "footerText", "coverTitle"].includes(key) ? refreshPreviews() : renderSheetPreviews());
    query(app, '[data-action="print-all"]', HTMLElement).addEventListener("click", async () => {
      toast(t("preparing"));
      printSheets(await bookletSheets(printList, printListCoverTitle(), printListCoverIds()));
    });
    query(app, '[data-action="pdf-all"]', HTMLElement).addEventListener("click", async () => {
      const title = printListCoverTitle();
      downloadPdf(await bookletSheets(printList, title, printListCoverIds()), `${fileName(title || `${t("coverTitle")} (${printList.length})`)}.pdf`);
    });
    query(app, '[data-action="clear-list"]', HTMLElement).addEventListener("click", () => {
      const savedList = [...printList];
      const savedBooklets = [...printBooklets];
      setPrintList([]);
      savePrintList();
      renderPrintList();
      toast(t("listCleared"), {
        label: t("undo"),
        run: () => {
          setPrintList(savedList);
          setPrintBooklets(savedBooklets);
          savePrintList();
          if (location.hash === "#/print") renderPrintList();
        }
      });
    });
    queryAll(app, "[data-move]", HTMLElement).forEach((button) => button.addEventListener("click", () => {
      const i = Number(button.dataset.move);
      const dir = Number(button.dataset.dir);
      const j = i + dir;
      const atEnd = j === 0 || j === printList.length - 1;
      movePrintItem(i, j, `[data-move="${j}"][data-dir="${atEnd ? -dir : dir}"]`);
    }));
    queryAll(app, "[data-remove]", HTMLElement).forEach((button) => button.addEventListener("click", () => {
      const i = Number(button.dataset.remove);
      printList.splice(i, 1);
      savePrintList();
      renderPrintList(`[data-remove="${Math.min(i, printList.length - 1)}"]`);
    }));
    bindDragReorder(app);
    if (focusSelector) find(app, focusSelector, HTMLElement)?.focus();
    renderSheetPreviews();
  }

  // src/app/fills-3d.ts
  var FILLS_3D_LIMIT = 30;
  var FILLS_3D_PREFIX = "fills3d:";
  var fillsKey2 = (id) => `${FILLS_3D_PREFIX}${id}`;
  function readRecord(id) {
    const saved = store.get(fillsKey2(id), null);
    if (!isRecord(saved) || !isRecord(saved.f)) return null;
    const partColors = {};
    for (const [key, color] of Object.entries(saved.f)) {
      if (typeof color === "string" && color !== ERASER && PALETTE.includes(color)) partColors[key] = color;
    }
    return { t: Number(saved.t) || 0, f: partColors };
  }
  var readFills3d = (id) => readRecord(id)?.f ?? {};
  function coloredModels() {
    const coloredModelList = [];
    for (const key of store.keys()) {
      if (!key.startsWith(FILLS_3D_PREFIX)) continue;
      const id = key.slice(FILLS_3D_PREFIX.length);
      const record = readRecord(id);
      if (record && modelEntryById(id)) coloredModelList.push({ id, ...record });
    }
    return coloredModelList.sort((a, b) => b.t - a.t);
  }
  function trimFills3d(limit) {
    coloredModels().slice(limit).forEach((coloredModel) => store.set(fillsKey2(coloredModel.id), null));
  }
  function writeFills3d(id, partColors) {
    const key = fillsKey2(id);
    if (!Object.keys(partColors).length) {
      store.set(key, null);
      return;
    }
    const isNew = readRecord(id) === null;
    const record = { t: Date.now(), f: partColors };
    if (!store.set(key, record)) {
      trimFills3d(Math.floor(FILLS_3D_LIMIT / 2));
      store.set(key, record);
    }
    if (isNew) trimFills3d(FILLS_3D_LIMIT);
  }

  // src/app/state.ts
  function cleanStorage() {
    const storedSettings = store.get("settings", null);
    const legacyPersonal = pickPersonal(storedSettings);
    if (Object.keys(legacyPersonal).length) {
      store.set("personal", { ...pickPersonal(store.get("personal", null)), ...legacyPersonal });
    }
    if (storedSettings !== null) store.set("settings", pickPreferences(storedSettings));
    const known = /* @__PURE__ */ new Set(["lang", "settings", "personal", "printList", "printBooklets", "myPages", "kidTip"]);
    for (const key of store.keys()) {
      const value = store.read(key);
      const isFills = key.startsWith(FILLS_PREFIX);
      const isFills3d = key.startsWith(FILLS_3D_PREFIX);
      if (value === null || !known.has(key) && !isFills && !isFills3d || isFills && !pageById.has(key.slice(FILLS_PREFIX.length)) || isFills3d && !modelEntryById(key.slice(FILLS_3D_PREFIX.length))) {
        store.remove(key);
      }
    }
    trimFills(FILLS_LIMIT);
    trimFills3d(FILLS_3D_LIMIT);
  }
  function loadState() {
    const storedLang = store.get("lang", null);
    setLang(isLang(storedLang) ? storedLang : detectLang());
    loadMyPages();
    cleanStorage();
    loadSettings();
    loadPrintList();
  }

  // src/app/settings-page.ts
  var onSettingsPage = () => location.hash === "#/settings" || location.hash.startsWith("#/settings/");
  var formatBytes = (bytes) => {
    const number = (value) => value.toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: 1 });
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${number(bytes / 1024)} KB`;
    return `${number(bytes / 1024 / 1024)} MB`;
  };
  function storageUse() {
    const keys = store.keys();
    const sum = (test) => keys.filter(test).reduce((total, key) => total + store.bytes(key), 0);
    return [
      [t("prefsTitle"), sum((key) => ["lang", "settings", "kidTip"].includes(key))],
      [t("personalTitle"), sum((key) => key === "personal")],
      [t("printList"), sum((key) => key === "printList" || key === "printBooklets")],
      [t("coloredTitle"), sum((key) => key.startsWith(FILLS_PREFIX))],
      [t("colored3dTitle"), sum((key) => key.startsWith(FILLS_3D_PREFIX))],
      [t("myPages"), sum((key) => key === "myPages")],
      [t("sessionTitle"), session.keys().reduce((total, key) => total + session.bytes(key), 0)]
    ];
  }
  var backupData = () => ({
    app: "betomau",
    version: 1,
    exported: (/* @__PURE__ */ new Date()).toISOString(),
    lang,
    settings: pickPreferences(settings),
    personal: pickPersonal(settings),
    printList,
    printBooklets,
    myPages
  });
  function importBackup(data) {
    if (!isRecord(data) || data.app !== "betomau") return false;
    if (isLang(data.lang)) store.set("lang", data.lang);
    store.set("settings", pickPreferences(data.settings));
    store.set("personal", pickPersonal(data.personal));
    if (Array.isArray(data.printList)) store.set("printList", data.printList.filter(isString));
    if (Array.isArray(data.printBooklets)) store.set("printBooklets", data.printBooklets.filter(isString));
    let stored = true;
    if (Array.isArray(data.myPages)) {
      const importedPages = data.myPages.filter(isMyPage);
      const slugs = new Set(importedPages.map((myPage) => myPage.s));
      stored = store.set("myPages", [...importedPages, ...myPages.filter((myPage) => !slugs.has(myPage.s))].slice(0, MY_PAGES_LIMIT));
    }
    loadState();
    applyLanguage();
    savePrintList();
    return stored;
  }
  async function clearAllData() {
    store.keys().forEach((key) => store.remove(key));
    session.keys().forEach((key) => session.remove(key));
    await removeOfflineCopy().catch(() => {
    });
    galleryState.q = "";
    galleryState.level = 0;
    resetColoringState();
    loadState();
    applyLanguage();
    savePrintList();
  }
  function preferenceRows() {
    const onOff = (value) => t(value ? "on" : "off");
    const languageNames = { vi: t("langVi"), en: t("langEn"), both: t("langBoth") };
    const languageName = (code) => languageNames[code] ?? code;
    const styleName = { outline: t("styleOutline"), dotted: t("styleDotted"), solid: t("styleSolid") };
    const frameName = { none: t("frameNone"), rounded: t("frameRounded"), double: t("frameDouble"), dashed: t("frameDashed"), stars: t("frameStars") };
    return [
      [t("language"), languageName(lang)],
      [t("paper"), settings.paper === "letter" ? "Letter" : "A4"],
      [t("header"), onOff(settings.header)],
      [t("nameLine"), onOff(settings.nameLine)],
      [t("label"), settings.label ? `${styleName[settings.labelStyle]}, ${settings.labelLang === "auto" ? t("labelLangAuto") : languageName(settings.labelLang)}${settings.upper ? `, ${t("upper")}` : ""}` : onOff(false)],
      [t("footer"), `${onOff(settings.footer)}${settings.footer ? `, ${t("stars")}: ${onOff(settings.stars)}` : ""}`],
      [t("frame"), frameName[settings.frame]],
      [t("perSheet"), sheetLayout() === "a5" ? t("perSheetA5") : sheetLayout()],
      [t("cover"), onOff(settings.cover)]
    ];
  }
  function renderSettings() {
    document.title = `${t("settings")} - ${t("brand")}`;
    const records = coloredDrawings().filter((record) => pageById.has(record.id));
    const coloredModelList = coloredModels();
    const personalRows = [["childName", t("childNameLabel")], ["title", t("titleText")], ["footerText", t("footerTextLabel")], ["coverTitle", t("coverTitleLabel")]];
    const uses = storageUse();
    const hosted = isHosted();
    const total = uses.reduce((sum, [, bytes]) => sum + bytes, 0);
    const tile = (page, actions2) => `<li class="data-tile">
        <a class="data-thumb" href="#/p/${esc(pageId(page))}" aria-label="${esc(`${t("open")}: ${nameOf(page)}`)}"><img src="${esc(pageUrl(page))}" alt="" loading="lazy"></a>
        <span class="data-name">${esc(nameOf(page))}</span>
        <div class="row">${actions2}</div>
      </li>`;
    app.innerHTML = `
      <div class="section-head"><h2>${esc(t("settings"))}</h2><a class="btn btn-ghost" href="#/">${ICONS.left}${esc(t("back"))}</a></div>
      <p class="hint settings-intro">${esc(t("settingsIntro"))}</p>
      <div class="settings">
        <section class="box" aria-labelledby="set-prefs">
          <h3 tabindex="-1" id="set-prefs">${esc(t("prefsTitle"))}</h3>
          <p class="hint">${esc(t("prefsHelp"))}</p>
          <dl class="data-list">${preferenceRows().map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>
          <div class="row"><button type="button" class="btn btn-ghost" data-act="reset-prefs">${esc(t("resetPrefs"))}</button></div>
        </section>
        <section class="box" aria-labelledby="set-personal">
          <h3 tabindex="-1" id="set-personal">${esc(t("personalTitle"))}</h3>
          <p class="hint">${esc(t("personalHelp"))}</p>
          <dl class="data-list">${personalRows.map(([key, label]) => `<div><dt>${esc(label)}</dt><dd>${settings[key].trim() ? esc(settings[key]) : `<span class="muted">${esc(t("empty"))}</span>`}${settings[key].trim() ? ` <button type="button" class="btn btn-ghost btn-small" data-act="clear-personal" data-field="${key}" aria-label="${esc(`${t("clear")}: ${label}`)}">${esc(t("clear"))}</button>` : ""}</dd></div>`).join("")}</dl>
        </section>
        <section class="box" aria-labelledby="set-print">
          <h3 tabindex="-1" id="set-print">${esc(t("printList"))}</h3>
          <p>${esc(t("pagesCount", { n: printList.length }))}${printListTitle() ? ` - ${esc(printListTitle())}` : ""}</p>
          <div class="row">
            <a class="btn btn-ghost" href="#/print">${ICONS.print}${esc(t("openList"))}</a>
            ${printList.length ? `<button type="button" class="btn btn-ghost" data-act="clear-print-list">${ICONS.trash}${esc(t("clearList"))}</button>` : ""}
          </div>
        </section>
        <section class="box wide" aria-labelledby="set-colors">
          <h3 tabindex="-1" id="set-colors">${esc(t("coloredTitle"))} <small>${records.length}/${FILLS_LIMIT}</small></h3>
          <p class="hint">${esc(t("coloredHelp", { n: FILLS_LIMIT }))}</p>
          ${records.length ? `<ul class="data-tiles" id="colored-tiles">${records.map((record) => {
      const page = pageById.get(record.id);
      if (!page) return "";
      return tile(page, `<a class="btn btn-ghost btn-small" href="#/p/${esc(record.id)}">${esc(t("open"))}</a><button type="button" class="btn btn-ghost btn-small icon-only" data-act="clear-colors" data-id="${esc(record.id)}" title="${esc(t("clear"))}" aria-label="${esc(t("clearColorsOf", { name: nameOf(page) }))}">${ICONS.trash}</button>`).replace('<li class="data-tile">', `<li class="data-tile" data-colored="${esc(record.id)}">`);
    }).join("")}</ul>
          <div class="row"><button type="button" class="btn btn-ghost" data-act="clear-all-colors">${ICONS.trash}${esc(t("clearAllColors"))}</button></div>` : `<p class="muted">${esc(t("noColored"))}</p>`}
        </section>
        <section class="box wide" aria-labelledby="set-colors3d">
          <h3 tabindex="-1" id="set-colors3d">${esc(t("colored3dTitle"))} <small>${coloredModelList.length}/${FILLS_3D_LIMIT}</small></h3>
          <p class="hint">${esc(t("colored3dHelp", { n: FILLS_3D_LIMIT }))}</p>
          ${coloredModelList.length ? `<ul class="data-tiles" id="colored3d-tiles">${coloredModelList.map((coloredModel) => {
      const modelEntry = modelEntryById(coloredModel.id);
      if (!modelEntry) return "";
      const name = lang === "vi" ? modelEntry.vi : modelEntry.en;
      return `<li class="data-tile" data-colored3d="${esc(coloredModel.id)}">
            <a class="data-thumb" href="#/3d/${esc(coloredModel.id)}" aria-label="${esc(`${t("open")}: ${name}`)}"><img src="${esc(modelThumbUrl(coloredModel.id))}" alt="" loading="lazy"></a>
            <span class="data-name">${esc(name)} <small class="muted">${Object.keys(coloredModel.f).length}</small></span>
            <div class="row"><a class="btn btn-ghost btn-small" href="#/3d/${esc(coloredModel.id)}">${esc(t("open"))}</a><button type="button" class="btn btn-ghost btn-small icon-only" data-act="clear-colors3d" data-id="${esc(coloredModel.id)}" title="${esc(t("clear"))}" aria-label="${esc(t("clearColorsOf", { name }))}">${ICONS.trash}</button></div>
          </li>`;
    }).join("")}</ul>
          <div class="row"><button type="button" class="btn btn-ghost" data-act="clear-all-colors3d">${ICONS.trash}${esc(t("clearAll3d"))}</button></div>` : `<p class="muted">${esc(t("noColored3d"))}</p>`}
        </section>
        <section class="box wide" aria-labelledby="set-mine">
          <h3 tabindex="-1" id="set-mine">${esc(t("myPages"))} <small>${myPages.length}/${MY_PAGES_LIMIT}</small></h3>
          <p class="hint">${esc(t("myPagesHelp", { n: MY_PAGES_LIMIT }))}</p>
          ${myPages.length ? `<ul class="data-tiles">${myPages.map((myPage) => {
      const page = pageById.get(`${MY_CATEGORY}/${myPage.s}`);
      if (!page) return "";
      return tile(page, `<a class="btn btn-ghost btn-small" href="#/p/${esc(pageId(page))}">${esc(t("open"))}</a><button type="button" class="btn btn-ghost btn-small icon-only" data-act="delete-mine" data-slug="${esc(myPage.s)}" title="${esc(t("deletePage"))}" aria-label="${esc(t("deleteNamed", { name: nameOf(page) }))}">${ICONS.trash}</button>`);
    }).join("")}</ul>
          <div class="row"><button type="button" class="btn btn-ghost" data-act="delete-all-mine">${ICONS.trash}${esc(t("deleteAllMine"))}</button></div>` : `<p class="muted">${esc(t("noMyPages"))}</p>`}
        </section>
        <section class="box" aria-labelledby="set-storage">
          <h3 tabindex="-1" id="set-storage">${esc(t("storageTitle"))}</h3>
          <table class="data-table"><tbody>${uses.map(([label, bytes]) => `<tr><th scope="row">${esc(label)}</th><td>${esc(formatBytes(bytes))}</td></tr>`).join("")}
            <tr class="total"><th scope="row">${esc(t("storageTotal"))}</th><td>${esc(formatBytes(total))}</td></tr></tbody></table>
          <p class="hint">${esc(t("sessionHelp"))}</p>
        </section>
        <section class="box" aria-labelledby="set-version">
          <h3 tabindex="-1" id="set-version">${esc(t("updatesTitle"))}</h3>
          <dl class="data-list">
            <div><dt>${esc(t("versionRunning"))}</dt><dd id="version-running">${esc(runningVersion() || "-")}</dd></div>
            ${hosted ? `<div><dt>${esc(t("versionServer"))}</dt><dd id="version-server">${esc(t("loading"))}</dd></div>` : ""}
          </dl>
          <p class="update-status" id="update-status" role="status"></p>
          <div class="row">
            <button type="button" class="btn btn-ghost" data-act="check-update"${hosted ? "" : " disabled"}>${ICONS.search}${esc(t("checkUpdates"))}</button>
            <button type="button" class="btn btn-ghost" data-act="refresh-site"${hosted ? "" : " disabled"}>${ICONS.rotateRight}${esc(t("refreshSite"))}</button>
          </div>
          <p class="hint">${esc(t(hosted ? "refreshSiteHelp" : "versionFile"))}</p>
        </section>
        <section class="box" aria-labelledby="set-offline">
          <h3 tabindex="-1" id="set-offline">${esc(t("offlineTitle"))}</h3>
          <p id="offline-status">${esc(t("loading"))}</p>
          <div class="row" id="offline-actions" hidden>
            <button type="button" class="btn btn-ghost" data-act="offline-refresh">${ICONS.download}${esc(t("offlineRefresh"))}</button>
            <button type="button" class="btn btn-ghost" data-act="offline-delete">${ICONS.trash}${esc(t("offlineDelete"))}</button>
          </div>
        </section>
        <section class="box" aria-labelledby="set-backup">
          <h3 tabindex="-1" id="set-backup">${esc(t("backupTitle"))}</h3>
          <p class="hint">${esc(t("backupHelp"))}</p>
          <div class="row">
            <button type="button" class="btn btn-ghost" data-act="export">${ICONS.download}${esc(t("exportData"))}</button>
            <label class="btn btn-ghost file-button">${ICONS.upload}${esc(t("importData"))}<input type="file" id="import-file" accept="application/json,.json"></label>
          </div>
        </section>
        <section class="box danger" aria-labelledby="set-danger">
          <h3 tabindex="-1" id="set-danger">${esc(t("dangerTitle"))}</h3>
          <p class="hint">${esc(t("dangerHelp"))}</p>
          <div class="row" id="clear-all-row"><button type="button" class="btn btn-danger" data-act="clear-all">${ICONS.trash}${esc(t("clearAll"))}</button></div>
          <div class="confirm" id="clear-all-confirm" role="alertdialog" aria-labelledby="clear-all-question" hidden>
            <p id="clear-all-question"><strong>${esc(t("clearAllConfirm"))}</strong></p>
            <div class="row">
              <button type="button" class="btn btn-danger" data-act="clear-all-yes">${esc(t("clearAllYes"))}</button>
              <button type="button" class="btn btn-ghost" data-act="clear-all-no">${esc(t("cancel"))}</button>
            </div>
          </div>
        </section>
      </div>`;
    const refresh = (message, focusSelector) => {
      if (message) toast(message);
      renderSettings();
      const target = app.querySelector(focusSelector) ?? app.querySelector("h2");
      if (target instanceof HTMLElement) target.focus();
    };
    const actions = {
      "reset-prefs": () => {
        resetPreferences();
        saveSettings();
        store.set("kidTip", null);
        refresh(t("prefsReset"), '[data-act="reset-prefs"]');
      },
      "clear-personal": (button) => {
        setText(button.dataset.field ?? "", "");
        saveSettings();
        refresh(t("clearedItem"), '[data-act="clear-personal"]');
      },
      "clear-print-list": () => {
        setPrintList([]);
        savePrintList();
        refresh(t("clearedItem"), "#set-print");
      },
      "clear-colors": (button) => {
        writeFills(button.dataset.id ?? "", []);
        refresh(t("clearedItem"), '[data-act="clear-colors"]');
      },
      "clear-all-colors": () => {
        coloredDrawings().forEach((record) => writeFills(record.id, []));
        refresh(t("clearedItem"), "#set-colors");
      },
      "clear-colors3d": (button) => {
        writeFills3d(button.dataset.id ?? "", {});
        refresh(t("clearedItem"), '[data-act="clear-colors3d"]');
      },
      "clear-all-colors3d": () => {
        coloredModels().forEach((coloredModel) => writeFills3d(coloredModel.id, {}));
        refresh(t("clearedItem"), "#set-colors3d");
      },
      "delete-mine": (button) => {
        deleteMyPages([button.dataset.slug ?? ""]);
        refresh(t("deleted"), '[data-act="delete-mine"]');
      },
      "delete-all-mine": () => {
        deleteMyPages(null);
        refresh(t("deleted"), "#set-mine");
      },
      "offline-refresh": async (button) => {
        const status = byId("offline-status", HTMLElement);
        button.disabled = true;
        try {
          await refreshOffline((done, count) => {
            status.textContent = t("offlineRefreshing", { i: done, n: count });
          });
          toast(t("offlineRefreshed"));
        } catch {
          toast(t("offlineRefreshError"));
        }
        if (onSettingsPage()) showOfflineStatus();
      },
      "check-update": async (button) => {
        const statusElement = byId("update-status", HTMLElement);
        button.disabled = true;
        statusElement.textContent = t("versionChecking");
        try {
          const updateCheck = await checkForUpdate();
          const serverElement = findById("version-server", HTMLElement);
          if (serverElement) serverElement.textContent = updateCheck.server;
          statusElement.textContent = updateCheck.newer ? t("updateFound", { v: updateCheck.server }) : t("upToDate");
        } catch {
          statusElement.textContent = t("checkError");
        }
        button.disabled = false;
      },
      "refresh-site": async (button) => {
        button.disabled = true;
        byId("update-status", HTMLElement).textContent = t("refreshing");
        await resetSite();
        location.reload();
      },
      "offline-delete": async () => {
        await removeOfflineCopy().catch(() => {
        });
        toast(t("offlineDeleted"));
        if (onSettingsPage()) showOfflineStatus();
      },
      export: () => {
        const date = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
        download(new Blob([JSON.stringify(backupData(), null, 1)], { type: "application/json" }), `be-to-mau-${date}.json`);
      },
      "clear-all": () => {
        byId("clear-all-row", HTMLElement).hidden = true;
        byId("clear-all-confirm", HTMLElement).hidden = false;
        query(app, '[data-act="clear-all-no"]', HTMLElement).focus();
      },
      "clear-all-no": () => {
        byId("clear-all-confirm", HTMLElement).hidden = true;
        byId("clear-all-row", HTMLElement).hidden = false;
        query(app, '[data-act="clear-all"]', HTMLElement).focus();
      },
      "clear-all-yes": async () => {
        await clearAllData();
        refresh(t("allCleared"), '[data-act="clear-all"]');
      }
    };
    queryAll(app, "[data-act]", HTMLButtonElement).forEach((button) => button.addEventListener("click", () => actions[button.dataset.act ?? ""]?.(button)));
    const importInput = byId("import-file", HTMLInputElement);
    importInput.addEventListener("change", async () => {
      const file = importInput.files?.[0];
      if (!file) return;
      let data = null;
      try {
        data = JSON.parse(await file.text());
      } catch {
      }
      if (!isRecord(data) || data.app !== "betomau") {
        toast(t("importError"));
        return;
      }
      refresh(importBackup(data) ? t("imported") : t("storageFull"), "#import-file");
    });
    async function showOfflineStatus() {
      const status = await offlineStatus().catch(() => ({ kind: "unsupported", files: 0, bytes: 0 }));
      if (!onSettingsPage()) return;
      const element = byId("offline-status", HTMLElement);
      const messages = { file: t("offlineFile"), unsupported: t("offlineUnsupported"), none: t("offlineNone"), on: t("offlineOn", { n: status.files }) };
      element.textContent = `${messages[status.kind]}${status.bytes ? ` ${t("offlineSize", { size: formatBytes(status.bytes) })}` : ""}`;
      const buttons = byId("offline-actions", HTMLElement);
      buttons.hidden = status.kind === "file" || status.kind === "unsupported";
      query(buttons, '[data-act="offline-refresh"]', HTMLButtonElement).disabled = false;
      query(buttons, '[data-act="offline-delete"]', HTMLElement).hidden = status.kind !== "on";
    }
    async function showServerVersion() {
      if (!hosted) return;
      const text = await checkForUpdate().then((updateCheck) => updateCheck.server, () => t("versionUnknown"));
      const serverElement = findById("version-server", HTMLElement);
      if (serverElement) serverElement.textContent = text;
    }
    showOfflineStatus();
    showServerVersion();
    paintColoredTiles(records);
  }
  async function paintColoredTiles(records) {
    for (const record of records) {
      if (!onSettingsPage()) return;
      const thumb = app.querySelector(`[data-colored="${CSS.escape(record.id)}"] .data-thumb`);
      if (!thumb) continue;
      try {
        const page = pageById.get(record.id);
        if (!page) continue;
        const drawing = await loadDrawing(page);
        const map = await regionMapFor(drawing);
        if (!thumb.isConnected) continue;
        thumb.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" aria-hidden="true">${drawing}<g>${fillLayerMarkup(map, record.f)}</g></svg>`;
      } catch {
      }
    }
  }

  // src/app/three-d-page.ts
  var SHEET_DRAWING_SIZE = 2048;
  var COLORED_SIZE = 2048;
  var STAGE_TOOLS = [["left", ICONS.rotateLeft, "rotateLeft"], ["right", ICONS.rotateRight, "rotateRight"], ["out", ICONS.zoomOut, "zoomOut"], ["in", ICONS.zoomIn, "zoomIn"]];
  var openStage = null;
  var shading = "cel";
  var autoTurn = true;
  var reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var modelPage = (modelEntry) => ({ c: "3d", s: modelEntry.id, vi: modelEntry.vi, en: modelEntry.en, l: 3 });
  var modelName = (modelEntry) => lang === "vi" ? modelEntry.vi : modelEntry.en;
  var otherModelName = (modelEntry) => lang === "vi" ? modelEntry.en : modelEntry.vi;
  var partName = (partInfo) => lang === "vi" ? partInfo.vi : partInfo.en;
  function closeThreeD() {
    openStage?.dispose();
    openStage = null;
    delete window.BCB_3D_TEST;
  }
  function renderThreeD(id) {
    closeThreeD();
    if (!id) {
      renderGallery();
      return;
    }
    const modelEntry = modelEntryById(id);
    if (modelEntry) renderEditor(modelEntry);
    else go("#/3d");
  }
  function renderGallery() {
    document.title = `${t("threeD")} - ${t("brand")}`;
    app.innerHTML = `
      <div class="section-head"><h2>${esc(t("threeD"))}</h2><a class="btn btn-ghost" href="#/">${ICONS.left}${esc(t("back"))}</a></div>
      <p class="hint three-d-intro">${esc(t("threeDIntro"))}</p>
      <div class="model-cards">${modelEntries.map((modelEntry) => `<a class="model-card" href="#/3d/${esc(modelEntry.id)}" data-model="${esc(modelEntry.id)}">
          <img src="${esc(modelThumbUrl(modelEntry.id))}" alt="" width="360" height="360" loading="lazy" decoding="async">
          <strong>${esc(modelName(modelEntry))}</strong><small>${esc(otherModelName(modelEntry))}</small>
        </a>`).join("")}</div>`;
  }
  function inkBox(canvas) {
    const context = canvas.getContext("2d");
    const { width, height } = canvas;
    if (!context || !width || !height) return [0, 0, 800, 800];
    const { data } = context.getImageData(0, 0, width, height);
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if ((data[i] ?? 255) < 245 || (data[i + 1] ?? 255) < 245 || (data[i + 2] ?? 255) < 245) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return [0, 0, 800, 800];
    const units = (pixels) => Math.round(pixels * 8e3 / width) / 10;
    return [units(minX), units(minY), units(maxX - minX + 1), units(maxY - minY + 1)];
  }
  var canvasToPng = (canvas) => new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("PNG export failed")), "image/png"));
  async function renderEditor(modelEntry) {
    const id = modelEntry.id;
    const hash = `#/3d/${id}`;
    const page = modelPage(modelEntry);
    const index = modelEntries.indexOf(modelEntry);
    const prev = modelEntries[(index - 1 + modelEntries.length) % modelEntries.length] ?? modelEntry;
    const next = modelEntries[(index + 1) % modelEntries.length] ?? modelEntry;
    document.title = `${modelName(modelEntry)} - ${t("threeD")} - ${t("brand")}`;
    app.innerHTML = `
      <div class="editor-head">
        <a class="btn btn-ghost back" href="#/3d">${ICONS.left}${esc(t("threeD"))}</a>
        <h1>${esc(modelName(modelEntry))}<small>${esc(otherModelName(modelEntry))} - ${esc(t("modelOf", { i: index + 1, n: modelEntries.length }))}</small></h1>
        ${speechSupported ? `<button type="button" class="btn btn-ghost" data-action="speak" title="${esc(t("speak"))}" aria-label="${esc(t("speak"))}">${ICONS.speaker}</button>` : ""}
        <a class="btn btn-ghost" href="#/3d/${esc(prev.id)}" title="${esc(t("prevModel"))}" aria-label="${esc(t("prevModel"))}">${ICONS.left}</a>
        <a class="btn btn-ghost" href="#/3d/${esc(next.id)}" title="${esc(t("nextModel"))}" aria-label="${esc(t("nextModel"))}">${ICONS.right}</a>
      </div>
      <div class="editor three-d-editor">
        <div class="stage-col">
          <div class="stage-space">
            <div class="stage-home">
              <div class="stage3d" id="stage3d">
                <canvas id="view3d" tabindex="0" role="img" aria-label="${esc(t("threeDView"))}"></canvas>
                <p class="stage-message" id="stage-message">${esc(t("loading"))}</p>
              </div>
              <div class="stage-tools">
                ${STAGE_TOOLS.map(([name, icon, label]) => `<button type="button" data-turn="${name}" title="${esc(t(label))}" aria-label="${esc(t(label))}">${icon}</button>`).join("")}
              </div>
            </div>
          </div>
          <div class="quick-name box" id="quick-name"></div>
        </div>
        ${panelMarkup({
      actionBar: `<button type="button" class="btn btn-big" data-action="print">${ICONS.print}${esc(t("print3d"))}</button>`,
      print: formatLinksMarkup(`<button type="button" class="btn btn-link" data-action="png">${ICONS.download}${esc(t("savePage3d"))}</button>
                <button type="button" class="btn btn-link" data-action="colored">${ICONS.image}${esc(t("saveColored3d"))}</button>`),
      color: `${colorToolsMarkup(t("threeDHint"))}
              <div class="opt view-options">
                ${switchMarkup('data-view-option="shading"', t("shading"), shading === "cel")}
                ${switchMarkup(`data-view-option="auto-turn"${reducedMotion() ? " disabled" : ""}`, t("autoTurn"), autoTurn && !reducedMotion())}
              </div>
              <details class="part-list"><summary>${esc(t("partList"))}</summary><div class="part-buttons" id="part-buttons"></div></details>`,
      custom: sheetOptionsMarkup(page)
    })}
      </div>`;
    const stageElement = byId("stage3d", HTMLElement);
    const canvas = byId("view3d", HTMLCanvasElement);
    const messageElement = byId("stage-message", HTMLElement);
    const controls = queryAll(app, ".three-d-editor button, .three-d-editor input", HTMLElement);
    const setControlsEnabled = (on) => controls.forEach((control) => {
      if (control instanceof HTMLButtonElement || control instanceof HTMLInputElement) control.disabled = !on || control.dataset.viewOption === "auto-turn" && reducedMotion();
    });
    setControlsEnabled(false);
    placeEditorParts();
    fitEditorToScreen();
    const selectTab = bindPanelTabs(app, "panelTab3d", () => {
    });
    selectTab(storedPanelTab("panelTab3d") ?? "color");
    bindOptions(query(app, ".three-d-editor", HTMLElement), () => {
    });
    app.querySelector('[data-action="speak"]')?.addEventListener("click", () => speakName(page));
    try {
      await loadScript("assets/three-d.js");
    } catch {
      if (location.hash !== hash) return;
      messageElement.innerHTML = `<span role="alert">${esc(t("loadError"))}</span> <button type="button" class="btn" data-action="retry">${esc(t("retry"))}</button>`;
      query(messageElement, '[data-action="retry"]', HTMLElement).addEventListener("click", () => renderEditor(modelEntry));
      return;
    }
    if (location.hash !== hash || !canvas.isConnected) return;
    let partInfos = [];
    let partColors = {};
    const stepHistory = createStepHistory();
    const library = window.BCB_3D;
    let stage;
    try {
      if (!library) throw new Error("three-d.js is not loaded");
      stage = library.createStage(canvas, { onTap: (key) => {
        if (key) fillPart(key);
      } });
    } catch {
      messageElement.innerHTML = `<span role="alert">${esc(t("webglError"))}</span>`;
      return;
    }
    openStage = stage;
    messageElement.hidden = true;
    setControlsEnabled(true);
    const applyColors = (nextColors, animateKey) => {
      for (const partInfo of partInfos) stage.setColor(partInfo.key, nextColors[partInfo.key] ?? partInfo.base, partInfo.key === animateKey);
      partColors = nextColors;
      writeFills3d(id, partColors);
      renderPartButtons();
    };
    const change = (nextColors, animateKey) => {
      const before = partColors;
      recordStep(stepHistory, { undo: () => applyColors(before, null), redo: () => applyColors(nextColors, null) });
      applyColors(nextColors, animateKey);
    };
    function fillPart(key) {
      const partInfo = partInfos.find((partInfo2) => partInfo2.key === key);
      if (!partInfo) return;
      const nextColors = { ...partColors };
      if (activeColor === ERASER) delete nextColors[key];
      else nextColors[key] = activeColor;
      if ((nextColors[key] ?? "") === (partColors[key] ?? "")) return;
      change(nextColors, reducedMotion() ? null : key);
      if (query(app, "#tab-color", HTMLElement).getAttribute("aria-selected") !== "true") selectTab("color");
      announce(activeColor === ERASER ? t("partErased", { part: partName(partInfo) }) : t("partColored", { part: partName(partInfo), color: colorName(activeColor) }));
    }
    const partListElement = byId("part-buttons", HTMLElement);
    function renderPartButtons() {
      partListElement.innerHTML = partInfos.map((partInfo) => `<button type="button" class="part-button" data-part="${esc(partInfo.key)}"><span class="dot" style="background:${esc(partColors[partInfo.key] ?? partInfo.base)}"></span>${esc(partName(partInfo))}</button>`).join("");
    }
    partListElement.addEventListener("click", (event) => {
      const button = event.target instanceof Element ? event.target.closest("[data-part]") : null;
      if (button instanceof HTMLElement && button.dataset.part) fillPart(button.dataset.part);
    });
    partInfos = stage.show(id);
    const knownKeys = new Set(partInfos.map((partInfo) => partInfo.key));
    partColors = Object.fromEntries(Object.entries(readFills3d(id)).filter(([key]) => knownKeys.has(key)));
    for (const partInfo of partInfos) stage.setColor(partInfo.key, partColors[partInfo.key] ?? partInfo.base, false);
    stage.setShading(shading);
    stage.setAutoTurn(autoTurn);
    renderPartButtons();
    new ResizeObserver(() => stage.resize()).observe(stageElement);
    window.BCB_3D_TEST = { partPoint: (key) => stage.partPoint(key), orbit: () => stage.orbit(), parts: () => partInfos };
    const bindEditorPalette = () => {
      const palette = query(app, ".three-d-editor .palette", HTMLElement);
      palette.innerHTML = paletteMarkup(PALETTE);
      bindPalette(palette);
      queryAll(palette, "[data-color]", HTMLElement).forEach((button) => button.addEventListener("click", () => stage.poke()));
    };
    bindEditorPalette();
    const turns = {
      left: () => stage.rotateBy(-Math.PI / 6, 0),
      right: () => stage.rotateBy(Math.PI / 6, 0),
      out: () => stage.zoomBy(1 / 1.2),
      in: () => stage.zoomBy(1.2)
    };
    const turn = (name) => {
      stage.poke();
      turns[name]?.();
    };
    queryAll(app, ".stage-tools [data-turn]", HTMLElement).forEach((button) => button.addEventListener("click", () => turn(button.dataset.turn ?? "")));
    queryAll(app, "[data-view-option]", HTMLInputElement).forEach((input) => input.addEventListener("change", () => {
      if (input.dataset.viewOption === "shading") {
        shading = input.checked ? "cel" : "flat";
        stage.setShading(shading);
      } else {
        autoTurn = input.checked;
        stage.setAutoTurn(autoTurn);
      }
    }));
    const sheetSvg = async () => {
      const font = await loadLettering();
      const lineArt = stage.snapshot(SHEET_DRAWING_SIZE, true);
      return buildSheet(font, { ...page, b: inkBox(lineArt) }, `<image href="${lineArt.toDataURL("image/png")}" x="0" y="0" width="800" height="800"/>`);
    };
    const openKid = () => {
      const home = query(app, ".stage-home", HTMLElement);
      openKidShell({
        content: stageElement,
        undo: () => undoStep(stepHistory),
        redo: () => redoStep(stepHistory),
        speak: speechSupported ? () => speakName(page) : null,
        tools: STAGE_TOOLS.map(([name, icon, label]) => ({ name, icon, label: t(label), run: () => turn(name) })),
        onLeave: () => {
          stageElement.style.width = "";
          stageElement.style.height = "";
          home.prepend(stageElement);
        },
        onClosed: () => {
          stage.resize();
          bindEditorPalette();
          stageElement.scrollIntoView({ block: "nearest" });
        }
      });
      stage.poke();
    };
    const actions = {
      undo: () => undoStep(stepHistory),
      redo: () => redoStep(stepHistory),
      clear: () => {
        if (!Object.keys(partColors).length) return;
        change({}, null);
        toast(t("cleared"));
      },
      "kid-mode": openKid,
      print: async () => printSheets([await sheetSvg()]),
      png: async () => download(await svgToPng(await sheetSvg(), 300), `${id}-3d.png`),
      colored: async () => download(await canvasToPng(stage.snapshot(COLORED_SIZE, false)), `${id}-3d-colored.png`),
      reset: () => {
        resetSettings();
        saveSettings();
        renderThreeD(id);
      }
    };
    queryAll(app, ".panel [data-action]", HTMLElement).forEach((button) => button.addEventListener("click", () => actions[button.dataset.action ?? ""]?.()));
  }

  // src/app/router.ts
  var lastRoute = "";
  function route() {
    const hash = location.hash || "#/";
    const [, view, ...rest] = hash.slice(1).split("/");
    const sameGallery = lastRoute.startsWith("#/c/") || lastRoute === "#/" || lastRoute === "";
    if (!(sameGallery && (view === "c" || !view))) galleryState.limit = PAGE_SIZE;
    const sameView = lastRoute === hash;
    lastRoute = hash;
    document.body.classList.toggle("editor-open", view === "p" || view === "3d" && Boolean(rest[0]));
    if (view !== "p") document.title = `${t("brand")} - ${t("tagline")}`;
    if (view !== "3d") closeThreeD();
    if (view === "p") renderPage(rest.join("/"));
    else if (view === "3d") renderThreeD(rest[0]);
    else if (view === "c") renderHome(rest[0]);
    else if (view === "b") renderBooklet(rest[0]);
    else if (view === "print") renderPrintList();
    else if (view === "photo") renderPhoto();
    else if (view === "about") renderAbout();
    else if (view === "settings") renderSettings();
    else renderHome(null);
    if (view === "booklets") {
      document.getElementById("booklets")?.scrollIntoView({ block: "start" });
      find(document, "[data-booklet-add]", HTMLElement)?.focus({ preventScroll: true });
    } else if (view === "settings" && rest[0] === "updates") {
      const heading = find(document, "#set-version", HTMLElement);
      heading?.closest("section")?.scrollIntoView({ block: "start" });
      heading?.focus({ preventScroll: true });
    } else if (!sameView) {
      window.scrollTo(0, 0);
    }
  }

  // src/app/version.ts
  function showVersion() {
    const version = window.BCB_VERSION;
    const footer = find(document, "footer.site-footer", HTMLElement);
    if (!version || !footer) return;
    const line = document.createElement("p");
    line.className = "site-version";
    line.innerHTML = `<a href="#/settings/updates"><span data-i18n="version">${esc(t("version"))}</span> ${esc(version)}</a>`;
    footer.append(line);
  }

  // src/entries/app.ts
  function start() {
    loadState();
    installPrintShortcut();
    narrowQuery.addEventListener?.("change", placeEditorParts);
    setViewHandler(route);
    showVersion();
    queryAll(document, "[data-lang]", HTMLElement).forEach((button) => button.addEventListener("click", () => {
      const value = button.dataset.lang;
      if (isLang(value)) setLang(value);
      store.set("lang", lang);
      applyLanguage();
      route();
    }));
    document.addEventListener("keydown", (event) => {
      const target = event.target;
      if (target instanceof Element && target.closest('input, textarea, [role="tablist"]') || document.body.classList.contains("kid-open")) return;
      const hash = location.hash;
      if (!hash.startsWith("#/p/")) return;
      if (event.key === "ArrowLeft") find(app, '.editor-head a[href^="#/p/"]', HTMLElement)?.click();
      if (event.key === "ArrowRight") queryAll(app, '.editor-head a[href^="#/p/"]', HTMLElement).pop()?.click();
    });
    installOffline();
    window.addEventListener("hashchange", route);
    applyLanguage();
    savePrintList();
    route();
    loadFont();
  }
  if (!window.BCB_REFRESHING) start();
})();
