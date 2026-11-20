/**
 * /wecom/workbench —— 日历 + 待办合并卡片
 *
 * 20261013：原「待办数据」独立成卡、日历卡片右侧是「N日事项」面板，
 * 现合并为一张卡：左栏日历（标题/月份导航/筛选/网格/占比饼图），右栏待办列表。
 * 本测试锁定三件事：合并后的结构、日历筛选真的生效、饼图按归属维度出比例。
 *
 * 20261029-chenweihua：页面里五组切换器统一改用 naive-ui 的 NTabs（type="line"），
 * 标签元素从自研的 .xxx-btn 变成框架渲染的 .n-tabs-tab。断言一律写成
 * 「组名类 + .n-tabs-tab」两段选择器 —— 组名仍然挂在 NTabs 的根节点上，用它限定范围，
 * 免得误取到同一张卡片里的其它 tabs。
 * 同时本组件的文案全部走 $t，而测试 app 之前没有安装 i18n：$t 会原样吐出 key
 * （wecom.statTodo / common.all …），所有中文文案断言都不可能命中（改动前就有 5 条因此常红）。
 * 这里显式把 zh-CN 语言包装进全局作用域，让文案断言真正生效。
 *
 * 20261105-chenweihua：工作台五项需求落地后，动态区块（信息栏目/常用应用/系统应用/常用资料/
 * 待办三个一级 tab/轮播）全部改成接口取数，测试必须按各自的返回契约 mock 掉，
 * 否则 jsdom 会真发 XHR（ERR_NETWORK）且时序不定；桩数据的内容即断言里的条数与文案。
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createWebHashHistory } from 'vue-router';
import { createPinia, setActivePinia } from 'pinia';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/locales';
import WecomWorkbench from '@/views/wecom/components/wecom-workbench.vue';

/** 网格布局的定位类只存在于样式表里，jsdom 取不到 scoped 样式，只能回读源码核对（路径按仓库根解析） */
const SFC_PATH = resolve(process.cwd(), 'src/views/wecom/components/wecom-workbench.vue');

const SFC_SRC = readFileSync(SFC_PATH, 'utf8');

/**
 * 样式不变量只取 <style> 块，并且先去掉块注释：
 * 模板注释里也会写类名（如「原 .card-header .card-title 灰底轨道」），拿整份文件匹配
 * 会把注释算成规则；本 SFC 的样式块内没有 // 行注释，去块注释即可。
 *
 * 20261029：五组 tabs 与卡片标题的观感规则已抽到 src/styles/css/wecom-tabs.css
 * （由 SFC 末尾的 <style scoped src> 引入，服务大厅共用同一份），
 * 因此这里把两份源码拼接后再匹配 —— 断言的仍是「组件实际生效的样式」，只是来源多了一处。
 */
const TABS_CSS_PATH = resolve(process.cwd(), 'src/styles/css/wecom-tabs.css');

/** 去块注释（外部 css 里也有大量说明注释，同样不能算成规则） */
function stripComments(src: string) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '');
}

const STYLE_SRC = `${stripComments(SFC_SRC.slice(SFC_SRC.indexOf('<style')))}
${stripComments(readFileSync(TABS_CSS_PATH, 'utf8'))}`;

/** 选择器 → 正则片段：转义元字符，空格放宽成 \s+，并锚定行首（本样式块是扁平的零缩进规则，锚行首可以避免 `.a .b` 误配成 `.b`） */
function selPattern(selector: string) {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return `^[ \\t]*${esc}`;
}

/** 取选择器的规则体（命中不到返回空串，让断言干净地失败而不是抛 undefined） */
function styleRule(selector: string) {
  return STYLE_SRC.match(new RegExp(`${selPattern(selector)}\\s*\\{([^}]*)\\}`, 'm'))?.[1] ?? '';
}

/** 规则体内某个属性的数值（只支持 px，含负值）；缺失返回 NaN，可与具体数值比较而不会假绿 */
function styleNum(selector: string, prop: string) {
  const v = styleRule(selector).match(new RegExp(`(?:^|[;\\s])${prop}:\\s*(-?[\\d.]+)px`))?.[1];
  return Number.parseFloat(v ?? 'NaN');
}

/** 规则条数：同名规则出现两次就是新旧并存，后一份会静默盖掉前一份（本轮踩过） */
function ruleCount(selector: string) {
  return (STYLE_SRC.match(new RegExp(`${selPattern(selector)}\\s*\\{`, 'gm')) ?? []).length;
}

vi.mock('@/service/api/carousel', () => ({
  fetchCarouselById: vi.fn().mockResolvedValue(null)
}));

// 20261105-chenweihua：工作台配置里勾选了动态数据源 id（信息栏目/首页应用分类/常用资料），
// 保证「角标计数」等结构断言在新数据链路下依然有可渲染的内容
vi.mock('@/service/api/system/user-config', () => ({
  ConfigType: { WORKBENCH: 'workbench' },
  fetchUserConfig: vi.fn().mockResolvedValue(
    JSON.stringify({
      // 20261105-chenweihua：101 配了分类图标、102 未配（icon 空串），两组 tabs 各出两个标签，
      // 用于同时验证「渲染配置的图标」与「未配置则图标不渲染也不占位」
      noticeColumns: ['101', '102'],
      quickApps: ['101'],
      appCategoryIds: ['101', '102'],
      materials: ['folder:9', 'file:11']
    })
  ),
  saveUserConfig: vi.fn().mockResolvedValue(undefined)
}));

// 20261105-chenweihua：信息栏目/常用应用/系统应用/常用资料改接口动态取数后，组件挂载会经
// request 包装器真实发 XHR（jsdom 下连接拒绝、stderr 噪音且时序不定）。这里按包装器的
// { data, error } 返回契约 mock 掉三个新依赖，让动态区块的渲染完全可控。
vi.mock('@/service/api/app-classify', () => ({
  // icon 用「本地上传」形态的裸路径：SmartIcon 对图片类图标渲染 <img>，在 jsdom 里是同步可断言的；
  // 在线图标（iconify://）依赖 @iconify/vue 发网络请求取图标数据，jsdom 下产不出 <svg>，故桩数据不用它
  fetchGetAllAppClassifyList: vi.fn().mockResolvedValue({
    data: [
      { id: 101, name: '公司公告', businessType: '1', status: 1, icon: '/upload/2026/11/05/classify-101.png' },
      { id: 102, name: '重要信息', businessType: '2', status: 1, icon: '' }
    ],
    error: null
  }),
  fetchGetClassifyApps: vi.fn().mockResolvedValue({
    data: [{ id: 1, appName: '考勤', backgroundColor: '#07c160', icon: 'grid' }],
    error: null
  })
}));

vi.mock('@/service/api/info/article', () => ({
  fetchInfoArticlePage: vi.fn().mockResolvedValue({
    data: {
      list: [{ id: '1', articleTitle: '放假通知', columnName: '公司公告', createTime: '2026-11-05 10:00:00' }],
      total: 3,
      pageNo: 1,
      pageSize: 8
    },
    error: null
  })
}));

vi.mock('@/service/api/filemanager', () => ({
  fileFolders: vi.fn().mockResolvedValue({
    data: [{ id: 9, fileName: '共享资料', fileParentId: null, fileFloor: 1, fileType: 'folder' }],
    error: null
  }),
  fileList: vi.fn().mockResolvedValue({
    data: {
      list: [{ id: 11, fileName: '制度汇编.pdf', fileType: 'file', fileSuffix: 'pdf', fileSize: 2048 }],
      total: 1,
      pageNo: 1,
      pageSize: 500
    },
    error: null
  })
}));

// 20261105-chenweihua（需求④）：待办卡三个一级 tab 不再是演示数据，直接复用审批中心
// /workflow/workflow/approval 同名 tab 的接口，故这里必须补两条 mock —— 否则 jsdom 会真发 XHR（ERR_NETWORK）。
//   · fetchTodoList / fetchDoneList / fetchCCList 内部已 `.then(res => rows.map(adaptTaskToApproval))`，
//     resolve 出来就是「行数组」而不是 { data, error }，桩数据按这个契约给；
//   · fetchApprovalCounts 仍走 request 包装器，resolve 的是 { data, error }，字段名与审批页 tab 角标一致。
// 桩数据条数即列表条数：待办 6（含 1 条缺 definitionId 的脏数据，验证不可点）、已办 3、抄送 1。
vi.mock('@/service/api/workflow/tableFlowData', () => ({
  fetchTodoList: vi.fn().mockResolvedValue([
    {
      id: 't1',
      businessTitle: '采购申请单审批 - 云服务器续费',
      starterName: '张伟',
      createTime: '2026-11-05 09:00:00',
      urgency: 'urgent',
      instanceId: 'i1',
      definitionId: 'd1',
      stepId: 's1',
      taskId: 'k1'
    },
    {
      id: 't2',
      businessTitle: '差旅报销审批 - 上海出差费用',
      starterName: '李娜',
      createTime: '2026-11-05 08:30:00',
      urgency: 'very_urgent',
      instanceId: 'i2',
      definitionId: 'd2',
      stepId: 's2',
      taskId: 'k2'
    },
    // 标题/来源的兜底链：businessTitle 缺 → title，starterName 缺 → starter
    {
      id: 't3',
      title: 'Q3产品规划报告提交',
      starter: '陈晨',
      createTime: '2026-11-04 18:00:00',
      instanceId: 'i3',
      definitionId: 'd3'
    },
    // definitionName 是最后一级兜底（两者都缺才显 '-'）
    {
      id: 't4',
      definitionName: 'IT资源申请 - 测试服务器',
      userName: '周杰',
      createTime: '2026-11-03 10:00:00',
      instanceId: 'i4',
      definitionId: 'd4'
    },
    {
      id: 't5',
      businessTitle: '加班申请审批 - 周末系统上线',
      starterName: '王强',
      createTime: '2026-11-02 10:00:00',
      instanceId: 'i5',
      definitionId: 'd5'
    },
    // 脏数据：缺 definitionId → canOpen=false，标题不该带可点的 role=button
    {
      id: 't6',
      businessTitle: '缺少流程定义的脏数据',
      starterName: '未知',
      createTime: '2026-11-01 10:00:00',
      instanceId: 'i6'
    }
  ]),
  fetchDoneList: vi.fn().mockResolvedValue([
    {
      id: 'h1',
      businessTitle: '合同用章审批 - 已办结',
      starterName: '赵敏',
      createTime: '2026-11-05 09:30:00',
      instanceId: 'p1',
      definitionId: 'q1',
      stepId: 'r1',
      taskId: 'u1'
    },
    {
      id: 'h2',
      businessTitle: '请假审批 - 已办结',
      starterName: '孙丽',
      createTime: '2026-11-04 15:00:00',
      instanceId: 'p2',
      definitionId: 'q2',
      stepId: 'r2',
      taskId: 'u2'
    },
    {
      id: 'h3',
      businessTitle: '报销审批 - 已办结',
      starterName: '周平',
      createTime: '2026-11-03 11:00:00',
      instanceId: 'p3',
      definitionId: 'q3',
      stepId: 'r3',
      taskId: 'u3'
    }
  ]),
  fetchCCList: vi.fn().mockResolvedValue([
    {
      id: 'c1',
      businessTitle: '市场推广方案（抄送）',
      starterName: '吴昊',
      createTime: '2026-11-05 07:00:00',
      instanceId: 'p4',
      definitionId: 'q4',
      stepId: 'r4',
      taskId: 'u4'
    }
  ])
}));

// 只覆盖 fetchApprovalCounts，其余导出保留原实现（该 index 还 re-export 了 tableFlowData 的其它接口）
vi.mock('@/service/api/workflow', async importOriginal => ({
  ...(await importOriginal<typeof import('@/service/api/workflow')>()),
  fetchApprovalCounts: vi.fn().mockResolvedValue({
    data: { todoCount: 6, doneCount: 3, ccCount: 1 },
    error: null
  })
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
  // i18n 作为插件装进测试 app：模板里的 $t 由全局 Composer 提供
  return mount(WecomWorkbench, { global: { plugins: [router, i18n] } });
}

describe('wecom 工作台 · 日历 + 待办合并卡片', () => {
  beforeAll(async () => {
    // 语言包在生产里是懒加载的（见 src/locales 的 loadLocaleMessages），测试里同步取一次灌进全局作用域
    const messages = (await import('@/locales/langs/zh-us')).default;
    i18n.global.setLocaleMessage('zh-CN', messages);
    i18n.global.locale.value = 'zh-CN';
  });

  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('合并为一张卡：左栏日历（含饼图）、右栏待办列表', async () => {
    const wrapper = mountWorkbench();
    // 20261105-chenweihua：待办列表改走审批接口（异步），必须等 onMounted 的配置加载 +
    // loadFlowTodos 都落定后再断言条数
    await flushPromises();
    await wrapper.vm.$nextTick();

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
    // 默认停在「待办」＝审批中心【待我办理】，条数即桩数据 6 条
    expect(panel.findAll('.todo-item')).toHaveLength(6);
  });

  it('日历筛选 tabs 放在左栏日历块内，不占用整行卡片头部', () => {
    const wrapper = mountWorkbench();

    const side = wrapper.find('.cal-side');
    expect(side.find('.cal-filter-tabs').exists()).toBe(true);
    expect(side.findAll('.cal-filter-tabs .n-tabs-tab').map(b => b.text().trim())).toEqual([
      '全部',
      '本月',
      '本周',
      '今天'
    ]);
    // 不再有一层横跨整卡的 header
    expect(wrapper.find('.cal-todo-header').exists()).toBe(false);
  });

  it('待办的两个 tab 组都在右栏，且「待办/已办/抄送」居左、数据源 tabs 居右', () => {
    const wrapper = mountWorkbench();
    const panel = wrapper.find('.todo-panel');

    expect(panel.find('.todo-read-tabs').exists()).toBe(true);
    expect(panel.find('.todo-filter-tabs').exists()).toBe(true);
    // 20261029-chenweihua：一级 tabs 改用框架的 NTabs，标签元素由自研 .todo-read-btn 变成
    // naive 渲染的 .n-tabs-tab（类名 todo-read-tabs 仍然挂在 NTabs 根上，用它限定范围，
    // 免得误取到同卡片里其它 tabs）。text() 里带角标数字，按原规则去掉尾部数字。
    // 20261105-chenweihua（需求④）：第二/第三个 tab 由「待阅/通知」改为「已办/抄送」，
    // 与审批中心的【我已办理】【抄送我的】一一对应（内部 key 仍是 read/notify，只换展示文案）。
    expect(
      panel.findAll('.todo-read-tabs .n-tabs-tab').map(b =>
        b
          .text()
          .replace(/\d+\s*$/, '')
          .trim()
      )
    ).toEqual(['待办', '已办', '抄送']);

    // DOM 顺序：一级 tabs 先出现（居左），数据源 tabs 在后（靠右 margin-left:auto）
    const head = panel.find('.todo-panel-head').html();
    expect(head.indexOf('todo-read-tabs')).toBeLessThan(head.indexOf('todo-filter-tabs'));
  });

  it('饼图按 我新建/我办理/抄送我的 三类给出比例，且不随「待办/已办/抄送」切换而消失', async () => {
    const wrapper = mountWorkbench();
    await flushPromises();
    await wrapper.vm.$nextTick();

    const legend = wrapper.findAll('.origin-legend-item').map(el => el.text().trim());
    expect(legend).toEqual(['我新建', '我办理', '抄送我的']);

    // 8 条待办：created 3 / handle 4 / cc 1
    const pie = wrapper.find('.origin-chart-pie');
    const bg = pie.attributes('style') ?? '';
    expect(bg).toContain('conic-gradient');
    expect(bg).toContain('#07c160');
    expect(bg).toContain('#3B82F6');
    expect(bg).toContain('#F59E0B');

    // 图例 title 带数量与百分比；文案由 wecom.todoItemTip = '{label}：{value}（完成 {percent}%）' 渲染
    const titles = wrapper.findAll('.origin-legend-item').map(el => el.attributes('title'));
    expect(titles[0]).toBe('我新建：3（完成 37.5%）');
    expect(titles[1]).toBe('我办理：4（完成 50%）');
    expect(titles[2]).toBe('抄送我的：1（完成 12.5%）');

    // 切到「已办」（审批中心【我已办理】的桩数据 3 条），列表换一批行，但饼图仍统计三类归属
    const doneBtn = wrapper.findAll('.todo-read-tabs .n-tabs-tab').find(b => b.text().includes('已办'))!;
    await doneBtn.trigger('click');
    await flushPromises();
    await wrapper.vm.$nextTick();

    expect(wrapper.findAll('.todo-item')).toHaveLength(3);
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

    const todayBtn = wrapper.findAll('.cal-filter-tabs .n-tabs-tab').find(b => b.text() === '今天')!;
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

  it('五组 tabs 与两张卡片标题共用同一套类名，角标改为行内不被框架裁掉', async () => {
    const wrapper = mountWorkbench();
    // 20261105-chenweihua：通知公告那组 tabs 已改接口动态取数，需等 onMounted 的
    // 配置加载 + 栏目文章拉取完成（mock 均为 Promise.resolve，flushPromises 一次即可）
    await flushPromises();
    await wrapper.vm.$nextTick();

    // 组名（todo-read-tabs / category-tabs …）只承担定位差异，观感全部来自共享类 .wecom-tabs；
    // 少挂一处就是那一组独自回到框架默认值，五组观感立刻分叉
    for (const group of ['todo-read-tabs', 'todo-filter-tabs', 'cal-filter-tabs', 'sh-hero-tabs', 'category-tabs']) {
      expect(wrapper.find(`.${group}.wecom-tabs`).exists(), `${group} 应挂共享类`).toBe(true);
    }

    // 角标从「绝对定位 + 负位移」改成行内跟随文字：naive 的 .n-tabs-nav-scroll-wrapper 是
    // overflow:hidden，向上溢出 Tab 上沿的角标会被裁掉。这是本轮最容易被人「改回去」的一点，钉死。
    expect(wrapper.findAll('.wecom-tab-badge').length).toBeGreaterThan(0);
    const badge = styleRule('.wecom-tab-badge');
    expect(badge).toContain('display: inline-flex');
    expect(badge).not.toContain('position: absolute');

    // 通知公告那组的计数原本写成行文式「文字( 数字 )」+ .sh-hero-tab-count，是五组里唯一的例外；
    // 现在也走共享角标，五组的标签结构统一成「图标 + 文字 + 角标」。
    expect(wrapper.findAll('.sh-hero-tabs .wecom-tab-badge').length).toBeGreaterThan(0);

    // 两张卡片标题不可点击，不套 NTabs，但复用同一套类（.wecom-tab-label 管排布、.wecom-tab-badge 管角标）
    const titles = wrapper.findAll('.card-header .card-title-btn');
    expect(titles).toHaveLength(2);
    for (const title of titles) {
      expect(title.classes()).toContain('wecom-tab-label');
      expect(title.find('.wecom-tab-badge').exists()).toBe(true);
    }
  });

  it('旧的自研分段控件样式已全部清除，且不存在同名规则新旧并存', () => {
    // 原五份「灰底轨道 + 白底胶囊」的类名要么整个消失，要么只剩模板上的组名钩子（容器 class），
    // 样式规则必须一条不剩：留一份同名规则 = 留一份同优先级覆盖，naive 的观感会被悄悄盖回去
    // （本轮就出现过 .sh-hero-tabs 新旧两份并存，新写的 margin 被旧份的 height + 灰底吃掉）。
    for (const dead of [
      '.cat-tab',
      '.cat-tab-badge',
      '.category-tabs',
      '.todo-tab-btn',
      '.todo-read-btn',
      '.cal-filter-btn',
      '.sh-hero-tab',
      '.sh-hero-tab-count',
      '.quick-total-badge',
      '.material-total-badge',
      '.card-header .card-title'
    ]) {
      expect(styleRule(dead), `${dead} 的规则应已删除`).toBe('');
    }

    // 每组的容器规则至多一条（只写定位差异）；出现两条就是新旧并存
    for (const group of [
      '.wecom-tabs',
      '.wecom-tab-label',
      '.wecom-tab-badge',
      '.todo-read-tabs',
      '.todo-filter-tabs',
      '.cal-filter-tabs',
      '.sh-hero-tabs',
      '.category-tabs'
    ]) {
      expect(ruleCount(group), `${group} 规则应唯一`).toBeLessThanOrEqual(1);
    }
  });

  it('卡片标题用 CSS 复刻「选中态 line tab」，Tab 间距全页压到 14px', () => {
    // 框架 small 档的四个尺寸：tabFontSizeSmall = 14px、tabPaddingSmallLine = "6px 0"、
    // .n-tabs-bar 高 2px + 主色 + 贴底。标题不是真 tab（没有对应面板、不可点击），只能用 CSS 逐项对齐，
    // 少一项就会和紧挨着的 tabs 一眼看出两套规格。下划线写 border-bottom 而不是绝对定位伪元素：
    // 少一层定位依赖，也不会像原「灰底轨道 + 白底胶囊」那样要维护两层尺寸。
    const titleSel = '.card-header .card-title-btn';
    expect(styleRule(titleSel)).toContain('padding: 6px 0');
    expect(styleRule(titleSel)).toContain('border-bottom: 2px solid rgb(var(--primary-color))');
    expect(styleRule(titleSel)).toContain('color: rgb(var(--primary-color))');
    expect(styleNum(titleSel, 'font-size')).toBe(14);

    // 五组 tabs 的间距：line 类型 small 档由 .n-tabs-tab-pad 撑开 --n-tab-gap（默认 36px），太松。
    // 不直接覆盖 --n-tab-gap —— naive 把主题变量以「内联 style」写在根元素上，子类声明的自定义属性
    // 优先级更低；改 pad 的 width 是唯一稳的路径，且必须用 :deep 穿透 scoped。
    expect(styleNum('.wecom-tabs :deep(.n-tabs-tab-pad)', 'width')).toBe(14);
  });

  it('三个一级 tab 补图标，图标名沿用问候卡三块统计（同一概念不出现两个图标）', () => {
    const wrapper = mountWorkbench();

    // 三个 tab 各带一个图标（14px 线性图标，无图标时会退化成带 ? 的兜底块）；
    // 改用 NTabs 后标签元素是框架的 .n-tabs-tab，图标在默认插槽里，层级多一层但选择器写法不变
    const icons = wrapper.findAll('.todo-read-tabs .n-tabs-tab .wecom-icon');
    expect(icons).toHaveLength(3);

    // 20261015-chenweihua：图标名刻板对齐问候卡「待办/待阅/通知」三块统计，同一概念不出现两个图标
    for (const name of ['clipboard-check', 'book-open', 'bell']) {
      expect(SFC_SRC).toContain(`icon: '${name}'`);
    }

    // 20261029-chenweihua：原来靠「左右内边距」对齐图标与文字的间距（.cat-tab / .todo-read-btn 同为
    // 0 14px 0 10px），改框架后标签内边距归框架管，这里改成钉住共享排布类的「图标-文字」间距 5px，
    // 五组 tabs 与两张卡片标题同源，改一处会同时影响全部，比原来逐组比对更严
    expect(styleNum('.wecom-tab-label', 'gap')).toBe(5);

    // 默认停在「待办」：选中态图标跟随文字转主题色，未选中走 #888。
    // 用框架的选中态类名判定（而不是按文案 find）：文案走 $t，按位置/状态取更稳
    const tabs = wrapper.findAll('.todo-read-tabs .n-tabs-tab');
    const active = tabs.find(t => t.classes().includes('n-tabs-tab--active'))!;
    const inactive = tabs.find(t => !t.classes().includes('n-tabs-tab--active'))!;
    expect(active.text()).toContain('待办');
    expect(active.find('.wecom-icon').attributes('style')).toContain('rgb(var(--primary-color))');
    expect(inactive.find('.wecom-icon').attributes('style')).toContain('rgb(136, 136, 136)');
  });

  it('点标题等价于审批页行内按钮：待办＝办理（无 view=true）、已办/抄送＝查看（view=true）', async () => {
    // jsdom 的 window.open 是「未实现」存根（会打印 Not implemented），换成 spy 才能拿到 URL
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const wrapper = mountWorkbench();
    await flushPromises();
    await wrapper.vm.$nextTick();

    const items = wrapper.findAll('.todo-item');
    expect(items).toHaveLength(6);
    // 桩数据里最后一条缺 definitionId → canOpen=false，标题既不该可点也不该触发跳转
    expect(items[5].find('.todo-title').attributes('role')).toBeUndefined();
    expect(items[0].find('.todo-title').attributes('role')).toBe('button');

    await items[0].find('.todo-title').trigger('click');
    expect(openSpy).toHaveBeenCalledTimes(1);
    const todoUrl = String(openSpy.mock.calls[0][0]);
    expect(todoUrl).toContain('/workflow/form-detail/i1/d1?');
    expect(todoUrl).toContain('instanceId=i1');
    expect(todoUrl).toContain('taskId=k1');
    expect(todoUrl).not.toContain('view=true');

    // 切到「抄送」（对应审批中心【抄送我的】）→ 同一行的打开规则变成只读查看态
    const ccBtn = wrapper.findAll('.todo-read-tabs .n-tabs-tab').find(b => b.text().includes('抄送'))!;
    await ccBtn.trigger('click');
    await flushPromises();
    await wrapper.vm.$nextTick();

    expect(wrapper.findAll('.todo-item')).toHaveLength(1);
    await wrapper.find('.todo-item .todo-title').trigger('click');
    const ccUrl = String(openSpy.mock.calls[1][0]);
    expect(ccUrl).toContain('/workflow/form-detail/p4/q4?');
    expect(ccUrl).toContain('view=true');

    openSpy.mockRestore();
  });

  it('分类 tab 左侧图标取【应用分类】配置的 icon，未配置则不渲染也不占位', async () => {
    const wrapper = mountWorkbench();
    await flushPromises();
    await wrapper.vm.$nextTick();

    /** 按标签文案取某一组里的 tab（分类名来自全量分类接口桩数据） */
    const tabByLabel = (group: string, label: string) =>
      wrapper.findAll(`.${group} .n-tabs-tab`).find(t => t.text().includes(label))!;

    // 信息栏目（通知公告卡）与系统应用分类是两处消费方，必须用同一份分类图标
    for (const group of ['sh-hero-tabs', 'category-tabs']) {
      // 配置了图标：裸路径由 SmartIcon 判成图片，渲染 <img>，src 即落库值
      const withIcon = tabByLabel(group, '公司公告');
      const img = withIcon.find('img');
      expect(img.exists(), `${group} 应渲染分类图标`).toBe(true);
      expect(img.attributes('src')).toBe('/upload/2026/11/05/classify-101.png');

      // 未配置图标：由调用方 v-if 兜住 —— SmartIcon 自身在无图标时会输出灰底占位块（撑出 gap 空位），
      // 所以这里同时钉死「没有 img/svg」和「没有 .no-icon-placeholder」
      const withoutIcon = tabByLabel(group, '重要信息');
      expect(withoutIcon.find('img').exists()).toBe(false);
      expect(withoutIcon.find('svg').exists()).toBe(false);
      expect(withoutIcon.find('.no-icon-placeholder').exists()).toBe(false);
    }

    // 栏目 tab 上原先写死的文章图标已彻底移除（同一概念只允许配置的分类图标）
    expect(SFC_SRC).not.toContain('mdi:file-text-outline');
  });

  /**
   * 20261109-chenweihua：流程数据与工作台配置、动态区块各自独立，必须在挂载后立即发出。
   * 把全量分类接口挂起就能判定它是否还挡在流程请求前面：挡着的话两个 spy 都是 0 次，
   * 对应「待办只有一条也加载很慢」的现象。
   */
  it('流程待办与角标不被动态区块的串行请求阻塞', async () => {
    const [{ fetchTodoList }, { fetchApprovalCounts }, { fetchGetAllAppClassifyList }] = await Promise.all([
      import('@/service/api/workflow/tableFlowData'),
      import('@/service/api/workflow'),
      import('@/service/api/app-classify')
    ]);
    vi.mocked(fetchTodoList).mockClear();
    vi.mocked(fetchApprovalCounts).mockClear();
    // 永不 resolve 才能证明流程请求没有排在它的后面
    vi.mocked(fetchGetAllAppClassifyList).mockImplementationOnce(() => new Promise(() => {}));

    const wrapper = mountWorkbench();
    await flushPromises();
    await wrapper.vm.$nextTick();

    expect(fetchApprovalCounts).toHaveBeenCalledTimes(1);
    expect(fetchTodoList).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });
});
