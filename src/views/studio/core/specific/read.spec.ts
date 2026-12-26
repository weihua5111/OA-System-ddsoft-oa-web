/**
 * 专属字段缺省、钳制，以及多边形/星形/线段的几何。
 * 20260920-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { shapePathD } from '../shapePath';
import { commentClipPath, ellipseArcPath, ellipsePath, lineDraw, penSamplePoints, polygonPath, starPath } from './geom';
import {
  CONTROL_SIZE,
  DATE_TYPES,
  IMAGE_SLIDE_MAX,
  LINE_STROKE_PRESETS,
  MODAL_WIDTH,
  SWITCH_SIZE,
  TABS_SIZE,
  TAG_SIZE,
  UPLOAD_FORMATS,
  ancestorClipPath,
  avatarStatusColor,
  badgeCountText,
  badgeDatasetPatch,
  buttonGhostChrome,
  buttonToneChrome,
  clampCardActionsWrite,
  clampCheckboxFlagsWrite,
  clampImageSourcesWrite,
  clampOptionsWrite,
  clampSelectOptionTreeWrite,
  clampStringListWrite,
  clampTagItemsWrite,
  coerceBadgeCount,
  coerceBadgeText,
  countSelectOptionNodes,
  flattenSelectLeaves,
  hidesFill,
  hidesRadius,
  imageObjectPosition,
  isDateRangeType,
  measureCheckGroupBox,
  menuNodesToOptionTree,
  normalizeOptionPayload,
  optionIconRender,
  parentClipsChildren,
  pickJsonPath,
  progressBarColor,
  readArrowDirection,
  readAuthor,
  readAvatarShape,
  readAvatarSize,
  readAvatarStatus,
  readAvatarText,
  readBadgeApiMethod,
  readBadgeCount,
  readBadgeDataKind,
  readBadgeOffset,
  readBadgeOverflow,
  readBadgeVariant,
  readButtonIcon,
  readButtonIconPlacement,
  readButtonShape,
  readButtonTone,
  readCardActions,
  readCardBordered,
  readCardCover,
  readCardHoverable,
  readCarouselActive,
  readCarouselInterval,
  readCheckControlSize,
  readCheckDirection,
  readCheckGap,
  readCheckOptions,
  readCheckboxFlags,
  readConnectorLabel,
  readControlSize,
  readDash,
  readDateRangeParts,
  readDateType,
  readDividerOrientationMargin,
  readDividerPlain,
  readDividerText,
  readEllipseAngle,
  readEllipseArc,
  readEllipseInnerRatio,
  readFieldPath,
  readFormAffix,
  readFormStatus,
  readFrameClip,
  readFrameShowLabel,
  readHttpUrl,
  readIconStrokeWidth,
  readImageFit,
  readImagePositionAxis,
  readImageSources,
  readImageSrc,
  readInnerRatio,
  readLineCap,
  readListActive,
  readMaxTagCount,
  readModalCancelText,
  readModalCentered,
  readModalOkText,
  readModalShowFooter,
  readModalTitle,
  readModalWidthPreset,
  readNavCollapsed,
  readNavItemWidth,
  readNavMode,
  readNavTheme,
  readOptionSource,
  readOptions,
  readPoints,
  readPolygonRotate,
  readProgressStrokeWidth,
  readProgressType,
  readProgressValue,
  readRadioIndex,
  readRadioOptionType,
  readScrollOverflow,
  readSelectIndex,
  readSelectIndices,
  readSelectOptionAppearance,
  readSelectOptionTree,
  readShapeStar,
  readShowInfo,
  readSides,
  readSqlDatasetId,
  readStatusPreset,
  readStringList,
  readSwitchLabel,
  readSwitchSize,
  readTabsCentered,
  readTabsPosition,
  readTabsSize,
  readTabsVariant,
  readTagActive,
  readTagBordered,
  readTagItems,
  readTagMode,
  readTagSize,
  readUploadFormat,
  readUploadMaxCount,
  readUploadMaxSize,
  selectDisplayFromProps,
  selectDisplayText,
  statusPresetChrome,
  styleMatchesTone,
  tagPresetChrome
} from './read';
import { ICON_CATALOG, findIcon } from './icons';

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

  it('椭圆弧未写参为 legacy；写过任一角/内径则参数化', () => {
    expect(readEllipseArc(undefined).legacy).toBe(true);
    expect(readEllipseArc({}).legacy).toBe(true);
    expect(readEllipseArc({ startAngle: 0 }).legacy).toBe(false);
    expect(readEllipseArc({ startAngle: 90, endAngle: 270 }).endAngle).toBe(270);
    expect(readEllipseInnerRatio(-1)).toBe(0);
    expect(readEllipseInnerRatio(2)).toBe(0.95);
    expect(readEllipseAngle(400, 0)).toBe(360);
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

  it('下拉选项树、多选下标与外观配色', () => {
    const tree = readSelectOptionTree([
      { text: '一级', children: [{ text: '子甲' }, { text: '子乙' }] },
      { text: '平铺' }
    ]);
    expect(flattenSelectLeaves(tree).map(i => i.text)).toEqual(['子甲', '子乙', '平铺']);
    expect(countSelectOptionNodes(tree)).toBe(4);
    expect(clampSelectOptionTreeWrite(Array.from({ length: 21 }, (_, i) => ({ text: `a${i}` })))).toBeNull();
    expect(readSelectIndices([2, 0, 2], 3)).toEqual([0, 2]);
    expect(readSelectOptionAppearance(undefined).activeColor).toBe('#1684FC');
    const multi = selectDisplayFromProps({ options: ['甲', '乙', '丙'], multiple: true, indices: [0, 2] }, '请选择');
    expect(multi.text).toBe('甲、丙');
    expect(multi.placeholder).toBe(false);
    const nested = selectDisplayFromProps(
      { options: [{ text: '组', children: [{ text: '子' }] }], index: 0 },
      '请选择'
    );
    expect(nested.text).toBe('子');
  });

  it('选项来源与菜单树映射保留图标', () => {
    expect(readOptionSource('menu')).toBe('menu');
    expect(readOptionSource('x')).toBe('custom');
    const mapped = menuNodesToOptionTree([
      { name: '首页', icon: 'i-lucide-house', children: [{ name: '子', icon: 'https://a.com/a.png' }] },
      { title: '关于' }
    ]);
    expect(mapped[0].icon).toBe('i-lucide-house');
    expect(mapped[0].children?.[0].icon).toBe('https://a.com/a.png');
    expect(optionIconRender('https://a.com/a.png').kind).toBe('img');
    expect(optionIconRender('fa fa-home').kind).toBe('class');
    expect(normalizeOptionPayload({ list: [{ text: '甲' }, { name: '乙' }] }).map(i => i.text)).toEqual(['甲', '乙']);
    expect(readSelectOptionTree(['首页', '产品'], [{ text: '兜底' }]).map(i => i.text)).toEqual(['首页', '产品']);
  });

  it('单选复选选项列表与勾选态', () => {
    expect(readCheckOptions(undefined)).toEqual(['选项']);
    expect(readCheckOptions({ text: '同意' })).toEqual(['同意']);
    expect(readCheckOptions({ options: ['甲', '乙'] })).toEqual(['甲', '乙']);
    expect(readCheckDirection('v')).toBe('v');
    expect(readCheckGap(90)).toBe(90);
    expect(readCheckGap(999)).toBe(200);
    expect(measureCheckGroupBox(4, 'v', 16, 200).height).toBeGreaterThan(80);
    expect(measureCheckGroupBox(4, 'h', 24, 400).height).toBeLessThan(40);
    expect(readRadioIndex({ checked: true }, 1)).toBe(0);
    expect(readRadioIndex({ options: ['a', 'b'], index: 1 }, 2)).toBe(1);
    expect(readCheckboxFlags({ checked: true }, 1)).toEqual([true]);
    expect(readCheckboxFlags({ options: ['a', 'b'], checked: [false, true] }, 2)).toEqual([false, true]);
    expect(clampCheckboxFlagsWrite([true, false], 2)).toEqual([true, false]);
    expect(clampCheckboxFlagsWrite([true], 2)).toBeNull();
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
    expect(readImageSrc('/filemanager/2026-09/a.png')).toBe('/filemanager/2026-09/a.png');
    expect(readImageSrc('/dev-api/filemanager/2026-09/a.png')).toBe('/dev-api/filemanager/2026-09/a.png');
    expect(readImageSrc('/common/2026-09/a.png')).toBe('/common/2026-09/a.png');
    expect(readImageSrc('/dev-api/common/2026-09/a.png')).toBe('/dev-api/common/2026-09/a.png');
    expect(readImageSrc('/etc/passwd')).toBe('');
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
    expect(readTabsVariant('pill')).toBe('pill');
    expect(readTabsVariant('segment')).toBe('segment');
    expect(readTabsVariant('text')).toBe('text');
    expect(readTabsVariant('x')).toBe('line');
    expect(readNavItemWidth(undefined)).toBe(96);
    expect(readNavItemWidth(20)).toBe(40);
    expect(readNavItemWidth(500)).toBe(400);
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

  it('§10 B1：按钮 tone/形状/幽灵与进度环/开关文案/头像外形', () => {
    expect(readButtonTone('dashed')).toBe('dashed');
    expect(readButtonTone('nope')).toBe('primary');
    expect(readButtonShape('circle')).toBe('circle');
    expect(readButtonShape(undefined)).toBe('default');
    expect(readButtonIconPlacement('right')).toBe('right');
    expect(buttonToneChrome('dashed').stroke?.width).toBe(1);
    expect(buttonGhostChrome('primary').fill.type).toBe('none');
    expect(buttonGhostChrome('primary').color).toBe('#2563eb');
    expect(readProgressType('circle')).toBe('circle');
    expect(readProgressType('x')).toBe('line');
    expect(readProgressStrokeWidth(1)).toBe(2);
    expect(readProgressStrokeWidth(100)).toBe(24);
    expect(readSwitchLabel('开启中文案')).toBe('开启中文');
    expect(readSwitchLabel(1)).toBe('');
    expect(readAvatarShape('square')).toBe('square');
    expect(readAvatarSize('lg')).toBe('lg');
    expect(readAvatarSize('x')).toBe('md');
  });

  it('§10 B2：表单前缀/多选截断/单选按钮组/勾选尺寸', () => {
    expect(readFormAffix('¥')).toBe('¥');
    expect(readFormAffix('x'.repeat(300)).length).toBe(200);
    expect(readMaxTagCount(3)).toBe(3);
    expect(readMaxTagCount(99)).toBe(20);
    expect(readRadioOptionType('button')).toBe('button');
    expect(readRadioOptionType('x')).toBe('default');
    expect(readCheckControlSize('sm')).toBe('sm');
    const multi = selectDisplayFromProps(
      {
        options: ['甲', '乙', '丙', '丁'],
        multiple: true,
        indices: [0, 1, 2, 3],
        maxTagCount: 2
      },
      '请选择'
    );
    expect(multi.text).toBe('甲、乙+2');
  });

  it('§10 B3：页签位置尺寸/导航纵深折叠/弹窗底栏宽/卡片封面操作', () => {
    expect(readTabsPosition('left')).toBe('left');
    expect(readTabsPosition('x')).toBe('top');
    expect(readTabsSize('lg')).toBe('lg');
    expect(readTabsSize('x')).toBe('md');
    expect(readTabsCentered(true)).toBe(true);
    expect(TABS_SIZE.sm.fontSize).toBe(12);
    expect(readNavMode('vertical')).toBe('vertical');
    expect(readNavTheme('dark')).toBe('dark');
    expect(readNavCollapsed(true)).toBe(true);
    expect(readModalShowFooter(true)).toBe(true);
    expect(readModalCancelText('')).toBe('取消');
    expect(readModalOkText('提交')).toBe('提交');
    expect(readModalCentered(false)).toBe(false);
    expect(readModalWidthPreset('lg')).toBe('lg');
    expect(readModalWidthPreset('x')).toBe('custom');
    expect(MODAL_WIDTH.md).toBe(520);
    expect(readCardCover('https://a.com/b.png')).toBe('https://a.com/b.png');
    expect(readCardCover('ftp://x')).toBe('');
    expect(readCardBordered(undefined)).toBe(true);
    expect(readCardHoverable(true)).toBe(true);
    expect(readCardActions(['查看', '编辑', '', 1, '更多', '第五'])).toEqual(['查看', '编辑', '更多', '第五']);
    expect(readCardActions(['1', '2', '3', '4', '5'])).toEqual(['1', '2', '3', '4']);
    expect(clampCardActionsWrite(['a', 'b', 'c', 'd', 'e'])).toBeNull();
    expect(clampCardActionsWrite(['a', 'b'])).toEqual(['a', 'b']);
  });

  it('§10 B4：徽章色档偏移/标签尺寸描边/图标清单/连线标签', () => {
    expect(ICON_CATALOG.length).toBeGreaterThanOrEqual(500);
    expect(findIcon('bell')?.className).toBe('i-lucide-bell');
    expect(findIcon('briefcase')?.label).toBe('公文包');
    expect(readIconStrokeWidth(1)).toBe(1);
    expect(readIconStrokeWidth(9)).toBe(3);
    expect(readStatusPreset('success')).toBe('success');
    expect(readStatusPreset('x')).toBe('default');
    expect(statusPresetChrome('error').fill.color).toBe('#dc2626');
    expect(tagPresetChrome('default').color).toBe('#1d4ed8');
    expect(readBadgeOffset(-50)).toBe(-40);
    expect(readBadgeOffset(12)).toBe(12);
    expect(readTagSize('sm')).toBe('sm');
    expect(readTagSize('x')).toBe('md');
    expect(TAG_SIZE.md.padH).toBe(8);
    expect(readTagBordered(true)).toBe(true);
    expect(readConnectorLabel('  流转  ')).toBe('流转');
    expect(readConnectorLabel(1)).toBe('');
  });

  it('§10 B5：分割线/多边形旋转/画框名/作者/箭头/图片焦点', () => {
    expect(readDividerPlain(true)).toBe(true);
    expect(readDividerOrientationMargin(0.2)).toBe(0.2);
    expect(readDividerOrientationMargin(0.9)).toBe(0.5);
    expect(readPolygonRotate(45)).toBe(45);
    expect(readPolygonRotate(400)).toBe(360);
    expect(readFrameShowLabel(true)).toBe(true);
    expect(readAuthor('张三')).toBe('张三');
    expect(readAuthor('x'.repeat(100)).length).toBe(64);
    expect(readArrowDirection('up')).toBe('up');
    expect(readArrowDirection('x')).toBe('right');
    expect(readImagePositionAxis(0)).toBe(0);
    expect(readImagePositionAxis(150)).toBe(100);
    expect(imageObjectPosition(0, 100)).toBe('0% 100%');
    expect(LINE_STROKE_PRESETS).toEqual([1, 2, 4]);
    const poly0 = polygonPath(100, 100, 4, 0);
    const poly45 = polygonPath(100, 100, 4, 45);
    expect(poly0).not.toBe(poly45);
    const arrowR = shapePathD('shapeArrow', 80, 40, { arrowDirection: 'right' });
    const arrowL = shapePathD('shapeArrow', 80, 40, { arrowDirection: 'left' });
    expect(arrowR).toBeTruthy();
    expect(arrowL).toBeTruthy();
    expect(arrowR).not.toBe(arrowL);
  });

  it('D3.15 椭圆弧 path：半扇含中心；整圆退回 ellipsePath', () => {
    const full = ellipseArcPath(100, 80, 0, 360, 0);
    expect(full).toBe(ellipsePath(100, 80));
    const pie = ellipseArcPath(100, 80, 0, 90, 0);
    expect(pie).toContain('L50 40');
    expect(pie.endsWith('Z')).toBe(true);
    const ring = ellipseArcPath(100, 80, 0, 90, 0.5);
    expect(ring).toMatch(/A/);
    expect(ring.split('A').length).toBeGreaterThan(2);
  });
});

describe('core/specific optionIconRender 查表缓存', () => {
  // 缓存必须复用同一实例：列表节点在模板内对同一条目问4 次，
  // 不复用就等于每次重渲染都新建4 个对象（20261006-chenweihua）
  it('同一图标串返回同一实例', () => {
    expect(optionIconRender('fa fa-home')).toBe(optionIconRender('fa fa-home'));
    expect(optionIconRender('https://a.com/a.png')).toBe(optionIconRender('https://a.com/a.png'));
    expect(optionIconRender(undefined)).toBe(optionIconRender(undefined));
  });

  it('首尾空白视为同一个键，且判定结果不变', () => {
    expect(optionIconRender('  fa fa-home  ')).toBe(optionIconRender('fa fa-home'));
    expect(optionIconRender('  ')).toBe(optionIconRender(undefined));
    expect(optionIconRender('  ').kind).toBe('none');
    // data: 与 blob: 前缀同样走 img，且去掉空白后仍识别
    expect(optionIconRender(' data:image/png;base64,AA ').kind).toBe('img');
    expect(optionIconRender(' blob:abc ').kind).toBe('img');
  });

  it('缓存有界：超过上限后整体重建，不无限增长', () => {
    // 塞远超上限的不同 key，重复取应仍能拿到正确结果（重建后逻辑不受影响）
    for (let i = 0; i < 600; i += 1) {
      expect(optionIconRender(`i-lucide-icon-${i}`).kind).toBe('class');
    }
    expect(optionIconRender('i-lucide-icon-0')).toBe(optionIconRender('i-lucide-icon-0'));
    expect(optionIconRender('i-lucide-icon-599')).toBe(optionIconRender('i-lucide-icon-599'));
  });

  it('返回对象被冻结，调用方改写不污染缓存', () => {
    const first = optionIconRender('fa fa-lock');
    expect(Object.isFrozen(first)).toBe(true);
    // 严格模式下对冻结对象写属性会抛错；这里确认它确实是冻结的即可
    expect(() => {
      (first as { className: string }).className = 'tampered';
    }).toThrow();
    const lockedIcon = optionIconRender('fa fa-lock');
    expect(lockedIcon.kind === 'class' ? lockedIcon.className : '').toBe('fa fa-lock');
  });
});

describe('read · 日期类型（20261028 外观 tab 新增属性）', () => {
  it('六种类型按面板顺序排，id 与原生 input type 同名', () => {
    // 单值型 date/time/week 直接就是 <input type> 的取值，这是「少一层映射表」的前提。
    expect(DATE_TYPES.map(item => item.value)).toEqual([
      'date',
      'time',
      'week',
      'daterange',
      'timerange',
      'datetimerange'
    ]);
    expect(DATE_TYPES.map(item => item.label)).toEqual([
      '选择日期',
      '选择时间',
      '选择星期',
      '日期区间',
      '时间区间',
      '日期时间区间'
    ]);
  });

  it('缺字段与非法值按「选择日期」，存量文档零迁移', () => {
    for (const raw of [undefined, null, '', 'nonsense', 42]) {
      expect(readDateType(raw)).toBe('date');
    }
    expect(readDateType('week')).toBe('week');
  });

  it('区间判定用后缀，三个区间型都命中、三个单值型都不命中', () => {
    for (const t of ['daterange', 'timerange', 'datetimerange'] as const) {
      expect(isDateRangeType(t)).toBe(true);
    }
    for (const t of ['date', 'time', 'week'] as const) {
      expect(isDateRangeType(t)).toBe(false);
    }
  });

  it('区间值拆起止：原生取值不含逗号，所以分隔无歧义', () => {
    expect(readDateRangeParts('2026-10-01,2026-10-31')).toEqual(['2026-10-01', '2026-10-31']);
    // 只填一侧是常见中间态，另一侧必须是空串而不是 undefined，模板取值才不会报错。
    expect(readDateRangeParts('2026-10-01')).toEqual(['2026-10-01', '']);
    expect(readDateRangeParts('2026-10-01,')).toEqual(['2026-10-01', '']);
    expect(readDateRangeParts(',2026-10-31')).toEqual(['', '2026-10-31']);
    expect(readDateRangeParts('')).toEqual(['', '']);
    expect(readDateRangeParts(undefined)).toEqual(['', '']);
    // 只有第一个逗号是分隔符，后面的原样留在结束侧（时间串里可能带空格）。
    expect(readDateRangeParts('08:00, 18:00')).toEqual(['08:00', '18:00']);
  });
});

describe('read · 上传限制（20261028 外观 tab 新增属性）', () => {
  it('格式预设清单含「不限格式」且排在首位', () => {
    expect(UPLOAD_FORMATS[0]).toEqual({ value: '', label: '不限格式' });
    expect(UPLOAD_FORMATS.map(item => item.label)).toEqual(['不限格式', '图片', '文档', '压缩包', '视频', '音频']);
  });

  it('缺字段与非法值按「不限格式」（即除可执行文件外全放行）', () => {
    expect(readUploadFormat(undefined)).toBe('');
    expect(readUploadFormat('image')).toBe('image');
    expect(readUploadFormat('exe')).toBe('');
  });

  it('单文件上限默认 50MB，钳在 1–1024', () => {
    expect(readUploadMaxSize(undefined)).toBe(50);
    expect(readUploadMaxSize('20')).toBe(20);
    expect(readUploadMaxSize(0)).toBe(1);
    expect(readUploadMaxSize(99999)).toBe(1024);
  });

  it('附件总数默认 0＝不限，钳在 0–100', () => {
    expect(readUploadMaxCount(undefined)).toBe(0);
    expect(readUploadMaxCount(5)).toBe(5);
    expect(readUploadMaxCount(-3)).toBe(0);
    expect(readUploadMaxCount(1000)).toBe(100);
  });
});
