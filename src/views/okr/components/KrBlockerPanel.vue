<script setup lang="ts">
/**
 * OKR · KR 阻塞项面板（KR 详情页用）
 *
 * 20261106-chenweihua：mock 时代这一页只把阻塞当静态列表渲染，字段名还叫
 * `reporterName / impact / resolveNote` —— 后端 `FeOkrBlocker` 里没有这三列，
 * 所以整块界面永远显示空白。本版按真实契约重写，并把后端已存在的 6 个写动作接上。
 *
 * 三条来自后端的约束（决定界面形态，不是随意选的）：
 * 1. 🔴 状态 4 档（open/resolving/resolved/closed）与「已升级」是两回事：
 *    `escalated` 是独立标记列，升级后即使撤回也保持 '1'（「曾经升级过」是复盘要读的事实），
 *    所以界面用徽章表达升级痕迹，不把它做成第五个状态。
 * 2. 解决说明必填、关闭原因必填 —— 后端 `resolve`/`close` 直接校验字符串非空，
 *    故这两个动作走弹框收集文本，不给「点一下就解决了」的入口。
 * 3. 已解决 / 已关闭的阻塞不能升级（后端会抛「不能升级」），故按钮按状态收敛。
 *
 * `blocker_type` 后端没有词表（只有 DDL 默认值 'other'，契约 Q14 未拍板），
 * 登记表单因此不提供分类下拉，避免前端造一套后端不认的取值。
 *
 * 🔴 组件只 emit，不发请求：写接口与成功后的刷新由页面编排（模块约定 #4）。
 */
import { computed, reactive, ref } from 'vue';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import OkrWriteDrawer from '@/views/okr/components/OkrWriteDrawer.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { useOkrUserOptions } from '@/views/okr/composables/useOkrUserOptions';
import { PLACEHOLDER, formatDateTime } from '@/views/okr/utils/format';
import { BLOCKER_SEVERITY_LABEL, BLOCKER_STATUS_LABEL } from '@/types/api/okr';
import type {
  BlockerSeverity,
  BlockerStatus,
  OkrBlocker,
  OkrBlockerAction,
  OkrBlockerActionPayload,
  OkrBlockerInput
} from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    /** 该 KR 的全部阻塞（含已解决/已关闭） */
    blockers: OkrBlocker[];
    /** 打哪个 KR：登记时随入参一起 emit */
    keyResultId: string;
    /** 周期已归档则禁止一切写操作 */
    readOnly?: boolean;
    /** 取数中 */
    loading?: boolean;
    /** 正在提交的动作 id，用于禁用重复点击 */
    pendingId?: string | null;
  }>(),
  { readOnly: false, loading: false, pendingId: null }
);

const emit = defineEmits<{
  (e: 'create', payload: OkrBlockerInput): void;
  (e: 'action', payload: OkrBlockerActionPayload): void;
}>();

const users = useOkrUserOptions();

/**
 * 20261107-chenweihua：负责人 / 升级对象都改走人员选择器（带组织树与搜索）。
 * 两个字段各用一个实例：登记负责人可为空，升级对象必填，分开后回调不需要再判断「回填到哪个字段」。
 */
const createUserSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const escalateUserSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
/** 登记负责人姓名回显（不提交） */
const createOwnerName = ref('');

/* ---------- 未了结 / 已了结分组 ---------- */

/** 未闭环的两态排前面：风险看板与本页共用同一判据（open + resolving） */
const isOpen = (status: BlockerStatus) => status === 'open' || status === 'resolving';

const openBlockers = computed(() => props.blockers.filter(b => isOpen(b.status)));
const settledBlockers = computed(() => props.blockers.filter(b => !isOpen(b.status)));

/* ---------- 登记 ---------- */

const showCreate = ref(false);
const createForm = reactive({
  title: '',
  description: '',
  severity: 'medium' as BlockerSeverity,
  ownerId: null as string | null,
  dueDate: ''
});

function openCreate(): void {
  users.load();
  createForm.title = '';
  createForm.description = '';
  createForm.severity = 'medium';
  createForm.ownerId = null;
  createOwnerName.value = '';
  createForm.dueDate = '';
  showCreate.value = true;
}

/**
 * 20261110-chenweihua：详情页把「+ 登记阻塞」按钮放到了卡片标题行右上角，
 * 但登记表单的字段、校验与提交都在本组件里 —— 上移按钮不等于上移整个表单，
 * 那样做会让详情页凭空多出一坨阻塞字段逻辑。只暴露这一个「打开弹框」的动作，
 * 依赖方向仍然是「父 → 子触发」，子组件不反向依赖父组件。
 */
defineExpose({ openCreate });

/** 打开登记负责人选择器（可选，确认空列表即清空） */
function openCreateOwner(): void {
  createUserSelectorRef.value?.show(
    createForm.ownerId ? [{ id: createForm.ownerId, name: createOwnerName.value }] : []
  );
}

/** 登记负责人回调：空数组表示取消选择 */
function handleCreateOwnerConfirm(list: Array<{ id: string | number; name: string }>): void {
  const first = list[0] ?? null;
  createForm.ownerId = first ? String(first.id) : null;
  createOwnerName.value = first?.name ?? '';
}

function setTitle(value: string): void {
  createForm.title = value;
}

function setDescription(value: string): void {
  createForm.description = value;
}

function setSeverity(value: BlockerSeverity | string | number): void {
  createForm.severity = value as BlockerSeverity;
}

function setDueDate(value: string | null): void {
  createForm.dueDate = value ?? '';
}

function submitCreate(): void {
  if (!createForm.title.trim()) return;
  const owner = users.options.value.find(option => option.value === createForm.ownerId);
  emit('create', {
    keyResultId: props.keyResultId,
    title: createForm.title.trim(),
    description: createForm.description.trim() || undefined,
    severity: createForm.severity,
    ownerId: createForm.ownerId ?? owner?.value,
    dueDate: createForm.dueDate || undefined
  });
  showCreate.value = false;
}

/* ---------- 需要填写说明的动作 ---------- */

type PendingKind = 'resolve' | 'close' | 'escalate';

const reasonModal = reactive({
  show: false,
  kind: 'resolve' as PendingKind,
  id: '',
  text: '',
  escalateTo: null as string | null
});

const reasonTitle = computed(() => {
  if (reasonModal.kind === 'resolve') return '解决阻塞';
  if (reasonModal.kind === 'close') return '关闭阻塞';
  return '升级给上级';
});

const reasonPlaceholder = computed(() => {
  if (reasonModal.kind === 'resolve') return '必填：当时是怎么解决的（复盘要读这句原话）';
  if (reasonModal.kind === 'close') return '必填：为什么不解决了（如误报、已由其他途径覆盖）';
  return '';
});

/** 弹框正文下方的一句话：把后端的拒绝条件写在人动手之前，而不是等他吃了 500 才知道 */
const reasonHint = computed(() => {
  if (reasonModal.kind === 'resolve') return '后端要求解决说明非空；已关闭的阻塞不能再解决。';
  if (reasonModal.kind === 'close') return '关闭表示不再处理（如误报），与「已解决」是两种结论，复盘会分开统计。';
  return '升级后该阻塞会进入上级的风险看板；已解决或已关闭的不能再升级。';
});

/** 升级对象姓名回显：查人员选项，查不到（尚未加载完）时退回显示 id，不留空白 */
const escalateDisplayName = computed(() => {
  const id = reasonModal.escalateTo;
  if (!id) return '';
  return users.options.value.find(option => option.value === id)?.label ?? id;
});

function openReason(kind: PendingKind, id: string): void {
  reasonModal.kind = kind;
  reasonModal.id = id;
  reasonModal.text = '';
  reasonModal.escalateTo = null;
  reasonModal.show = true;
}

function setReasonText(value: string): void {
  reasonModal.text = value;
}

/** 打开升级对象选择器（必填；空列表保持未选，提交时由 submitReason 拦截） */
function openEscalateOwner(): void {
  escalateUserSelectorRef.value?.show(reasonModal.escalateTo ? [{ id: reasonModal.escalateTo, name: '' }] : []);
}

/** 升级对象回调：只取第一人 */
function handleEscalateOwnerConfirm(list: Array<{ id: string | number; name: string }>): void {
  const first = list[0];
  reasonModal.escalateTo = first ? String(first.id) : null;
}

function submitReason(): void {
  if (reasonModal.kind === 'escalate') {
    if (!reasonModal.escalateTo) return;
    emit('action', { id: reasonModal.id, action: 'escalate', value: reasonModal.escalateTo });
  } else {
    if (!reasonModal.text.trim()) return;
    emit('action', { id: reasonModal.id, action: reasonModal.kind, value: reasonModal.text.trim() });
  }
  reasonModal.show = false;
}

function actionsOf(blocker: OkrBlocker): OkrBlockerAction[] {
  // 🔴 顺序即展示顺序；后端会拒绝的组合（已解决/已关闭再升级、非 open 再标记处理中）不出现
  if (blocker.status === 'closed') return ['remove'];
  const list: OkrBlockerAction[] = [];
  if (blocker.status === 'open') list.push('resolving');
  list.push('resolve');
  if (blocker.status !== 'resolved') list.push('escalate');
  if (blocker.escalated === '1') list.push('withdraw');
  list.push('close');
  list.push('remove');
  return list;
}

const actionLabel: Record<OkrBlockerAction, string> = {
  resolving: '处理中',
  resolve: '解决',
  escalate: '升级',
  withdraw: '撤回升级',
  close: '关闭',
  remove: '删除'
};

function runAction(blocker: OkrBlocker, action: OkrBlockerAction): void {
  // 三个需要正文的动作先开弹框收集，其余直接派发
  if (action === 'resolve' || action === 'close' || action === 'escalate') {
    if (action === 'escalate') users.load();
    openReason(action, blocker.id);
    return;
  }
  emit('action', { id: blocker.id, action });
}

/**
 * 后端 `severity` 只在校验非空时限定白名单，列本身可空且无枚举类，
 * 故未知值原样显示码值而不是硬套四档标签（套错比显示原码更糟）。
 */
function severityLabel(severity: string | null): string {
  if (!severity) return BLOCKER_SEVERITY_LABEL.medium;
  return BLOCKER_SEVERITY_LABEL[severity as BlockerSeverity] ?? severity;
}

/** 升级/撤回的历史痕迹：escalated 是独立标记列，撤回后仍保持 '1' */
function escalationText(blocker: OkrBlocker): string {
  return blocker.escalateTo ? '已升级至上级' : '曾升级（已撤回）';
}
</script>

<template>
  <div class="okr-blocker-panel">
    <!--
      20261110-chenweihua：「+ 登记阻塞」按钮从这一行挪到了卡片标题行的右上角（由详情页放进
      SectionCard 的 #extra 插槽），登记入口从此与「阻塞项」这个标题贴在一起，不用再往下找一行。
      这里只留计数，登记动作由父页通过 ref 调 openCreate 触发，表单与提交逻辑仍在本组件内不外泄。
    -->
    <div class="okr-blocker-panel__bar">
      <span class="okr-blocker-panel__count">
        未了结 {{ openBlockers.length }} 个 · 已了结 {{ settledBlockers.length }} 个
      </span>
    </div>

    <EmptyState v-if="!loading && !blockers.length" description="该 KR 暂无阻塞项" size="small" />

    <ul v-else class="okr-blocker-panel__list">
      <li v-for="item in [...openBlockers, ...settledBlockers]" :key="item.id" class="okr-blocker-panel__item">
        <div class="okr-blocker-panel__head">
          <StatusBadge :status="item.status" size="tiny" />
          <span class="okr-blocker-panel__severity">{{ severityLabel(item.severity) }}</span>
          <em v-if="item.escalated === '1'" class="okr-blocker-panel__escalated">{{ escalationText(item) }}</em>
          <span class="okr-blocker-panel__spacer" />
          <NSpace size="small" :wrap="false">
            <NButton
              v-for="action in actionsOf(item)"
              :key="action"
              size="tiny"
              :disabled="readOnly || pendingId === item.id"
              :loading="pendingId === item.id"
              quaternary
              @click="runAction(item, action)"
            >
              {{ actionLabel[action] }}
            </NButton>
          </NSpace>
        </div>
        <p class="okr-blocker-panel__title">{{ item.title }}</p>
        <p v-if="item.description" class="okr-blocker-panel__desc">{{ item.description }}</p>
        <p class="okr-blocker-panel__meta">
          负责人 {{ item.ownerName ?? PLACEHOLDER }} · 登记 {{ formatDateTime(item.createTime) }}
          <span v-if="item.dueDate">· 期望解决 {{ item.dueDate }}</span>
        </p>
        <p v-if="item.resolveDesc" class="okr-blocker-panel__resolve">解决说明：{{ item.resolveDesc }}</p>
      </li>
    </ul>

    <p class="okr-blocker-panel__foot">
      {{ BLOCKER_STATUS_LABEL.open }}与{{ BLOCKER_STATUS_LABEL.resolving }}计入风险看板；解决阻塞不等于 KR 达成。
    </p>

    <!--
      两个弹框都复用 OkrWriteDrawer（modal 形态）而不是裸写 NModal：
      它的宽度、取消/提交按钮与提交中禁用已经是全模块统一行为，
      且裸 NModal 的 `:style="{ width: ... }"` 会撞 vue/no-static-inline-styles 告警。
    -->
    <OkrWriteDrawer
      mode="modal"
      width="1040px"
      :show="showCreate"
      title="登记阻塞"
      @update:show="showCreate = $event"
      @submit="submitCreate"
    >
      <!-- 20261107-chenweihua：与其他 OKR 新建弹框统一 —— 三列、标签在左 -->
      <NForm label-placement="left" label-width="112" :show-feedback="false">
        <NGrid :cols="3" :x-gap="16" :y-gap="12">
          <NGridItem :span="3">
            <NFormItem label="阻塞标题">
              <NInput :value="createForm.title" placeholder="一句话说清卡在哪里" @update:value="setTitle" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="严重程度">
              <NRadioGroup :value="createForm.severity" @update:value="setSeverity">
                <NRadioButton v-for="(label, code) in BLOCKER_SEVERITY_LABEL" :key="code" :value="code">
                  {{ label }}
                </NRadioButton>
              </NRadioGroup>
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="负责人（可空）">
              <NInput
                class="okr-blocker-panel__picker"
                :value="createOwnerName"
                placeholder="点击选择（默认取 KR 负责人）"
                readonly
                @click="openCreateOwner"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="期望解决日期">
              <NDatePicker
                :formatted-value="createForm.dueDate"
                type="date"
                value-format="yyyy-MM-dd"
                clearable
                class="okr-blocker-panel__date"
                @update:formatted-value="setDueDate"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem :span="3">
            <NFormItem label="影响说明">
              <NInput
                :value="createForm.description"
                type="textarea"
                :rows="3"
                placeholder="影响范围、耽误了哪条链路（选填）"
                @update:value="setDescription"
              />
            </NFormItem>
          </NGridItem>
        </NGrid>
      </NForm>

      <!-- 登记负责人选择器：z-index 盖过外层弹框 -->
      <UserSelector ref="createUserSelectorRef" :limit="1" :z-index="4000" @confirm="handleCreateOwnerConfirm" />
    </OkrWriteDrawer>

    <!-- 解决 / 关闭 / 升级：三个动作共用一个弹框，只有正文控件与必填判据不同 -->
    <OkrWriteDrawer
      mode="modal"
      :show="reasonModal.show"
      :title="reasonTitle"
      :submitting="reasonModal.id !== '' && pendingId === reasonModal.id"
      @update:show="reasonModal.show = $event"
      @submit="submitReason"
    >
      <NInput
        v-if="reasonModal.kind === 'escalate'"
        class="okr-blocker-panel__picker"
        :value="escalateDisplayName"
        placeholder="点击选择升级对象"
        readonly
        @click="openEscalateOwner"
      />
      <NInput
        v-else
        type="textarea"
        :rows="3"
        :value="reasonModal.text"
        :placeholder="reasonPlaceholder"
        @update:value="setReasonText"
      />
      <p class="okr-blocker-panel__reason-hint">{{ reasonHint }}</p>
      <!-- 升级对象选择器 -->
      <UserSelector ref="escalateUserSelectorRef" :limit="1" :z-index="4000" @confirm="handleEscalateOwnerConfirm" />
    </OkrWriteDrawer>
  </div>
</template>

<style scoped>
/* 只读输入框：整块可点，提示可唤起人员选择器 */
.okr-blocker-panel__picker :deep(input) {
  cursor: pointer;
}

.okr-blocker-panel {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  font-family: var(--okr-font-family);
}

.okr-blocker-panel__bar {
  display: flex;
}

.okr-blocker-panel__count {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-blocker-panel__list {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  margin: 0;
  padding: 0;
  list-style: none;
}

.okr-blocker-panel__item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: var(--okr-space-field);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-card);
}

.okr-blocker-panel__head {
  display: flex;
  align-items: center;
  gap: var(--okr-space-inline);
}

.okr-blocker-panel__spacer {
  flex: 1;
}

.okr-blocker-panel__severity,
.okr-blocker-panel__escalated {
  font-size: 12px;
  font-style: normal;
  color: var(--okr-text-secondary);
}

.okr-blocker-panel__escalated {
  color: var(--okr-warning);
}

.okr-blocker-panel__title {
  margin: 0;
  font-size: 14px;
  color: var(--okr-text);
}

.okr-blocker-panel__desc {
  margin: 0;
  font-size: 13px;
  color: var(--okr-text-secondary);
}

.okr-blocker-panel__meta {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-blocker-panel__resolve {
  margin: 0;
  font-size: 12px;
  color: var(--okr-success);
}

.okr-blocker-panel__foot {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-blocker-panel__date {
  width: 100%;
}

.okr-blocker-panel__reason-hint {
  margin: var(--okr-space-field) 0 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}
</style>
