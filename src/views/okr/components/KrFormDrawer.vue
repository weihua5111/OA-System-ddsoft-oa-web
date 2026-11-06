<script setup lang="ts">
/**
 * OKR · KR 表单（新建与编辑共用）
 *
 * 20261106-chenweihua：把 KR 表单从「关键结果」列表页抽出来，因为详情页也要能改 KR 定义，
 * 而两处各写一份会立刻分叉 —— 列表页先修过一次枚举（`'NUMBER'` → `'numeric'`），
 * 详情页若另写一份，同一个字段就会一边能存一边存不进去。
 *
 * 三条契约约束（都在此集中兜住，页面不必重复）：
 * 1. 🔴 出参只给 `OkrKeyResultCmd` 的字段。`currentValue / progress / score` 后端入参里
 *    根本不存在（进度只能由打卡写入，v3.1 §2 红线），表单也不提供这三项。
 * 2. 负责人取 `/admin/userselector/list` 的真实 userId，并把选中项携带的 `deptId` 一起回传；
 *    编辑时用户没换负责人，就沿用 KR 原部门（下拉里查不到该用户时不能把部门抹成空）。
 * 3. 枚举一律小写码，与后端 `MetricTypeEnum` / `KrTypeEnum` / `DirectionEnum` 的 code 对齐。
 * 4. 🔴 编辑态的「所属目标」是只读文本而不是下拉：后端 `update` 逐字段覆盖时没有 objectiveId，
 *    给了下拉就是「改了没生效」的假入口（与 deptId 同一处遗漏，已在页面注释里点名）。
 *
 * 🔴 本组件只 emit 事件、不自己发请求（模块约定 #4）：写接口由页面调用，
 * 这样同一份表单既能挂在列表页也能挂在详情页，且提交的成功后动作（刷新、提示）由页面决定。
 */
import { computed, reactive, watch } from 'vue';
import OkrWriteDrawer from '@/views/okr/components/OkrWriteDrawer.vue';
import { useOkrUserOptions } from '@/views/okr/composables/useOkrUserOptions';
import { PLACEHOLDER } from '@/views/okr/utils/format';
import { KR_DIRECTION_LABEL, KR_TYPE_LABEL, METRIC_TYPE_LABEL } from '@/types/api/okr';
import type { KrDirection, KrType, MetricType, OkrKeyResult, OkrKeyResultCmd, OkrObjective } from '@/types/api/okr';
import { notifyWarn } from '@/views/okr/utils/notify';

const props = withDefaults(
  defineProps<{
    show: boolean;
    title?: string;
    submitting?: boolean;
    /** 可挂载新 KR 的目标；编辑时由页面把 KR 自己的目标并进来 */
    attachableObjectives?: OkrObjective[];
    /** 传入即为编辑，表单按这条 KR 预填 */
    kr?: OkrKeyResult | null;
  }>(),
  { title: 'KR', submitting: false, attachableObjectives: () => [], kr: null }
);

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'submit', payload: OkrKeyResultCmd): void;
}>();

const users = useOkrUserOptions();

const metricOptions = (Object.keys(METRIC_TYPE_LABEL) as MetricType[]).map(t => ({
  label: METRIC_TYPE_LABEL[t],
  value: t
}));

/** 编辑态：`kr` 存在即编辑。此时所属目标只读，理由见模板上的说明 */
const isEdit = computed(() => props.kr !== null);

/** 只读展示的归属名：列表里查不到（如目标已完成被过滤掉）时退回显示 id，不显示空白 */
const currentObjectiveTitle = computed(() => {
  const id = props.kr?.objectiveId;
  if (!id) return PLACEHOLDER;
  return props.attachableObjectives.find(o => o.id === id)?.title ?? id;
});

const krTypeOptions = (Object.keys(KR_TYPE_LABEL) as KrType[]).map(t => ({ label: KR_TYPE_LABEL[t], value: t }));

const directionOptions = (Object.keys(KR_DIRECTION_LABEL) as KrDirection[]).map(t => ({
  label: KR_DIRECTION_LABEL[t],
  value: t
}));

const objectiveOptions = computed(() => props.attachableObjectives.map(o => ({ label: o.title, value: o.id })));

const form = reactive({
  title: '',
  description: '',
  objectiveId: null as string | null,
  ownerId: null as string | null,
  /** 编辑时带入的原部门：负责人没换或下拉里查不到该用户时用，避免把已有部门抹空 */
  deptId: null as string | null,
  metricType: 'numeric' as MetricType,
  krType: 'committed' as KrType,
  direction: 'increase' as KrDirection,
  unit: '',
  startValue: 0,
  targetValue: 0,
  weight: 0
});

/**
 * NInputNumber 被清空时 emit 的是 null，而表单字段声明为 number。
 * 这里统一兜底成 0 而不是把字段改成 number | null：字段一旦变成可空，
 * 下面的 directionHint 比较与 payload 构造就都要处理 null，而 0 恰好是这些字段的合法缺省。
 */
function numOrZero(value: number | null): number {
  return value ?? 0;
}

/**
 * 🔴 方向与目标值的组合校验放在前端做，而不是等接口报错：
 * increase 配 target <= start 时达成度分母非正，后端算出来是 0，
 * 页面看起来仍像一个正常数值，不会立刻暴露，但这条 KR 的进度从此恒为 0。
 * maintain（越接近目标值越好之外的「保持不变」）不参与比较，任意值都合法。
 */
const directionHint = computed(() => {
  const { direction, startValue, targetValue } = form;
  if (direction === 'increase' && targetValue <= startValue) return '「正向」指标的目标值必须大于基线值';
  if (direction === 'decrease' && targetValue >= startValue) return '「逆向」指标的目标值必须小于基线值';
  return '';
});

/** 打开时按 kr 预填（新建走默认值），并惰性拉一次负责人列表 */
watch(
  () => props.show,
  visible => {
    if (!visible) return;
    users.load();
    const kr = props.kr;
    if (!kr) {
      form.title = '';
      form.description = '';
      form.objectiveId = null;
      form.ownerId = null;
      form.deptId = null;
      form.metricType = 'numeric';
      form.krType = 'committed';
      form.direction = 'increase';
      form.unit = '';
      form.startValue = 0;
      form.targetValue = 0;
      form.weight = 0;
      return;
    }
    form.title = kr.title;
    form.description = kr.description ?? '';
    form.objectiveId = kr.objectiveId;
    form.ownerId = kr.ownerId;
    form.deptId = kr.deptId;
    form.metricType = kr.metricType ?? 'numeric';
    form.krType = kr.krType ?? 'committed';
    form.direction = kr.direction ?? 'increase';
    form.unit = kr.unit ?? '';
    form.startValue = kr.startValue;
    form.targetValue = kr.targetValue;
    form.weight = kr.weight;
  }
);

/** NSelect 清空后 emit null，而负责人是必填项，直接透传会让提交时的必填校验接管 */
function setObjective(value: string | null): void {
  form.objectiveId = value;
}

function setOwner(value: string | null): void {
  form.ownerId = value;
  // 换人就得换部门：不能留着上一个负责人的部门
  form.deptId = value === props.kr?.ownerId ? (props.kr?.deptId ?? null) : null;
}

function setMetricType(value: MetricType | null): void {
  if (value) form.metricType = value;
}

function setKrType(value: KrType | null): void {
  if (value) form.krType = value;
}

function setDirection(value: KrDirection | string | number): void {
  form.direction = value as KrDirection;
}

function submit(): void {
  if (!form.title.trim() || !form.objectiveId || !form.ownerId) {
    notifyWarn('请先补全 KR 标题、所属目标与负责人');
    return;
  }
  if (directionHint.value) {
    notifyWarn(directionHint.value);
    return;
  }
  const owner = users.options.value.find(option => option.value === form.ownerId);
  emit('submit', {
    id: props.kr?.id,
    title: form.title.trim(),
    description: form.description.trim() || undefined,
    objectiveId: form.objectiveId,
    ownerId: form.ownerId,
    deptId: owner?.deptId ?? form.deptId ?? undefined,
    metricType: form.metricType,
    krType: form.krType,
    direction: form.direction,
    unit: form.unit.trim() || undefined,
    startValue: form.startValue,
    targetValue: form.targetValue,
    weight: form.weight
  });
}
</script>

<template>
  <OkrWriteDrawer
    mode="modal"
    :show="show"
    :title="title"
    :submitting="submitting"
    @update:show="emit('update:show', $event)"
    @submit="submit"
  >
    <NForm label-placement="top" :show-feedback="false">
      <NFormItem label="KR 标题">
        <NInput
          :value="form.title"
          placeholder="一句话可衡量，如「注册漏斗流失率降到 13%」"
          @update:value="form.title = $event"
        />
      </NFormItem>
      <NFormItem label="KR 说明">
        <NInput
          :value="form.description"
          type="textarea"
          :rows="2"
          placeholder="口径、统计范围或验收标准（选填）"
          @update:value="form.description = $event"
        />
      </NFormItem>
      <!--
        🔴 编辑态不提供「改所属目标」：后端 `KeyResultApplicationService.update` 逐字段覆盖，
        唯独没有 objectiveId（也没 deptId），把下拉做出来改了也不会生效。
        换归属目前只能删掉重建，因此这里只显示当前归属。
      -->
      <NFormItem v-if="isEdit" label="所属目标">
        <p class="okr-kr-form__static">{{ currentObjectiveTitle }}</p>
      </NFormItem>
      <NFormItem v-else label="所属目标">
        <NSelect
          :value="form.objectiveId"
          :options="objectiveOptions"
          placeholder="仅可选草稿或执行中的目标"
          @update:value="setObjective"
        />
      </NFormItem>
      <NFormItem label="负责人">
        <NSelect
          :value="form.ownerId"
          :options="users.options.value"
          :loading="users.loading.value"
          filterable
          placeholder="唯一负责人"
          @update:value="setOwner"
        />
      </NFormItem>
      <p v-if="users.failed.value" class="okr-kr-form__error">负责人列表加载失败，请关闭后重试</p>
      <div class="okr-kr-form__row">
        <NFormItem label="指标类型">
          <NSelect :value="form.metricType" :options="metricOptions" @update:value="setMetricType" />
        </NFormItem>
        <NFormItem label="KR 类型">
          <NSelect :value="form.krType" :options="krTypeOptions" @update:value="setKrType" />
        </NFormItem>
      </div>
      <NFormItem label="指标方向">
        <NRadioGroup :value="form.direction" @update:value="setDirection">
          <NRadioButton v-for="item in directionOptions" :key="item.value" :value="item.value">
            {{ item.label }}
          </NRadioButton>
        </NRadioGroup>
      </NFormItem>
      <div class="okr-kr-form__row">
        <NFormItem label="基线值">
          <NInputNumber
            :value="form.startValue"
            class="okr-kr-form__field"
            @update:value="form.startValue = numOrZero($event)"
          />
        </NFormItem>
        <NFormItem label="目标值">
          <NInputNumber
            :value="form.targetValue"
            class="okr-kr-form__field"
            @update:value="form.targetValue = numOrZero($event)"
          />
        </NFormItem>
      </div>
      <p v-if="directionHint" class="okr-kr-form__warn">{{ directionHint }}</p>
      <div class="okr-kr-form__row">
        <NFormItem label="展示单位（选填）">
          <NInput :value="form.unit" placeholder="如 ¥ / 天 / 次" @update:value="form.unit = $event" />
        </NFormItem>
        <NFormItem label="权重（0-100）">
          <NInputNumber
            :value="form.weight"
            :min="0"
            :max="100"
            :step="5"
            class="okr-kr-form__field"
            @update:value="form.weight = numOrZero($event)"
          />
        </NFormItem>
      </div>
      <p class="okr-kr-form__foot">当前值与进度只能由打卡写入，本表单不提供；权重在同目标内按合计归一化。</p>
    </NForm>
  </OkrWriteDrawer>
</template>

<style scoped>
.okr-kr-form__row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--okr-space-gap);
}

.okr-kr-form__field {
  width: 100%;
}

.okr-kr-form__static {
  margin: 0;
  font-size: 13px;
  color: var(--okr-text-secondary);
}

.okr-kr-form__warn {
  margin: 0 0 var(--okr-space-field);
  font-size: 12px;
  color: var(--okr-warning);
}

.okr-kr-form__error {
  margin: 0 0 var(--okr-space-field);
  font-size: 12px;
  color: var(--okr-danger);
}

.okr-kr-form__foot {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}
</style>
