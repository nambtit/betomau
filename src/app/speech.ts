// ---------- speech ----------
import { toast } from './dom.ts';
import { lang, nameOf, t } from './i18n.ts';
import { settings } from './settings.ts';
import type { Lang, Page } from './types.ts';

export const speechSupported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

// Resolves to the device's voices; some browsers only list them after a "voiceschanged" event.
function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const voices = speechSynthesis.getVoices();
  if (voices.length) return Promise.resolve(voices);
  return new Promise(resolve => {
    const done = (): void => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1500);
  });
}

// Reads a page's name aloud in the picture-name language(s), using an installed Vietnamese or English
// voice; shows a message for a language the device has no voice for.
export async function speakName(page: Page): Promise<void> {
  if (!speechSupported) return;
  const mode = settings.labelLang === 'auto' ? lang : settings.labelLang;
  const parts: Array<[Lang, string]> = mode === 'both' ? [['vi', page.vi], ['en', page.en]] : [[mode, nameOf(page, mode)]];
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
