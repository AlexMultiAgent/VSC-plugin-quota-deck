import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedLanguage } from '../../src/localization';
import { collectQuota, renderMarkdown, type QuotaReport } from './quota';

const NOW = Date.parse('2026-11-21T12:00:00Z');

function deepSeekFixture(): unknown {
  const path = new URL('../../src/test/fixtures/deepseek/balance/standard.json', import.meta.url);
  const fixture = JSON.parse(readFileSync(path, 'utf8')) as { response: unknown };
  return fixture.response;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('collectQuota', () => {
  it('reports every provider as not-configured without fetching when no credential is set', async () => {
    const fetchMock = vi.fn(() => {
      throw new Error('fetch must not run without credentials');
    });
    vi.stubGlobal('fetch', fetchMock);

    const report = await collectQuota({ env: {}, now: NOW, language: 'zh-CN' });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(report.providers.map((provider) => provider.id)).toEqual([
      'minimax-cn',
      'minimax-global',
      'deepseek',
      'qwen',
      'qwen-global',
      'glm',
      'glm-global',
      'kimi',
      'kimi-global',
      'moonshot',
      'moonshot-global',
    ]);
    expect(report.providers.every((provider) => provider.state === 'not-configured')).toBe(true);
    expect(report.providers[0]?.stateLabel).toBe('未配置');
    expect(report.missingCredentials.map((missing) => missing.provider)).toEqual([
      'minimax-cn',
      'minimax-global',
      'deepseek',
      'qwen',
      'glm',
      'glm-global',
      'kimi',
      'kimi-global',
      'moonshot',
      'moonshot-global',
    ]);
    expect(report.missingCredentials[0]?.env).toContain('MINIMAX_CN_TOKEN_PLAN');
    expect(report.generatedAt).toBe(new Date(NOW).toISOString());
  });

  it('reads a DeepSeek balance through the shared provider code and keeps the key out of the report', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(deepSeekFixture()), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const report = await collectQuota({
      provider: 'deepseek',
      env: { DEEPSEEK_API_KEY: 'sk-test-secret' },
      now: NOW,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(report.providers).toHaveLength(1);
    expect(report.providers[0]?.id).toBe('deepseek');
    expect(report.providers[0]?.state).toBe('ok');
    expect(report.providers[0]?.accountValue?.label.toLowerCase()).toContain('balance');
    expect(report.providers[0]?.accountValue?.value).toContain('¥');
    expect(report.missingCredentials).toEqual([]);
    expect(JSON.stringify(report)).not.toContain('sk-test-secret');
    expect(renderMarkdown(report)).toContain('DeepSeek');
  });

  it('labels the report in the requested language', async () => {
    const report = await collectQuota({
      provider: 'deepseek',
      env: {},
      now: NOW,
      language: 'zh-CN',
    });

    expect(report.providers[0]?.stateLabel).toBe('未配置');
    expect(renderMarkdown(report)).toContain('未配置');
  });

  it('renders the report in Traditional Chinese', async () => {
    const report = await collectQuota({
      provider: 'deepseek',
      env: {},
      now: NOW,
      language: 'zh-TW',
    });

    expect(report.language).toBe('zh-TW');
    expect(report.providers[0]?.stateLabel).toBe('未設定');
    expect(renderMarkdown(report)).toContain('未設定');
  });

  it('defaults to English when no language is given', async () => {
    const report = await collectQuota({ provider: 'deepseek', env: {}, now: NOW });

    expect(report.language).toBe('en-US');
  });

  it('rejects a language that names no bundle', async () => {
    await expect(
      collectQuota({
        provider: 'deepseek',
        env: {},
        now: NOW,
        language: 'de-DE' as ResolvedLanguage,
      }),
    ).rejects.toThrow(/Unknown language/);
  });

  it('carries the selected range and time zone into the report', async () => {
    const report = await collectQuota({
      provider: 'deepseek',
      env: {},
      now: NOW,
      range: 'today',
      timeZone: 'America/New_York',
    });

    expect(report.range).toBe('today');
    expect(report.rangeLabel.length).toBeGreaterThan(0);
    expect(report.timeZone).toBe('America/New_York');
  });
});

describe('renderMarkdown localization', () => {
  it('renders the report scaffolding in the requested language', async () => {
    const zhReport = await collectQuota({
      provider: 'deepseek',
      env: {},
      now: NOW,
      language: 'zh-CN',
    });
    const zhMarkdown = renderMarkdown(zhReport);

    expect(zhMarkdown).toContain('生成时间');
    expect(zhMarkdown).toContain('缺少凭据:');
    expect(zhMarkdown).toContain('缺少 DEEPSEEK_API_KEY');
    expect(zhMarkdown).not.toContain('Missing credentials:');

    const enReport = await collectQuota({
      provider: 'deepseek',
      env: {},
      now: NOW,
      language: 'en-US',
    });
    const enMarkdown = renderMarkdown(enReport);
    expect(enMarkdown).toContain('Generated');
    expect(enMarkdown).toContain('Missing credentials:');
  });
});

describe('renderMarkdown escaping', () => {
  it('folds line breaks and escapes markdown control characters in dynamic text', () => {
    const report: QuotaReport = {
      generatedAt: '2026-11-21T12:00:00.000Z',
      timeZone: 'Asia/Shanghai',
      range: 'last7',
      rangeLabel: 'Last 7 days',
      language: 'en-US',
      providers: [
        {
          id: 'minimax-cn',
          name: 'MiniMax CN',
          state: 'ok',
          stateLabel: 'OK',
          fetchedAt: '2026-11-21T12:00:00.000Z',
          accountValue: null,
          meters: [
            {
              key: 'model:evil:current',
              label: 'video\n# Injected heading',
              percent: 50,
              valueLabel: '5/10 · 50%',
              resetLabel: 'Next reset 2026-11-22 00:00',
              tone: 'positive',
            },
          ],
          details: [],
          hoursLabel: null,
          hoursState: null,
          note: 'note *bold* `code`',
          message: 'line one\nline two',
        },
      ],
      missingCredentials: [],
    };

    const markdown = renderMarkdown(report);
    expect(markdown).not.toContain('\n# Injected');
    expect(markdown).toContain('video \\# Injected heading: 5/10 · 50%');
    expect(markdown).toContain('note \\*bold\\* \\`code\\`');
    expect(markdown).toContain('- line one line two');
  });
});

describe('collectQuota period and note fields', () => {
  it('carries the earnings period and the console-only note into JSON and markdown', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify(deepSeekFixture()), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    const report = await collectQuota({
      provider: 'deepseek',
      env: { DEEPSEEK_API_KEY: 'sk-test-secret' },
      now: NOW,
    });

    const provider = report.providers[0]!;
    expect(provider.hoursLabel).not.toBeNull();
    expect(provider.hoursState).not.toBeNull();
    expect(provider.note).not.toBeNull();
    const markdown = renderMarkdown(report);
    expect(markdown).toContain(provider.hoursLabel!);
    expect(markdown).toContain(provider.note!);
  });
});
