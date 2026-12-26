<script setup lang="ts">
/**
 * OKR · KR 表单（新建与编辑共用）
 *
 * 20261106-chenweihua：把 KR 表单从「关键结果」列表页抽出来，因为详情页也要能改 KR 定义，
 * 而两处各写一份会立刻分叉 —— 列表页先修过一次枚举（`'NUMBER'` → `'numeric'`），
 * 详情页若另写一份，同一个字段就会一边能存一边存不进去。
 *
 * 三条契约约束（都在此集中兜住，页面不必重复）：
 * 1. 出参只给 `OkrKeyResultCmd` 的字段。`currentValue / progress / score` 后端入参里
 *    根本不存在（进度只能由打卡写入，v3.1 §2 红线），表单也不提供这三项。
 * 2. 负责人取 `/admin/userselector/list` 的真实 userId，并把选中项携带的 `deptId` 一起回传；
 *    编辑时用户没换负责人，就沿用 KR 原部门（下拉里查不到该用户时不能把部门抹成空）。
 * 3. 枚举一律小写码，与后端 `MetricTypeEnum` / `KrTypeEnum` / `DirectionEnum` 的 code 对齐。
 * 4. 编辑态的「所属目标」是只读文本而不是下拉：后端 `update` 逐字段覆盖时没有 objectiveId，
 *    给了下拉就是「改了没生效」的假入口（与 deptId 同一处遗漏，已在页面注释里点名）。
 *
 *  本组件只 emit 事件、不自己发请求（模块约定 #4）：写接口由页面调用，
 * 这样同一份表单既能挂在列表页也能挂在详情页，且提交的成功后动作（刷新、提示）由页面决定。
 */
import { computed, reactive, ref, watch } from 'vue';
import type { UploadFileInfo } from 'naive-ui';
import FileUpload from '@/components/custom/file-upload.vue';
import OkrWriteDrawer from '@/views/okr/components/OkrWriteDrawer.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { useOkrUserOptions } from '@/views/okr/composables/useOkrUserOptions';
import { serializeAttachments, toUploadFileList } from '@/views/okr/utils/attach';
import { PLACEHOLDER } from '@/views/okr/utils/format';
import { KR_DIRECTION_LABEL, KR_TYPE_LABEL, METRIC_TYPE_LABEL } from '@/types/api/okr';
import type {
  KrDirection,
  KrType,
  MetricType,
  OkrKeyResult,
  OkrKeyResultCmd,
  OkrObjective,
  OkrPlanCmd
} from '@/types/api/okr';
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

/**
 * 负责人选择器（20261107-chenweihua）：
 * 旧实现是 NSelect 平铺下拉，人员多时要翻几百项；改用带组织树与搜索的人员选择器。
 * 仍保留 useOkrUserOptions：它用于回填负责人的 deptId（KR 的数据范围依赖部门），
 * 选择器只负责给出 userId + 姓名。
 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
/** 负责人姓名回显（只读输入框），不提交 */
const ownerDisplayName = ref('');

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

/**
 * 附件列表（20261110-chenweihua：四级附件）。与表单分开存：
 * 提交时 `serializeAttachments` 成 `attach_json`，打开时用 `toUploadFileList` 回显，
 * 口径与目标弹框完全一致 —— 附件区没动过也会把当前列表原样传回，不会被误清空。
 */
const attachFiles = ref<UploadFileInfo[]>([]);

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
 *  方向与目标值的组合校验放在前端做，而不是等接口报错：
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

/* 新建 KR 时内联的实施计划与支撑任务 */

/**
 * 一行计划：名称 + 时间窗口（可空）+ 支撑任务的标题数组。
 *
 * 任务这里只填标题是刻意的：新建 KR 时任务是「这条计划怎么落地」的占位说明，
 * 由后端在同一事务里建成 collab_task 并挂上 plan_id；任务详情（负责人、优先级、截止日）
 * 留给计划建好后再去任务面板补，塞进这个弹框会让一屏变三屏。
 */
interface PlanRow {
  title: string;
  range: [string, string] | null;
  tasks: string[];
}

function emptyPlanRow(): PlanRow {
  return { title: '', range: null, tasks: [''] };
}

/** 新建态的计划行；编辑态不渲染也不提交（改计划走 /okr/gantt 与 KR 详情页的计划卡片） */
const planRows = ref<PlanRow[]>([emptyPlanRow()]);

function addPlan(): void {
  planRows.value.push(emptyPlanRow());
}

/** 删到只剩 0 条是允许的，但提交时会被 planError 拦住 —— 让用户看到「至少一条」而不是不给删 */
function removePlan(index: number): void {
  planRows.value.splice(index, 1);
}

function addTask(index: number): void {
  planRows.value[index].tasks.push('');
}

function removeTask(index: number, taskIndex: number): void {
  planRows.value[index].tasks.splice(taskIndex, 1);
}

function setPlanTitle(index: number, value: string): void {
  planRows.value[index].title = value;
}

/**
 * 日期区间回填。
 * 参数收 `unknown` 再断言：naive 的 `update:formatted-value` 声明的是
 * `[number, number] | [string, string] | null`（取决于有没有给 `value-format`），
 * 直接把模板的 `$event` 传进 `[string, string] | null` 会让 vue-tsc 报实参类型不匹配，
 * 而这里恒给了 `value-format="yyyy-MM-dd"`，实际只会是字符串区间或 null。
 */
function setPlanRange(index: number, value: unknown): void {
  planRows.value[index].range = value as [string, string] | null;
}

function setTaskTitle(index: number, taskIndex: number, value: string): void {
  planRows.value[index].tasks[taskIndex] = value;
}

/**
 * 计划校验：返回第一条不满足的提示语，空串表示通过。
 *
 * 写成函数而不是 computed —— 只有点「保存」时才该算，
 * 边打字边飘红只会吵；且口径与后端 `PlanApplicationService` 完全一致
 * （标题非空、start<=end、每条计划至少一个支撑任务），前端拦一次是为了少一次报错往返。
 */
function planError(): string {
  if (isEdit.value) return '';
  if (!planRows.value.length) return '新建 KR 至少要填一条实施计划';
  if (planRows.value.some(row => !row.title.trim())) return '实施计划缺少名称';
  if (planRows.value.some(row => row.range !== null && row.range[0] > row.range[1])) {
    return '计划开始时间不能晚于结束时间';
  }
  const bare = planRows.value.find(row => !row.tasks.some(task => task.trim()));
  if (bare) return `计划「${bare.title.trim() || '未命名'}」至少要有一个支撑任务`;
  return '';
}

/** 计划行 → 后端 `plans` 载荷；不带 krId，由 createWithPlans 用刚落库的 KR 回填 */
function buildPlans(): OkrPlanCmd[] {
  // 新建 KR 时不带 krId，由后端 createWithPlans 回填；OkrPlanCmd 把 krId 声明为必填，边界处断言
  return planRows.value.map(row => ({
    title: row.title.trim(),
    startDate: row.range?.[0],
    endDate: row.range?.[1],
    tasks: row.tasks.map(title => ({ title: title.trim() })).filter(task => task.title !== '')
  })) as unknown as OkrPlanCmd[];
}

/** 打开时按 kr 预填（新建走默认值），并惰性拉一次负责人列表 */
watch(
  () => props.show,
  visible => {
    if (!visible) return;
    users.load();
    const kr = props.kr;
    if (!kr) {
      planRows.value = [emptyPlanRow()];
      attachFiles.value = [];
      form.title = '';
      form.description = '';
      form.objectiveId = props.attachableObjectives.length === 1 ? props.attachableObjectives[0].id : null;
      form.ownerId = null;
      ownerDisplayName.value = '';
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
    attachFiles.value = toUploadFileList(kr.attachJson);
    form.objectiveId = kr.objectiveId;
    form.ownerId = kr.ownerId;
    ownerDisplayName.value = kr.ownerName ?? kr.ownerId;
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

/** 打开负责人选择器；编辑时带入当前负责人，保证再次打开能看到已选的人 */
function openOwnerSelector(): void {
  userSelectorRef.value?.show(form.ownerId ? [{ id: form.ownerId, name: ownerDisplayName.value }] : []);
}

/** 选择器回调：KR 负责人唯一，只取第一条 */
function handleOwnerConfirm(list: Array<{ id: string | number; name: string }>): void {
  const first = list[0];
  if (!first) return;
  const nextId = String(first.id);
  form.ownerId = nextId;
  ownerDisplayName.value = first.name;
  // 换人就得换部门：沿用原部门仅限「没有换人」的情况，否则会把上一个负责人的部门带过来
  form.deptId = nextId === props.kr?.ownerId ? (props.kr?.deptId ?? null) : null;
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
  const planMsg = planError();
  if (planMsg) {
    notifyWarn(planMsg);
    return;
  }
  const owner = users.options.value.find(option => option.value === form.ownerId);
  emit('submit', {
    id: props.kr?.id,
    title: form.title.trim(),
    description: form.description.trim() || undefined,
    // 总是提交完整附件数组："[]" 表示用户把附件删光了，后端据此显式清空
    attachJson: serializeAttachments(attachFiles.value),
    objectiveId: form.objectiveId,
    ownerId: form.ownerId,
    deptId: owner?.deptId ?? form.deptId ?? undefined,
    metricType: form.metricType,
    krType: form.krType,
    direction: form.direction,
    unit: form.unit.trim() || undefined,
    startValue: form.startValue,
    targetValue: form.targetValue,
    weight: form.weight,
    // 新建必带计划：调用方据此分流到 createWithPlans（后端同事务建 KR + 计划 + 任务）。
    // 编辑态恒为 undefined —— 改计划是计划层自己的事，不该在改 KR 定义时顺带覆盖。
    plans: isEdit.value ? undefined : buildPlans()
  });
}
</script>

<template>
  <!--
    20261107-chenweihua：与目标弹框统一形态 —— modal、1040px、三列、标签在左。
    KR 共 11 个字段，纵向单列要滚三屏；三列一屏内填完，且列内标签固定宽度对齐。
  -->
  <OkrWriteDrawer
    mode="modal"
    width="1040px"
    :show="show"
    :title="title"
    :submitting="submitting"
    @update:show="emit('update:show', $event)"
    @submit="submit"
  >
    <NForm class="okr-kr-form" label-placement="left" label-width="112" :show-feedback="false">
      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <!-- 标题与说明是长文本，各占一行 -->
        <NGridItem :span="3">
          <NFormItem label="KR 标题">
            <NInput
              :value="form.title"
              placeholder="一句话可衡量，如「注册漏斗流失率降到 13%」"
              @update:value="form.title = $event"
            />
          </NFormItem>
        </NGridItem>
        <!--
           编辑态不提供「改所属目标」：后端 `KeyResultApplicationService.update` 逐字段覆盖，
          唯独没有 objectiveId（也没 deptId），把下拉做出来改了也不会生效。
          换归属目前只能删掉重建，因此这里只显示当前归属。
        -->
        <NGridItem>
          <NFormItem label="所属目标">
            <p v-if="isEdit" class="okr-kr-form__static">{{ currentObjectiveTitle }}</p>
            <NSelect
              v-else
              :value="form.objectiveId"
              :options="objectiveOptions"
              placeholder="必填：仅可选草稿或执行中的目标"
              @update:value="setObjective"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="负责人">
            <NInput
              class="okr-kr-form__picker"
              :value="ownerDisplayName"
              placeholder="点击选择负责人"
              readonly
              @click="openOwnerSelector"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="指标类型">
            <NSelect :value="form.metricType" :options="metricOptions" @update:value="setMetricType" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="KR 类型">
            <NSelect :value="form.krType" :options="krTypeOptions" @update:value="setKrType" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="指标方向">
            <NRadioGroup :value="form.direction" @update:value="setDirection">
              <NRadioButton v-for="item in directionOptions" :key="item.value" :value="item.value">
                {{ item.label }}
              </NRadioButton>
            </NRadioGroup>
          </NFormItem>
        </NGridItem>
        <NGridItem>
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
        </NGridItem>
        <NGridItem>
          <NFormItem label="基线值">
            <NInputNumber
              :value="form.startValue"
              class="okr-kr-form__field"
              @update:value="form.startValue = numOrZero($event)"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="目标值">
            <NInputNumber
              :value="form.targetValue"
              class="okr-kr-form__field"
              @update:value="form.targetValue = numOrZero($event)"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="展示单位（选填）">
            <NInput :value="form.unit" placeholder="如 ¥ / 天 / 次" @update:value="form.unit = $event" />
          </NFormItem>
        </NGridItem>
        <NGridItem :span="3">
          <NFormItem label="KR 说明">
            <NInput
              :value="form.description"
              type="textarea"
              :rows="3"
              placeholder="口径、统计范围或验收标准（选填）"
              @update:value="form.description = $event"
            />
          </NFormItem>
        </NGridItem>
        <!--
          20261110-chenweihua：KR 附件（四级附件的第二级）。
          先传 OSS 再随表单提交，因此新建态也能带附件；本项目 ESLint 禁带参 v-model，
          故拆成 :file-list + @update:file-list（与目标弹框同一写法）。
        -->
        <NGridItem :span="3">
          <NFormItem label="附件（最多 3 个）">
            <FileUpload :file-list="attachFiles" :max="3" @update:file-list="attachFiles = $event" />
          </NFormItem>
        </NGridItem>
      </NGrid>
      <p v-if="directionHint" class="okr-kr-form__warn">{{ directionHint }}</p>
      <p class="okr-kr-form__foot">当前值与进度只能由打卡写入，本表单不提供；权重在同目标内按合计归一化。</p>

      <!--
        20261110-chenweihua：实施计划与支撑任务。产品规则是「新建 KR 必须一起建计划、
        每条计划必须有支撑任务」，所以这一块只在新建态出现，保存时由后端在同一事务里
        建成 KR → 计划 → 任务 → 任务关联（原子，失败整体回滚，不会留下没计划的 KR）。
        编辑态不在这里改计划：计划的增删改在 /okr/gantt 与 KR 详情页的计划卡片，
        在「改 KR 定义」的表单里顺带覆盖计划，等于给同一条计划两份写法。
      -->
      <div v-if="!isEdit" class="okr-kr-form__plans">
        <div class="okr-kr-form__plans-head">
          <span class="okr-kr-form__plans-title">实施计划（至少 1 条，每条至少 1 个支撑任务）</span>
          <NButton size="tiny" @click="addPlan">+ 加计划</NButton>
        </div>
        <div v-for="(plan, planIndex) in planRows" :key="planIndex" class="okr-kr-form__plan">
          <div class="okr-kr-form__plan-head">
            <NInput
              class="okr-kr-form__plan-name"
              :value="plan.title"
              placeholder="计划名称，如：华东区域拓展计划"
              @update:value="setPlanTitle(planIndex, $event)"
            />
            <NDatePicker
              type="daterange"
              value-format="yyyy-MM-dd"
              clearable
              :formatted-value="plan.range"
              @update:formatted-value="setPlanRange(planIndex, $event)"
            />
            <NButton size="tiny" quaternary type="error" @click="removePlan(planIndex)">删除</NButton>
          </div>
          <div v-for="(task, taskIndex) in plan.tasks" :key="taskIndex" class="okr-kr-form__task">
            <NInput
              :value="task"
              placeholder="支撑任务，如：新客户拜访"
              @update:value="setTaskTitle(planIndex, taskIndex, $event)"
            />
            <!-- 每条计划至少留一行任务：删到空不如直接禁掉删除按钮，用户不必先删再被报错 -->
            <NButton
              size="tiny"
              quaternary
              type="error"
              :disabled="plan.tasks.length === 1"
              @click="removeTask(planIndex, taskIndex)"
            >
              删除
            </NButton>
          </div>
          <NButton size="tiny" @click="addTask(planIndex)">+ 加支撑任务</NButton>
        </div>
      </div>
    </NForm>

    <!-- 负责人选择器：z-index 必须盖过外层 1040px 弹框 -->
    <UserSelector ref="userSelectorRef" :limit="1" :z-index="4000" @confirm="handleOwnerConfirm" />
  </OkrWriteDrawer>
</template>

<style scoped>
/* 只读输入框：点击整块区域都能唤起选择器，光标提示可点 */
.okr-kr-form__picker :deep(input) {
  cursor: pointer;
}

.okr-kr-form__field {
  width: 100%;
}

/* 新建态的实施计划区 */

.okr-kr-form__plans {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: var(--okr-space-field);
  padding-top: var(--okr-space-field);
  border-top: 1px solid var(--okr-border);
}

.okr-kr-form__plans-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.okr-kr-form__plans-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--okr-text-secondary);
}

.okr-kr-form__plan {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  border: 1px solid var(--okr-border);
  border-radius: 6px;
}

.okr-kr-form__plan-head,
.okr-kr-form__task {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 计划名固定宽度，时间区间与删除按钮跟在右侧，多计划时列宽不跳 */
.okr-kr-form__plan-name {
  flex: 0 0 280px;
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

.okr-kr-form__foot {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}
</style>
