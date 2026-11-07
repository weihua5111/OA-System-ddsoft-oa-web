<script setup lang="ts">
/**
 * OKR · 复盘表单（新建草稿 / 编辑草稿 / 沿用上季要点共用）
 *
 * 20261106-chenweihua：字段逐列对齐 `fe_okr_review` 与 `FeOkrReview`，四处纠正——
 * 1. 🔴 四个维度列是 `good_points` / `bad_points` / `learnings` / `next_actions`。
 *    旧组件只有三个，且属性名叫 keepContent/improveContent/learnContent —— 后端实体里没有
 *    这三个属性，Jackson 直接忽略，于是「下季怎么改」整列永远为空，
 *    而那一列是复盘里唯一面向下一周期的动作项。
 * 2. 🔴 关联目标改回可空：`objective_id` 没有 NOT NULL 约束。旧组件把它当必填并写下
 *    「复盘须挂在目标上」，等于关掉了周期级复盘（整支队伍一季的复盘）的录入口。
 * 3. 补 title / summary / ownerId / deptId：`title` 是 NOT NULL，
 *    旧表单没有标题输入框，保存必然报「复盘标题不能为空」；
 *    `owner_id` 决定 `@Translation` 回填的 ownerName 与署名归属，
 *    后端 saveDraft 新建分支**不会**自己填负责人，不传就是 null。
 * 4. 「保存草稿」与「提交」分开：后端只在 `/review/submit` 校验四维齐全，
 *    前端提前拦一道并显示缺哪几维，省一次必然报错的往返。
 */
import { computed, reactive, ref, watch } from 'vue';
import OkrWriteDrawer from '@/views/okr/components/OkrWriteDrawer.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import type { OkrObjective, OkrReviewInput } from '@/types/api/okr';
import type { OkrUserOption } from '@/views/okr/composables/useOkrUserOptions';

const props = defineProps<{
  show: boolean;
  submitting: boolean;
  /** 可关联的目标（已由页面按当前周期过滤） */
  objectives: OkrObjective[];
  /** 负责人下拉：value 是真实 userId，deptId 随负责人派生 */
  userOptions: OkrUserOption[];
  /**
   * 表单初值。
   * 带 id → 编辑既有草稿；不带 id → 新建（「沿用上季」走的就是这一支：只预填文本维度，
   * 标题与负责人一律留空，因为那是本季必须重新决策的东西）。
   */
  initial?: OkrReviewInput | null;
  cycleId: string;
  cycleName: string;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saveDraft', payload: OkrReviewInput): void;
  (e: 'submit', payload: OkrReviewInput): void;
}>();

/**
 * 四象限的列名与文案。
 * key 就是后端实体属性名 —— 用它当数组驱动表单，字段名写错会在类型层就红，
 * 而不是像旧版那样静默丢掉一整列。
 */
const DIMENSIONS: { key: 'goodPoints' | 'badPoints' | 'learnings' | 'nextActions'; label: string; hint: string }[] = [
  { key: 'goodPoints', label: '做得好（Keep）', hint: '本期哪些目标达成了，凭什么说达成了' },
  { key: 'badPoints', label: '不足（Improve）', hint: '未达成项及其根因，不写借口' },
  { key: 'learnings', label: '学到的（Learn）', hint: '可沉淀给别的团队复用的经验' },
  { key: 'nextActions', label: '下季度改进动作（Next）', hint: '下一周期要落地的具体动作' }
];

const form = reactive({
  title: '',
  objectiveId: '',
  ownerId: '',
  summary: '',
  goodPoints: '',
  badPoints: '',
  learnings: '',
  nextActions: ''
});

/** 编辑既有草稿时才带 id；「沿用上季」的初值没有 id，落库即为新行 */
const editingId = computed(() => props.initial?.id ?? '');

/** 负责人改用人员选择器（20261107-chenweihua）：下拉在几百人时无法检索 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
/** 选择器刚选中的人名；为空时按 userId 从 userOptions 反查（编辑回显走这条） */
const pickedOwnerName = ref('');

const ownerDisplayName = computed(
  () => pickedOwnerName.value || props.userOptions.find(option => option.value === form.ownerId)?.label || ''
);

/** 打开负责人选择器，带入当前负责人 */
function openOwnerSelector(): void {
  userSelectorRef.value?.show(form.ownerId ? [{ id: form.ownerId, name: ownerDisplayName.value }] : []);
}

/** 选择器回调：复盘负责人可有可无，但选择器一次只选一人 */
function handleOwnerConfirm(list: Array<{ id: string | number; name: string }>): void {
  const first = list[0];
  if (!first) return;
  form.ownerId = String(first.id);
  pickedOwnerName.value = first.name;
}

function seedFrom(input: OkrReviewInput | null | undefined): void {
  form.title = input?.title ?? '';
  form.objectiveId = input?.objectiveId ?? '';
  form.ownerId = input?.ownerId ?? '';
  pickedOwnerName.value = '';
  form.summary = input?.summary ?? '';
  form.goodPoints = input?.goodPoints ?? '';
  form.badPoints = input?.badPoints ?? '';
  form.learnings = input?.learnings ?? '';
  form.nextActions = input?.nextActions ?? '';
}

/**
 * 用 watch 而不是只在 setup 里 seed 一次：
 * 「沿用上季」→「新建」→「编辑另一篇」是三条不同初值，组件不会重建，
 * 只 seed 一次会让第二次打开时残留上一次的内容。
 */
watch(
  () => [props.initial, props.show],
  () => {
    if (props.show) seedFrom(props.initial);
  },
  { immediate: true }
);

const objectiveOptions = computed(() => props.objectives.map(o => ({ label: o.title, value: o.id })));

/** 归属部门随负责人派生：后端只有 dept_id 列，没有「部门」下拉可独立决策 */
const derivedDeptName = computed(() => {
  const owner = props.userOptions.find(option => option.value === form.ownerId);
  return owner?.deptName ?? '';
});

const missingDims = computed(() => DIMENSIONS.filter(dim => !form[dim.key].trim()).map(dim => dim.label));

/** 草稿也要有标题：`fe_okr_review.title` 是 NOT NULL，空标题后端必然拒绝 */
const canDraft = computed(() => form.title.trim() !== '');
const canSubmit = computed(() => canDraft.value && missingDims.value.length === 0);

function buildPayload(): OkrReviewInput {
  const owner = props.userOptions.find(option => option.value === form.ownerId);
  const text = (value: string) => (value.trim() === '' ? undefined : value.trim());
  return {
    ...(editingId.value ? { id: editingId.value } : {}),
    cycleId: props.cycleId,
    title: form.title.trim(),
    objectiveId: text(form.objectiveId),
    ownerId: text(form.ownerId),
    // 部门只在能确证时写：选了负责人就取他所在的部门，否则留空而不是猜
    deptId: owner?.deptId ?? undefined,
    summary: text(form.summary),
    goodPoints: text(form.goodPoints),
    badPoints: text(form.badPoints),
    learnings: text(form.learnings),
    nextActions: text(form.nextActions)
  };
}

function saveDraft(): void {
  if (!canDraft.value) return;
  emit('saveDraft', buildPayload());
}

function submit(): void {
  if (!canSubmit.value) return;
  emit('submit', buildPayload());
}
</script>

<template>
  <!-- 20261107-chenweihua：与目标/KR 弹框统一 —— modal、1040px、三列、标签在左 -->
  <OkrWriteDrawer
    :show="show"
    mode="modal"
    width="1040px"
    :title="editingId ? '编辑复盘草稿' : '新建复盘'"
    :submitting="submitting"
    @update:show="emit('update:show', $event)"
  >
    <NForm label-placement="left" label-width="160" :show-feedback="false">
      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <NGridItem :span="3">
          <NFormItem label="复盘标题（必填）">
            <NInput
              :value="form.title"
              placeholder="如「2027 Q1 增长线季度复盘」"
              maxlength="500"
              @update:value="form.title = $event"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="所属周期">
            <NInput :value="cycleName" disabled />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="关联目标（可空）">
            <NSelect
              :value="form.objectiveId"
              :options="objectiveOptions"
              clearable
              placeholder="不选即周期级复盘"
              @update:value="form.objectiveId = $event || ''"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="负责人（可空）">
            <NInput
              class="okr-review-form__picker"
              :value="ownerDisplayName"
              placeholder="点击选择负责人"
              readonly
              @click="openOwnerSelector"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem :span="3">
          <NFormItem label="归属部门">
            <span class="okr-review-form__hint">
              {{
                derivedDeptName
                  ? `随负责人：${derivedDeptName}`
                  : '未选负责人时留空——学习库与部门筛选都会因此查不到这篇复盘'
              }}
            </span>
          </NFormItem>
        </NGridItem>
        <NGridItem :span="3">
          <NFormItem label="概览">
            <NInput
              :value="form.summary"
              type="textarea"
              :rows="3"
              placeholder="一句话说清这一季做成什么样"
              @update:value="form.summary = $event"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem v-for="dim in DIMENSIONS" :key="dim.key" :span="3">
          <NFormItem :label="dim.label">
            <NInput
              :value="form[dim.key]"
              type="textarea"
              :rows="3"
              :placeholder="dim.hint"
              @update:value="form[dim.key] = $event"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem :span="3">
          <NFormItem label="校验">
            <span v-if="missingDims.length" class="okr-review-form__warn">
              提交前还差：{{ missingDims.join('、') }}。后端只在提交时校验四维齐全，草稿可以先存着继续写。
            </span>
            <span v-else class="okr-review-form__hint">四个维度都已填写，可以提交。</span>
          </NFormItem>
        </NGridItem>
      </NGrid>
    </NForm>

    <!-- 负责人选择器：z-index 盖过外层 1040px 弹框 -->
    <UserSelector ref="userSelectorRef" :limit="1" :z-index="4000" @confirm="handleOwnerConfirm" />

    <template #footer>
      <NSpace justify="end">
        <NButton :disabled="submitting" @click="emit('update:show', false)">取消</NButton>
        <NButton :disabled="!canDraft || submitting" :loading="submitting" @click="saveDraft">保存草稿</NButton>
        <NButton type="primary" :disabled="!canSubmit" @click="submit">提交</NButton>
      </NSpace>
    </template>
  </OkrWriteDrawer>
</template>

<style scoped>
/* 只读输入框：整块可点，光标提示可唤起人员选择器 */
.okr-review-form__picker :deep(input) {
  cursor: pointer;
}

.okr-review-form__hint {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-review-form__warn {
  font-size: 12px;
  color: var(--okr-warning);
}
</style>
