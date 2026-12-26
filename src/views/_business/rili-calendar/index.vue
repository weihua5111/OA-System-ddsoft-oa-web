<script setup lang="ts">
/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页（页面外壳）
 *
 * 20261026-chenweihua-新增：日历里显示流程实例（日 / 周 / 月三个视图都画）。
 *
 * 20261027-chenweihua-改：点流程条不再弹明细抽屉，改为新窗口打开流程详情。
 *
 * 20261106-chenweihua-新增：个人日程（后端 fe_oa_calendar_event）
 *  - 流程实例与个人日程统一成 CalendarItem 后交给各视图渲染（见 utils/calendarItems）；
 *  - 新增「列表」视图（按天分组的日程列表），侧栏选中日列表也接真实数据；
 *  - 新建 / 编辑 / 删除走 CalendarEventEditor + usePersonalEvents；
 *  - 检索区（关键词 / 人员 / 分类）与「日历管理」的勾选都真正参与过滤。
 *
 * 依赖：./components/*、./composables/useCalendarGrid、./composables/useFlowEvents、
 *      ./composables/usePersonalEvents、./utils/calendarItems、@/service/api/oa/calendar
 * 被依赖：src/router/routes/index.ts（view key: rili-calendar）、
 *      src/views/wecom/index.vue（待办子 Tab 内嵌同一组件）
 * 约束：
 *  1. 页面外壳与左侧「创建」菜单的行为保持参考页一致；
 *  2. 右侧主视图支持 日 / 周 / 月 / 列表 四种模式：日与周共用 TimeGridCalendar（1 列 / 7 列），
 *     月用 MonthCalendar（42 格），列表用 CalendarAgendaView；四者共用同一个 CalendarToolbar；
 *  3. 流程实例的时间条：起点 = 实例新建时间，终点 = 审核结束时间；
 *     配色：进行中=绿、已超时或预警=橙、已完成=灰；
 *  4. 点流程条 → window.open 打开 /workflow/form-detail/{instId}/{procKey}，
 *     口径与审批列表页的「查看详情」完全一致；点个人日程 → 打开编辑器；
 *  5. 数据范围 = 主视图可见区间 ∪ 选中日：月视图翻页不改变选中日，
 *     侧栏仍要能显示选中日那天的日程，所以两边取并集（后端单次查询上限 366 天，超限时退回可见区间）。
 */
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import type { CalendarEventSavePayload, PersonalCalendarEvent } from '@/service/api/oa/calendar';
import { $t } from '@/locales';
import { useAiPageBridge } from '@/views/_business/ai/embed/pageBridge';
import TaskFormDrawer from '@/views/collab-task/components/TaskFormDrawer.vue';
import CalendarAgendaView from './components/CalendarAgendaView.vue';
import CalendarEventDetail from './components/CalendarEventDetail.vue';
import CalendarEventEditor from './components/CalendarEventEditor.vue';
import CalendarSidebar from './components/CalendarSidebar.vue';
import CalendarToolbar from './components/CalendarToolbar.vue';
import MonthCalendar from './components/MonthCalendar.vue';
import TimeGridCalendar from './components/TimeGridCalendar.vue';
import { useCalendarGrid } from './composables/useCalendarGrid';
import { useFlowEvents } from './composables/useFlowEvents';
import type { FlowEventRange } from './composables/useFlowEvents';
import { usePersonalEvents } from './composables/usePersonalEvents';
import { CALENDAR_SOURCE_OPTIONS } from './constants';
import {
  buildCalendarItems,
  buildItemSegments,
  itemMatchesCategory,
  itemMatchesKeyword,
  itemMatchesPersons
} from './utils/calendarItems';
import type { FlowCalendarEvent } from './utils/flowEvents';
import type { CalendarItem } from './utils/calendarItems';
import { removeCollab, saveCollaborators, saveEventExtra } from './utils/calendarCollab';
import type { CalendarCollaborator } from './utils/calendarCollab';
import { useAgendaCategories } from './utils/agendaCategories';
import type { AgendaCategoryItem, AgendaCategoryKey, AgendaFlowTab } from './utils/agendaCategories';
import type { CalendarPersonFilter, CalendarSubscription, CalendarViewMode, CreateMenuItem } from './types';

defineOptions({ name: 'RiliCalendar' });

const router = useRouter();
const message = useMessage();

// OKR 表单链（人员/部门选择器、附件上传等）很重，只在首次点「新建OKR目标」时才下发
const CalendarObjectiveCreate = defineAsyncComponent(() => import('./components/CalendarObjectiveCreate.vue'));

const {
  viewMode,
  viewMonth,
  cells,
  timeGridDays,
  selectedDate,
  selectedIso,
  titleLabel,
  miniYearLabel,
  miniMonthLabel,
  selectedDateLabel,
  isCurrentMonth,
  shiftPeriod,
  goToday,
  selectDate,
  setViewMode
} = useCalendarGrid();

/** 当天零点（本地） */
function dayStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** 当天 23:59:59（本地） */
function dayEnd(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59);
}

/**
 * 主视图可见的时间区间
 *
 * 月 / 列表视图取 42 格的首尾两天，周视图取选中日所在周的 7 天，日视图取选中日当天。
 */
const visibleRange = computed<FlowEventRange>(() => {
  if (viewMode.value === 'week' || viewMode.value === 'day') {
    const days = timeGridDays.value;
    if (days.length) {
      const first = days[0].date;
      const last = days[days.length - 1].date;
      return { start: dayStart(first), end: dayEnd(last) };
    }
  }
  const first = cells.value[0]?.date ?? selectedDate.value;
  const last = cells.value[cells.value.length - 1]?.date ?? first;
  return { start: dayStart(first), end: dayEnd(last) };
});

/**
 * 实际查询区间 = 可见区间 ∪ 选中日
 *
 * 月视图翻页只换月份、不动选中日（与参考页一致），此时选中日可能落在 42 格之外，
 * 侧栏那天的日程就查不到；取并集即可覆盖两个用途。
 *
 * 后端单次查询上限 366 天（OaCalendarAppService.validateRange），
 * 用户连着翻很多个月时并集会超限，此时退回可见区间 —— 主视图优先，
 * 侧栏那天没有数据是可接受的退化（比接口报错好）。
 */
const MAX_QUERY_SPAN_DAYS = 360;
const dataRange = computed<FlowEventRange>(() => {
  const base = visibleRange.value;
  const day = { start: dayStart(selectedDate.value), end: dayEnd(selectedDate.value) };
  if (day.start >= base.start && day.end <= base.end) return base;

  const start = day.start < base.start ? day.start : base.start;
  const end = day.end > base.end ? day.end : base.end;
  if (end.getTime() - start.getTime() > MAX_QUERY_SPAN_DAYS * 86400000) return base;
  return { start, end };
});

/** 流程实例与个人日程：两个数据源各管各的取消 / 错误，页面层只做合并 */
const { events: flowEvents, loading: flowLoading, error: flowError } = useFlowEvents(dataRange);
const {
  events: personalEvents,
  loading: personalLoading,
  error: personalError,
  saving,
  createEvent,
  updateEvent,
  removeEvent
} = usePersonalEvents(dataRange);

/** 各来源的可见性：勾选状态在页面层持有，主视图与侧栏共用 */
const sourceEnabled = reactive<Record<string, boolean>>(
  Object.fromEntries(CALENDAR_SOURCE_OPTIONS.map(item => [item.id, item.enabled]))
);

/** 「日历管理」列表（带上当前勾选状态） */
const sources = computed<CalendarSubscription[]>(() =>
  CALENDAR_SOURCE_OPTIONS.map(item => ({ ...item, enabled: sourceEnabled[item.id] !== false }))
);

function toggleSource(id: string) {
  sourceEnabled[id] = !sourceEnabled[id];
}

/** 关键词 / 人员 / 分类：由工具栏检索区回抛 */
const keyword = ref('');
const persons = ref<CalendarPersonFilter[]>([]);
const categories = ref<string[]>(['all']);

/** 通过全部条件的条目：两个视图与侧栏都从这里取 */
const items = computed<CalendarItem[]>(() => {
  const merged = buildCalendarItems(flowEvents.value, personalEvents.value);
  return merged.filter(item => {
    if (item.source === 'flow' && !sourceEnabled.flow) return false;
    if (item.source === 'personal' && !sourceEnabled.personal) return false;
    // 节假日既是个人日程的一种类型，也由「节假日」开关统一控制显隐
    if (item.source === 'personal' && item.eventType === 'holiday' && !sourceEnabled.holiday) return false;
    return (
      itemMatchesKeyword(item, keyword.value) &&
      itemMatchesPersons(item, persons.value) &&
      itemMatchesCategory(item, categories.value)
    );
  });
});

/** 列表视图：只看当前展示月份内的条目（42 格里上/下月的日期不重复列） */
const agendaItems = computed(() =>
  items.value.filter(item => {
    const date = item.start;
    return date.getFullYear() === viewMonth.value.getFullYear() && date.getMonth() === viewMonth.value.getMonth();
  })
);

/**
 * 列表视图顶部分类分段器的数据（流程/任务/项目/日程/目标/信息/消息）
 *
 * 只有切到列表视图才拉取：日历是高频入口，默认停在月/周视图时不该顺带打 6 个接口。
 * 口径为「当前展示月份」，与日程列表同一个月，翻月时联动刷新。
 */
const agendaViewActive = computed(() => viewMode.value === 'agenda');
const {
  error: categoryError,
  flowCounts,
  categoryMetas,
  categoryItems,
  categoryPending,
  reload: reloadAgendaCategories
} = useAgendaCategories(viewMonth, agendaViewActive);

/**
 * 当前选中的分段器分类。
 * 20261207-chenweihua：初值仍是「日程」（月/周/日视图不渲染分段器，这个值只在列表视图可见），
 * 进入列表视图时由下面的 watch 切到「流程」。
 */
const activeCategory = ref<AgendaCategoryKey>('schedule');
/** 流程分类内的二级页签，默认「待办」 */
const flowTab = ref<AgendaFlowTab>('todo');

/**
 * 20261207-chenweihua：切到「列表」视图时，分类默认落在「流程」。
 *
 * 列表视图是「今天有哪些事要处理」的入口，流程待办是其中使用频率最高的一档，
 * 默认停在「日程」会让用户每次进列表都先多点一次分类。
 * 这里用 watch 盯 viewMode 而不是改写 setViewMode 的调用点：
 * 工具栏点击、快捷键 L、以及外部切视图都会经过 viewMode，一处收口不会漏。
 * 只在「进入列表」时重置，停留在列表里切换分类（流程→任务→…）不会被覆盖，
 * 翻月也只是 viewMonth 变化，不影响当前分类。
 */
watch(viewMode, mode => {
  if (mode === 'agenda') activeCategory.value = 'flow';
});

/**
 * 当前分类是否仍有在途数据源。
 * 20261112-chenweihua：各分类改为回来一个上屏一个，整页 loading 换成按分类判定，
 * 组件侧再结合「已有可见条目」决定是继续转圈还是直接渲染（详见 CalendarAgendaView）。
 */
const categoryLoading = computed(() => categoryPending(activeCategory.value));

/**
 * 点分类列表条目：一律在新窗口打开，不覆盖当前日历页
 * （日历是全局导航入口，留在原窗口便于继续切换其它分类）。
 * 20261112-chenweihua-任务/项目/合同/目标/信息进各自详情页；
 * 「消息」后端暂无详情页，仍打开公告管理页。
 * 20261202-chenweihua-「流程」分类改跳流程表单详情页（URL 由 flowItemOf 按审批列表
 * handleView 口径拼好），不再落审批中心列表。
 */
function handleSelectCategoryItem(item: AgendaCategoryItem) {
  /**
   * 20261202-chenweihua：流程条目显式判断 instId，自己拼 URL。
   * 不再只靠 item.url 黑盒——当 item.instId 为空时 url 会拼出无效路径（/workflow/form-detail/?...），
   * 路由匹配不上 → window.open 打开空白页。现在显式取 instId/procKey，保证路径有效。
   * 口径与 handleSelectItem（月视图 flow-chip）的 openFlowDetail 完全一致。
   */
  if (item.flowTab && item.instId) {
    const query = new URLSearchParams({
      instanceId: item.instId,
      procId: item.procKey || '',
      stepId: '',
      taskId: item.taskId || ''
    });
    if (item.viewOnly) query.set('view', 'true');
    window.open(
      `${window.location.origin}/workflow/form-detail/${encodeURIComponent(item.instId)}/${encodeURIComponent(item.procKey || '')}?${query}`,
      '_blank'
    );
    return;
  }
  if (!item.url) return;
  window.open(`${window.location.origin}${item.url}`, '_blank');
}

/** 侧栏选中日的条目：按天切片后取那一天的片段（跨天条目也会出现） */
const dayItems = computed<CalendarItem[]>(() => {
  const segments = buildItemSegments(items.value).get(selectedIso.value) ?? [];
  return segments.map(segment => segment.item);
});

/** 加载 / 错误：任一数据源在加载 / 失败都算（两个请求通常同起同落） */
const loading = computed(() => flowLoading.value || personalLoading.value);
const loadError = computed(() => flowError.value || personalError.value);

/** 节假日角标随「节假日」来源开关显隐 */
const showDuty = computed(() => sourceEnabled.holiday !== false);

/**
 * 点日历上的流程条 → 在新窗口打开流程详情
 *
 * 20261027-chenweihua-改：原先是弹明细抽屉、抽屉里再点按钮跳审批页。
 * 现在直接新窗口打开流程详情 —— 日历是全局导航面，用户跳去审批详情多半还要再跳回来，
 * 新窗口能留住日历页。审批列表页的「查看详情」也是 window.open(..., '_blank')，两边口径一致。
 *
 * URL 拼法与审批列表页 handleView 完全相同：
 *   /workflow/form-detail/{instanceId}/{definitionId}?instanceId=..&procId=..&stepId=..&taskId=..&view=true
 * - definitionId 取流程键（procKey），与审批列表的 definitionId = procKey ?? procId 同源；
 * - stepId 传空即可：详情页 loadProfile 之后会用 profile.curStepId 兜底；
 * - view=true 是审批列表「非待办 Tab」的习惯参数，详情页自 20260721 起已不再受它影响，
 *   这里保留只为让两处入口的 URL 完全一致。
 *
 * 该路由是 builtin 路由（注册时不依赖登录态），且 BaseLayout 检测到 window.opener 非空
 * 会自动隐藏导航框架 —— 新窗口里看到的是干净的详情页。
 */
function openFlowDetail(event: FlowCalendarEvent) {
  const instanceId = event.instId;
  if (!instanceId) return;
  const definitionId = event.procKey || '';
  const query = new URLSearchParams({
    instanceId,
    procId: definitionId,
    stepId: '',
    taskId: event.taskId || ''
  });
  query.set('view', 'true');
  window.open(
    `${window.location.origin}/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(definitionId)}?${query}`,
    '_blank'
  );
}

/**
 * 编辑器 + 详情页：visible + 当前对象（null = 新建）
 *
 * 20261107-chenweihua-改：点日程不再直接进编辑器，先打开只读详情页
 * （预览不可编辑），详情页里的「编辑」按钮才切到编辑器；新建仍直接进编辑器。
 */
const editorVisible = ref(false);
const editingEvent = ref<PersonalCalendarEvent | null>(null);
const detailVisible = ref(false);
const detailEvent = ref<PersonalCalendarEvent | null>(null);

/** 打开编辑器：不传参数即新建（默认落在当前选中日） */
function openEditor(event: PersonalCalendarEvent | null = null) {
  editingEvent.value = event;
  editorVisible.value = true;
}

/** 打开详情页（查看模式） */
function openDetail(event: PersonalCalendarEvent) {
  detailEvent.value = event;
  detailVisible.value = true;
}

/** 详情页点「编辑」：收起详情、按原日程打开编辑器 */
function handleDetailEdit(event: PersonalCalendarEvent) {
  detailVisible.value = false;
  openEditor(event);
}

/** 点某个条目：流程开详情页，个人日程进详情查看页 */
function handleSelectItem(item: CalendarItem) {
  if (item.source === 'flow' && item.flow) {
    openFlowDetail(item.flow);
    return;
  }
  if (item.personal) openDetail(item.personal);
}

/** 保存（新建 / 编辑）：成功后 usePersonalEvents 已刷新数据，这里只收尾编辑器与提示 */
async function handleSubmit(
  payload: CalendarEventSavePayload,
  id: string | null,
  collaborators: CalendarCollaborator[]
) {
  try {
    const saved = id ? await updateEvent(id, payload) : await createEvent(payload);
    // 协同人按序列归属落库；新建时以接口返回的真实 id 为键
    const seriesKey = String(saved.seriesId || saved.id || id || '');
    saveCollaborators(seriesKey, collaborators);
    // 后端尚未支持这三项，先由本地扩展层暂存（字段名与 payload 一致，接口就绪后可去掉）
    saveEventExtra(seriesKey, {
      richContent: payload.richContent ?? null,
      attachments: payload.attachments ?? [],
      recurrenceDetail: payload.recurrenceDetail ?? null
    });
    editorVisible.value = false;
    message.success($t('calendar.saveSuccess'));
  } catch (err) {
    message.error(err instanceof Error ? err.message : $t('calendar.saveFailed'));
  }
}

/** 删除整个序列 */
async function handleRemove(id: string) {
  try {
    await removeEvent(id);
    removeCollab(id);
    editorVisible.value = false;
    message.success($t('calendar.deleteSuccess'));
  } catch (err) {
    message.error(err instanceof Error ? err.message : $t('calendar.deleteFailed'));
  }
}

/**
 * 左上角「创建」菜单项：日程 / 任务 / OKR 都原地弹框，日历只做发起入口
 *
 * 任务复用任务管理页的 TaskFormDrawer，OKR 复用目标管理页的 ObjectiveWriteForm，
 * 两者都不该把用户带到整页表单再点一次「新建」；项目 / 流程仍按原路由跳转。
 */
const taskFormVisible = ref(false);
const objectiveFormVisible = ref(false);
function handleCreate(item: CreateMenuItem) {
  if (item.key === 'event') {
    openEditor();
    return;
  }
  if (item.key === 'task') {
    taskFormVisible.value = true;
    return;
  }
  if (item.key === 'okr') {
    objectiveFormVisible.value = true;
    return;
  }
  if (item.path) router.push(item.path);
}

/** 目标新建成功后：列表视图的「目标」分类要能立刻看到新条目（非列表视图时 reload 自己会跳过） */
function handleObjectiveSaved() {
  // reload 已改成「派发即返回、各数据源回来各自上屏」，这里不再需要 await
  reloadAgendaCategories();
}

/**
 * 键盘快捷键
 *
 * T = 回到今天 / ← → = 上一期·下一期 / M W D L = 月·周·日·列表
 *
 * 为什么要在输入框里让路：工具栏右侧的检索区有输入框，
 * 不排除的话用户打字会连带触发翻页 —— 这是键盘劫持最常见的翻车方式。
 */
function handleKeydown(event: KeyboardEvent) {
  if (event.metaKey || event.ctrlKey || event.altKey) return;

  const target = event.target as HTMLElement | null;
  const tag = target?.tagName ?? '';
  if (target?.isContentEditable || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (event.key === 'ArrowLeft') {
    shiftPeriod(-1);
    return;
  }
  if (event.key === 'ArrowRight') {
    shiftPeriod(1);
    return;
  }

  /*
   * 字母快捷键用 if 链而不是 switch：
   * switch 的最后一个 case 里写 `return;` 会被 no-useless-return 当成「多余的返回」删掉
   * （从最后一个 case 落到 switch 末尾与 return 等价），删完 no-fallthrough 又会报 default 可达 ——
   * 两条规则在这个写法上互相打架。if 链没有这个问题。
   */
  const key = event.key.toLowerCase();
  if (key === 't') {
    goToday();
    return;
  }
  if (key === 'm') {
    setViewMode('month');
    return;
  }
  if (key === 'w') {
    setViewMode('week');
    return;
  }
  if (key === 'd') {
    setViewMode('day');
    return;
  }
  if (key === 'l') {
    setViewMode('agenda');
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown));

/**
 * 左侧栏是否收起
 *
 * 状态放在页面层而不是侧栏内部：切换按钮在主视图工具栏里（标题左侧），
 * 由它控制、由侧栏消费，放在任一子组件里都要跨组件通信。
 */
const sidebarCollapsed = ref(false);

/** 收起 / 展开左侧栏 */
function toggleSidebar() {
  sidebarCollapsed.value = !sidebarCollapsed.value;
}

useAiPageBridge({
  context: () => ({
    page: '日程管理',
    viewMode: viewMode.value,
    selectedDate: selectedIso.value,
    keyword: keyword.value,
    personFilterCount: persons.value.length,
    itemCount: items.value.length
  }),
  actions: [
    {
      code: 'calendar.switch_view',
      name: '切换日历视图',
      description: '切换日历主视图，参数：{"mode":"month|week|day|agenda"}（月/周/日/列表）',
      confirmText: '确认切换日历视图？',
      run: args => {
        const mode = typeof args.mode === 'string' ? args.mode.trim() : '';
        const modes: CalendarViewMode[] = ['month', 'week', 'day', 'agenda'];
        if (!modes.includes(mode as CalendarViewMode)) {
          throw new Error(`不支持的视图：${mode || '(空)'}，可选值 ${modes.join('/')}`);
        }
        setViewMode(mode as CalendarViewMode);
        return `已切换到「${mode}」视图`;
      }
    },
    {
      code: 'calendar.go_today',
      name: '回到今天',
      description: '把日历切回今天（选中今天并回到当月），参数：{}',
      confirmText: '确认回到今天？',
      run: () => {
        goToday();
        return `已回到今天：${selectedDateLabel.value}`;
      }
    },
    {
      code: 'calendar.shift_period',
      name: '翻页日历',
      description: '按当前视图翻到上一期/下一期，参数：{"offset":-1}（上一期）或 {"offset":1}（下一期）',
      confirmText: '确认翻页日历？',
      run: args => {
        const offset = Number(args.offset);
        if (offset !== -1 && offset !== 1) throw new Error('offset 只支持 1（下一期）或 -1（上一期）');
        shiftPeriod(offset);
        return `已切换到：${titleLabel.value}`;
      }
    },
    {
      code: 'calendar.select_date',
      name: '选择日期',
      description: '在当前日历网格内选中某一天，参数：{"date":"YYYY-MM-DD"}',
      confirmText: '确认选中该日期？',
      run: args => {
        const date = typeof args.date === 'string' ? args.date.trim() : '';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('日期格式应为 YYYY-MM-DD');
        selectDate(date);
        if (selectedIso.value !== date) throw new Error('该日期不在当前日历网格内，可先翻页或回到今天');
        return `已选中日期：${selectedDateLabel.value}`;
      }
    },
    {
      code: 'calendar.create_event',
      name: '打开新建日程',
      description: '打开个人日程新建编辑器（默认落在当前选中日），参数：{}',
      confirmText: '确认打开新建日程编辑器？',
      run: () => {
        openEditor();
        return '已打开新建日程编辑器';
      }
    },
    {
      code: 'calendar.refresh',
      name: '刷新日程列表分类',
      description: '重新加载列表视图的流程/任务/项目/日程/目标等分类数据，参数：{}',
      confirmText: '确认刷新列表视图分类数据？',
      run: () => {
        reloadAgendaCategories();
        return '已刷新列表视图分类数据';
      }
    }
  ]
});
</script>

<template>
  <div class="rili-calendar">
    <div class="month-zone">
      <CalendarSidebar
        :cells="cells"
        :mini-year-label="miniYearLabel"
        :mini-month-label="miniMonthLabel"
        :selected-iso="selectedIso"
        :selected-date-label="selectedDateLabel"
        :collapsed="sidebarCollapsed"
        :day-items="dayItems"
        :day-loading="loading"
        :day-error="loadError"
        :sources="sources"
        @shift="shiftPeriod"
        @select-date="selectDate"
        @create="handleCreate"
        @select-item="handleSelectItem"
        @create-event="openEditor()"
        @toggle-source="toggleSource"
      />
      <div class="simple-month-zone">
        <div class="big-calendar simple-month">
          <CalendarToolbar
            :title="titleLabel"
            :is-current-month="isCurrentMonth"
            :view-mode="viewMode"
            :sidebar-collapsed="sidebarCollapsed"
            :keyword="keyword"
            :persons="persons"
            :categories="categories"
            @shift="shiftPeriod"
            @today="goToday"
            @change-mode="setViewMode"
            @toggle-sidebar="toggleSidebar"
            @update:keyword="keyword = $event"
            @update:persons="persons = $event"
            @update:categories="categories = $event"
          />
          <MonthCalendar
            v-if="viewMode === 'month'"
            :cells="cells"
            :selected-iso="selectedIso"
            :items="items"
            :show-duty="showDuty"
            @select-date="selectDate"
            @select-item="handleSelectItem"
          />
          <TimeGridCalendar
            v-else-if="viewMode === 'day' || viewMode === 'week'"
            :days="timeGridDays"
            :selected-iso="selectedIso"
            :items="items"
            :show-duty="showDuty"
            @select-date="selectDate"
            @select-item="handleSelectItem"
          />
          <CalendarAgendaView
            v-else
            :items="agendaItems"
            :selected-iso="selectedIso"
            :loading="loading"
            :error="loadError"
            :categories="categoryMetas(agendaItems.length)"
            :active-category="activeCategory"
            :category-items="categoryItems(activeCategory)"
            :category-loading="categoryLoading"
            :category-error="categoryError"
            :flow-counts="flowCounts"
            :flow-tab="flowTab"
            @select-item="handleSelectItem"
            @select-date="selectDate"
            @create="openEditor()"
            @update:active-category="activeCategory = $event"
            @update:flow-tab="flowTab = $event"
            @select-category-item="handleSelectCategoryItem"
          />
        </div>
      </div>
    </div>

    <CalendarEventDetail
      :visible="detailVisible"
      :event="detailEvent"
      @update:visible="detailVisible = $event"
      @edit="handleDetailEdit"
    />

    <CalendarEventEditor
      :visible="editorVisible"
      :event="editingEvent"
      :default-date-iso="selectedIso"
      :saving="saving"
      @update:visible="editorVisible = $event"
      @submit="handleSubmit"
      @remove="handleRemove"
    />

    <!-- 左上角「创建 → 新建任务」：原地弹任务表单，不再跳转任务管理页 -->
    <TaskFormDrawer :show="taskFormVisible" :task="null" @update:show="taskFormVisible = $event" />

    <!-- 左上角「创建 → 新建OKR目标」：原地弹目标管理页同一个表单，不再跳 /okr/objective -->
    <CalendarObjectiveCreate
      v-if="objectiveFormVisible"
      :show="objectiveFormVisible"
      @update:show="objectiveFormVisible = $event"
      @saved="handleObjectiveSaved"
    />
  </div>
</template>

<style scoped lang="scss">
/*
  20261126：原先从腾讯日历 CDN 外链的商业 DIN-Medium 字体已移除，
  日期数字统一回退全局开源字体变量 --font-sans，不再依赖外部商业字体资源。
 */
.rili-calendar {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--rili-bg-page);
  font-family: var(--font-sans);
}

.month-zone {
  width: 100%;
  height: 100%;
  display: flex;
}

/* 右侧主视图外壳 */
.simple-month-zone {
  flex: 1;
  height: 100%;
  min-width: 0;
}

.big-calendar {
  display: flex;
  height: 100%;
  width: 100%;
  flex-direction: column;
}
</style>
