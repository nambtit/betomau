// ----- about -----
// The page about the site: what it is, privacy, offline use and licenses.
import { app, esc } from './dom.ts';
import { lang, t } from './i18n.ts';
import { ICONS } from './icons.ts';
import type { Lang } from './types.ts';

const OFFLINE_ZIP_URL = 'https://github.com/nambtit/betomau/archive/refs/heads/main.zip';

// Sections of the about page as [heading, text], per language.
const ABOUT: Record<Lang, Array<[string, string]>> = {
  vi: [
    ['Bé Tô Màu là gì?', 'Bộ tranh tô màu miễn phí cho bé 2-4 tuổi, vẽ mới hoàn toàn, nét to và đơn giản. Có tranh con vật, trái cây, xe cộ, chữ cái, số đếm, tập tô và sách theo chủ đề, bằng tiếng Việt và tiếng Anh.'],
    ['Riêng tư', 'Trang web không thu thập dữ liệu, không quảng cáo, không theo dõi. Mọi thứ chạy ngay trên máy của bạn: in, tạo PDF, tô màu và cả việc biến ảnh thành tranh. Ảnh không bao giờ được gửi đi.'],
    ['Dùng không cần mạng', 'Sau lần mở đầu tiên, trang tự lưu để dùng không cần mạng; trên điện thoại có thể "Thêm vào màn hình chính". Bạn cũng có thể tải bản ZIP, giải nén và mở tệp index.html, ví dụ để chép vào USB cho lớp học.'],
    ['Giấy phép', 'Tranh vẽ: Creative Commons Ghi công 4.0 (CC BY 4.0), được dùng, in, chia sẻ và chỉnh sửa tự do, kể cả cho lớp học và trường, miễn là ghi nguồn "Bé Tô Màu". Mã nguồn: giấy phép MIT. Phông chữ Baloo 2: SIL Open Font License. Thư viện opentype.js và three.js (hình 3D): MIT.'],
  ],
  en: [
    ['What is Bé Tô Màu?', 'Free coloring pages for kids aged 2-4, all newly drawn with bold, simple lines: animals, fruit, vehicles, letters, numbers, tracing worksheets and themed books, in Vietnamese and English.'],
    ['Privacy', 'No data collection, no ads, no tracking. Everything runs on your own device: printing, PDFs, coloring and even turning photos into pages. Photos are never uploaded.'],
    ['Works offline', 'After the first visit the site saves itself for offline use; on phones you can "Add to Home Screen". You can also download the ZIP, unzip it and open index.html, for example from a USB stick in a classroom.'],
    ['Licenses', 'Drawings: Creative Commons Attribution 4.0 (CC BY 4.0), free to use, print, share and adapt, including in classrooms and schools, with credit to "Bé Tô Màu". Code: MIT License. Baloo 2 font: SIL Open Font License. opentype.js and three.js (3D models): MIT.'],
  ],
};

export function renderAbout(): void {
  document.title = `${t('about')} - ${t('brand')}`;
  app.innerHTML = `
      <div class="section-head"><h2>${esc(t('about'))}</h2><a class="btn btn-ghost" href="#/">${ICONS.left}${esc(t('back'))}</a></div>
      <div class="about">${ABOUT[lang].map(([heading, text]) => `<section class="box"><h3>${esc(heading)}</h3><p>${esc(text)}</p></section>`).join('')}
        <p><a class="btn btn-blue" href="${OFFLINE_ZIP_URL}">${ICONS.download}${esc(t('offlineZip'))}</a>
        <a class="btn btn-ghost" href="https://github.com/nambtit/betomau">GitHub</a></p>
      </div>`;
}

