/**
 * 图标单字段编解码（菜单 sys_menu 与应用分类 sys_app_classify 共用）
 *
 * 这张表就是「一个 varchar 列装三种来源图标」的全部契约：
 *   · 编码规则必须与 SmartIcon.vue 的解析一一对应，改一边必须改另一边；
 *   · parse → stringify → parse 往返要稳定，否则表单每保存一次图标就变一次形；
 *   · 「未配置」只有空串这一种表示，工作台据此决定图标位要不要留。
 * 历史坑（20261028）：颜色自带前导 '#'，`name#color` 落库是 `mdi:home##FF0000`，
 * 早先用 split('#') 取第二段会把颜色切成空串，自定义颜色永远丢失。
 */
import { describe, expect, it } from 'vitest';
import { iconConfigToString, parseIconValue } from '@/components/business/menu-icon-uploader/icon-value';

describe('parseIconValue：库/接口值 → MenuIconUploader 表单值', () => {
  it('三种来源各自解析', () => {
    // 在线图标：图标名 + 颜色
    expect(parseIconValue('iconify://mdi:home')).toEqual({
      type: 'iconify',
      iconifyName: 'mdi:home',
      color: '#333333'
    });
    // 双井号（颜色自带 '#'）只按第一个 '#' 切，颜色不能切成空串
    expect(parseIconValue('iconify://mdi:home##FF0000')).toEqual({
      type: 'iconify',
      iconifyName: 'mdi:home',
      color: '#FF0000'
    });
    // 图标库：前缀后整段是图片路径
    expect(parseIconValue('library:///upload/2026/11/05/a.png')).toEqual({
      type: 'library',
      url: '/upload/2026/11/05/a.png'
    });
    // 本地上传：裸路径原样透传，由 MenuIconUploader 内部识别成 upload
    expect(parseIconValue('/upload/2026/11/05/a.png')).toBe('/upload/2026/11/05/a.png');
  });

  it('空值统一得到空串（未配置图标）', () => {
    expect(parseIconValue('')).toBe('');
    expect(parseIconValue(undefined)).toBe('');
    expect(parseIconValue(null)).toBe('');
  });

  it('兼容历史写法：不带前导 # 的十六进制补全，rgba() 原样保留', () => {
    expect(parseIconValue('iconify://mdi:home#FF0000')).toEqual({
      type: 'iconify',
      iconifyName: 'mdi:home',
      color: '#FF0000'
    });
    // NColorPicker 开 alpha 后是 rgba(...)，含 '(' 不含字母 a~f 之外的结构，绝不能拼成 '#rgba(...)'
    expect(parseIconValue('iconify://mdi:home#rgba(0, 122, 255, 0.6)')).toEqual({
      type: 'iconify',
      iconifyName: 'mdi:home',
      color: 'rgba(0, 122, 255, 0.6)'
    });
    // 8 位带 alpha 的十六进制同理
    expect(parseIconValue('iconify://mdi:home#FF000080')).toEqual({
      type: 'iconify',
      iconifyName: 'mdi:home',
      color: '#FF000080'
    });
  });
});

describe('iconConfigToString：表单值 → 库/接口值', () => {
  it('三种来源各自的编码', () => {
    expect(iconConfigToString({ type: 'upload', url: '/upload/a.png' })).toBe('/upload/a.png');
    expect(iconConfigToString({ type: 'library', url: '/upload/a.png' })).toBe('library:///upload/a.png');
    // 落库是两个井号：分隔符 '#' + 颜色自带的 '#'，parseIconValue 正是按「第一个 '#'」切才认得这个形态
    expect(iconConfigToString({ type: 'iconify', iconifyName: 'mdi:home', color: '#FF0000' })).toBe(
      'iconify://mdi:home##FF0000'
    );
    // 颜色不带 '#'（rgba(...) 之外的写法）就只有一个井号
    expect(iconConfigToString({ type: 'iconify', iconifyName: 'mdi:home', color: 'rgba(0, 122, 255, 0.6)' })).toBe(
      'iconify://mdi:home#rgba(0, 122, 255, 0.6)'
    );
  });

  it('没选图标（空对象/空串/null）一律收敛成空串', () => {
    expect(iconConfigToString({ type: 'upload' })).toBe('');
    expect(iconConfigToString({ type: 'library' })).toBe('');
    expect(iconConfigToString({ type: 'iconify' })).toBe('');
    expect(iconConfigToString('')).toBe('');
    expect(iconConfigToString(undefined)).toBe('');
    expect(iconConfigToString(null)).toBe('');
  });

  it('往返稳定：表单值 → 字符串 → 表单值 不变形', () => {
    for (const value of [
      '/upload/2026/11/05/a.png',
      'library:///upload/2026/11/05/a.png',
      'iconify://mdi:home#rgba(0, 122, 255, 0.6)'
    ]) {
      expect(iconConfigToString(parseIconValue(value))).toBe(value);
    }
  });
});
