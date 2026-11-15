import { describe, expect, it } from 'vitest';
import {
  fnToCode,
  parseAvueOption,
  runtimeColumnToEditor,
  runtimeGlobalsToEditor,
  stringifyAvueOption
} from './avueOption';
import { compileStrict } from './safeEvaluator';

describe('avueOption 可逆序列化', () => {
  it('stringify 保留函数、parse 还原函数，往返后调用结果一致', () => {
    const formatter = (row: any) => `${row.name}-fmt`;
    const option = {
      rowClassName() {
        return 'row-even';
      },
      column: [{ prop: 'name', formatter }]
    };
    const json = stringifyAvueOption(option);
    // 函数必须出现在 JSON 字符串中（旧 JSON.stringify 会静默丢弃）
    expect(json).toContain('row-even');
    expect(json).toContain('row.name');
    const restored = parseAvueOption(json);
    expect(typeof restored.rowClassName).toBe('function');
    expect(restored.rowClassName()).toBe('row-even');
    expect(typeof restored.column[0].formatter).toBe('function');
    expect(restored.column[0].formatter({ name: '张三' })).toBe('张三-fmt');
  });

  it('纯 JSON 数据（无函数标记）原样兼容，不误伤', () => {
    const json = JSON.stringify({
      size: 'default',
      column: [{ prop: 'name', dicData: [{ label: 'a', value: '1' }] }]
    });
    const parsed = parseAvueOption(json);
    expect(parsed.size).toBe('default');
    expect(parsed.column[0].dicData[0].label).toBe('a');
    expect(typeof parsed.column[0].formatter).toBe('undefined');
  });

  // 20261003-chenweihua：数据库 avue_config 中真实存在的旧格式配置（config_name='正式'），
  // 无函数标记。旧版 applyOptionToConfig 会把 dicData 数组塞回字符串字段导致 [object Object]；
  // 修复后回填为文本/rulesCode，可继续编辑、再次保存。
  it('真实历史配置回填为编辑器可编辑结构（P0-2 回归）', () => {
    const raw =
      '{"size":"default","stripe":true,"border":true,"calcHeight":300,"index":true,"filterBtn":false,"gridBtn":true,' +
      '"column":[{"label":"用户名","prop":"name","search":true,"rules":[{"required":true,"message":"请输入用户名","trigger":"blur"}]},' +
      '{"label":"账号","prop":"account","search":true,"rules":[{"required":true,"message":"请输入账号","trigger":"blur"}]},' +
      '{"label":"角色","prop":"role","type":"select","search":true,"dicData":[{"label":"管理员","value":"admin"},{"label":"普通用户","value":"user"}]},' +
      '{"label":"状态","prop":"status","type":"select","search":true,"dicData":[{"label":"启用","value":"0"},{"label":"禁用","value":"1"}]},' +
      '{"label":"创建时间","prop":"createTime","type":"datetime","width":"180","addDisplay":false,"editDisplay":false}]}';
    const opt = parseAvueOption(raw);
    expect(opt.column.length).toBe(5);
    const nameCol = runtimeColumnToEditor(opt.column[0]);
    expect(nameCol.rulesCode).toContain('请输入用户名');
    expect(nameCol.rules).toBeUndefined();
    const roleCol = runtimeColumnToEditor(opt.column[2]);
    expect(roleCol.dicData).toBe('管理员,admin\n普通用户,user');
    const g: Record<string, any> = {
      size: '',
      stripe: false,
      border: false,
      calcHeight: 0,
      index: false,
      filterBtn: true,
      gridBtn: true
    };
    runtimeGlobalsToEditor(opt, g);
    expect(g.size).toBe('default');
    expect(g.calcHeight).toBe(300);
    expect(g.column).toBeUndefined();
  });

  it('fnToCode 提取函数体，不含 function 声明与花括号', () => {
    const fn = (row: any) => (row.id > 0 ? 'high' : 'low');
    const code = fnToCode(fn);
    expect(code).toContain('high');
    expect(code).toContain('low');
    expect(code).not.toContain('function');
    expect(code).not.toContain('{');
  });

  it('runtimeColumnToEditor 逆向转换数组/对象字段', () => {
    const col = {
      prop: 'role',
      dicData: [
        { label: '管理员', value: 'admin' },
        { label: '用户', value: 'user' }
      ],
      data: { token: 'x' },
      bind: { clearable: true },
      props: { label: 'name', value: 'id' },
      headers: { 'X-Auth': '1' }
    };
    const editor = runtimeColumnToEditor(col);
    expect(editor.dicData).toBe('管理员,admin\n用户,user');
    expect(editor.uploadData).toBe('{"token":"x"}');
    expect(editor.bind).toBe('{"clearable":true}');
    expect(editor.props).toBe('{"label":"name","value":"id"}');
    expect(editor.headers).toBe('{"X-Auth":"1"}');
    expect(editor.data).toBeUndefined();
  });

  it('runtimeColumnToEditor 从保存的数据还原 rulesCode', () => {
    const col = {
      prop: 'name',
      rules: [{ required: true, message: '请输入name', trigger: 'blur' }]
    };
    const editor = runtimeColumnToEditor(col);
    expect(editor.rulesCode).toContain('required');
    expect(editor.rules).toBeUndefined();
  });

  it('runtimeGlobalsToEditor 还原复合键与函数字段', () => {
    const opt = {
      defaultSort: { prop: 'createTime', order: 'descending' },
      treeProps: { children: 'kids', hasChildren: 'hasKids' },
      canvasOption: { text: '水印', opacity: 0.3 },
      dicData: [{ label: '管理员', value: 'admin' }],
      rowClassName() {
        return 'row-even';
      }
    };
    const g: Record<string, any> = {};
    runtimeGlobalsToEditor(opt, g);
    expect(g.defaultSortProp).toBe('createTime');
    expect(g.defaultSortOrder).toBe('descending');
    expect(g.treePropsChildren).toBe('kids');
    expect(g.treePropsHasChildren).toBe('hasKids');
    expect(g.canvasText).toBe('水印');
    expect(g.canvasOpacity).toBe(0.3);
    expect(g.globalDicData).toBe('[{"label":"管理员","value":"admin"}]');
    expect(g.rowClassNameCode).toContain('row-even');
  });

  // 20261114-chenweihua：配置器 P0 回归。makeFn/reviveFn 走受限引擎，拿到的是解释器闭包，
  // 裸 toString() 会把 "(...args) => restricted(...args)" 这层壳存进 option_json——
  // 重载时既编译不回来（壳里有 try/catch，引擎不支持），回填编辑器的代码框也是壳。
  it('受限引擎编译的函数经序列化往返后仍可调用，且存的是用户代码', () => {
    const formatter = compileStrict('return row.name + "-" + row.id;', ['row'], '测试格式化');
    expect(formatter?.({ name: '张三', id: 7 })).toBe('张三-7');

    const json = stringifyAvueOption({ column: [{ prop: 'name', formatter }] });
    expect(json).toContain('row.name');
    expect(json).not.toContain('restricted(');

    const restored = parseAvueOption(json);
    expect(typeof restored.column[0].formatter).toBe('function');
    expect(restored.column[0].formatter({ name: '张三', id: 7 })).toBe('张三-7');
    // 回填配置器编辑器时取的代码也必须是用户原文，不能是解释器外壳
    expect(fnToCode(restored.column[0].formatter)).toContain('row.name');
  });
});
