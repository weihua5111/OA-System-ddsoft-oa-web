/**
 * docCodeSync 单测 + 权威台账门禁（D20.13）。
 * 20260924-chenweihua
 */

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  assertStudioRoot,
  buildStudioFileIndex,
  expandBracePath,
  extractCodePaths,
  extractLedgerDropPaths,
  findDocRefIssues,
  resolveAuthoritativeDocs,
  resolvePathInStudio,
  summarizeIssuesGrouped
} from './docCodeSync';

const __dirname = dirname(fileURLToPath(import.meta.url));
/** src/views/studio */
const STUDIO_ROOT = join(__dirname, '..');
/** docs/Studio（studio → views → src → 仓根 → docs/Studio） */
const DOCS_STUDIO = join(STUDIO_ROOT, '../../../docs/Studio');

describe('expandBracePath', () => {
  it('无花括号原样', () => {
    expect(expandBracePath('core/arrange.ts')).toEqual(['core/arrange.ts']);
  });

  it('展开 stores/{a,b}.ts', () => {
    expect(expandBracePath('stores/{viewport,document}.ts')).toEqual(['stores/viewport.ts', 'stores/document.ts']);
  });
});

describe('extractCodePaths', () => {
  it('只取带扩展名的反引号路径', () => {
    const md = '见 `core/arrange.ts` 与 `load` 以及 `PanelLeft.vue`。';
    expect(extractCodePaths(md)).toEqual(['core/arrange.ts', 'PanelLeft.vue']);
  });

  it('跳过含空格与调用形', () => {
    expect(extractCodePaths('`foo bar.ts` `a.ts()`')).toEqual([]);
  });
});

describe('extractLedgerDropPaths', () => {
  it('只取 ✅/🔶 行的落点列，忽略正文闲聊', () => {
    const md = `
闲聊里的 \`core/ghost.ts\` 不应计入。

| # | 能力 | 状态 | 落点 | 证据 |
|---|------|:----:|------|------|
| 1 | 有 | ✅ | \`core/arrange.ts\` | 单测 |
| 2 | 无 | ⬜ | \`core/missing-never.ts\` | — |
| 3 | 半 | 🔶 | \`stores/{document,viewport}.ts\` | — |
`;
    expect(extractLedgerDropPaths(md)).toEqual(['core/arrange.ts', 'stores/{document,viewport}.ts']);
  });
});

describe('resolvePathInStudio', () => {
  it('相对路径精确命中；错误带目录不降级成裸名', () => {
    const index = buildStudioFileIndex(STUDIO_ROOT);
    expect(assertStudioRoot(STUDIO_ROOT)).toBe(true);
    expect(resolvePathInStudio(index, 'core/arrange.ts')).toEqual({ ok: true });
    expect(resolvePathInStudio(index, 'core/not-exist-zzz.ts').ok).toBe(false);
  });

  it('相对路径支持唯一后缀命中', () => {
    const index = buildStudioFileIndex(STUDIO_ROOT);
    expect(resolvePathInStudio(index, 'panels/StylePanel.vue')).toEqual({ ok: true });
  });

  it('裸名唯一才通过', () => {
    const index: ReturnType<typeof buildStudioFileIndex> = {
      relFiles: new Set(['a/Foo.vue', 'b/Foo.vue', 'x/Only.vue']),
      byBase: new Map([
        ['Foo.vue', ['a/Foo.vue', 'b/Foo.vue']],
        ['Only.vue', ['x/Only.vue']]
      ]),
      relList: ['a/Foo.vue', 'b/Foo.vue', 'x/Only.vue']
    };
    const amb = resolvePathInStudio(index, 'Foo.vue');
    expect(amb.ok).toBe(false);
    if (!amb.ok) expect(amb.kind).toBe('ambiguous');
    expect(resolvePathInStudio(index, 'Only.vue')).toEqual({ ok: true });
  });
});

/**
 * docs/ 已按仓库策略整体移出版本库，台账文件不再随仓库分发，
 * 该门禁缺少输入，暂停执行；如需恢复，先恢复 docs/Studio 台账。20261129-chenweihua
 */
describe.skip('D20.13 权威台账门禁（docs 不入库，已停用）', () => {
  it('白名单文档路径均可解析（缺文件/歧义分组报错）', () => {
    const docs = resolveAuthoritativeDocs(DOCS_STUDIO);
    expect(docs.length).toBeGreaterThan(0);

    /**
     * 允许缺失：仅登记「台账故意保留的旧路径」。
     * 新增问题应改文档或补文件，勿轻易加白名单。20260924-chenweihua
     */
    const allowMissing = new Set<string>([]);

    const issues = findDocRefIssues({
      studioRoot: STUDIO_ROOT,
      docFiles: docs,
      allowMissing
    });

    if (issues.length > 0) {
      expect.fail(`权威台账路径问题 ${issues.length} 处：\n${summarizeIssuesGrouped(issues)}`);
    }
  });
});
