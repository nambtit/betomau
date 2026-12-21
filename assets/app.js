(() => {
  'use strict';

  const categories = [...window.CATALOG.categories];
  const pages = [...window.CATALOG.pages];
  const booklets = window.CATALOG.booklets ?? [];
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
      anotherRandom: 'Đổi tranh khác',
      searchLabel: 'Tìm tranh',
      search: 'mèo, xe, táo...',
      allAges: 'Mọi lứa tuổi',
      level1: '2 tuổi', level2: '3 tuổi', level3: '4 tuổi',
      badge1: 'Từ 2 tuổi', badge2: 'Từ 3 tuổi', badge3: 'Từ 4 tuổi',
      topics: 'Chủ đề',
      allPages: 'Tất cả tranh',
      results: 'Kết quả tìm kiếm',
      pagesCount: '{n} tranh',
      resultsCount: 'Tìm thấy {n} tranh',
      showMore: 'Xem thêm',
      noResults: 'Không tìm thấy tranh nào.',
      back: 'Quay lại',
      prev: 'Tranh trước',
      next: 'Tranh tiếp',
      print: 'In tranh này',
      printShort: 'In',
      addToList: 'Thêm vào danh sách in',
      inList: 'Bỏ khỏi danh sách in',
      addNamed: 'Thêm "{name}" vào danh sách in',
      removeNamed: 'Bỏ "{name}" khỏi danh sách in',
      downloadSvg: 'Tải SVG',
      downloadPdf: 'Tải PDF vừa khổ giấy',
      pdfShort: 'Tải PDF',
      savePicture: 'Lưu ảnh',
      makingPdf: 'Đang tạo PDF...',
      safariHint: 'Safari để chừa chỗ cho tiêu đề và chân trang nên tranh in ra nhỏ hơn một chút. Bỏ chọn "Print headers and footers" khi in, hoặc bấm "Tải PDF" để in vừa khít khổ giấy.',
      colorOnScreen: 'Tô màu trên máy',
      colorHint: 'Chọn màu rồi chạm vào hình để tô. Màu tô cũng được in ra.',
      coloringOn: 'Đã bật tô màu trên máy: chọn màu rồi chạm vào hình.',
      undo: 'Hoàn tác',
      clearColors: 'Xóa màu',
      cleared: 'Đã xóa màu. Bấm "Hoàn tác" để lấy lại.',
      pageOptions: 'Tùy chọn trang in',
      header: 'Tiêu đề trang',
      headerTitleDefault: 'Bé tô màu',
      traceTitleDefault: 'Bé tập tô',
      titleText: 'Chữ tiêu đề',
      nameLine: 'Dòng tên bé và ngày',
      childNameLabel: 'Tên bé',
      childName: 'Để trống cho bé tự viết',
      nameLabel: 'Tên bé:',
      dateLabel: 'Ngày:',
      label: 'Tên tranh',
      labelStyle: 'Kiểu chữ',
      labelLang: 'Ngôn ngữ',
      styleOutline: 'Chữ rỗng để tô',
      styleSolid: 'Chữ đậm',
      styleDotted: 'Chữ chấm để đồ',
      langVi: 'Tiếng Việt', langEn: 'English', langBoth: 'Cả hai',
      upper: 'Viết hoa',
      footer: 'Lời khen cuối trang',
      footerTextLabel: 'Lời khen',
      footerDefault: 'Bé giỏi lắm!',
      stars: 'Ngôi sao khen thưởng',
      frame: 'Khung viền',
      frameNone: 'Không', frameRounded: 'Bo tròn', frameDouble: 'Viền đôi', frameDashed: 'Nét đứt', frameStars: 'Ngôi sao',
      paper: 'Khổ giấy',
      resetOptions: 'Đặt lại mặc định',
      printAll: 'In tất cả',
      clearList: 'Xóa danh sách',
      emptyList: 'Danh sách in đang trống.',
      emptyListHelp: 'Bấm dấu + trên tranh để thêm, hoặc thêm cả một cuốn sách tô màu theo chủ đề.',
      toBooklets: 'Xem sách theo chủ đề',
      toHome: 'Chọn tranh',
      cover: 'Thêm trang bìa',
      coverTitle: 'Sách tô màu của bé',
      addCategory: 'Thêm cả chủ đề vào danh sách in',
      added: 'Đã thêm vào danh sách in',
      removed: 'Đã bỏ khỏi danh sách in',
      addedN: 'Đã thêm {n} tranh vào danh sách in',
      preparing: 'Đang chuẩn bị trang in...',
      loading: 'Đang tải...',
      loadError: 'Không tải được tranh này. Hãy kiểm tra kết nối mạng rồi thử lại.',
      retry: 'Thử lại',
      printListHint1: 'Các tranh sẽ được in theo thứ tự này, mỗi tranh một trang, cùng tùy chọn tiêu đề, tên tranh và lời khen.',
      printListHint2: 'Các tranh sẽ được in theo thứ tự này, 2 tranh mỗi trang, cùng tùy chọn tiêu đề, tên tranh và lời khen.',
      printListHint4: 'Các tranh sẽ được in theo thứ tự này, 4 tranh mỗi trang, cùng tùy chọn tiêu đề, tên tranh và lời khen.',
      moveUp: 'Trước', moveDown: 'Sau', remove: 'Bỏ',
      pageOf: 'Tranh {i}/{n}',
      about: 'Giới thiệu & giấy phép',
      offlineZip: 'Tải bản offline (ZIP)',
      speak: 'Nghe đọc tên',
      noVoice: 'Máy này chưa có giọng đọc {language}.',
      kidMode: 'Bé tô toàn màn hình',
      kidExit: 'Bố mẹ: giữ 2 giây để thoát',
      kidGate: 'Bố mẹ: chạm số {n}',
      kidGateCancel: 'Tiếp tục tô',
      kidTip: 'Mẹo cho bố mẹ: để bé không lỡ tay thoát ra ngoài, hãy bật "Truy cập được hướng dẫn" trên iPhone/iPad (Cài đặt > Trợ năng) hoặc "Ghim ứng dụng" trên Android (Cài đặt > Bảo mật).',
      kidTipOk: 'Đã hiểu',
      kidSaved: 'Đã lưu tranh bé tô',
      close: 'Đóng',
      redo: 'Làm lại',
      perSheet: 'Số tranh mỗi tờ',
      makeFromPhoto: 'Tạo tranh từ ảnh',
      beta: 'thử nghiệm',
      photoTitle: 'Tạo tranh tô màu từ ảnh (thử nghiệm)',
      photoPick: 'Chọn ảnh',
      photoDetail: 'Độ chi tiết',
      detail1: 'Đơn giản (2 tuổi)', detail2: 'Vừa (3 tuổi)', detail3: 'Chi tiết (4 tuổi)',
      photoName: 'Tên tranh',
      photoNameDefault: 'Tranh của bé',
      photoSave: 'Lưu và mở tranh',
      photoWorking: 'Đang vẽ tranh...',
      photoError: 'Không đọc được ảnh này, hãy thử ảnh khác.',
      myPages: 'Tranh của bé',
      deletePage: 'Xóa tranh này',
      deleted: 'Đã xóa tranh',
      storageFull: 'Bộ nhớ đầy, hãy xóa bớt tranh tự tạo cũ.',
      booklets: 'Sách tô màu theo chủ đề',
      addBooklet: 'Thêm vào danh sách in',
      addBookletNamed: 'Thêm sách "{name}" vào danh sách in',
      bookletIn: 'Đã thêm ({n})',
      bookletAdded: 'Đã thêm {n} tranh vào danh sách in',
      bookletAlready: 'Sách này đã có trong danh sách in',
      offlineReady: 'Đã lưu toàn bộ tranh, giờ có thể dùng không cần mạng',
      eraser: 'Tẩy',
      settings: 'Cài đặt & dữ liệu',
      settingsIntro: 'Mọi dữ liệu chỉ nằm trên máy này, không gửi đi đâu. Tại đây bạn có thể xem lại và xóa những gì trang đã lưu.',
      prefsTitle: 'Tùy chọn đã lưu',
      prefsHelp: 'Được giữ lại cho lần sau.',
      resetPrefs: 'Đặt lại tùy chọn',
      prefsReset: 'Đã đặt lại tùy chọn',
      language: 'Ngôn ngữ trang',
      on: 'Bật', off: 'Tắt',
      personalTitle: 'Thông tin riêng',
      personalHelp: 'Được giữ cho đến khi bạn xóa.',
      empty: '(trống)',
      clear: 'Xóa',
      clearedItem: 'Đã xóa',
      open: 'Mở',
      openList: 'Mở danh sách in',
      coloredTitle: 'Tranh đã tô màu',
      coloredHelp: 'Màu tô được giữ cho {n} tranh tô gần nhất; tranh tô lâu nhất sẽ tự bị xóa màu.',
      noColored: 'Chưa có tranh nào được tô màu.',
      clearColorsOf: 'Xóa màu tranh "{name}"',
      clearAllColors: 'Xóa màu tất cả tranh',
      myPagesHelp: 'Tranh tạo từ ảnh, tối đa {n} tranh.',
      noMyPages: 'Chưa có tranh nào tạo từ ảnh.',
      deleteNamed: 'Xóa tranh "{name}"',
      deleteAllMine: 'Xóa tất cả tranh tạo từ ảnh',
      storageTitle: 'Dung lượng đã dùng',
      storageTotal: 'Tổng',
      sessionTitle: 'Chỉ trong lần mở này',
      sessionHelp: 'Ô tìm kiếm, lọc tuổi, bật/tắt tô màu, màu đang chọn và tranh ngẫu nhiên gần nhất được quên khi đóng thẻ.',
      offlineTitle: 'Bản dùng không cần mạng',
      offlineOn: 'Đã lưu {n} tệp trên máy này.',
      offlineSize: 'Trang đang dùng khoảng {size} bộ nhớ trên máy.',
      offlineRefreshError: 'Không tải lại được, hãy kiểm tra kết nối mạng.',
      labelLangAuto: 'Theo ngôn ngữ trang',
      offlineNone: 'Chưa có bản lưu trên máy này.',
      offlineFile: 'Trang đang mở từ tệp trên máy, đã dùng được không cần mạng.',
      offlineUnsupported: 'Trình duyệt này không hỗ trợ lưu bản dùng không cần mạng.',
      offlineRefresh: 'Làm mới bản offline',
      offlineRefreshing: 'Đang tải lại {i}/{n} tệp...',
      offlineRefreshed: 'Đã tải lại bản offline',
      offlineDelete: 'Xóa bản offline',
      offlineDeleted: 'Đã xóa bản offline. Trang sẽ tự lưu lại ở lần mở sau.',
      backupTitle: 'Sao lưu',
      backupHelp: 'Lưu tùy chọn, thông tin riêng, danh sách in và tranh tạo từ ảnh vào một tệp JSON trên máy, rồi mở lại trên máy khác.',
      exportData: 'Xuất tệp sao lưu',
      importData: 'Nhập tệp sao lưu',
      imported: 'Đã nhập dữ liệu sao lưu',
      importError: 'Tệp này không phải bản sao lưu của Bé Tô Màu.',
      dangerTitle: 'Xóa tất cả',
      dangerHelp: 'Xóa mọi tùy chọn, thông tin riêng, danh sách in, màu đã tô, tranh tạo từ ảnh và bản offline trên máy này.',
      clearAll: 'Xóa tất cả dữ liệu',
      clearAllConfirm: 'Xóa hết dữ liệu? Không thể hoàn tác.',
      clearAllYes: 'Xóa hết',
      cancel: 'Hủy',
      allCleared: 'Đã xóa tất cả dữ liệu',
      moreOptions: 'Tùy chọn thêm',
      otherFormats: 'Định dạng khác',
      tabPrint: 'In',
      tabColor: 'Tô màu',
      tabCustom: 'Tùy chỉnh',
      panelTabs: 'Công cụ cho trang',
      iosTip: 'Mở PDF > Chia sẻ > In',
      safariSmall: 'Tranh in bị nhỏ?',
      addToListShort: 'Danh sách in',
      inListShort: 'Đã thêm',
      searchEmpty: 'Không tìm thấy "{q}".',
      searchTry: 'Thử:',
      searchSuggestions: 'Tết|con mèo|xe',
      matches: 'Sách và chủ đề phù hợp',
      bookletKind: 'Sách tô màu',
      topicKind: 'Chủ đề',
      openBooklet: 'Xem sách "{name}"',
      selectAll: 'Chọn tất cả',
      selectNone: 'Bỏ chọn tất cả',
      selectPage: 'Chọn "{name}"',
      addSelected: 'Thêm tranh đã chọn ({n})',
      addAll: 'Thêm cả sách ({n})',
      noneSelected: 'Hãy chọn ít nhất một tranh.',
      inListBadge: 'Đã có trong danh sách in',
      related: 'Gợi ý thêm',
      coverSheet: 'Bìa',
      sheetN: 'Tờ {i}',
      sheetsPreview: 'Xem trước: {n} tờ in',
      coverTitleLabel: 'Tên sách (trên trang bìa)',
      listCleared: 'Đã xóa danh sách in',
      dragHint: 'Kéo số thứ tự của tranh để đổi chỗ, hoặc dùng các nút mũi tên.',
      dragHandle: 'Kéo để đổi thứ tự: {name}',
      perSheetA5: '2 (A5)',
      printListHintA5: 'Các tranh sẽ được in theo thứ tự này, 2 tranh mỗi tờ: mỗi nửa tờ là một trang A5 nằm ngang có dòng tên bé, cắt theo đường nét đứt.',
      photoTip1: 'Chụp một đồ chơi hoặc thú cưng trên nền trơn.',
      photoTip2: 'Chụp rõ, đủ sáng, mỗi ảnh một đồ vật.',
      photoTip3: 'Ảnh được xử lý ngay trên máy này, không gửi đi đâu.',
      photoBoxHelp: 'Kéo khung cho vừa quanh đồ vật rồi bấm "Vẽ tranh". Kéo các góc (hoặc chụm hai ngón tay) để đổi cỡ khung.',
      photoBox: 'Khung quanh đồ vật. Phím mũi tên để di chuyển, Shift và phím mũi tên để đổi cỡ.',
      photoDraw: 'Vẽ tranh',
      photoWhole: 'Dùng cả ảnh',
      photoFew: 'Tranh có rất ít vùng để tô. Hãy kéo khung sát quanh đồ vật hoặc chọn độ chi tiết cao hơn.',
      photoMany: 'Tranh có nhiều mảnh nhỏ. Hãy thử ảnh có nền trơn hơn, khung sát hơn hoặc độ chi tiết "Đơn giản".',
      photoResultLabel: 'Tranh tô màu vẽ từ ảnh',
    },
    en: {
      brand: 'Baby Coloring Book',
      tagline: 'Coloring pages for kids aged 2-4',
      printList: 'Print list',
      footerNote: 'Original drawings, free for families and classrooms. Print on A4 or Letter, color with crayons or right on screen.',
      heroTitle: 'Coloring pages for little ones',
      heroText: '{n} bold, simple pages that are easy to color for kids aged 2-4. Pick a page, add your child\'s name, print it, or color it on screen.',
      random: 'Surprise me',
      anotherRandom: 'Another one',
      searchLabel: 'Search',
      search: 'cat, car, apple...',
      allAges: 'All ages',
      level1: 'Age 2', level2: 'Age 3', level3: 'Age 4',
      badge1: 'Age 2+', badge2: 'Age 3+', badge3: 'Age 4+',
      topics: 'Topics',
      allPages: 'All pages',
      results: 'Search results',
      pagesCount: '{n} pages',
      resultsCount: '{n} pages found',
      showMore: 'Show more',
      noResults: 'No pages found.',
      back: 'Back',
      prev: 'Previous',
      next: 'Next',
      print: 'Print this page',
      printShort: 'Print',
      addToList: 'Add to print list',
      inList: 'Remove from print list',
      addNamed: 'Add "{name}" to the print list',
      removeNamed: 'Remove "{name}" from the print list',
      downloadSvg: 'Download SVG',
      downloadPdf: 'Download PDF (exact paper size)',
      pdfShort: 'Download PDF',
      savePicture: 'Save image',
      makingPdf: 'Making the PDF...',
      safariHint: 'Safari keeps room for its page headers and footers, so the sheet prints slightly smaller. Untick "Print headers and footers" in the print dialog, or use "Download PDF" for an exact fit.',
      colorOnScreen: 'Color on screen',
      colorHint: 'Pick a color, then tap a shape to fill it. Colors are printed too.',
      coloringOn: 'Coloring on screen is on: pick a color and tap a shape.',
      undo: 'Undo',
      clearColors: 'Clear colors',
      cleared: 'Colors cleared. Press "Undo" to bring them back.',
      pageOptions: 'Page options',
      header: 'Page title',
      headerTitleDefault: 'My Coloring Page',
      traceTitleDefault: 'Let\'s trace!',
      titleText: 'Title text',
      nameLine: 'Name and date line',
      childNameLabel: 'Child\'s name',
      childName: 'Leave empty to write by hand',
      nameLabel: 'Name:',
      dateLabel: 'Date:',
      label: 'Picture name',
      labelStyle: 'Lettering',
      labelLang: 'Language',
      styleOutline: 'Outline to color',
      styleSolid: 'Solid',
      styleDotted: 'Dotted to trace',
      langVi: 'Tiếng Việt', langEn: 'English', langBoth: 'Both',
      upper: 'Uppercase',
      footer: 'Praise at the bottom',
      footerTextLabel: 'Praise text',
      footerDefault: 'Great job!',
      stars: 'Reward stars',
      frame: 'Border',
      frameNone: 'None', frameRounded: 'Rounded', frameDouble: 'Double', frameDashed: 'Dashed', frameStars: 'Stars',
      paper: 'Paper',
      resetOptions: 'Reset to defaults',
      printAll: 'Print all',
      clearList: 'Clear list',
      emptyList: 'Your print list is empty.',
      emptyListHelp: 'Tap + on a page to add it, or add a whole ready-made coloring book.',
      toBooklets: 'See ready-made books',
      toHome: 'Browse pages',
      cover: 'Add a cover page',
      coverTitle: 'My Coloring Book',
      addCategory: 'Add whole topic to print list',
      added: 'Added to print list',
      removed: 'Removed from print list',
      addedN: 'Added {n} pages to the print list',
      preparing: 'Preparing pages...',
      loading: 'Loading...',
      loadError: 'This page could not be loaded. Check the internet connection and try again.',
      retry: 'Try again',
      printListHint1: 'Pages print in this order, one per sheet, with the same title, picture name and praise options.',
      printListHint2: 'Pages print in this order, 2 per sheet, with the same title, picture name and praise options.',
      printListHint4: 'Pages print in this order, 4 per sheet, with the same title, picture name and praise options.',
      moveUp: 'Previous', moveDown: 'Next', remove: 'Remove',
      pageOf: 'Page {i}/{n}',
      about: 'About & licenses',
      offlineZip: 'Download offline version (ZIP)',
      speak: 'Say the name',
      noVoice: 'This device has no {language} voice installed.',
      kidMode: 'Full-screen coloring for kids',
      kidExit: 'Grown-ups: hold 2 seconds to exit',
      kidGate: 'Grown-ups: tap the number {n}',
      kidGateCancel: 'Keep coloring',
      kidTip: 'Tip for grown-ups: to keep your child from leaving by accident, turn on Guided Access on iPhone/iPad (Settings > Accessibility) or App pinning on Android (Settings > Security).',
      kidTipOk: 'Got it',
      kidSaved: 'Your child\'s coloring is saved',
      close: 'Close',
      redo: 'Redo',
      perSheet: 'Pictures per sheet',
      makeFromPhoto: 'Make a page from a photo',
      beta: 'beta',
      photoTitle: 'Turn a photo into a coloring page (beta)',
      photoPick: 'Choose a photo',
      photoDetail: 'Detail',
      detail1: 'Simple (age 2)', detail2: 'Medium (age 3)', detail3: 'Detailed (age 4)',
      photoName: 'Picture name',
      photoNameDefault: 'My picture',
      photoSave: 'Save and open',
      photoWorking: 'Drawing your page...',
      photoError: 'This photo could not be read, please try another one.',
      myPages: 'My pictures',
      deletePage: 'Delete this picture',
      deleted: 'Picture deleted',
      storageFull: 'Storage is full, please delete some older pictures.',
      booklets: 'Ready-made coloring books',
      addBooklet: 'Add to print list',
      addBookletNamed: 'Add the book "{name}" to the print list',
      bookletIn: 'Added ({n})',
      bookletAdded: 'Added {n} pages to the print list',
      bookletAlready: 'This book is already in the print list',
      offlineReady: 'All pages saved, the site now works without internet',
      eraser: 'Eraser',
      settings: 'Settings & data',
      settingsIntro: 'Everything stays on this device and is never sent anywhere. Here you can review and delete what the site has saved.',
      prefsTitle: 'Saved preferences',
      prefsHelp: 'Kept for your next visit.',
      resetPrefs: 'Reset preferences',
      prefsReset: 'Preferences reset',
      language: 'Site language',
      on: 'On', off: 'Off',
      personalTitle: 'Personal details',
      personalHelp: 'Kept until you delete them.',
      empty: '(empty)',
      clear: 'Clear',
      clearedItem: 'Cleared',
      open: 'Open',
      openList: 'Open the print list',
      coloredTitle: 'Colored pages',
      coloredHelp: 'Colors are kept for the {n} most recently colored pages; the oldest are cleared automatically.',
      noColored: 'No page has been colored yet.',
      clearColorsOf: 'Clear the colors of "{name}"',
      clearAllColors: 'Clear colors of all pages',
      myPagesHelp: 'Pages made from photos, up to {n}.',
      noMyPages: 'No pages made from photos yet.',
      deleteNamed: 'Delete "{name}"',
      deleteAllMine: 'Delete all pages made from photos',
      storageTitle: 'Storage used',
      storageTotal: 'Total',
      sessionTitle: 'This visit only',
      sessionHelp: 'The search box, age filter, coloring on/off, the chosen color and the last random page are forgotten when the tab closes.',
      offlineTitle: 'Offline copy',
      offlineOn: '{n} files saved on this device.',
      offlineSize: 'The site uses about {size} of storage on this device.',
      offlineRefreshError: 'Could not download again, please check the internet connection.',
      labelLangAuto: 'Same as the site',
      offlineNone: 'No offline copy on this device yet.',
      offlineFile: 'The site is opened from a file on this device and already works offline.',
      offlineUnsupported: 'This browser cannot keep an offline copy.',
      offlineRefresh: 'Refresh offline copy',
      offlineRefreshing: 'Downloading {i}/{n} files...',
      offlineRefreshed: 'Offline copy refreshed',
      offlineDelete: 'Delete offline copy',
      offlineDeleted: 'Offline copy deleted. The site saves itself again on the next visit.',
      backupTitle: 'Backup',
      backupHelp: 'Save preferences, personal details, the print list and pages made from photos to a JSON file on this device, and open it again on another one.',
      exportData: 'Export backup file',
      importData: 'Import backup file',
      imported: 'Backup imported',
      importError: 'This file is not a Baby Coloring Book backup.',
      dangerTitle: 'Delete everything',
      dangerHelp: 'Deletes all preferences, personal details, the print list, colors, pages made from photos and the offline copy on this device.',
      clearAll: 'Delete all data',
      clearAllConfirm: 'Delete all data? This cannot be undone.',
      clearAllYes: 'Delete all',
      cancel: 'Cancel',
      allCleared: 'All data deleted',
      moreOptions: 'More options',
      otherFormats: 'Other formats',
      tabPrint: 'Print',
      tabColor: 'Color',
      tabCustom: 'Customize',
      panelTabs: 'Page tools',
      iosTip: 'Open the PDF > Share > Print',
      safariSmall: 'Printed picture too small?',
      addToListShort: 'Print list',
      inListShort: 'Added',
      searchEmpty: 'Nothing found for "{q}".',
      searchTry: 'Try:',
      searchSuggestions: 'Christmas|cat|car',
      matches: 'Matching books and topics',
      bookletKind: 'Coloring book',
      topicKind: 'Topic',
      openBooklet: 'Open the book "{name}"',
      selectAll: 'Select all',
      selectNone: 'Select none',
      selectPage: 'Select "{name}"',
      addSelected: 'Add selected ({n})',
      addAll: 'Add the whole book ({n})',
      noneSelected: 'Select at least one page.',
      inListBadge: 'Already in the print list',
      related: 'More like this',
      coverSheet: 'Cover',
      sheetN: 'Sheet {i}',
      sheetsPreview: 'Preview: {n} sheets',
      coverTitleLabel: 'Book title (on the cover)',
      listCleared: 'Print list cleared',
      dragHint: 'Drag a picture by its number to reorder, or use the arrow buttons.',
      dragHandle: 'Drag to reorder: {name}',
      perSheetA5: '2 (A5)',
      printListHintA5: 'Pages print in this order, 2 per sheet: each half is a landscape A5 page with its own name line; cut along the dashed line.',
      photoTip1: 'Take a photo of one toy or pet on a plain background.',
      photoTip2: 'Sharp and well lit, one object per photo.',
      photoTip3: 'The photo is processed on this device and never uploaded.',
      photoBoxHelp: 'Drag the box around the object, then press "Draw the page". Drag the corners (or pinch with two fingers) to resize it.',
      photoBox: 'Box around the object. Arrow keys move it, Shift and arrow keys resize it.',
      photoDraw: 'Draw the page',
      photoWhole: 'Use the whole photo',
      photoFew: 'The page has very few areas to color. Draw the box tighter around the object or choose more detail.',
      photoMany: 'The page has many small pieces. Try a plainer background, a tighter box or "Simple" detail.',
      photoResultLabel: 'Coloring page drawn from the photo',
    },
  };

  // Names of the coloring palette colors, Vietnamese then English.
  const COLOR_NAMES = {
    '#ff4d4d': ['Đỏ', 'Red'],
    '#a3202a': ['Đỏ đô', 'Dark red'],
    '#ff7f6e': ['Đỏ san hô', 'Coral'],
    '#ffc078': ['Cam nhạt', 'Apricot'],
    '#ff9f1c': ['Cam', 'Orange'],
    '#fff27a': ['Vàng chanh', 'Lemon yellow'],
    '#ffd93d': ['Vàng', 'Yellow'],
    '#e8b100': ['Vàng nghệ', 'Gold'],
    '#c6e94a': ['Xanh nõn chuối', 'Lime'],
    '#8bd346': ['Xanh lá non', 'Light green'],
    '#a8e6cf': ['Xanh bạc hà', 'Mint'],
    '#2fbf71': ['Xanh lá', 'Green'],
    '#8a9a2b': ['Xanh ô liu', 'Olive'],
    '#1d7f48': ['Xanh lá đậm', 'Dark green'],
    '#2ec4b6': ['Xanh ngọc', 'Teal'],
    '#b3e0ff': ['Xanh nhạt', 'Light blue'],
    '#5ecbff': ['Xanh da trời', 'Sky blue'],
    '#3a86ff': ['Xanh dương', 'Blue'],
    '#22408f': ['Xanh tím than', 'Navy'],
    '#c3a6ff': ['Tím nhạt', 'Lavender'],
    '#8e5cf7': ['Tím', 'Purple'],
    '#5b2a86': ['Tím đậm', 'Dark purple'],
    '#ffc4dd': ['Hồng nhạt', 'Light pink'],
    '#ff7eb6': ['Hồng', 'Pink'],
    '#e64fb0': ['Hồng sen', 'Hot pink'],
    '#ffd3b0': ['Màu da', 'Peach'],
    '#e0a96d': ['Nâu nhạt', 'Tan'],
    '#a0522d': ['Nâu', 'Brown'],
    '#5c3a21': ['Nâu đậm', 'Dark brown'],
    '#d3d3d3': ['Xám nhạt', 'Light gray'],
    '#9e9e9e': ['Xám', 'Gray'],
    '#1f1f1f': ['Đen', 'Black'],
  };

  // ---------- storage ----------
  //
  // Storage policy. Every key starts with "bcb:"; nothing ever leaves the device.
  // - Preferences, kept across visits (localStorage): bcb:lang (site language), bcb:settings (paper size,
  //   picture-name style/language/uppercase, border, header/name line/footer/stars toggles, pictures per
  //   sheet and A5 halves, cover page), bcb:kidTip (the kid-mode tip for grown-ups was read).
  // - Personal data, kept until cleared and listed on the "Settings & data" page (localStorage):
  //   bcb:personal (child's name, custom title, praise text and cover title), bcb:printList (page ids in
  //   print order),
  //   bcb:printBooklets (ids of the themed books added to the print list), bcb:myPages (pages made from
  //   photos, at most MY_PAGES_LIMIT), bcb:fills:<topic>/<slug> (colors of one drawing).
  // - Colors per drawing are { t: last change in ms, f: [{ x, y, c }] }; at most FILLS_LIMIT drawings keep
  //   their colors, and the least recently changed ones are dropped first.
  // - This visit only (sessionStorage, gone when the tab closes): search text, age filter, coloring on/off,
  //   the open tab of the page editor's panel, the active color, the last random page.
  // - At start, keys from earlier versions (bcb:colors:*), keys holding null, colors of pages that no longer
  //   exist and any other unknown bcb:* key are removed, and personal fields found in bcb:settings move to
  //   bcb:personal.
  // - The service worker keeps one "be-to-mau-<version>" cache with the site's files.

  const KEY_PREFIX = 'bcb:';

  // A JSON key-value store over localStorage or sessionStorage whose methods never throw: reads fall back,
  // writes report failure (storage full, blocked or missing).
  function createStore(areaName) {
    const area = () => window[areaName];
    return {
      get(key, fallback) {
        try {
          const value = area().getItem(KEY_PREFIX + key);
          return value === null ? fallback : JSON.parse(value);
        } catch {
          return fallback;
        }
      },
      // Stores a value, or removes the key for null and undefined. Returns false when nothing was stored.
      set(key, value) {
        try {
          if (value === null || value === undefined) area().removeItem(KEY_PREFIX + key);
          else area().setItem(KEY_PREFIX + key, JSON.stringify(value));
          return true;
        } catch {
          return false;
        }
      },
      // Every stored key, without the prefix.
      keys() {
        const keys = [];
        try {
          for (let i = 0; i < area().length; i++) {
            const key = area().key(i);
            if (key?.startsWith(KEY_PREFIX)) keys.push(key.slice(KEY_PREFIX.length));
          }
        } catch { /* no storage: no keys */ }
        return keys;
      },
      // Approximate bytes a key takes (strings are stored as UTF-16), 0 when absent.
      bytes(key) {
        try {
          const value = area().getItem(KEY_PREFIX + key);
          return value === null ? 0 : (KEY_PREFIX.length + key.length + value.length) * 2;
        } catch {
          return 0;
        }
      },
    };
  }
  const store = createStore('localStorage');
  const session = createStore('sessionStorage');

  const detectLang = () => ((navigator.language || '').toLowerCase().startsWith('vi') ? 'vi' : 'en');
  let lang = detectLang();
  const t = (key, vars = {}) => (STRINGS[lang][key] ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  const nameOf = (page, language = lang) => (language === 'vi' ? page.vi : page.en);
  const otherName = page => (lang === 'vi' ? page.en : page.vi);
  const categoryName = category => (lang === 'vi' ? category.vi : category.en);
  const bookletName = booklet => (lang === 'vi' ? booklet.vi : booklet.en);
  const colorName = color => COLOR_NAMES[color]?.[lang === 'vi' ? 0 : 1] ?? t('eraser');
  const pageId = page => `${page.c}/${page.s}`;
  const svgDataUrl = inner => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">${inner}</svg>`)}`;
  const pageUrl = page => (page.svg !== undefined ? (page.url ??= svgDataUrl(page.svg)) : `pages/${page.c}/${page.s}.svg`);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  // A file name without the characters some systems refuse.
  const fileName = s => s.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();

  // ---------- settings ----------

  const DEFAULT_PREFERENCES = {
    paper: 'a4',
    header: true,
    nameLine: true,
    label: true,
    labelStyle: 'outline',
    labelLang: 'auto',
    upper: false,
    footer: true,
    stars: true,
    frame: 'rounded',
    cover: true,
    perSheet: 1,
    // With perSheet 2: the two pictures are landscape A5 halves with a cut line between them.
    halves: false,
  };
  const DEFAULT_PERSONAL = { title: '', childName: '', footerText: '', coverTitle: '' };

  // The fields of `source` named in `defaults` whose type matches the default's, so stored values from
  // any version can never break a layout.
  const pickFields = (source, defaults) => Object.fromEntries(Object.keys(defaults)
    .filter(key => source && typeof source === 'object' && typeof source[key] === typeof defaults[key])
    .map(key => [key, source[key]]));

  // Preferences and personal text in one object; saved as two keys (bcb:settings, bcb:personal).
  const loadSettings = () => ({
    ...DEFAULT_PREFERENCES,
    ...pickFields(store.get('settings', null), DEFAULT_PREFERENCES),
    ...DEFAULT_PERSONAL,
    ...pickFields(store.get('personal', null), DEFAULT_PERSONAL),
  });
  const saveSettings = () => {
    store.set('settings', pickFields(settings, DEFAULT_PREFERENCES));
    const personal = pickFields(settings, DEFAULT_PERSONAL);
    store.set('personal', Object.values(personal).some(value => value.trim()) ? personal : null);
  };

  let printList = [];
  // Ids of the themed books added to the print list, oldest first; emptied with the list.
  let printBooklets = [];
  const savePrintList = () => {
    if (!printList.length) printBooklets = [];
    store.set('printList', printList.length ? printList : null);
    store.set('printBooklets', printBooklets.length ? printBooklets : null);
    document.getElementById('print-count').textContent = printList.length;
  };

  // ---------- colors per drawing ----------

  const FILLS_LIMIT = 60;
  const FILLS_PREFIX = 'fills:';

  // The saved record of a drawing's colors as { t, f }, or null; the older bare-array form reads as t 0.
  function readFillRecord(id) {
    const saved = store.get(FILLS_PREFIX + id, null);
    if (Array.isArray(saved)) return { t: 0, f: saved };
    if (saved && Array.isArray(saved.f)) return { t: Number(saved.t) || 0, f: saved.f };
    return null;
  }
  const readFills = id => readFillRecord(id)?.f ?? [];

  // Every drawing with saved colors as { id, t, f }, most recently changed first.
  function coloredDrawings() {
    return store.keys().filter(key => key.startsWith(FILLS_PREFIX))
      .map(key => ({ id: key.slice(FILLS_PREFIX.length), ...readFillRecord(key.slice(FILLS_PREFIX.length)) }))
      .filter(record => record.f)
      .sort((a, b) => b.t - a.t);
  }

  // Drops the colors of the least recently changed drawings beyond `limit`.
  function trimFills(limit) {
    coloredDrawings().slice(limit).forEach(record => store.set(FILLS_PREFIX + record.id, null));
  }

  // Saves a drawing's fills stamped with the current time; an empty list removes them. When storage is
  // full, the oldest colored drawings are dropped to make room. Keeps at most FILLS_LIMIT drawings.
  function writeFills(id, fills) {
    const key = FILLS_PREFIX + id;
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

  // ---------- helpers ----------

  const normalize = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

  // Words that mean the same in Southern and Northern Vietnamese (and a few common variants). Matching is
  // on whole accented words, so a short word never matches inside a longer one; `not` lists compounds in
  // which the word means something else (the umbrella word inside the word for car).
  const SYNONYMS = [
    { words: ['heo', 'lợn'], not: ['cá heo'] },
    { words: ['trái', 'quả'], not: ['bên trái', 'trái tim'] },
    { words: ['áo thun', 'áo phông'] },
    { words: ['dù', 'ô'], not: ['ô tô', 'ô vuông', 'ô cửa'] },
    { words: ['bắp', 'ngô'], not: ['bắp cải', 'bí ngô'] },
    { words: ['thơm', 'dứa', 'khóm'] },
    { words: ['muỗng', 'thìa'] },
    { words: ['chén', 'bát'] },
    { words: ['ly', 'cốc'] },
    { words: ['nón', 'mũ'] },
    { words: ['vớ', 'tất'] },
    { words: ['mền', 'chăn'] },
    { words: ['cọp', 'hổ'] },
    { words: ['banh', 'bóng'], not: ['bóng bay', 'bóng đèn', 'bóng râm'] },
    { words: ['xe hơi', 'ô tô'] },
    { words: ['ghe', 'thuyền'] },
    { words: ['đậu phộng', 'lạc'] },
    { words: ['kiếng', 'kính'] },
    { words: ['bông', 'hoa'] },
  ];

  // The synonyms of the words in `text` (lowercase, accented), as one string.
  function synonymsOf(text) {
    const extra = [];
    for (const { words, not = [] } of SYNONYMS) {
      let rest = ` ${text.replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
      for (const compound of not) rest = rest.split(` ${compound} `).join(' ');
      if (words.some(word => rest.includes(` ${word} `))) extra.push(...words);
    }
    return extra.join(' ');
  }

  // Words that introduce a Vietnamese noun ("con meo" a cat, "qua tao" an apple); the word after them is the head noun.
  const CLASSIFIERS = new Set(['con', 'qua', 'trai', 'cai', 'chiec', 'cay', 'chu', 'so', 'hinh', 'bong']);

  // Text without accents, case and punctuation, words separated by one space and padded with a space on
  // both ends, so " word " finds whole words and " word" finds word starts.
  const searchWords = text => ` ${normalize(text).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

  // The head noun of a name: in Vietnamese the first word after a classifier, in English the last word.
  function headWord(name, language) {
    const words = searchWords(name).trim().split(' ').filter(Boolean);
    if (language === 'en') return words[words.length - 1] ?? '';
    const first = words.findIndex((word, i) => !CLASSIFIERS.has(word) || i === words.length - 1);
    return words[Math.max(0, first)] ?? '';
  }

  // Search data of something with names (Vietnamese first, then English, then any other wording) and
  // keyword tags: whole names, name words with their synonyms, head nouns, and tag words with synonyms.
  function searchEntry(names, tags) {
    const nameText = names.filter(Boolean).join(' ').toLowerCase();
    const tagText = tags.filter(Boolean).join(' ').toLowerCase();
    return {
      phrases: names.filter(Boolean).map(searchWords),
      names: searchWords(`${nameText} ${synonymsOf(nameText)}`),
      heads: [...(names[0] ?? '').split(/\s+-\s+/).map(part => headWord(part, 'vi')), ...(names[1] ?? '').split(/\s+-\s+/).map(part => headWord(part, 'en'))].filter(Boolean),
      tags: searchWords(`${tagText} ${synonymsOf(tagText)}`),
    };
  }

  // How well one query word matches a padded text: 3 a whole word, 2 the start of a word, 1 inside a word,
  // 0 not at all. One-letter words only match whole words.
  function matchLevel(text, word) {
    if (text.includes(` ${word} `)) return 3;
    if (word.length < 2) return 0;
    if (text.includes(` ${word}`)) return 2;
    return text.includes(word) ? 1 : 0;
  }

  // The query as search words; empty for a blank query.
  const queryWords = query => searchWords(query).trim().split(' ').filter(Boolean);

  // Score of an entry for the query words, 0 when a word matches neither its names nor its tags or
  // matches less well than `minLevel`. Any name match outranks any tag match; a whole word outranks a word
  // start, which outranks a match inside a word. Matching a name's head noun ("Con meo" rather than
  // "Gau meo" for "meo") and the whole query as a phrase of a name add a bonus.
  function searchScore(entry, words, minLevel = 1) {
    let score = 0;
    for (const word of words) {
      const name = matchLevel(entry.names, word);
      const tag = matchLevel(entry.tags, word);
      if (Math.max(name, tag) < minLevel) return 0;
      score += name >= minLevel ? 10 * name : tag;
    }
    if (words.some(word => entry.heads.includes(word))) score += 5;
    if (words.length > 1 && entry.phrases.some(phrase => phrase.includes(` ${words.join(' ')} `))) score += 10;
    return score;
  }

  // Themed books holding each page id.
  const bookletsByPage = new Map();
  for (const booklet of booklets) {
    for (const id of booklet.pages) bookletsByPage.set(id, [...(bookletsByPage.get(id) ?? []), booklet]);
  }

  // A page is found by its names and slug, and tagged with its topic, the books it is in and its keywords.
  const pageEntry = page => {
    const category = categoryById.get(page.c);
    const inBooklets = bookletsByPage.get(pageId(page)) ?? [];
    return searchEntry([page.vi, page.en, page.s.replace(/-/g, ' ')],
      [category?.vi, category?.en, ...(category?.k ?? []), ...inBooklets.flatMap(booklet => [booklet.vi, booklet.en, ...(booklet.k ?? [])]), ...(page.k ?? [])]);
  };
  const searchIndex = new Map(pages.map(page => [page, pageEntry(page)]));
  const categoryEntries = new Map(categories.map(category => [category, searchEntry([category.vi, category.en], category.k ?? [])]));
  const bookletEntries = new Map(booklets.map(booklet => [booklet, searchEntry([booklet.vi, booklet.en], booklet.k ?? [])]));

  // ---------- my pictures (made on this device from photos) ----------

  const MY_CATEGORY = 'my-pages';
  const MY_PAGES_LIMIT = 30;
  // Saved pictures, newest first: { s: slug, vi, en, l: level, svg: inner markup of an 800x800 drawing }.
  let myPages = [];
  const isMyPage = value => value && typeof value.s === 'string' && typeof value.svg === 'string' && typeof value.vi === 'string';

  // Rebuilds the "My pictures" topic from myPages: listed first among topics, absent when there are none.
  function syncMyPages() {
    for (let i = pages.length - 1; i >= 0; i--) {
      if (pages[i].c !== MY_CATEGORY) continue;
      pageById.delete(pageId(pages[i]));
      searchIndex.delete(pages[i]);
      pages.splice(i, 1);
    }
    const categoryIndex = categories.findIndex(category => category.id === MY_CATEGORY);
    if (categoryIndex >= 0) categories.splice(categoryIndex, 1);
    categoryById.delete(MY_CATEGORY);
    if (!myPages.length) return;
    const category = { id: MY_CATEGORY, vi: STRINGS.vi.myPages, en: STRINGS.en.myPages, count: myPages.length, cover: myPages[0].s };
    categories.unshift(category);
    categoryById.set(MY_CATEGORY, category);
    const myCatalogPages = myPages.map(myPage => ({ c: MY_CATEGORY, s: myPage.s, vi: myPage.vi, en: myPage.en ?? myPage.vi, l: myPage.l || 2, svg: myPage.svg }));
    pages.unshift(...myCatalogPages);
    for (const page of myCatalogPages) {
      pageById.set(pageId(page), page);
      searchIndex.set(page, searchEntry([page.vi, page.en], [STRINGS.vi.myPages, STRINGS.en.myPages]));
    }
  }

  // Stores a new picture and returns its catalog page, or null when storage is full.
  function saveMyPage(name, level, svg) {
    const myPage = { s: `p${Date.now().toString(36)}`, vi: name, en: name, l: level, svg };
    const next = [myPage, ...myPages].slice(0, MY_PAGES_LIMIT);
    if (!store.set('myPages', next)) return null;
    myPages = next;
    syncMyPages();
    return pageById.get(`${MY_CATEGORY}/${myPage.s}`);
  }

  // Deletes pictures made from photos (all of them when `slugs` is null), with their colors and print
  // list entries.
  function deleteMyPages(slugs) {
    const removed = myPages.filter(myPage => !slugs || slugs.includes(myPage.s));
    myPages = myPages.filter(myPage => !removed.includes(myPage));
    store.set('myPages', myPages.length ? myPages : null);
    const removedIds = removed.map(myPage => `${MY_CATEGORY}/${myPage.s}`);
    removedIds.forEach(id => writeFills(id, []));
    printList = printList.filter(id => !removedIds.includes(id));
    syncMyPages();
    savePrintList();
  }

  // Applies the storage policy to what is stored now: migrates and removes legacy or unknown keys,
  // drops colors of pages that no longer exist and caps the colored drawings. Never throws.
  function cleanStorage() {
    const storedSettings = store.get('settings', null);
    const legacyPersonal = pickFields(storedSettings, DEFAULT_PERSONAL);
    if (Object.keys(legacyPersonal).length) {
      store.set('personal', { ...pickFields(store.get('personal', null), DEFAULT_PERSONAL), ...legacyPersonal });
    }
    if (storedSettings !== null) store.set('settings', pickFields(storedSettings, DEFAULT_PREFERENCES));
    const known = new Set(['lang', 'settings', 'personal', 'printList', 'printBooklets', 'myPages', 'kidTip']);
    for (const key of store.keys()) {
      const value = store.get(key, null);
      const isFills = key.startsWith(FILLS_PREFIX);
      if (value === null || (!known.has(key) && !isFills) || (isFills && !pageById.has(key.slice(FILLS_PREFIX.length)))) {
        store.set(key, null);
      }
    }
    trimFills(FILLS_LIMIT);
  }

  // Reads everything stored into the app's state; used at start and after a backup import or a reset.
  function loadState() {
    lang = ['vi', 'en'].includes(store.get('lang', null)) ? store.get('lang') : detectLang();
    const storedPages = store.get('myPages', []);
    myPages = Array.isArray(storedPages) ? storedPages.filter(isMyPage) : [];
    syncMyPages();
    cleanStorage();
    settings = loadSettings();
    const storedList = store.get('printList', []);
    printList = Array.isArray(storedList) ? [...new Set(storedList)].filter(id => pageById.has(id)) : [];
    const storedBooklets = store.get('printBooklets', []);
    printBooklets = Array.isArray(storedBooklets) ? storedBooklets.filter(id => booklets.some(b => b.id === id)) : [];
  }

  let settings = { ...DEFAULT_PREFERENCES, ...DEFAULT_PERSONAL };
  loadState();

  // ---------- speech ----------

  const speechSupported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

  // Resolves to the device's voices; some browsers only list them after a "voiceschanged" event.
  function loadVoices() {
    const voices = speechSynthesis.getVoices();
    if (voices.length) return Promise.resolve(voices);
    return new Promise(resolve => {
      const done = () => resolve(speechSynthesis.getVoices());
      speechSynthesis.addEventListener('voiceschanged', done, { once: true });
      setTimeout(done, 1500);
    });
  }

  // Reads a page's name aloud in the picture-name language(s), using an installed Vietnamese or English
  // voice; shows a message for a language the device has no voice for.
  async function speakName(page) {
    if (!speechSupported) return;
    const mode = settings.labelLang === 'auto' ? lang : settings.labelLang;
    const parts = mode === 'both' ? [['vi', page.vi], ['en', page.en]] : [[mode, nameOf(page, mode)]];
    const voices = await loadVoices();
    speechSynthesis.cancel();
    for (const [language, text] of parts) {
      const voice = voices.find(v => v.lang.toLowerCase().replace('_', '-').startsWith(language));
      if (!voice) {
        toast(t('noVoice', { language: language === 'vi' ? t('langVi') : t('langEn') }));
        continue;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 0.85;
      speechSynthesis.speak(utterance);
    }
  }

  // Shows a short message at the bottom of the screen for a few seconds, in the page's status region
  // (role=status), so screen readers announce it too. With `action` ({ label, run }) the message has a
  // button (focused at once) that runs it and hides the message, and stays longer.
  let toastTimer = null;
  function toast(message, action = null) {
    const element = document.getElementById('toast');
    element.textContent = message;
    element.hidden = false;
    clearTimeout(toastTimer);
    if (action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'toast-action';
      button.textContent = action.label;
      button.addEventListener('click', () => {
        element.hidden = true;
        action.run();
      });
      element.append(' ', button);
      button.focus({ preventScroll: true });
    }
    toastTimer = setTimeout(() => { element.hidden = true; }, action ? 8000 : 2600);
  }

  // Tells screen readers a message without showing it (search result counts).
  function announce(message) {
    document.getElementById('status').textContent = message;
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
    if (page.svg !== undefined) return page.svg;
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
  };

  // ---------- sheet drawing (all text becomes vector paths) ----------

  // Sheet sizes in tenths of a millimetre, so the SVG viewBox maps 1:1 onto the paper.
  const PAPER = { a4: { w: 2100, h: 2970, css: 'A4 portrait' }, letter: { w: 2159, h: 2794, css: 'letter portrait' } };
  const INK = '#222';

  // Extra space after each letter of bubble letters, in em, so their outlines never touch.
  const BUBBLE_SPACING = 0.05;

  // Returns path data for text centered in box. The size shrinks to fit the box width; the baseline is
  // placed from the font's cap height so words with and without accents share one baseline.
  // `letterSpacing` (em) is added after every letter.
  function textPath(font, text, box, capHeight, letterSpacing = 0) {
    if (!text.trim()) return null;
    const options = { letterSpacing };
    const unitsPerEm = font.unitsPerEm;
    const capRatio = (font.tables.os2?.sCapHeight || unitsPerEm * 0.7) / unitsPerEm;
    let size = capHeight / capRatio;
    const width = font.getAdvanceWidth(text, size, options);
    if (width > box.w) size *= box.w / width;
    const path = font.getPath(text, 0, 0, size, options);
    const bb = path.getBoundingBox();
    const x = box.x + (box.w - (bb.x2 - bb.x1)) / 2 - bb.x1;
    const y = box.y + (box.h + size * capRatio) / 2;
    const placed = font.getPath(text, x, y, size, options);
    return { d: placed.toPathData(1), path: placed, size };
  }

  // Splits text outlines into the pieces a child sees as separate shapes: every outer contour together
  // with the holes inside it (the counter of "o"), so each letter body and each accent is a piece of its
  // own. Containment is tested on contour points (end and control points), which is exact enough for
  // glyph outlines. Returns path data per piece, in reading order.
  function textPieces(path) {
    const contours = [];
    for (const command of path.commands) {
      if (command.type === 'M') contours.push({ commands: [], points: [], holes: [] });
      const contour = contours[contours.length - 1];
      if (!contour) continue;
      contour.commands.push(command);
      for (const [kx, ky] of [['x', 'y'], ['x1', 'y1'], ['x2', 'y2']]) {
        if (kx in command) contour.points.push([command[kx], command[ky]]);
      }
    }
    const contains = (points, [x, y]) => {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i];
        const [xj, yj] = points[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    };
    for (const contour of contours) {
      let area = 0;
      contour.points.forEach(([x, y], i) => {
        const [nx, ny] = contour.points[(i + 1) % contour.points.length];
        area += x * ny - nx * y;
      });
      contour.area = Math.abs(area / 2);
    }
    for (const contour of contours) {
      contour.parents = contours.filter(other => other !== contour && other.area > contour.area && contains(other.points, contour.points[0]));
    }
    const outers = contours.filter(contour => contour.parents.length % 2 === 0);
    for (const contour of contours) {
      if (contour.parents.length % 2 === 0) continue;
      const owner = contour.parents.filter(parent => parent.parents.length % 2 === 0).sort((p, q) => p.area - q.area)[0];
      if (owner) owner.holes.push(contour);
    }
    return outers.map(outer => {
      const piece = new window.opentype.Path();
      piece.commands = [outer, ...outer.holes].flatMap(contour => contour.commands);
      return piece.toPathData(1);
    });
  }

  // Text in one of the label styles: "solid" ink, "dotted" single-stroke letters to trace (traceMarkup;
  // solid when the stroke font is not loaded or cannot draw a character), or "outline" bubble letters to
  // color (a white glyph inside a dark ring that lies outside the glyph, about 0.03 em wide, so accents
  // stay apart from their letters and small counters stay open). Bubble letters are colorable as `group`,
  // one piece (letter body or accent) at a time.
  function textMarkup(font, text, box, capHeight, style, group) {
    if (style === 'dotted') {
      const trace = traceMarkup(text, box, capHeight, group);
      if (trace !== null) return trace;
      style = 'solid';
    }
    const outline = style !== 'solid';
    const result = textPath(font, text, box, capHeight, outline ? BUBBLE_SPACING : 0);
    if (!result) return '';
    const { d, path, size } = result;
    if (style === 'solid') return `<path d="${d}" fill="${INK}"/>`;
    const ring = Math.max(4.5, size * 0.032);
    const outer = Math.max(2 * ring + 1, size * 0.068);
    // Every visible piece (letter body, accent) is its own white shape, so a tap colors just that piece;
    // all dark rings come first so no ring covers a neighbouring piece.
    const pieces = textPieces(path);
    return `<g data-colorable="${group}" stroke-linejoin="round">`
      + pieces.map(piece => `<path d="${piece}" fill="${INK}" stroke="${INK}" stroke-width="${outer.toFixed(1)}"/>`).join('')
      + pieces.map(piece => `<path d="${piece}" fill="#fff" stroke="#fff" stroke-width="${(outer - 2 * ring).toFixed(1)}"/>`).join('')
      + '</g>';
  }

  // Tracing dots are medium grey, so a child's own pencil line shows on top of them; start dots are darker.
  const TRACE_GREY = '#8c8c8c';
  const TRACE_START = '#4a4a4a';

  // Single-stroke letters (assets/stroke-font.js) drawn as dots to trace in `box`: dots sit evenly along
  // every stroke piece, with one on each corner and end, and a larger dark dot marks where each stroke
  // starts. The size follows the font's full metrics, so lines of one cap height match whatever their
  // letters. Returns '' for blank text, null when the stroke font is not loaded or lacks a character.
  function traceMarkup(text, box, capHeight, group) {
    if (!text.trim()) return '';
    const strokeFont = window.BCB_STROKE_FONT;
    if (!strokeFont || !strokeFont.covers(text, 'print')) return null;
    const dot = Math.max(6, capHeight * 0.06);
    const layout = strokeFont.layout(text, { x: box.x, y: box.y, width: box.w, height: box.h, metrics: 'full', strokeWidth: dot * 2, scale: capHeight / 100 });
    const gap = dot * 1.9;
    const dashes = layout.strokes.flatMap(stroke => (stroke.dot ? [] : stroke.pieces)).filter(piece => piece.length > 0).map(piece => {
      const period = (piece.length / Math.max(1, Math.round(piece.length / gap))) * 0.9999;
      return `<path d="${piece.d}" stroke-dasharray="0.1 ${(period - 0.1).toFixed(2)}"/>`;
    }).join('');
    const dots = layout.strokes.filter(stroke => stroke.dot).map(stroke => `<path d="${stroke.d}"/>`).join('');
    const starts = layout.starts.map(start => `<circle cx="${start.x}" cy="${start.y}" r="${(dot * 0.8).toFixed(1)}"/>`).join('');
    return `<g data-trace="${group}"><g fill="none" stroke="${TRACE_GREY}" stroke-width="${dot.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round">${dashes}${dots}</g><g fill="${TRACE_START}">${starts}</g></g>`;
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

  // Grey of the dashed cut line and scissors between A5 halves.
  const CUT_GREY = '#9a9a9a';

  // The font's cap height as a share of its em.
  const capRatio = font => (font.tables.os2?.sCapHeight || font.unitsPerEm * 0.7) / font.unitsPerEm;

  // Most sheet units per drawing unit: a small drawing grows to fill its area, but its lines never get
  // much thicker than those of a drawing filling the width of an A4 sheet (2.15).
  const DRAWING_MAX_SCALE = 2.6;
  // Space kept around a drawing's ink, in drawing units.
  const DRAWING_PAD = 10;

  // A drawing scaled so its ink bounding box (page.b, [x, y, width, height] in drawing units; the whole
  // 800 x 800 canvas when unknown) fits `area` { x, y, w, h }, centered, as a colorable nested <svg> whose
  // viewBox is that box plus a small margin. Wide and tall subjects so use the room a square would waste.
  function drawingMarkup(page, inner, area) {
    const [bx, by, bw, bh] = Array.isArray(page.b) && page.b.length === 4 ? page.b : [0, 0, 800, 800];
    const viewBox = [bx - DRAWING_PAD, by - DRAWING_PAD, bw + 2 * DRAWING_PAD, bh + 2 * DRAWING_PAD];
    const scale = Math.max(0.01, Math.min(area.w / viewBox[2], area.h / viewBox[3], DRAWING_MAX_SCALE));
    const width = viewBox[2] * scale;
    const height = viewBox[3] * scale;
    const x = area.x + (area.w - width) / 2;
    const y = area.y + (area.h - height) / 2;
    return `<g data-colorable="drawing"><svg x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}" viewBox="${viewBox.join(' ')}">${inner}</svg></g>`;
  }

  // The picture name in the label language(s) as [{ language, parts }]: Vietnamese first when both are
  // shown, English left out when it is the same text. A name written "A - B" has the parts [A, B].
  function labelNames(page) {
    const mode = settings.labelLang === 'auto' ? lang : settings.labelLang;
    const languages = mode === 'both' ? (page.en && page.en !== page.vi ? ['vi', 'en'] : ['vi']) : [mode];
    return languages.map(language => {
      const name = nameOf(page, language);
      const text = settings.upper ? name.toLocaleUpperCase(language) : name;
      return { language, parts: text.split(/\s+-\s+/).filter(part => part.trim()) };
    });
  }

  // Lines of the picture name under a full-size drawing, each { text, height, cap } in sheet units, never
  // with a dash: one line per part of the name; when two languages are shown, the first is larger and the
  // second takes one line with its parts joined by a comma.
  function labelLines(page) {
    const names = labelNames(page);
    const lines = names.flatMap((name, i) => (i === 0 ? name.parts : [name.parts.join(', ')]).map(text => ({ text, primary: i === 0 })));
    if (lines.length === 1) return [{ text: lines[0].text, height: 270, cap: 140 }];
    if (names.length === 1) return lines.map(line => ({ text: line.text, height: 190, cap: 96 }));
    if (lines.length === 2) return lines.map(line => (line.primary ? { text: line.text, height: 230, cap: 118 } : { text: line.text, height: 160, cap: 76 }));
    return lines.map(line => (line.primary ? { text: line.text, height: 165, cap: 84 } : { text: line.text, height: 120, cap: 58 }));
  }

  // The default sheet title: "Let's trace" when every page is a tracing worksheet.
  const defaultTitle = sheetPages => t(sheetPages.length && sheetPages.every(page => page.c.startsWith('tracing-')) ? 'traceTitleDefault' : 'headerTitleDefault');

  // The "Name: ..... Date: ....." line with its baseline at `baseline` between x = left and W - left, with
  // the child's name written above the dotted line when one is set.
  function nameLineMarkup(font, W, baseline, left = 200) {
    const nameLabel = t('nameLabel');
    const dateLabel = t('dateLabel');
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
      // The name sits on its own baseline 28 units above the dotted line, so descenders (g, y, p) and
      // dot-below accents stay clear of the dots.
      const capHeight = 48;
      const nameBaseline = baseline - 28;
      const box = { x: left + nameWidth + 30, y: nameBaseline - 50 - capHeight / 2, w: dateX - 100 - (left + nameWidth + 30), h: 100 };
      const name = textPath(font, childName, box, capHeight);
      if (name) out += `<path d="${name.d}" fill="${INK}"/>`;
    }
    return out;
  }

  function headerMarkup(font, W, top, title) {
    let out = '';
    let y = top;
    if (settings.header) {
      const titleBox = { x: 380, y, w: W - 760, h: 210 };
      out += textMarkup(font, title, titleBox, 104, 'outline', 'header');
      // A stars border already has stars in the corners next to the title.
      if (settings.frame !== 'stars') out += `<g data-colorable="header">${star(260, y + 105, 62)}${star(W - 260, y + 105, 62)}</g>`;
      y += 230;
    }
    if (settings.nameLine) {
      out += nameLineMarkup(font, W, y + 80);
      y += 120;
    }
    return { markup: out, bottom: y };
  }

  function footerMarkup(font, W, bottom) {
    if (!settings.footer) return { markup: '', top: bottom };
    const text = settings.footerText.trim() || t('footerDefault');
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
      out += '</g>';
    }
    return { markup: out, top: baseline - 120 };
  }

  // The paper of the current settings in sheet units.
  const paperSize = () => PAPER[settings.paper] ?? PAPER.a4;

  // Opens a sheet SVG of the paper size with a white background; `pageIdText` names its first picture.
  const sheetOpen = (W, H, pageIdText) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"${pageIdText ? ` data-page="${esc(pageIdText)}"` : ''}><rect width="${W}" height="${H}" fill="#fff"/>`;

  // Builds one printable sheet as an SVG string: optional frame, header, the drawing, its name and a
  // footer, laid out top to bottom with the drawing sized to all remaining space.
  function buildSheet(font, page, drawingInner) {
    const { w: W, h: H } = paperSize();
    const inner = 170;
    const title = settings.title.trim() || defaultTitle([page]);
    const header = headerMarkup(font, W, inner, title);
    const footer = footerMarkup(font, W, H - inner + 40);
    let labelMarkup = '';
    let labelTop = footer.top;
    if (settings.label) {
      // Tracing letters are fitted with room for accents and descenders, so their lines are taller.
      const lines = labelLines(page).map(line => (settings.labelStyle === 'dotted' ? { ...line, height: Math.round(line.height * 1.15) } : line));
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
    return sheetOpen(W, H, pageId(page))
      + frameMarkup(W, H, settings.frame)
      + header.markup
      + drawingMarkup(page, drawingInner, area)
      + labelMarkup
      + footer.markup
      + '</svg>';
  }

  // The picture name under a small picture cell in `box`: one line per language, the parts of a name
  // joined with a comma instead of a dash.
  function cellLabelMarkup(font, page, box, capHeight, group) {
    const lines = labelNames(page).map(name => name.parts.join(', '));
    if (lines.length === 1) return textMarkup(font, lines[0], box, capHeight, settings.labelStyle, group);
    const firstHeight = box.h * 0.56;
    return textMarkup(font, lines[0], { ...box, h: firstHeight }, capHeight * 0.72, settings.labelStyle, group)
      + textMarkup(font, lines[1], { ...box, y: box.y + firstHeight, h: box.h - firstHeight }, capHeight * 0.58, settings.labelStyle, `${group}b`);
  }

  // Builds one sheet holding 2 (stacked) or 4 (2 x 2) pictures, each with its name, under the usual
  // optional header and above the usual optional footer. Missing pictures leave their cells empty.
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
    const labelHeight = settings.label ? (perSheet === 4 ? 150 : 190) : 0;
    let cells = '';
    cellPages.forEach((page, i) => {
      const cellX = inner + (i % columns) * (cellWidth + gap);
      const cellY = areaTop + Math.floor(i / columns) * (cellHeight + gap);
      cells += drawingMarkup(page, drawings[i], { x: cellX, y: cellY, w: cellWidth, h: cellHeight - labelHeight });
      if (labelHeight) {
        const box = { x: cellX, y: cellY + cellHeight - labelHeight, w: cellWidth, h: labelHeight };
        cells += cellLabelMarkup(font, page, box, perSheet === 4 ? 62 : 80, `label${i}`);
      }
    });
    return sheetOpen(W, H, pageId(cellPages[0]))
      + frameMarkup(W, H, settings.frame)
      + header.markup
      + cells
      + footer.markup
      + '</svg>';
  }

  // A pair of scissors at (x, y) pointing right, about 80 units long, in grey lines.
  const scissorsMarkup = (x, y) => `<g fill="#fff" stroke="${CUT_GREY}" stroke-width="6" stroke-linecap="round"><path d="M${x + 22} ${y - 14} L${x + 80} ${y + 10} M${x + 22} ${y + 14} L${x + 80} ${y - 10}"/><circle cx="${x + 10}" cy="${y - 18}" r="12"/><circle cx="${x + 10}" cy="${y + 18}" r="12"/></g>`;

  // Builds one sheet cut into two landscape A5 halves (top and bottom) with a dashed cut line between
  // them. Each half is a small sheet of its own: border, name line, the drawing and its name, and the
  // A missing second picture leaves the bottom half empty.
  function buildHalvesSheet(font, cellPages, drawings) {
    const { w: W, h: H } = paperSize();
    const half = H / 2;
    let out = sheetOpen(W, H, pageId(cellPages[0]));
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
      content += drawingMarkup(page, drawings[i], { x: 190, y: top + 20, w: W - 380, h: bottom - labelHeight - top - 30 });
      out += `<g transform="translate(0 ${(i * half).toFixed(1)})">${content}</g>`;
    });
    out += `<path data-cut="" d="M150 ${half} H${W - 40}" stroke="${CUT_GREY}" stroke-width="5" stroke-dasharray="28 20" fill="none"/>`;
    out += scissorsMarkup(40, half);
    return out + '</svg>';
  }

  // A ribbon (name plate) centered at (cx, cy): a rounded band with folded, notched tails, all colorable.
  function ribbonMarkup(cx, cy, width, height) {
    const left = cx - width / 2;
    const right = cx + width / 2;
    const top = cy - height / 2;
    const tail = height * 0.9;
    const drop = height * 0.28;
    const tailShape = side => {
      const x0 = side < 0 ? left + 40 : right - 40;
      const x1 = x0 + side * (tail + 40);
      return `<polygon points="${x0},${top + drop} ${x1},${top + drop} ${x1 - side * height * 0.32},${cy + drop} ${x1},${top + height + drop} ${x0},${top + height + drop}" fill="#fff" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/>`;
    };
    return `<g data-colorable="ribbon">${tailShape(-1)}${tailShape(1)}<rect x="${left}" y="${top}" width="${width}" height="${height}" rx="${height * 0.22}" fill="#fff" stroke="${INK}" stroke-width="12"/></g>`;
  }

  // The index of a list's cover picture: its first picture (not a letter, number or worksheet) among the
  // ids in `preferredIds` when there is one, else its first picture, else its first page.
  function heroIndex(coverPages, preferredIds = []) {
    const preferred = coverPages.findIndex(page => isPicturePage(page) && preferredIds.includes(pageId(page)));
    return preferred >= 0 ? preferred : Math.max(0, coverPages.findIndex(isPicturePage));
  }

  // The cover of a booklet: the theme title in bubble letters, one large drawing (coverPages[hero]), the
  // child's name on a ribbon (or a dotted line to write it) and a few reward stars.
  function buildCover(font, coverPages, drawings, title, hero) {
    const { w: W, h: H } = paperSize();
    let out = sheetOpen(W, H, '');
    out += frameMarkup(W, H, settings.frame === 'none' ? 'rounded' : settings.frame);
    out += textMarkup(font, title || t('coverTitle'), { x: 260, y: 230, w: W - 520, h: 330 }, 170, 'outline', 'header');
    if (coverPages[hero]) out += drawingMarkup(coverPages[hero], drawings[hero], { x: 260, y: 620, w: W - 520, h: H - 620 - 860 });
    const ribbonY = H - 560;
    out += ribbonMarkup(W / 2, ribbonY, W - 820, 250);
    const childName = settings.childName.trim();
    if (childName) {
      out += textMarkup(font, childName, { x: 470, y: ribbonY - 110, w: W - 940, h: 220 }, 120, 'outline', 'label0');
    } else {
      const nameLabel = t('nameLabel');
      const size = 70;
      const width = font.getAdvanceWidth(nameLabel, size);
      const left = 500;
      const baseline = ribbonY + 30;
      out += `<path d="${font.getPath(nameLabel, left, baseline, size).toPathData(1)}" fill="${INK}"/>`;
      out += `<path d="M${left + width + 24} ${baseline + 6} H${W - 500}" stroke="#666" stroke-width="10" stroke-dasharray="0.1 26" stroke-linecap="round" fill="none"/>`;
    }
    out += `<g data-colorable="footer">${[-1, 0, 1].map(i => star(W / 2 + i * 190, H - 270, i ? 52 : 66)).join('')}</g>`;
    return out + '</svg>';
  }


  // ---------- printing and export ----------

  // Layout shared by every printout: the page box is the paper with no margin, and each sheet fills the
  // page area the browser actually provides, keeping its proportions. Browsers that honour "margin: 0"
  // (Chrome, Edge, Firefox) give the whole paper, so the sheet fits it exactly; Safari may keep room for
  // its own headers and footers, and the sheet then shrinks to fit, centered, instead of being cut off.
  // Each sheet is 1 mm shorter than its page so rounding never spills onto an extra blank page.
  function printStyles(sheetSelector) {
    const paper = PAPER[settings.paper] ?? PAPER.a4;
    return `@page { size: ${paper.css}; margin: 0; }
      html, body { margin: 0; padding: 0; height: 100%; background: #fff; }
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      ${sheetSelector} { height: calc(100% - 1mm); overflow: hidden; break-inside: avoid; break-after: page; page-break-after: always; }
      ${sheetSelector}:last-child { break-after: auto; page-break-after: auto; }
      ${sheetSelector} svg { display: block; width: 100%; height: 100%; }`;
  }

  // Prints sheets from a hidden iframe holding only those sheets, so nothing of the app (top bar, scroll
  // position, sticky panels, cached styles) can move or clip them. The frame stays until the next print,
  // because some browsers return from print() before the dialog has finished reading the page.
  function printSheets(svgStrings) {
    document.getElementById('print-frame')?.remove();
    const frame = document.createElement('iframe');
    frame.id = 'print-frame';
    frame.title = t('print');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = 'position: fixed; right: 0; bottom: 0; width: 0; height: 0; border: 0;';
    frame.addEventListener('load', () => {
      frame.contentWindow.focus();
      frame.contentWindow.print();
    }, { once: true });
    frame.srcdoc = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(t('brand'))}</title>`
      + `<style>${printStyles('.sheet')}</style></head><body>`
      + svgStrings.map(svg => `<div class="sheet">${svg}</div>`).join('')
      + '</body></html>';
    document.body.appendChild(frame);
  }

  // Cmd+P / Ctrl+P in the page editor prints the current sheet with the same layout as the Print button.
  window.addEventListener('beforeprint', () => {
    const sheetSvg = document.querySelector('#sheet > svg');
    if (!sheetSvg) return;
    let style = document.getElementById('print-style');
    if (!style) {
      style = document.createElement('style');
      style.id = 'print-style';
      document.head.appendChild(style);
    }
    style.textContent = `@media print { ${printStyles('#print-root .print-sheet')} }`;
    printRoot.innerHTML = `<div class="print-sheet">${serialize(sheetSvg)}</div>`;
    document.documentElement.classList.add('printing-sheet');
  });
  window.addEventListener('afterprint', () => {
    printRoot.innerHTML = '';
    document.documentElement.classList.remove('printing-sheet');
  });

  function serialize(svgElement) {
    return new XMLSerializer().serializeToString(svgElement);
  }

  // Renders a sheet SVG onto a white canvas at the given resolution. Sheet units are tenths of a
  // millimetre, so each side is rounded on its own: A4 at 300 dpi is exactly 2480 x 3508 pixels.
  function svgToCanvas(svgText, dpi) {
    return new Promise((resolve, reject) => {
      const [, , vw, vh] = svgText.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
      const width = Math.round((vw / 254) * dpi);
      const height = Math.round((vh / 254) * dpi);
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
        resolve(canvas);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('SVG could not be rendered'));
      };
      image.src = url;
    });
  }

  async function svgToPng(svgText, dpi) {
    const canvas = await svgToCanvas(svgText, dpi);
    return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('PNG export failed'))), 'image/png'));
  }

  // Builds a vector PDF with one page per sheet at the exact paper size (assets/pdf-vector.js).
  async function sheetsToPdf(svgStrings) {
    await loadScript('assets/pdf-vector.js');
    const paper = PAPER[settings.paper] ?? PAPER.a4;
    return window.BCB_PDF.sheetsToPdf(svgStrings, { widthMm: paper.w / 10, heightMm: paper.h / 10 });
  }

  async function downloadPdf(svgStrings, filename) {
    toast(t('makingPdf'));
    try {
      download(await sheetsToPdf(svgStrings), filename);
    } catch (error) {
      toast(error.message);
    }
  }

  // Safari ignores the page's @page size and margins when printing; other engines honour them.
  const isSafari = /^((?!chrome|chromium|crios|fxios|edg|android).)*safari/i.test(navigator.userAgent);
  // iPhone and iPad (iPadOS reports itself as a Mac with a touch screen): printing a web page there is
  // unreliable, so the PDF is the main way to print.
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  // The print and PDF buttons in the order that suits the device: on iPhone and iPad the PDF comes first
  // and is the main action. The labels are markup; `names` (optional [print, pdf]) become the buttons'
  // accessible names.
  function printButtonsMarkup(printAction, pdfAction, printLabel, pdfLabel, names = null) {
    const name = i => (names ? ` aria-label="${esc(names[i])}"` : '');
    const print = `<button type="button" class="btn ${isIOS ? 'btn-ghost' : 'btn-big'}" data-action="${printAction}"${name(0)}>${ICONS.print}${printLabel}</button>`;
    const pdf = `<button type="button" class="btn ${isIOS ? 'btn-big' : 'btn-ghost'}" data-action="${pdfAction}"${name(1)}>${ICONS.download}${pdfLabel}</button>`;
    return isIOS ? pdf + print : print + pdf;
  }

  // How to get a full-size print on this device: on iPhone and iPad one line about printing the PDF; in
  // desktop Safari the explanation of its smaller prints, folded behind a question; nothing elsewhere.
  function printTipMarkup() {
    if (isIOS) return `<p class="hint print-tip ios-tip">${ICONS.download}<span>${esc(t('iosTip'))}</span></p>`;
    if (isSafari) return `<details class="safari-hint"><summary>${esc(t('safariSmall'))}</summary><p>${esc(t('safariHint'))}</p></details>`;
    return '';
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

  // The sheet layout chosen for lists: '1', '2', 'a5' (two A5 halves) or '4' pictures per sheet.
  function sheetLayout() {
    const perSheet = Number(settings.perSheet);
    if (perSheet === 2) return settings.halves ? 'a5' : '2';
    return perSheet === 4 ? '4' : '1';
  }

  // Loads the label font, plus the single-stroke font when labels are dotted to trace (a failure to load
  // it leaves dotted labels solid). Resolves to the label font.
  let strokeFontPromise = null;
  function loadLettering() {
    if (settings.labelStyle === 'dotted' && !window.BCB_STROKE_FONT) {
      strokeFontPromise ??= loadScript('assets/stroke-font.js').catch(() => { strokeFontPromise = null; });
    }
    return Promise.all([loadFont(), settings.labelStyle === 'dotted' ? strokeFontPromise : null]).then(([font]) => font);
  }

  // Builds the sheets for a list of page ids in order, as [{ svg, pages, cover }]: one picture per sheet,
  // or 2, 2 as A5 halves, or 4 per sheet as the settings say, with a cover first (titled `coverTitle`,
  // its picture preferably one of `coverIds`) when enabled and there is more than one page.
  async function buildSheets(ids, coverTitle, coverIds = []) {
    const font = await loadLettering();
    const list = ids.map(id => pageById.get(id)).filter(Boolean);
    const drawings = await Promise.all(list.map(loadDrawing));
    const layout = sheetLayout();
    const perSheet = layout === '4' ? 4 : layout === '1' ? 1 : 2;
    const sheets = [];
    for (let start = 0; start < list.length; start += perSheet) {
      const sheetPages = list.slice(start, start + perSheet);
      const sheetDrawings = drawings.slice(start, start + perSheet);
      const svg = layout === '1' ? buildSheet(font, sheetPages[0], sheetDrawings[0])
        : layout === 'a5' ? buildHalvesSheet(font, sheetPages, sheetDrawings)
          : buildMultiSheet(font, sheetPages, sheetDrawings, perSheet);
      sheets.push({ svg, pages: sheetPages, cover: false });
    }
    if (settings.cover && list.length > 1) {
      const hero = heroIndex(list, coverIds);
      sheets.unshift({ svg: buildCover(font, list, drawings, coverTitle, hero), pages: [list[hero]], cover: true });
    }
    return sheets;
  }

  // The SVG strings of buildSheets().
  const bookletSheets = async (ids, coverTitle, coverIds) => (await buildSheets(ids, coverTitle, coverIds)).map(sheet => sheet.svg);

  function addToPrintList(ids) {
    const added = ids.filter(id => pageById.has(id) && !printList.includes(id));
    printList.push(...added);
    savePrintList();
    return added.length;
  }

  // The pages of a themed book that exist in the catalog.
  const bookletPages = booklet => booklet.pages.filter(id => pageById.has(id));
  const bookletInList = booklet => bookletPages(booklet).every(id => printList.includes(id));

  // Adds pages of a themed book (all of them unless `ids` says which) to the print list and remembers the
  // book for the cover title. Returns the number of pages added, 0 when all of them were there already.
  function addBookletToPrintList(booklet, ids = bookletPages(booklet)) {
    const added = addToPrintList(ids);
    if (added) {
      printBooklets = [...printBooklets.filter(id => id !== booklet.id), booklet.id];
      savePrintList();
    }
    return added;
  }

  // The most recently added themed book that still has a page in the print list, or null.
  function printListBooklet() {
    for (const id of [...printBooklets].reverse()) {
      const booklet = booklets.find(b => b.id === id);
      if (booklet && printList.some(pageInList => booklet.pages.includes(pageInList))) return booklet;
    }
    return null;
  }

  // The name of printListBooklet(), or ''.
  const printListTitle = () => (printListBooklet() ? bookletName(printListBooklet()) : '');

  // The pages the print list's cover picture is preferably taken from: those of printListBooklet().
  const printListCoverIds = () => printListBooklet()?.pages ?? [];

  // The cover title of the print list: the one typed in, else the last added book's name, else ''.
  const printListCoverTitle = () => settings.coverTitle.trim() || printListTitle();

  // ---------- views ----------

  const PAGE_SIZE = 120;
  // Gallery filters live for this visit only (sessionStorage).
  const galleryState = { q: String(session.get('q', '')), level: [0, 1, 2, 3].includes(session.get('level', 0)) ? session.get('level', 0) : 0, limit: PAGE_SIZE };
  const saveGalleryState = () => {
    session.set('q', galleryState.q.trim() ? galleryState.q : null);
    session.set('level', galleryState.level || null);
  };

  // Labels of a card's print list button, naming the page.
  const addButtonLabel = (page, on) => t(on ? 'removeNamed' : 'addNamed', { name: nameOf(page) });

  function cardMarkup(page) {
    const id = pageId(page);
    const on = printList.includes(id);
    const label = addButtonLabel(page, on);
    return `<div class="card">
      <span class="level level-${page.l}">${esc(t(`badge${page.l}`))}</span>
      <a class="thumb" href="#/p/${esc(id)}"><img src="${esc(pageUrl(page))}" alt="${esc(nameOf(page))}" loading="lazy" decoding="async"></a>
      <div class="meta">
        <span class="name">${esc(nameOf(page))}<small>${esc(otherName(page))}</small></span>
        <button type="button" class="add${on ? ' on' : ''}" data-add="${esc(id)}" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${on}">${on ? ICONS.check : ICONS.plus}</button>
      </div>
    </div>`;
  }

  // Topics whose pages are not pictures: letters, numbers, shapes, tracing worksheets, own photos.
  const NON_PICTURE_CATEGORIES = new Set(['letters-vi', 'letters-en', 'numbers', 'shapes', MY_CATEGORY]);
  const isPicturePage = page => !NON_PICTURE_CATEGORIES.has(page.c) && !page.c.startsWith('tracing-');

  // Id of a random picture page of the selected age other than `exceptId`, or null when there is none.
  function randomPictureId(exceptId) {
    const candidates = pages.filter(page => isPicturePage(page) && pageId(page) !== exceptId
      && (!galleryState.level || page.l === galleryState.level));
    if (!candidates.length) return null;
    return pageId(candidates[Math.floor(Math.random() * candidates.length)]);
  }

  // Opens a random picture and remembers it for this visit, so its editor offers another one.
  function openRandomPicture(exceptId) {
    const id = randomPictureId(exceptId);
    if (!id) return;
    session.set('random', id);
    go(`#/p/${id}`);
  }

  // The pages of a topic (every topic when null) of the chosen age that match the search, best match
  // first; catalog order without a search.
  function filteredPages(categoryId) {
    const words = queryWords(galleryState.q);
    const candidates = pages.filter(page => (!categoryId || page.c === categoryId) && (!galleryState.level || page.l === galleryState.level));
    if (!words.length) return candidates;
    // Among pages found by their tags, those of the best matching book or topic come first.
    const best = matchingCollections(1)[0];
    const inBest = page => (best?.kind === 'booklet' ? best.item.pages.includes(pageId(page)) : best?.item.id === page.c);
    return candidates.map((page, index) => {
      const score = searchScore(searchIndex.get(page), words);
      return { page, index, score: score && inBest(page) ? score + 2 : score };
    })
      .filter(result => result.score > 0)
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .map(result => result.page);
  }

  // Themed books and topics matching every word of the search as a whole word or a word start, books first
  // on equal scores, best first, as [{ kind: 'booklet' | 'topic', item }], at most `limit`.
  function matchingCollections(limit = 6) {
    const words = queryWords(galleryState.q);
    if (!words.length) return [];
    const results = [
      ...booklets.map((item, index) => ({ kind: 'booklet', item, index, score: searchScore(bookletEntries.get(item), words, 2) })),
      ...categories.filter(item => categoryEntries.has(item)).map((item, index) => ({ kind: 'topic', item, index: 1000 + index, score: searchScore(categoryEntries.get(item), words, 2) })),
    ];
    return results.filter(result => result.score > 0)
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .slice(0, limit)
      .map(({ kind, item }) => ({ kind, item }));
  }

  // A small card for a matching themed book (to its page) or topic.
  function collectionCardMarkup({ kind, item }) {
    const isBooklet = kind === 'booklet';
    const previewPages = (isBooklet ? item.pages : [`${item.id}/${item.cover}`]).slice(0, isBooklet ? 2 : 1).map(id => pageById.get(id)).filter(Boolean);
    const name = isBooklet ? bookletName(item) : categoryName(item);
    const count = isBooklet ? bookletPages(item).length : item.count;
    return `<a class="match-card" href="#/${isBooklet ? 'b' : 'c'}/${esc(item.id)}" data-match="${kind}:${esc(item.id)}">
      <span class="match-previews">${previewPages.map(page => `<img src="${esc(pageUrl(page))}" alt="" loading="lazy">`).join('')}</span>
      <span class="match-text"><small>${esc(t(isBooklet ? 'bookletKind' : 'topicKind'))}</small><strong>${esc(name)}</strong><small>${esc(t('pagesCount', { n: count }))}</small></span>
    </a>`;
  }

  // What to show when a search finds nothing: the query, a few searches to try and links to topics.
  function emptySearchMarkup() {
    const suggestions = t('searchSuggestions').split('|');
    const topicLinks = categories.filter(category => category.id !== MY_CATEGORY).slice(0, 12)
      .map(c => `<a class="chip" href="#/c/${c.id}">${esc(categoryName(c))}</a>`).join('');
    return `<div class="empty-search">
      <p class="empty">${esc(t('searchEmpty', { q: galleryState.q.trim() }))} ${esc(t('searchTry'))} ${suggestions.map(text => `<button type="button" class="link-button" data-suggest="${esc(text)}">${esc(text)}</button>`).join(', ')}...</p>
      <div class="chips">${topicLinks}</div>
    </div>`;
  }

  // Phones and other narrow screens (the editor and lists change their layout below this width).
  const narrowQuery = window.matchMedia('(max-width: 699px)');

  function renderHome(categoryId, focusTarget) {
    const category = categoryId ? categoryById.get(categoryId) : null;
    if (categoryId && !category) return go('#/');
    const searching = galleryState.q.trim() !== '';
    const list = filteredPages(categoryId);
    const shown = list.slice(0, galleryState.limit);
    const collections = category ? [] : matchingCollections();
    const levels = [0, 1, 2, 3].map(level =>
      `<button type="button" class="chip${galleryState.level === level ? ' active' : ''}" data-level="${level}" aria-pressed="${galleryState.level === level}">${esc(level ? t(`level${level}`) : t('allAges'))}</button>`).join('');
    const categoryChips = categories.map(c =>
      `<a class="chip${c.id === categoryId ? ' active' : ''}" href="#/c/${c.id}"${c.id === categoryId ? ' aria-current="page"' : ''}>${esc(categoryName(c))} <small>${c.count}</small></a>`).join('');
    const categoryCards = categories.map(c => {
      const cover = pageById.get(`${c.id}/${c.cover}`) ?? pages.find(page => page.c === c.id);
      return `<a class="category-card" href="#/c/${c.id}"><img src="${esc(pageUrl(cover))}" alt="" loading="lazy"><strong>${esc(categoryName(c))}</strong><small>${esc(t('pagesCount', { n: c.count }))}</small></a>`;
    }).join('');
    if (category) document.title = `${categoryName(category)} - ${t('brand')}`;

    app.innerHTML = `
      ${category ? `<div class="topic-head">
        <a class="btn btn-ghost" href="#/">${ICONS.left}${esc(t('back'))}</a>
        <h1 id="topic-title" tabindex="-1">${esc(categoryName(category))} <small>${esc(t('pagesCount', { n: category.count }))}</small></h1>
        <button type="button" class="btn btn-green" data-action="add-category">${ICONS.plus}${esc(t('addCategory'))}</button>
      </div>
      <nav class="chips topic-chips" aria-label="${esc(t('topics'))}">${categoryChips}</nav>` : `<section class="hero">
        <div><h1>${esc(t('heroTitle'))}</h1><p>${esc(t('heroText', { n: pages.length }))}</p></div>
        <div class="hero-actions">
          <button type="button" class="btn btn-big" data-action="random">${ICONS.dice}${esc(t('random'))}</button>
        </div>
      </section>`}
      <div class="filters">
        <label class="search" for="search">${ICONS.search}<span class="search-label">${esc(t('searchLabel'))}</span><input type="search" id="search" value="${esc(galleryState.q)}" placeholder="${esc(t('search'))}" autocomplete="off"></label>
        <div class="chips" role="group" aria-label="${esc(t('allAges'))}">${levels}</div>
      </div>
      ${collections.length ? `<section class="matches" aria-labelledby="matches-title"><h2 id="matches-title" class="sub-title">${esc(t('matches'))}</h2><div class="match-cards">${collections.map(collectionCardMarkup).join('')}</div></section>` : ''}
      ${!category && !searching ? `<div class="section-head"><h2>${esc(t('topics'))}</h2><a class="beta-link" href="#/photo">${ICONS.camera}${esc(t('makeFromPhoto'))} <span class="beta">${esc(t('beta'))}</span></a></div><div class="categories">${categoryCards}</div>` : ''}
      ${!category && !searching && booklets.length ? `<div class="section-head" id="booklets"><h2>${esc(t('booklets'))}</h2></div><div class="booklets">${booklets.map(bookletCardMarkup).join('')}</div>` : ''}
      ${!category || searching ? `<div class="section-head" id="results">
        <h2>${esc(searching ? t('results') : t('allPages'))} <small style="font-size:16px;color:var(--muted)">${esc(t('pagesCount', { n: list.length }))}</small></h2>
      </div>` : ''}
      ${shown.length ? `<div class="grid">${shown.map(cardMarkup).join('')}</div>` : searching && !collections.length ? emptySearchMarkup() : `<p class="empty">${esc(t('noResults'))}</p>`}
      ${list.length > shown.length ? `<div class="more"><button type="button" class="btn btn-ghost btn-big" data-action="more">${esc(t('showMore'))} (${list.length - shown.length})</button></div>` : ''}
    `;
    if (searching || galleryState.level) announce(t('resultsCount', { n: list.length }));

    // The active topic chip is scrolled into the middle of its row (a single scrolling row on phones).
    const chipRow = app.querySelector('.topic-chips');
    const activeChip = chipRow?.querySelector('.active');
    if (chipRow && activeChip && chipRow.scrollWidth > chipRow.clientWidth) {
      chipRow.scrollLeft = activeChip.offsetLeft - chipRow.offsetLeft - (chipRow.clientWidth - activeChip.offsetWidth) / 2;
    }

    const search = document.getElementById('search');
    let timer;
    // The text is kept at once; the results follow after a short pause in typing, unless the view has
    // changed meanwhile.
    search.addEventListener('input', () => {
      galleryState.q = search.value;
      galleryState.limit = PAGE_SIZE;
      saveGalleryState();
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (search.isConnected) renderHome(categoryId, '#search');
      }, 180);
    });
    app.querySelectorAll('[data-suggest]').forEach(button => button.addEventListener('click', () => {
      galleryState.q = button.dataset.suggest;
      galleryState.limit = PAGE_SIZE;
      saveGalleryState();
      renderHome(categoryId, '#search');
    }));
    app.querySelectorAll('[data-level]').forEach(button => button.addEventListener('click', () => {
      galleryState.level = Number(button.dataset.level);
      galleryState.limit = PAGE_SIZE;
      saveGalleryState();
      renderHome(categoryId, `[data-level="${button.dataset.level}"]`);
    }));
    app.querySelector('[data-action="more"]')?.addEventListener('click', () => {
      galleryState.limit += PAGE_SIZE;
      const y = window.scrollY;
      renderHome(categoryId);
      window.scrollTo(0, y);
    });
    app.querySelector('[data-action="random"]')?.addEventListener('click', () => openRandomPicture(null));
    app.querySelector('[data-action="add-category"]')?.addEventListener('click', () => {
      toast(t('addedN', { n: addToPrintList(list.map(pageId)) }));
    });
    bindBookletButtons(app);
    bindAddButtons(app);
    if (focusTarget) {
      const element = app.querySelector(focusTarget);
      element?.focus({ preventScroll: true });
      if (element?.setSelectionRange) element.setSelectionRange(element.value.length, element.value.length);
      // On a phone the results of a search start right under the search box.
      if (focusTarget === '#search' && searching && narrowQuery.matches) app.querySelector('.filters').scrollIntoView({ block: 'start' });
    }
  }

  // Makes the add and PDF buttons of themed book cards under `root` work.
  function bindBookletButtons(root) {
    root.querySelectorAll('[data-booklet-add]').forEach(button => button.addEventListener('click', () => {
      const booklet = booklets.find(b => b.id === button.dataset.bookletAdd);
      if (bookletInList(booklet)) {
        toast(t('bookletAlready'));
        return;
      }
      toast(t('bookletAdded', { n: addBookletToPrintList(booklet) }));
      button.outerHTML = bookletAddButtonMarkup(booklet);
      root.querySelector(`[data-booklet-add="${booklet.id}"]`).addEventListener('click', () => toast(t('bookletAlready')));
      root.querySelector(`[data-booklet-add="${booklet.id}"]`).focus();
    }));
    root.querySelectorAll('[data-booklet-pdf]').forEach(button => button.addEventListener('click', async () => {
      const booklet = booklets.find(b => b.id === button.dataset.bookletPdf);
      const name = bookletName(booklet);
      downloadPdf(await bookletSheets(bookletPages(booklet), name), `${fileName(name)}.pdf`);
    }));
  }

  // The print list button of a themed book: "+ Add to print list", or "Added (n)" once every page is in.
  function bookletAddButtonMarkup(booklet) {
    const name = bookletName(booklet);
    return bookletInList(booklet)
      ? `<button type="button" class="btn btn-green" data-booklet-add="${esc(booklet.id)}" aria-pressed="true">${ICONS.check}${esc(t('bookletIn', { n: bookletPages(booklet).length }))}</button>`
      : `<button type="button" class="btn btn-ghost" data-booklet-add="${esc(booklet.id)}" aria-pressed="false" aria-label="${esc(t('addBookletNamed', { name }))}">${ICONS.plus}${esc(t('addBooklet'))}</button>`;
  }

  function bookletCardMarkup(booklet) {
    const previews = booklet.pages.slice(0, 4).map(id => pageById.get(id)).filter(Boolean);
    const name = bookletName(booklet);
    return `<div class="booklet-card">
      <a class="booklet-open" href="#/b/${esc(booklet.id)}" aria-label="${esc(t('openBooklet', { name }))}">
        <span class="booklet-previews">${previews.map(page => `<img src="${esc(pageUrl(page))}" alt="" loading="lazy">`).join('')}</span>
        <strong>${esc(name)}</strong>
        <small>${esc(t('pagesCount', { n: bookletPages(booklet).length }))}</small>
      </a>
      <div class="row">
        ${bookletAddButtonMarkup(booklet)}
        <button type="button" class="btn btn-blue" data-booklet-pdf="${esc(booklet.id)}" title="${esc(t('downloadPdf'))}" aria-label="${esc(`${t('downloadPdf')}: ${name}`)}">${ICONS.download}PDF</button>
      </div>
    </div>`;
  }

  // ----- themed book page -----

  // Pictures from the topics of a book that are not in it, spread over those topics, at most `limit`.
  function relatedPages(booklet, limit = 12) {
    const inBooklet = new Set(booklet.pages);
    const topicIds = [...new Set(booklet.pages.map(id => id.split('/')[0]))];
    const byTopic = topicIds.map(topicId => pages.filter(page => page.c === topicId && !inBooklet.has(pageId(page)) && isPicturePage(page)));
    const related = [];
    for (let round = 0; related.length < limit && byTopic.some(list => list.length > round); round++) {
      for (const list of byTopic) if (list[round] && related.length < limit) related.push(list[round]);
    }
    return related;
  }

  // A themed book with every page to pick from (add the picked ones or the whole book to the print list,
  // or download it as a PDF), followed by related pages from the same topics.
  function renderBooklet(id) {
    const booklet = booklets.find(b => b.id === id);
    if (!booklet) return go('#/');
    const name = bookletName(booklet);
    document.title = `${name} - ${t('brand')}`;
    const list = bookletPages(booklet).map(pageIdText => pageById.get(pageIdText));
    const related = relatedPages(booklet);
    const picked = new Set();
    app.innerHTML = `
      <div class="topic-head">
        <a class="btn btn-ghost" href="#/booklets">${ICONS.left}${esc(t('back'))}</a>
        <h1 id="booklet-title" tabindex="-1">${esc(name)} <small>${esc(t('pagesCount', { n: list.length }))}</small></h1>
      </div>
      <div class="booklet-actions">
        <button type="button" class="btn btn-ghost" data-action="pick-all" aria-pressed="false">${ICONS.check}<span>${esc(t('selectAll'))}</span></button>
        <button type="button" class="btn btn-green" data-action="add-picked">${ICONS.plus}<span>${esc(t('addSelected', { n: 0 }))}</span></button>
        <button type="button" class="btn btn-ghost" data-action="add-all">${ICONS.plus}<span>${esc(t('addAll', { n: list.length }))}</span></button>
        <button type="button" class="btn btn-blue" data-action="booklet-pdf">${ICONS.download}<span>${esc(t('pdfShort'))}</span></button>
      </div>
      <ul class="grid pick-grid">${list.map(page => {
        const pageIdText = pageId(page);
        return `<li class="card pick-card${printList.includes(pageIdText) ? ' in-list' : ''}" data-page-card="${esc(pageIdText)}">
          <label class="pick"><input type="checkbox" data-pick="${esc(pageIdText)}"><span class="visually-hidden">${esc(t('selectPage', { name: nameOf(page) }))}</span></label>
          <span class="in-list-badge" title="${esc(t('inListBadge'))}">${ICONS.check}<span class="visually-hidden">${esc(t('inListBadge'))}</span></span>
          <a class="thumb" href="#/p/${esc(pageIdText)}"><img src="${esc(pageUrl(page))}" alt="${esc(nameOf(page))}" loading="lazy" decoding="async"></a>
          <div class="meta"><span class="name">${esc(nameOf(page))}<small>${esc(otherName(page))}</small></span></div>
        </li>`;
      }).join('')}</ul>
      ${related.length ? `<div class="section-head"><h2>${esc(t('related'))}</h2></div><div class="grid related">${related.map(cardMarkup).join('')}</div>` : ''}`;

    const addPicked = app.querySelector('[data-action="add-picked"]');
    const pickAll = app.querySelector('[data-action="pick-all"]');
    const showPicked = () => {
      addPicked.querySelector('span').textContent = t('addSelected', { n: picked.size });
      const all = picked.size === list.length;
      pickAll.querySelector('span').textContent = t(all ? 'selectNone' : 'selectAll');
      pickAll.setAttribute('aria-pressed', String(all));
      app.querySelectorAll('[data-pick]').forEach(box => {
        box.checked = picked.has(box.dataset.pick);
        box.closest('.pick-card').classList.toggle('picked', box.checked);
      });
    };
    const markInList = () => app.querySelectorAll('[data-page-card]').forEach(card => card.classList.toggle('in-list', printList.includes(card.dataset.pageCard)));
    app.querySelectorAll('[data-pick]').forEach(box => box.addEventListener('change', () => {
      if (box.checked) picked.add(box.dataset.pick);
      else picked.delete(box.dataset.pick);
      showPicked();
    }));
    pickAll.addEventListener('click', () => {
      if (picked.size === list.length) picked.clear();
      else list.forEach(page => picked.add(pageId(page)));
      showPicked();
    });
    addPicked.addEventListener('click', () => {
      if (!picked.size) {
        toast(t('noneSelected'));
        return;
      }
      const ids = list.map(pageId).filter(pageIdText => picked.has(pageIdText));
      toast(t('addedN', { n: addBookletToPrintList(booklet, ids) }));
      picked.clear();
      showPicked();
      markInList();
    });
    app.querySelector('[data-action="add-all"]').addEventListener('click', () => {
      toast(bookletInList(booklet) ? t('bookletAlready') : t('bookletAdded', { n: addBookletToPrintList(booklet) }));
      markInList();
    });
    app.querySelector('[data-action="booklet-pdf"]').addEventListener('click', async () => {
      downloadPdf(await bookletSheets(bookletPages(booklet), name), `${fileName(name)}.pdf`);
    });
    bindAddButtons(app);
  }

  function bindAddButtons(root) {
    root.querySelectorAll('[data-add]').forEach(button => button.addEventListener('click', () => {
      const page = pageById.get(button.dataset.add);
      const on = togglePrintList(button.dataset.add);
      button.classList.toggle('on', on);
      button.innerHTML = on ? ICONS.check : ICONS.plus;
      const label = addButtonLabel(page, on);
      button.title = label;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(on));
    }));
  }

  // ----- page editor -----

  const ERASER = '#ffffff';
  // The editor offers all 32 named colors and the eraser, ordered by color family.
  const PALETTE = [...Object.keys(COLOR_NAMES), ERASER];
  // Kid mode offers the 23 colors toddlers reach for most and the eraser, so every swatch fits in four
  // rows of big swatches on a phone and still leaves most of the screen to the drawing.
  const KID_PALETTE = ['#ff4d4d', '#ff7f6e', '#ff9f1c', '#ffd93d', '#c6e94a', '#8bd346', '#2fbf71', '#1d7f48',
    '#2ec4b6', '#b3e0ff', '#5ecbff', '#3a86ff', '#22408f', '#c3a6ff', '#8e5cf7', '#ffc4dd', '#ff7eb6', '#e64fb0',
    '#ffd3b0', '#e0a96d', '#a0522d', '#9e9e9e', '#1f1f1f', ERASER];
  // The active color and whether tapping the sheet colors it last for this visit only (sessionStorage).
  let activeColor = PALETTE.includes(session.get('color', '')) ? session.get('color', '') : PALETTE[0];
  let coloring = session.get('coloring', false) === true;
  const setActiveColor = color => {
    activeColor = color;
    session.set('color', color);
  };
  const setColoring = on => {
    coloring = on;
    session.set('coloring', on || null);
  };

  // Coloring steps on one view, each { undo(), redo() }; recording a new step clears the redo steps.
  const createStepHistory = () => ({ undo: [], redo: [] });
  let editorSteps = createStepHistory();

  function recordStep(stepHistory, step) {
    stepHistory.undo.push(step);
    stepHistory.redo = [];
  }

  // Each returns false when there is nothing to undo or redo.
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

  // Fills a whole shape outside the drawing (bubble letters, reward stars); not saved.
  function fillShape(stepHistory, el, color) {
    const before = el.style.fill;
    paint(el, color);
    recordStep(stepHistory, { undo: () => paint(el, before), redo: () => paint(el, color) });
  }

  // ----- area coloring of drawings -----

  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Area maps of recently used drawings, keyed by drawing markup.
  const regionMaps = new Map();
  function regionMapFor(drawing) {
    if (!regionMaps.has(drawing)) {
      regionMaps.set(drawing, loadScript('assets/regions.js').then(() => window.BCB_REGIONS.mapDrawing(drawing)));
      if (regionMaps.size > 6) regionMaps.delete(regionMaps.keys().next().value);
    }
    return regionMaps.get(drawing);
  }

  // The newest fill of every area that has one, in area order, as a Map of area id to fill.
  function latestFills(map, fills) {
    const fillByArea = new Map();
    for (const fill of fills) {
      const id = map.areaAt(fill.x, fill.y);
      if (!id) continue;
      fillByArea.delete(id);
      fillByArea.set(id, fill);
    }
    return fillByArea;
  }

  // SVG paths painting the colored areas of a drawing.
  const fillLayerMarkup = (map, fills) => [...latestFills(map, fills)].filter(([, fill]) => fill.c)
    .map(([id, fill]) => `<path d="${map.path(id)}" fill="${esc(fill.c)}" fill-rule="evenodd"/>`).join('');

  // Colors the areas a child sees in one drawing, shown by `drawingSvg` (an <svg viewBox="0 0 800 800">
  // holding the drawing). Fills are kept as tap points with a color ({ x, y, c }; c null erases) and
  // saved per page; each colored area is drawn as one path on top of the white shapes, tucked half a
  // unit under its lines. A later fill of the same area wins. Only changes are saved, so looking at a
  // drawing never changes when it was last colored.
  function createPainter(page, drawingSvg, drawing) {
    const id = pageId(page);
    let fills = readFills(id);
    const layer = document.createElementNS(SVG_NS, 'g');
    layer.setAttribute('data-fill-layer', '');
    drawingSvg.appendChild(layer);
    const mapPromise = regionMapFor(drawing);

    const update = async save => {
      const map = await mapPromise;
      layer.innerHTML = fillLayerMarkup(map, fills);
      // Saved: only the newest color of each area, so the list never grows beyond the number of areas.
      if (save) writeFills(id, [...latestFills(map, fills).values()].filter(fill => fill.c));
    };
    const ready = update(false).catch(() => { /* coloring is unavailable without the area map */ });

    return {
      ready,
      // The drawing point under a click, or null when the click is outside the drawing.
      pointFrom(event) {
        const matrix = drawingSvg.getScreenCTM();
        if (!matrix) return null;
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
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
      },
    };
  }

  // Handles a coloring click: inside the drawing it fills the area under the pointer, elsewhere it fills
  // a colorable shape (bubble letters, stars).
  async function colorAt(event, painter, stepHistory) {
    const color = activeColor === ERASER ? '' : activeColor;
    const point = painter.pointFrom(event);
    if (point) {
      const fill = await painter.fillAt(point, color);
      if (fill) recordStep(stepHistory, { undo: () => painter.remove(fill), redo: () => painter.add(fill) });
      return;
    }
    if (isPaintable(event.target)) fillShape(stepHistory, event.target, color);
  }

  // Color buttons named in the site language; the eraser shows an icon.
  const paletteMarkup = colors => colors.map(color => {
    const name = esc(colorName(color));
    const active = activeColor === color;
    return color === ERASER
      ? `<button type="button" class="swatch eraser${active ? ' active' : ''}" data-color="${color}" title="${name}" aria-label="${name}" aria-pressed="${active}">${ICONS.eraser}</button>`
      : `<button type="button" class="swatch${active ? ' active' : ''}" data-color="${color}" style="background:${color}" title="${name}" aria-label="${name}" aria-pressed="${active}"></button>`;
  }).join('');

  // Makes the color buttons under `root` select their color.
  function bindPalette(root) {
    const buttons = root.querySelectorAll('[data-color]');
    buttons.forEach(button => button.addEventListener('click', () => {
      setActiveColor(button.dataset.color);
      buttons.forEach(b => {
        b.classList.toggle('active', b === button);
        b.setAttribute('aria-pressed', String(b === button));
      });
    }));
  }

  const KID_HOLD_MS = 2000;

  // Opens a full-screen view of just the drawing for a child to color with big controls; colors are the
  // drawing's saved colors. A child cannot leave by accident: the exit control is small and sits in a top
  // corner, a tap on it only says how to leave, and leaving takes a 2 second hold (or Escape, Enter or
  // Space) followed by a grown-up check (tap the named number among three). The back gesture is swallowed
  // while the view is open. Calls onClose after the view is removed.
  function openKidMode(page, drawing, onClose) {
    if (!KID_PALETTE.includes(activeColor)) setActiveColor(KID_PALETTE[0]);
    const showTip = store.get('kidTip', false) !== true;
    const overlay = document.createElement('div');
    overlay.className = 'kid-mode';
    overlay.tabIndex = -1;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', t('kidMode'));
    overlay.innerHTML = `
      <div class="kid-stage"><div class="kid-zoom"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" data-colorable="drawing">${drawing}</svg></div></div>
      <div class="kid-bar">
        <div class="kid-palette" role="group" aria-label="${esc(t('colorOnScreen'))}">${paletteMarkup(KID_PALETTE)}</div>
        <div class="kid-actions">
          <button type="button" data-kid="undo" title="${esc(t('undo'))}" aria-label="${esc(t('undo'))}">${ICONS.undo}</button>
          <button type="button" data-kid="redo" title="${esc(t('redo'))}" aria-label="${esc(t('redo'))}">${ICONS.redo}</button>
          ${speechSupported ? `<button type="button" data-kid="speak" title="${esc(t('speak'))}" aria-label="${esc(t('speak'))}">${ICONS.speaker}</button>` : ''}
        </div>
      </div>
      ${showTip ? `<div class="kid-tip"><p>${esc(t('kidTip'))}</p><button type="button" class="btn btn-ghost" data-kid="tip-ok">${esc(t('kidTipOk'))}</button></div>` : ''}
      <button type="button" class="kid-exit" aria-label="${esc(t('kidExit'))}" title="${esc(t('kidExit'))}">${ICONS.close}</button>
      <p class="kid-exit-hint" hidden>${esc(t('kidExit'))}</p>
      <div class="kid-gate" role="alertdialog" aria-modal="true" aria-labelledby="kid-gate-title" hidden></div>`;
    document.body.appendChild(overlay);
    document.body.classList.add('kid-open');
    const pageParts = document.querySelectorAll('body > header, body > main, body > footer');
    pageParts.forEach(element => { element.inert = true; });
    overlay.requestFullscreen?.().catch(() => { /* full screen is optional */ });
    overlay.focus();

    const stage = overlay.querySelector('.kid-stage');
    const zoomBox = overlay.querySelector('.kid-zoom');
    const exit = overlay.querySelector('.kid-exit');
    const hint = overlay.querySelector('.kid-exit-hint');
    const gate = overlay.querySelector('.kid-gate');
    const kidSteps = createStepHistory();
    const layout = () => {
      const padding = 24;
      const size = Math.max(100, Math.min(stage.clientWidth - padding, stage.clientHeight - padding));
      zoomBox.style.width = `${size}px`;
      zoomBox.style.height = `${size}px`;
    };
    const painter = createPainter(page, overlay.querySelector('.kid-zoom svg'), drawing);
    layout();
    window.addEventListener('resize', layout);

    // The back gesture or button first returns to this extra history entry; it is pushed again at once.
    window.history.pushState({ kidMode: true }, '');
    let hintTimer = null;
    const showHint = () => {
      hint.hidden = false;
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => { hint.hidden = true; }, 3500);
    };
    const onPopState = () => {
      window.history.pushState({ kidMode: true }, '');
      showHint();
    };
    window.addEventListener('popstate', onPopState);

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      clearTimeout(hintTimer);
      window.removeEventListener('resize', layout);
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('keydown', onKey);
      if (window.history.state?.kidMode) window.history.back();
      const leftFullscreen = document.fullscreenElement ? document.exitFullscreen().catch(() => {}) : Promise.resolve();
      overlay.remove();
      pageParts.forEach(element => { element.inert = false; });
      document.body.classList.remove('kid-open');
      // The page layout is final only once full screen has ended.
      leftFullscreen.then(() => requestAnimationFrame(onClose));
    };

    // The grown-up check: "tap the number n" with n and two other numbers from 1 to 9 in random order.
    // The right number closes kid mode; anything else returns to coloring.
    const closeGate = () => {
      gate.hidden = true;
      gate.innerHTML = '';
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
      const target = numbers[Math.floor(Math.random() * 3)];
      gate.innerHTML = `<div class="kid-gate-box">
          <p id="kid-gate-title">${esc(t('kidGate', { n: target }))}</p>
          <div class="kid-gate-numbers">${numbers.map(n => `<button type="button" data-gate="${n}">${n}</button>`).join('')}</div>
          <button type="button" class="btn btn-ghost" data-gate="cancel">${esc(t('kidGateCancel'))}</button>
        </div>`;
      gate.hidden = false;
      gate.querySelectorAll('[data-gate]').forEach(button => button.addEventListener('click', () => {
        if (button.dataset.gate === String(target)) close();
        else closeGate();
      }));
      gate.querySelector('[data-gate]').focus();
    };

    const onKey = event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (gate.hidden) openGate();
      else closeGate();
    };
    document.addEventListener('keydown', onKey);

    overlay.addEventListener('contextmenu', event => event.preventDefault());
    stage.addEventListener('click', event => colorAt(event, painter, kidSteps));
    bindPalette(overlay.querySelector('.kid-palette'));
    const actions = {
      undo: () => undoStep(kidSteps),
      redo: () => redoStep(kidSteps),
      speak: () => speakName(page),
      'tip-ok': () => {
        store.set('kidTip', true);
        overlay.querySelector('.kid-tip')?.remove();
        overlay.focus();
      },
    };
    overlay.querySelectorAll('[data-kid]').forEach(button => button.addEventListener('click', () => actions[button.dataset.kid]?.()));

    let holdTimer = null;
    const cancelHold = () => {
      clearTimeout(holdTimer);
      holdTimer = null;
      exit.classList.remove('holding');
    };
    exit.addEventListener('pointerdown', event => {
      event.preventDefault();
      exit.classList.add('holding');
      clearTimeout(holdTimer);
      holdTimer = setTimeout(openGate, KID_HOLD_MS);
    });
    // Letting go before the hold is complete explains how to leave instead.
    const release = () => {
      if (holdTimer === null) return;
      cancelHold();
      showHint();
    };
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(type => exit.addEventListener(type, release));
    exit.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      openGate();
    });
    return overlay;
  }

  const WHITE = 'rgb(255, 255, 255)';
  const SHAPES = 'path,circle,ellipse,rect,polygon,polyline';

  // Fills a shape; a shape whose stroke is white (bubble letters) gets the color on its stroke too.
  function paint(el, color) {
    if (el.dataset.whiteStroke === undefined) {
      el.dataset.whiteStroke = getComputedStyle(el).stroke === WHITE ? '1' : '0';
    }
    el.style.fill = color || '';
    if (el.dataset.whiteStroke === '1') el.style.stroke = color || '';
  }

  // True for a colorable shape outside the drawings (bubble letters, stars); drawings are colored by area.
  function isPaintable(el) {
    if (!el.matches?.(SHAPES) || !el.closest('[data-colorable]') || el.closest('[data-colorable="drawing"]')) return false;
    if (el.style.fill) return true;
    return getComputedStyle(el).fill === WHITE;
  }

  // A segmented control for setting `key`, one button per [value, label].
  const segMarkup = (key, label, options) => `<div class="seg" data-setting="${key}" role="group" aria-label="${esc(label)}">${options.map(([value, text]) => {
    const active = String(settings[key]) === String(value) || (key === 'labelLang' && settings[key] === 'auto' && value === lang);
    return `<button type="button" data-value="${esc(value)}" class="${active ? 'active' : ''}" aria-pressed="${active}">${esc(text)}</button>`;
  }).join('')}</div>`;

  // A titled on/off switch, as a heading or a plain row; the whole row is the switch's label.
  const switchMarkup = (attributes, label, on, heading = false) => {
    const tag = heading ? 'h3' : 'div';
    return `<${tag} class="opt-title"><label class="switch-row"><span>${esc(label)}</span><span class="switch"><input type="checkbox" role="switch" ${attributes}${on ? ' checked' : ''}><span></span></span></label></${tag}>`;
  };

  // A text field with a visible label above it.
  const fieldMarkup = (key, label, placeholder, maxLength, extraClass = '') => `<label class="field${extraClass ? ` ${extraClass}` : ''}"><span class="field-label">${esc(label)}</span><input type="text" data-text="${key}" value="${esc(settings[key])}" placeholder="${esc(placeholder)}" maxlength="${maxLength}"></label>`;

  // A button label that is long on wide screens and short in the phone action bar; the long one names it.
  const twoLabels = (long, short) => `<span class="label-long" aria-hidden="true">${esc(long)}</span><span class="label-short" aria-hidden="true">${esc(short)}</span>`;

  // Sheet options as markup, for the parts named in `parts`: 'title' (header switch and text), 'name'
  // (name line switch; the child's name field too unless `nameField` is false), 'label' (picture name
  // style, language, uppercase), 'praise' (footer switch, text, stars), 'frame', 'paper'.
  function optionsMarkup(parts, sheetPages, nameField = true) {
    const has = part => parts.includes(part);
    let out = '';
    if (has('title')) out += `<div class="opt">${switchMarkup('data-toggle="header"', t('header'), settings.header)}${fieldMarkup('title', t('titleText'), defaultTitle(sheetPages), 40)}</div>`;
    if (has('name')) out += `<div class="opt">${switchMarkup('data-toggle="nameLine"', t('nameLine'), settings.nameLine)}<div id="name-slot">${nameField ? fieldMarkup('childName', t('childNameLabel'), t('childName'), 30, 'name-field') : ''}</div></div>`;
    if (has('label')) {
      out += `<div class="opt">
        ${switchMarkup('data-toggle="label"', t('label'), settings.label)}
        ${segMarkup('labelStyle', t('labelStyle'), [['outline', t('styleOutline')], ['dotted', t('styleDotted')], ['solid', t('styleSolid')]])}
        ${segMarkup('labelLang', t('labelLang'), [['vi', t('langVi')], ['en', t('langEn')], ['both', t('langBoth')]])}
        <label class="check"><input type="checkbox" data-toggle="upper"${settings.upper ? ' checked' : ''}> ${esc(t('upper'))}</label>
      </div>`;
    }
    if (has('praise')) {
      out += `<div class="opt">
        ${switchMarkup('data-toggle="footer"', t('footer'), settings.footer)}
        ${fieldMarkup('footerText', t('footerTextLabel'), t('footerDefault'), 40)}
        <label class="check"><input type="checkbox" data-toggle="stars"${settings.stars ? ' checked' : ''}> ${esc(t('stars'))}</label>
      </div>`;
    }
    if (has('frame')) out += `<div class="opt"><div class="opt-title">${esc(t('frame'))}</div>${segMarkup('frame', t('frame'), [['none', t('frameNone')], ['rounded', t('frameRounded')], ['double', t('frameDouble')], ['dashed', t('frameDashed')], ['stars', t('frameStars')]])}</div>`;
    if (has('paper')) out += `<div class="opt"><div class="opt-title">${esc(t('paper'))}</div>${segMarkup('paper', t('paper'), [['a4', 'A4'], ['letter', 'Letter']])}</div>`;
    return out;
  }

  // Makes the switches, text fields and segmented controls of sheet options under `root` change and save
  // the settings, then calls `changed(key)`.
  function bindOptions(root, changed) {
    root.querySelectorAll('[data-toggle]').forEach(input => input.addEventListener('change', () => {
      settings[input.dataset.toggle] = input.checked;
      saveSettings();
      changed(input.dataset.toggle);
    }));
    root.querySelectorAll('[data-text]').forEach(input => input.addEventListener('input', () => {
      settings[input.dataset.text] = input.value;
      saveSettings();
      changed(input.dataset.text);
    }));
    root.querySelectorAll('[data-setting]').forEach(group => group.querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
      settings[group.dataset.setting] = button.dataset.value;
      saveSettings();
      group.querySelectorAll('button').forEach(b => {
        b.classList.toggle('active', b === button);
        b.setAttribute('aria-pressed', String(b === button));
      });
      changed(group.dataset.setting);
    })));
  }

  // Places the editor's parts for the screen width: on narrow screens the child-name field sits under the
  // sheet and the print bar outside the tabs (it is fixed to the bottom of the screen, so it must not be
  // hidden with the print tab); elsewhere both sit in their tabs.
  function placeEditorParts() {
    const narrow = narrowQuery.matches;
    const field = app.querySelector('.editor .name-field');
    const nameSlot = app.querySelector(narrow ? '#quick-name' : '#name-slot');
    if (field && nameSlot && field.parentElement !== nameSlot) nameSlot.append(field);
    const bar = app.querySelector('.editor .action-bar');
    const barSlot = app.querySelector(narrow ? '#sticky-slot' : '#print-slot');
    if (bar && barSlot && bar.parentElement !== barSlot) barSlot.append(bar);
  }
  narrowQuery.addEventListener?.('change', placeEditorParts);

  // The label of the editor's print list button, long and short.
  const listButtonInner = on => `${on ? ICONS.check : ICONS.plus}${twoLabels(t(on ? 'inList' : 'addToList'), t(on ? 'inListShort' : 'addToListShort'))}`;

  async function renderPage(id) {
    const page = pageById.get(id);
    if (!page) return go('#/');
    const category = categoryById.get(page.c);
    const siblings = pages.filter(p => p.c === page.c);
    const index = siblings.indexOf(page);
    const prev = siblings[(index - 1 + siblings.length) % siblings.length];
    const next = siblings[(index + 1) % siblings.length];
    const inList = printList.includes(id);
    const isMine = page.c === MY_CATEGORY;
    const fromRandom = session.get('random', null) === id;
    const narrow = narrowQuery.matches;
    editorSteps = createStepHistory();
    document.title = `${nameOf(page)} - ${t('brand')}`;

    app.innerHTML = `
      <div class="editor-head">
        <a class="btn btn-ghost back" href="#/c/${esc(page.c)}">${ICONS.left}${esc(categoryName(category))}</a>
        <h1>${esc(nameOf(page))}<small>${isMine ? '' : `${esc(otherName(page))} - `}${esc(t('pageOf', { i: index + 1, n: siblings.length }))}</small></h1>
        ${fromRandom ? `<button type="button" class="btn" data-action="another">${ICONS.dice}${esc(t('anotherRandom'))}</button>` : ''}
        ${speechSupported ? `<button type="button" class="btn btn-ghost" data-action="speak" title="${esc(t('speak'))}" aria-label="${esc(t('speak'))}">${ICONS.speaker}</button>` : ''}
        <a class="btn btn-ghost" href="#/p/${esc(pageId(prev))}" title="${esc(t('prev'))}" aria-label="${esc(t('prev'))}">${ICONS.left}</a>
        <a class="btn btn-ghost" href="#/p/${esc(pageId(next))}" title="${esc(t('next'))}" aria-label="${esc(t('next'))}">${ICONS.right}</a>
      </div>
      <div class="editor">
        <div class="sheet-col">
          <div class="sheet-wrap"><div class="sheet${coloring ? ' coloring' : ''}" id="sheet"><p class="empty">${esc(t('loading'))}</p></div></div>
          <div class="quick-name box" id="quick-name"></div>
        </div>
        <aside class="panel">
          <div id="sticky-slot"></div>
          <div class="box panel-box">
            <div class="tabs" role="tablist" aria-label="${esc(t('panelTabs'))}">
              ${[['print', ICONS.print, 'tabPrint'], ['color', ICONS.brush, 'tabColor'], ['custom', ICONS.sliders, 'tabCustom']].map(([tab, icon, key]) =>
                `<button type="button" role="tab" id="tab-${tab}" data-tab="${tab}" aria-controls="tabpanel-${tab}" aria-selected="false" tabindex="-1">${icon}<span>${esc(t(key))}</span></button>`).join('')}
            </div>
            <div class="tabpanel actions" role="tabpanel" id="tabpanel-print" aria-labelledby="tab-print" data-panel="print">
              <div id="print-slot">
                <div class="action-bar">
                  ${printButtonsMarkup('print', 'pdf', twoLabels(t('print'), t('printShort')), twoLabels(t('downloadPdf'), t('pdfShort')), [t('print'), t('downloadPdf')])}
                  <button type="button" class="btn ${inList ? 'btn-green' : 'btn-ghost'}" data-action="toggle-list" aria-pressed="${inList}" aria-label="${esc(t(inList ? 'inList' : 'addToList'))}">${listButtonInner(inList)}</button>
                </div>
              </div>
              ${printTipMarkup()}
              <div class="format-links">
                <span>${esc(t('otherFormats'))}:</span>
                <button type="button" class="btn btn-link" data-action="png">${ICONS.image}${esc(t('savePicture'))}</button>
                <button type="button" class="btn btn-link" data-action="svg">${ICONS.download}SVG</button>
              </div>
              ${isMine ? `<div class="row"><button type="button" class="btn btn-ghost" data-action="delete-mine">${ICONS.trash}${esc(t('deletePage'))}</button></div>` : ''}
            </div>
            <div class="tabpanel" role="tabpanel" id="tabpanel-color" aria-labelledby="tab-color" data-panel="color" hidden>
              <div class="row"><button type="button" class="btn btn-green btn-big" data-action="kid-mode">${ICONS.expand}${esc(t('kidMode'))}</button></div>
              <p class="hint">${esc(t('colorHint'))}</p>
              <div class="palette" role="group" aria-label="${esc(t('colorOnScreen'))}">${paletteMarkup(PALETTE)}</div>
              <div class="row color-steps">
                <button type="button" class="btn btn-ghost" data-action="undo">${ICONS.undo}${esc(t('undo'))}</button>
                <button type="button" class="btn btn-ghost" data-action="redo">${ICONS.redo}${esc(t('redo'))}</button>
                <button type="button" class="btn btn-ghost" data-action="clear">${ICONS.trash}${esc(t('clearColors'))}</button>
              </div>
            </div>
            <div class="tabpanel" role="tabpanel" id="tabpanel-custom" aria-labelledby="tab-custom" data-panel="custom" hidden>
              ${optionsMarkup(['title', 'name', 'label', 'praise', 'frame', 'paper'], [page])}
              <div class="opt"><button type="button" class="btn btn-ghost" data-action="reset">${esc(t('resetOptions'))}</button></div>
            </div>
          </div>
        </aside>
      </div>`;
    placeEditorParts();

    app.querySelector('[data-action="another"]')?.addEventListener('click', () => openRandomPicture(id));
    app.querySelector('[data-action="speak"]')?.addEventListener('click', () => speakName(page));

    const sheet = document.getElementById('sheet');
    let font;
    let drawing;
    try {
      [font, drawing] = await Promise.all([loadLettering(), loadDrawing(page)]);
    } catch {
      if (location.hash !== `#/p/${id}`) return;
      sheet.innerHTML = `<div class="load-error" role="alert"><p>${esc(t('loadError'))}</p><button type="button" class="btn" data-action="retry">${esc(t('retry'))}</button></div>`;
      app.querySelectorAll('.panel button, .panel input, .quick-name input').forEach(control => { control.disabled = true; });
      sheet.querySelector('[data-action="retry"]').addEventListener('click', () => renderPage(id));
      return;
    }
    if (location.hash !== `#/p/${id}`) return;

    let painter;
    const drawNow = () => {
      sheet.innerHTML = buildSheet(font, page, drawing);
      painter = createPainter(page, sheet.querySelector('[data-colorable="drawing"] > svg'), drawing);
      editorSteps = createStepHistory();
    };
    // Redraws the sheet, after loading the tracing font when labels are dotted; a later call wins.
    let drawCount = 0;
    const draw = async () => {
      const count = ++drawCount;
      font = await loadLettering();
      if (count === drawCount && sheet.isConnected) drawNow();
    };
    drawNow();

    // The panel's tabs (print, color, customize); tapping the sheet colors only while the color tab is
    // open. The open tab lasts for this visit.
    const tabButtons = [...app.querySelectorAll('.tabs [role="tab"]')];
    const selectTab = (tab, focus = false) => {
      for (const button of tabButtons) {
        const selected = button.dataset.tab === tab;
        button.setAttribute('aria-selected', String(selected));
        button.tabIndex = selected ? 0 : -1;
        if (selected && focus) button.focus();
      }
      app.querySelectorAll('.tabpanel').forEach(panel => { panel.hidden = panel.dataset.panel !== tab; });
      session.set('panelTab', tab);
      setColoring(tab === 'color');
      sheet.classList.toggle('coloring', tab === 'color');
    };
    tabButtons.forEach((button, i) => {
      button.addEventListener('click', () => selectTab(button.dataset.tab));
      button.addEventListener('keydown', event => {
        const moves = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabButtons.length - 1 };
        if (!(event.key in moves)) return;
        event.preventDefault();
        selectTab(tabButtons[(moves[event.key] + tabButtons.length) % tabButtons.length].dataset.tab, true);
      });
    });
    selectTab(coloring ? 'color' : session.get('panelTab', 'print') === 'custom' ? 'custom' : 'print');
    // A tap on the sheet outside the color tab opens it and says how to color.
    sheet.addEventListener('click', event => {
      if (coloring) {
        colorAt(event, painter, editorSteps);
        return;
      }
      selectTab('color');
      toast(t('coloringOn'));
    });
    bindPalette(app.querySelector('.palette'));

    // A card above the sheet after kid mode: the colors are saved, with print and download shortcuts.
    const showKidDone = () => {
      app.querySelector('.kid-done')?.remove();
      const panel = document.createElement('div');
      panel.className = 'kid-done';
      panel.setAttribute('role', 'status');
      panel.innerHTML = `<strong>${ICONS.check}<span>${esc(t('kidSaved'))}</span></strong>
        <div class="row">
          <button type="button" class="btn" data-done="print">${ICONS.print}${esc(t('printShort'))}</button>
          <button type="button" class="btn btn-blue" data-done="pdf">${ICONS.download}${esc(t('pdfShort'))}</button>
          <button type="button" class="btn btn-ghost" data-done="png">${ICONS.image}${esc(t('savePicture'))}</button>
          <button type="button" class="btn btn-ghost icon-only" data-done="close" title="${esc(t('close'))}" aria-label="${esc(t('close'))}">${ICONS.close}</button>
        </div>`;
      const sheetWrap = app.querySelector('.sheet-wrap');
      sheetWrap.prepend(panel);
      panel.querySelectorAll('[data-done]').forEach(button => button.addEventListener('click', () => {
        if (button.dataset.done === 'close') {
          panel.remove();
          app.querySelector('#tab-color').focus();
        } else {
          actions[button.dataset.done]();
        }
      }));
      sheetWrap.scrollIntoView({ block: 'start' });
      panel.querySelector('[data-done="print"]').focus({ preventScroll: true });
    };

    const actions = {
      print: () => printSheets([serialize(sheet.firstElementChild)]),
      'toggle-list': () => {
        togglePrintList(id);
        renderPageButtons(id);
      },
      png: async () => {
        const blob = await svgToPng(serialize(sheet.firstElementChild), 300);
        download(blob, `${page.s}.png`);
      },
      svg: () => download(new Blob([serialize(sheet.firstElementChild)], { type: 'image/svg+xml' }), `${page.s}.svg`),
      pdf: () => downloadPdf([serialize(sheet.firstElementChild)], `${page.s}.pdf`),
      undo: () => undoStep(editorSteps),
      redo: () => redoStep(editorSteps),
      // Clearing is one undoable step that brings back the drawing's colors and the colored letters.
      clear: async () => {
        const paintedShapes = [...sheet.firstElementChild.querySelectorAll(SHAPES)].filter(el => el.style.fill).map(el => [el, el.style.fill]);
        const clearedPainter = painter;
        const removedFills = await clearedPainter.clear();
        paintedShapes.forEach(([el]) => paint(el, ''));
        if (!removedFills.length && !paintedShapes.length) return;
        recordStep(editorSteps, {
          undo: () => {
            paintedShapes.forEach(([el, color]) => paint(el, color));
            clearedPainter.restore(removedFills);
          },
          redo: () => {
            paintedShapes.forEach(([el]) => paint(el, ''));
            clearedPainter.clear();
          },
        });
        toast(t('cleared'));
      },
      'kid-mode': () => openKidMode(page, drawing, () => {
        drawNow();
        showKidDone();
      }),
      'delete-mine': () => {
        deleteMyPages([page.s]);
        toast(t('deleted'));
        go(myPages.length ? `#/c/${MY_CATEGORY}` : '#/');
      },
      reset: () => {
        settings = { ...DEFAULT_PREFERENCES, ...DEFAULT_PERSONAL };
        saveSettings();
        renderPage(id);
      },
    };
    app.querySelectorAll('.panel [data-action]').forEach(button => button.addEventListener('click', () => actions[button.dataset.action]?.()));
    bindOptions(app.querySelector('.editor'), draw);

    // On a phone the sheet comes back into view once the child's name is entered (Enter or leaving the
    // field), so the name can be seen on it.
    const nameInput = app.querySelector('.name-field input');
    const showSheet = () => {
      if (narrowQuery.matches) app.querySelector('.sheet-wrap')?.scrollIntoView({ block: 'start' });
    };
    nameInput.addEventListener('change', showSheet);
    nameInput.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      nameInput.blur();
      showSheet();
    });
  }

  function renderPageButtons(id) {
    const button = app.querySelector('[data-action="toggle-list"]');
    if (!button) return;
    const on = printList.includes(id);
    button.className = `btn ${on ? 'btn-green' : 'btn-ghost'}`;
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', t(on ? 'inList' : 'addToList'));
    button.innerHTML = listButtonInner(on);
  }

  // ----- print list view -----

  // Object URLs of the sheet previews on screen; revoked when the previews are replaced.
  let previewUrls = [];
  let previewCount = 0;

  // Shows small images of the sheets the print list prints (cover and 1, 2, A5 halves or 4 pictures per
  // sheet, with the current options) in the preview strip, each captioned with its pictures. A newer call
  // wins over one still rendering.
  async function renderSheetPreviews() {
    const count = ++previewCount;
    let sheets;
    try {
      sheets = await buildSheets(printList, printListCoverTitle(), printListCoverIds());
    } catch {
      return;
    }
    const strip = document.getElementById('sheet-strip');
    if (count !== previewCount || !strip) return;
    previewUrls.forEach(url => URL.revokeObjectURL(url));
    previewUrls = sheets.map(sheet => URL.createObjectURL(new Blob([sheet.svg], { type: 'image/svg+xml' })));
    const firstNumber = sheets[0]?.cover ? 0 : 1;
    strip.innerHTML = sheets.map((sheet, i) => {
      const number = sheet.cover ? t('coverSheet') : t('sheetN', { i: i + firstNumber });
      const names = sheet.cover ? (printListCoverTitle() || t('coverTitle')) : sheet.pages.map(page => nameOf(page)).join(', ');
      return `<li class="sheet-thumb${sheet.cover ? ' cover' : ''}"><img src="${previewUrls[i]}" alt="${esc(`${number}: ${names}`)}"><span class="sheet-caption"><strong>${esc(number)}</strong> ${esc(names)}</span></li>`;
    }).join('');
    document.getElementById('sheet-count').textContent = t('sheetsPreview', { n: sheets.length });
  }

  // Calls `run` once calls have stopped for `ms` milliseconds.
  function debounce(run, ms) {
    let timer = null;
    return () => {
      clearTimeout(timer);
      timer = setTimeout(run, ms);
    };
  }

  // Moves a print list entry from one position to another and shows the list again.
  function movePrintItem(from, to, focusSelector) {
    const [moved] = printList.splice(from, 1);
    printList.splice(to, 0, moved);
    savePrintList();
    renderPrintList(focusSelector);
  }

  // Lets an entry of the print list be dragged by its numbered handle onto another entry's place, with a
  // mouse, a pen or a finger (touching the handle does not scroll the page; dragging near the window's
  // top or bottom edge does).
  function bindDragReorder(root) {
    root.querySelectorAll('[data-drag]').forEach(handle => handle.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      const from = Number(handle.dataset.drag);
      const item = handle.closest('.print-item');
      let target = null;
      handle.setPointerCapture?.(event.pointerId);
      item.classList.add('dragging');
      const move = moveEvent => {
        // Near the top or bottom of the window the page scrolls, so any place in a long list can be reached.
        if (moveEvent.clientY > window.innerHeight - 60) window.scrollBy(0, 16);
        else if (moveEvent.clientY < 100) window.scrollBy(0, -16);
        const over = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY)?.closest('.print-item');
        const next = over && over !== item ? over : null;
        if (target !== next) target?.classList.remove('drop-target');
        target = next;
        target?.classList.add('drop-target');
      };
      const end = endEvent => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', end);
        handle.removeEventListener('pointercancel', end);
        item.classList.remove('dragging');
        target?.classList.remove('drop-target');
        if (endEvent.type === 'pointerup' && target) {
          movePrintItem(from, [...root.querySelectorAll('.print-item')].indexOf(target));
        }
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', end);
    }));
  }

  // Renders the print list; `focusSelector` names the control to focus afterwards (after a move).
  function renderPrintList(focusSelector) {
    document.title = `${t('printList')} - ${t('brand')}`;
    const items = printList.map(id => pageById.get(id));
    if (!items.length) {
      app.innerHTML = `
        <div class="section-head"><h2>${esc(t('printList'))}</h2></div>
        <div class="empty-list box">
          <p><strong>${esc(t('emptyList'))}</strong> ${esc(t('emptyListHelp'))}</p>
          <div class="row">
            <a class="btn" href="#/booklets">${ICONS.book}${esc(t('toBooklets'))}</a>
            <a class="btn btn-ghost" href="#/">${ICONS.search}${esc(t('toHome'))}</a>
          </div>
        </div>`;
      return;
    }
    const layout = sheetLayout();
    const layouts = [['1', '1'], ['2', '2'], ['a5', t('perSheetA5')], ['4', '4']];
    const hintKey = layout === 'a5' ? 'printListHintA5' : `printListHint${layout}`;
    app.innerHTML = `
      <div class="section-head">
        <h2>${esc(t('printList'))} <small style="font-size:16px;color:var(--muted)">${esc(t('pagesCount', { n: items.length }))}</small></h2>
        <div class="print-controls">${printButtonsMarkup('print-all', 'pdf-all', esc(t('printAll')), esc(t('downloadPdf')))}</div>
      </div>
      ${printTipMarkup()}
      <div class="print-layout">
        <section class="box print-setup" aria-label="${esc(t('pageOptions'))}">
          <div class="opt">
            <label class="check"><input type="checkbox" id="cover-toggle"${settings.cover ? ' checked' : ''}> ${esc(t('cover'))}</label>
            ${fieldMarkup('coverTitle', t('coverTitleLabel'), printListTitle() || t('coverTitle'), 40)}
          </div>
          <div class="opt">
            <div class="opt-title" id="per-sheet-label">${esc(t('perSheet'))}</div>
            <div class="seg" id="per-sheet" role="group" aria-labelledby="per-sheet-label">${layouts.map(([value, label]) => `<button type="button" data-value="${value}" class="${layout === value ? 'active' : ''}" aria-pressed="${layout === value}">${esc(label)}</button>`).join('')}</div>
            <p class="hint" id="print-list-hint">${esc(t(hintKey))}</p>
          </div>
          <details class="print-options" id="print-options">
            <summary>${esc(t('pageOptions'))}</summary>
            ${optionsMarkup(['title', 'name', 'praise', 'frame', 'paper'], items)}
          </details>
          <div class="opt"><button type="button" class="btn btn-ghost" data-action="clear-list">${ICONS.trash}${esc(t('clearList'))}</button></div>
        </section>
        <section class="sheet-preview" aria-labelledby="sheet-count">
          <h3 id="sheet-count">${esc(t('preparing'))}</h3>
          <ol class="sheet-strip" id="sheet-strip"></ol>
        </section>
      </div>
      <p class="hint drag-hint">${esc(t('dragHint'))}</p>
      <ol class="print-list">${items.map((page, i) => {
        const name = nameOf(page);
        return `<li class="print-item">
          <span class="drag-handle" data-drag="${i}" title="${esc(t('dragHandle', { name }))}" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>${i + 1}</span>
          <a href="#/p/${esc(pageId(page))}" draggable="false"><img src="${esc(pageUrl(page))}" alt="${esc(name)}" loading="lazy" draggable="false"></a>
          <span class="print-name">${esc(name)}</span>
          <div class="row">
            <button type="button" class="icon-button" data-move="${i}" data-dir="-1" title="${esc(t('moveUp'))}" aria-label="${esc(`${t('moveUp')}: ${name}`)}"${i === 0 ? ' disabled' : ''}>${ICONS.left}</button>
            <button type="button" class="icon-button" data-remove="${i}" title="${esc(t('remove'))}" aria-label="${esc(`${t('remove')}: ${name}`)}">${ICONS.close}</button>
            <button type="button" class="icon-button" data-move="${i}" data-dir="1" title="${esc(t('moveDown'))}" aria-label="${esc(`${t('moveDown')}: ${name}`)}"${i === items.length - 1 ? ' disabled' : ''}>${ICONS.right}</button>
          </div>
        </li>`;
      }).join('')}</ol>
    `;
    const refreshPreviews = debounce(renderSheetPreviews, 300);
    app.querySelector('#cover-toggle').addEventListener('change', event => {
      settings.cover = event.target.checked;
      saveSettings();
      renderSheetPreviews();
    });
    app.querySelectorAll('#per-sheet button').forEach(button => button.addEventListener('click', () => {
      const value = button.dataset.value;
      settings.perSheet = value === 'a5' ? 2 : Number(value);
      settings.halves = value === 'a5';
      saveSettings();
      app.querySelectorAll('#per-sheet button').forEach(b => {
        b.classList.toggle('active', b === button);
        b.setAttribute('aria-pressed', String(b === button));
      });
      document.getElementById('print-list-hint').textContent = t(value === 'a5' ? 'printListHintA5' : `printListHint${value}`);
      renderSheetPreviews();
    }));
    bindOptions(app.querySelector('.print-setup'), key => (['title', 'childName', 'footerText', 'coverTitle'].includes(key) ? refreshPreviews() : renderSheetPreviews()));
    app.querySelector('[data-action="print-all"]').addEventListener('click', async () => {
      toast(t('preparing'));
      printSheets(await bookletSheets(printList, printListCoverTitle(), printListCoverIds()));
    });
    app.querySelector('[data-action="pdf-all"]').addEventListener('click', async () => {
      const title = printListCoverTitle();
      downloadPdf(await bookletSheets(printList, title, printListCoverIds()), `${fileName(title || `${t('coverTitle')} (${printList.length})`)}.pdf`);
    });
    // Clearing can be undone from the message that confirms it.
    app.querySelector('[data-action="clear-list"]').addEventListener('click', () => {
      const savedList = [...printList];
      const savedBooklets = [...printBooklets];
      printList = [];
      savePrintList();
      renderPrintList();
      toast(t('listCleared'), {
        label: t('undo'),
        run: () => {
          printList = savedList;
          printBooklets = savedBooklets;
          savePrintList();
          if (location.hash === '#/print') renderPrintList();
        },
      });
    });
    app.querySelectorAll('[data-move]').forEach(button => button.addEventListener('click', () => {
      const i = Number(button.dataset.move);
      const dir = Number(button.dataset.dir);
      const j = i + dir;
      const atEnd = j === 0 || j === printList.length - 1;
      movePrintItem(i, j, `[data-move="${j}"][data-dir="${atEnd ? -dir : dir}"]`);
    }));
    app.querySelectorAll('[data-remove]').forEach(button => button.addEventListener('click', () => {
      const i = Number(button.dataset.remove);
      printList.splice(i, 1);
      savePrintList();
      renderPrintList(`[data-remove="${Math.min(i, printList.length - 1)}"]`);
    }));
    bindDragReorder(app);
    if (focusSelector) app.querySelector(focusSelector)?.focus();
    renderSheetPreviews();
  }

  // ----- photo to coloring page -----

  // Loads the photo engine (WebAssembly embedded in a script) on first use.
  async function loadPhotoEngine() {
    await loadScript('assets/photo-wasm.js');
    await loadScript('assets/photo.js');
    return window.BCB_PHOTO;
  }

  // Decodes an image file into something a canvas can draw, honouring the photo's orientation.
  async function decodeImage(file) {
    if ('createImageBitmap' in window) {
      try {
        return await createImageBitmap(file, { imageOrientation: 'from-image' });
      } catch { /* fall back to an <img> below */ }
    }
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  // The subject box starts on the middle 70% of the photo and never gets smaller than PHOTO_BOX_MIN of a
  // side; boxes are { x, y, width, height } in fractions (0..1) of the photo.
  const PHOTO_BOX_START = { x: 0.15, y: 0.15, width: 0.7, height: 0.7 };
  const PHOTO_BOX_MIN = 0.1;
  // Margin kept around the subject box when cropping, as a share of the box size.
  const PHOTO_CROP_PAD = 0.08;
  // Area counts above which a result of a detail level has too many small pieces (index = detail).
  const PHOTO_MANY_AREAS = [0, 12, 30, 52];

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  // The pixel size of a decoded image or bitmap.
  const imageSize = image => ({ width: image.naturalWidth || image.width, height: image.naturalHeight || image.height });

  // A canvas with the part of `image` inside `box` plus PHOTO_CROP_PAD of the box size on every side,
  // clamped to the photo.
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
    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    canvas.getContext('2d').drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
    return canvas;
  }

  // A box over the photo shown in `stage` (its .subject-box element) that can be moved (drag inside it,
  // arrow keys) and resized (drag a corner handle, pinch with two fingers, Shift and arrow keys), always
  // inside the photo. Returns { box(), reset() }.
  function createBoxEditor(stage) {
    let box = { ...PHOTO_BOX_START };
    const frame = stage.querySelector('.subject-box');
    const show = () => {
      frame.style.left = `${(box.x * 100).toFixed(2)}%`;
      frame.style.top = `${(box.y * 100).toFixed(2)}%`;
      frame.style.width = `${(box.width * 100).toFixed(2)}%`;
      frame.style.height = `${(box.height * 100).toFixed(2)}%`;
    };
    // A box from two corners, kept inside the photo and at least PHOTO_BOX_MIN wide and tall.
    const fromCorners = (x0, y0, x1, y1) => {
      const width = clamp(x1 - x0, PHOTO_BOX_MIN, 1);
      const height = clamp(y1 - y0, PHOTO_BOX_MIN, 1);
      return { x: clamp(x0, 0, 1 - width), y: clamp(y0, 0, 1 - height), width, height };
    };
    const pointOf = event => {
      const rect = stage.getBoundingClientRect();
      return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height];
    };
    const pointers = new Map();
    let gesture = null;
    const distance = () => {
      const [a, b] = [...pointers.values()];
      return Math.max(0.01, Math.hypot(a[0] - b[0], a[1] - b[1]));
    };

    stage.addEventListener('pointerdown', event => {
      pointers.set(event.pointerId, pointOf(event));
      const corner = event.target.closest('[data-corner]')?.dataset.corner;
      if (pointers.size === 2) gesture = { kind: 'pinch', box: { ...box }, distance: distance() };
      else if (corner) gesture = { kind: 'corner', corner, box: { ...box }, start: pointOf(event) };
      else if (event.target.closest('.subject-box')) gesture = { kind: 'move', box: { ...box }, start: pointOf(event) };
      else return;
      event.preventDefault();
      stage.setPointerCapture?.(event.pointerId);
    });
    stage.addEventListener('pointermove', event => {
      if (!pointers.has(event.pointerId)) return;
      const point = pointOf(event);
      pointers.set(event.pointerId, point);
      if (!gesture) return;
      const start = gesture.box;
      if (gesture.kind === 'pinch' && pointers.size >= 2) {
        const scale = distance() / gesture.distance;
        const cx = start.x + start.width / 2;
        const cy = start.y + start.height / 2;
        const width = clamp(start.width * scale, PHOTO_BOX_MIN, 1);
        const height = clamp(start.height * scale, PHOTO_BOX_MIN, 1);
        box = fromCorners(cx - width / 2, cy - height / 2, cx + width / 2, cy + height / 2);
      } else if (gesture.kind === 'move') {
        box = { ...start, x: clamp(start.x + point[0] - gesture.start[0], 0, 1 - start.width), y: clamp(start.y + point[1] - gesture.start[1], 0, 1 - start.height) };
      } else if (gesture.kind === 'corner') {
        // The dragged corner follows the pointer's movement, wherever on the handle it was grabbed.
        let [x0, y0, x1, y1] = [start.x, start.y, start.x + start.width, start.y + start.height];
        const [dx, dy] = [point[0] - gesture.start[0], point[1] - gesture.start[1]];
        if (gesture.corner.includes('w')) x0 = clamp(x0 + dx, 0, x1 - PHOTO_BOX_MIN);
        else x1 = clamp(x1 + dx, x0 + PHOTO_BOX_MIN, 1);
        if (gesture.corner.includes('n')) y0 = clamp(y0 + dy, 0, y1 - PHOTO_BOX_MIN);
        else y1 = clamp(y1 + dy, y0 + PHOTO_BOX_MIN, 1);
        box = fromCorners(x0, y0, x1, y1);
      }
      show();
    });
    // A pinch ends when one finger lifts; any gesture ends when the last one does.
    const release = event => {
      if (!pointers.delete(event.pointerId)) return;
      if ((gesture?.kind === 'pinch' && pointers.size === 1) || !pointers.size) gesture = null;
    };
    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', release);

    const STEP = 0.02;
    const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    frame.addEventListener('keydown', event => {
      const [dx, dy] = KEYS[event.key] ?? [];
      if (dx === undefined) return;
      event.preventDefault();
      box = event.shiftKey
        ? fromCorners(box.x, box.y, box.x + box.width + dx * STEP, box.y + box.height + dy * STEP)
        : { ...box, x: clamp(box.x + dx * STEP, 0, 1 - box.width), y: clamp(box.y + dy * STEP, 0, 1 - box.height) };
      show();
    });
    show();
    return {
      box: () => ({ ...box }),
      reset: () => {
        box = { ...PHOTO_BOX_START };
        show();
      },
    };
  }

  function renderPhoto() {
    document.title = `${t('photoTitle')} - ${t('brand')}`;
    let image = null;
    let detail = 2;
    let result = null;
    // 'box' (crop to the subject box) or 'whole' (the whole photo as a scene) once a page was drawn.
    let mode = null;
    const tipIcons = [ICONS.camera, '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/></svg>', '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'];
    app.innerHTML = `
      <div class="section-head">
        <h2>${esc(t('photoTitle'))}</h2>
        <a class="btn btn-ghost" href="#/">${ICONS.left}${esc(t('back'))}</a>
      </div>
      <ul class="photo-intro photo-tips">${[1, 2, 3].map(i => `<li>${tipIcons[i - 1]}<span>${esc(t(`photoTip${i}`))}</span></li>`).join('')}</ul>
      <div class="photo-layout">
        <div class="box photo-controls">
          <label class="btn btn-big btn-blue photo-pick">${ICONS.camera}${esc(t('photoPick'))}<input type="file" id="photo-input" accept="image/*"></label>
          <div class="opt">
            <div class="opt-title" id="photo-detail-label">${esc(t('photoDetail'))}</div>
            <div class="seg" id="photo-detail" role="group" aria-labelledby="photo-detail-label">${[1, 2, 3].map(n => `<button type="button" data-value="${n}" class="${n === detail ? 'active' : ''}" aria-pressed="${n === detail}">${esc(t(`detail${n}`))}</button>`).join('')}</div>
          </div>
        </div>
        <div class="photo-work" id="photo-work">
          <div class="photo-step" id="photo-step" hidden>
            <p class="hint">${esc(t('photoBoxHelp'))}</p>
            <div class="photo-stage" id="photo-stage">
              <canvas id="photo-canvas"></canvas>
              <div class="subject-box" tabindex="0" role="group" aria-label="${esc(t('photoBox'))}">
                ${['nw', 'ne', 'sw', 'se'].map(corner => `<span class="corner corner-${corner}" data-corner="${corner}"></span>`).join('')}
              </div>
            </div>
            <div class="row photo-step-actions">
              <button type="button" class="btn btn-big" id="photo-draw">${ICONS.brush}${esc(t('photoDraw'))}</button>
              <button type="button" class="btn btn-ghost" id="photo-whole">${ICONS.image}${esc(t('photoWhole'))}</button>
            </div>
          </div>
          <div class="photo-result-col">
            <div class="photo-preview" id="photo-preview"><div class="photo-placeholder">${ICONS.camera}</div></div>
            <p class="hint photo-quality" id="photo-quality" role="status" hidden></p>
            <div class="box photo-save-box">
              <div class="opt">
                <label class="opt-title" for="photo-name">${esc(t('photoName'))}</label>
                <input type="text" id="photo-name" maxlength="30" placeholder="${esc(t('photoNameDefault'))}">
              </div>
              <div class="opt"><button type="button" class="btn btn-big" id="photo-save" disabled>${ICONS.check}${esc(t('photoSave'))}</button></div>
            </div>
          </div>
        </div>
      </div>`;

    const preview = document.getElementById('photo-preview');
    const quality = document.getElementById('photo-quality');
    const saveButton = document.getElementById('photo-save');
    const step = document.getElementById('photo-step');
    const boxEditor = createBoxEditor(document.getElementById('photo-stage'));
    const convert = async () => {
      if (!image || !mode) return;
      saveButton.disabled = true;
      quality.hidden = true;
      result = null;
      preview.innerHTML = `<p class="empty">${esc(t('photoWorking'))}</p>`;
      try {
        const engine = await loadPhotoEngine();
        const options = mode === 'whole' ? { detail, scene: true } : { detail };
        const converted = await engine.toColoringPage(mode === 'whole' ? image : cropImage(image, boxEditor.box()), options);
        if (!location.hash.startsWith('#/photo') || !preview.isConnected) return;
        result = converted;
        preview.innerHTML = `<svg class="photo-result" role="img" aria-label="${esc(t('photoResultLabel'))}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">${result.svg}</svg>`;
        saveButton.disabled = false;
        const hint = result.regionCount < 2 ? t('photoFew') : result.regionCount > PHOTO_MANY_AREAS[detail] ? t('photoMany') : '';
        quality.textContent = hint;
        quality.hidden = !hint;
        // With the photo above the result (narrow screens), the result is brought into view.
        if (window.matchMedia('(max-width: 980px)').matches) preview.scrollIntoView({ block: 'start' });
      } catch {
        result = null;
        preview.innerHTML = `<p class="empty">${esc(t('photoError'))}</p>`;
      }
    };
    document.getElementById('photo-input').addEventListener('change', async event => {
      const file = event.target.files?.[0];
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
        preview.innerHTML = `<p class="empty">${esc(t('photoError'))}</p>`;
        return;
      }
      const { width, height } = imageSize(image);
      const scale = Math.min(1, 1200 / Math.max(width, height));
      const canvas = document.getElementById('photo-canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      boxEditor.reset();
      step.hidden = false;
      app.querySelector('#photo-work').classList.add('has-photo');
      preview.innerHTML = `<div class="photo-placeholder">${ICONS.brush}</div>`;
      step.scrollIntoView({ block: 'nearest' });
    });
    document.getElementById('photo-draw').addEventListener('click', () => {
      mode = 'box';
      convert();
    });
    document.getElementById('photo-whole').addEventListener('click', () => {
      mode = 'whole';
      convert();
    });
    app.querySelectorAll('#photo-detail button').forEach(button => button.addEventListener('click', () => {
      detail = Number(button.dataset.value);
      app.querySelectorAll('#photo-detail button').forEach(b => {
        b.classList.toggle('active', b === button);
        b.setAttribute('aria-pressed', String(b === button));
      });
      convert();
    }));
    saveButton.addEventListener('click', () => {
      if (!result) return;
      const name = document.getElementById('photo-name').value.trim() || t('photoNameDefault');
      const page = saveMyPage(name, detail, result.svg);
      if (!page) {
        toast(t('storageFull'));
        return;
      }
      go(`#/p/${pageId(page)}`);
    });
  }

  // ----- about -----

  const ABOUT = {
    vi: [
      ['Bé Tô Màu là gì?', 'Bộ tranh tô màu miễn phí cho bé 2-4 tuổi, vẽ mới hoàn toàn, nét to và đơn giản. Có tranh con vật, trái cây, xe cộ, chữ cái, số đếm, tập tô và sách theo chủ đề, bằng tiếng Việt và tiếng Anh.'],
      ['Riêng tư', 'Trang web không thu thập dữ liệu, không quảng cáo, không theo dõi. Mọi thứ chạy ngay trên máy của bạn: in, tạo PDF, tô màu và cả việc biến ảnh thành tranh. Ảnh không bao giờ được gửi đi.'],
      ['Dùng không cần mạng', 'Sau lần mở đầu tiên, trang tự lưu để dùng không cần mạng; trên điện thoại có thể "Thêm vào màn hình chính". Bạn cũng có thể tải bản ZIP, giải nén và mở tệp index.html, ví dụ để chép vào USB cho lớp học.'],
      ['Giấy phép', 'Tranh vẽ: Creative Commons Ghi công 4.0 (CC BY 4.0), được dùng, in, chia sẻ và chỉnh sửa tự do, kể cả cho lớp học và trường, miễn là ghi nguồn "Bé Tô Màu". Mã nguồn: giấy phép MIT. Phông chữ Baloo 2: SIL Open Font License. Thư viện opentype.js: MIT.'],
    ],
    en: [
      ['What is Bé Tô Màu?', 'Free coloring pages for kids aged 2-4, all newly drawn with bold, simple lines: animals, fruit, vehicles, letters, numbers, tracing worksheets and themed books, in Vietnamese and English.'],
      ['Privacy', 'No data collection, no ads, no tracking. Everything runs on your own device: printing, PDFs, coloring and even turning photos into pages. Photos are never uploaded.'],
      ['Works offline', 'After the first visit the site saves itself for offline use; on phones you can "Add to Home Screen". You can also download the ZIP, unzip it and open index.html, for example from a USB stick in a classroom.'],
      ['Licenses', 'Drawings: Creative Commons Attribution 4.0 (CC BY 4.0), free to use, print, share and adapt, including in classrooms and schools, with credit to "Bé Tô Màu". Code: MIT License. Baloo 2 font: SIL Open Font License. opentype.js: MIT.'],
    ],
  };

  function renderAbout() {
    document.title = `${t('about')} - ${t('brand')}`;
    app.innerHTML = `
      <div class="section-head"><h2>${esc(t('about'))}</h2><a class="btn btn-ghost" href="#/">${ICONS.left}${esc(t('back'))}</a></div>
      <div class="about">${ABOUT[lang].map(([heading, text]) => `<section class="box"><h3>${esc(heading)}</h3><p>${esc(text)}</p></section>`).join('')}
        <p><a class="btn btn-blue" href="${OFFLINE_ZIP_URL}">${ICONS.download}${esc(t('offlineZip'))}</a>
        <a class="btn btn-ghost" href="https://github.com/nambtit/betomau">GitHub</a></p>
      </div>`;
  }

  const OFFLINE_ZIP_URL = 'https://github.com/nambtit/betomau/archive/refs/heads/main.zip';

  // ----- settings and data -----

  const OFFLINE_CACHE_PREFIX = 'be-to-mau-';
  const formatBytes = bytes => {
    const number = value => value.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 1 });
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${number(bytes / 1024)} KB`;
    return `${number(bytes / 1024 / 1024)} MB`;
  };

  // Approximate bytes stored per group of the storage policy, as [[label, bytes]].
  function storageUse() {
    const keys = store.keys();
    const sum = test => keys.filter(test).reduce((total, key) => total + store.bytes(key), 0);
    return [
      [t('prefsTitle'), sum(key => ['lang', 'settings', 'kidTip'].includes(key))],
      [t('personalTitle'), sum(key => key === 'personal')],
      [t('printList'), sum(key => key === 'printList' || key === 'printBooklets')],
      [t('coloredTitle'), sum(key => key.startsWith(FILLS_PREFIX))],
      [t('myPages'), sum(key => key === 'myPages')],
      [t('sessionTitle'), session.keys().reduce((total, key) => total + session.bytes(key), 0)],
    ];
  }

  // The offline copy: { kind: 'file' | 'unsupported' | 'none' | 'on', files, bytes }; bytes is the
  // browser's estimate for the whole site (0 when unknown).
  async function offlineStatus() {
    if (!location.protocol.startsWith('http')) return { kind: 'file', files: 0, bytes: 0 };
    if (!('caches' in window) || !('serviceWorker' in navigator)) return { kind: 'unsupported', files: 0, bytes: 0 };
    let files = 0;
    for (const name of (await caches.keys()).filter(key => key.startsWith(OFFLINE_CACHE_PREFIX))) {
      files += (await (await caches.open(name)).keys()).length;
    }
    const estimate = await navigator.storage?.estimate?.().catch(() => null);
    return { kind: files ? 'on' : 'none', files, bytes: estimate?.usage ?? 0 };
  }

  // Downloads every file of the offline copy again into the cache named by the current service worker
  // (sw.js lists the cache name and the files), drops caches of other versions and makes sure the service
  // worker is registered. Reports progress as (done, total); rejects when a file cannot be downloaded.
  async function refreshOffline(progress) {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration) registration.update().catch(() => {});
    else navigator.serviceWorker.register('sw.js').catch(() => {});
    const script = await (await fetch('sw.js', { cache: 'reload' })).text();
    const cacheName = script.match(/const CACHE = '([^']+)'/)?.[1];
    const files = JSON.parse(script.match(/const FILES = (\[[\s\S]*?\]);/)?.[1] ?? 'null');
    if (!cacheName || !Array.isArray(files)) throw new Error('offline file list not found');
    const cache = await caches.open(cacheName);
    let done = 0;
    for (let start = 0; start < files.length; start += 8) {
      await Promise.all(files.slice(start, start + 8).map(async file => {
        const response = await fetch(file, { cache: 'reload' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        await cache.put(file, response);
        done += 1;
        progress(done, files.length);
      }));
    }
    const oldNames = (await caches.keys()).filter(key => key.startsWith(OFFLINE_CACHE_PREFIX) && key !== cacheName);
    await Promise.all(oldNames.map(name => caches.delete(name)));
  }

  // Removes the offline copy: unregisters the service worker and deletes its caches.
  async function deleteOffline() {
    if (!('serviceWorker' in navigator) || !('caches' in window)) return;
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map(registration => registration.unregister()));
    const names = (await caches.keys()).filter(key => key.startsWith(OFFLINE_CACHE_PREFIX));
    await Promise.all(names.map(name => caches.delete(name)));
  }

  // Everything a backup file holds: preferences, personal details, the print list and pictures made from
  // photos (colors stay on the device).
  const backupData = () => ({
    app: 'betomau',
    version: 1,
    exported: new Date().toISOString(),
    lang,
    settings: pickFields(settings, DEFAULT_PREFERENCES),
    personal: pickFields(settings, DEFAULT_PERSONAL),
    printList,
    printBooklets,
    myPages,
  });

  // Applies a backup: preferences, personal details and the print list replace the current ones; its
  // pictures are added to the current ones (same picture once). Returns false when `data` is no backup or
  // the pictures do not fit in storage.
  function importBackup(data) {
    if (!data || data.app !== 'betomau' || typeof data !== 'object') return false;
    if (['vi', 'en'].includes(data.lang)) store.set('lang', data.lang);
    store.set('settings', pickFields(data.settings, DEFAULT_PREFERENCES));
    store.set('personal', pickFields(data.personal, DEFAULT_PERSONAL));
    if (Array.isArray(data.printList)) store.set('printList', data.printList.filter(id => typeof id === 'string'));
    if (Array.isArray(data.printBooklets)) store.set('printBooklets', data.printBooklets.filter(id => typeof id === 'string'));
    let stored = true;
    if (Array.isArray(data.myPages)) {
      const importedPages = data.myPages.filter(isMyPage);
      const slugs = new Set(importedPages.map(myPage => myPage.s));
      stored = store.set('myPages', [...importedPages, ...myPages.filter(myPage => !slugs.has(myPage.s))].slice(0, MY_PAGES_LIMIT));
    }
    loadState();
    applyLanguage();
    savePrintList();
    return stored;
  }

  // Deletes everything the site stored on this device: both storages and the offline copy.
  async function clearAllData() {
    store.keys().forEach(key => store.set(key, null));
    session.keys().forEach(key => session.set(key, null));
    await deleteOffline().catch(() => {});
    galleryState.q = '';
    galleryState.level = 0;
    coloring = false;
    activeColor = PALETTE[0];
    loadState();
    applyLanguage();
    savePrintList();
  }

  // Readable values of the saved preferences, as [[label, value]].
  function preferenceRows() {
    const onOff = value => t(value ? 'on' : 'off');
    const languageName = code => ({ vi: t('langVi'), en: t('langEn'), both: t('langBoth') })[code] ?? code;
    const styleName = { outline: t('styleOutline'), dotted: t('styleDotted'), solid: t('styleSolid') };
    const frameName = { none: t('frameNone'), rounded: t('frameRounded'), double: t('frameDouble'), dashed: t('frameDashed'), stars: t('frameStars') };
    return [
      [t('language'), languageName(lang)],
      [t('paper'), settings.paper === 'letter' ? 'Letter' : 'A4'],
      [t('header'), onOff(settings.header)],
      [t('nameLine'), onOff(settings.nameLine)],
      [t('label'), settings.label ? `${styleName[settings.labelStyle] ?? settings.labelStyle}, ${settings.labelLang === 'auto' ? t('labelLangAuto') : languageName(settings.labelLang)}${settings.upper ? `, ${t('upper')}` : ''}` : onOff(false)],
      [t('footer'), `${onOff(settings.footer)}${settings.footer ? `, ${t('stars')}: ${onOff(settings.stars)}` : ''}`],
      [t('frame'), frameName[settings.frame] ?? settings.frame],
      [t('perSheet'), sheetLayout() === 'a5' ? t('perSheetA5') : sheetLayout()],
      [t('cover'), onOff(settings.cover)],
    ];
  }

  function renderSettings() {
    document.title = `${t('settings')} - ${t('brand')}`;
    const records = coloredDrawings().filter(record => pageById.has(record.id));
    const personalRows = [['childName', t('childNameLabel')], ['title', t('titleText')], ['footerText', t('footerTextLabel')], ['coverTitle', t('coverTitleLabel')]];
    const uses = storageUse();
    const total = uses.reduce((sum, [, bytes]) => sum + bytes, 0);
    const tile = (page, actions) => `<li class="data-tile">
        <a class="data-thumb" href="#/p/${esc(pageId(page))}" aria-label="${esc(`${t('open')}: ${nameOf(page)}`)}"><img src="${esc(pageUrl(page))}" alt="" loading="lazy"></a>
        <span class="data-name">${esc(nameOf(page))}</span>
        <div class="row">${actions}</div>
      </li>`;
    app.innerHTML = `
      <div class="section-head"><h2>${esc(t('settings'))}</h2><a class="btn btn-ghost" href="#/">${ICONS.left}${esc(t('back'))}</a></div>
      <p class="hint settings-intro">${esc(t('settingsIntro'))}</p>
      <div class="settings">
        <section class="box" aria-labelledby="set-prefs">
          <h3 tabindex="-1" id="set-prefs">${esc(t('prefsTitle'))}</h3>
          <p class="hint">${esc(t('prefsHelp'))}</p>
          <dl class="data-list">${preferenceRows().map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
          <div class="row"><button type="button" class="btn btn-ghost" data-act="reset-prefs">${esc(t('resetPrefs'))}</button></div>
        </section>
        <section class="box" aria-labelledby="set-personal">
          <h3 tabindex="-1" id="set-personal">${esc(t('personalTitle'))}</h3>
          <p class="hint">${esc(t('personalHelp'))}</p>
          <dl class="data-list">${personalRows.map(([key, label]) => `<div><dt>${esc(label)}</dt><dd>${settings[key].trim() ? esc(settings[key]) : `<span class="muted">${esc(t('empty'))}</span>`}${settings[key].trim() ? ` <button type="button" class="btn btn-ghost btn-small" data-act="clear-personal" data-field="${key}" aria-label="${esc(`${t('clear')}: ${label}`)}">${esc(t('clear'))}</button>` : ''}</dd></div>`).join('')}</dl>
        </section>
        <section class="box" aria-labelledby="set-print">
          <h3 tabindex="-1" id="set-print">${esc(t('printList'))}</h3>
          <p>${esc(t('pagesCount', { n: printList.length }))}${printListTitle() ? ` - ${esc(printListTitle())}` : ''}</p>
          <div class="row">
            <a class="btn btn-ghost" href="#/print">${ICONS.print}${esc(t('openList'))}</a>
            ${printList.length ? `<button type="button" class="btn btn-ghost" data-act="clear-print-list">${ICONS.trash}${esc(t('clearList'))}</button>` : ''}
          </div>
        </section>
        <section class="box wide" aria-labelledby="set-colors">
          <h3 tabindex="-1" id="set-colors">${esc(t('coloredTitle'))} <small>${records.length}/${FILLS_LIMIT}</small></h3>
          <p class="hint">${esc(t('coloredHelp', { n: FILLS_LIMIT }))}</p>
          ${records.length ? `<ul class="data-tiles" id="colored-tiles">${records.map(record => {
            const page = pageById.get(record.id);
            return tile(page, `<a class="btn btn-ghost btn-small" href="#/p/${esc(record.id)}">${esc(t('open'))}</a><button type="button" class="btn btn-ghost btn-small icon-only" data-act="clear-colors" data-id="${esc(record.id)}" title="${esc(t('clear'))}" aria-label="${esc(t('clearColorsOf', { name: nameOf(page) }))}">${ICONS.trash}</button>`).replace('<li class="data-tile">', `<li class="data-tile" data-colored="${esc(record.id)}">`);
          }).join('')}</ul>
          <div class="row"><button type="button" class="btn btn-ghost" data-act="clear-all-colors">${ICONS.trash}${esc(t('clearAllColors'))}</button></div>` : `<p class="muted">${esc(t('noColored'))}</p>`}
        </section>
        <section class="box wide" aria-labelledby="set-mine">
          <h3 tabindex="-1" id="set-mine">${esc(t('myPages'))} <small>${myPages.length}/${MY_PAGES_LIMIT}</small></h3>
          <p class="hint">${esc(t('myPagesHelp', { n: MY_PAGES_LIMIT }))}</p>
          ${myPages.length ? `<ul class="data-tiles">${myPages.map(myPage => {
            const page = pageById.get(`${MY_CATEGORY}/${myPage.s}`);
            return tile(page, `<a class="btn btn-ghost btn-small" href="#/p/${esc(pageId(page))}">${esc(t('open'))}</a><button type="button" class="btn btn-ghost btn-small icon-only" data-act="delete-mine" data-slug="${esc(myPage.s)}" title="${esc(t('deletePage'))}" aria-label="${esc(t('deleteNamed', { name: nameOf(page) }))}">${ICONS.trash}</button>`);
          }).join('')}</ul>
          <div class="row"><button type="button" class="btn btn-ghost" data-act="delete-all-mine">${ICONS.trash}${esc(t('deleteAllMine'))}</button></div>` : `<p class="muted">${esc(t('noMyPages'))}</p>`}
        </section>
        <section class="box" aria-labelledby="set-storage">
          <h3 tabindex="-1" id="set-storage">${esc(t('storageTitle'))}</h3>
          <table class="data-table"><tbody>${uses.map(([label, bytes]) => `<tr><th scope="row">${esc(label)}</th><td>${esc(formatBytes(bytes))}</td></tr>`).join('')}
            <tr class="total"><th scope="row">${esc(t('storageTotal'))}</th><td>${esc(formatBytes(total))}</td></tr></tbody></table>
          <p class="hint">${esc(t('sessionHelp'))}</p>
        </section>
        <section class="box" aria-labelledby="set-offline">
          <h3 tabindex="-1" id="set-offline">${esc(t('offlineTitle'))}</h3>
          <p id="offline-status">${esc(t('loading'))}</p>
          <div class="row" id="offline-actions" hidden>
            <button type="button" class="btn btn-ghost" data-act="offline-refresh">${ICONS.download}${esc(t('offlineRefresh'))}</button>
            <button type="button" class="btn btn-ghost" data-act="offline-delete">${ICONS.trash}${esc(t('offlineDelete'))}</button>
          </div>
        </section>
        <section class="box" aria-labelledby="set-backup">
          <h3 tabindex="-1" id="set-backup">${esc(t('backupTitle'))}</h3>
          <p class="hint">${esc(t('backupHelp'))}</p>
          <div class="row">
            <button type="button" class="btn btn-ghost" data-act="export">${ICONS.download}${esc(t('exportData'))}</button>
            <label class="btn btn-ghost file-button">${ICONS.upload}${esc(t('importData'))}<input type="file" id="import-file" accept="application/json,.json"></label>
          </div>
        </section>
        <section class="box danger" aria-labelledby="set-danger">
          <h3 tabindex="-1" id="set-danger">${esc(t('dangerTitle'))}</h3>
          <p class="hint">${esc(t('dangerHelp'))}</p>
          <div class="row" id="clear-all-row"><button type="button" class="btn btn-danger" data-act="clear-all">${ICONS.trash}${esc(t('clearAll'))}</button></div>
          <div class="confirm" id="clear-all-confirm" role="alertdialog" aria-labelledby="clear-all-question" hidden>
            <p id="clear-all-question"><strong>${esc(t('clearAllConfirm'))}</strong></p>
            <div class="row">
              <button type="button" class="btn btn-danger" data-act="clear-all-yes">${esc(t('clearAllYes'))}</button>
              <button type="button" class="btn btn-ghost" data-act="clear-all-no">${esc(t('cancel'))}</button>
            </div>
          </div>
        </section>
      </div>`;

    // Re-renders and keeps the keyboard focus on a control of the same kind when it still exists.
    const refresh = (message, focusSelector) => {
      if (message) toast(message);
      renderSettings();
      (app.querySelector(focusSelector) ?? app.querySelector('h2'))?.focus?.();
    };
    const actions = {
      'reset-prefs': () => {
        Object.assign(settings, DEFAULT_PREFERENCES);
        saveSettings();
        store.set('kidTip', null);
        refresh(t('prefsReset'), '[data-act="reset-prefs"]');
      },
      'clear-personal': button => {
        settings[button.dataset.field] = '';
        saveSettings();
        refresh(t('clearedItem'), '[data-act="clear-personal"]');
      },
      'clear-print-list': () => {
        printList = [];
        savePrintList();
        refresh(t('clearedItem'), '#set-print');
      },
      'clear-colors': button => {
        writeFills(button.dataset.id, []);
        refresh(t('clearedItem'), '[data-act="clear-colors"]');
      },
      'clear-all-colors': () => {
        coloredDrawings().forEach(record => writeFills(record.id, []));
        refresh(t('clearedItem'), '#set-colors');
      },
      'delete-mine': button => {
        deleteMyPages([button.dataset.slug]);
        refresh(t('deleted'), '[data-act="delete-mine"]');
      },
      'delete-all-mine': () => {
        deleteMyPages(null);
        refresh(t('deleted'), '#set-mine');
      },
      'offline-refresh': async button => {
        const status = document.getElementById('offline-status');
        button.disabled = true;
        try {
          await refreshOffline((done, count) => { status.textContent = t('offlineRefreshing', { i: done, n: count }); });
          toast(t('offlineRefreshed'));
        } catch {
          toast(t('offlineRefreshError'));
        }
        if (location.hash === '#/settings') showOfflineStatus();
      },
      'offline-delete': async () => {
        await deleteOffline().catch(() => {});
        toast(t('offlineDeleted'));
        if (location.hash === '#/settings') showOfflineStatus();
      },
      export: () => {
        const date = new Date().toISOString().slice(0, 10);
        download(new Blob([JSON.stringify(backupData(), null, 1)], { type: 'application/json' }), `be-to-mau-${date}.json`);
      },
      'clear-all': () => {
        document.getElementById('clear-all-row').hidden = true;
        document.getElementById('clear-all-confirm').hidden = false;
        app.querySelector('[data-act="clear-all-no"]').focus();
      },
      'clear-all-no': () => {
        document.getElementById('clear-all-confirm').hidden = true;
        document.getElementById('clear-all-row').hidden = false;
        app.querySelector('[data-act="clear-all"]').focus();
      },
      'clear-all-yes': async () => {
        await clearAllData();
        refresh(t('allCleared'), '[data-act="clear-all"]');
      },
    };
    app.querySelectorAll('[data-act]').forEach(button => button.addEventListener('click', () => actions[button.dataset.act](button)));
    document.getElementById('import-file').addEventListener('change', async event => {
      const file = event.target.files?.[0];
      if (!file) return;
      let data = null;
      try {
        data = JSON.parse(await file.text());
      } catch { /* not JSON: reported below */ }
      if (!data || data.app !== 'betomau') {
        toast(t('importError'));
        return;
      }
      refresh(importBackup(data) ? t('imported') : t('storageFull'), '#import-file');
    });

    // Fills in the offline copy status once known.
    async function showOfflineStatus() {
      const status = await offlineStatus().catch(() => ({ kind: 'unsupported', files: 0, bytes: 0 }));
      if (location.hash !== '#/settings') return;
      const element = document.getElementById('offline-status');
      const messages = { file: t('offlineFile'), unsupported: t('offlineUnsupported'), none: t('offlineNone'), on: t('offlineOn', { n: status.files }) };
      element.textContent = `${messages[status.kind]}${status.bytes ? ` ${t('offlineSize', { size: formatBytes(status.bytes) })}` : ''}`;
      const buttons = document.getElementById('offline-actions');
      buttons.hidden = status.kind === 'file' || status.kind === 'unsupported';
      buttons.querySelector('[data-act="offline-refresh"]').disabled = false;
      buttons.querySelector('[data-act="offline-delete"]').hidden = status.kind !== 'on';
    }
    showOfflineStatus();
    paintColoredTiles(records);
  }

  // Replaces each colored-page thumbnail with the drawing and its colors, one after another, while the
  // settings page stays open. Thumbnails whose drawing cannot be loaded keep the plain picture.
  async function paintColoredTiles(records) {
    for (const record of records) {
      if (location.hash !== '#/settings') return;
      const thumb = app.querySelector(`[data-colored="${CSS.escape(record.id)}"] .data-thumb`);
      if (!thumb) continue;
      try {
        const drawing = await loadDrawing(pageById.get(record.id));
        const map = await regionMapFor(drawing);
        if (!thumb.isConnected) continue;
        thumb.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" aria-hidden="true">${drawing}<g>${fillLayerMarkup(map, record.f)}</g></svg>`;
      } catch { /* keep the plain thumbnail */ }
    }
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
    const sameView = lastRoute === hash;
    lastRoute = hash;
    document.body.classList.toggle('editor-open', view === 'p');
    if (view !== 'p') document.title = `${t('brand')} - ${t('tagline')}`;
    if (view === 'p') renderPage(rest.join('/'));
    else if (view === 'c') renderHome(rest[0]);
    else if (view === 'b') renderBooklet(rest[0]);
    else if (view === 'print') renderPrintList();
    else if (view === 'photo') renderPhoto();
    else if (view === 'about') renderAbout();
    else if (view === 'settings') renderSettings();
    else renderHome(null);
    if (view === 'booklets') {
      document.getElementById('booklets')?.scrollIntoView({ block: 'start' });
      document.querySelector('[data-booklet-add]')?.focus({ preventScroll: true });
    } else if (!sameView) {
      window.scrollTo(0, 0);
    }
  }

  function applyLanguage() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-lang]').forEach(button => {
      button.classList.toggle('active', button.dataset.lang === lang);
      button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    });
  }

  document.querySelectorAll('[data-lang]').forEach(button => button.addEventListener('click', () => {
    lang = button.dataset.lang;
    store.set('lang', lang);
    applyLanguage();
    route();
  }));

  document.addEventListener('keydown', event => {
    if (event.target.closest('input, textarea, [role="tablist"]') || document.body.classList.contains('kid-open')) return;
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
      // The news never hides another message (such as one offering to undo).
      worker.addEventListener('statechange', () => {
        if (worker.state === 'activated' && document.getElementById('toast').hidden) toast(t('offlineReady'));
      });
    }).catch(() => { /* offline caching is optional */ });
  }

  window.addEventListener('hashchange', route);
  applyLanguage();
  savePrintList();
  route();
  loadFont();
})();
