<!--
  20261214-chenweihua：日历 + 待办合并卡片。
  由 wecom-workbench.vue 的原地实现整体抽出（模板 / 逻辑 / 样式逐份搬移，观感与取数口径不变），
  抽出后有两个宿主：
   1. /wecom/workbench 的 wb-slot-calendar 槽位，仍由 wbConfig.todoCalendarCard 开关控制是否渲染；
   2. 页面设计器（/studio）素材栏的「待办数据」—— 设计器不再另写一套静态还原，
      工作台改版时画布自动跟着变，与办事大厅 wecom-hall、综合应用 wecom-apps 同一做法。
  卡片自带 .main-card 那一套外壳取值，脱离工作台的样式作用域也能原样显示；
  设计器画布走 embedded 模式，外壳交给素材节点盒，见下方 Props.embedded 注释。
-->
<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { NTab, NTabs } from 'naive-ui';
import dayjs from 'dayjs';
import { type FlowApprovalData, fetchCCList, fetchDoneList, fetchTodoList } from '@/service/api/workflow/tableFlowData';
// NTabs 通用辅助：value 类型收窄 + 下划线首帧兜底，与工作台其余 tab 组同一份实现
import { onTabChange, syncTabsBar } from '@/composables/use-line-tabs';
import { $t } from '@/locales';
import { type TodoOrigin } from '../data';
// 角标 / 占比饼图的归属数与工作台顶部「待办 N 项」共用一份取数口径
import { type TodoReadFilter, useFlowTaskCounts } from '../composables/use-flow-task-counts';
import WecomIcon from './WecomIcon.vue';

/**
 * 20261214-chenweihua
 * embedded：卡片外壳（背景 / 圆角 / 描边 / 阴影 / hover 上浮）是否由本组件自己画。
 *  - false（缺省）：工作台。卡片是页面上的一张独立卡，外壳归自己。
 *  - true：设计器画布的「待办数据」素材。素材节点盒 .studio-node__body 已统一给了
 *    背景与圆角（圆角在设计器样式面板按节点设置），卡片再画一份就会出现「套两层背景、
 *    内层还多一个自己的圆角」。置 true 只剥外壳，内边距与卡内布局一律不动。
 */
interface Props {
  embedded?: boolean;
}
defineProps<Props>();

/* ── 日历 ── */
const calDate = ref(new Date());
const calYear = computed(() => calDate.value.getFullYear());
const calMonth = computed(() => calDate.value.getMonth());

const weekDays = [
  $t('wecom.weekSun'),
  $t('wecom.weekMon'),
  $t('wecom.weekTue'),
  $t('wecom.weekWed'),
  $t('wecom.weekThu'),
  $t('wecom.weekFri'),
  $t('wecom.weekSat')
];

interface CalEvent {
  day: number;
  title: string;
  time: string;
  color: string;
}
const calEvents: CalEvent[] = [
  { day: 7, title: $t('wecom.calEventProductReview'), time: '10:00-11:30', color: '#3B82F6' },
  { day: 7, title: $t('wecom.calEventWeeklyMeeting'), time: '14:00-15:00', color: '#07c160' },
  { day: 8, title: $t('wecom.calEventTechShare'), time: '16:00-17:00', color: '#F59E0B' },
  { day: 12, title: $t('wecom.calEventProjectReview'), time: '09:30-11:00', color: '#8B5CF6' },
  { day: 15, title: $t('wecom.calEventClientVisit'), time: '14:00-15:30', color: '#EF4444' }
];

const calendarGrid = computed(() => {
  const year = calYear.value;
  const month = calMonth.value;
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
  const rows: { day: number; isToday: boolean; hasEvent: boolean }[][] = [];
  let week: { day: number; isToday: boolean; hasEvent: boolean }[] = [];
  // 循环自增用 +=1 以满足 no-plusplus，语义不变
  for (let i = 0; i < firstDay; i += 1) week.push({ day: 0, isToday: false, hasEvent: false });
  for (let d = 1; d <= daysInMonth; d += 1) {
    const ds = `${year}-${month}-${d}`;
    week.push({ day: d, isToday: ds === todayStr, hasEvent: calEvents.some(e => e.day === d) });
    if (week.length === 7) {
      rows.push(week);
      week = [];
    }
  }
  if (week.length) {
    while (week.length < 7) week.push({ day: 0, isToday: false, hasEvent: false });
    rows.push(week);
  }
  return rows;
});

const selectedDay = ref(new Date().getDate());

/* ── 待办分类 ── */
const todoReadFilter = ref<TodoReadFilter>('todo');

/* ── 一级 tab：待办 / 已办 / 抄送 ── */
/* 一级 tab 图标与顶部问候卡「待办/待阅/通知」统计保持一致（clipboard-check / book-open / bell）；
 * 内部 key 仍沿用 'read'/'notify' —— 改 key 会牵动顶部统计与饼图口径。 */
const todoReadTabs = [
  { key: 'todo' as TodoReadFilter, label: $t('wecom.statTodo'), icon: 'clipboard-check' },
  { key: 'read' as TodoReadFilter, label: $t('wecom.statDone'), icon: 'book-open' },
  { key: 'notify' as TodoReadFilter, label: $t('wecom.statCc'), icon: 'bell' }
];

/**
 * 全页 tab 栏统一用 naive-ui NTabs（type="line"），syncTabsBar / onTabChange 见 @/composables/use-line-tabs。
 * 用法：:ref="syncTabsBar" + :value + @update:value；onXxxChange = onTabChange(state) 必须紧跟 state 声明（否则踩 TDZ）。
 */

/** 一级 tab（待办/待阅/通知）切换 */
const onReadTabChange = onTabChange(todoReadFilter);

/* 待办卡列表取审批真实数据，一级 tab 与 /workflow/workflow/approval 三个 tab 一一对应：
 * 待办→fetchTodoList（办理）、已办→fetchDoneList（view=true）、抄送→fetchCCList（只读）。 */

/** 列表行视图模型：审批行 → 工作台一行的 4 列（类型点 / 标题 / 来源 / 时间） */
interface FlowTodoRow {
  id: string;
  title: string;
  from: string;
  time: string;
  /** 紧急程度档位：'' 不显标签，urgent 预警橙「紧急」，very_urgent 红色「非常紧急」 */
  urgency: UrgencyTag;
  /** 行首类型点颜色，按一级 tab 固定（办理绿 / 办结蓝 / 抄送紫） */
  color: string;
  /** instanceId 或 definitionId 缺失的脏数据不可点，否则会打开空白的 form-detail */
  canOpen: boolean;
  /** 原行数据，点击时按审批页 handleView 的字段口径拼跳转 URL */
  raw: FlowApprovalData;
}

/**
 * 20261128-chenweihua：工作台待办/已办/抄送卡片每个 tab 只拉这么多条预览数据。
 * 卡片高度固定、列表区 .todo-list 卡内滚动，可见约 5~6 行；原先走接口默认 pageSize=1000，
 * 首页首屏要下载上千条待办并渲染上千个 DOM 节点，主线程被长时间占住，
 * 连带同页其它请求（页面总请求 20+）全部排队十几秒。
 * 这里按「够滚动查看」取 100 条（与审批页每页最大档位一致），完整列表仍走审批中心/待办页
 * （那边独立分页，口径不变）；各 tab 角标取 /workflow/task/counts 的真实总数，不受此条数影响。
 */
const WORKBENCH_FLOW_PREVIEW_SIZE = 100;

/** 一级 tab → 取数接口（无关键词，userId 由 tableFlowData 内部 buildTaskQuery 统一带上） */
const FLOW_TAB_FETCHER: Record<TodoReadFilter, () => Promise<FlowApprovalData[]>> = {
  todo: () => fetchTodoList(undefined, WORKBENCH_FLOW_PREVIEW_SIZE),
  read: () => fetchDoneList(undefined, WORKBENCH_FLOW_PREVIEW_SIZE),
  notify: () => fetchCCList(undefined, WORKBENCH_FLOW_PREVIEW_SIZE)
};

/** 一级 tab → 行首类型点颜色 */
const FLOW_TAB_DOT: Record<TodoReadFilter, string> = {
  todo: '#07c160',
  read: '#3B82F6',
  notify: '#8B5CF6'
};

/**
 * 时间列：当天只显「HH:mm」，当年显「MM-DD HH:mm」，跨年显完整日期。
 * 用 dayjs 而非 new Date —— 后端返回 "yyyy-MM-dd HH:mm:ss"，Safari 直接解析会得到 Invalid Date。
 */
function formatFlowTime(raw?: string): string {
  if (!raw) return '';
  const d = dayjs(raw);
  if (!d.isValid()) return '';
  const now = dayjs();
  if (d.isSame(now, 'day')) return d.format('HH:mm');
  return d.format(d.isSame(now, 'year') ? 'MM-DD HH:mm' : 'YYYY-MM-DD');
}

/** 行内紧急标签档位：urgent=预警橙，very_urgent=红（与审批页 urgencyMap 同口径）。 */
type UrgencyTag = '' | 'urgent' | 'very_urgent';

/** 只收会显标签的两档；general / 空值 / 脏数据一律归为 ''。 */
function toUrgencyTag(raw?: string): UrgencyTag {
  return raw === 'urgent' || raw === 'very_urgent' ? raw : '';
}

/** 审批行 → 工作台行（标题/来源的兜底链与审批页「业务标题」「申请人」两列保持一致） */
function toFlowTodoRow(t: FlowApprovalData, tab: TodoReadFilter): FlowTodoRow {
  const instanceId = t.instanceId || t.dataId || '';
  return {
    id: t.id || `${instanceId}_${t.definitionId ?? ''}`,
    title: t.businessTitle || t.title || t.definitionName || '-',
    from: t.starterName || t.starter || t.userName || '',
    time: formatFlowTime(t.createTime),
    urgency: toUrgencyTag(t.urgency),
    color: FLOW_TAB_DOT[tab],
    canOpen: Boolean(instanceId) && Boolean(t.definitionId),
    raw: t
  };
}

/**
 * 三个 tab 的行数据全量拉取后按 tab 分桶缓存：切 tab 只换读哪个桶、不再发请求，
 * 各请求只写自己的桶，天然无「慢响应覆盖新 tab」的竞态。
 */
const flowRowsCache = ref<Partial<Record<TodoReadFilter, FlowTodoRow[]>>>({});
/** 当前一级 tab 的列表（唯一渲染源） */
const flowTodoList = computed(() => flowRowsCache.value[todoReadFilter.value] || []);

/* 角标与饼图归属数：一次 counts 请求取齐（与工作台共用，在途去重不会重复打接口） */
const { flowTabCounts, todoOriginCounts, loadFlowTabCounts } = useFlowTaskCounts();

async function loadFlowTodos(tab: TodoReadFilter) {
  if (flowRowsCache.value[tab]) return;
  try {
    const list = await FLOW_TAB_FETCHER[tab]();
    flowRowsCache.value = { ...flowRowsCache.value, [tab]: list.map(t => toFlowTodoRow(t, tab)) };
  } catch (err) {
    console.error('[Workbench] 流程任务加载失败:', err);
  }
}

/** 首次切到某个一级 tab 时才拉该 tab 的数据（已缓存则直接命中） */
watch(todoReadFilter, tab => loadFlowTodos(tab));

/**
 * 点标题 = 审批页对应 tab 的行内按钮，URL 与 approval/index.vue 的 handleView 一致：
 * form-detail/{instanceId}/{definitionId} + instanceId/procId/stepId/taskId 四个 query；
 * 仅【待我办理】为可办理态，其余带 view=true 只读。
 */
function openFlowDetail(row: FlowTodoRow) {
  if (!row.canOpen) return;
  const instanceId = row.raw.instanceId || row.raw.dataId;
  const definitionId = row.raw.definitionId || '';
  const query = new URLSearchParams({
    instanceId,
    procId: definitionId,
    stepId: row.raw.stepId || '',
    taskId: row.raw.taskId || ''
  });
  if (todoReadFilter.value !== 'todo') query.set('view', 'true');
  window.open(
    `${window.location.origin}/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(definitionId)}?${query}`,
    '_blank'
  );
}

/* ──────────── 待办占比饼图（日历卡片下方）：我新建 / 我办理 / 抄送我的 ──────────── */

/** 三种归属维度的展示元数据（label + 配色，与设计稿一致） */
const todoOriginMeta: Record<TodoOrigin, { label: string; color: string }> = {
  created: { label: $t('wecom.todoCreated'), color: '#07c160' },
  handle: { label: $t('wecom.todoHandle'), color: '#3B82F6' },
  cc: { label: $t('wecom.todoCc'), color: '#F59E0B' }
};

/** 图例与扇区的固定顺序 */
const todoOriginOrder: TodoOrigin[] = ['created', 'handle', 'cc'];

/**
 * 饼图数据源取 /workflow/task/counts 真实计数、不跟随一级 tab：
 * 三类归属需同时可见才有比例意义。
 */
const todoOriginPie = computed(() => {
  const counts = todoOriginCounts.value;
  const total = todoOriginOrder.reduce((sum, key) => sum + (counts[key] || 0), 0);
  const items = todoOriginOrder.map(key => {
    const value = counts[key] || 0;
    const meta = todoOriginMeta[key];
    return {
      key,
      label: meta.label,
      color: meta.color,
      value,
      percent: total ? Math.round((value / total) * 1000) / 10 : 0
    };
  });
  return { items, total };
});

/**
 * 饼图背景：按占比累积分段生成 conic-gradient。
 * 用 CSS 渐变而非 echarts —— 单卡小图无需引入实例/生命周期，且暗色主题下同样可读。
 */
const todoOriginPieBackground = computed(() => {
  const { items, total } = todoOriginPie.value;
  if (!total) return 'var(--fill-2)';
  let acc = 0;
  const stops = items
    .filter(item => item.value > 0)
    .map(item => {
      const start = acc;
      acc += (item.value / total) * 100;
      return `${item.color} ${start.toFixed(2)}% ${acc.toFixed(2)}%`;
    });
  return `conic-gradient(from -90deg, ${stops.join(', ')})`;
});

function selectDay(day: number) {
  if (!day) return;
  selectedDay.value = day;
}

function prevMonth() {
  calDate.value = new Date(calYear.value, calMonth.value - 1);
  selectedDay.value = 1;
}
function nextMonth() {
  calDate.value = new Date(calYear.value, calMonth.value + 1);
  selectedDay.value = 1;
}

/**
 * 「更多」→ 新窗口打开 /rili-calendar（layout.blank 常量路由，免登录、无系统导航框架）。
 */
function openRiliCalendar() {
  const url = `${window.location.origin}/rili-calendar`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

/* 首屏取数随卡片挂载：列表先拉「待办」，其余 tab 由 watch 按需补拉；counts 供角标 + 饼图 */
onMounted(() => {
  loadFlowTodos('todo');
  loadFlowTabCounts();
});
</script>

<template>
  <div class="main-card calendar-todo-card" :class="{ 'is-embedded': embedded }">
    <div class="cal-todo-body">
      <!-- 左栏：日历 + 占比饼图 -->
      <div class="cal-side">
        <div class="cal-side-head">
          <!-- 单行放不下时去掉「日历」二字，仅保留日历图标；title 保留「日历」语义与悬浮提示 -->
          <h3 class="card-title" :title="$t('wecom.calendar')">
            <WecomIcon name="calendar" :size="14" color="rgb(var(--primary-color))" />
          </h3>
          <div class="cal-nav">
            <button class="cal-nav-btn" :title="$t('wecom.prevMonth')" @click="prevMonth">
              <WecomIcon name="chevron-left" :size="14" color="rgb(var(--text-3))" />
            </button>
            <span class="cal-nav-label">
              {{ $t('wecom.calNavLabel', { year: calYear, month: calMonth + 1 }) }}
            </span>
            <button class="cal-nav-btn" :title="$t('wecom.nextMonth')" @click="nextMonth">
              <WecomIcon name="chevron-right" :size="14" color="rgb(var(--text-3))" />
            </button>
          </div>
          <!-- 20261022：「更多」作为 .cal-side-head 直接子元素，靠 margin-left:auto 居右；点击在新窗口打开 /rili-calendar -->
          <button class="cal-more-btn" :title="$t('wecom.openCalendarTip')" @click="openRiliCalendar">
            {{ $t('wecom.more') }}
          </button>
        </div>
        <div class="cal-grid">
          <div v-for="w in weekDays" :key="w" class="cal-weekday">{{ w }}</div>
          <!-- 20261120-chenweihua：key 须落在真实子元素上（vue/no-v-for-template-key）；内层 div 已按唯一日期 key 区分，行身份由其覆盖，渲染不变 -->
          <template v-for="row in calendarGrid">
            <div
              v-for="cell in row"
              :key="cell.day || Math.random()"
              class="cal-day"
              :class="{
                'cal-today': cell.isToday,
                'cal-has-event': cell.hasEvent,
                'cal-empty': !cell.day,
                'cal-selected': cell.day === selectedDay
              }"
              role="button"
              tabindex="0"
              @click="selectDay(cell.day)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span v-if="cell.day" class="cal-day-num">{{ cell.day }}</span>
              <span v-if="cell.hasEvent" class="cal-dot"></span>
            </div>
          </template>
        </div>

        <!-- 待办占比：我新建 / 我办理 / 抄送我的 -->
        <div class="origin-chart">
          <div
            class="origin-chart-pie"
            :style="{ background: todoOriginPieBackground }"
            role="img"
            :aria-label="
              $t('wecom.todoPieAria', {
                items: todoOriginPie.items
                  .map(i => `${i.label} ${i.value}${$t('wecom.todoUnit')}`)
                  .join($t('wecom.enumSep'))
              })
            "
          ></div>
          <div class="origin-chart-legend">
            <span
              v-for="item in todoOriginPie.items"
              :key="item.key"
              class="origin-legend-item"
              :title="$t('wecom.todoItemTip', { label: item.label, value: item.value, percent: item.percent })"
            >
              <i class="origin-legend-dot" :style="{ backgroundColor: item.color }"></i>
              {{ item.label }}
            </span>
          </div>
        </div>
      </div>

      <!-- 右栏：待办（待办/待阅/通知 tabs + 列表） -->
      <div class="todo-panel">
        <div class="todo-panel-head">
          <!--
            一级 tabs：待办 / 待阅 / 通知（居左）
            20261029-chenweihua：由自研「灰底轨道 + 白底胶囊」分段控件改为 UI 框架
            naive-ui 的 NTabs（type="line"：文字 + 底部滑动下划线），先对比观感。
            要点：
             1. 只用框架的「Tab 栏」—— 子元素用 NTab 而不是 NTabPane：下方列表由
                一级 todoReadFilter 对应的审批接口直接渲染，不属于任何一个
                面板，用 NTab 可以连空的 pane 容器都不生成（与 theme-drawer、
                IconLibrarySelector 等处的用法一致）。
             2. 图标 + 文字 + 角标放 NTab 默认插槽（框架自定义 Tab 标签的标准做法），
                统一包一层共享的 .wecom-tab-label 做行内对齐。
                选中态图标随文字一起转主题色、未选中走 #888，配色规则保持不变。
             3. 角标改为行内排布：naive 的 .n-tabs-nav-scroll-wrapper 是 overflow:hidden，
                绝对定位伸出 Tab 上沿的角标会被裁掉（与 /wecom 子 Tab 栏同一个坑）。
             4. 用 :value + @update:value 而不是 v-model:value：NTabs 的 value 类型是
                string | number，直接双向绑定 Ref<TodoReadFilter> 过不了 vue-tsc 的严格
                模板检查，收窄逻辑见 script 里的 onTabChange 工厂。
             5. :ref="syncTabsBar" 是所有组共用的下划线首帧兜底，见 script 注释。
          -->
          <NTabs
            :ref="(inst: any) => syncTabsBar(inst)"
            :value="todoReadFilter"
            type="line"
            size="small"
            class="todo-read-tabs wecom-tabs"
            @update:value="onReadTabChange"
          >
            <NTab v-for="tab in todoReadTabs" :key="tab.key" :name="tab.key">
              <span class="wecom-tab-label">
                <WecomIcon
                  :name="tab.icon"
                  :size="14"
                  :color="todoReadFilter === tab.key ? 'rgb(var(--primary-color))' : 'rgb(var(--text-3))'"
                />
                <span>{{ tab.label }}</span>
                <!-- 20261105-chenweihua：角标改取 /workflow/task/counts（与审批页 tab 角标同源），不再用演示数据 -->
                <span v-if="flowTabCounts[tab.key] > 0" class="wecom-tab-badge">
                  {{ flowTabCounts[tab.key] }}
                </span>
              </span>
            </NTab>
          </NTabs>
        </div>
        <!--
          20261105-chenweihua：列表改为流程审批真实数据（flowTodoList），
          数据源就是当前一级 tab 对应的审批接口。
          20261106-T6：原「数据源」二级 tabs（全部/人事系统/ERP/财务）按演示数据过滤、
          后端无任务→数据源分类能力，属演示占位，已连同假计数一并移除（不留假接口空壳）。
          点标题 = 审批页该 tab 的行内按钮（待办→办理，已办/抄送→查看），
          因此标题单独承担点击，整行不做 click（避免与将来在行内加操作按钮冲突）。
        -->
        <div class="todo-list">
          <div
            v-for="item in flowTodoList"
            :key="item.id"
            class="todo-item"
            :class="{
              'is-urgent': item.urgency === 'urgent',
              'is-very-urgent': item.urgency === 'very_urgent'
            }"
          >
            <span class="todo-type-dot" :style="{ backgroundColor: item.color }"></span>
            <!-- 20261112-chenweihua：紧急程度标签移到标题前方，档位决定文案与颜色（紧急=预警橙 / 非常紧急=红） -->
            <span
              v-if="item.urgency"
              class="urgent-tag"
              :class="item.urgency === 'very_urgent' ? 'is-very-urgent' : 'is-urgent'"
            >
              {{ item.urgency === 'very_urgent' ? $t('wecom.veryUrgentTag') : $t('wecom.urgentTag') }}
            </span>
            <span
              class="todo-title"
              :class="{ 'is-link': item.canOpen }"
              :role="item.canOpen ? 'button' : undefined"
              :tabindex="item.canOpen ? 0 : undefined"
              @click="openFlowDetail(item)"
              @keydown.enter.prevent="openFlowDetail(item)"
              @keydown.space.prevent="openFlowDetail(item)"
            >
              {{ item.title }}
            </span>
            <span class="todo-from">{{ item.from }}</span>
            <span class="todo-time">{{ item.time }}</span>
          </div>
          <p v-if="!flowTodoList.length" class="todo-empty">{{ $t('common.noData') }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ── 卡片外壳 ──
   下面几段是 wecom-workbench.vue 中 .main-card / .main-card:hover / .main-card .card-title 的等价副本，
   为什么必须自带、为什么写成两个类名叠加：
   1. Vue 作用域样式只会把父组件的 scope 属性给到「子组件根节点」，卡片内部节点（h3.card-title、
      日历格、待办行…）只有本组件的 scope 属性，母体的 .main-card .card-title 一类后代选择器抽出来后
      一条都命不中，不搬就会回退到浏览器默认字号/字重，观感直接崩掉。
   2. 根节点同时带 main-card 与 calendar-todo-card：工作台上母体 wecom-workbench.vue 的
      .main-card（同值、也带 !important）会命中子组件根节点（根节点带母体的 scope 属性），
      两条同特异性规则的胜负取决于样式注入顺序。这里故意写成双类叠加，让卡片外壳在工作台与
      画布两处都是确定的一份，不受顺序影响；数值仍与母体逐条一致（改这里请同步
      wecom-workbench.vue 的 .main-card），因此对工作台既有观感零差异。 */
.main-card.calendar-todo-card {
  background: rgb(var(--container-bg-color)) !important;
  border-radius: 14px;
  padding: 16px 18px;
  border: 1px solid var(--line-color);
  box-shadow: var(--shadow-1);
  transition:
    transform 0.25s,
    border-color 0.25s,
    box-shadow 0.25s;
  display: flex;
  flex-direction: column;
}
.main-card.calendar-todo-card:hover {
  transform: translateY(-3px);
  border-color: color-mix(in srgb, rgb(var(--primary-color)) 45%, var(--line-color));
  box-shadow: 0 10px 24px -8px color-mix(in srgb, rgb(var(--primary-color)) 18%, rgba(0, 0, 0, 0.12));
}
/* 20261214-chenweihua：embedded（设计器画布素材）模式——外壳交给素材节点盒，本卡只留内容与内边距。
   节点盒 .studio-node__body 的背景/圆角由设计器按节点统一给（core/paint.ts 的 fill、radius），
   且带 overflow:hidden，圆角会把内容一起裁好，卡片再画一份就是双层背景 + 内层多一个圆角。
   选择器写成 main-card + calendar-todo-card + is-embedded 三类叠加：基类的 background 带
   !important，同档 !important 之间比特异性，三类叠加稳定压过两条基类规则，不依赖样式顺序。
   只剥「画法」（背景/圆角/描边/阴影/hover 上浮），padding 与卡内布局保持原样 ——
   节点盒本身没有内边距（paint.ts 不映射 padding），去掉 16px 18px 内容就会贴死节点边缘。 */
.main-card.calendar-todo-card.is-embedded {
  background: transparent !important;
  border: none;
  border-radius: 0;
  box-shadow: none;
}
.main-card.calendar-todo-card.is-embedded:hover {
  transform: none;
  box-shadow: none;
}
.card-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0;
  display: flex;
  align-items: center;
  gap: 6px;
}
/* 母体 .main-card .card-title :deep(svg) 的等价搬移（图标不被 flex 压缩、基线对齐） */
.card-title :deep(svg) {
  flex-shrink: 0;
  vertical-align: middle;
}
/* 卡片内「不该滚动」的块一律禁止被压缩：原先由工作台的 .wb-card-slot .wecom-tabs,
   .cal-side-head, .todo-panel-head 一条规则统一设置，抽成子组件后父作用域选择器
   命不中卡内节点，故随卡片搬进来，否则固定高度下标题行与 tab 行会先被 flex 挤扁。 */
.cal-side-head,
.todo-panel-head,
.todo-panel-head .wecom-tabs {
  flex-shrink: 0;
}

.todo-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
  min-height: 0;
  align-content: start;
  overflow-y: auto;
}
.todo-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 8px;
  transition: background 0.15s;
}
.todo-item:hover {
  background: var(--hover-bg-color);
}
/* 20261112-chenweihua：整行底色跟着档位走 —— 紧急用预警浅底，非常紧急保持原来的危险浅底 */
.todo-item.is-urgent {
  background: var(--warn-soft);
}
.todo-item.is-very-urgent {
  background: var(--danger-soft);
}
.todo-type-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.todo-title {
  flex: 1;
  /* 20261203-chenweihua：工作台文案统一 14px（与 sh-notice-title 一致） */
  font-size: 14px;
  color: var(--text-1);
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/*
 * 20261127-chenweihua：标题文字按紧急程度着色，与流程详情页顶栏标题同口径
 * （紧急=--warn-text / 非常紧急=--danger-text），一般档位不加档位类、保持原文字色。
 * 行底色 .todo-item.is-urgent / .is-very-urgent 用的也是详情页同一组
 * --warn-soft / --danger-soft，所以「同一条流程」在两个入口的底色与标题色一致。
 * 只改颜色不动布局：标题的 nowrap + 省略号在上面已定义，长标题只截断不换行。
 * 必须写在本条之后的 .todo-title.is-link:hover 之前，让悬停变主色的点击反馈保留。
 */
.todo-item.is-urgent .todo-title {
  color: var(--warn-text);
}
.todo-item.is-very-urgent .todo-title {
  color: var(--danger-text);
}
/* 20261105-chenweihua：标题 = 审批页该 tab 的「办理 / 查看」入口。
 * 只有字段齐全（canOpen）才挂 is-link：手型 + 悬停主色 + 键盘可触发；
 * 脏数据渲染成纯文本，不会出现「看着能点、点了没反应」。
 * min-width:0 让 flex:1 的标题在长文本下能真正收缩出省略号。 */
.todo-title.is-link {
  min-width: 0;
  cursor: pointer;
}
.todo-title.is-link:hover {
  color: rgb(var(--primary-color));
}
.todo-from {
  /* 20261203-chenweihua：工作台文案统一 14px（与 sh-notice-title 一致） */
  font-size: 14px;
  color: var(--text-3);
  flex-shrink: 0;
}
.todo-time {
  /* 20261203-chenweihua：工作台文案统一 14px（与 sh-notice-title 一致） */
  font-size: 14px;
  color: var(--text-4);
  flex-shrink: 0;
}
.urgent-tag {
  font-size: 10px;
  padding: 1px 6px;
  color: #fff;
  border-radius: 4px;
  font-weight: 600;
  flex-shrink: 0;
}
/* 20261112-chenweihua：档位决定底色 —— 紧急=预警橙（主题 warningColor），非常紧急=保持原来的红 */
.urgent-tag.is-urgent {
  background: #f0a020;
}
.urgent-tag.is-very-urgent {
  background: #ff4d4f;
}

/* 待办头部是 flex 行且 align-items:center，这里要的是垂直居中而不是贴顶，覆盖共享规则的 flex-start */
.todo-panel-head .wecom-tabs {
  align-self: center;
}
/* 20261214-chenweihua：一级 tabs 上移，与左栏「日历」标题对齐。
   naive 的 line/small 档给每个 tab 上了 6px 上内边距（主题变量 --n-tab-padding: 6px 0），
   而右栏这组 tabs 本身就是面板第一行，6px 空档把「待办/已办/抄送」整体压低，
   比左栏 h3.card-title（无额外上间距）明显低一截。
   做法是抹掉 tab 的上内边距而不是给 tabs 加负外边距：
   .todo-panel 带 overflow:hidden，负边距会把上移的部分裁掉，且要靠「裁掉的正好是空档」成立，
   属于隐性依赖；去内边距则整块自然收缩，下划线到文字仍是原来的 6px，观感与全站其余 tab 组一致。
   间距/定位差异按 styles/css/wecom-tabs.css 的约定由各宿主自己声明，故只写在本卡，不动共享皮肤。 */
.todo-panel-head .todo-read-tabs :deep(.n-tabs-tab) {
  padding-top: 0;
}

.cal-nav {
  display: flex;
  align-items: center;
  gap: 4px;
}
.cal-nav-btn {
  border: none;
  background: var(--fill-2);
  border-radius: 6px;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.cal-nav-btn:hover {
  background: var(--hover-strong);
}
/* 「更多」文字按钮：与 .cal-nav-btn 同高(24px)/同圆角/同灰底；margin-left:auto 在 .cal-side-head 内靠右对齐 */
.cal-more-btn {
  border: none;
  background: var(--fill-2);
  border-radius: 6px;
  height: 24px;
  padding: 0 8px;
  font-size: 12px;
  line-height: 24px;
  color: var(--text-2);
  cursor: pointer;
  white-space: nowrap;
  margin-left: auto;
}
.cal-more-btn:hover {
  background: var(--hover-strong);
  color: rgb(var(--primary-color));
}
.cal-nav-label {
  font-size: 13px;
  color: var(--text-2);
  font-weight: 500;
  min-width: 70px;
  text-align: center;
}

/* 主体：左固定宽、右自适应 */
.cal-todo-body {
  display: flex;
  gap: 16px;
  flex: 1;
  min-height: 0;
}
/* 左栏：日历标题/筛选/网格/饼图，固定 210px 宽 */
.cal-side {
  flex: 0 0 210px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  /* 20261105 需求②：卡片改成固定高度后，日历+饼图这一栏放不下就自身滚动 */
  min-height: 0;
  overflow-y: auto;
}
/* 标题行：日历图标 + 月份导航 + 更多，强制单行不换行（放不下已去掉「日历」文字，见模板） */
.cal-side-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: nowrap;
  white-space: nowrap;
}
/* 右栏：待办 tabs + 列表 */
.todo-panel {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-left: 16px;
  border-left: 1px solid var(--line-color);
  /* 20261105 需求②：一级/二级 tabs 固定在顶部，列表区自己滚动 */
  min-height: 0;
  overflow: hidden;
}
.todo-panel-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  row-gap: 6px;
}
.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  /* 固定 6 行：28×6 = 168 + 表头 ~16 + gap 4×5 = 192，留余量到 204 */
  grid-template-rows: 16px repeat(6, 28px);
  gap: 2px;
  width: 100%;
  align-content: start;
}
.cal-weekday {
  text-align: center;
  font-size: 10px;
  color: var(--text-4);
  padding: 2px 0;
  font-weight: 600;
}
.cal-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 28px;
  border-radius: 4px;
  font-size: 11px;
  color: var(--text-2);
  position: relative;
  cursor: pointer;
  transition: background 0.15s;
}
.cal-day:hover:not(.cal-empty) {
  background: color-mix(in srgb, rgb(var(--primary-color)) 8%, var(--mix-base));
}
.cal-empty {
  cursor: default;
}
.cal-day-num {
  line-height: 1;
}
.cal-today .cal-day-num {
  background: rgb(var(--primary-color));
  color: #fff;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
}
.cal-selected:not(.cal-today) .cal-day-num {
  background: color-mix(in srgb, rgb(var(--primary-color)) 10%, var(--mix-base));
  color: rgb(var(--primary-color));
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
}
.cal-dot {
  position: absolute;
  bottom: 2px;
  width: 4px;
  height: 4px;
  background: rgb(var(--primary-color));
  border-radius: 50%;
}

/* 待办占比饼图：我新建 / 我办理 / 抄送我的 */
/*
  20261106：饼图往上贴近日历。.cal-side 用的是统一 flex gap(10px)，
  单独收紧这一档只能靠负 margin 抵消，同时去掉自身 4px 的上内边距。
*/
.origin-chart {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding-top: 0;
  margin-top: -6px;
}
/* 饼图尺寸按「日历 + 饼图整栏不滚动」定：再大就把图挤到卡片外面（这一栏 overflow-y:auto，超出只会看不见） */
.origin-chart-pie {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  flex-shrink: 0;
}
.origin-chart-legend {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 4px 10px;
}
.origin-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  /* 20261203-chenweihua：工作台文案统一 14px（与 sh-notice-title 一致） */
  font-size: 14px;
  color: var(--text-3);
  white-space: nowrap;
  cursor: default;
}
.origin-legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex-shrink: 0;
}

/* 待办列表为空时的占位文案 */
.todo-empty {
  font-size: 12px;
  color: var(--text-4);
  text-align: center;
  margin: 24px 0;
}
</style>

<!-- tabs 皮肤（下划线/字色/hover 底）为全站统一，由共享样式提供，勿在本组件内复刻 -->
<style scoped src="../../../styles/css/wecom-tabs.css"></style>
