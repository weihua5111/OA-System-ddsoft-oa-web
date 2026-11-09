<script setup lang="ts">
/**
 * 20261108-chenweihua：超级表单实例详情页的「日程」tab
 * <p>
 * 全部复用日历域（/rili-calendar）的既有件，实例侧只做两件事：
 * <ul>
 *   <li>列表：{@code CalendarAgendaView}（按天分组的日程列表视图，与日历页「列表」模式同一个组件）；</li>
 *   <li>新建 / 编辑：{@code CalendarEventEditor}（与日历页同一个编辑器）。</li>
 * </ul>
 * 条目模型用日历域自己的 {@code toPersonalItem}，
 * 这样重复日程、全天日程、缺结束时间等规则不需要在实例里再实现一遍。
 * <p>
 * 数据隔离：只取本实例内新建的日程（后端关联表过滤）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NButton, useMessage } from 'naive-ui';
import {
  type CalendarEventSavePayload,
  type PersonalCalendarEvent,
  createCalendarEvent,
  updateCalendarEvent
} from '@/service/api/oa/calendar';
import {
  fetchDeleteSuperFormRecords,
  fetchLinkSuperFormRecord,
  fetchSuperFormRecordPage
} from '@/service/api/superForm';
import { createSuperFormLog } from '@/service/api/superFormCollab';
import CalendarAgendaView from '@/views/_business/rili-calendar/components/CalendarAgendaView.vue';
import CalendarEventEditor from '@/views/_business/rili-calendar/components/CalendarEventEditor.vue';
import CalendarSearchBar from '@/views/_business/rili-calendar/components/CalendarSearchBar.vue';
import {
  type CalendarCollaborator,
  eventSeriesKey,
  saveCollaborators
} from '@/views/_business/rili-calendar/utils/calendarCollab';
import {
  itemMatchesCategory,
  itemMatchesKeyword,
  toPersonalItem
} from '@/views/_business/rili-calendar/utils/calendarItems';
import type { CalendarItem } from '@/views/_business/rili-calendar/utils/calendarItems';
import type { CalendarPersonFilter } from '@/views/_business/rili-calendar/types';
import type { SuperFormPendingRecord } from './superFormPendingRecords';

const props = defineProps<{
  /** 实例 ID */
  instanceId: string;
  /**
   * 20261109-chenweihua：草稿模式（新建实例时）。
   * <p>
   * 实例还不存在，日程建好后没法立刻挂到实例上（关联表要 instance_id），
   * 于是先把日程记在本地，等实例创建成功后再补挂关联。
   */
  draft?: boolean;
}>();

const emit = defineEmits<{
  /** 草稿模式下待关联的记录发生变化 */
  (e: 'pending-change', records: SuperFormPendingRecord[]): void;
}>();

defineOptions({ name: 'SuperFormScheduleTab' });

const message = useMessage();

/* ===================== 数据 ===================== */

/** 实例内日程一次性取回（日程列表按天分组，本身没有分页控件） */
const MAX_ROWS = 200;

const rows = ref<PersonalCalendarEvent[]>([]);
const loading = ref(false);
const loadError = ref('');

/**
 * 20261109-chenweihua：草稿模式的本地缓存。
 * <p>
 * 日程编辑器保存后返回的是完整的日程对象，直接放进缓存就能显示。
 */
const draftRows = ref<PersonalCalendarEvent[]>([]);
const pendingRecords = ref<SuperFormPendingRecord[]>([]);

async function loadRows() {
  if (props.draft) {
    rows.value = [];
    return;
  }
  loading.value = true;
  loadError.value = '';
  try {
    const { data, error } = await fetchSuperFormRecordPage(props.instanceId, {
      bizType: 'schedule',
      page: 1,
      limit: MAX_ROWS
    });
    if (error) {
      loadError.value = error.message || '数据加载失败';
      message.error(loadError.value);
      return;
    }
    rows.value = (data?.rows ?? []) as unknown as PersonalCalendarEvent[];
  } finally {
    loading.value = false;
  }
}

/* ===================== 检索（复用日历域的搜索条） ===================== */

const keyword = ref('');
const persons = ref<CalendarPersonFilter[]>([]);
const categories = ref<string[]>(['all']);
const selectedIso = ref('');

/** 后端行 → 日历域统一条目（重复日程、全天日程等规则由日历域自己处理） */
const items = computed<CalendarItem[]>(() =>
  // 20261109-chenweihua：草稿模式用本地缓存的日程
  (props.draft ? draftRows.value : rows.value)
    .map(row => toPersonalItem(row))
    .filter((item): item is CalendarItem => Boolean(item))
);

/**
 * 关键词与分类在前端过滤：数据量已是实例内的一条小集合，无需再回后端。
 * <p>
 * 人员筛选对个人日程无效（个人日程都属于当前登录用户），与日历页口径一致。
 */
const visibleItems = computed<CalendarItem[]>(() =>
  items.value.filter(item => itemMatchesKeyword(item, keyword.value) && itemMatchesCategory(item, categories.value))
);

/* ===================== 列表 ===================== */

const editorVisible = ref(false);
const editingEvent = ref<PersonalCalendarEvent | null>(null);
const saving = ref(false);

/* ===================== 条目高亮（修 hover 底色残留） ===================== */

/**
 * 20261108-chenweihua：条目高亮改由 JS 维护，不再直接用 CSS 的 :hover。
 * <p>
 * 现象：鼠标经过条目留下的底色，在鼠标移开、甚至条目被滚到指针下方之后**仍然显示**。
 * 根因：条目在滚动容器里，列表滚动时条目从指针下方移走，
 * 浏览器不会为已经移开的元素重算 :hover，底色就「粘」在那里（Chromium 的已知行为）。
 * <p>
 * 做法：关掉日历域自带的 :hover 底色，改用事件委托维护 .is-hover 类：
 * 指针移动时按事件目标重算高亮条目；列表滚动时主动清掉。
 */
const agendaWrapRef = ref<HTMLElement | null>(null);

/** 当前高亮的条目元素 */
let hoveredItem: HTMLElement | null = null;

function clearItemHighlight() {
  hoveredItem?.classList.remove('is-hover');
  hoveredItem = null;
}

/** 指针移动：按当前落在哪个条目上重算高亮 */
function onAgendaPointerMove(event: MouseEvent) {
  const target = event.target as HTMLElement | null;
  const item = (target?.closest?.('.calendar-agenda-item') as HTMLElement | null) ?? null;
  if (item === hoveredItem) return;
  clearItemHighlight();
  if (item) {
    item.classList.add('is-hover');
    hoveredItem = item;
  }
}

/** 指针移出列表区：清掉高亮 */
function onAgendaPointerLeave() {
  clearItemHighlight();
}

/**
 * 列表滚动（capture 阶段才能收到：scroll 事件不冒泡）：清掉高亮。
 * <p>
 * 条目被滚到指针下方时不会触发 mouseout，指针又没动 ⇒ 浏览器不会重算 :hover，
 * 所以只能由这里主动清；下一次指针移动会按新位置重新点亮。
 */
function onAgendaScroll(event: Event) {
  const scroller = event.target as HTMLElement | null;
  if (scroller?.classList.contains('calendar-agenda')) {
    clearItemHighlight();
  }
}

function openCreate() {
  editingEvent.value = null;
  editorVisible.value = true;
}

/** 点条目：进日历域原编辑器编辑（与日历页点日程的行为一致） */
function openEdit(item: CalendarItem) {
  if (!item.personal) return;
  editingEvent.value = item.personal;
  editorVisible.value = true;
}

/* ===================== 新建 / 编辑 ===================== */

/**
 * 编辑器提交。
 * <p>
 * 20261108-chenweihua：走日历域自己的接口（字段校验、重复规则都在那边），
 * 拿到日程 ID 之后再补挂一条实例关联。
 */
async function onEditorSubmit(
  payload: CalendarEventSavePayload,
  id: string | null,
  collaborators: CalendarCollaborator[]
) {
  saving.value = true;
  try {
    const isEdit = Boolean(id);
    const { data, error } = isEdit
      ? await updateCalendarEvent(String(id), payload)
      : await createCalendarEvent(payload);
    if (error) {
      message.error(error.message || (isEdit ? '保存失败' : '新建失败'));
      return;
    }
    const saved = data as PersonalCalendarEvent | undefined;
    if (saved?.id) {
      saveCollaborators(eventSeriesKey(saved), collaborators);
      // 20261109-chenweihua：草稿模式只记本地缓存 + 待关联，等实例建好后再补挂
      if (props.draft) {
        draftRows.value = [...draftRows.value, saved];
        pendingRecords.value = [...pendingRecords.value, { bizType: 'schedule', bizId: String(saved.id) }];
        emit('pending-change', pendingRecords.value);
        message.success(isEdit ? '保存成功' : '新建成功');
        editorVisible.value = false;
        await loadRows();
        return;
      }
      const { error: linkError } = await fetchLinkSuperFormRecord(props.instanceId, 'schedule', String(saved.id));
      if (linkError) {
        message.error(linkError.message || '关联到实例失败');
      }
      // 20261108-chenweihua：编辑走的是日历域自己的接口，超级表单域拿不到变更事件，
      // 所以在这里补记一条日志（新建那条由后端登记关联时自动记）。
      if (isEdit) {
        await createSuperFormLog(props.instanceId, {
          action: 'update',
          targetType: 'record',
          targetId: String(saved.id),
          targetName: saved.title || '日程',
          detail: '编辑日程'
        });
      }
    }
    message.success(isEdit ? '保存成功' : '新建成功');
    editorVisible.value = false;
    await loadRows();
  } finally {
    saving.value = false;
  }
}

/**
 * 移出实例：只解除关联，日程本身保留。
 * <p>
 * 日历域原编辑器里那个按钮是「删除」，在实例语境里它的语义是「移出实例」，
 * 所以这里改文案并只解关联 —— 日程可能还被用户的日历引用，从系统里删掉是错的。
 */
async function onEditorRemove(id: string) {
  // 20261109-chenweihua：草稿模式下「移出」= 从本地缓存里删掉（实例都还没有，谈不上关联）
  if (props.draft) {
    draftRows.value = draftRows.value.filter(item => String(item.id) !== String(id));
    pendingRecords.value = pendingRecords.value.filter(item => item.bizId !== String(id));
    emit('pending-change', pendingRecords.value);
    message.success('已移除');
    editorVisible.value = false;
    await loadRows();
    return;
  }
  const { error } = await fetchDeleteSuperFormRecords(props.instanceId, 'schedule', [id]);
  if (error) {
    message.error(error.message || '移出失败');
    return;
  }
  message.success('已移出实例');
  editorVisible.value = false;
  await loadRows();
}

watch(
  () => props.instanceId,
  () => {
    loadRows();
  }
);

onMounted(loadRows);

/**
 * 20261108-chenweihua：把「新建」暴露出去（按钮本体在 tab 头部行的右上角）。
 */
defineExpose({ openCreate });
</script>

<template>
  <div class="super-form-schedule-tab">
    <!--
20261108-chenweihua：浏览器批注 4 ——「新建日程」与检索条同一行、居右（落在表格右侧可见区域），
         不再单独占一行（窄屏时单独一行会被左侧竖排 tab 挤到看不见）
-->
    <div class="tab-header">
      <div class="tab-header__search">
        <!-- 检索条：日历域原组件 -->
        <CalendarSearchBar
          :keyword="keyword"
          :persons="persons"
          :categories="categories"
          @update:keyword="keyword = $event"
          @update:persons="persons = $event"
          @update:categories="categories = $event"
        />
      </div>
      <NButton size="small" type="primary" class="tab-header__action" @click="openCreate">新建日程</NButton>
    </div>

    <!-- 列表：日历域的「日程列表」视图（按天分组） -->
    <div
      ref="agendaWrapRef"
      class="agenda-wrap"
      @mousemove="onAgendaPointerMove"
      @mouseleave="onAgendaPointerLeave"
      @scroll.capture="onAgendaScroll"
    >
      <CalendarAgendaView
        :items="visibleItems"
        :selected-iso="selectedIso"
        :loading="loading"
        :error="loadError"
        @select-item="openEdit"
        @select-date="selectedIso = $event"
        @create="openCreate"
      />
    </div>

    <!-- 新建 / 编辑：日历域原编辑器 -->
    <CalendarEventEditor
      :visible="editorVisible"
      :event="editingEvent"
      :saving="saving"
      remove-text="移出实例"
      remove-confirm-text="移出后该日程仍保留在日历中，只是不再显示在这个超级表单实例里。确定移出？"
      @update:visible="editorVisible = $event"
      @submit="onEditorSubmit"
      @remove="onEditorRemove"
    />
  </div>
</template>

<style scoped>
.super-form-schedule-tab {
  width: 100%;
  /* 20261108-chenweihua：撑满固定高度的内容区，日程列表在区内滚动 */
  height: 100%;
  /* 20261108-chenweihua：底部只留 8px（浏览器批注：底部不要那么大的间距），各 tab 口径一致 */
  box-sizing: border-box;
  padding-bottom: 8px;
  display: flex;
  flex-direction: column;
}
/*
20261108-chenweihua：tab 头部行 —— 左边检索条件，右边「新建日程」固定不缩（靠右）。
   放在表格**上方**的独立 flex 行里，窄屏时按钮仍落在表格右侧可见区内。
*/
.tab-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  width: 100%;
  min-width: 0;
  flex: 0 0 auto;
}
.tab-header__search {
  flex: 1 1 auto;
  min-width: 0;
}
.tab-header__action {
  flex: 0 0 auto;
}
/*
日程列表自己带滚动，给一个确定的高度，否则它会随内容无限撑高。
20261108-chenweihua：页签内容区高度固定后，这里改为「填满剩余高度」而不是写死 560px。
*/
.agenda-wrap {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--n-border-color, #efeff5);
  border-radius: 4px;
}
/* 空态原本写死 360px 下限，内容区变矮后会溢出，这里放开 */
.agenda-wrap :deep(.calendar-agenda-empty) {
  min-height: 0;
}

/*
20261108-chenweihua：一个日程一行显示完（浏览器批注）。
   日历域原样式是「时间两行（起始/结束）+ 标题、副标题两行」，一个条目占 64px；
   这里改成：时间一行「01:00-02:00」，标题与副标题并排一行 —— 一个条目占一行高。
   只在本页生效，日历页的列表样式不动（这里改的是实例页对日历域组件的局部覆盖）。
*/
.agenda-wrap :deep(.calendar-agenda-item) {
  padding: 8px 12px;
}

/* 时间：竖排改横排，宽度按内容走 */
.agenda-wrap :deep(.calendar-agenda-time) {
  flex-direction: row;
  align-items: baseline;
  justify-content: flex-end;
  gap: 0;
  width: auto;
  min-width: 92px;
}

/* 结束时间前加一个连字符：01:00-02:00 */
.agenda-wrap :deep(.calendar-agenda-time .end)::before {
  margin: 0 3px;
  content: '-';
  color: var(--rili-text-3);
}

/* 标题与副标题并排 */
.agenda-wrap :deep(.calendar-agenda-body) {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.agenda-wrap :deep(.calendar-agenda-title) {
  flex: 1 1 auto;
  min-width: 0;
}

.agenda-wrap :deep(.calendar-agenda-meta) {
  flex: 0 0 auto;
  margin-top: 0;
}

/*
20261108-chenweihua：hover 底色不再由 CSS 的 :hover 提供。
   日历域的 :hover 在「条目被滚动到指针下方」时会残留（浏览器不重算 :hover），
   这里把它压回常态底色，高亮改由 JS 维护的 .is-hover 负责（见脚本里的说明）。
*/
.agenda-wrap :deep(.calendar-agenda-item:hover) {
  background: var(--rili-bg-elevated);
}

.agenda-wrap :deep(.calendar-agenda-item.is-hover) {
  background: var(--rili-bg-cell-hover);
}
</style>
