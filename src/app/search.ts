// Search over pages, topics and themed books: accent-free whole-word and word-start matching on names,
// Vietnamese synonyms and head nouns, and keyword tags.
import type { Booklet, Category } from '../types/catalog.ts';
import { booklets, categories, categoryById, pageId, pages } from './catalog.ts';
import type { Page } from './types.ts';

const normalize = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0111/g, 'd');

/** A group of words meaning the same thing, except inside the compounds listed in `not`. */
interface Synonym {
  words: string[];
  not?: string[];
}

// Words that mean the same in Southern and Northern Vietnamese (and a few common variants). Matching is
// on whole accented words, so a short word never matches inside a longer one; `not` lists compounds in
// which the word means something else (the umbrella word inside the word for car).
const SYNONYMS: Synonym[] = [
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
function synonymsOf(text: string): string {
  const extra: string[] = [];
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
const searchWords = (text: string): string => ` ${normalize(text).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

// The head noun of a name: in Vietnamese the first word after a classifier, in English the last word.
function headWord(name: string, language: 'vi' | 'en'): string {
  const words = searchWords(name).trim().split(' ').filter(Boolean);
  if (language === 'en') return words[words.length - 1] ?? '';
  const first = words.findIndex((word, i) => !CLASSIFIERS.has(word) || i === words.length - 1);
  return words[Math.max(0, first)] ?? '';
}

/** What a search matches against: padded search words of whole names, of names with synonyms and of
 * tags with synonyms, and the head nouns of the names. */
export interface SearchEntry {
  phrases: string[];
  names: string;
  heads: string[];
  tags: string;
}

const isText = (value: string | undefined): value is string => Boolean(value);

// Search data of something with names (Vietnamese first, then English, then any other wording) and
// keyword tags: whole names, name words with their synonyms, head nouns, and tag words with synonyms.
export function searchEntry(names: Array<string | undefined>, tags: Array<string | undefined>): SearchEntry {
  const nameText = names.filter(isText).join(' ').toLowerCase();
  const tagText = tags.filter(isText).join(' ').toLowerCase();
  return {
    phrases: names.filter(isText).map(searchWords),
    names: searchWords(`${nameText} ${synonymsOf(nameText)}`),
    heads: [...(names[0] ?? '').split(/\s+-\s+/).map(part => headWord(part, 'vi')), ...(names[1] ?? '').split(/\s+-\s+/).map(part => headWord(part, 'en'))].filter(Boolean),
    tags: searchWords(`${tagText} ${synonymsOf(tagText)}`),
  };
}

// How well one query word matches a padded text: 3 a whole word, 2 the start of a word, 1 inside a word,
// 0 not at all. One-letter words only match whole words.
function matchLevel(text: string, word: string): number {
  if (text.includes(` ${word} `)) return 3;
  if (word.length < 2) return 0;
  if (text.includes(` ${word}`)) return 2;
  return text.includes(word) ? 1 : 0;
}

// The query as search words; empty for a blank query.
export const queryWords = (query: string): string[] => searchWords(query).trim().split(' ').filter(Boolean);

// Score of an entry for the query words, 0 when a word matches neither its names nor its tags or
// matches less well than `minLevel`. Any name match outranks any tag match; a whole word outranks a word
// start, which outranks a match inside a word. Matching a name's head noun ("Con meo" rather than
// "Gau meo" for "meo") and the whole query as a phrase of a name add a bonus.
export function searchScore(entry: SearchEntry, words: string[], minLevel = 1): number {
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
const bookletsByPage = new Map<string, Booklet[]>();
for (const booklet of booklets) {
  for (const id of booklet.pages) bookletsByPage.set(id, [...(bookletsByPage.get(id) ?? []), booklet]);
}

// A page is found by its names and slug, and tagged with its topic, the books it is in and its keywords.
const pageEntry = (page: Page): SearchEntry => {
  const category = categoryById.get(page.c);
  const inBooklets = bookletsByPage.get(pageId(page)) ?? [];
  return searchEntry([page.vi, page.en, page.s.replace(/-/g, ' ')],
    [category?.vi, category?.en, ...(category?.k ?? []), ...inBooklets.flatMap(booklet => [booklet.vi, booklet.en, ...(booklet.k ?? [])]), ...(page.k ?? [])]);
};
export const searchIndex = new Map<Page, SearchEntry>(pages.map(page => [page, pageEntry(page)]));
export const categoryEntries = new Map<Category, SearchEntry>(categories.map(category => [category, searchEntry([category.vi, category.en], category.k ?? [])]));
export const bookletEntries = new Map<Booklet, SearchEntry>(booklets.map(booklet => [booklet, searchEntry([booklet.vi, booklet.en], booklet.k ?? [])]));
