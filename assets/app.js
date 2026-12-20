(() => {
  'use strict';

  const { categories, pages } = window.CATALOG;
  const pageById = new Map(pages.map(page => [`${page.c}/${page.s}`, page]));
  const categoryById = new Map(categories.map(category => [category.id, category]));
  const app = document.getElementById('app');
  const printRoot = document.getElementById('print-root');

  // ---------- strings ----------

  const STRINGS = {
    vi: {
      brand: 'Bé Tô Màu',
      tagline: 'Tranh tô màu cho bé 2-4 tuổi',
      printList: 'Danh sách in',
      footerNote: 'Tranh vẽ gốc, miễn phí cho gia đình và lớp học. In khổ A4, tô bằng bút sáp hoặc tô ngay trên máy.',
      heroTitle: 'Tranh tô màu cho bé yêu',
      heroText: '{n} tranh nét to, rõ ràng, dễ tô cho bé 2-4 tuổi. Chọn tranh, thêm tên bé, in ngay khổ A4 hoặc tô màu trực tiếp trên máy.',
      random: 'Tranh ngẫu nhiên',
      search: 'Tìm tranh: mèo, xe, táo...',
      allAges: 'Mọi lứa tuổi',
      level1: '2 tuổi', level2: '3 tuổi', level3: '4 tuổi',
      topics: 'Chủ đề',
      allPages: 'Tất cả tranh',
      results: 'Kết quả tìm kiếm',
      pagesCount: '{n} tranh',
      showMore: 'Xem thêm',
      noResults: 'Không tìm thấy tranh nào.',
      back: 'Quay lại',
      prev: 'Tranh trước',
      next: 'Tranh tiếp',
      print: 'In tranh này',
      addToList: 'Thêm vào danh sách in',
      inList: 'Bỏ khỏi danh sách in',
      downloadPng: 'Tải PNG',
      downloadSvg: 'Tải SVG',
      colorOnScreen: 'Tô màu trên máy',
      colorHint: 'Chọn màu rồi chạm vào hình để tô. Màu tô cũng được in ra.',
      undo: 'Hoàn tác',
      clearColors: 'Xóa màu',
      pageOptions: 'Tùy chọn trang in',
      header: 'Tiêu đề trang',
      headerTitleDefault: 'Bé tô màu',
      headerPlaceholder: 'Bé tô màu',
      nameLine: 'Dòng tên bé và ngày',
      childName: 'Tên bé (để trống cho bé tự viết)',
      nameLabel: 'Tên bé:',
      dateLabel: 'Ngày:',
      label: 'Tên tranh',
      styleOutline: 'Chữ rỗng để tô',
      styleSolid: 'Chữ đậm',
      styleDotted: 'Chữ chấm để đồ',
      langVi: 'Tiếng Việt', langEn: 'English', langBoth: 'Cả hai',
      upper: 'Viết hoa',
      footer: 'Lời khen cuối trang',
      footerDefault: 'Bé giỏi lắm!',
      stars: 'Ngôi sao khen thưởng',
      frame: 'Khung viền',
      frameNone: 'Không', frameRounded: 'Bo tròn', frameDouble: 'Viền đôi', frameDashed: 'Nét đứt', frameStars: 'Ngôi sao',
      paper: 'Khổ giấy',
      resetOptions: 'Đặt lại mặc định',
      printAll: 'In tất cả',
      clearList: 'Xóa danh sách',
      emptyList: 'Danh sách in đang trống. Bấm dấu + trên tranh để thêm.',
      cover: 'Thêm trang bìa',
      coverTitle: 'Sách tô màu của bé',
      addCategory: 'Thêm cả chủ đề vào danh sách in',
      added: 'Đã thêm vào danh sách in',
      removed: 'Đã bỏ khỏi danh sách in',
      addedN: 'Đã thêm {n} tranh vào danh sách in',
      preparing: 'Đang chuẩn bị trang in...',
      loading: 'Đang tải...',
      printListHint: 'Các tranh sẽ được in theo thứ tự này, mỗi tranh một trang, cùng tùy chọn tiêu đề, tên tranh và lời khen.',
      moveUp: 'Lên', moveDown: 'Xuống', remove: 'Bỏ',
      pageOf: 'Tranh {i}/{n}',
      offlineReady: 'Đã lưu toàn bộ tranh, giờ có thể dùng không cần mạng',
    },
    en: {
      brand: 'Baby Coloring Book',
      tagline: 'Coloring pages for kids aged 2-4',
      printList: 'Print list',
      footerNote: 'Original drawings, free for families and classrooms. Print on A4 or Letter, color with crayons or right on screen.',
      heroTitle: 'Coloring pages for little ones',
      heroText: '{n} bold, simple pages that are easy to color for kids aged 2-4. Pick a page, add your child\'s name, print it, or color it on screen.',
      random: 'Surprise me',
      search: 'Search: cat, car, apple...',
      allAges: 'All ages',
      level1: 'Age 2', level2: 'Age 3', level3: 'Age 4',
      topics: 'Topics',
      allPages: 'All pages',
      results: 'Search results',
      pagesCount: '{n} pages',
      showMore: 'Show more',
      noResults: 'No pages found.',
      back: 'Back',
      prev: 'Previous',
      next: 'Next',
      print: 'Print this page',
      addToList: 'Add to print list',
      inList: 'Remove from print list',
      downloadPng: 'Download PNG',
      downloadSvg: 'Download SVG',
      colorOnScreen: 'Color on screen',
      colorHint: 'Pick a color, then tap a shape to fill it. Colors are printed too.',
      undo: 'Undo',
      clearColors: 'Clear colors',
      pageOptions: 'Page options',
      header: 'Page title',
      headerTitleDefault: 'My Coloring Page',
      headerPlaceholder: 'My Coloring Page',
      nameLine: 'Name and date line',
      childName: 'Child\'s name (leave empty to write by hand)',
      nameLabel: 'Name:',
      dateLabel: 'Date:',
      label: 'Picture name',
      styleOutline: 'Outline to color',
      styleSolid: 'Solid',
      styleDotted: 'Dotted to trace',
      langVi: 'Tiếng Việt', langEn: 'English', langBoth: 'Both',
      upper: 'Uppercase',
      footer: 'Praise at the bottom',
      footerDefault: 'Great job!',
      stars: 'Reward stars',
      frame: 'Border',
      frameNone: 'None', frameRounded: 'Rounded', frameDouble: 'Double', frameDashed: 'Dashed', frameStars: 'Stars',
      paper: 'Paper',
      resetOptions: 'Reset to defaults',
      printAll: 'Print all',
      clearList: 'Clear list',
      emptyList: 'Your print list is empty. Tap + on a page to add it.',
      cover: 'Add a cover page',
      coverTitle: 'My Coloring Book',
      addCategory: 'Add whole topic to print list',
      added: 'Added to print list',
      removed: 'Removed from print list',
      addedN: 'Added {n} pages to the print list',
      preparing: 'Preparing pages...',
      loading: 'Loading...',
      printListHint: 'Pages print in this order, one per sheet, with the same title, picture name and praise options.',
      moveUp: 'Up', moveDown: 'Down', remove: 'Remove',
      pageOf: 'Page {i}/{n}',
      offlineReady: 'All pages saved, the site now works without internet',
    },
  };

  const store = {
    get(key, fallback) {
      try {
        const value = localStorage.getItem(`bcb:${key}`);
        return value === null ? fallback : JSON.parse(value);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try { localStorage.setItem(`bcb:${key}`, JSON.stringify(value)); } catch { /* storage full or blocked */ }
    },
  };

  let lang = store.get('lang', (navigator.language || '').toLowerCase().startsWith('vi') ? 'vi' : 'en');
  const t = (key, vars = {}) => (STRINGS[lang][key] ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  const nameOf = (page, language = lang) => (language === 'vi' ? page.vi : page.en);
  const otherName = page => (lang === 'vi' ? page.en : page.vi);
  const categoryName = category => (lang === 'vi' ? category.vi : category.en);
  const pageId = page => `${page.c}/${page.s}`;
  const pageUrl = page => `pages/${page.c}/${page.s}.svg`;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ---------- settings ----------

  const DEFAULT_SETTINGS = {
    paper: 'a4',
    header: true,
    title: '',
    nameLine: true,
    childName: '',
    label: true,
    labelStyle: 'outline',
    labelLang: 'auto',
    upper: false,
    footer: true,
    footerText: '',
    stars: true,
    frame: 'rounded',
    cover: true,
  };
  let settings = { ...DEFAULT_SETTINGS, ...store.get('settings', {}) };
  const saveSettings = () => store.set('settings', settings);

  let printList = store.get('printList', []).filter(id => pageById.has(id));
  const savePrintList = () => {
    store.set('printList', printList);
    document.getElementById('print-count').textContent = printList.length;
  };

  // ---------- helpers ----------

  const normalize = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const searchIndex = new Map(pages.map(page => [page, normalize(`${page.vi} ${page.en} ${page.s.replace(/-/g, ' ')} ${categoryById.get(page.c).vi} ${categoryById.get(page.c).en}`)]));

  function toast(message) {
    document.querySelector('.toast')?.remove();
    const div = document.createElement('div');
    div.className = 'toast';
    div.textContent = message;
    document.body.appendChild(div);
    setTimeout(() => div.remove(), 2200);
  }

  // Loads a classic script once and resolves when it has run. Unlike fetch, a script tag also works when
  // the site is opened straight from disk (file://), so drawings and the font ship as scripts.
  const scriptPromises = new Map();
  function loadScript(src) {
    if (!scriptPromises.has(src)) {
      scriptPromises.set(src, new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = () => {
          scriptPromises.delete(src);
          script.remove();
          reject(new Error(`Could not load ${src}`));
        };
        document.head.appendChild(script);
      }));
    }
    return scriptPromises.get(src);
  }

  // Resolves to the inner markup of a page's root <svg>, from its topic's drawing bundle.
  async function loadDrawing(page) {
    const id = pageId(page);
    if (!window.BCB_DRAWINGS?.[id]) await loadScript(`data/${page.c}.js`);
    const drawing = window.BCB_DRAWINGS?.[id];
    if (drawing === undefined) throw new Error(`Missing drawing ${id}`);
    return drawing;
  }

  let fontPromise = null;
  function loadFont() {
    fontPromise ??= loadScript('assets/font-data.js').then(() => {
      const binary = atob(window.BCB_FONT);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return window.opentype.parse(bytes.buffer);
    });
    fontPromise.catch(() => { fontPromise = null; });
    return fontPromise;
  }

  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const ICONS = {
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
    brush: '<svg viewBox="0 0 24 24"><path d="M18 3l3 3-9 9-3-3zM9 12c-3 0-5 2-5 5 0 1-1 2-2 2 2 2 7 2 8-1 1-2 1-4-1-6z"/></svg>',
  };

  // ---------- sheet drawing (all text becomes vector paths) ----------

  const PAPER = { a4: { w: 2100, h: 2970, css: 'A4 portrait' }, letter: { w: 2159, h: 2794, css: 'letter portrait' } };
  const INK = '#222';

  // Returns path data for text centered in box. The size shrinks to fit the box width; the baseline is
  // placed from the font's cap height so words with and without accents share one baseline.
  function textPath(font, text, box, capHeight) {
    if (!text.trim()) return null;
    const unitsPerEm = font.unitsPerEm;
    const capRatio = (font.tables.os2?.sCapHeight || unitsPerEm * 0.7) / unitsPerEm;
    let size = capHeight / capRatio;
    const width = font.getAdvanceWidth(text, size);
    if (width > box.w) size *= box.w / width;
    const path = font.getPath(text, 0, 0, size);
    const bb = path.getBoundingBox();
    const x = box.x + (box.w - (bb.x2 - bb.x1)) / 2 - bb.x1;
    const y = box.y + (box.h + size * capRatio) / 2;
    return { d: font.getPath(text, x, y, size).toPathData(1), size };
  }

  function textMarkup(font, text, box, capHeight, style, group) {
    const result = textPath(font, text, box, capHeight);
    if (!result) return '';
    const { d, size } = result;
    if (style === 'solid') return `<path d="${d}" fill="${INK}"/>`;
    if (style === 'dotted') {
      const w = Math.max(9, size * 0.05);
      return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0.1 ${(w * 2.2).toFixed(1)}"/>`;
    }
    const outer = Math.max(14, size * 0.12);
    const ring = Math.max(8, size * 0.035);
    return `<g data-colorable="${group}" stroke-linejoin="round"><path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="${outer.toFixed(1)}"/><path d="${d}" fill="#fff" stroke="#fff" stroke-width="${(outer - 2 * ring).toFixed(1)}"/></g>`;
  }

  function starPoints(cx, cy, r) {
    return Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.5 : r;
      return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
    }).join(' ');
  }
  const star = (cx, cy, r, sw = 9) => `<polygon points="${starPoints(cx, cy, r)}" fill="#fff" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;

  function frameMarkup(W, H, frame) {
    const m = 90;
    const rect = (inset, sw, extra = '') => `<rect x="${m + inset}" y="${m + inset}" width="${W - 2 * (m + inset)}" height="${H - 2 * (m + inset)}" rx="${Math.max(20, 70 - inset)}" fill="none" stroke="${INK}" stroke-width="${sw}"${extra}/>`;
    switch (frame) {
      case 'rounded': return rect(0, 10);
      case 'double': return rect(0, 12) + rect(26, 7);
      case 'dashed': return rect(0, 10, ' stroke-dasharray="36 26" stroke-linecap="round"');
      case 'stars': {
        const corners = [[m + 20, m + 20], [W - m - 20, m + 20], [m + 20, H - m - 20], [W - m - 20, H - m - 20]];
        return rect(0, 10) + `<g data-colorable="frame">${corners.map(([x, y]) => star(x, y, 62)).join('')}</g>`;
      }
      default: return '';
    }
  }

  function labelLines(page) {
    const mode = settings.labelLang === 'auto' ? lang : settings.labelLang;
    const transform = s => (settings.upper ? s.toLocaleUpperCase(mode === 'en' ? 'en' : 'vi') : s);
    if (mode === 'both') {
      const lines = [transform(page.vi)];
      if (page.en && page.en !== page.vi) lines.push(transform(page.en));
      return lines;
    }
    return [transform(nameOf(page, mode))];
  }

  function headerMarkup(font, W, top, title) {
    let out = '';
    let y = top;
    if (settings.header) {
      const titleBox = { x: 380, y, w: W - 760, h: 210 };
      out += textMarkup(font, title, titleBox, 104, 'outline', 'header');
      out += `<g data-colorable="header">${star(260, y + 105, 62)}${star(W - 260, y + 105, 62)}</g>`;
      y += 230;
    }
    if (settings.nameLine) {
      const nameLabel = t('nameLabel');
      const dateLabel = t('dateLabel');
      const labelSize = 58;
      const baseline = y + 80;
      const nameWidth = font.getAdvanceWidth(nameLabel, labelSize);
      const dateWidth = font.getAdvanceWidth(dateLabel, labelSize);
      const left = 200;
      const dateX = W * 0.62;
      out += `<path d="${font.getPath(nameLabel, left, baseline, labelSize).toPathData(1)}" fill="${INK}"/>`;
      out += `<path d="${font.getPath(dateLabel, dateX, baseline, labelSize).toPathData(1)}" fill="${INK}"/>`;
      const dots = 'stroke-dasharray="0.1 22" stroke-linecap="round"';
      out += `<path d="M${left + nameWidth + 24} ${baseline + 6} H${dateX - 70}" stroke="#666" stroke-width="9" ${dots} fill="none"/>`;
      out += `<path d="M${dateX + dateWidth + 24} ${baseline + 6} H${W - 200}" stroke="#666" stroke-width="9" ${dots} fill="none"/>`;
      const childName = settings.childName.trim();
      if (childName) {
        const box = { x: left + nameWidth + 30, y: baseline - 90, w: dateX - 100 - (left + nameWidth + 30), h: 100 };
        const name = textPath(font, childName, box, 52);
        if (name) out += `<path d="${name.d}" fill="${INK}"/>`;
      }
      y += 120;
    }
    return { markup: out, bottom: y };
  }

  function footerMarkup(font, W, bottom) {
    if (!settings.footer) return { markup: '', top: bottom };
    const text = settings.footerText.trim() || t('footerDefault');
    const size = 64 / ((font.tables.os2?.sCapHeight || 700) / font.unitsPerEm);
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
      out += '</g>';
    }
    return { markup: out, top: baseline - 120 };
  }

  // Builds one printable sheet as an SVG string: optional frame, header, the drawing, its name and a
  // footer, laid out top to bottom with the drawing taking all remaining space.
  function buildSheet(font, page, drawingInner) {
    const { w: W, h: H } = PAPER[settings.paper] ?? PAPER.a4;
    const inner = 170;
    const title = settings.title.trim() || t('headerTitleDefault');
    const header = headerMarkup(font, W, inner, title);
    const footer = footerMarkup(font, W, H - inner + 40);
    let labelMarkup = '';
    let labelTop = footer.top;
    if (settings.label) {
      const lines = labelLines(page);
      const heights = lines.length === 2 ? [230, 160] : [270];
      const caps = lines.length === 2 ? [118, 76] : [140];
      labelTop = footer.top - heights.reduce((a, b) => a + b, 0) - 10;
      let y = labelTop;
      lines.forEach((line, i) => {
        labelMarkup += textMarkup(font, line, { x: 220, y, w: W - 440, h: heights[i] }, caps[i], settings.labelStyle, `label${i}`);
        y += heights[i];
      });
    }
    const areaTop = header.bottom + 30;
    const areaBottom = labelTop - 20;
    const size = Math.max(600, Math.min(W - 2 * inner - 40, areaBottom - areaTop));
    const x = (W - size) / 2;
    const y = areaTop + Math.max(0, (areaBottom - areaTop - size) / 2);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" data-page="${esc(pageId(page))}">`
      + `<rect width="${W}" height="${H}" fill="#fff"/>`
      + frameMarkup(W, H, settings.frame)
      + header.markup
      + `<g data-colorable="drawing"><svg x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" viewBox="0 0 800 800">${drawingInner}</svg></g>`
      + labelMarkup
      + footer.markup
      + '</svg>';
  }

  function buildCover(font, coverPages, drawings) {
    const { w: W, h: H } = PAPER[settings.paper] ?? PAPER.a4;
    let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#fff"/>`;
    out += frameMarkup(W, H, settings.frame === 'none' ? 'rounded' : settings.frame);
    const coverTitle = settings.title.trim() && settings.title.trim() !== t('headerTitleDefault') ? settings.title.trim() : t('coverTitle');
    out += textMarkup(font, coverTitle, { x: 220, y: 260, w: W - 440, h: 330 }, 170, 'outline', 'header');
    const childName = settings.childName.trim();
    if (childName) {
      out += textMarkup(font, childName, { x: 300, y: 620, w: W - 600, h: 260 }, 140, 'outline', 'label0');
    } else {
      const nameLabel = t('nameLabel');
      const width = font.getAdvanceWidth(nameLabel, 90);
      out += `<path d="${font.getPath(nameLabel, 300, 800, 90).toPathData(1)}" fill="${INK}"/>`;
      out += `<path d="M${300 + width + 30} 806 H${W - 300}" stroke="#666" stroke-width="10" stroke-dasharray="0.1 26" stroke-linecap="round" fill="none"/>`;
    }
    const cell = 720;
    const gap = 80;
    const left = (W - 2 * cell - gap) / 2;
    const top = 1000;
    drawings.slice(0, 4).forEach((inner, i) => {
      const x = left + (i % 2) * (cell + gap);
      const y = top + Math.floor(i / 2) * (cell + gap);
      out += `<g data-colorable="drawing"><svg x="${x}" y="${y}" width="${cell}" height="${cell}" viewBox="0 0 800 800">${inner}</svg></g>`;
    });
    out += `<g data-colorable="footer">${[0, 1, 2, 3, 4].map(i => star(W / 2 + (i - 2) * 170, H - 330, 60)).join('')}</g>`;
    return out + '</svg>';
  }

  // ---------- printing and export ----------

  function setPageSize() {
    let style = document.getElementById('page-size-style');
    if (!style) {
      style = document.createElement('style');
      style.id = 'page-size-style';
      document.head.appendChild(style);
    }
    style.textContent = `@page { size: ${(PAPER[settings.paper] ?? PAPER.a4).css}; margin: 0; }`;
  }

  function printSheets(svgStrings) {
    setPageSize();
    printRoot.innerHTML = svgStrings.map(svg => `<div class="print-sheet">${svg}</div>`).join('');
    const cleanup = () => {
      printRoot.innerHTML = '';
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  }

  function serialize(svgElement) {
    return new XMLSerializer().serializeToString(svgElement);
  }

  function svgToPng(svgText, width) {
    return new Promise((resolve, reject) => {
      const [, , vw, vh] = svgText.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
      const height = Math.round((width * vh) / vw);
      const image = new Image();
      const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }));
      image.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(image, 0, 0, width, height);
        URL.revokeObjectURL(url);
        canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('PNG export failed'))), 'image/png');
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('SVG could not be rendered'));
      };
      image.src = url;
    });
  }

  // ---------- print list ----------

  function togglePrintList(id) {
    const index = printList.indexOf(id);
    if (index >= 0) {
      printList.splice(index, 1);
      toast(t('removed'));
    } else {
      printList.push(id);
      toast(t('added'));
    }
    savePrintList();
    return index < 0;
  }

  async function printPages(ids) {
    toast(t('preparing'));
    const font = await loadFont();
    const list = ids.map(id => pageById.get(id)).filter(Boolean);
    const drawings = await Promise.all(list.map(loadDrawing));
    const sheets = list.map((page, i) => buildSheet(font, page, drawings[i]));
    if (settings.cover && list.length > 1) sheets.unshift(buildCover(font, list, drawings));
    printSheets(sheets);
  }

  // ---------- views ----------

  const PAGE_SIZE = 120;
  let galleryState = { q: '', level: 0, limit: PAGE_SIZE };

  function cardMarkup(page) {
    const id = pageId(page);
    const on = printList.includes(id);
    return `<div class="card">
      <span class="level level-${page.l}">${esc(t(`level${page.l}`))}</span>
      <a class="thumb" href="#/p/${esc(id)}"><img src="${esc(pageUrl(page))}" alt="${esc(nameOf(page))}" loading="lazy" decoding="async"></a>
      <div class="meta">
        <span class="name">${esc(nameOf(page))}<small>${esc(otherName(page))}</small></span>
        <button type="button" class="add${on ? ' on' : ''}" data-add="${esc(id)}" title="${esc(on ? t('inList') : t('addToList'))}" aria-label="${esc(on ? t('inList') : t('addToList'))}">${on ? ICONS.check : ICONS.plus}</button>
      </div>
    </div>`;
  }

  function filteredPages(categoryId) {
    const q = normalize(galleryState.q.trim());
    return pages.filter(page =>
      (!categoryId || page.c === categoryId)
      && (!galleryState.level || page.l === galleryState.level)
      && (!q || q.split(/\s+/).every(word => searchIndex.get(page).includes(word))));
  }

  function renderHome(categoryId) {
    const category = categoryId ? categoryById.get(categoryId) : null;
    if (categoryId && !category) return go('#/');
    const searching = galleryState.q.trim() !== '';
    const list = filteredPages(categoryId);
    const shown = list.slice(0, galleryState.limit);
    const levels = [0, 1, 2, 3].map(level =>
      `<button type="button" class="chip${galleryState.level === level ? ' active' : ''}" data-level="${level}">${esc(level ? t(`level${level}`) : t('allAges'))}</button>`).join('');
    const categoryChips = categories.map(c =>
      `<a class="chip${c.id === categoryId ? ' active' : ''}" href="#/c/${c.id}">${esc(categoryName(c))} <small>${c.count}</small></a>`).join('');
    const categoryCards = categories.map(c => {
      const cover = pageById.get(`${c.id}/${c.cover}`) ?? pages.find(page => page.c === c.id);
      return `<a class="category-card" href="#/c/${c.id}"><img src="${esc(pageUrl(cover))}" alt="" loading="lazy"><strong>${esc(categoryName(c))}</strong><small>${esc(t('pagesCount', { n: c.count }))}</small></a>`;
    }).join('');

    app.innerHTML = `
      ${category ? '' : `<section class="hero">
        <div><h1>${esc(t('heroTitle'))}</h1><p>${esc(t('heroText', { n: pages.length }))}</p></div>
        <div class="hero-actions"><button type="button" class="btn btn-big" data-action="random">${ICONS.dice}${esc(t('random'))}</button></div>
      </section>`}
      <div class="filters">
        <label class="search">${ICONS.search}<input type="search" id="search" value="${esc(galleryState.q)}" placeholder="${esc(t('search'))}" autocomplete="off"></label>
        <div class="chips">${levels}</div>
      </div>
      ${category ? `<div class="chips" style="margin-bottom:8px">${categoryChips}</div>` : ''}
      ${!category && !searching ? `<div class="section-head"><h2>${esc(t('topics'))}</h2></div><div class="categories">${categoryCards}</div>` : ''}
      <div class="section-head">
        <h2>${esc(category ? categoryName(category) : searching ? t('results') : t('allPages'))} <small style="font-size:16px;color:var(--muted)">${esc(t('pagesCount', { n: list.length }))}</small></h2>
        ${category ? `<div class="row" style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-ghost" href="#/">${ICONS.left}${esc(t('back'))}</a><button type="button" class="btn btn-green" data-action="add-category">${ICONS.plus}${esc(t('addCategory'))}</button></div>` : ''}
      </div>
      ${shown.length ? `<div class="grid">${shown.map(cardMarkup).join('')}</div>` : `<p class="empty">${esc(t('noResults'))}</p>`}
      ${list.length > shown.length ? `<div class="more"><button type="button" class="btn btn-ghost btn-big" data-action="more">${esc(t('showMore'))} (${list.length - shown.length})</button></div>` : ''}
    `;

    const search = document.getElementById('search');
    let timer;
    search.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        galleryState.q = search.value;
        galleryState.limit = PAGE_SIZE;
        renderHome(categoryId);
        const again = document.getElementById('search');
        again.focus();
        again.setSelectionRange(again.value.length, again.value.length);
      }, 180);
    });
    app.querySelectorAll('[data-level]').forEach(button => button.addEventListener('click', () => {
      galleryState.level = Number(button.dataset.level);
      galleryState.limit = PAGE_SIZE;
      renderHome(categoryId);
    }));
    app.querySelector('[data-action="more"]')?.addEventListener('click', () => {
      galleryState.limit += PAGE_SIZE;
      const y = window.scrollY;
      renderHome(categoryId);
      window.scrollTo(0, y);
    });
    app.querySelector('[data-action="random"]')?.addEventListener('click', () => {
      const page = pages[Math.floor(Math.random() * pages.length)];
      go(`#/p/${pageId(page)}`);
    });
    app.querySelector('[data-action="add-category"]')?.addEventListener('click', () => {
      const ids = list.map(pageId).filter(id => !printList.includes(id));
      printList.push(...ids);
      savePrintList();
      toast(t('addedN', { n: ids.length }));
    });
    bindAddButtons(app);
  }

  function bindAddButtons(root) {
    root.querySelectorAll('[data-add]').forEach(button => button.addEventListener('click', () => {
      const on = togglePrintList(button.dataset.add);
      button.classList.toggle('on', on);
      button.innerHTML = on ? ICONS.check : ICONS.plus;
      const label = on ? t('inList') : t('addToList');
      button.title = label;
      button.setAttribute('aria-label', label);
    }));
  }

  // ----- page editor -----

  const PALETTE = ['#ff4d4d', '#ff9f1c', '#ffd93d', '#8bd346', '#2fbf71', '#2ec4b6', '#5ecbff', '#3a86ff',
    '#8e5cf7', '#ff7eb6', '#ffc4dd', '#ffd3b0', '#e0a96d', '#a0522d', '#9e9e9e', '#4a4a4a', '#ffffff'];
  let activeColor = PALETTE[0];
  let coloring = false;
  let undoStack = [];
  const WHITE = 'rgb(255, 255, 255)';
  const SHAPES = 'path,circle,ellipse,rect,polygon,polyline';

  function colorKey(page) { return `colors:${pageId(page)}`; }

  function drawingShapes(sheetSvg) {
    const group = sheetSvg.querySelector('[data-colorable="drawing"]');
    return group ? [...group.querySelectorAll(SHAPES)] : [];
  }

  function saveColors(page, sheetSvg) {
    const colors = {};
    drawingShapes(sheetSvg).forEach((el, i) => { if (el.style.fill) colors[i] = el.style.fill; });
    store.set(colorKey(page), Object.keys(colors).length ? colors : null);
  }

  function restoreColors(page, sheetSvg) {
    const colors = store.get(colorKey(page), null);
    if (!colors) return;
    const shapes = drawingShapes(sheetSvg);
    for (const [i, color] of Object.entries(colors)) {
      const el = shapes[Number(i)];
      if (el) paint(el, color);
    }
  }

  // Fills a shape; a shape whose stroke is white (bubble letters) gets the color on its stroke too.
  function paint(el, color) {
    if (el.dataset.whiteStroke === undefined) {
      el.dataset.whiteStroke = getComputedStyle(el).stroke === WHITE ? '1' : '0';
    }
    el.style.fill = color || '';
    if (el.dataset.whiteStroke === '1') el.style.stroke = color || '';
  }

  function isPaintable(el) {
    if (!el.matches?.(SHAPES) || !el.closest('[data-colorable]')) return false;
    if (el.style.fill) return true;
    return getComputedStyle(el).fill === WHITE;
  }

  async function renderPage(id) {
    const page = pageById.get(id);
    if (!page) return go('#/');
    const category = categoryById.get(page.c);
    const siblings = pages.filter(p => p.c === page.c);
    const index = siblings.indexOf(page);
    const prev = siblings[(index - 1 + siblings.length) % siblings.length];
    const next = siblings[(index + 1) % siblings.length];
    const inList = printList.includes(id);
    undoStack = [];
    document.title = `${nameOf(page)} - ${t('brand')}`;

    const seg = (key, options) => `<div class="seg" data-setting="${key}">${options.map(([value, label]) =>
      `<button type="button" data-value="${esc(value)}" class="${String(settings[key]) === String(value) ? 'active' : ''}">${esc(label)}</button>`).join('')}</div>`;
    const toggle = (key, label) => `<div class="opt-title"><span>${esc(label)}</span><label class="switch"><input type="checkbox" data-toggle="${key}"${settings[key] ? ' checked' : ''}><span></span></label></div>`;

    app.innerHTML = `
      <div class="editor-head">
        <a class="btn btn-ghost back" href="#/c/${esc(page.c)}">${ICONS.left}${esc(categoryName(category))}</a>
        <h1>${esc(nameOf(page))}<small>${esc(otherName(page))} - ${esc(t('pageOf', { i: index + 1, n: siblings.length }))}</small></h1>
        <a class="btn btn-ghost" href="#/p/${esc(pageId(prev))}" title="${esc(t('prev'))}" aria-label="${esc(t('prev'))}">${ICONS.left}</a>
        <a class="btn btn-ghost" href="#/p/${esc(pageId(next))}" title="${esc(t('next'))}" aria-label="${esc(t('next'))}">${ICONS.right}</a>
      </div>
      <div class="editor">
        <div class="sheet-wrap"><div class="sheet${coloring ? ' coloring' : ''}" id="sheet"><p class="empty">${esc(t('loading'))}</p></div></div>
        <aside class="panel">
          <div class="box">
            <div class="row"><button type="button" class="btn btn-big" data-action="print">${ICONS.print}${esc(t('print'))}</button></div>
            <div class="row"><button type="button" class="btn ${inList ? 'btn-green' : 'btn-ghost'}" data-action="toggle-list">${inList ? ICONS.check : ICONS.plus}<span>${esc(inList ? t('inList') : t('addToList'))}</span></button></div>
            <div class="row">
              <button type="button" class="btn btn-ghost" data-action="png">${ICONS.download}${esc(t('downloadPng'))}</button>
              <button type="button" class="btn btn-ghost" data-action="svg">${ICONS.download}${esc(t('downloadSvg'))}</button>
            </div>
          </div>
          <div class="box">
            <h3><span>${esc(t('colorOnScreen'))}</span><label class="switch"><input type="checkbox" id="coloring-toggle"${coloring ? ' checked' : ''}><span></span></label></h3>
            <div id="coloring-tools"${coloring ? '' : ' hidden'}>
              <p class="hint">${esc(t('colorHint'))}</p>
              <div class="palette">${PALETTE.map(color => color === '#ffffff'
                ? `<button type="button" class="swatch eraser${activeColor === color ? ' active' : ''}" data-color="${color}" title="Eraser" aria-label="Eraser">${ICONS.eraser}</button>`
                : `<button type="button" class="swatch${activeColor === color ? ' active' : ''}" data-color="${color}" style="background:${color}" aria-label="${color}"></button>`).join('')}</div>
              <div class="row">
                <button type="button" class="btn btn-ghost" data-action="undo">${ICONS.undo}${esc(t('undo'))}</button>
                <button type="button" class="btn btn-ghost" data-action="clear">${ICONS.trash}${esc(t('clearColors'))}</button>
              </div>
            </div>
          </div>
          <div class="box">
            <h3>${esc(t('pageOptions'))}</h3>
            <div class="opt">
              ${toggle('header', t('header'))}
              <input type="text" data-text="title" value="${esc(settings.title)}" placeholder="${esc(t('headerPlaceholder'))}" maxlength="40">
            </div>
            <div class="opt">
              ${toggle('nameLine', t('nameLine'))}
              <input type="text" data-text="childName" value="${esc(settings.childName)}" placeholder="${esc(t('childName'))}" maxlength="30">
            </div>
            <div class="opt">
              ${toggle('label', t('label'))}
              ${seg('labelStyle', [['outline', t('styleOutline')], ['dotted', t('styleDotted')], ['solid', t('styleSolid')]])}
              ${seg('labelLang', [['vi', t('langVi')], ['en', t('langEn')], ['both', t('langBoth')]])}
              <label class="check"><input type="checkbox" data-toggle="upper"${settings.upper ? ' checked' : ''}> ${esc(t('upper'))}</label>
            </div>
            <div class="opt">
              ${toggle('footer', t('footer'))}
              <input type="text" data-text="footerText" value="${esc(settings.footerText)}" placeholder="${esc(t('footerDefault'))}" maxlength="40">
              <label class="check"><input type="checkbox" data-toggle="stars"${settings.stars ? ' checked' : ''}> ${esc(t('stars'))}</label>
            </div>
            <div class="opt">
              <div class="opt-title">${esc(t('frame'))}</div>
              ${seg('frame', [['none', t('frameNone')], ['rounded', t('frameRounded')], ['double', t('frameDouble')], ['dashed', t('frameDashed')], ['stars', t('frameStars')]])}
            </div>
            <div class="opt">
              <div class="opt-title">${esc(t('paper'))}</div>
              ${seg('paper', [['a4', 'A4'], ['letter', 'Letter']])}
            </div>
            <div class="opt"><button type="button" class="btn btn-ghost" data-action="reset">${esc(t('resetOptions'))}</button></div>
          </div>
        </aside>
      </div>`;

    // labelLang "auto" shows as the UI language in the segmented control
    if (settings.labelLang === 'auto') app.querySelector(`[data-setting="labelLang"] [data-value="${lang}"]`)?.classList.add('active');

    const sheet = document.getElementById('sheet');
    let font;
    let drawing;
    try {
      [font, drawing] = await Promise.all([loadFont(), loadDrawing(page)]);
    } catch (error) {
      sheet.innerHTML = `<p class="empty">${esc(error.message)}</p>`;
      return;
    }
    if (location.hash !== `#/p/${id}`) return;

    const draw = () => {
      sheet.innerHTML = buildSheet(font, page, drawing);
      restoreColors(page, sheet.firstElementChild);
      undoStack = [];
    };
    draw();

    sheet.addEventListener('click', event => {
      if (!coloring) return;
      const el = event.target;
      if (!isPaintable(el)) return;
      const color = activeColor === '#ffffff' ? '' : activeColor;
      undoStack.push({ el, fill: el.style.fill });
      paint(el, color);
      saveColors(page, sheet.firstElementChild);
    });

    const coloringToggle = document.getElementById('coloring-toggle');
    coloringToggle.addEventListener('change', () => {
      coloring = coloringToggle.checked;
      document.getElementById('coloring-tools').hidden = !coloring;
      sheet.classList.toggle('coloring', coloring);
    });
    app.querySelectorAll('[data-color]').forEach(button => button.addEventListener('click', () => {
      activeColor = button.dataset.color;
      app.querySelectorAll('[data-color]').forEach(b => b.classList.toggle('active', b === button));
    }));

    const actions = {
      print: () => printSheets([serialize(sheet.firstElementChild)]),
      'toggle-list': () => {
        togglePrintList(id);
        renderPageButtons(id);
      },
      png: async () => {
        const blob = await svgToPng(serialize(sheet.firstElementChild), 2480);
        download(blob, `${page.s}.png`);
      },
      svg: () => download(new Blob([serialize(sheet.firstElementChild)], { type: 'image/svg+xml' }), `${page.s}.svg`),
      undo: () => {
        const last = undoStack.pop();
        if (!last) return;
        paint(last.el, last.fill);
        saveColors(page, sheet.firstElementChild);
      },
      clear: () => {
        sheet.firstElementChild.querySelectorAll(SHAPES).forEach(el => { if (el.style.fill) paint(el, ''); });
        store.set(colorKey(page), null);
        undoStack = [];
      },
      reset: () => {
        settings = { ...DEFAULT_SETTINGS };
        saveSettings();
        renderPage(id);
      },
    };
    app.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click', () => actions[button.dataset.action]?.()));

    app.querySelectorAll('[data-toggle]').forEach(input => input.addEventListener('change', () => {
      settings[input.dataset.toggle] = input.checked;
      saveSettings();
      draw();
    }));
    app.querySelectorAll('[data-text]').forEach(input => input.addEventListener('input', () => {
      settings[input.dataset.text] = input.value;
      saveSettings();
      draw();
    }));
    app.querySelectorAll('[data-setting]').forEach(group => group.querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
      settings[group.dataset.setting] = button.dataset.value;
      saveSettings();
      group.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === button));
      draw();
    })));
  }

  function renderPageButtons(id) {
    const button = app.querySelector('[data-action="toggle-list"]');
    if (!button) return;
    const on = printList.includes(id);
    button.className = `btn ${on ? 'btn-green' : 'btn-ghost'}`;
    button.innerHTML = `${on ? ICONS.check : ICONS.plus}<span>${esc(on ? t('inList') : t('addToList'))}</span>`;
  }

  // ----- print list view -----

  function renderPrintList() {
    document.title = `${t('printList')} - ${t('brand')}`;
    const items = printList.map(id => pageById.get(id));
    app.innerHTML = `
      <div class="section-head">
        <h2>${esc(t('printList'))} <small style="font-size:16px;color:var(--muted)">${esc(t('pagesCount', { n: items.length }))}</small></h2>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <label class="check"><input type="checkbox" id="cover-toggle"${settings.cover ? ' checked' : ''}> ${esc(t('cover'))}</label>
          <button type="button" class="btn btn-ghost" data-action="clear-list"${items.length ? '' : ' disabled'}>${ICONS.trash}${esc(t('clearList'))}</button>
          <button type="button" class="btn btn-big" data-action="print-all"${items.length ? '' : ' disabled'}>${ICONS.print}${esc(t('printAll'))}</button>
        </div>
      </div>
      <p class="hint" style="margin-bottom:14px">${esc(t('printListHint'))}</p>
      ${items.length ? `<div class="print-list">${items.map((page, i) => `
        <div class="print-item">
          <span class="num">${i + 1}</span>
          <a href="#/p/${esc(pageId(page))}"><img src="${esc(pageUrl(page))}" alt="${esc(nameOf(page))}" loading="lazy"></a>
          <div class="row">
            <button type="button" data-move="${i}" data-dir="-1" title="${esc(t('moveUp'))}" aria-label="${esc(t('moveUp'))}"${i === 0 ? ' disabled' : ''}>&lt;</button>
            <button type="button" data-remove="${i}" title="${esc(t('remove'))}" aria-label="${esc(t('remove'))}">x</button>
            <button type="button" data-move="${i}" data-dir="1" title="${esc(t('moveDown'))}" aria-label="${esc(t('moveDown'))}"${i === items.length - 1 ? ' disabled' : ''}>&gt;</button>
          </div>
        </div>`).join('')}</div>` : `<p class="empty">${esc(t('emptyList'))}</p>`}
    `;
    app.querySelector('#cover-toggle').addEventListener('change', event => {
      settings.cover = event.target.checked;
      saveSettings();
    });
    app.querySelector('[data-action="print-all"]').addEventListener('click', () => printPages(printList));
    app.querySelector('[data-action="clear-list"]').addEventListener('click', () => {
      printList = [];
      savePrintList();
      renderPrintList();
    });
    app.querySelectorAll('[data-move]').forEach(button => button.addEventListener('click', () => {
      const i = Number(button.dataset.move);
      const j = i + Number(button.dataset.dir);
      [printList[i], printList[j]] = [printList[j], printList[i]];
      savePrintList();
      renderPrintList();
    }));
    app.querySelectorAll('[data-remove]').forEach(button => button.addEventListener('click', () => {
      printList.splice(Number(button.dataset.remove), 1);
      savePrintList();
      renderPrintList();
    }));
  }

  // ---------- routing ----------

  function go(hash) {
    if (location.hash === hash) route();
    else location.hash = hash;
  }

  let lastRoute = '';
  function route() {
    const hash = location.hash || '#/';
    const [, view, ...rest] = hash.slice(1).split('/');
    const sameGallery = lastRoute.startsWith('#/c/') || lastRoute === '#/' || lastRoute === '';
    if (!(sameGallery && (view === 'c' || !view))) galleryState.limit = PAGE_SIZE;
    lastRoute = hash;
    if (view !== 'p') document.title = `${t('brand')} - ${t('tagline')}`;
    if (view === 'p') renderPage(rest.join('/'));
    else if (view === 'c') renderHome(rest[0]);
    else if (view === 'print') renderPrintList();
    else renderHome(null);
    if (view !== 'c' || !sameGallery) window.scrollTo(0, 0);
  }

  function applyLanguage() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-lang]').forEach(button => button.classList.toggle('active', button.dataset.lang === lang));
  }

  document.querySelectorAll('[data-lang]').forEach(button => button.addEventListener('click', () => {
    lang = button.dataset.lang;
    store.set('lang', lang);
    applyLanguage();
    route();
  }));

  document.addEventListener('keydown', event => {
    if (event.target.closest('input, textarea')) return;
    const hash = location.hash;
    if (!hash.startsWith('#/p/')) return;
    if (event.key === 'ArrowLeft') app.querySelector('.editor-head a[href^="#/p/"]')?.click();
    if (event.key === 'ArrowRight') [...app.querySelectorAll('.editor-head a[href^="#/p/"]')].pop()?.click();
  });

  // The manifest and service worker only work over http(s); opened from disk the site is offline already.
  if (location.protocol.startsWith('http')) {
    const manifest = document.createElement('link');
    manifest.rel = 'manifest';
    manifest.href = 'manifest.webmanifest';
    document.head.appendChild(manifest);
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    const firstInstall = !navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(registration => {
      const worker = registration.installing;
      if (!worker || !firstInstall) return;
      worker.addEventListener('statechange', () => { if (worker.state === 'activated') toast(t('offlineReady')); });
    }).catch(() => { /* offline caching is optional */ });
  }

  window.addEventListener('hashchange', route);
  applyLanguage();
  savePrintList();
  route();
  loadFont();
})();
