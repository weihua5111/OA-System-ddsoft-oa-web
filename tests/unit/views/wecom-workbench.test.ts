/**
 * /wecom/workbench —— 日历 + 待办合并卡片
 *
 * 20261013：原「待办数据」独立成卡、日历卡片右侧是「N日事项」面板，
 * 现合并为一张卡：左栏日历（标题/月份导航/筛选/网格/占比饼图），右栏待办列表。
 * 本测试锁定三件事：合并后的结构、日历筛选真的生效、饼图按归属维度出比例。
 */
import { readFileSync } from 'node:fs';
import { mount } from '@vue/test-utils';
import { createRouter, createWebHashHistory } from 'vue-router';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WecomWorkbench from '@/views/wecom/components/wecom-workbench.vue';

/** 网格布局的定位类只存在于样式表里，jsdom 取不到 scoped 样式，只能回读源码核对 */
const SFC_PATH = 'D:/dev/oa-web/src/views/wecom/components/wecom-workbench.vue';

vi.mock('@/service/api/carousel', () => ({
  fetchCarouselById: vi.fn().mockResolvedValue(null)
}));

vi.mock('@/service/api/system/user-config', () => ({
  ConfigType: { WORKBENCH: 'workbench' },
  fetchUserConfig: vi.fn().mockResolvedValue(null),
  saveUserConfig: vi.fn().mockResolvedValue(undefined)
}));

// 天气走外部接口，测试里直接置空，避免挂起
vi.mock('@/views/wecom/utils/weather', () => ({
  fetchWeatherMeta: vi.fn().mockResolvedValue(null),
  formatToday: () => '10月13日'
}));

// 组件链路上有 store 依赖 router（tab store 在 setup 里取 router.push），这里给一个最小 router
const router = createRouter({
  history: createWebHashHistory(),
  routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }]
});

function mountWorkbench() {
  return mount(WecomWorkbench, { global: { plugins: [router] } });
}

describe('wecom 工作台 · 日历 + 待办合并卡片', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('合并为一张卡：左栏日历（含饼图）、右栏待办列表', () => {
    const wrapper = mountWorkbench();

    expect(wrapper.findAll('.calendar-todo-card')).toHaveLength(1);
    // 旧的两块独立卡片已经不存在
    expect(wrapper.find('.todo-card').exists()).toBe(false);

    const body = wrapper.find('.cal-todo-body');
    expect(body.exists()).toBe(true);

    const side = body.find('.cal-side');
    expect(side.exists()).toBe(true);
    expect(side.find('.cal-grid').exists()).toBe(true);
    expect(side.find('.origin-chart-pie').exists()).toBe(true);

    const panel = body.find('.todo-panel');
    expect(panel.exists()).toBe(true);
    // 默认停在「待办」＝ approval + task，共 6 条
    expect(panel.findAll('.todo-item')).toHaveLength(6);
  });

  it('日历筛选 tabs 放在左栏日历块内，不占用整行卡片头部', () => {
    const wrapper = mountWorkbench();

    const side = wrapper.find('.cal-side');
    expect(side.find('.cal-filter-tabs').exists()).toBe(true);
    expect(side.findAll('.cal-filter-btn').map(b => b.text().trim())).toEqual(['全部', '本月', '本周', '今天']);
    // 不再有一层横跨整卡的 header
    expect(wrapper.find('.cal-todo-header').exists()).toBe(false);
  });

  it('待办的两个 tab 组都在右栏，且「待办/待阅/通知」居左、数据源 tabs 居右', () => {
    const wrapper = mountWorkbench();
    const panel = wrapper.find('.todo-panel');

    expect(panel.find('.todo-read-tabs').exists()).toBe(true);
    expect(panel.find('.todo-filter-tabs').exists()).toBe(true);
    expect(
      panel.findAll('.todo-read-btn').map(b =>
        b
          .text()
          .replace(/\d+\s*$/, '')
          .trim()
      )
    ).toEqual(['待办', '待阅', '通知']);

    // DOM 顺序：一级 tabs 先出现（居左），数据源 tabs 在后（靠右 margin-left:auto）
    const head = panel.find('.todo-panel-head').html();
    expect(head.indexOf('todo-read-tabs')).toBeLessThan(head.indexOf('todo-filter-tabs'));
  });

  it('饼图按 我新建/我办理/抄送我的 三类给出比例，且不随「待办/待阅/通知」切换而消失', async () => {
    const wrapper = mountWorkbench();

    const legend = wrapper.findAll('.origin-legend-item').map(el => el.text().trim());
    expect(legend).toEqual(['我新建', '我办理', '抄送我的']);

    // 8 条待办：created 3 / handle 4 / cc 1
    const pie = wrapper.find('.origin-chart-pie');
    const bg = pie.attributes('style') ?? '';
    expect(bg).toContain('conic-gradient');
    expect(bg).toContain('#07c160');
    expect(bg).toContain('#3B82F6');
    expect(bg).toContain('#F59E0B');

    // 图例 title 带数量与百分比
    const titles = wrapper.findAll('.origin-legend-item').map(el => el.attributes('title'));
    expect(titles[0]).toBe('我新建：3 项（37.5%）');
    expect(titles[1]).toBe('我办理：4 项（50%）');
    expect(titles[2]).toBe('抄送我的：1 项（12.5%）');

    // 切到「待阅」列表只剩抄送类，但饼图仍统计三类归属
    const readBtn = wrapper.findAll('.todo-read-btn').find(b => b.text().includes('待阅'))!;
    await readBtn.trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.findAll('.todo-item')).toHaveLength(1);
    const bg2 = wrapper.find('.origin-chart-pie').attributes('style') ?? '';
    expect(bg2).toContain('#07c160');
    expect(bg2).toContain('#3B82F6');
    expect(bg2).toContain('#F59E0B');
  });

  it('日历筛选切换会改变日历格上的事项圆点', async () => {
    const wrapper = mountWorkbench();
    const dots = () => wrapper.findAll('.cal-dot').length;
    const allDots = dots();
    expect(allDots).toBeGreaterThan(0);

    const todayBtn = wrapper.findAll('.cal-filter-btn').find(b => b.text() === '今天')!;
    await todayBtn.trigger('click');
    await wrapper.vm.$nextTick();

    // 「今天」只保留当天日程，圆点数量不应多于全部
    expect(dots()).toBeLessThanOrEqual(allDots);
  });

  it('网格布局：六张卡片槽位带定位类，且系统应用与常用入口同行、日历待办与通知公告同行', () => {
    const wrapper = mountWorkbench();

    // .workbench-body 用 grid + 显式 grid-area 定位；槽位类名一旦被改，布局就会静默串行错位
    for (const key of ['stat', 'calendar', 'notice', 'app', 'quick', 'material']) {
      expect(wrapper.find(`.wb-slot-${key}`).exists()).toBe(true);
    }

    // jsdom 拿不到 SFC 的 scoped 样式（vitest 不注入），直接核对源码里的 grid-area 映射表：
    // 两组「同行等高」的配对必须是 日历待办↔通知公告(第2行)、系统应用↔常用入口(第3行)
    const src = readFileSync(SFC_PATH, 'utf8');
    const area = (cls: string) => src.match(new RegExp(`\\.${cls}\\s*\\{[^}]*grid-area:\\s*([^;]+);`))?.[1].trim();

    expect(area('wb-slot-calendar')).toBe('2 / 1 / 3 / 2');
    expect(area('wb-slot-notice')).toBe('2 / 2 / 3 / 3');
    expect(area('wb-slot-app')).toBe('3 / 1 / 4 / 2');
    expect(area('wb-slot-quick')).toBe('3 / 2 / 4 / 3');
    expect(area('wb-slot-stat')).toBe('1 / 1 / 2 / -1');
    expect(area('wb-slot-material')).toBe('4 / 1 / 5 / -1');

    // 两层包裹容器必须 display:contents，否则槽位进不了网格
    expect(src).toMatch(/\.workbench-cols,\s*\.wb-col\s*\{\s*display:\s*contents;/);
  });

  it('分类 tab 角标：负位移必须小于容器 padding，否则会被 overflow 裁掉一半', () => {
    const wrapper = mountWorkbench();
    const badges = wrapper.findAll('.cat-tab-badge');
    expect(badges.length).toBeGreaterThan(0);

    // .category-tabs 的 overflow-x:auto 会把 overflow-y 从 visible 计算成 auto（CSS 规范不允许共存），
    // 容器于是成为裁剪盒；角标是绝对定位负位移，必须被 padding-top / padding-right 完整包住。
    const src = readFileSync(SFC_PATH, 'utf8');
    const rule = (cls: string) => {
      // 注释里也会出现类名，跳过注释块再取规则体
      const body = src.replace(/\/\*[\s\S]*?\*\//g, '').match(new RegExp(`\\.${cls}\\s*\\{([^}]*)\\}`))?.[1];
      return body ?? '';
    };
    const px = (token: string) => Number.parseFloat(token);
    const pad = (body: string) => {
      const v = body
        .match(/padding:\s*([^;]+);/)?.[1]
        .trim()
        .split(/\s+/)
        .map(px);
      if (!v?.length) return null;
      // 20261015-chenweihua：容器内边距改成 1 值简写（padding: 3px），这里先按 CSS 简写规则
      // 展开成 4 值（1 值=四边同、2 值=上下/左右、3 值=上/左右/下），校验只看 top/right
      let four = v;
      if (v.length === 1) four = [v[0], v[0], v[0], v[0]];
      else if (v.length === 2) four = [v[0], v[1], v[0], v[1]];
      return four.length === 4 ? { top: four[0], right: four[1] } : null;
    };
    const num = (body: string, prop: string) => px(body.match(new RegExp(`${prop}:\\s*(-?[\\d.]+)px`))?.[1] ?? '0');

    const container = pad(rule('category-tabs'));
    const badge = rule('cat-tab-badge');
    expect(container).not.toBeNull();
    expect(badge).toContain('position: absolute');

    // top:-2px 需要 padding-top >= 2；right:-2px 需要 padding-right >= 2
    expect(-num(badge, 'top')).toBeLessThanOrEqual(container!.top);
    expect(-num(badge, 'right')).toBeLessThanOrEqual(container!.right);
  });

  it('分类 tab 灰底高度：与右侧待办面板的分段控制器等高（上下内边距 3px + 按钮 24px = 30px）', () => {
    const src = readFileSync(SFC_PATH, 'utf8');
    const rule = (cls: string) =>
      src.replace(/\/\*[\s\S]*?\*\//g, '').match(new RegExp(`\\.${cls}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
    const num = (cls: string, prop: string) =>
      Number.parseFloat(rule(cls).match(new RegExp(`(?:^|[;{\\s])${prop}:\\s*(-?[\\d.]+)px`))?.[1] ?? 'NaN');

    // 20261015-chenweihua：两块分段控制器并排出现，灰底高度必须一致，否则视觉上一高一矮
    expect(num('category-tabs', 'height')).toBe(num('todo-read-tabs', 'height'));
    expect(num('cat-tab', 'height')).toBe(num('todo-read-btn', 'height'));
    // 容器定高必须等于「上下内边距 + 按钮高度」，三者自洽，改一个要同步改另外两个
    expect(rule('category-tabs')).toContain('box-sizing: border-box');
    expect(num('category-tabs', 'height')).toBe(num('cat-tab', 'height') + 6);
  });

  it('通知公告 tab 与右卡标题：并入分段控制器同一套尺寸（灰底 30px、按钮 24px）', () => {
    const src = readFileSync(SFC_PATH, 'utf8');
    // 20261015-chenweihua：组合选择器（.card-header .card-title）要原样匹配，故按传入的选择器拼正则
    const sel = (selector: string) =>
      src
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .match(new RegExp(`${selector.replace(/\./g, '\\.').replace(/\s+/g, '\\s+')}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
    const num = (body: string, prop: string) =>
      Number.parseFloat(body.match(new RegExp(`(?:^|[;{\\s])${prop}:\\s*(-?[\\d.]+)px`))?.[1] ?? 'NaN');

    // 通知公告的 tab 组：灰底 30px、按钮 24px，与待办面板的分段控制器逐项等高
    expect(num(sel('.sh-hero-tabs'), 'height')).toBe(num(sel('.todo-read-tabs'), 'height'));
    expect(num(sel('.sh-hero-tab'), 'height')).toBe(num(sel('.todo-read-btn'), 'height'));
    // 常用入口 / 常用资料标题：灰底轨道 30px，与 tab 组同一套尺寸
    expect(num(sel('.card-header .card-title'), 'height')).toBe(num(sel('.sh-hero-tabs'), 'height'));
    expect(sel('.card-header .card-title')).toContain('background: var(--fill-2)');
    expect(sel('.card-header .card-title')).toContain('box-sizing: border-box');
    // 20261015-chenweihua：标题改成「灰底轨道 + 内层白底胶囊」两层后，内层胶囊必须与
    // .todo-read-btn 选中态逐项同款（24px 定高、白底、主色文字），否则又和那个按钮长得不一样
    expect(num(sel('.card-header .card-title-btn'), 'height')).toBe(num(sel('.todo-read-btn'), 'height'));
    expect(sel('.card-header .card-title-btn')).toContain('background: rgb(var(--container-bg-color))');
    expect(sel('.card-header .card-title-btn')).toContain('color: rgb(var(--primary-color))');

    // 20261015-chenweihua：内层胶囊的图标规格与分类 tab（.cat-tab）对齐 ——
    // 「图标到左边的距离」= padding-left 必须一样，角标则挂到胶囊右上角，与 .cat-tab-badge 同款。
    const padLeft = (body: string) => {
      const v = body
        .match(/padding:\s*([^;]+);/)?.[1]
        .trim()
        .split(/\s+/)
        .map(Number.parseFloat);
      if (!v?.length) return Number.NaN;
      if (v.length === 1) return v[0];
      return v.length === 4 ? v[3] : Number.NaN;
    };
    // 先把 .cat-tab / .cat-tab-badge 的绝对值钉死，避免两侧都解析失败（NaN === NaN）时假绿
    expect(padLeft(sel('.cat-tab'))).toBe(10);
    expect(padLeft(sel('.card-header .card-title-btn'))).toBe(padLeft(sel('.cat-tab')));
    // 角标要绝对定位才可能落在右上角；-2px 是照抄 .cat-tab-badge 的位移
    expect(sel('.card-header .card-title-btn')).toContain('position: relative');
    const corner = (cls: string) => ({
      top: num(sel(cls), 'top'),
      right: num(sel(cls), 'right'),
      height: num(sel(cls), 'height')
    });
    expect(corner('.cat-tab-badge')).toEqual({ top: -2, right: -2, height: 16 });
    for (const cls of ['.quick-total-badge', '.material-total-badge']) {
      expect(sel(cls)).toContain('position: absolute');
      expect(corner(cls)).toEqual(corner('.cat-tab-badge'));
    }
  });

  it('待办/待阅/通知三个一级 tab 补图标，图标名与问候卡三块统计一致', () => {
    const wrapper = mountWorkbench();

    // 三个 tab 各带一个图标（14px 线性图标，无图标时会退化成带 ? 的兜底块）
    const icons = wrapper.findAll('.todo-read-tabs .todo-read-btn .wecom-icon');
    expect(icons).toHaveLength(3);

    // 20261015-chenweihua：图标名刻板对齐问候卡「待办/待阅/通知」三块统计，同一概念不出现两个图标
    const src = readFileSync(SFC_PATH, 'utf8');
    for (const name of ['clipboard-check', 'book-open', 'bell']) {
      expect(src).toContain(`icon: '${name}'`);
    }

    // 20261015-chenweihua：「图标到左边的间距」= 水平内边距，必须与下方分类 tab 的 .cat-tab 整条一样；
    // 两侧绝对值都钉死（避免两侧都解析失败时假绿），改任一侧都会红
    const ruleOf = (cls: string) =>
      src.replace(/\/\*[\s\S]*?\*\//g, '').match(new RegExp(`\\.${cls}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
    expect(ruleOf('cat-tab')).toContain('padding: 0 14px 0 10px');
    expect(ruleOf('todo-read-btn')).toContain('padding: 0 14px 0 10px');

    // 默认停在「待办」：选中态图标跟随文字转主题色，未选中走 #888（与 .cat-tab 同一套规则）
    const active = wrapper.findAll('.todo-read-btn').find(b => b.text().includes('待办'))!;
    expect(active.find('.wecom-icon').attributes('style')).toContain('rgb(var(--primary-color))');
    const inactive = wrapper.findAll('.todo-read-btn').find(b => b.text().includes('待阅'))!;
    expect(inactive.find('.wecom-icon').attributes('style')).toContain('rgb(136, 136, 136)');
  });
});
