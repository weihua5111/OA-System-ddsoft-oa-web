/**
 * 专属字段缺省、钳制，以及多边形/星形/线段的几何。
 * 20260920-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { commentClipPath, ellipsePath, lineDraw, penSamplePoints, polygonPath, starPath } from './geom';
import {
  CONTROL_SIZE,
  IMAGE_SLIDE_MAX,
  SWITCH_SIZE,
  ancestorClipPath,
  avatarStatusColor,
  badgeCountText,
  badgeDatasetPatch,
  buttonToneChrome,
  clampImageSourcesWrite,
  clampOptionsWrite,
  clampStringListWrite,
  clampTagItemsWrite,
  coerceBadgeCount,
  coerceBadgeText,
  hidesFill,
  hidesRadius,
  parentClipsChildren,
  pickJsonPath,
  progressBarColor,
  readAvatarStatus,
  readAvatarText,
  readBadgeApiMethod,
  readBadgeCount,
  readBadgeDataKind,
  readBadgeOverflow,
  readBadgeVariant,
  readButtonIcon,
  readButtonTone,
  readCarouselActive,
  readCarouselInterval,
  readControlSize,
  readDash,
  readDividerText,
  readFieldPath,
  readFormStatus,
  readFrameClip,
  readHttpUrl,
  readImageFit,
  readImageSources,
  readImageSrc,
  readInnerRatio,
  readLineCap,
  readListActive,
  readModalTitle,
  readOptions,
  readPoints,
  readProgressValue,
  readScrollOverflow,
  readSelectIndex,
  readShapeStar,
  readShowInfo,
  readSides,
  readSqlDatasetId,
  readStringList,
  readSwitchSize,
  readTabsVariant,
  readTagActive,
  readTagItems,
  readTagMode,
  selectDisplayText,
  styleMatchesTone
} from './read';

describe('read', () => {
  it('边数和角数缺省 5，越界钳制', () => {
    expect(readSides(undefined)).toBe(5);
    expect(readSides(2)).toBe(3);
    expect(readSides(20)).toBe(12);
    expect(readPoints('4')).toBe(4);
  });

  it('内径比缺省 0.4，钳在 0.1 到 0.9', () => {
    expect(readInnerRatio(undefined)).toBe(0.4);
    expect(readInnerRatio(0)).toBe(0.1);
    expect(readInnerRatio(2)).toBe(0.9);
  });

  it('线型和端点非法时回默认', () => {
    expect(readDash('nope')).toBe('solid');
    expect(readDash('dashed')).toBe('dashed');
    expect(readLineCap('arrow', 'none')).toBe('arrow');
    expect(readLineCap('bar', 'none')).toBe('none');
    expect(readLineCap(undefined, 'arrow')).toBe('arrow');
  });

  it('分割线文字超 200 字截断，非字符串当空', () => {
    expect(readDividerText(1)).toBe('');
    expect(readDividerText('a'.repeat(201)).length).toBe(200);
  });

  it('旧星形两个字段都没有时保持旧算法', () => {
    expect(readShapeStar(undefined).legacy).toBe(true);
    expect(readShapeStar({}).legacy).toBe(true);
    expect(readShapeStar({ points: 6 }).legacy).toBe(false);
    expect(readShapeStar({ points: 6 }).innerRatio).toBe(0.4);
  });

  it('直线和文本隐藏填充，椭圆隐藏圆角，圆角矩形保留圆角', () => {
    expect(hidesFill('line')).toBe(true);
    expect(hidesFill('text')).toBe(true);
    expect(hidesFill('switch')).toBe(true);
    expect(hidesFill('rect')).toBe(false);
    expect(hidesRadius('ellipse')).toBe(true);
    expect(hidesRadius('shapeStar')).toBe(true);
    expect(hidesRadius('shapeRound')).toBe(false);
    expect(hidesRadius('rect')).toBe(false);
  });

  it('进度值钳 0–100，状态色覆盖自定义色', () => {
    expect(readProgressValue(undefined)).toBe(60);
    expect(readProgressValue(-3)).toBe(0);
    expect(readProgressValue(140)).toBe(100);
    expect(progressBarColor('exception', '#2563eb')).toBe('#dc2626');
    expect(progressBarColor('normal', '#111')).toBe('#111');
    expect(readShowInfo(undefined)).toBe(true);
    expect(readShowInfo(false)).toBe(false);
  });

  it('尺寸档与表单状态缺省', () => {
    expect(readControlSize(undefined)).toBe('md');
    expect(readControlSize('lg')).toBe('lg');
    expect(readSwitchSize('sm')).toBe('sm');
    expect(CONTROL_SIZE.md.height).toBe(32);
    expect(SWITCH_SIZE.sm.width).toBe(Math.round(18 * 1.8));
    expect(readFormStatus('error')).toBe('error');
    expect(readFormStatus('warn')).toBe('default');
  });

  it('下拉选项最多 20，第 21 项写入拒绝，index 越界钳制', () => {
    expect(readOptions(undefined)).toEqual(['选项一', '选项二']);
    expect(clampOptionsWrite(Array.from({ length: 21 }, (_, i) => `a${i}`))).toBeNull();
    expect(clampOptionsWrite(['一', '二'])).toEqual(['一', '二']);
    expect(readSelectIndex(9, 2)).toBe(1);
    expect(readSelectIndex(-1, 2)).toBe(-1);
    expect(selectDisplayText([], 0, '请选择').placeholder).toBe(true);
    expect(selectDisplayText(['甲'], 0, '请选择').text).toBe('甲');
  });

  it('图片只接受 http(s)，头像文字最多两字，状态色固定', () => {
    expect(readHttpUrl('https://a.com/x.png')).toBe('https://a.com/x.png');
    expect(readHttpUrl('data:image/png;base64,xx')).toBe('');
    expect(readHttpUrl('ftp://a')).toBe('');
    expect(readImageFit('contain')).toBe('contain');
    expect(readImageFit('nope')).toBe('cover');
    expect(readAvatarText('张三李')).toBe('张三');
    expect(readAvatarText('')).toBe('用');
    expect(readAvatarStatus('online')).toBe('online');
    expect(readAvatarStatus('x')).toBe('none');
    expect(avatarStatusColor('busy')).toBe('#d97706');
  });

  it('图片组件支持 http 与 data:image，多图与轮播字段钳制', () => {
    const data = 'data:image/png;base64,abc';
    expect(readImageSrc('https://a.com/x.png')).toBe('https://a.com/x.png');
    expect(readImageSrc(data)).toBe(data);
    expect(readImageSrc('data:text/plain;base64,xx')).toBe('');
    expect(readImageSources({ src: 'https://a.com/1.png' })).toEqual(['https://a.com/1.png']);
    expect(readImageSources({ sources: ['https://a.com/1.png', data] })).toEqual(['https://a.com/1.png', data]);
    expect(clampImageSourcesWrite(Array.from({ length: IMAGE_SLIDE_MAX + 1 }, () => 'https://a.com/x.png'))).toBeNull();
    expect(clampImageSourcesWrite(['https://a.com/a.png', 'bad'])).toEqual(['https://a.com/a.png']);
    expect(readCarouselInterval(500)).toBe(1000);
    expect(readCarouselInterval(12000)).toBe(10000);
    expect(readCarouselActive(9, 3)).toBe(2);
    expect(readCarouselActive(-1, 3)).toBe(0);
  });

  it('布局：裁切/溢出/页签列表与 clip-path', () => {
    expect(readFrameClip(undefined)).toBe(true);
    expect(readFrameClip(false)).toBe(false);
    expect(readScrollOverflow(undefined)).toBe('visible');
    expect(readScrollOverflow('scroll')).toBe('scroll');
    expect(parentClipsChildren('frame', { clip: true })).toBe(true);
    expect(parentClipsChildren('frame', { clip: false })).toBe(false);
    expect(parentClipsChildren('scroll', { overflow: 'visible' })).toBe(false);
    expect(parentClipsChildren('scroll', { overflow: 'scroll' })).toBe(true);
    expect(readStringList(undefined, ['a', 'b'])).toEqual(['a', 'b']);
    expect(clampStringListWrite([])).toBeNull();
    expect(clampStringListWrite(['一', '二'])).toEqual(['一', '二']);
    expect(readListActive(9, 3)).toBe(2);
    expect(readTabsVariant('card')).toBe('card');
    expect(readTabsVariant('x')).toBe('line');
    expect(readModalTitle(undefined)).toBe('弹窗标题');
    expect(
      ancestorClipPath({ left: 0, top: 0, width: 200, height: 200 }, [{ left: 50, top: 50, width: 100, height: 100 }])
    ).toBe('inset(50px 50px 50px 50px)');
    expect(
      ancestorClipPath({ left: 10, top: 10, width: 20, height: 20 }, [{ left: 0, top: 0, width: 100, height: 100 }])
    ).toBe('');
  });

  it('按钮 tone 非法回主要，清单外图标当无', () => {
    expect(readButtonTone(undefined)).toBe('primary');
    expect(readButtonTone('danger')).toBe('danger');
    expect(readButtonTone('x')).toBe('primary');
    expect(readButtonIcon('')).toBe('');
    expect(readButtonIcon('smile')).toBe('smile');
    expect(readButtonIcon('nope')).toBe('');
    expect(buttonToneChrome('danger').fill?.color).toBe('#dc2626');
    expect(styleMatchesTone({ fill: { type: 'solid', color: '#2563eb' }, color: '#ffffff' }, 'primary')).toBe(true);
    expect(styleMatchesTone({ fill: { type: 'solid', color: '#16a34a' }, color: '#ffffff' }, 'primary')).toBe(false);
  });

  it('徽章数字钳制，0 不画，超出溢出画加号', () => {
    expect(readBadgeVariant('dot')).toBe('dot');
    expect(readBadgeVariant('x')).toBe('text');
    expect(readBadgeCount(-1)).toBe(0);
    expect(readBadgeCount(10000)).toBe(9999);
    expect(readBadgeOverflow(0)).toBe(1);
    expect(badgeCountText(0, 99)).toBe('');
    expect(badgeCountText(1, 99)).toBe('1');
    expect(badgeCountText(100, 99)).toBe('99+');
  });

  it('徽章数据源：接口路径与 SQL 数据集 id 校验', () => {
    expect(readBadgeDataKind('api')).toBe('api');
    expect(readBadgeDataKind('sql')).toBe('sql');
    expect(readBadgeDataKind('x')).toBe('manual');
    expect(readBadgeApiMethod('POST')).toBe('POST');
    expect(readBadgeApiMethod('PUT')).toBe('GET');
    expect(readSqlDatasetId('badge_unread')).toBe('badge_unread');
    expect(readSqlDatasetId('1bad')).toBe('');
    expect(readSqlDatasetId('drop table')).toBe('');
    expect(readFieldPath('data.count')).toBe('data.count');
    expect(readFieldPath('__proto__.x')).toBe('');
    expect(readFieldPath('a[0]')).toBe('');
    expect(pickJsonPath({ data: { count: 12 } }, 'data.count')).toBe(12);
    expect(pickJsonPath({ a: 1 }, 'a.b')).toBeUndefined();
    expect(coerceBadgeCount('7')).toBe(7);
    expect(coerceBadgeCount({})).toBeNull();
    expect(coerceBadgeText('  New  ')).toBe('New');
    expect(coerceBadgeText(true)).toBeNull();
    expect(badgeDatasetPatch({ cnt: 3, label: '未读' }, 'cnt', 'label')).toEqual({ count: 3, text: '未读' });
    expect(badgeDatasetPatch({ cnt: 1 }, 'missing', '')).toBeNull();
  });

  it('标签多项：旧 text 兼容，写入最多 20，模式与选中钳制', () => {
    expect(readTagItems({ text: '甲', closable: true })).toEqual([{ text: '甲', closable: true }]);
    expect(readTagItems({ items: [{ text: '一' }, { text: '二', closable: true }] })).toEqual([
      { text: '一', closable: false },
      { text: '二', closable: true }
    ]);
    expect(clampTagItemsWrite([])).toBeNull();
    expect(clampTagItemsWrite(Array.from({ length: 21 }, (_, i) => ({ text: `a${i}` })))).toBeNull();
    expect(clampTagItemsWrite([{ text: '  好  ' }, { text: '坏', closable: true }])).toEqual([
      { text: '好', closable: false },
      { text: '坏', closable: true }
    ]);
    expect(readTagMode('tabs')).toBe('tabs');
    expect(readTagMode('x')).toBe('normal');
    expect(readTagActive(9, 3)).toBe(2);
    expect(readTagActive(-1, 3)).toBe(0);
  });
});

describe('geom', () => {
  it('椭圆和多边形以 M 开头并闭合', () => {
    expect(ellipsePath(120, 80).startsWith('M')).toBe(true);
    expect(ellipsePath(120, 80).endsWith('Z')).toBe(true);
    const poly = polygonPath(100, 100, 5);
    expect(poly.startsWith('M')).toBe(true);
    expect(poly.split('L').length).toBe(5);
  });

  it('星形内径更小，点数翻倍成折点', () => {
    const d = starPath(100, 100, 5, 0.4);
    expect(d.split('L').length).toBe(10);
  });

  it('直线终点箭头只出现在终点，虚线有 dash', () => {
    const drawn = lineDraw(200, 24, 2, 'dashed', 'none', 'arrow', false);
    expect(drawn.start).toBeNull();
    expect(drawn.end).not.toBeNull();
    expect(drawn.dash.length).toBeGreaterThan(0);
    expect(drawn.x2).toBeLessThan(200);
  });

  it('无箭头时线段铺到两端', () => {
    const drawn = lineDraw(200, 24, 2, 'solid', 'none', 'none', false);
    expect(drawn.x1).toBe(0);
    expect(drawn.x2).toBe(200);
    expect(drawn.dash).toBe('');
  });

  it('画笔示例折线至少 3 个点，评论尾角 path 含尾部', () => {
    const pts = penSamplePoints(160, 120);
    expect(pts.length).toBeGreaterThanOrEqual(6);
    expect(pts.length % 2).toBe(0);
    const clip = commentClipPath(160, 100, 8);
    expect(clip.startsWith("path('")).toBe(true);
    expect(clip.includes(' L ')).toBe(true);
  });
});
