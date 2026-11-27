<script setup lang="ts">
// 20261127-chenweihua：立项向导——四分节表单（基本信息/目标范围/计划预算/风险与里程碑），
// 创建走 pmProjectApi.create；里程碑在创建成功后逐条补录（立项单契约无里程碑字段）。
import { nextTick, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormItemRule, FormRules } from 'naive-ui';
import { AddOutline, TrashOutline } from '@vicons/ionicons5';
import { pmMilestoneApi, pmProgramApi, pmProjectApi, pmTypeApi } from '@/service/api/pm';
import type { PmProgram, PmProjectType } from '@/types/api/pm';
import PmUserPicker from '@/views/pm/components/PmUserPicker.vue';
import { pmData } from './pm-data';
import { PRIORITY_OPTIONS, VISIBILITY_HINT, VISIBILITY_OPTIONS, resolveUserNames } from './project-meta';

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'created'): void }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);

const model = reactive({
  name: '',
  typeId: null as string | null,
  sponsorId: null as string | null,
  managerId: null as string | null,
  programId: null as string | null,
  visibility: 'private',
  priority: 'P2',
  objectives: '',
  scope: '',
  businessCase: '',
  plannedStart: null as string | null,
  plannedEnd: null as string | null,
  budgetTotal: null as number | null,
  highRisk: ''
});

interface MsRow {
  key: number;
  name: string;
  date: string | null;
  flash: boolean;
}
const milestones = ref<MsRow[]>([]);
const msListRef = ref<HTMLElement | null>(null);
let msSeq = 0;

const types = ref<PmProjectType[]>([]);
const typesLoading = ref(false);
const typesError = ref(false);
const programOptions = ref<{ label: string; value: string }[]>([]);

function flattenPrograms(list: PmProgram[], depth = 0): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  for (const p of list) {
    out.push({ label: `${'　'.repeat(depth)}${p.name}`, value: String(p.id) });
    if (p.children?.length) out.push(...flattenPrograms(p.children, depth + 1));
  }
  return out;
}

async function loadOptions() {
  typesLoading.value = true;
  typesError.value = false;
  try {
    const list = await pmData<PmProjectType[]>(pmTypeApi.list());
    types.value = list || [];
    typesError.value = !list;
  } finally {
    typesLoading.value = false;
  }
  const tree = await pmData<PmProgram[]>(pmProgramApi.tree());
  programOptions.value = flattenPrograms(tree || []);
}

watch(
  () => props.show,
  v => {
    if (v) {
      Object.assign(model, {
        name: '',
        typeId: null,
        sponsorId: null,
        managerId: null,
        programId: null,
        visibility: 'private',
        priority: 'P2',
        objectives: '',
        scope: '',
        businessCase: '',
        plannedStart: null,
        plannedEnd: null,
        budgetTotal: null,
        highRisk: ''
      });
      milestones.value = [];
      formRef.value?.restoreValidation();
      loadOptions();
    }
  }
);

function validateStart(_rule: FormItemRule, value: unknown): boolean | Error {
  return typeof value === 'string' && value ? true : new Error('请选择计划开始日期');
}
function validateEnd(_rule: FormItemRule, value: unknown): boolean | Error {
  if (typeof value !== 'string' || !value) return new Error('请选择计划结束日期');
  if (model.plannedStart && value < model.plannedStart) return new Error('结束日期不能早于开始日期');
  return true;
}

const rules: FormRules = {
  name: { required: true, message: '请输入项目名称', trigger: ['blur', 'input'] },
  typeId: { required: true, message: '请选择项目类型', trigger: ['change', 'blur'] },
  sponsorId: { required: true, message: '请选择发起人', trigger: ['change', 'blur'] },
  managerId: { required: true, message: '请选择拟任负责人', trigger: ['change', 'blur'] },
  objectives: { required: true, message: '请填写目标与成功标准', trigger: ['blur', 'input'] },
  plannedStart: { required: true, validator: validateStart, trigger: ['change', 'blur'] },
  plannedEnd: { required: true, validator: validateEnd, trigger: ['change', 'blur'] },
  budgetTotal: { required: true, type: 'number', message: '请填写概算预算', trigger: ['blur', 'change'] }
};

function onDate(field: 'plannedStart' | 'plannedEnd', e: Event) {
  model[field] = (e.target as HTMLInputElement).value || null;
}

function onMsDate(row: MsRow, e: Event) {
  row.date = (e.target as HTMLInputElement).value || null;
}

function addMilestone() {
  msSeq += 1;
  const key = msSeq;
  milestones.value.push({ key, name: '', date: null, flash: true });
  // 20261127-chenweihua：新增明细行即时滚动可见 + 短暂高亮（实现指引硬规则 9）
  nextTick(() => {
    msListRef.value?.querySelector(`[data-ms-key="${key}"]`)?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    window.setTimeout(() => {
      const row = milestones.value.find(m => m.key === key);
      if (row) row.flash = false;
    }, 1200);
  });
}

function removeMilestone(key: number) {
  milestones.value = milestones.value.filter(m => m.key !== key);
}

async function submit(alsoReview: boolean) {
  try {
    await formRef.value?.validate();
  } catch {
    message.warning('请完善必填项后再提交');
    return;
  }
  submitting.value = true;
  try {
    const names = await resolveUserNames([model.sponsorId, model.managerId]);
    const body = {
      name: model.name.trim(),
      typeId: model.typeId,
      sponsorId: model.sponsorId,
      sponsorName: model.sponsorId ? names[model.sponsorId] : undefined,
      managerId: model.managerId,
      managerName: model.managerId ? names[model.managerId] : undefined,
      programId: model.programId,
      visibility: model.visibility,
      priority: model.priority,
      objectives: model.objectives.trim(),
      scope: model.scope.trim(),
      businessCase: model.businessCase.trim(),
      plannedStart: model.plannedStart,
      plannedEnd: model.plannedEnd,
      budgetTotal: model.budgetTotal,
      // 20261127-chenweihua：后端 PmProject 无高层级风险字段（契约缺口已报告），章程风险暂存 description
      description: model.highRisk.trim()
    };
    const id = await pmData<string>(pmProjectApi.create(body));
    if (!id) return;
    let failed = 0;
    for (const m of milestones.value) {
      if (m.name.trim() && m.date) {
        // eslint-disable-next-line no-await-in-loop -- 里程碑依赖建项返回的 id，且需逐条统计失败数
        const ok = await pmData(pmMilestoneApi.create({ projectId: id, name: m.name.trim(), plannedDate: m.date }));
        if (ok === null) failed += 1;
      }
    }
    if (failed > 0) message.warning(`${failed} 条里程碑保存失败，可在项目详情补录`);
    if (alsoReview) {
      const ok = await pmData(pmProjectApi.submitReview(id));
      if (ok !== null) message.success('项目已创建并提交评审');
      else message.warning('项目已创建为草稿；提交评审未通过门禁，可在列表重试');
    } else {
      message.success('项目已创建（草稿）');
    }
    emit('created');
    emit('update:show', false);
  } finally {
    submitting.value = false;
  }
}
const modalStyle = { width: '760px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    title="立项向导"
    class="wizard-modal"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <div class="wz-scroll">
      <NForm ref="formRef" :model="model" :rules="rules" label-placement="top">
        <section class="wz-section">
          <h3 class="wz-title">① 基本信息</h3>
          <NAlert v-if="typesError" type="warning" class="wz-alert">
            项目类型加载失败，请
            <NButton text type="primary" size="small" @click="loadOptions">重试</NButton>
          </NAlert>
          <NGrid :cols="2" :x-gap="16" responsive="screen" item-responsive>
            <NFormItemGi label="项目名称" path="name" span="2 m:1">
              <NInput v-model:value="model.name" placeholder="请输入项目名称" maxlength="100" />
            </NFormItemGi>
            <NFormItemGi label="项目类型" path="typeId" span="2 m:1">
              <NSelect
                v-model:value="model.typeId"
                :options="types.map(t => ({ label: `${t.name}（${t.typeCode}）`, value: String(t.id) }))"
                :loading="typesLoading"
                placeholder="选择类型（决定编号规则与模板）"
              />
            </NFormItemGi>
            <NFormItemGi label="发起人" path="sponsorId" span="2 m:1">
              <PmUserPicker v-model="model.sponsorId" />
            </NFormItemGi>
            <NFormItemGi label="拟任负责人" path="managerId" span="2 m:1">
              <PmUserPicker v-model="model.managerId" />
            </NFormItemGi>
            <NFormItemGi label="所属组合" span="2 m:1">
              <NSelect v-model:value="model.programId" :options="programOptions" clearable placeholder="可不归属组合" />
            </NFormItemGi>
            <NFormItemGi label="优先级" span="2 m:1">
              <NSelect v-model:value="model.priority" :options="PRIORITY_OPTIONS" />
            </NFormItemGi>
            <NFormItemGi label="可见性" span="2">
              <div class="wz-visibility">
                <NRadioGroup v-model:value="model.visibility">
                  <NRadioButton v-for="o in VISIBILITY_OPTIONS" :key="o.value" :value="o.value">
                    {{ o.label }}
                  </NRadioButton>
                </NRadioGroup>
                <span class="wz-hint">{{ VISIBILITY_HINT[model.visibility] }}</span>
              </div>
            </NFormItemGi>
          </NGrid>
        </section>

        <section class="wz-section">
          <h3 class="wz-title">② 目标范围</h3>
          <NFormItem label="目标与成功标准" path="objectives">
            <NInput
              v-model:value="model.objectives"
              type="textarea"
              :rows="3"
              maxlength="2000"
              placeholder="项目要达成什么，如何判定成功"
            />
          </NFormItem>
          <NFormItem label="范围概述">
            <NInput
              v-model:value="model.scope"
              type="textarea"
              :rows="2"
              maxlength="2000"
              placeholder="包含什么、不包含什么"
            />
          </NFormItem>
          <NFormItem label="业务论证">
            <NInput
              v-model:value="model.businessCase"
              type="textarea"
              :rows="2"
              maxlength="2000"
              placeholder="为什么值得投入"
            />
          </NFormItem>
        </section>

        <section class="wz-section">
          <h3 class="wz-title">③ 计划预算</h3>
          <NGrid :cols="2" :x-gap="16" responsive="screen" item-responsive>
            <NFormItemGi label="计划开始" path="plannedStart" span="2 m:1">
              <input
                type="date"
                class="date-input"
                :value="model.plannedStart ?? ''"
                @change="onDate('plannedStart', $event)"
              />
            </NFormItemGi>
            <NFormItemGi label="计划结束" path="plannedEnd" span="2 m:1">
              <input
                type="date"
                class="date-input"
                :value="model.plannedEnd ?? ''"
                @change="onDate('plannedEnd', $event)"
              />
            </NFormItemGi>
            <NFormItemGi label="概算预算" path="budgetTotal" span="2">
              <NInputNumber
                v-model:value="model.budgetTotal"
                :min="0"
                :precision="2"
                placeholder="概算金额"
                class="wz-budget"
              >
                <template #prefix>¥</template>
              </NInputNumber>
            </NFormItemGi>
          </NGrid>
        </section>

        <section class="wz-section">
          <h3 class="wz-title">④ 风险与里程碑</h3>
          <NFormItem label="高层级风险">
            <NInput
              v-model:value="model.highRisk"
              type="textarea"
              :rows="3"
              maxlength="2000"
              placeholder="立项阶段已识别的主要风险与应对思路"
            />
          </NFormItem>
          <div class="ms-block">
            <div class="ms-label">里程碑计划</div>
            <div ref="msListRef" class="ms-list">
              <div
                v-for="row in milestones"
                :key="row.key"
                class="ms-row"
                :class="{ 'is-flash': row.flash }"
                :data-ms-key="row.key"
              >
                <NInput v-model:value="row.name" placeholder="里程碑名称" maxlength="100" class="ms-name" />
                <input type="date" class="date-input ms-date" :value="row.date ?? ''" @change="onMsDate(row, $event)" />
                <NButton quaternary circle size="small" title="删除该行" @click="removeMilestone(row.key)">
                  <template #icon>
                    <NIcon><TrashOutline /></NIcon>
                  </template>
                </NButton>
              </div>
              <NButton dashed block size="small" class="ms-add" @click="addMilestone">
                <template #icon>
                  <NIcon><AddOutline /></NIcon>
                </template>
                添加里程碑
              </NButton>
            </div>
          </div>
        </section>
      </NForm>
    </div>
    <template #footer>
      <div class="modal-footer">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton :loading="submitting" @click="submit(false)">创建草稿</NButton>
        <NButton type="primary" :loading="submitting" @click="submit(true)">创建并提交评审</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.wizard-modal {
  width: 760px;
  max-width: calc(100vw - 32px);
}
.wz-scroll {
  max-height: 64vh;
  overflow-y: auto;
  padding-right: 4px;
}
.wz-section {
  margin-bottom: 20px;
}
.wz-section:last-child {
  margin-bottom: 0;
}
.wz-title {
  margin: 0 0 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
.wz-alert {
  margin-bottom: 12px;
}
.wz-visibility {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.wz-hint {
  font-size: 12px;
  color: var(--text-3);
}
.wz-budget {
  width: 100%;
}
.date-input {
  width: 100%;
  height: 34px;
  padding: 0 10px;
  border: 1px solid var(--line-color);
  border-radius: 4px;
  background: var(--surface-bg-color);
  color: var(--text-1);
  font-size: 14px;
  outline: none;
  transition: border-color 0.15s;
}
.date-input:hover,
.date-input:focus {
  border-color: rgb(var(--primary-color));
}
.ms-block {
  margin-top: 4px;
}
.ms-label {
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--text-2);
}
.ms-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  margin-bottom: 8px;
  border-radius: 4px;
  transition: background-color 0.6s;
}
.ms-row.is-flash {
  background: var(--active-bg-color);
}
.ms-name {
  flex: 1;
}
.ms-date {
  flex: 0 0 160px;
  width: 160px;
}
.ms-add {
  margin-top: 4px;
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
