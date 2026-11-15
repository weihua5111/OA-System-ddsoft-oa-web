<script setup lang="ts">
/**
 * OKR · 汇报面板（目标详情页 / KR 详情页共用）：日报、周报、月报。
 *
 * 20261110-chenweihua：为什么打卡页已经有了日卡/周卡，这里还要再写一份「汇报」？
 * 因为后端是**两条独立记录链**：`fe_okr_checkin` 写指标数值，且会回写 KR 当前值、参与进度
 * 与风险计算；`fe_okr_report` 只有 KPTP 五段叙述正文，一个数都不写、不进任何评分。
 * 同一周「打了卡」和「写了周报」可以同时存在，互不覆盖，所以本面板不碰打卡、打卡也不碰这里。
 *
 * 复盘不在本面板：后端 `reportType` 虽然留了 `review` 这一档，但四象限复盘、进学习库、
 * 参与评分早就由 `fe_okr_review` 承担（目标详情页有「复盘」tab）。再开一个入口写复盘
 * 等于同一目标下有两套复盘数据，故这里的类型只放 day / week / month。
 *
 * 唯一性口径（后端 `ReportApplicationService` 预检 + 唯一索引双层拦，前端不再自己算）：
 * 同一对象同一周期只允许一份 —— 日报按天、周报归一到该周周一、月报归一到当月 1 号。
 * 所以周报表单里选周内任意一天都落进同一份，重复创建会被后端回中文提示「请直接编辑那一份」。
 *
 * 🔴 汇报本身不是关联的发起方：`/okr/relation` 的源对象只认 objective / key_result，
 * 所以「插入关联数据」写的是**这份汇报所属的目标/KR** 的关联（挂接层复用同一张关系表），
 * 插入动作与写关联是一件事的两面：正文里留下可读的一行，关系表里同时可跳转。
 */
import { computed, reactive, ref, watch } from 'vue';
import {
  addOkrRelations,
  createReport,
  fetchOkrRelations,
  fetchReportsBySource,
  removeReport,
  submitReport,
  updateReport
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import RelatePickerModal from '@/components/RelatePickerModal.vue';
import type { RelatePickedItem, RelateType } from '@/components/relate-picker/modules';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import OkrWriteDrawer from '@/views/okr/components/OkrWriteDrawer.vue';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import { notifyError } from '@/views/okr/utils/notify';
import { confidenceTagColor, formatConfidence } from '@/views/okr/utils/format';
import { RELATE_ALL_TYPES, relateTypeLabel, toRelateTargetCode } from '@/views/okr/utils/relateTarget';
import type {
  Confidence,
  OkrRelationInput,
  OkrRelationSourceType,
  OkrReport,
  OkrReportInput,
  ReportStatus,
  ReportType
} from '@/types/api/okr';
import { REPORT_STATUS_LABEL, REPORT_TYPE_LABEL } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    /** 汇报挂在哪一类对象上：objective 目标 / key_result 关键结果 */
    sourceType: OkrRelationSourceType;
    /** 挂在哪一条对象上；周期与归属目标由后端从它继承，前端不传 */
    sourceId: string;
    /** 选择器里要隐藏的记录 id（目标页用它排除自己，后端本来就拒绝自关联） */
    excludeIds?: string[];
  }>(),
  { excludeIds: () => [] }
);

/** KPTP 五段：顺序就是表单与详情的展示顺序，改文案只动这一处 */
interface SectionDef {
  key: 'keepText' | 'problemText' | 'tryText' | 'unfinishedText' | 'planText';
  label: string;
  /** 输入框占位 = 该段该写什么，省掉一份单独的说明文档 */
  hint: string;
}

const SECTIONS: SectionDef[] = [
  { key: 'keepText', label: '完成了什么（Keep）', hint: '本期实际产出的结果，写交付不写姿态' },
  { key: 'problemText', label: '遇到什么问题（Problem）', hint: '卡在哪、卡在谁那里、影响面多大' },
  { key: 'tryText', label: '打算怎么试（Try）', hint: '下一周期的具体尝试，要能验证' },
  { key: 'unfinishedText', label: '本期未完成', hint: '没做完的部分与原因' },
  { key: 'planText', label: '下期任务（Plan）', hint: '下一周期准备推进的任务' }
];

/**
 * 面板可选的业务类型：八类里去掉任务。
 *
 * 20261110-chenweihua：任务有自己的表（`fe_okr_task_link`，带里程碑/排序等业务列），
 * 在目标页与 KR 页的「关联」入口里已经分流过去了。这里要是把任务也放进来，
 * 就会走 `/okr/relation` 写进另一张表，那条任务对链路视图和里程碑统计是隐形的。
 */
const RELATE_TYPES: RelateType[] = RELATE_ALL_TYPES.filter(type => type !== 'task');

/** 表单里可选的汇报类型（`review` 由复盘 tab 承担，见文件头） */
const FORM_TYPES: ReportType[] = ['day', 'week', 'month'];

/** 信心度选项写死三项：与后端 CHECK_IN 那套同一词表，报告的信心度只是作者主观标注 */
const CONFIDENCE_OPTIONS = [
  { label: '正常', value: 'on_track' },
  { label: '有风险', value: 'at_risk' },
  { label: '已偏航', value: 'off_track' }
];

const PERIOD_HINT: Record<ReportType, string> = {
  day: '日报按你选的这一天归档，一天只能有一份。',
  week: '周报归到所选日期那一周的周一，周内选哪天都是同一份。',
  month: '月报归到所选月的 1 号，一个月只能有一份。',
  review: ''
};

const store = useOkrStore();

const loading = ref(false);
const reports = ref<OkrReport[]>([]);

const showForm = ref(false);
const submitting = ref(false);
/** 正在编辑的报告 id：为空表示新建（后端类型与归属对象不可改，故编辑时锁死这两项） */
const editingId = ref<string | null>(null);
/** 编辑对象的原始状态：已提交的报告后端不接受退回草稿，按钮要跟着变 */
const editingStatus = ref<ReportStatus | null>(null);

const showPicker = ref(false);
/** 选择器里要隐藏的记录 id：调用方传的排除项 + 已经关联过的对象 */
const pickerExcludeIds = ref<string[]>([]);

const form = reactive({
  reportType: 'week' as ReportType,
  periodStart: '',
  confidence: '' as Confidence | '',
  activeField: 'keepText' as SectionDef['key'],
  keepText: '',
  problemText: '',
  tryText: '',
  unfinishedText: '',
  planText: ''
});

const isSubmittedEdit = computed(() => editingStatus.value === 'submitted');

/** 日期选择器形态：月报选月，其余选具体某天（周报选哪天都行） */
const pickerType = computed(() => (form.reportType === 'month' ? 'month' : 'date'));

const hasContent = computed(() => SECTIONS.some(section => form[section.key].trim() !== ''));

/** 未来的周期不给选：给未来写日报只会得到后端一句中文报错 */
function isFuture(ts: number): boolean {
  return ts > Date.now();
}

/**
 * 本地日期的 `YYYY-MM-DD`。
 *
 * 20261110-chenweihua：不用 `toISOString()` —— 那是 UTC，东八区凌晨会差一天，
 * 正好是「昨天还是今天」这种最难查的错。
 */
function today(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function load(): Promise<void> {
  if (!props.sourceId) {
    reports.value = [];
    return Promise.resolve();
  }
  loading.value = true;
  return fetchReportsBySource(props.sourceType, props.sourceId)
    .then(res => {
      reports.value = res.data ?? [];
    })
    .catch(reason => {
      reports.value = [];
      notifyError(reason);
    })
    .finally(() => {
      loading.value = false;
    });
}

// 关联表里挂的也是这个源对象，写成功 bump version 后一并重取
watch([() => props.sourceId, () => store.version], load, { immediate: true });

/** 默认锚点：月报落到当月 1 号，日/周报落到今天 */
function defaultPeriod(type: ReportType): string {
  return type === 'month' ? `${today().slice(0, 7)}-01` : today();
}

function openCreate(): void {
  editingId.value = null;
  editingStatus.value = null;
  form.reportType = 'week';
  form.periodStart = defaultPeriod('week');
  form.confidence = '';
  form.activeField = 'keepText';
  SECTIONS.forEach(section => {
    form[section.key] = '';
  });
  showForm.value = true;
}

/** 编辑直接吃列表里的行：后端 update 是五段整体覆盖，初值必须齐全，不能二次请求 */
function openEdit(row: OkrReport): void {
  editingId.value = row.id;
  editingStatus.value = row.status;
  form.reportType = row.reportType;
  form.periodStart = row.periodStart;
  form.confidence = row.confidence ?? '';
  form.activeField = 'keepText';
  SECTIONS.forEach(section => {
    form[section.key] = row[section.key] ?? '';
  });
  showForm.value = true;
}

/** 切类型时把锚点拉回该类型的默认值：从周报（周四）切到月报还留着周四会落到错的月 */
function switchType(value: ReportType | string | number): void {
  const type = String(value) as ReportType;
  if (type === form.reportType) return;
  form.reportType = type;
  form.periodStart = defaultPeriod(type);
}

function setPeriod(value: string | null): void {
  form.periodStart = value ?? '';
}

function setConfidence(value: string | number | null): void {
  form.confidence = value === 'on_track' || value === 'at_risk' || value === 'off_track' ? value : '';
}

/** 空段落传 undefined：JSON 里直接消失，后端落 null，列表与详情页都不会渲染出一段空标题 */
function buildPayload(): OkrReportInput {
  const payload: OkrReportInput = {
    sourceType: props.sourceType,
    sourceId: props.sourceId,
    reportType: form.reportType,
    periodStart: form.periodStart
  };
  SECTIONS.forEach(section => {
    const text = form[section.key].trim();
    payload[section.key] = text === '' ? undefined : text;
  });
  if (form.confidence) payload.confidence = form.confidence;
  return payload;
}

/**
 * 保存 / 提交。
 *
 * 新建可以一步到位（后端 `add` 直接接受 status）；已存在的那份则分两步：
 * `update` 不碰状态，所以草稿要提交必须再打一次 `/{id}/submit`。
 * 已提交的报告后端禁止回退草稿，因此这里只在它还是草稿时补提交，按钮也不再给「保存草稿」。
 */
async function handleSave(status: ReportStatus): Promise<void> {
  if (submitting.value) return;
  if (!form.periodStart) {
    window.$message?.warning('请先选择汇报的周期');
    return;
  }
  if (status === 'submitted' && !hasContent.value) {
    window.$message?.warning('五段正文还都是空的，先写点什么再提交');
    return;
  }
  submitting.value = true;
  const payload = buildPayload();
  try {
    const id = editingId.value;
    if (id) {
      await updateReport(id, payload);
      if (status === 'submitted' && editingStatus.value === 'draft') await submitReport(id);
    } else {
      await createReport({ ...payload, status });
    }
    showForm.value = false;
    store.notifyWritten(status === 'submitted' ? '汇报已提交' : '草稿已保存');
  } catch (reason) {
    notifyError(reason);
  } finally {
    submitting.value = false;
  }
}

/** 列表行的快捷提交：写完草稿忘了点提交，不用把正文重新打开一遍 */
async function handleSubmit(row: OkrReport): Promise<void> {
  if (submitting.value) return;
  submitting.value = true;
  try {
    await submitReport(row.id);
    store.notifyWritten('汇报已提交');
  } catch (reason) {
    notifyError(reason);
  } finally {
    submitting.value = false;
  }
}

/** 删除一份汇报（后端软删，同一周期随即可以再写） */
async function handleRemove(row: OkrReport): Promise<void> {
  if (submitting.value) return;
  submitting.value = true;
  try {
    await removeReport(row.id);
    store.notifyWritten('汇报已删除');
  } catch (reason) {
    notifyError(reason);
  } finally {
    submitting.value = false;
  }
}

/**
 * 打开选择器前先取一次现有关联。
 *
 * 20261110-chenweihua：后端批量关联里有「该关联已存在」的唯一性校验并会**整批回滚**，
 * 所以这里在选择器里把已挂过的对象隐掉（前端过滤，不动分页 total）。
 * 取现有关联失败不拦打开弹窗 —— 顶多多一次「已存在」提示，不能因为补不到排除项就不让人写汇报。
 */
async function openPicker(): Promise<void> {
  showPicker.value = true;
  try {
    const list = (await fetchOkrRelations(props.sourceType, props.sourceId)).data ?? [];
    pickerExcludeIds.value = [...props.excludeIds, ...list.map(item => item.targetId)];
  } catch {
    pickerExcludeIds.value = [...props.excludeIds];
  }
}

/**
 * 选择器确认：先落库，成功了才往正文插行。
 *
 * 反过来的话，后端整批回滚时正文里会留下一堆点不开的行删都删不掉。
 * 插入目标是最后一次聚焦的那一段（默认 Keep），因为汇报里「引用了什么」通常紧跟在叙述后面。
 */
async function handlePickConfirm(items: RelatePickedItem[]): Promise<void> {
  showPicker.value = false;
  const inputs: OkrRelationInput[] = items
    .filter(item => item.id)
    .map(item => ({
      sourceType: props.sourceType,
      sourceId: props.sourceId,
      // RELATE_TYPES 全是 RelateType，映射表全覆盖，这里的 ! 只是让类型收敛
      targetType: toRelateTargetCode(item.type)!,
      targetId: item.id
    }));
  if (!inputs.length) return;
  try {
    await addOkrRelations(inputs);
    const field = form.activeField;
    const lines = items.map(item => `- ${relateTypeLabel(item.type)} · ${item.title}`);
    const current = form[field].replace(/\s+$/, '');
    form[field] = (current ? `${current}\n` : '') + lines.join('\n');
    store.notifyWritten(`已关联 ${inputs.length} 个业务对象并插入正文`);
  } catch (reason) {
    notifyError(reason);
  }
}

/** 只渲染填了的段落：空段落也列出来的话，一份日报读起来像没填完的表格模板 */
function sectionsOf(row: OkrReport): { label: string; text: string }[] {
  return SECTIONS.flatMap(section => {
    const text = row[section.key];
    return text ? [{ label: section.label, text }] : [];
  });
}

/** 后端回的是归一化锚点，按类型换成看得懂的说法（周一、1 号这些字样本机不算，直接照抄落库值） */
function periodLabel(row: OkrReport): string {
  if (row.reportType === 'week') return `${row.periodStart} 那一周`;
  if (row.reportType === 'month') return `${row.periodStart.slice(0, 7)} 那一月`;
  return row.periodStart;
}
</script>

<template>
  <SectionCard title="日报 / 周报 / 月报" subtitle="叙述性正文，不写指标数值，也不影响 KR 进度">
    <template #extra>
      <!-- size 用 small（28px）与卡片头部其它按钮（新建 KR / 去打卡 / 周期管理…）对齐 -->
      <NButton size="small" type="primary" :disabled="!sourceId" @click="openCreate">+ 写汇报</NButton>
    </template>

    <EmptyState
      v-if="!loading && !reports.length"
      description="还没有汇报，点右上角写一份日报、周报或月报"
      size="small"
    />

    <ul v-else class="okr-report-panel__list">
      <li v-for="row in reports" :key="row.id" class="okr-report-panel__item">
        <div class="okr-report-panel__head">
          <NTag size="tiny" :bordered="false">{{ REPORT_TYPE_LABEL[row.reportType] }}</NTag>
          <span class="okr-report-panel__period">{{ periodLabel(row) }}</span>
          <NTag size="tiny" :bordered="false" :type="row.status === 'submitted' ? 'success' : 'warning'">
            {{ REPORT_STATUS_LABEL[row.status] }}
          </NTag>
          <NTag
            v-if="row.confidence"
            size="tiny"
            :bordered="false"
            :color="{ color: confidenceTagColor(row.confidence), textColor: '#FFFFFF' }"
          >
            {{ formatConfidence(row.confidence) }}
          </NTag>
          <span class="okr-report-panel__spacer" />
          <span v-if="row.reporterName" class="okr-report-panel__reporter">{{ row.reporterName }}</span>
          <NButton size="tiny" quaternary :disabled="submitting" @click="openEdit(row)">编辑</NButton>
          <NButton
            v-if="row.status === 'draft'"
            size="tiny"
            quaternary
            :disabled="submitting"
            @click="handleSubmit(row)"
          >
            提交
          </NButton>
          <NPopconfirm @positive-click="handleRemove(row)">
            <template #trigger>
              <NButton size="tiny" quaternary :disabled="submitting">删除</NButton>
            </template>
            删除这份{{ REPORT_TYPE_LABEL[row.reportType] }}？同周期可以重新写。
          </NPopconfirm>
        </div>

        <div class="okr-report-panel__body">
          <div v-for="section in sectionsOf(row)" :key="section.label" class="okr-report-panel__field">
            <span class="okr-report-panel__label">{{ section.label }}</span>
            <span class="okr-report-panel__text">{{ section.text }}</span>
          </div>
        </div>
      </li>
    </ul>

    <OkrWriteDrawer
      :show="showForm"
      mode="modal"
      width="900px"
      :title="editingId ? '编辑汇报' : '新建汇报'"
      :submitting="submitting"
      @update:show="showForm = $event"
    >
      <NForm label-placement="left" label-width="110" :show-feedback="false">
        <NGrid :cols="2" :x-gap="16" :y-gap="12">
          <NGridItem>
            <NFormItem label="汇报类型">
              <NRadioGroup :value="form.reportType" :disabled="!!editingId" @update:value="switchType">
                <NRadioButton v-for="type in FORM_TYPES" :key="type" :value="type">
                  {{ REPORT_TYPE_LABEL[type] }}
                </NRadioButton>
              </NRadioGroup>
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="周期">
              <NDatePicker
                :formatted-value="form.periodStart"
                :type="pickerType"
                value-format="yyyy-MM-dd"
                :is-date-disabled="isFuture"
                class="okr-report-panel__date"
                @update:formatted-value="setPeriod"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="信心度">
              <NSelect
                :value="form.confidence || null"
                :options="CONFIDENCE_OPTIONS"
                clearable
                placeholder="可不填，仅用于风险识别"
                @update:value="setConfidence"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <p class="okr-report-panel__tip">{{ PERIOD_HINT[form.reportType] }}</p>
          </NGridItem>

          <NGridItem v-for="section in SECTIONS" :key="section.key" :span="2">
            <NFormItem :label="section.label">
              <NInput
                :value="form[section.key]"
                type="textarea"
                :rows="2"
                :placeholder="section.hint"
                @update:value="form[section.key] = $event"
                @focus="form.activeField = section.key"
              />
            </NFormItem>
          </NGridItem>

          <NGridItem :span="2">
            <div class="okr-report-panel__relate">
              <NButton size="small" :disabled="!sourceId" @click="openPicker">+ 插入关联数据</NButton>
              <span class="okr-report-panel__tip">
                选中的数据会写成「本{{ sourceType === 'objective' ? '目标' : 'KR' }}的关联」并插入到
                {{ SECTIONS.find(s => s.key === form.activeField)?.label }}；同一条数据不会重复挂两次。
              </span>
            </div>
          </NGridItem>
        </NGrid>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton :disabled="submitting" @click="showForm = false">取消</NButton>
          <NButton v-if="!isSubmittedEdit" :disabled="submitting" @click="handleSave('draft')">保存草稿</NButton>
          <NButton type="primary" :loading="submitting" @click="handleSave('submitted')">
            {{ isSubmittedEdit ? '保存修改' : '提交' }}
          </NButton>
        </NSpace>
      </template>
    </OkrWriteDrawer>

    <RelatePickerModal
      :show="showPicker"
      :modules="RELATE_TYPES"
      :exclude-ids="pickerExcludeIds"
      multiple
      title="选择要关联的业务对象"
      @update:show="showPicker = $event"
      @confirm="handlePickConfirm"
    />
  </SectionCard>
</template>

<style scoped>
.okr-report-panel__list {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  margin: 0;
  padding: 0;
  list-style: none;
}

.okr-report-panel__item {
  padding: var(--okr-space-field);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-card);
}

.okr-report-panel__head {
  display: flex;
  align-items: center;
  gap: var(--okr-space-inline);
}

.okr-report-panel__period {
  font-size: 13px;
  color: var(--okr-text);
}

.okr-report-panel__reporter {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-report-panel__spacer {
  flex: 1;
}

/**
 * 五段正文：标签列贴左、正文列吃满剩余宽度。
 * 20261110-chenweihua：`pre-wrap` 是必需的 —— 用户用「+ 插入关联数据」写进去的就是多行清单，
 * 不保留换行的话一份带三条关联的日报会被压成一行看不懂的长句。
 */
.okr-report-panel__field {
  display: grid;
  grid-template-columns: 140px 1fr;
  gap: var(--okr-space-inline) var(--okr-space-gap);
  margin-top: var(--okr-space-field);
}

.okr-report-panel__label {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-report-panel__text {
  font-size: 13px;
  line-height: 1.6;
  color: var(--okr-text);
  white-space: pre-wrap;
}

.okr-report-panel__date {
  width: 100%;
}

.okr-report-panel__tip {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--okr-text-tertiary);
}

.okr-report-panel__relate {
  display: flex;
  align-items: center;
  gap: var(--okr-space-inline);
}
</style>
