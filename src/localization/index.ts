import type { Language } from '../core/settings';
import { enUs } from './en-us';
import { zhCn } from './zh-cn';
import { zhTw } from './zh-tw';
import type { MessageBundle, MessageKey } from './messages';

export type ResolvedLanguage = 'zh-CN' | 'zh-TW' | 'en-US';
export type Translator = (key: MessageKey) => string;

/** The regions VS Code reports for Traditional Chinese. */
const TRADITIONAL_CHINESE = ['zh-tw', 'zh-hk', 'zh-mo', 'zh-hant'];

export function resolveLanguage(preference: Language, displayLanguage: string): ResolvedLanguage {
  if (preference === 'zh-CN' || preference === 'zh-TW' || preference === 'en-US') return preference;
  const normalized = displayLanguage.toLowerCase();
  if (TRADITIONAL_CHINESE.includes(normalized)) return 'zh-TW';
  return normalized === 'zh' || normalized.startsWith('zh-') ? 'zh-CN' : 'en-US';
}

export function translatorFor(language: ResolvedLanguage): Translator {
  const bundle: MessageBundle =
    language === 'zh-CN' ? zhCn : language === 'zh-TW' ? zhTw : enUs;
  return (key) => bundle[key];
}
