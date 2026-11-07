<script setup lang="ts">
/**
 * 20261107-chenweihua-日程详情（查看模式）
 *
 * 需求：点日程打开的是查看页，不能以编辑方式打开；预览时内容不可编辑。
 *
 * 依赖：naive-ui、@/service/api/system/oss（附件上传）、../utils/calendarCollab（协同人/评论数据层）、
 *      @/views/design/components/UserSelector/index.vue（@ 人员选择器，ref+show() 接入，见
 *      docs/20260528-选择器组件使用指南.md 与 docs/20260515-UserSelector 用户选择器使用指南.md）
 * 被依赖：views/_business/rili-calendar/index.vue
 * 约束：
 *  1. 本组件纯只读展示日程字段，编辑入口只有「编辑」按钮（emit 给页面层换开编辑器），
 *     表单字段一律用文本渲染，不出现输入控件；
 *  2. 工作情况回复（时间轴评论）是本页面唯一可写区：内容 + 状态 + 附件 + @ 人员；
 *     协同人即日程参与人，被 @ 人员等同时分享效果（分享权限由后端接口落地）；
 *  3. 附件走通用 OSS 上传 fetchUploadFile，评论数据暂存本地（后端接口就绪后换实现）。
 */
import { computed, reactive, ref, watch } from 'vue';
import { NButton, NInput, NModal, NSelect } from 'naive-ui';
import { fetchUploadFile } from '@/service/api/system/oss';
import type { CalendarAttachment, PersonalCalendarEvent } from '@/service/api/oa/calendar';
import { useAuthStore } from '@/store/modules/auth';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { $t } from '@/locales';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import {
  WORK_STATUS_VALUES,
  appendComment,
  eventSeriesKey,
  extractMentionedPeople,
  formatCommentTime,
  parseMentions,
  readCollab,
  readEventExtra
} from '../utils/calendarCollab';
import type {
  CalendarCollaborator,
  CalendarCommentAttachment,
  CalendarWorkComment,
  CalendarWorkStatus
} from '../utils/calendarCollab';
import { recurrenceSummary } from '../utils/recurrence';

interface Props {
  visible: boolean;
  event: PersonalCalendarEvent | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:visible': [visible: boolean];
  /** 点「编辑」：页面层收起详情、打开编辑器 */
  edit: [event: PersonalCalendarEvent];
}>();

defineOptions({ name: 'RiliCalendarEventDetail' });

const authStore = useAuthStore();

/** 协同人 + 评论（每次打开 / 提交后从数据层重读） */
const collaborators = ref<CalendarCollaborator[]>([]);
const comments = ref<CalendarWorkComment[]>([]);

/** 日程扩展字段（富文本内容 / 附件 / 重复明细），打开时读一次 */
const richContentHtml = ref('');
const attachments = ref<CalendarAttachment[]>([]);
const recurrenceText = ref('');

function refreshCollab() {
  if (!props.event) return;
  const record = readCollab(eventSeriesKey(props.event));
  collaborators.value = record.collaborators;
  comments.value = [...record.comments].sort((a, b) => a.time.localeCompare(b.time));

  const extra = readEventExtra(eventSeriesKey(props.event));
  richContentHtml.value = extra.richContent ? sanitizeRichTextHtml(extra.richContent) : '';
  attachments.value = [...(extra.attachments ?? [])];
  recurrenceText.value = recurrenceSummary(
    props.event.recurrenceRule,
    extra.recurrenceDetail,
    new Date((props.event.seriesStartTime || props.event.startTime || '').replace(/-/g, '/'))
  );
}

watch(
  () => props.visible,
  visible => {
    if (!visible) return;
    refreshCollab();
    resetDraft();
  }
);

/** ---------- 回复草稿 ---------- */
const draft = reactive({
  content: '',
  status: 'ongoing' as CalendarWorkStatus,
  attachments: [] as CalendarCommentAttachment[]
});
const uploading = ref(false);
const submitting = ref(false);
const draftError = ref('');

function resetDraft() {
  draft.content = '';
  draft.status = 'ongoing';
  draft.attachments = [];
  draftError.value = '';
}

/** ---------- @ 人员 ---------- */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

function openMentionSelector() {
  // 选择器嵌在本弹窗之上打开，zIndex 必须高于 NModal 的自动层级
  userSelectorRef.value?.show(
    collaborators.value.map(person => ({ id: person.id, name: person.name, photo: person.avatar }))
  );
}

function handleMentionConfirm(users: { id: string | number; name: string }[]) {
  const text = users.map(user => `@${user.name}`).join(' ');
  draft.content = draft.content ? `${draft.content.replace(/\s*$/, '')} ${text} ` : `${text} `;
}

/** ---------- 附件 ---------- */
const fileInputRef = ref<HTMLInputElement | null>(null);

function pickAttachment() {
  fileInputRef.value?.click();
}

async function handleFilesPicked(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  if (!files.length) return;

  uploading.value = true;
  draftError.value = '';
  try {
    for (const file of files) {
      const res = await fetchUploadFile(file);
      if (res.error || !res.data) {
        draftError.value = res.error?.message || $t('calendar.uploadFailed');
        continue;
      }
      draft.attachments.push({
        ossId: String(res.data.ossId),
        name: res.data.originalName || file.name,
        url: res.data.url
      });
    }
  } catch (err) {
    draftError.value = err instanceof Error ? err.message : $t('calendar.uploadFailed');
  } finally {
    uploading.value = false;
  }
}

function removeAttachment(index: number) {
  draft.attachments.splice(index, 1);
}

function openAttachment(url: string) {
  if (url) window.open(url, '_blank');
}

/** ---------- 提交回复 ---------- */
function submitComment() {
  const content = draft.content.trim();
  if (!content) {
    draftError.value = $t('calendar.replyContentRequired');
    return;
  }
  if (!props.event) return;

  submitting.value = true;
  try {
    // 被 @ 名单：协同人 + 历史评论已 @ 过的人 的并集里做最长匹配
    const candidates: CalendarCollaborator[] = [...collaborators.value];
    for (const comment of comments.value) {
      for (const person of comment.mentions) {
        if (!candidates.some(c => c.id === person.id)) candidates.push(person);
      }
    }
    const user = authStore.userInfo.user;
    const comment: CalendarWorkComment = {
      id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      seriesKey: eventSeriesKey(props.event),
      authorId: String(user?.userId ?? ''),
      authorName: user?.nickName || user?.userName || $t('calendar.replyAnonymous'),
      authorAvatar: undefined,
      time: formatCommentTime(new Date()),
      content,
      status: draft.status,
      attachments: [...draft.attachments],
      mentions: extractMentionedPeople(content, candidates)
    };
    appendComment(comment);
    refreshCollab();
    resetDraft();
  } finally {
    submitting.value = false;
  }
}

/** ---------- 展示辅助 ---------- */
/** 状态值 → i18n key（新增状态只需在此登记，选项与时间轴标签共用同一映射） */
const WORK_STATUS_I18N = {
  notStarted: 'calendar.statusNotStarted',
  ongoing: 'calendar.statusOngoing',
  overdue: 'calendar.statusOverdue',
  done: 'calendar.statusDone'
} as const;

const statusOptions = computed(() =>
  WORK_STATUS_VALUES.map(value => ({
    value,
    label: $t(WORK_STATUS_I18N[value])
  }))
);

function statusLabel(status: CalendarWorkStatus): string {
  return $t(WORK_STATUS_I18N[status]);
}

/** @ 渲染片段（mention 高亮，等同时分享标记） */
function renderSegments(comment: CalendarWorkComment) {
  const candidates: CalendarCollaborator[] = [...collaborators.value];
  for (const person of comment.mentions) {
    if (!candidates.some(c => c.id === person.id)) candidates.push(person);
  }
  return parseMentions(comment.content, candidates);
}

/**
 * 时间范围文案
 *
 * 后端给的是无时区后缀的 "yyyy-MM-dd HH:mm:ss" 本地时间串，直接切片展示，
 * 不做 Date 解析（避免部分引擎对不带 T 的空格格式解析不一致）。
 */
function timeRangeText(event: PersonalCalendarEvent): string {
  const dayOf = (text: string) => text.slice(0, 10);
  const minuteOf = (text: string) => text.slice(11, 16);
  const start = event.startTime || '';

  if (event.allDay) {
    const end = event.endTime || '';
    if (!end || dayOf(end) === dayOf(start)) return `${$t('calendar.allDay')} · ${dayOf(start)}`;
    return `${$t('calendar.allDay')} · ${dayOf(start)} ~ ${dayOf(end)}`;
  }
  if (!event.endTime) return `${dayOf(start)} ${minuteOf(start)}`;
  if (dayOf(event.endTime) === dayOf(start)) {
    return `${dayOf(start)} ${minuteOf(start)} ~ ${minuteOf(event.endTime)}`;
  }
  return `${dayOf(start)} ${minuteOf(start)} ~ ${dayOf(event.endTime)} ${minuteOf(event.endTime)}`;
}

// 20261107-chenweihua-加大详情弹窗宽度：工作情况时间轴 / 正文在 680px 下换行过密
const MODAL_STYLE = { width: '960px', maxWidth: '94vw' };
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    class="calendar-detail"
    :title="$t('calendar.detailTitle')"
    :style="MODAL_STYLE"
    :mask-closable="true"
    @update:show="emit('update:visible', $event)"
  >
    <div v-if="event" class="calendar-detail-body">
      <div class="calendar-detail-head">
        <span class="calendar-detail-color" :style="{ backgroundColor: event.color || '#0E62FF' }" />
        <div class="calendar-detail-heading">
          <div class="calendar-detail-title">{{ event.title }}</div>
          <div class="calendar-detail-meta">
            <span>{{ timeRangeText(event) }}</span>
            <span v-if="recurrenceText">· {{ recurrenceText }}</span>
          </div>
        </div>
      </div>

      <dl class="calendar-detail-fields">
        <template v-if="event.location">
          <dt>{{ $t('calendar.editorLocation') }}</dt>
          <dd>{{ event.location }}</dd>
        </template>
        <template v-if="richContentHtml">
          <dt>{{ $t('calendar.editorRichContent') }}</dt>
          <!-- 富文本经 sanitizeRichTextHtml 净化后才进 DOM，与全站 v-html 口径一致 -->
          <dd class="rich" v-html="richContentHtml" />
        </template>
        <template v-if="event.content">
          <dt>{{ $t('calendar.editorContent') }}</dt>
          <dd class="multiline">{{ event.content }}</dd>
        </template>
        <template v-if="attachments.length">
          <dt>{{ $t('calendar.editorAttachments') }}</dt>
          <dd>
            <div class="calendar-worklog-files">
              <button
                v-for="file in attachments"
                :key="file.ossId"
                type="button"
                class="calendar-worklog-file"
                :title="file.url"
                @click="openAttachment(file.url)"
              >
                {{ file.name }}
              </button>
            </div>
          </dd>
        </template>
        <dt>{{ $t('calendar.collaborators') }}</dt>
        <dd>
          <div v-if="collaborators.length" class="calendar-detail-people">
            <span v-for="person in collaborators" :key="person.id" class="calendar-detail-person">
              {{ person.name }}
            </span>
          </div>
          <span v-else class="calendar-detail-empty">{{ $t('calendar.noCollaborators') }}</span>
        </dd>
      </dl>

      <section class="calendar-detail-worklog">
        <h4 class="calendar-detail-section">{{ $t('calendar.workLog') }}</h4>

        <ol v-if="comments.length" class="calendar-worklog-timeline">
          <li v-for="comment in comments" :key="comment.id" class="calendar-worklog-item">
            <span class="calendar-worklog-dot" :class="comment.status" />
            <div class="calendar-worklog-main">
              <div class="calendar-worklog-head">
                <span class="author">{{ comment.authorName }}</span>
                <span class="time">{{ comment.time }}</span>
                <span class="status" :class="comment.status">{{ statusLabel(comment.status) }}</span>
              </div>
              <p class="calendar-worklog-content">
                <span
                  v-for="(segment, index) in renderSegments(comment)"
                  :key="index"
                  :class="{ mention: segment.mention }"
                >
                  {{ segment.text }}
                </span>
              </p>
              <div v-if="comment.attachments.length" class="calendar-worklog-files">
                <button
                  v-for="file in comment.attachments"
                  :key="file.ossId"
                  type="button"
                  class="calendar-worklog-file"
                  :title="file.url"
                  @click="openAttachment(file.url)"
                >
                  {{ file.name }}
                </button>
              </div>
            </div>
          </li>
        </ol>
        <p v-else class="calendar-detail-empty">{{ $t('calendar.noWorkLog') }}</p>

        <div class="calendar-worklog-editor">
          <NInput
            v-model:value="draft.content"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 5 }"
            :placeholder="$t('calendar.replyPlaceholder')"
          />
          <div class="calendar-worklog-tools">
            <NButton size="small" tertiary @click="openMentionSelector">
              {{ $t('calendar.replyAt') }}
            </NButton>
            <NSelect
              v-model:value="draft.status"
              size="small"
              class="calendar-worklog-status"
              :options="statusOptions"
            />
            <NButton size="small" tertiary :loading="uploading" @click="pickAttachment">
              {{ uploading ? $t('calendar.replyAttaching') : $t('calendar.replyAttach') }}
            </NButton>
            <span v-if="draft.attachments.length" class="calendar-worklog-files inline">
              <button
                v-for="(file, index) in draft.attachments"
                :key="file.ossId"
                type="button"
                class="calendar-worklog-file removable"
                :title="$t('calendar.replyAttachRemove')"
                @click="removeAttachment(index)"
              >
                {{ file.name }} ×
              </button>
            </span>
            <!-- 提交按钮与工具项同一行，靠 margin-left:auto 贴到最右侧 -->
            <NButton
              class="calendar-worklog-submit"
              type="primary"
              size="small"
              :loading="submitting"
              :disabled="uploading"
              @click="submitComment"
            >
              {{ $t('calendar.replySubmit') }}
            </NButton>
          </div>
          <div v-if="draftError" class="calendar-worklog-error">{{ draftError }}</div>
        </div>
      </section>
    </div>

    <template #footer>
      <div class="calendar-detail-footer">
        <NButton tertiary size="small" @click="emit('update:visible', false)">
          {{ $t('calendar.detailClose') }}
        </NButton>
        <NButton type="primary" size="small" :disabled="!event" @click="event && emit('edit', event)">
          {{ $t('calendar.detailEdit') }}
        </NButton>
      </div>
    </template>

    <input ref="fileInputRef" type="file" multiple hidden @change="handleFilesPicked" />
    <UserSelector ref="userSelectorRef" :z-index="4100" @confirm="handleMentionConfirm" />
  </NModal>
</template>

<style scoped lang="scss">
.calendar-detail-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.calendar-detail-head {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.calendar-detail-color {
  width: 4px;
  align-self: stretch;
  min-height: 38px;
  border-radius: 2px;
  flex-shrink: 0;
}

.calendar-detail-title {
  font-size: 16px;
  font-weight: 500;
  color: var(--rili-text-1, #1f2937);
}

.calendar-detail-meta {
  margin-top: 3px;
  font-size: 13px;
  color: var(--rili-text-3, #6b7280);
  font-variant-numeric: tabular-nums;
}

.calendar-detail-fields {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 14px;
  margin: 0;
  font-size: 13px;

  dt {
    color: var(--rili-text-3, #6b7280);
    white-space: nowrap;
  }

  dd {
    margin: 0;
    color: var(--rili-text-1, #1f2937);
  }

  dd.multiline {
    white-space: pre-wrap;
  }

  /* 富文本内容：只读展示，段落与列表交给全局规则，这里只约束最大高度 */
  dd.rich {
    max-height: 200px;
    overflow-y: auto;
  }
}

.calendar-detail-people {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.calendar-detail-person {
  padding: 1px 8px;
  color: var(--rili-primary, #0e62ff);
  background: var(--rili-primary-tint, #eef4ff);
  border-radius: 10px;
}

.calendar-detail-empty {
  color: var(--rili-text-3, #9ca3af);
}

.calendar-detail-section {
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 500;
  color: var(--rili-text-1, #1f2937);
}

/* ---------- 时间轴 ---------- */
.calendar-worklog-timeline {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0 0 12px;
  padding: 0 0 0 18px;
  list-style: none;

  &::before {
    content: '';
    position: absolute;
    top: 6px;
    bottom: 6px;
    left: 4px;
    width: 1px;
    background: var(--rili-line-5, rgb(0 20 92 / 8%));
  }
}

.calendar-worklog-item {
  position: relative;
}

.calendar-worklog-dot {
  position: absolute;
  top: 5px;
  left: -18px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #f59e0b;

  &.done {
    background: #00b996;
  }

  /* 未开始：灰点；已超期：红点（进行中沿用默认橙色） */
  &.notStarted {
    background: #9ca3af;
  }

  &.overdue {
    background: #ff434d;
  }
}

.calendar-worklog-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;

  .author {
    font-weight: 500;
    color: var(--rili-text-1, #1f2937);
    font-size: 13px;
  }

  .time {
    color: var(--rili-text-3, #9ca3af);
    font-variant-numeric: tabular-nums;
  }

  .status {
    padding: 0 6px;
    border-radius: 2px;
    color: #fff;
    background: #f59e0b;

    &.done {
      background: #00b996;
    }

    &.notStarted {
      background: #9ca3af;
    }

    &.overdue {
      background: #ff434d;
    }
  }
}

.calendar-worklog-content {
  margin: 3px 0 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--rili-text-1, #1f2937);
  white-space: pre-wrap;

  .mention {
    color: var(--rili-primary, #0e62ff);
    background: var(--rili-primary-tint, #eef4ff);
    border-radius: 3px;
    padding: 0 2px;
  }
}

.calendar-worklog-files {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;

  &.inline {
    flex: 1;
    min-width: 0;
  }
}

.calendar-worklog-file {
  padding: 2px 8px;
  font-size: 12px;
  color: var(--rili-primary, #0e62ff);
  cursor: pointer;
  background: var(--rili-bg-panel, #f7f8fb);
  border: 1px solid var(--rili-line-5, rgb(0 20 92 / 8%));
  border-radius: 3px;

  &:hover {
    background: var(--rili-primary-tint, #eef4ff);
  }
}

/* ---------- 回复编辑区 ---------- */
.calendar-worklog-editor {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  background: var(--rili-bg-panel, #f7f8fb);
  border-radius: 6px;
}

.calendar-worklog-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.calendar-worklog-status {
  width: 110px;
}

.calendar-worklog-error {
  font-size: 12px;
  color: var(--rili-badge-work, #ff434d);
}

/* 提交按钮与工具项同一行，margin-left:auto 把按钮推到行尾；窄屏换行后仍靠右 */
.calendar-worklog-submit {
  margin-left: auto;
}

.calendar-detail-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
