/**
 * 通用工具函数测试
 * 测试 src/utils/common.ts 中所有导出函数
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

// 导入真实实现（路径别名在 vitest.config.ts 中已配置）
import {
  arraysEqualSet,
  handleTree,
  humpToLine,
  isImage,
  isNotNull,
  isNull,
  toggleHtmlClass,
  transformRecordToNumberOption,
  transformRecordToOption,
  transformToURLSearchParams,
  translateOptions
} from '@/utils/common';

// Mock $t
vi.mock('@/locales', () => ({
  $t: vi.fn((key: string) => `translated:${key}`)
}));

// Mock AcceptType
vi.mock('@/enum/business', () => ({
  AcceptType: {
    Image: '.jpg,.jpeg,.png,.gif,.bmp,.webp',
    File: '.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.pdf,.zip,.rar,.7z'
  }
}));

describe('transformRecordToOption', () => {
  it('应将 record 转换为 {value, label} 数组', () => {
    const record = { status1: '正常', status2: '禁用' };
    const options = transformRecordToOption(record);
    expect(options).toHaveLength(2);
    expect(options[0]).toMatchObject({ value: 'status1', label: '正常' });
    expect(options[1]).toMatchObject({ value: 'status2', label: '禁用' });
  });

  it('应正确处理空对象', () => {
    const options = transformRecordToOption({});
    expect(options).toHaveLength(0);
  });

  it('应正确处理数值键', () => {
    const record = { '1': '选项一', '2': '选项二' } as Record<string, string>;
    const options = transformRecordToOption(record);
    expect(options).toHaveLength(2);
  });

  it('返回类型应为 CommonType.Option[]', () => {
    const record = { a: 'A', b: 'B' };
    const options = transformRecordToOption(record);
    options.forEach(opt => {
      expect(opt).toHaveProperty('value');
      expect(opt).toHaveProperty('label');
    });
  });
});

describe('transformRecordToNumberOption', () => {
  it('应将 record 转换为 {value, label} 数组（数字键）', () => {
    const record = { '100': '状态A', '200': '状态B' };
    const options = transformRecordToNumberOption(record);
    expect(options).toHaveLength(2);
    expect(options[0]).toMatchObject({ value: '100', label: '状态A' });
  });

  it('应正确处理空对象', () => {
    const options = transformRecordToNumberOption({});
    expect(options).toHaveLength(0);
  });

  it('返回类型应为 CommonType.Option<keyof T>[]', () => {
    const record = { x: 'X' };
    const options = transformRecordToNumberOption(record);
    options.forEach(opt => {
      expect(opt).toHaveProperty('value');
      expect(opt).toHaveProperty('label');
    });
  });
});

describe('translateOptions', () => {
  it('应翻译每个选项的 label', async () => {
    const { $t } = await import('@/locales');
    const options = [
      { value: 'a', label: 'key.a' as App.I18n.I18nKey },
      { value: 'b', label: 'key.b' as App.I18n.I18nKey }
    ];
    const result = translateOptions(options);
    expect(result[0].label).toBe('translated:key.a');
    expect(result[1].label).toBe('translated:key.b');
  });

  it('应保留 value 不变', () => {
    const options = [{ value: 'test', label: 'key.test' as App.I18n.I18nKey }];
    const result = translateOptions(options);
    expect(result[0].value).toBe('test');
  });

  it('应正确处理空数组', () => {
    const result = translateOptions([]);
    expect(result).toHaveLength(0);
  });

  it('应返回新的数组实例（不修改原数组）', () => {
    const options = [{ value: 'a', label: 'k' as App.I18n.I18nKey }];
    const result = translateOptions(options);
    expect(result).not.toBe(options);
  });
});

describe('toggleHtmlClass', () => {
  beforeEach(() => {
    document.documentElement.className = '';
  });

  it('add 应添加指定的 class', () => {
    const { add } = toggleHtmlClass('dark-mode');
    add();
    expect(document.documentElement.classList.contains('dark-mode')).toBe(true);
  });

  it('remove 应移除指定的 class', () => {
    document.documentElement.classList.add('dark-mode');
    const { remove } = toggleHtmlClass('dark-mode');
    remove();
    expect(document.documentElement.classList.contains('dark-mode')).toBe(false);
  });

  it('add/remove 应相互独立', () => {
    const { add, remove } = toggleHtmlClass('test-class');
    add();
    expect(document.documentElement.classList.contains('test-class')).toBe(true);
    remove();
    expect(document.documentElement.classList.contains('test-class')).toBe(false);
  });

  it('add 多次应只添加一次', () => {
    const { add } = toggleHtmlClass('dup');
    add();
    add();
    expect(document.documentElement.classList.contains('dup')).toBe(true);
    const classes = document.documentElement.className.split(' ');
    expect(classes.filter(c => c === 'dup').length).toBe(1);
  });
});

describe('humpToLine', () => {
  it('应将驼峰转为短横线命名', () => {
    expect(humpToLine('userName')).toBe('user-name');
    expect(humpToLine('httpRequest')).toBe('http-request');
    expect(humpToLine('myTestFunction')).toBe('my-test-function');
  });

  it('首字母大写时应去除前导分隔符', () => {
    expect(humpToLine('UserName')).toBe('user-name');
    expect(humpToLine('HTTPRequest')).toBe('h-t-t-p-request');
    expect(humpToLine('SystemConfig')).toBe('system-config');
  });

  it('应支持自定义分隔符', () => {
    expect(humpToLine('userName', '_')).toBe('user_name');
    expect(humpToLine('UserName', '_')).toBe('user_name');
    expect(humpToLine('userName', '.')).toBe('user.name');
  });

  it('无驼峰时应保持不变', () => {
    expect(humpToLine('user-name')).toBe('user-name');
    expect(humpToLine('user_name')).toBe('user_name');
  });

  it('空字符串应返回空', () => {
    expect(humpToLine('')).toBe('');
  });

  it('全是小写时应保持不变', () => {
    expect(humpToLine('username')).toBe('username');
  });
});

describe('isNotNull', () => {
  it('应返回 false 对于 null', () => {
    expect(isNotNull(null)).toBe(false);
  });

  it('应返回 false 对于 undefined', () => {
    expect(isNotNull(undefined)).toBe(false);
  });

  it('应返回 false 对于空字符串', () => {
    expect(isNotNull('')).toBe(false);
  });

  it('应返回 true 对于非空字符串', () => {
    expect(isNotNull(' ')).toBe(true);
    expect(isNotNull('test')).toBe(true);
  });

  it('应返回 true 对于数字 0', () => {
    expect(isNotNull(0)).toBe(true);
  });

  it('应返回 true 对于 false', () => {
    expect(isNotNull(false)).toBe(true);
  });

  it('应返回 true 对于空对象', () => {
    expect(isNotNull({})).toBe(true);
  });

  it('应返回 true 对于空数组', () => {
    expect(isNotNull([])).toBe(true);
  });
});

describe('isNull', () => {
  it('应返回 true 对于 null', () => {
    expect(isNull(null)).toBe(true);
  });

  it('应返回 true 对于 undefined', () => {
    expect(isNull(undefined)).toBe(true);
  });

  it('应返回 true 对于空字符串', () => {
    expect(isNull('')).toBe(true);
  });

  it('应返回 false 对于非空字符串', () => {
    expect(isNull(' ')).toBe(false);
    expect(isNull('test')).toBe(false);
  });

  it('应返回 false 对于数字 0', () => {
    expect(isNull(0)).toBe(false);
  });

  it('应返回 false 对于 false', () => {
    expect(isNull(false)).toBe(false);
  });

  it('应返回 false 对于空对象', () => {
    expect(isNull({})).toBe(false);
  });
});

describe('isImage', () => {
  it('应正确判断图片类型', () => {
    expect(isImage('.jpg')).toBe(true);
    expect(isImage('.jpeg')).toBe(true);
    expect(isImage('.png')).toBe(true);
    expect(isImage('.gif')).toBe(true);
    expect(isImage('.bmp')).toBe(true);
    expect(isImage('.webp')).toBe(true);
  });

  it('应正确判断非图片类型', () => {
    expect(isImage('.pdf')).toBe(false);
    expect(isImage('.doc')).toBe(false);
    expect(isImage('.txt')).toBe(false);
    expect(isImage('.exe')).toBe(false);
    expect(isImage('.xls')).toBe(false);
    expect(isImage('.zip')).toBe(false);
  });

  it('应忽略大小写', () => {
    expect(isImage('.JPG')).toBe(true);
    expect(isImage('.PNG')).toBe(true);
    expect(isImage('.JPEG')).toBe(true);
    expect(isImage('.WebP')).toBe(true);
    expect(isImage('.GIF')).toBe(true);
  });

  it('不带点的扩展名应返回 false', () => {
    // AcceptType.Image = ".jpg,.jpeg,.png,..." - 分割后值带点
    expect(isImage('jpg')).toBe(false);
    expect(isImage('png')).toBe(false);
    expect(isImage('pdf')).toBe(false);
  });
});

describe('handleTree', () => {
  it('空数组应返回空树和空平面数据', () => {
    const result = handleTree([]);
    expect(result.tree).toHaveLength(0);
    expect(result.flatData).toHaveLength(0);
  });

  it('单节点父ID为0应作为根节点', () => {
    const data = [{ id: 1, parentId: 0, name: 'root' }];
    const { tree } = handleTree(data);
    expect(tree).toHaveLength(1);
  });

  it('应正确构建多级树形结构', () => {
    const data = [
      { id: 1, parentId: 0, name: 'root' },
      { id: 2, parentId: 1, name: 'child1' },
      { id: 3, parentId: 1, name: 'child2' },
      { id: 4, parentId: 2, name: 'grandchild' }
    ];
    const { tree } = handleTree(data);
    expect(tree).toHaveLength(1);
    expect(tree[0].children).toHaveLength(2);
    expect((tree[0].children as any[])[0].children).toHaveLength(1);
  });

  it('无父节点的项应作为根节点', () => {
    const data = [
      { id: 1, parentId: 999, name: 'orphan' },
      { id: 2, parentId: 1, name: 'child' }
    ];
    const { tree } = handleTree(data);
    expect(tree).toHaveLength(1);
    expect((tree[0] as any).id).toBe(1);
  });

  it('应使用自定义字段名', () => {
    const data = [
      { key: 1, pKey: 0, label: 'root' },
      { key: 2, pKey: 1, label: 'child' }
    ];
    const { tree } = handleTree(data, {
      idField: 'key',
      parentIdField: 'pKey',
      childrenField: 'subs'
    });
    expect(tree).toHaveLength(1);
    expect((tree[0] as any).subs).toHaveLength(1);
  });

  it('filterFn 应过滤平面数据', () => {
    const data = [
      { id: 1, parentId: 0, name: 'visible' },
      { id: 2, parentId: 0, name: 'hidden' }
    ];
    const { tree, flatData } = handleTree(data, {
      filterFn: (item: any) => item.name !== 'hidden'
    });
    expect(flatData).toHaveLength(1);
    expect(tree).toHaveLength(1);
  });

  it('无子节点应设置 children 为 undefined', () => {
    const data = [{ id: 1, parentId: 0, name: 'leaf' }];
    const { tree } = handleTree(data);
    expect((tree[0] as any).children).toBeUndefined();
  });

  it('flatData 应返回过滤后的数据', () => {
    const data = [
      { id: 1, parentId: 0, name: 'a' },
      { id: 2, parentId: 0, name: 'b' }
    ];
    const { flatData } = handleTree(data);
    expect(flatData).toHaveLength(2);
  });

  it('多个根节点应全部返回', () => {
    const data = [
      { id: 1, parentId: 999, name: 'root1' },
      { id: 2, parentId: 999, name: 'root2' }
    ];
    const { tree } = handleTree(data);
    expect(tree).toHaveLength(2);
  });
});

describe('transformToURLSearchParams', () => {
  it('应将简单对象转为 URLSearchParams', () => {
    const obj = { name: 'test', age: '20' };
    const params = transformToURLSearchParams(obj);
    expect(params.get('name')).toBe('test');
    expect(params.get('age')).toBe('20');
  });

  it('应正确排除指定键', () => {
    const obj = { name: 'test', token: 'abc', secret: 'xyz' };
    const params = transformToURLSearchParams(obj, ['token', 'secret']);
    expect(params.get('name')).toBe('test');
    expect(params.get('token')).toBeNull();
    expect(params.get('secret')).toBeNull();
  });

  it('应正确处理嵌套对象', () => {
    const obj = { user: { name: 'test', age: '20' } };
    const params = transformToURLSearchParams(obj);
    expect(params.get('user[name]')).toBe('test');
    expect(params.get('user[age]')).toBe('20');
  });

  it('深层嵌套应正确处理', () => {
    // 递归展开：outer -> inner -> value
    // 最深层 { value: 'deep' } 中 value 是字符串 → append('value', 'deep')
    // 倒数第二层 inner 是对象 → 递归 → append(`inner[value]`, 'deep')
    // 第一层 outer 是对象 → append(`outer[inner[value]]`, 'deep')
    const obj = { outer: { inner: { value: 'deep' } } };
    const params = transformToURLSearchParams(obj);
    expect(params.get('outer[inner[value]]')).toBe('deep');
  });

  it('空字符串应被跳过', () => {
    const obj = { name: '', age: '20' };
    const params = transformToURLSearchParams(obj);
    expect(params.get('name')).toBeNull();
    expect(params.get('age')).toBe('20');
  });

  it('null 应被跳过', () => {
    const obj = { name: null, age: '20' };
    const params = transformToURLSearchParams(obj);
    expect(params.get('name')).toBeNull();
    expect(params.get('age')).toBe('20');
  });

  it('undefined 应被跳过', () => {
    const obj = { name: undefined, age: '20' };
    const params = transformToURLSearchParams(obj);
    expect(params.get('name')).toBeNull();
    expect(params.get('age')).toBe('20');
  });

  it('空对象应返回空的 URLSearchParams', () => {
    const params = transformToURLSearchParams({});
    expect(params.toString()).toBe('');
  });

  it('空字符串值应被排除', () => {
    const params = transformToURLSearchParams({ a: '', b: 'b' });
    expect(params.toString()).toBe('b=b');
  });

  it('排除键在空数组时应正常处理', () => {
    const obj = { name: 'test' };
    const params = transformToURLSearchParams(obj, []);
    expect(params.get('name')).toBe('test');
  });

  it('深层嵌套应正确处理', () => {
    // 递归展开 4 层：a -> b -> c -> d
    // 最深层 { d: 'value' }: d 是字符串 → append('d', 'value')
    // c 层: c 是对象 → 递归 → append(`c[d]`, 'value')
    // b 层: b 是对象 → 递归 → append(`b[c[d]]`, 'value')
    // a 层: a 是对象 → 递归 → append(`a[b[c[d]]]`, 'value')
    const obj = { a: { b: { c: { d: 'value' } } } };
    const params = transformToURLSearchParams(obj);
    expect(params.get('a[b[c[d]]]')).toBe('value');
  });
});

describe('arraysEqualSet', () => {
  it('应正确判断相同数组（顺序相同）', () => {
    expect(arraysEqualSet([1, 2, 3], [1, 2, 3])).toBe(true);
  });

  it('应正确判断相同数组（顺序不同）', () => {
    expect(arraysEqualSet([1, 3, 2], [1, 2, 3])).toBe(true);
    expect(arraysEqualSet(['c', 'a', 'b'], ['a', 'b', 'c'])).toBe(true);
  });

  it('长度不同应返回 false', () => {
    expect(arraysEqualSet([1, 2], [1, 2, 3])).toBe(false);
    expect(arraysEqualSet([1, 2, 3], [1, 2])).toBe(false);
  });

  it('有重复元素的数组应返回 false（因为 Set 去除重复后长度变化）', () => {
    // [1, 1, 2] 的 Set 长度为 2，但数组长度为 3，条件不满足
    expect(arraysEqualSet([1, 1, 2], [1, 2, 2])).toBe(false);
  });

  it('两个都有重复但集合相等时(Set size != length)应返回 false', () => {
    // arraysEqualSet 要求两个数组都无重复(Set size == length)，否则返回 false
    // [1, 2, 2] 的 Set size = 2，数组 length = 3，不相等 → false
    expect(arraysEqualSet([1, 2, 2], [1, 1, 2])).toBe(false);
  });

  it('两个都无重复但集合相等时应返回 true', () => {
    // [1, 2, 3] 和 [3, 1, 2] → Set size = 3 = length，都无重复 → 比较排序后相等
    expect(arraysEqualSet([1, 2, 3], [3, 1, 2])).toBe(true);
  });

  it('应正确处理空数组', () => {
    expect(arraysEqualSet([], [])).toBe(true);
    expect(arraysEqualSet([1], [])).toBe(false);
    expect(arraysEqualSet([], [1])).toBe(false);
  });

  it('应正确处理单元素数组', () => {
    expect(arraysEqualSet([1], [1])).toBe(true);
    expect(arraysEqualSet([1], [2])).toBe(false);
  });

  it('应正确处理字符串数组', () => {
    expect(arraysEqualSet(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(arraysEqualSet(['a', 'b'], ['a', 'c'])).toBe(false);
  });

  it('混合类型应按字符串比较', () => {
    expect(arraysEqualSet([1, '2'], ['2', 1])).toBe(true);
  });
});
