/**
 * 颜色与背景转换内核的单测
 *
 * 20260917-chenweihua
 * 守五件事：
 *   ① 颜色解析只认可预期的几种写法，解析不了的一律原样返回，不替换成黑色；
 *   ② 透明度为 1 时不改写颜色字符串（否则取色器回显与用户输入永远对不上）；
 *   ③ 色标乱序时先排序再拼接，否则 CSS 会自行修正停靠点；
 *   ④ 网格线宽随 zoom 反比换算，屏幕上恒定 1px；
 *   ⑤ 背景图必须拆成「底层 + 图片层」，单元素上 opacity 会把底色一起变透明。
 */

import { describe, expect, it } from 'vitest';
import type { CanvasBackground, ComponentStyle } from '../types/paint';
import {
  SWATCH_FALLBACK,
  backgroundLayers,
  colorToHex,
  gradientStrokeStyle,
  imageFitStyle,
  nodeVisualStyle,
  normalizeHex,
  paintToCanvas,
  paintToCss,
  parseColor,
  radiusToCss,
  sampleGradient,
  shadowToCss,
  stopsToCss,
  strokeGradientDrawable,
  strokeToBorder,
  textGradientStyle,
  toHex,
  toRgba
} from './paint';

describe('parseColor', () => {
  it('解析 #rrggbb', () => {
    expect(parseColor('#ff8000')).toEqual({ r: 255, g: 128, b: 0, a: 1 });
  });

  it('解析 #rgb 短写法', () => {
    expect(parseColor('#f80')).toEqual({ r: 255, g: 136, b: 0, a: 1 });
  });

  it('解析 #rrggbbaa', () => {
    const parsed = parseColor('#00000080');
    expect(parsed?.a).toBeCloseTo(128 / 255, 5);
  });

  it('解析 rgb() 与 rgba()', () => {
    expect(parseColor('rgb(1, 2, 3)')).toEqual({ r: 1, g: 2, b: 3, a: 1 });
    expect(parseColor('rgba(1, 2, 3, 0.5)')).toEqual({ r: 1, g: 2, b: 3, a: 0.5 });
  });

  it('解析百分比写法', () => {
    // 50% ≈ 128（四舍五入到 8bit）
    expect(parseColor('rgb(50% 0% 0%)')).toEqual({ r: 128, g: 0, b: 0, a: 1 });
    expect(parseColor('rgba(0 0 0 / 50%)')?.a).toBeCloseTo(0.5, 5);
  });

  it('无法识别时返回 null（交由调用方原样透传）', () => {
    // oklch 是合法 CSS，但我们不做完整解析 —— 必须返回 null 而不是猜一个值
    expect(parseColor('oklch(0.7 0.1 200)')).toBeNull();
    expect(parseColor('#12345')).toBeNull();
    expect(parseColor('rgb(1 2)')).toBeNull();
  });
});

describe('toRgba', () => {
  it('透明度为 1 时原样返回，不改写颜色字符串', () => {
    expect(toRgba('#ff0000', 1)).toBe('#ff0000');
    expect(toRgba('rgba(0,0,0,0.3)', 1)).toBe('rgba(0,0,0,0.3)');
  });

  it('叠加透明度并保留三位小数', () => {
    expect(toRgba('#ff0000', 0.5)).toBe('rgba(255, 0, 0, 0.5)');
    // 与颜色自带 alpha 相乘，而不是覆盖
    expect(toRgba('rgba(0, 0, 0, 0.5)', 0.5)).toBe('rgba(0, 0, 0, 0.25)');
  });

  it('解析不了的颜色原样返回', () => {
    expect(toRgba('oklch(0.7 0.1 200)', 0.5)).toBe('oklch(0.7 0.1 200)');
  });

  it('透明度超出范围时收敛到 [0, 1]', () => {
    expect(toRgba('#000000', 2)).toBe('#000000');
    expect(toRgba('#000000', -1)).toBe('rgba(0, 0, 0, 0)');
  });
});

describe('normalizeHex / colorToHex / toHex', () => {
  it('归一化用户手输的各种写法', () => {
    expect(normalizeHex('f80')).toBe('#ff8800');
    expect(normalizeHex('#F80')).toBe('#ff8800');
    expect(normalizeHex('#FF8800')).toBe('#ff8800');
    expect(normalizeHex('  #ff8800  ')).toBe('#ff8800');
  });

  it('非法输入返回 null，调用方保留用户原值', () => {
    expect(normalizeHex('xyz')).toBeNull();
    expect(normalizeHex('')).toBeNull();
  });

  it('toHex 丢掉透明度分量', () => {
    expect(toHex({ r: 1, g: 2, b: 3, a: 0.2 })).toBe('#010203');
  });

  it('normalizeHex 保留 #rrggbbaa；不透明则收成 6 位', () => {
    expect(normalizeHex('#ff880080')).toBe('#ff880080');
    expect(normalizeHex('#ff8800ff')).toBe('#ff8800');
  });

  it('colorToHex 对非 hex 输入原样返回，取色器不吞用户的粘贴内容', () => {
    expect(colorToHex('oklch(0.7 0.1 200)')).toBe('oklch(0.7 0.1 200)');
    expect(colorToHex('rgb(255, 0, 0)')).toBe('#ff0000');
  });
});

describe('stopsToCss', () => {
  it('按 pos 升序拼接', () => {
    const css = stopsToCss([
      { pos: 1, color: '#000000' },
      { pos: 0, color: '#ffffff' },
      { pos: 0.5, color: '#ff0000' }
    ]);
    expect(css).toBe('#ffffff 0%, #ff0000 50%, #000000 100%');
  });

  it('色标自带透明度时输出 rgba', () => {
    expect(stopsToCss([{ pos: 0, color: '#000000', opacity: 0.5 }])).toBe('rgba(0, 0, 0, 0.5) 0%');
  });

  it('不做原地排序，原数组顺序不变', () => {
    const stops = [
      { pos: 1, color: '#000000' },
      { pos: 0, color: '#ffffff' }
    ];
    stopsToCss(stops);
    expect(stops[0].pos).toBe(1);
  });
});

describe('sampleGradient', () => {
  const ramp = [
    { pos: 0, color: '#000000' },
    { pos: 1, color: '#ffffff' }
  ];

  it('端点外取最近端点色，不外推', () => {
    expect(sampleGradient(ramp, -1)).toBe('#000000');
    expect(sampleGradient(ramp, 2)).toBe('#ffffff');
  });

  it('中间位置按分量线性插值', () => {
    // 128 是四舍五入后的结果（127.5 → 128）
    expect(sampleGradient(ramp, 0.5)).toBe('#808080');
  });

  it('乱序色标也能正确插值', () => {
    const shuffled = [
      { pos: 1, color: '#ffffff' },
      { pos: 0, color: '#000000' }
    ];
    expect(sampleGradient(shuffled, 0.5)).toBe('#808080');
  });

  it('落在已有色标上时精确命中该色标，不产生插值误差', () => {
    const three = [
      { pos: 0, color: '#000000' },
      { pos: 0.5, color: '#ff0000' },
      { pos: 1, color: '#ffffff' }
    ];
    expect(sampleGradient(three, 0.5)).toBe('#ff0000');
  });

  it('空色标返回兜底色板色，不抛异常', () => {
    expect(sampleGradient([], 0.5)).toBe(SWATCH_FALLBACK);
  });

  it('端点色无法解析时退回左端色，不做猜测', () => {
    const weird = [
      { pos: 0, color: 'oklch(0.7 0.1 200)' },
      { pos: 1, color: '#ffffff' }
    ];
    expect(sampleGradient(weird, 0.5)).toBe('oklch(0.7 0.1 200)');
  });
});

describe('paintToCss', () => {
  it('缺省与 none 都是透明', () => {
    expect(paintToCss(undefined)).toBe('transparent');
    expect(paintToCss({ type: 'none' })).toBe('transparent');
  });

  it('纯色叠加独立透明度', () => {
    expect(paintToCss({ type: 'solid', color: '#ff0000' })).toBe('#ff0000');
    expect(paintToCss({ type: 'solid', color: '#ff0000', opacity: 0.4 })).toBe('rgba(255, 0, 0, 0.4)');
  });

  it('线性渐变用 CSS 角度直传，不做换算', () => {
    expect(paintToCss({ type: 'linear', angle: 90, stops: [{ pos: 0, color: '#fff' }] })).toBe(
      'linear-gradient(90deg, #fff 0%)'
    );
  });

  it('径向渐变带中心点', () => {
    const css = paintToCss({
      type: 'radial',
      center: { x: 0.25, y: 0.75 },
      stops: [{ pos: 0, color: '#fff' }]
    });
    expect(css).toBe('radial-gradient(circle at 25% 75%, #fff 0%)');
  });

  it('图片填充 fit=none 时用 auto 而不是非法关键字', () => {
    expect(paintToCss({ type: 'image', url: 'a.png', fit: 'none' })).toBe('url(a.png) center / auto no-repeat');
    expect(paintToCss({ type: 'image', url: 'a.png', fit: 'cover' })).toBe('url(a.png) center / cover no-repeat');
  });

  it('图片填充平铺时用 auto + repeat，不写 background-size 不认识的 tile（A4，20261005-chenweihua）', () => {
    expect(paintToCss({ type: 'image', url: 'a.png', fit: 'tile' })).toBe('url(a.png) center / auto repeat');
    expect(paintToCss({ type: 'image', url: 'a.png', fit: 'tile', repeat: 'repeat-x' })).toBe(
      'url(a.png) center / auto repeat-x'
    );
    expect(paintToCss({ type: 'image', url: 'a.png', fit: 'tile', repeat: 'repeat-y' })).toBe(
      'url(a.png) center / auto repeat-y'
    );
  });

  // 20261227-chenweihua：AI 生成节点/历史草稿把 fill 写成裸颜色字符串时，画布必须仍能画出填充
  it('裸颜色字符串按纯色处理，none/空串仍透明', () => {
    expect(paintToCss('#bbf7d0')).toBe('#bbf7d0');
    expect(paintToCss('  #bbf7d0  ')).toBe('#bbf7d0');
    expect(paintToCss('rgb(1, 2, 3)')).toBe('rgb(1, 2, 3)');
    expect(paintToCss('none')).toBe('transparent');
    expect(paintToCss('transparent')).toBe('transparent');
    expect(paintToCss('')).toBe('transparent');
  });

  it('渐变描边遇到字符串填充时不崩溃，并按纯色层参与 background', () => {
    const grad = grepGradientStroke('#bbf7d0');
    expect(grad?.background).toContain('linear-gradient(#bbf7d0, #bbf7d0) padding-box');
    expect(grad?.background).toContain('border-box');
  });
});

/** 辅助：构造一条渐变描边，填充用调用方给的原始值（可为字符串） */
function grepGradientStroke(fill: string) {
  return gradientStrokeStyle(
    {
      color: '#000',
      width: 2,
      paint: { type: 'linear', angle: 90, stops: [{ pos: 0, color: '#000' }, { pos: 1, color: '#fff' }] }
    },
    fill as unknown as Parameters<typeof gradientStrokeStyle>[1]
  );
}

describe('shadowToCss / strokeToBorder / radiusToCss', () => {
  it('空阴影返回空串，调用方据此不写该属性', () => {
    expect(shadowToCss(undefined)).toBe('');
    expect(shadowToCss([])).toBe('');
  });

  it('多层阴影按顺序拼接', () => {
    expect(
      shadowToCss([
        { x: 0, y: 1, blur: 2, spread: 0, color: '#000' },
        { x: 4, y: 4, blur: 8, spread: 1, color: '#111' }
      ])
    ).toBe('0px 1px 2px 0px #000, 4px 4px 8px 1px #111');
  });

  it('虚线描边走 border-style=dashed，与圆角兼容', () => {
    expect(strokeToBorder({ color: '#000', width: 2, dash: [6, 4] })).toEqual({
      borderWidth: '2px',
      borderStyle: 'dashed',
      borderColor: '#000'
    });
    expect(strokeToBorder({ color: '#000', width: 1 }).borderStyle).toBe('solid');
  });

  it('圆角支持四角数组', () => {
    expect(radiusToCss(8)).toBe('8px');
    expect(radiusToCss([1, 2, 3, 4])).toBe('1px 2px 3px 4px');
  });
});

describe('nodeVisualStyle', () => {
  const base = { radius: 0, opacity: 1 } as const;

  it('未设置描边宽度时不写 border，避免出现 0 宽描边的干扰线', () => {
    const style: ComponentStyle = { stroke: { color: '#000', width: 0 } };
    expect(nodeVisualStyle({ ...base, style })).not.toHaveProperty('borderStyle');
  });

  it('内外阴影合并进同一个 box-shadow', () => {
    const style: ComponentStyle = {
      shadow: [{ x: 0, y: 2, blur: 4, spread: 0, color: '#000' }],
      innerShadow: [{ x: 0, y: 1, blur: 2, spread: 0, color: '#111' }]
    };
    expect(nodeVisualStyle({ ...base, style }).boxShadow).toBe('0px 2px 4px 0px #000, inset 0px 1px 2px 0px #111');
  });

  it('文本相关字段按需映射', () => {
    const style: ComponentStyle = { fontSize: 14, fontWeight: 600, lineHeight: 1.4, color: '#333333' };
    const result = nodeVisualStyle({ ...base, style });
    expect(result.fontSize).toBe('14px');
    expect(result.fontWeight).toBe('600');
    expect(result.lineHeight).toBe('1.4');
    expect(result.color).toBe('#333333');
  });

  it('大小写与对齐写进行内样式', () => {
    const style: ComponentStyle = { textCase: 'upper', textAlign: 'center', vAlign: 'bottom' };
    const result = nodeVisualStyle({ ...base, style });
    expect(result.textTransform).toBe('uppercase');
    expect(result.justifyContent).toBe('center');
    expect(result.alignItems).toBe('flex-end');
  });

  it('未设置的字段不出现（节点多时不白白拼接属性）', () => {
    const result = nodeVisualStyle({ ...base, style: {} });
    expect(Object.keys(result).sort()).toEqual(['background', 'borderRadius', 'opacity']);
  });

  /**
   * T7：soft-light / hard-light 经 mixBlendMode 原样透传。
   * 面板扩到 16 种后，渲染端不得吞掉这两种 CSS 合法值。20260922-chenweihua
   */
  it('混合模式 soft-light / hard-light 写入 mixBlendMode', () => {
    expect(nodeVisualStyle({ ...base, style: { blendMode: 'soft-light' } }).mixBlendMode).toBe('soft-light');
    expect(nodeVisualStyle({ ...base, style: { blendMode: 'hard-light' } }).mixBlendMode).toBe('hard-light');
  });

  /**
   * P1-T26-10：主字体叠回退链，存盘字段仍是单名、CSS 出口带链。
   * 20260922-chenweihua
   */
  it('fontFamily 输出含主字体与回退链', () => {
    const result = nodeVisualStyle({ ...base, style: { fontFamily: 'Source Han Sans SC' } });
    expect(result.fontFamily).toContain('Source Han Sans SC');
    expect(result.fontFamily).toContain('Noto Sans SC');
    expect(result.fontFamily).toContain('sans-serif');
  });
});

describe('backgroundLayers', () => {
  it('纯色只写底色', () => {
    const layers = backgroundLayers({ type: 'solid', color: '#f5f5f5' }, 1);
    expect(layers.base).toEqual({ backgroundColor: '#f5f5f5' });
    expect(layers.image).toBeNull();
  });

  it('none 铺透明底色，让画布底衬透出来', () => {
    expect(backgroundLayers({ type: 'none' }, 1).base.backgroundColor).toBe('transparent');
  });

  it('网格线宽随 zoom 反比换算，屏幕上恒定 1px', () => {
    const zoom1 = backgroundLayers({ type: 'grid', size: 20, color: '#ccc', bg: '#fff' }, 1);
    expect(zoom1.base.backgroundImage).toContain('20px');
    expect(zoom1.base.backgroundImage).toContain('#ccc 0 1px');

    const zoom4 = backgroundLayers({ type: 'grid', size: 20, color: '#ccc', bg: '#fff' }, 4);
    expect(zoom4.base.backgroundImage).toContain('#ccc 0 0.25px');
    // 间距是世界坐标，不随 zoom 变
    expect(zoom4.base.backgroundSize).toBe('20px 20px');
  });

  it('点状网格只画一个径向渐变', () => {
    const layers = backgroundLayers({ type: 'grid', size: 16, color: '#000', bg: '#fff', style: 'dot' }, 1);
    expect(layers.base.backgroundImage).toContain('radial-gradient');
    expect(layers.base.backgroundImage).not.toContain('repeating-linear-gradient');
  });

  it('间距为 0 或负数时兜底为 1，不产生除零或满屏线', () => {
    expect(backgroundLayers({ type: 'grid', size: 0, color: '#ccc', bg: '#fff' }, 1).base.backgroundSize).toBe(
      '1px 1px'
    );
  });

  it('渐变背景输出 backgroundImage 且底色透明', () => {
    const linear = backgroundLayers(
      {
        type: 'linear',
        angle: 45,
        stops: [
          { pos: 0, color: '#fff' },
          { pos: 1, color: '#000' }
        ]
      },
      1
    );
    expect(linear.base.backgroundImage).toBe('linear-gradient(45deg, #fff 0%, #000 100%)');
    expect(linear.base.backgroundColor).toBe('transparent');

    const radial = backgroundLayers({ type: 'radial', stops: [{ pos: 0, color: '#fff' }] }, 1);
    expect(radial.base.backgroundImage).toBe('radial-gradient(circle, #fff 0%)');
  });

  it('背景图拆成两层：底色 + 独立透明度的图片层', () => {
    const layers = backgroundLayers({ type: 'image', url: 'bg.png', fit: 'cover', opacity: 0.6, bg: '#fafafa' }, 1);
    expect(layers.base).toEqual({ backgroundColor: '#fafafa' });
    expect(layers.image?.url).toBe('bg.png');
    expect(layers.image?.opacity).toBe(0.6);
    expect(layers.image?.style.backgroundSize).toBe('cover');
  });

  it('背景图未指定底色时给白色兜底，透明 PNG 不会露出画布底衬', () => {
    const bg: CanvasBackground = { type: 'image', url: 'a.png', fit: 'fill', opacity: 1 };
    expect(backgroundLayers(bg, 1).base.backgroundColor).toBe('#ffffff');
  });
});

describe('imageFitStyle', () => {
  it('fill 拉满、contain/cover 居中', () => {
    expect(imageFitStyle('fill').backgroundSize).toBe('100% 100%');
    expect(imageFitStyle('contain').backgroundSize).toBe('contain');
    expect(imageFitStyle('cover').backgroundPosition).toBe('center');
  });

  it('tile 用百分比缩放并重复铺开', () => {
    expect(imageFitStyle('tile', 0.25)).toEqual({ backgroundRepeat: 'repeat', backgroundSize: '25%' });
  });

  it('tileScale 非法时兜底为 1，不会输出 0% 导致图片消失', () => {
    expect(imageFitStyle('tile', 0).backgroundSize).toBe('100%');
    expect(imageFitStyle('tile', Number.NaN).backgroundSize).toBe('100%');
  });
});

// 方案 B：渐变描边 / 渐变文字 / canvas 渐变（20261004-chenweihua）

describe('strokeGradientDrawable / gradientStrokeStyle', () => {
  const grad = {
    type: 'linear' as const,
    angle: 90,
    stops: [
      { pos: 0, color: '#ff0000' },
      { pos: 1, color: '#0000ff' }
    ]
  };

  it('无 paint / 零宽 / 虚线都不画渐变描边', () => {
    expect(strokeGradientDrawable({ color: '#000', width: 1 })).toBe(false);
    expect(strokeGradientDrawable({ color: '#000', width: 0, paint: grad })).toBe(false);
    expect(strokeGradientDrawable({ color: '#000', width: 2, dash: [6, 4], paint: grad })).toBe(false);
    expect(strokeGradientDrawable({ color: '#000', width: 2, paint: grad })).toBe(true);
  });

  it('渐变描边输出双层 background 且边框透明', () => {
    const style = gradientStrokeStyle({ color: '#f00', width: 2, paint: grad }, { type: 'solid', color: '#ffffff' });
    expect(style).not.toBeNull();
    expect(style!.borderColor).toBe('transparent');
    expect(style!.background).toContain('padding-box');
    expect(style!.background).toContain('border-box');
    expect(style!.background).toContain('linear-gradient(90deg');
  });

  it('无填充时遮罩层是透明渐变，不会整块漏出边框渐变', () => {
    const style = gradientStrokeStyle({ color: '#f00', width: 2, paint: grad }, undefined);
    expect(style!.background).toMatch(/linear-gradient\(transparent, transparent\) padding-box/);
  });

  it('nodeVisualStyle 在渐变描边时覆盖 border 与 background', () => {
    const result = nodeVisualStyle({
      radius: 8,
      opacity: 1,
      style: { fill: { type: 'solid', color: '#eeeeee' }, stroke: { color: '#f00', width: 2, paint: grad } }
    });
    expect(result.borderColor).toBe('transparent');
    expect(result.background).toContain('border-box');
  });

  it('nodeVisualStyle 纯色描边不受影响', () => {
    const result = nodeVisualStyle({ radius: 0, opacity: 1, style: { stroke: { color: '#000000', width: 1 } } });
    expect(result.borderColor).toBe('#000000');
    expect(result.background).toBe('transparent');
  });
});

describe('textGradientStyle', () => {
  it('无渐变返回空对象', () => {
    expect(textGradientStyle(null)).toEqual({});
    expect(textGradientStyle(undefined)).toEqual({});
  });

  it('渐变文字输出 background-clip 与透明字色', () => {
    const style = textGradientStyle({
      type: 'linear',
      angle: 0,
      stops: [
        { pos: 0, color: '#ff0000' },
        { pos: 1, color: '#0000ff' }
      ]
    });
    expect(style.backgroundClip).toBe('text');
    expect(style.WebkitBackgroundClip).toBe('text');
    expect(style.color).toBe('transparent');
    expect(style.backgroundImage).toContain('linear-gradient');
  });
});

describe('paintToCanvas', () => {
  /** 最小 ctx 桩：记录 createLinearGradient / createRadialGradient 调用 */
  function stubCtx() {
    const gradients = { linear: [] as number[][], radial: [] as number[][], stops: [] as [number, string][] };
    const make = (...args: number[]) => {
      const api = { addColorStop: (pos: number, color: string) => gradients.stops.push([pos, color]) };
      // linear 四个参数，radial 六个参数
      (args.length === 4 ? gradients.linear : gradients.radial).push(args);
      return api;
    };
    return {
      ctx: { createLinearGradient: make, createRadialGradient: make } as unknown as CanvasRenderingContext2D,
      gradients
    };
  }

  it('solid 返回 rgba 串、none/image 返回 null', () => {
    const { ctx } = stubCtx();
    expect(paintToCanvas(ctx, { type: 'none' }, 10, 10)).toBeNull();
    expect(paintToCanvas(ctx, { type: 'image', url: 'a.png', fit: 'cover' }, 10, 10)).toBeNull();
    expect(paintToCanvas(ctx, { type: 'solid', color: '#ff0000', opacity: 0.5 }, 10, 10)).toBe('rgba(255, 0, 0, 0.5)');
  });

  it('linear 按 CSS 角度换算向量并写入色标', () => {
    const { ctx, gradients } = stubCtx();
    const result = paintToCanvas(
      ctx,
      {
        type: 'linear',
        angle: 90,
        stops: [
          { pos: 0, color: '#000000' },
          { pos: 1, color: '#ffffff', opacity: 0 }
        ]
      },
      100,
      50
    );
    expect(result).toBeTruthy();
    expect(gradients.linear.length).toBe(1);
    // angle=90 → 方向 (1,0)：起 x=50-50=0、止 x=100，y 都是中点 25
    expect(gradients.linear[0][0]).toBeCloseTo(0);
    expect(gradients.linear[0][2]).toBeCloseTo(100);
    expect(gradients.linear[0][1]).toBeCloseTo(25);
    expect(gradients.stops.map(s => s[1])).toEqual(['#000000', 'rgba(255, 255, 255, 0)']);
  });

  it('radial 用 center 换算圆心', () => {
    const { ctx, gradients } = stubCtx();
    paintToCanvas(
      ctx,
      { type: 'radial', center: { x: 0.25, y: 0.5 }, stops: [{ pos: 0, color: '#000000' }] },
      200,
      100
    );
    expect(gradients.radial[0][0]).toBeCloseTo(50);
    expect(gradients.radial[0][1]).toBeCloseTo(50);
  });
});
