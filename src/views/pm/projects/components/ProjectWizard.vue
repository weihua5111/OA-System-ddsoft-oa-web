<script setup lang="ts">
// 20261127-chenweihua：立项向导——四分节表单（基本信息/目标范围/计划预算/风险与里程碑），
// 创建走 pmProjectApi.create；里程碑在创建成功后逐条补录（立项单契约无里程碑字段）。
// 20261130-chenweihua：新增【项目内容】与附件上传。附件改为统一上传指南的磁盘链路
// （uploadToHref→/admin/file_upload/direct type=oaproject 拿 fileHref，登记走 /pm/attachment 的 JSON 元数据），
// 与任务附件 TaskAttachments 同流保持模块对称。上传在选文件即落盘，项目创建成功后才登记 attachment 关系；
// 取消/移除不做主动删盘——未登记的文件仍是临时态，由后端 72h 孤儿清理自动回收（见指南 §2）。
import { nextTick, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormItemRule, FormRules, UploadCustomRequestOptions } from 'naive-ui';
import { AddOutline, TrashOutline } from '@vicons/ionicons5';
import { pmAttachmentApi, pmMilestoneApi, pmProgramApi, pmProjectApi, pmTypeApi } from '@/service/api/pm';
import { uploadToHref } from '@/service/api/unified-upload';
import type { PmProgram, PmProjectType } from '@/types/api/pm';
import PmUserPicker from '@/views/pm/components/PmUserPicker.vue';
import { focusFirstFormError } from '@/views/pm/composables/form-error';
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
  content: '',
  objectives: '',
  scope: '',
  businessCase: '',
  plannedStart: null as string | null,
  plannedEnd: null as string | null,
  budgetTotal: null as number | null,
  highRisk: ''
});

// 附件在选文件时已落盘（临时态），此处暂存 fileHref 等元数据，项目创建成功后再登记 pm_attachment
interface PendingAtt {
  key: number;
  fileHref: string;
  fileName: string;
  fileSize: number;
}
const pendingFiles = ref<PendingAtt[]>([]);
const uploading = ref(false);
let attSeq = 0;
const MAX_ATTACH = 50 * 1024 * 1024; // 后端 PmAttachment 50MB 上限，前端先拦避免无谓上传

function attErrMsg(e: unknown): string {
  return e instanceof Error && e.message ? e.message : '附件处理失败';
}

function formatSize(bytes: number): string {
  const n = Number(bytes ?? 0);
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${n} B`;
}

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
        content: '',
        objectives: '',
        scope: '',
        businessCase: '',
        plannedStart: null,
        plannedEnd: null,
        budgetTotal: null,
        highRisk: ''
      });
      milestones.value = [];
      pendingFiles.value = [];
      formRef.value?.restoreValidation();
      loadOptions();
    } else {
      // 关窗即清空暂存；未登记的临时文件由后端 72h 孤儿清理回收，前端无需删盘
      pendingFiles.value = [];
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

// 校验失败提示用：把字段名映射成中文标签，让用户知道到底缺哪一项
const FIELD_LABELS: Record<string, string> = {
  name: '项目名称',
  typeId: '项目类型',
  sponsorId: '发起人',
  managerId: '拟任负责人',
  objectives: '目标与成功标准',
  plannedStart: '计划开始',
  plannedEnd: '计划结束',
  budgetTotal: '概算预算'
};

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

function collectMissing(): string[] {
  const out: string[] = [];
  if (!model.name.trim()) out.push(FIELD_LABELS.name);
  if (!model.typeId) out.push(FIELD_LABELS.typeId);
  if (!model.sponsorId) out.push(FIELD_LABELS.sponsorId);
  if (!model.managerId) out.push(FIELD_LABELS.managerId);
  if (!model.objectives.trim()) out.push(FIELD_LABELS.objectives);
  if (!model.plannedStart) out.push(FIELD_LABELS.plannedStart);
  if (!model.plannedEnd) out.push(FIELD_LABELS.plannedEnd);
  if (model.budgetTotal === null || model.budgetTotal === undefined) out.push(FIELD_LABELS.budgetTotal);
  return out;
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

function removePendingAtt(f: PendingAtt) {
  // 仅移出暂存：该文件仍是临时态，未登记的话由后端 72h 孤儿清理回收，无需前端删盘
  pendingFiles.value = pendingFiles.value.filter(x => x.key !== f.key);
}

async function customUpload({ file, onFinish, onError }: UploadCustomRequestOptions) {
  const raw = file.file;
  if (!raw) {
    onError();
    return;
  }
  if (raw.size > MAX_ATTACH) {
    message.error(`「${raw.name}」超过 50MB，无法上传`);
    onError();
    return;
  }
  uploading.value = true;
  try {
    // 统一入口落盘拿 fileHref（uploadToHref 内部 uploadFile 已带可执行文件拦截）
    const info = await uploadToHref(raw, 'oaproject');
    attSeq += 1;
    pendingFiles.value.push({
      key: attSeq,
      fileHref: info.fileHref,
      fileName: info.fileName || raw.name,
      fileSize: info.fileSize || raw.size
    });
    message.success('附件已上传');
    onFinish();
  } catch (e) {
    message.error(attErrMsg(e));
    onError();
  } finally {
    uploading.value = false;
  }
}

// 返回成功登记的附件数；单条失败不阻塞其余，临时文件仍在，可后续在项目详情重传
async function registerAttachments(projectId: string): Promise<number> {
  let ok = 0;
  for (const f of pendingFiles.value) {
    try {
      // eslint-disable-next-line no-await-in-loop -- 附件登记依赖建项返回 id，逐条统计成功数
      const res = await pmData(
        pmAttachmentApi.create({
          projectId,
          targetType: 'project',
          targetId: projectId,
          fileHref: f.fileHref,
          fileName: f.fileName,
          fileSize: f.fileSize
        })
      );
      if (res !== null) ok += 1;
    } catch {
      // 单条登记异常计入失败，不中断批量
    }
  }
  const failCount = pendingFiles.value.length - ok;
  if (failCount > 0) message.warning(`${failCount} 个附件登记失败，可在项目详情重新上传`);
  return ok;
}

async function submit(alsoReview: boolean) {
  try {
    await formRef.value?.validate();
  } catch {
    // 校验失败时按 model 直接列出缺失必填项并滚动定位；不依赖异常对象结构，避免「已填却仍提示必填」看不到缺哪项
    const missing = collectMissing();
    message.warning(missing.length ? `请填写必填项：${missing.join('、')}` : '请完善必填项后再提交');
    nextTick(() => focusFirstFormError('.wizard-modal'));
    return;
  }
  submitting.value = true;
  try {
    const names = await resolveUserNames([model.sponsorId, model.managerId]);
    // 项目内容即 PmProject.description（SettingsTab 中标注为"项目描述"）；后端无独立高层级风险列
    // （契约缺口已报告），把风险以带标签段落并入 description，避免覆盖掉项目内容本身
    const descParts = [model.content.trim()];
    if (model.highRisk.trim()) descParts.push(`【高层级风险】${model.highRisk.trim()}`);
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
      description: descParts.filter(Boolean).join('\n\n')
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
    // 附件已直传 OSS，此处以新建项目 id 作为 targetId 登记关系（targetType='project' 已在后端白名单内）
    const registered = await registerAttachments(id);
    pendingFiles.value = []; // 无论登记成败都清空，防止关窗兜底把已入库文件从 OSS 删除
    if (registered > 0) message.success(`${registered} 个附件已上传`);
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
const modalStyle = { width: '960px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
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
      <NForm ref="formRef" :model="model" :rules="rules" label-placement="left" label-width="96" :show-feedback="true">
        <section class="wz-section">
          <h3 class="wz-title">① 基本信息</h3>
          <NAlert v-if="typesError" type="warning" class="wz-alert">
            项目类型加载失败，请
            <NButton text type="primary" size="small" @click="loadOptions">重试</NButton>
          </NAlert>
          <NGrid :cols="3" :x-gap="14" :y-gap="4" responsive="screen" item-responsive>
            <NFormItemGi label="项目名称" path="name" span="3">
              <NInput v-model:value="model.name" placeholder="请输入项目名称" maxlength="100" />
            </NFormItemGi>
            <NFormItemGi label="项目类型" path="typeId" span="3 m:1">
              <NSelect
                v-model:value="model.typeId"
                :options="types.map(t => ({ label: `${t.name}（${t.typeCode}）`, value: String(t.id) }))"
                :loading="typesLoading"
                placeholder="选择类型"
              />
            </NFormItemGi>
            <NFormItemGi label="发起人" path="sponsorId" span="3 m:1">
              <PmUserPicker v-model="model.sponsorId" />
            </NFormItemGi>
            <NFormItemGi label="拟任负责人" path="managerId" span="3 m:1">
              <PmUserPicker v-model="model.managerId" />
            </NFormItemGi>
            <NFormItemGi label="所属组合" span="3 m:1">
              <NSelect v-model:value="model.programId" :options="programOptions" clearable placeholder="可不归属组合" />
            </NFormItemGi>
            <NFormItemGi label="优先级" span="3 m:1">
              <NSelect v-model:value="model.priority" :options="PRIORITY_OPTIONS" />
            </NFormItemGi>
            <NFormItemGi label="可见性" span="3 m:1">
              <div class="wz-visibility">
                <NRadioGroup v-model:value="model.visibility">
                  <NRadioButton v-for="o in VISIBILITY_OPTIONS" :key="o.value" :value="o.value">
                    {{ o.label }}
                  </NRadioButton>
                </NRadioGroup>
              </div>
            </NFormItemGi>
          </NGrid>
          <div class="wz-hint wz-visibility-hint">{{ VISIBILITY_HINT[model.visibility] }}</div>
        </section>

        <section class="wz-section">
          <h3 class="wz-title">② 目标范围</h3>
          <NFormItem label="项目内容" path="content">
            <NInput
              v-model:value="model.content"
              type="textarea"
              :rows="4"
              maxlength="5000"
              placeholder="项目要做什么、怎么做、交付什么——项目主体描述"
            />
          </NFormItem>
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
          <NGrid :cols="3" :x-gap="14" :y-gap="4" responsive="screen" item-responsive>
            <NFormItemGi label="计划开始" path="plannedStart" span="3 m:1">
              <NDatePicker
                v-model:formatted-value="model.plannedStart"
                type="date"
                value-format="yyyy-MM-dd"
                clearable
                class="wz-date"
              />
            </NFormItemGi>
            <NFormItemGi label="计划结束" path="plannedEnd" span="3 m:1">
              <NDatePicker
                v-model:formatted-value="model.plannedEnd"
                type="date"
                value-format="yyyy-MM-dd"
                clearable
                class="wz-date"
              />
            </NFormItemGi>
            <NFormItemGi label="概算预算" path="budgetTotal" span="3 m:1">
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
                <NDatePicker
                  v-model:formatted-value="row.date"
                  type="date"
                  value-format="yyyy-MM-dd"
                  clearable
                  class="ms-date"
                />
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

        <section class="wz-section">
          <h3 class="wz-title">⑤ 附件</h3>
          <div v-if="pendingFiles.length" class="att-list">
            <div v-for="f in pendingFiles" :key="f.key" class="att-row">
              <span class="att-name">{{ f.fileName }}</span>
              <span class="att-meta">{{ formatSize(f.fileSize) }}</span>
              <NButton quaternary circle size="small" title="移除该附件" @click="removePendingAtt(f)">
                <template #icon>
                  <NIcon><TrashOutline /></NIcon>
                </template>
              </NButton>
            </div>
          </div>
          <NUpload multiple :show-file-list="false" :custom-request="customUpload">
            <NButton size="small" type="primary" ghost :loading="uploading">上传附件</NButton>
          </NUpload>
          <div class="wz-hint">单个文件不超过 50MB；文件即时上传，附件关系将在项目创建成功后登记。</div>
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
.wz-visibility-hint {
  margin-top: 6px;
}
.wz-budget {
  width: 100%;
}
.wz-date {
  width: 100%;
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
.att-list {
  margin-bottom: 8px;
}
.att-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 4px;
  border-bottom: 1px solid var(--line-color);
}
.att-row:hover {
  background: var(--hover-bg-color);
}
.att-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--text-1);
}
.att-meta {
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
