import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { effectScope } from 'vue';
import { describe, expect, it } from 'vitest';
import { AI_PAGE_ACTION_NAMESPACES, isAllowedAiPageActionCode } from '../actionWhitelist';
import {
  collectAiPageContext,
  getAiPageAction,
  listAiPageActions,
  registerAiPageAction,
  useAiPageBridge
} from '../pageBridge';

const ROOT = resolve(__dirname, '../../../../../..');
const BASELINE_PATH = resolve(ROOT, 'src/views/_business/ai/ui-parity/slice-parity-baseline.json');

interface ClassicPageEntry {
  route: string;
  component: string;
  componentExists: boolean;
  pageBridgeRegistered: boolean;
  pageBridgeCodes: string[];
  pageBridgeComponent?: string;
  pageBridgeNoActionReason?: string;
  uiSchemaIds: string[];
}

interface Baseline {
  slices: Array<{ sliceId: string; classicPages?: ClassicPageEntry[] }>;
  summary: { pageBridgeRegisteredTargets: string[] };
}

const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as Baseline;
const classicPages = baseline.slices.flatMap(slice => slice.classicPages ?? []);
const registeredPages = classicPages.filter(page => page.pageBridgeRegistered);
const noActionPages = classicPages.filter(page => !page.pageBridgeRegistered && page.pageBridgeNoActionReason);
const CODE_RE = /code:\s*'([a-z][a-z0-9_.]+)'/g;

function extractPageCodes(source: string): string[] {
  const codes: string[] = [];
  for (const match of source.matchAll(CODE_RE)) codes.push(match[1]);
  return codes;
}

function readPageSource(entry: ClassicPageEntry): string {
  const component = entry.pageBridgeComponent || entry.component;
  return readFileSync(resolve(ROOT, component), 'utf8');
}

describe('pageBridge · W0-09 切片经典页动作桥', () => {
  it('基线 11 个经典页：10 个已注册动作桥，1 个（/info 外壳）如实标注无可暴露动作', () => {
    expect(classicPages).toHaveLength(11);
    expect(registeredPages).toHaveLength(10);
    expect(noActionPages.map(page => page.route)).toEqual(['/info']);
    expect(noActionPages[0].pageBridgeNoActionReason).toContain('无可暴露动作');
    expect(noActionPages[0].pageBridgeCodes).toEqual([]);
    expect(baseline.summary.pageBridgeRegisteredTargets).toEqual(registeredPages.map(page => page.route));
  });

  it('每个已注册经典页源码都调用 useAiPageBridge，且源码动作码与基线逐条一致', () => {
    for (const page of registeredPages) {
      const source = readPageSource(page);
      expect(source, `${page.route} 应调用 useAiPageBridge`).toContain('useAiPageBridge(');
      const sourceCodes = extractPageCodes(source);
      expect(sourceCodes, `${page.route} 源码动作码应与基线一致`).toEqual([...new Set(page.pageBridgeCodes)]);
    }
  });

  it('每个已注册经典页的动作码全部命中白名单，可在 effectScope 中注册，作用域销毁（组件卸载）后全部清理', () => {
    const allCodes = registeredPages.flatMap(page => page.pageBridgeCodes);
    expect(allCodes.length).toBeGreaterThan(0);
    for (const code of allCodes) {
      expect(isAllowedAiPageActionCode(code), `动作码 ${code} 应在命名空间白名单内`).toBe(true);
      const namespace = code.split('.')[0];
      expect(AI_PAGE_ACTION_NAMESPACES, `${code} 的命名空间应已登记`).toContain(namespace);
    }

    const scope = effectScope();
    scope.run(() => {
      useAiPageBridge({
        context: () => ({ page: 'w0-09-spec' }),
        actions: allCodes.map(code => ({
          code,
          name: `探针 ${code}`,
          description: `W0-09 注册探针：${code}`,
          run: () => code
        }))
      });
    });

    for (const code of allCodes) {
      const action = getAiPageAction(code);
      expect(action, `动作码 ${code} 应注册成功`).toBeDefined();
      expect(action?.run({})).toBe(code);
      expect(listAiPageActions().some(item => item.code === code)).toBe(true);
    }
    expect(collectAiPageContext()).toMatchObject({ page: 'w0-09-spec' });

    scope.stop();
    for (const code of allCodes) {
      expect(getAiPageAction(code), `作用域销毁后 ${code} 应被清理`).toBeUndefined();
      expect(listAiPageActions().some(item => item.code === code)).toBe(false);
    }
    expect(collectAiPageContext()).not.toMatchObject({ page: 'w0-09-spec' });
  });

  it('白名单外动作码（未登记命名空间 / 非法格式）仍被 registerAiPageAction 拒绝', () => {
    const rejected = [
      'task.create',
      'evil.exec',
      'unknown.refresh',
      'info.article_list',
      'notice.Refresh',
      'meeting.ca-ncel',
      'form.1abc'
    ];
    for (const code of rejected) {
      expect(isAllowedAiPageActionCode(code), `动作码 ${code} 应被白名单拒绝`).toBe(false);
      expect(() =>
        registerAiPageAction({
          code,
          name: '非法探针',
          description: '不应注册成功',
          run: () => 'never'
        })
      ).toThrowError(/动作编码不在命名空间白名单内/);
      expect(getAiPageAction(code)).toBeUndefined();
    }
  });

  it('/info 外壳页未被伪造动作：页面源码不调用 useAiPageBridge 且基线说明含原因', () => {
    const shell = noActionPages[0];
    expect(readPageSource(shell)).not.toContain('useAiPageBridge');
    expect(shell.pageBridgeNoActionReason).toContain('外壳');
    expect(shell.uiSchemaIds).toEqual(['d8-content-center']);
  });
});
