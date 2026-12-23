// Sheet option controls (switches, text fields, segmented choices) as markup, and their behavior.
import { esc, queryAll } from './dom.ts';
import { lang, t } from './i18n.ts';
import { type ChoiceKey, saveSettings, setChoice, setText, setToggle, settings, type TextKey } from './settings.ts';
import { defaultTitle } from './sheet.ts';
import type { Page } from './types.ts';

/** A group of sheet options. */
type OptionPart = 'title' | 'name' | 'label' | 'praise' | 'frame' | 'paper';

// A segmented control for setting `key`, one button per [value, label].
const segMarkup = (key: ChoiceKey, label: string, options: Array<[string, string]>): string => `<div class="seg" data-setting="${key}" role="group" aria-label="${esc(label)}">${options.map(([value, text]) => {
  const active = String(settings[key]) === String(value) || (key === 'labelLang' && settings[key] === 'auto' && value === lang);
  return `<button type="button" data-value="${esc(value)}" class="${active ? 'active' : ''}" aria-pressed="${active}">${esc(text)}</button>`;
}).join('')}</div>`;

// A titled on/off switch, as a heading or a plain row; the whole row is the switch's label. `attributes`
// go on the checkbox as written.
export const switchMarkup = (attributes: string, label: string, on: boolean, heading = false): string => {
  const tag = heading ? 'h3' : 'div';
  return `<${tag} class="opt-title"><label class="switch-row"><span>${esc(label)}</span><span class="switch"><input type="checkbox" role="switch" ${attributes}${on ? ' checked' : ''}><span></span></span></label></${tag}>`;
};

// A text field with a visible label above it.
export const fieldMarkup = (key: TextKey, label: string, placeholder: string, maxLength: number, extraClass = ''): string => `<label class="field${extraClass ? ` ${extraClass}` : ''}"><span class="field-label">${esc(label)}</span><input type="text" data-text="${key}" value="${esc(settings[key])}" placeholder="${esc(placeholder)}" maxlength="${maxLength}"></label>`;

// A button label that is long on wide screens and short in the phone action bar; the long one names it.
export const twoLabels = (long: string, short: string): string => `<span class="label-long" aria-hidden="true">${esc(long)}</span><span class="label-short" aria-hidden="true">${esc(short)}</span>`;

// Sheet options as markup, for the parts named in `parts`: 'title' (header switch and text), 'name'
// (name line switch; the child's name field too unless `nameField` is false), 'label' (picture name
// style, language, uppercase), 'praise' (footer switch, text, stars), 'frame', 'paper'.
export function optionsMarkup(parts: OptionPart[], sheetPages: Page[], nameField = true): string {
  const has = (part: OptionPart): boolean => parts.includes(part);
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
export function bindOptions(root: ParentNode, changed: (key: string) => void): void {
  queryAll(root, '[data-toggle]', HTMLInputElement).forEach(input => input.addEventListener('change', () => {
    const key = input.dataset.toggle ?? '';
    setToggle(key, input.checked);
    saveSettings();
    changed(key);
  }));
  queryAll(root, '[data-text]', HTMLInputElement).forEach(input => input.addEventListener('input', () => {
    const key = input.dataset.text ?? '';
    setText(key, input.value);
    saveSettings();
    changed(key);
  }));
  queryAll(root, '[data-setting]', HTMLElement).forEach(group => group.querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
    const key = group.dataset.setting ?? '';
    setChoice(key, button.dataset.value ?? '');
    saveSettings();
    group.querySelectorAll('button').forEach(b => {
      b.classList.toggle('active', b === button);
      b.setAttribute('aria-pressed', String(b === button));
    });
    changed(key);
  })));
}

