<script setup lang="tsx">
/**
 * 技能库。20261221-chenweihua：技能是可复用的 Markdown 指令包，上传 SKILL.md 时解析 front matter；
 * 只有「已发布」技能才会注入到绑定它的智能体系统提示词中。
 */
import { h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopconfirm,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  createSkill,
  deleteSkill,
  downloadSkill,
  fetchSkills,
  reviewSkill,
  submitSkill,
  updateSkill,
  uploadSkill
} from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiSkill } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { errText, fmtTime, readFileAsText, statusLabel, statusTagType } from '../shared';
import { useAiPageBridge } from '../embed/pageBridge';

defineOptions({ name: 'AiSkillPage' });

interface SkillForm {
  id: string;
  name: string;
  description: string;
  version: string;
  sourceFile: string;
  content: string;
}

const message = useMessage();
const { hasAuth } = useAuth();

const loading = ref(false);
const rows = ref<AiSkill[]>([]);
const showForm = ref(false);
const saving = ref(false);
const form = ref<SkillForm>(emptyForm());
const showView = ref(false);
const viewing = ref<AiSkill | null>(null);
const showUpload = ref(false);
const uploading = ref(false);
const uploadFileName = ref('');
const uploadContent = ref('');
const fileInput = ref<HTMLInputElement | null>(null);
const showReview = ref(false);
const reviewTarget = ref<AiSkill | null>(null);
const reviewNote = ref('');
const reviewing = ref(false);

const sampleSkill = `---
name: weekly-report
description: 将零散工作记录整理为结构化周报
version: 1.0.0
---
你是周报整理助手。收到工作记录后：
1. 按「本周完成 / 进行中 / 风险与阻塞 / 下周计划」四段输出；
2. 每项使用动词开头，补充关键数据；
3. 不要编造未提供的信息。`;

const columns: DataTableColumns<AiSkill> = [
  {
    title: '技能',
    key: 'name',
    minWidth: 200,
    render: row =>
      h('div', {}, [
        h('div', { class: 'cell-title' }, row.name),
        h('div', { class: 'cell-sub' }, row.description || '无描述')
      ])
  },
  { title: '版本', key: 'version', width: 90 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row =>
      h(NTag, { size: 'small', type: statusTagType(row.status), round: true }, () => statusLabel(row.status))
  },
  {
    title: '来源文件',
    key: 'sourceFile',
    width: 140,
    ellipsis: { tooltip: true },
    render: row => row.sourceFile || '-'
  },
  { title: '更新时间', key: 'updateTime', width: 160, render: row => fmtTime(row.updateTime) },
  {
    title: '操作',
    key: 'actions',
    width: 270,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 4 }, () => [
        h(NButton, { text: true, size: 'small', onClick: () => openView(row) }, () => '查看'),
        hasAuth(AI_PERMS.skillList.code)
          ? h(NButton, { text: true, size: 'small', onClick: () => onDownload(row) }, () => '下载')
          : null,
        hasAuth(AI_PERMS.skillEdit.code)
          ? h(NButton, { text: true, size: 'small', type: 'primary', onClick: () => openEdit(row) }, () => '编辑')
          : null,
        hasAuth(AI_PERMS.skillEdit.code) && ['DRAFT', 'REJECTED'].includes(row.status)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onSubmit(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small', type: 'info' }, () => '提交审核'),
                default: () => `确认提交「${row.name}」进入审核？`
              }
            )
          : null,
        hasAuth(AI_PERMS.skillPublish.code) && row.status === 'PENDING_REVIEW'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onApprove(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small', type: 'success' }, () => '通过'),
                default: () => `通过后绑定该技能的智能体将立即生效，确认通过「${row.name}」？`
              }
            )
          : null,
        hasAuth(AI_PERMS.skillPublish.code) && row.status === 'PENDING_REVIEW'
          ? h(NButton, { text: true, size: 'small', type: 'warning', onClick: () => openReject(row) }, () => '驳回')
          : null,
        hasAuth(AI_PERMS.skillRemove.code)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onDelete(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small', type: 'error' }, () => '删除'),
                default: () => `确认删除技能「${row.name}」？`
              }
            )
          : null
      ])
  }
];

function emptyForm(): SkillForm {
  return { id: '', name: '', description: '', version: '1.0.0', sourceFile: '', content: '' };
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    rows.value = await fetchSkills();
  } catch (e) {
    message.error(errText(e));
  } finally {
    loading.value = false;
  }
}

function openCreate(): void {
  form.value = emptyForm();
  showForm.value = true;
}

function openEdit(row: AiSkill): void {
  form.value = {
    id: row.id,
    name: row.name,
    description: row.description || '',
    version: row.version || '1.0.0',
    sourceFile: row.sourceFile || '',
    content: row.content || ''
  };
  showForm.value = true;
}

function openView(row: AiSkill): void {
  viewing.value = row;
  showView.value = true;
}

async function save(): Promise<void> {
  if (!form.value.name.trim() || !form.value.content.trim()) {
    message.warning('请填写技能名称与指令内容');
    return;
  }
  saving.value = true;
  try {
    const body = {
      name: form.value.name.trim(),
      description: form.value.description.trim(),
      version: form.value.version.trim() || '1.0.0',
      sourceFile: form.value.sourceFile,
      content: form.value.content
    };
    if (form.value.id) await updateSkill(form.value.id, body);
    else await createSkill(body);
    message.success('保存成功');
    showForm.value = false;
    await load();
  } catch (e) {
    message.error(errText(e));
  } finally {
    saving.value = false;
  }
}

async function onDownload(row: AiSkill): Promise<void> {
  try {
    const safe = (row.name || 'skill').replace(/[\\/:*?"<>|\s]+/g, '-');
    await downloadSkill(row.id, `${safe}-${row.version || '1.0.0'}.md`);
  } catch (e) {
    message.error(errText(e));
  }
}

async function onSubmit(row: AiSkill): Promise<void> {
  try {
    await submitSkill(row.id);
    message.success('已提交审核');
    await load();
  } catch (e) {
    message.error(errText(e));
  }
}

async function onApprove(row: AiSkill): Promise<void> {
  try {
    await reviewSkill(row.id, true, '');
    message.success('审核通过并已发布');
    await load();
  } catch (e) {
    message.error(errText(e));
  }
}

function openReject(row: AiSkill): void {
  reviewTarget.value = row;
  reviewNote.value = '';
  showReview.value = true;
}

async function confirmReject(): Promise<void> {
  if (!reviewTarget.value) return;
  if (!reviewNote.value.trim()) {
    message.warning('请填写驳回原因');
    return;
  }
  reviewing.value = true;
  try {
    await reviewSkill(reviewTarget.value.id, false, reviewNote.value.trim());
    message.success('已驳回');
    showReview.value = false;
    await load();
  } catch (e) {
    message.error(errText(e));
  } finally {
    reviewing.value = false;
  }
}

async function onDelete(row: AiSkill): Promise<void> {
  try {
    await deleteSkill(row.id);
    message.success('删除成功');
    await load();
  } catch (e) {
    message.error(errText(e));
  }
}

function openUpload(): void {
  uploadFileName.value = '';
  uploadContent.value = '';
  showUpload.value = true;
}

async function onFileChange(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;
  if (file.size > 1024 * 1024) {
    message.warning('文件不能超过 1MB');
    target.value = '';
    return;
  }
  uploadFileName.value = file.name;
  uploadContent.value = await readFileAsText(file);
  target.value = '';
}

async function doUpload(): Promise<void> {
  if (!uploadContent.value.trim()) {
    message.warning('请选择 SKILL.md 文件或粘贴内容');
    return;
  }
  uploading.value = true;
  try {
    await uploadSkill({ fileName: uploadFileName.value || 'SKILL.md', content: uploadContent.value });
    message.success('上传成功，已解析为草稿技能');
    showUpload.value = false;
    await load();
  } catch (e) {
    message.error(errText(e));
  } finally {
    uploading.value = false;
  }
}

useAiPageBridge({
  context: () => ({
    page: '技能库',
    total: rows.value.length,
    skills: rows.value.slice(0, 20).map(r => ({ id: r.id, name: r.name, status: r.status, version: r.version }))
  }),
  actions: [
    {
      code: 'skill.create',
      name: '打开新增技能',
      description: '打开新增技能弹窗，参数：{}',
      confirmText: '确认打开新增技能表单？',
      run: () => {
        if (!hasAuth(AI_PERMS.skillAdd.code)) throw new Error('当前账号无新增技能权限');
        openCreate();
        return '已打开新增技能表单';
      }
    },
    {
      code: 'skill.open_view',
      name: '查看技能内容',
      description: '按名称或 ID 查看某个技能的 SKILL.md 内容，参数：{"id":"技能ID"} 或 {"name":"技能名称"}',
      confirmText: '确认打开该技能查看弹窗？',
      run: args => {
        const id = typeof args.id === 'string' ? args.id.trim() : '';
        const name = typeof args.name === 'string' ? args.name.trim() : '';
        const target = rows.value.find(r => (id && r.id === id) || (name && r.name === name));
        if (!target) throw new Error('当前列表未找到该技能，请先刷新');
        openView(target);
        return `已打开「${target.name}」查看弹窗`;
      }
    },
    {
      code: 'skill.refresh',
      name: '刷新技能列表',
      description: '重新加载技能列表，参数：{}',
      confirmText: '确认刷新技能列表？',
      run: async () => {
        await load();
        return `已刷新，共 ${rows.value.length} 条`;
      }
    }
  ]
});

onMounted(load);
</script>

<template>
  <div class="ai-page">
    <div class="ai-page-head">
      <div>
        <h2 class="ai-page-title">技能库</h2>
        <p class="ai-page-desc">将可复用的工作方法沉淀为 Markdown 技能包，上传 SKILL.md 自动解析元信息</p>
      </div>
      <NSpace>
        <NButton v-if="hasAuth(AI_PERMS.skillAdd.code)" secondary @click="openUpload">上传 SKILL.md</NButton>
        <NButton v-if="hasAuth(AI_PERMS.skillAdd.code)" type="primary" @click="openCreate">新增技能</NButton>
      </NSpace>
    </div>

    <NCard size="small">
      <NDataTable
        :columns="columns"
        :data="rows"
        :loading="loading"
        :row-key="row => row.id"
        :scroll-x="960"
        size="small"
      />
    </NCard>

    <NModal v-model:show="showForm" preset="card" :title="form.id ? '编辑技能' : '新增技能'" style="width: 680px">
      <NForm :model="form" label-placement="left" label-width="90">
        <NFormItem label="名称">
          <NInput v-model:value="form.name" placeholder="如：周报整理助手" maxlength="64" />
        </NFormItem>
        <NFormItem label="描述">
          <NInput v-model:value="form.description" placeholder="说明技能触发场景与效果" maxlength="300" />
        </NFormItem>
        <NFormItem label="版本">
          <NInput v-model:value="form.version" placeholder="1.0.0" maxlength="32" style="width: 160px" />
        </NFormItem>
        <NFormItem label="指令内容">
          <NInput
            v-model:value="form.content"
            type="textarea"
            :rows="12"
            placeholder="填写该技能的完整指令，智能体会将其注入系统提示词"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showForm = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="save">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal v-model:show="showView" preset="card" :title="`查看技能：${viewing?.name || ''}`" style="width: 680px">
      <div v-if="viewing" class="view-meta">
        <NTag size="small" :type="statusTagType(viewing.status)" round>{{ statusLabel(viewing.status) }}</NTag>
        <span>版本 {{ viewing.version }}</span>
        <span>来源：{{ viewing.sourceFile || '手动创建' }}</span>
        <span v-if="viewing.reviewNote">审核备注：{{ viewing.reviewNote }}</span>
      </div>
      <pre v-if="viewing" class="view-pre">{{ viewing.content }}</pre>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showView = false">关闭</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal v-model:show="showReview" preset="card" title="驳回技能" style="width: 480px">
      <p class="reject-tip">驳回技能「{{ reviewTarget?.name }}」，提交人可修改后重新提交审核。</p>
      <NInput
        v-model:value="reviewNote"
        type="textarea"
        :rows="4"
        maxlength="300"
        show-count
        placeholder="请填写驳回原因（必填）"
      />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showReview = false">取消</NButton>
          <NButton type="error" :loading="reviewing" @click="confirmReject">确认驳回</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal v-model:show="showUpload" preset="card" title="上传 SKILL.md" style="width: 680px">
      <div class="upload-tip">
        文件以
        <code>---</code>
        包裹的 front matter 声明 name / description / version，正文为技能指令。示例：
      </div>
      <pre class="sample-pre">{{ sampleSkill }}</pre>
      <input ref="fileInput" type="file" accept=".md,.markdown,.txt" class="hidden-file" @change="onFileChange" />
      <NSpace align="center" class="upload-actions">
        <NButton size="small" @click="fileInput?.click()">选择 SKILL.md 文件</NButton>
        <span class="file-hint">{{ uploadFileName || '未选择文件，也可直接在下方粘贴内容' }}</span>
      </NSpace>
      <NInput v-model:value="uploadContent" type="textarea" :rows="8" placeholder="粘贴 SKILL.md 内容" />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showUpload = false">取消</NButton>
          <NButton type="primary" :loading="uploading" @click="doUpload">解析并保存为草稿</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.ai-page {
  padding: 16px;
}
.ai-page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 12px;
}
.ai-page-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}
.ai-page-desc {
  margin: 4px 0 0;
  font-size: 12px;
  opacity: 0.6;
}
.reject-tip {
  margin: 0 0 10px;
  font-size: 13px;
  opacity: 0.75;
}
.view-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  opacity: 0.85;
  margin-bottom: 10px;
}
.view-pre,
.sample-pre {
  margin: 0;
  padding: 10px;
  border-radius: 6px;
  background: rgba(128, 128, 128, 0.1);
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 12px;
  line-height: 1.6;
  max-height: 320px;
  overflow-y: auto;
}
.sample-pre {
  max-height: 150px;
  margin-bottom: 10px;
}
.upload-tip {
  font-size: 12px;
  opacity: 0.7;
  margin-bottom: 6px;
}
.upload-actions {
  margin-bottom: 10px;
}
.hidden-file {
  display: none;
}
.file-hint {
  font-size: 12px;
  opacity: 0.65;
}
:deep(.cell-title) {
  font-weight: 500;
}
:deep(.cell-sub) {
  font-size: 12px;
  opacity: 0.55;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
