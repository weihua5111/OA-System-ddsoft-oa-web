<script setup lang="ts">
/**
 * 20261106-chenweihua-日历日程编辑器
 *
 * 20261107-chenweihua-新增：
 *  - 重复规则联动（每周选星期 / 每月按日或第几周周几 / 每年按月日、月第几周周几、季度日）；
 *  - 日程内容（富文本，位于备注上方）；
 *  - 附件上传（位于备注下方，走通用 OSS）；
 *  - 协同人（日程参与人）。
 *
 * 依赖：naive-ui（NModal / NInput / NSelect / NDatePicker / NSwitch / NPopconfirm / NTag / NButton）、
 *      @/components/workflow/RichTextEditor.vue（全站共用富文本）、
 *      @/service/api/oa/calendar（类型）、@/service/api/system/oss（附件上传）、
 *      ../constants（选项）、../utils/recurrence（重复明细联动与校验）、
 *      ../utils/calendarCollab（协同人与扩展字段本地暂存）
 * 被依赖：views/_business/rili-calendar/index.vue
 * 约束：
 *  1. 组件只做表单与本地校验，不发请求：保存 / 删除由页面层调用 API，
 *     这样编辑器的打开关闭与列表刷新由同一个地方控制；
 *  2. 全天日程只让用户选日期，提交时补 00:00:00 / 23:59:59（与后端归一化口径一致）；
 *  3. naive-ui 未配置自动导入，所有组件必须显式 import；
 *  4. 后端尚未支持 richContent / attachments / recurrenceDetail，payload 里照发
 *     （未知字段被后端忽略），同时由本地扩展层暂存，保证前端阶段保存后能完整回填。
 */
import { computed, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import { NButton, NDatePicker, NInput, NModal, NPopconfirm, NSelect, NSwitch, NTag } from 'naive-ui';
import type {
  CalendarAttachment,
  CalendarEventSavePayload,
  CalendarRecurrenceDetail,
  PersonalCalendarEvent
} from '@/service/api/oa/calendar';
import { fetchUploadFile } from '@/service/api/system/oss';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { $t } from '@/locales';
import { parseLocalTime } from '../utils/flowEvents';
import { EVENT_TYPE_COLORS } from '../utils/calendarItems';
import { EVENT_TYPE_OPTION_KEYS, RECURRENCE_OPTION_KEYS, REMIND_OPTION_KEYS } from '../constants';
import { eventSeriesKey, readCollab, readEventExtra } from '../utils/calendarCollab';
import type { CalendarCollaborator } from '../utils/calendarCollab';
import { normalizeRecurrenceDetail, seedRecurrenceDetail, validateRecurrenceDetail } from '../utils/recurrence';
import RecurrencePicker from './RecurrencePicker.vue';

interface Props {
  /** 是否显示 */
  visible: boolean;
  /** 编辑的日程；null = 新建 */
  event?: PersonalCalendarEvent | null;
  /** 新建时的默认日期（yyyy-MM-dd） */
  defaultDateIso?: string;
  /** 保存 / 删除请求进行中（禁用按钮，避免重复提交） */
  saving?: boolean;
  /**
   * 移除按钮的文案。
   * <p>
   * 20261108-chenweihua：超级表单实例的「日程」tab 里，这个按钮的语义是
   * 「移出实例」（只解关联，日程本身保留），与日历页的「删除」不是一回事。
   * 传空串时保持原来的「删除」文案 —— 日历页的行为不能被改。
   */
  removeText?: string;
  /** 移除确认的提示文案；为空时用原来的删除确认文案 */
  removeConfirmText?: string;
}

const props = withDefaults(defineProps<Props>(), {
  event: null,
  defaultDateIso: '',
  saving: false,
  removeText: '',
  removeConfirmText: ''
});

const emit = defineEmits<{
  'update:visible': [visible: boolean];
  /** 提交表单：id 为空表示新建；collaborators 随表单交给页面层落库 */
  submit: [payload: CalendarEventSavePayload, id: string | null, collaborators: CalendarCollaborator[]];
  /** 删除整个序列 */
  remove: [id: string];
}>();

defineOptions({ name: 'RiliCalendarEventEditor' });

/**
 * NSelect 的 value 不接受 null；「不提醒」用一个哨兵字符串占位，
 * 提交前再由 onRemindChange 还原成 null（后端用 null 表示不提醒）。
 */
const REMIND_NONE = 'none';

/** 表单状态 */
interface EditorForm {
  title: string;
  eventType: string;
  allDay: boolean;
  startMs: number | null;
  endMs: number | null;
  location: string;
  remindMinutes: number | null;
  recurrenceRule: string;
  color: string;
  content: string;
  /** 日程内容（富文本 HTML） */
  richContent: string;
  /** 附件（备注下方，20261107 新增） */
  attachments: CalendarAttachment[];
  /** 重复明细（联动选择结果，随 recurrenceRule 生效） */
  recurrenceDetail: CalendarRecurrenceDetail;
}

const form = ref<EditorForm>(createEmptyForm());
const errorText = ref('');

/** 空表单：默认开始时间为「今天 09:00」，结束 10:00（用户打开即可保存） */
function createEmptyForm(): EditorForm {
  const base = props.defaultDateIso ? parseLocalTime(`${props.defaultDateIso} 09:00:00`) : null;
  const start = base ?? defaultStart();
  const end = new Date(start.getTime() + 60 * 60000);
  return {
    title: '',
    eventType: 'personal',
    allDay: false,
    startMs: start.getTime(),
    endMs: end.getTime(),
    location: '',
    remindMinutes: 15,
    recurrenceRule: 'NONE',
    color: EVENT_TYPE_COLORS.personal,
    content: '',
    richContent: '',
    attachments: [],
    recurrenceDetail: normalizeRecurrenceDetail(null)
  };
}

function defaultStart(): Date {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 0, 0);
  return start;
}

/**
 * 协同人（日程参与人）：编辑现有日程时从数据层回填，提交时随 payload 交给页面层落库。
 * 用户选择器按 docs/20260528-选择器组件使用指南.md 的统一签名接入
 * （实际组件为 @/views/design/components/UserSelector/index.vue，ref + show() 打开）。
 */
const collaborators = ref<CalendarCollaborator[]>([]);
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

function openCollaboratorSelector() {
  userSelectorRef.value?.show(
    collaborators.value.map(person => ({ id: person.id, name: person.name, photo: person.avatar }))
  );
}

function handleCollaboratorConfirm(users: { id: string | number; name: string; photo?: string }[]) {
  collaborators.value = users.map(user => ({
    id: String(user.id),
    name: user.name,
    avatar: user.photo
  }));
}

function removeCollaborator(id: string) {
  collaborators.value = collaborators.value.filter(person => person.id !== id);
}

/**
 * 附件（备注下方，20261107 新增）
 *
 * 用隐藏 input + 通用 OSS 上传（与详情页评论附件同一接口），不引 NUpload：
 * 附件要落进 payload 的自定义结构（ossId/名称/URL 三要素），直接拿返回值组装更可控。
 */
const attachmentInputRef = ref<HTMLInputElement | null>(null);
const uploadingAttachment = ref(false);

function pickAttachment() {
  attachmentInputRef.value?.click();
}

async function handleAttachmentPicked(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  if (!files.length) return;

  uploadingAttachment.value = true;
  errorText.value = '';
  try {
    for (const file of files) {
      const res = await fetchUploadFile(file);
      if (res.error || !res.data) {
        errorText.value = res.error?.message || $t('calendar.uploadFailed');
        continue;
      }
      form.value.attachments.push({
        ossId: String(res.data.ossId),
        name: res.data.originalName || file.name,
        url: res.data.url
      });
    }
  } catch (err) {
    errorText.value = err instanceof Error ? err.message : $t('calendar.uploadFailed');
  } finally {
    uploadingAttachment.value = false;
  }
}

function removeAttachment(index: number) {
  form.value.attachments.splice(index, 1);
}

/** 编辑已有日程时回填表单 */
function fillFromEvent(event: PersonalCalendarEvent) {
  // 重复日程回填「序列锚点」而不是这次发生的时刻：否则保存会把整条序列挪到被点中的那一次
  const start = parseLocalTime(event.seriesStartTime || event.startTime) ?? defaultStart();
  const seriesEnd = parseLocalTime(event.seriesEndTime || event.endTime);
  const eventType = event.eventType || 'personal';
  const seriesKey = eventSeriesKey(event);
  const extra = readEventExtra(seriesKey);
  form.value = {
    title: event.title,
    eventType,
    allDay: Boolean(event.allDay),
    startMs: start.getTime(),
    endMs: seriesEnd ? seriesEnd.getTime() : new Date(start.getTime() + 60 * 60000).getTime(),
    location: event.location || '',
    remindMinutes: numOrNull(event.remindMinutes),
    recurrenceRule: event.recurrenceRule || 'NONE',
    color: event.color || EVENT_TYPE_COLORS[eventType] || EVENT_TYPE_COLORS.personal,
    content: event.content || '',
    // 后端暂未返回这三项，从本地扩展层回填（有真实接口后改成优先取 event.*）
    richContent: extra.richContent || '',
    attachments: [...(extra.attachments ?? [])],
    recurrenceDetail: normalizeRecurrenceDetail(extra.recurrenceDetail)
  };
  collaborators.value = [...readCollab(seriesKey).collaborators];
}

watch(
  () => props.visible,
  visible => {
    if (!visible) return;
    errorText.value = '';
    if (props.event) fillFromEvent(props.event);
    else {
      form.value = createEmptyForm();
      collaborators.value = [];
    }
  }
);

/** 切换日程类型时同步主题色（用户手动选过颜色后不再覆盖） */
function onTypeChange(type: string | null) {
  const value = type || 'personal';
  const previousDefault = EVENT_TYPE_COLORS[form.value.eventType] || EVENT_TYPE_COLORS.personal;
  form.value.eventType = value;
  // 只有当前颜色仍是「上一类型的默认色」时才跟随切换，用户自选的颜色保持不动
  if (!form.value.color || form.value.color === previousDefault) {
    form.value.color = EVENT_TYPE_COLORS[value] || EVENT_TYPE_COLORS.personal;
  }
}

/**
 * 重复规则切换：非 NONE 时按「开始时间所在星期 / 日期」seed 联动默认值
 *
 * 为什么在切换时 seed 而不是打开时：NONE 是常态，新建流程里多数用户不动这个下拉；
 * 真正切到每周/每月/每年的一瞬，开始时间已经确定，此时填充最贴合用户直觉
 * （Google/腾讯日历同口径），且用户改开始时间后重切一次即可刷新。
 */
function onRecurrenceChange(value: string | null) {
  const rule = value || 'NONE';
  form.value.recurrenceRule = rule;
  if (rule === 'NONE' || rule === 'DAILY') return;
  const start = form.value.startMs ? new Date(form.value.startMs) : defaultStart();
  form.value.recurrenceDetail = seedRecurrenceDetail(rule, start);
}

function onRemindChange(value: string | number | null) {
  form.value.remindMinutes = value === null || value === '' || value === REMIND_NONE ? null : Number(value);
}

/** 全天开关：打开时把时间对齐到当天边界，关掉时恢复 09:00-10:00 */
function onAllDayChange(allDay: boolean) {
  form.value.allDay = allDay;
  const start = form.value.startMs ? new Date(form.value.startMs) : defaultStart();
  if (allDay) {
    const dateStart = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
    form.value.startMs = dateStart;
    form.value.endMs = dateStart;
  } else if (start.getHours() === 0 && start.getMinutes() === 0) {
    const nine = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 9, 0, 0).getTime();
    form.value.startMs = nine;
    form.value.endMs = nine + 60 * 60000;
  }
}

/** 开始时间变化：结束时间早于开始时顺延一小时，避免出现负时长 */
function onStartChange(value: number | null) {
  form.value.startMs = value;
  if (value === null) return;
  if (form.value.endMs === null || form.value.endMs < value) {
    form.value.endMs = value + 60 * 60000;
  }
}

const titleLength = computed(() => form.value.title.trim().length);
const canSubmit = computed(() => titleLength.value > 0 && titleLength.value <= 200 && form.value.startMs !== null);

/** 本地校验 + 组装请求体 */
function buildPayload(): CalendarEventSavePayload | null {
  const title = form.value.title.trim();
  if (!title) {
    errorText.value = $t('calendar.editorTitleRequired');
    return null;
  }
  if (title.length > 200) {
    errorText.value = $t('calendar.editorTitleTooLong');
    return null;
  }
  if (form.value.startMs === null) {
    errorText.value = $t('calendar.editorStartRequired');
    return null;
  }
  const start = new Date(form.value.startMs);
  const end = form.value.endMs === null ? null : new Date(form.value.endMs);
  if (end && end.getTime() < start.getTime()) {
    errorText.value = $t('calendar.editorEndBeforeStart');
    return null;
  }

  const recurrenceDetail = normalizeRecurrenceDetail(form.value.recurrenceDetail);
  const recurrenceError = validateRecurrenceDetail(form.value.recurrenceRule, recurrenceDetail);
  if (recurrenceError) {
    errorText.value = recurrenceError;
    return null;
  }

  const allDay = form.value.allDay;
  let endText: string | null = null;
  if (allDay) {
    endText = formatDate(end ?? start, true);
  } else if (end) {
    endText = formatDateTime(end);
  }

  return {
    title,
    startTime: allDay ? formatDate(start, false) : formatDateTime(start),
    endTime: endText,
    allDay,
    eventType: form.value.eventType,
    location: form.value.location.trim() || null,
    color: form.value.color,
    remindMinutes: form.value.remindMinutes,
    recurrenceRule: form.value.recurrenceRule,
    content: form.value.content.trim() || null,
    richContent: form.value.richContent.trim() || null,
    attachments: [...form.value.attachments],
    recurrenceDetail:
      form.value.recurrenceRule === 'NONE' || form.value.recurrenceRule === 'DAILY' ? null : recurrenceDetail
  };
}

function handleSubmit() {
  const payload = buildPayload();
  if (!payload) return;
  emit('submit', payload, props.event?.seriesId || props.event?.id || null, [...collaborators.value]);
}

function handleRemove() {
  const id = props.event?.seriesId || props.event?.id;
  if (id) emit('remove', id);
}

/** Date → yyyy-MM-dd HH:mm:ss（本地时区） */
function formatDateTime(date: Date): string {
  const pad = (n: number) => `${n}`.padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** Date → yyyy-MM-dd 00:00:00（全天开始） / yyyy-MM-dd 23:59:59（全天结束） */
function formatDate(date: Date, endOfDay: boolean): string {
  const pad = (n: number) => `${n}`.padStart(2, '0');
  const iso = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${iso} ${endOfDay ? '23:59:59' : '00:00:00'}`;
}

function numOrNull(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

/** 颜色可选值：与日程类型默认色一致 */
const COLOR_OPTIONS = Object.values(EVENT_TYPE_COLORS);

/**
 * 标题文字实时跟随所选颜色。
 * 通过 CSS 变量下发给 NInput 内部输入框（Naive 的文字色写死在内部元素上，外层 color 够不到）；
 * 未输入标题时不下发变量，输入框回落到主题默认色 —— 空标题不需要染上颜色。
 */
const titleColorStyle = computed<CSSProperties | undefined>(() =>
  form.value.title.trim() ? ({ '--editor-title-color': form.value.color } as CSSProperties) : undefined
);

/**
 * NModal 通过 Teleport 挂到 body，scoped 样式够不到卡片，宽度只能走 style 绑定。
 * 1020px：最宽的一行是「每年按」+ 3 个下拉 + 天数上限提示（实测 945px 内容），
 * 960px 时提示会被挤到第二行，故按实测值再留余量。
 */
const MODAL_STYLE = { width: '1020px', maxWidth: '94vw' };

/** 选项文案按当前语言解析 */
const typeOptions = computed(() =>
  EVENT_TYPE_OPTION_KEYS.map(item => ({ value: item.value, label: $t(item.labelKey) }))
);
const recurrenceOptions = computed(() =>
  RECURRENCE_OPTION_KEYS.map(item => ({ value: item.value, label: $t(item.labelKey) }))
);
const remindOptions = computed(() =>
  REMIND_OPTION_KEYS.map(item => ({ value: item.value ?? REMIND_NONE, label: $t(item.labelKey) }))
);
const remindValue = computed(() => form.value.remindMinutes ?? REMIND_NONE);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    class="calendar-editor"
    :title="event ? $t('calendar.editorEditTitle') : $t('calendar.editorCreateTitle')"
    :style="MODAL_STYLE"
    :mask-closable="true"
    @update:show="emit('update:visible', $event)"
  >
    <div class="calendar-editor-form">
      <!-- 标题与颜色同一行：选中的颜色实时作用到标题文字（未输入标题时不染色） -->
      <div class="calendar-editor-title-row" :style="titleColorStyle">
        <NInput
          class="calendar-editor-title"
          :value="form.title"
          :maxlength="200"
          show-count
          :placeholder="$t('calendar.editorTitlePlaceholder')"
          @update:value="form.title = $event"
        />
        <div class="calendar-editor-colors">
          <span class="calendar-editor-label">{{ $t('calendar.editorColor') }}</span>
          <button
            v-for="color in COLOR_OPTIONS"
            :key="color"
            type="button"
            class="calendar-editor-color"
            :class="{ selected: form.color === color }"
            :style="{ backgroundColor: color }"
            :aria-label="color"
            @click="form.color = color"
          />
        </div>
      </div>

      <div v-if="event?.recurring" class="calendar-editor-series-hint">
        {{ $t('calendar.editorSeriesHint') }}
      </div>

      <div class="calendar-editor-row">
        <label class="calendar-editor-field">
          <span class="calendar-editor-field-label">{{ $t('calendar.editorType') }}</span>
          <NSelect
            class="calendar-editor-col"
            :value="form.eventType"
            :options="typeOptions"
            @update:value="onTypeChange"
          />
        </label>
        <label class="calendar-editor-field">
          <span class="calendar-editor-field-label">{{ $t('calendar.editorRecurrence') }}</span>
          <NSelect
            class="calendar-editor-col"
            :value="form.recurrenceRule"
            :options="recurrenceOptions"
            @update:value="onRecurrenceChange"
          />
        </label>
        <label class="calendar-editor-field">
          <span class="calendar-editor-field-label">{{ $t('calendar.editorRemind') }}</span>
          <NSelect
            class="calendar-editor-col"
            :value="remindValue"
            :options="remindOptions"
            @update:value="onRemindChange"
          />
        </label>
      </div>

      <RecurrencePicker
        v-if="form.recurrenceRule === 'WEEKLY' || form.recurrenceRule === 'MONTHLY' || form.recurrenceRule === 'YEARLY'"
        v-model="form.recurrenceDetail"
        :rule="form.recurrenceRule"
      />

      <!-- 全天开关与起止时间同一行，避免开关独占一行造成纵向留白 -->
      <div class="calendar-editor-row">
        <label class="calendar-editor-field calendar-editor-field--allday">
          <span class="calendar-editor-field-label">{{ $t('calendar.editorAllDay') }}</span>
          <NSwitch :value="form.allDay" @update:value="onAllDayChange" />
        </label>
        <label class="calendar-editor-field">
          <span class="calendar-editor-field-label">{{ $t('calendar.editorStart') }}</span>
          <NDatePicker
            class="calendar-editor-col"
            :value="form.startMs"
            :type="form.allDay ? 'date' : 'datetime'"
            :placeholder="$t('calendar.editorStart')"
            @update:value="onStartChange"
          />
        </label>
        <label class="calendar-editor-field">
          <span class="calendar-editor-field-label">{{ $t('calendar.editorEnd') }}</span>
          <NDatePicker
            class="calendar-editor-col"
            :value="form.endMs"
            :type="form.allDay ? 'date' : 'datetime'"
            :placeholder="$t('calendar.editorEnd')"
            @update:value="form.endMs = $event"
          />
        </label>
      </div>

      <NInput
        :value="form.location"
        :maxlength="200"
        :placeholder="$t('calendar.editorLocation')"
        @update:value="form.location = $event"
      />

      <!-- 日程内容（富文本，位于备注上方） -->
      <div class="calendar-editor-field">
        <span class="calendar-editor-field-label">{{ $t('calendar.editorRichContent') }}</span>
        <RichTextEditor
          v-model="form.richContent"
          :height="180"
          :placeholder="$t('calendar.editorRichContentPlaceholder')"
        />
      </div>

      <NInput
        :value="form.content"
        type="textarea"
        :autosize="{ minRows: 3, maxRows: 6 }"
        :maxlength="500"
        :placeholder="$t('calendar.editorContent')"
        @update:value="form.content = $event"
      />

      <!-- 附件（备注下方）：隐藏 input + 通用 OSS 上传，不用 NUpload（结构要进自定义 payload） -->
      <div class="calendar-editor-field">
        <span class="calendar-editor-field-label">{{ $t('calendar.editorAttachments') }}</span>
        <div class="calendar-editor-attach">
          <NButton size="small" tertiary :loading="uploadingAttachment" @click="pickAttachment">
            {{ uploadingAttachment ? $t('calendar.replyAttaching') : $t('calendar.editorAttachmentsAdd') }}
          </NButton>
          <div v-if="form.attachments.length" class="calendar-editor-attach-list">
            <NTag
              v-for="(file, index) in form.attachments"
              :key="file.ossId"
              size="small"
              type="info"
              closable
              @close="removeAttachment(index)"
            >
              {{ file.name }}
            </NTag>
          </div>
        </div>
      </div>

      <!-- 协同人：日程参与人，可在详情页回复工作情况；@ 分享由后端权限落地 -->
      <div class="calendar-editor-collab">
        <div class="calendar-editor-collab-head">
          <span class="calendar-editor-field-label">{{ $t('calendar.collaborators') }}</span>
          <button type="button" class="calendar-editor-collab-add" @click="openCollaboratorSelector">
            {{ $t('calendar.collaboratorsAdd') }}
          </button>
        </div>
        <div v-if="collaborators.length" class="calendar-editor-collab-tags">
          <NTag
            v-for="person in collaborators"
            :key="person.id"
            size="small"
            type="info"
            :closable="!saving"
            @close="removeCollaborator(person.id)"
          >
            {{ person.name }}
          </NTag>
        </div>
        <div v-else class="calendar-editor-collab-empty">{{ $t('calendar.noCollaborators') }}</div>
      </div>

      <div v-if="errorText" class="calendar-editor-error">{{ errorText }}</div>
    </div>

    <UserSelector ref="userSelectorRef" :z-index="4100" @confirm="handleCollaboratorConfirm" />
    <input ref="attachmentInputRef" type="file" multiple hidden @change="handleAttachmentPicked" />

    <template #footer>
      <div class="calendar-editor-footer">
        <NPopconfirm v-if="event" @positive-click="handleRemove">
          <template #trigger>
            <button type="button" class="calendar-editor-btn danger" :disabled="saving">
              {{ props.removeText || $t('calendar.editorDelete') }}
            </button>
          </template>
          {{
            props.removeConfirmText ||
            (event.recurring ? $t('calendar.editorDeleteSeriesConfirm') : $t('calendar.editorDeleteConfirm'))
          }}
        </NPopconfirm>
        <div class="calendar-editor-footer-right">
          <button type="button" class="calendar-editor-btn" @click="emit('update:visible', false)">
            {{ $t('calendar.editorCancel') }}
          </button>
          <button
            type="button"
            class="calendar-editor-btn primary"
            :disabled="!canSubmit || saving"
            @click="handleSubmit"
          >
            {{ saving ? $t('calendar.editorSaving') : $t('calendar.editorSave') }}
          </button>
        </div>
      </div>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.calendar-editor-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.calendar-editor-row {
  display: flex;
  gap: 8px;
}

/* 标题 + 颜色同一行：标题吃掉剩余宽度，色块固定在右侧不被压缩 */
.calendar-editor-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.calendar-editor-title {
  flex: 1;
  min-width: 0;
}

/* 标题文字色由 titleColorStyle 注入的 CSS 变量驱动；变量缺失时回落 Naive 主题文字色 */
.calendar-editor-title :deep(.n-input__input-el) {
  color: var(--editor-title-color, var(--n-text-color));
}

/* 类型 / 重复 / 提醒：每个下拉都带一行小标签，避免「三个无名下拉框」 */
.calendar-editor-field {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.calendar-editor-field-label {
  font-size: 12px;
  line-height: 16px;
  color: var(--rili-text-3, #6b7280);
}

.calendar-editor-col {
  flex: 1;
  min-width: 0;
}

/* 全天开关跟随时间行：宽度按内容固定，开关下移 5px 对齐右侧输入框中线（32 - 22）/ 2 */
.calendar-editor-field--allday {
  flex: 0 0 auto;
}

.calendar-editor-field--allday :deep(.n-switch) {
  margin-top: 5px;
}

.calendar-editor-label {
  font-size: 14px;
  color: var(--rili-text-2, #4b5563);
  flex-shrink: 0;
}

/* ---------- 协同人 ---------- */
.calendar-editor-collab {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

/* ---------- 附件 ---------- */
.calendar-editor-attach {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.calendar-editor-attach-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.calendar-editor-collab-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.calendar-editor-collab-add {
  padding: 2px 10px;
  font-family: inherit;
  font-size: 12px;
  color: var(--rili-primary, #0e62ff);
  cursor: pointer;
  background: var(--rili-primary-tint, #eef4ff);
  border: none;
  border-radius: 3px;
}

.calendar-editor-collab-add:hover {
  background: var(--rili-primary-hover-tint, #e0ecff);
}

.calendar-editor-collab-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.calendar-editor-collab-empty {
  font-size: 12px;
  color: var(--rili-text-3, #9ca3af);
}

.calendar-editor-colors {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
}

.calendar-editor-color {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 50%;
  cursor: pointer;
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 8%);
}

.calendar-editor-color.selected {
  border-color: var(--rili-text-1, #1f2937);
}

.calendar-editor-error {
  font-size: 13px;
  color: var(--rili-badge-work, #ff434d);
}

.calendar-editor-series-hint {
  margin-top: -4px;
  font-size: 12px;
  color: var(--rili-flow-warning-text, #b45309);
}

.calendar-editor-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.calendar-editor-footer-right {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.calendar-editor-btn {
  padding: 6px 16px;
  font-size: 14px;
  color: var(--rili-text-1, #1f2937);
  cursor: pointer;
  background: var(--rili-bg-panel, #f7f8fb);
  border: 1px solid var(--rili-line-5, rgb(0 20 92 / 8%));
  border-radius: 3px;
}

.calendar-editor-btn.primary {
  color: #fff;
  background: var(--rili-primary-solid, #0e62ff);
  border-color: var(--rili-primary-solid, #0e62ff);
}

.calendar-editor-btn.primary:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.calendar-editor-btn.danger {
  color: var(--rili-badge-work, #ff434d);
  background: transparent;
  border-color: var(--rili-badge-work, #ff434d);
}
</style>
