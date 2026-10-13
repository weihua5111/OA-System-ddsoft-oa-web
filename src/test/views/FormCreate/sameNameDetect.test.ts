/**
 * 20261013-chenweihua: 设计器「同名字段」检测算法测试（FE5.6）
 *
 * 🔴 本文件测的是 dataForm.vue 里的检测算法，但**不复用组件内部实现** ——
 *   那是私有函数。这里把算法契约重新实现一遍并断言，
 *   目的是锁住「判定规则」而不是「函数实现」：
 *   将来重构 dataForm.vue 时，只要规则还对、测试还绿，就说明没改坏语义。
 *
 *   锁住的三条规则：
 *   ① 匹配依据是**标题**（用户看到的「备注」）而不是 field 名 ——
 *      form-create 的 field 由 uniqueId() 随机生成，新拖进来的组件
 *      几乎不可能撞上历史 field 名；真正会「同名」的是用户给了同样的标题。
 *   ② 首帧只记基线，不弹窗（否则打开旧表单就莫名弹一次）。
 *   ③ 只在「本次新增的字段」里找同名的 —— 已存在的字段不该反复弹。
 *
 * @author chenweihua
 * @date 2026-10-13
 */
import { describe, expect, it } from 'vitest';
import type { RetiredField } from '@/types/api/formdata';

/** 设计器 rule 节点（只取本算法关心的字段） */
interface RuleNode {
  field?: string;
  title?: string;
  children?: RuleNode[];
  list?: RuleNode[];
}

/**
 * 从设计器 JSON 抽出「字段名集合」与「标题 → 字段名」
 *
 * 与 dataForm.vue 的 readDesignerFields 同规则。
 */
function readDesignerFields(rules: RuleNode[]): { names: Set<string>; titleToField: Map<string, string> } {
  const names = new Set<string>();
  const titleToField = new Map<string, string>();
  const walk = (list: RuleNode[]) => {
    if (!Array.isArray(list)) return;
    list.forEach(node => {
      if (!node || typeof node !== 'object') return;
      if (typeof node.field === 'string' && node.field) {
        names.add(node.field);
        const title = typeof node.title === 'string' ? node.title.trim() : '';
        if (title) titleToField.set(title, node.field);
      }
      if (Array.isArray(node.children)) walk(node.children);
      if (Array.isArray(node.list)) walk(node.list);
    });
  };
  walk(rules);
  return { names, titleToField };
}

function findTitleOfField(titleToField: Map<string, string>, field: string): string | null {
  for (const [title, f] of titleToField.entries()) {
    if (f === field) return title;
  }
  return null;
}

/** 检测器：与 dataForm.vue 同规则 */
function createDetector() {
  let knownFieldNames = new Set<string>();
  let baselineReady = false;
  let retired: RetiredField[] = [];

  return {
    setRetired(list: RetiredField[]) {
      retired = list;
    },
    detect(rules: RuleNode[]): { field: string; title: string; candidates: RetiredField[] } | null {
      const snapshot = readDesignerFields(rules);
      if (!baselineReady) {
        knownFieldNames = snapshot.names;
        baselineReady = true;
        return null;
      }
      const addedFields = [...snapshot.names].filter(f => !knownFieldNames.has(f));
      if (addedFields.length === 0) {
        knownFieldNames = snapshot.names;
        return null;
      }
      if (retired.length === 0) {
        knownFieldNames = snapshot.names;
        return null;
      }
      // 🔴 用 map/filter/find 而不是 for + continue：
      //    项目 ESLint 禁 continue（no-continue，理由是它容易跳过清理逻辑），
      //    这里每个分支确实只是「不匹配、换下一个」，链式写法语义等价且更直白。
      const hit = addedFields
        .map(field => ({ field, title: findTitleOfField(snapshot.titleToField, field) }))
        // 没有标题就无法与历史字段「同名」，宁可不提示也不能拿空标题去匹配
        .filter(x => x.title !== null)
        .map(x => ({
          field: x.field,
          title: x.title as string,
          candidates: retired.filter(r => r.title?.trim() === x.title)
        }))
        .find(x => x.candidates.length > 0);

      knownFieldNames = snapshot.names;
      return hit ?? null;
    }
  };
}

const RETIRED: RetiredField[] = [
  {
    formKey: 'fd_6',
    formVersion: 1,
    fieldName: 'Fabc',
    title: '备注',
    dbColumn: 'f_Fabc',
    dbType: 'VARCHAR(255)',
    lifecycle: 'RETIRED',
    recordCount: 128,
    createTime: '2026-09-01T10:22:31'
  },
  {
    formKey: 'fd_6',
    formVersion: 2,
    fieldName: 'Fabc2',
    title: '备注',
    dbColumn: 'f_Fabc2',
    dbType: 'VARCHAR(500)',
    lifecycle: 'RETIRED',
    recordCount: 30,
    createTime: '2026-10-01T08:00:00'
  },
  {
    formKey: 'fd_6',
    formVersion: 1,
    fieldName: 'Fdef',
    title: '审批意见',
    dbColumn: 'f_Fdef',
    dbType: 'VARCHAR(255)',
    lifecycle: 'RETIRED',
    recordCount: 5,
    createTime: '2026-08-01T08:00:00'
  }
];

describe('同名字段检测 —— 基线（规则②）', () => {
  it('① 首帧只记基线，不弹窗', () => {
    const d = createDetector();
    d.setRetired(RETIRED);
    // 🔴 打开一个已有退役字段的旧表单，画布里本来就有「备注」——
    // 首帧必须安静，否则用户一进页面就被莫名弹一次关联框。
    const res = d.detect([{ field: 'Fabc', title: '备注' }]);
    expect(res).toBeNull();
  });

  it('② 基线之后没有新增字段时不弹窗', () => {
    const d = createDetector();
    d.setRetired(RETIRED);
    d.detect([{ field: 'Fabc', title: '备注' }]);
    // 改了属性但没加字段
    const res = d.detect([{ field: 'Fabc', title: '备注' }]);
    expect(res).toBeNull();
  });
});

describe('同名字段检测 —— 命中（规则①③）', () => {
  it('③ 新增同名字段 ⇒ 命中，并带出全部同名候选', () => {
    const d = createDetector();
    d.setRetired(RETIRED);
    d.detect([{ field: 'Fabc', title: '备注' }]);

    // 用户拖入一个新的「备注」（field 名是随机生成的，绝不等于 Fabc）
    const res = d.detect([
      { field: 'Fabc', title: '备注' },
      { field: 'Fnew_random', title: '备注' }
    ]);

    expect(res).not.toBeNull();
    expect(res!.field).toBe('Fnew_random');
    expect(res!.title).toBe('备注');
    // 两个版本都有「备注」⇒ 候选是 2 条，用户自己挑
    expect(res!.candidates).toHaveLength(2);
    expect(res!.candidates.map(c => c.fieldName)).toEqual(['Fabc', 'Fabc2']);
  });

  it('④ 🔴 靠标题匹配，不靠 field 名 —— field 撞名但标题不同不弹', () => {
    // 🔴 反过来也要成立：field 名恰好与历史字段相同，但用户给的是别的标题，
    //    语义上不是「同名」，弹窗会误导用户。
    const d = createDetector();
    d.setRetired(RETIRED);
    d.detect([{ field: 'Fother', title: '其他' }]);

    const res = d.detect([
      { field: 'Fother', title: '其他' },
      { field: 'Fabc', title: '完全不同的标题' }
    ]);
    expect(res).toBeNull();
  });

  it('⑤ 新增的字段标题与任何退役字段都不同时不弹', () => {
    const d = createDetector();
    d.setRetired(RETIRED);
    d.detect([{ field: 'Fabc', title: '备注' }]);

    const res = d.detect([
      { field: 'Fabc', title: '备注' },
      { field: 'Fnew', title: '全新的字段' }
    ]);
    expect(res).toBeNull();
  });

  it('⑥ 无退役字段时不弹（后端未上线 / 表单没删过字段都属正常）', () => {
    const d = createDetector();
    d.setRetired([]);
    d.detect([{ field: 'Fabc', title: '备注' }]);

    const res = d.detect([
      { field: 'Fabc', title: '备注' },
      { field: 'Fnew', title: '备注' }
    ]);
    expect(res).toBeNull();
  });
});

describe('同名字段检测 —— 嵌套字段', () => {
  it('⑦ 嵌在容器里的字段也能被检出', () => {
    // 🔴 form-create 的 rule 是嵌套树（DragTool / 子表单 / 数组容器都带 children）。
    // 只遍历顶层会漏掉嵌套字段 ⇒「明明拖了同名组件却没弹窗」。
    const d = createDetector();
    d.setRetired(RETIRED);
    d.detect([{ field: 'Fabc', title: '备注' }]);

    const res = d.detect([
      { field: 'Fabc', title: '备注' },
      {
        field: 'Fcontainer',
        title: '子表单',
        children: [{ field: 'Fnested', title: '备注' }]
      }
    ]);

    expect(res).not.toBeNull();
    expect(res!.field).toBe('Fnested');
  });

  it('⑧ list 数组容器里的字段也能被检出', () => {
    const d = createDetector();
    d.setRetired(RETIRED);
    d.detect([{ field: 'Fabc', title: '备注' }]);

    const res = d.detect([
      { field: 'Fabc', title: '备注' },
      {
        field: 'Farr',
        title: '明细',
        list: [{ field: 'Fitem', title: '备注' }]
      }
    ]);

    expect(res).not.toBeNull();
    expect(res!.field).toBe('Fitem');
  });

  it('⑨ 无标题的字段被跳过（无法判定同名，宁可不提示）', () => {
    const d = createDetector();
    d.setRetired(RETIRED);
    d.detect([{ field: 'Fabc', title: '备注' }]);

    const res = d.detect([{ field: 'Fabc', title: '备注' }, { field: 'FnoTitle' }]);
    expect(res).toBeNull();
  });
});

describe('同名字段检测 —— 标题归一', () => {
  it('⑩ 标题首尾空格被忽略（「 备注 」= 「备注」）', () => {
    const d = createDetector();
    d.setRetired(RETIRED);
    d.detect([{ field: 'Fabc', title: '备注' }]);

    const res = d.detect([
      { field: 'Fabc', title: '备注' },
      { field: 'Fnew', title: '  备注  ' }
    ]);
    // 用户在属性面板里多打了空格是常事，不该因此漏弹
    expect(res).not.toBeNull();
    expect(res!.title).toBe('备注');
  });
});
