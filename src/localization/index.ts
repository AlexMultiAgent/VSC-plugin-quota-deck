import type { Language, ResolvedLanguage } from '../core/languages';
import { azAz } from './az-az';
import { enUs } from './en-us';
import { esEs } from './es-es';
import { frFr } from './fr-fr';
import { jaJp } from './ja-jp';
import { koKr } from './ko-kr';
import { nlNl } from './nl-nl';
import { ptBr } from './pt-br';
import { trTr } from './tr-tr';
import { zhCn } from './zh-cn';
import { zhTw } from './zh-tw';
import type { MessageBundle, MessageKey } from './messages';

export type { ResolvedLanguage } from '../core/languages';
export type Translator = (key: MessageKey) => string;

const BUNDLES: Record<ResolvedLanguage, MessageBundle> = {
  'en-US': enUs,
  'zh-CN': zhCn,
  'zh-TW': zhTw,
  'ja-JP': jaJp,
  'ko-KR': koKr,
  'es-ES': esEs,
  'fr-FR': frFr,
  'pt-BR': ptBr,
  'nl-NL': nlNl,
  'tr-TR': trTr,
  'az-AZ': azAz,
};

/** The regions VS Code reports for Traditional Chinese. */
const TRADITIONAL_CHINESE: ReadonlySet<string> = new Set(['zh-tw', 'zh-hk', 'zh-mo', 'zh-hant']);

/** Display-language prefix → the bundle it reads in. */
const LANGUAGE_BY_PREFIX: Record<string, ResolvedLanguage> = {
  ja: 'ja-JP',
  ko: 'ko-KR',
  es: 'es-ES',
  fr: 'fr-FR',
  pt: 'pt-BR',
  nl: 'nl-NL',
  tr: 'tr-TR',
  az: 'az-AZ',
};

export function resolveLanguage(preference: Language, displayLanguage: string): ResolvedLanguage {
  if (preference !== 'auto') return preference;
  const normalized = displayLanguage.toLowerCase();
  if (TRADITIONAL_CHINESE.has(normalized)) return 'zh-TW';
  if (normalized === 'zh' || normalized.startsWith('zh-')) return 'zh-CN';
  const prefix = normalized.split('-')[0] ?? '';
  return LANGUAGE_BY_PREFIX[prefix] ?? 'en-US';
}

export function translatorFor(language: ResolvedLanguage): Translator {
  const bundle = BUNDLES[language];
  return (key) => bundle[key];
}
