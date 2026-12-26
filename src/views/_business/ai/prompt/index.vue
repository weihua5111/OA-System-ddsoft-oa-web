<script setup lang="tsx">
/**
 * 提示词库。20261221-chenweihua：后端自动识别 {{变量}}，列表展示变量数并支持一键复制内容。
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
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { createPrompt, deletePrompt, fetchPrompts, updatePrompt } from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiPrompt } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { copyText, errText, fmtTime } from '../shared';
import { useAiPageBridge } from '../embed/pageBridge';
import PromptVersionModal from './PromptVersionModal.vue';

defineOptions({ name: 'AiPromptPage' });

interface PromptForm {
  id: string;
  name: string;
  category: string;
  description: string;
  content: string;
  tags: string;
}

const message = useMessage();
const varHint = '{{变量}}';
const { hasAuth } = useAuth();

const loading = ref(false);
const rows = ref<AiPrompt[]>([]);
const keyword = ref('');
const category = ref<string | null>(null);
const showModal = ref(false);
const saving = ref(false);
const form = ref<PromptForm>(emptyForm());
const showVersions = ref(false);
const versionPrompt = ref<AiPrompt | null>(null);

const categoryOptions = [
  { label: '通用', value: '通用' },
  { label: '写作', value: '写作' },
  { label: '总结', value: '总结' },
  { label: '分析', value: '分析' },
  { label: '代码', value: '代码' }
];

const filteredRows = ref<AiPrompt[]>([]);

const columns: DataTableColumns<AiPrompt> = [
  {
    title: '提示词',
    key: 'name',
    minWidth: 200,
    render: row =>
      h('div', {}, [
        h('div', { class: 'cell-title' }, row.name),
        h('div', { class: 'cell-sub' }, row.description || '无描述')
      ])
  },
  {
    title: '分类',
    key: 'category',
    width: 90,
    render: row => (row.category ? h(NTag, { size: 'small', round: true }, () => row.category) : '-')
  },
  {
    title: '变量',
    key: 'variables',
    minWidth: 150,
    render: row =>
      row.variables && row.variables.length
        ? h(NSpace, { size: 4 }, () =>
            row.variables.map(v => h(NTag, { size: 'small', type: 'info', round: true }, () => `{{${v}}}`))
          )
        : '-'
  },
  { title: '标签', key: 'tags', width: 120, ellipsis: { tooltip: true }, render: row => row.tags || '-' },
  {
    title: '当前版本',
    key: 'currentVersion',
    width: 90,
    render: row =>
      row.currentVersion
        ? h(NTag, { size: 'small', type: 'primary', round: true }, () => `v${row.currentVersion}`)
        : h(NTag, { size: 'small', round: true }, () => '未发布')
  },
  { title: '更新时间', key: 'updateTime', width: 160, render: row => fmtTime(row.updateTime) },
  {
    title: '操作',
    key: 'actions',
    width: 230,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 4 }, () => [
        h(NButton, { text: true, size: 'small', onClick: () => onCopy(row) }, () => '复制'),
        h(NButton, { text: true, size: 'small', type: 'info', onClick: () => openVersions(row) }, () => '版本'),
        hasAuth(AI_PERMS.promptEdit.code)
          ? h(NButton, { text: true, size: 'small', type: 'primary', onClick: () => openEdit(row) }, () => '编辑')
          : null,
        hasAuth(AI_PERMS.promptRemove.code)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onDelete(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small', type: 'error' }, () => '删除'),
                default: () => `确认删除提示词「${row.name}」？`
              }
            )
          : null
      ])
  }
];

function emptyForm(): PromptForm {
  return { id: '', name: '', category: '通用', description: '', content: '', tags: '' };
}

function applyFilter(): void {
  const kw = keyword.value.trim().toLowerCase();
  filteredRows.value = rows.value.filter(r => {
    const matchKw = !kw || r.name.toLowerCase().includes(kw) || r.content.toLowerCase().includes(kw);
    const matchCat = !category.value || r.category === category.value;
    return matchKw && matchCat;
  });
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    rows.value = await fetchPrompts();
    applyFilter();
  } catch (e) {
    message.error(errText(e));
  } finally {
    loading.value = false;
  }
}

function openCreate(): void {
  form.value = emptyForm();
  showModal.value = true;
}

function openVersions(row: AiPrompt): void {
  versionPrompt.value = row;
  showVersions.value = true;
}

async function onVersionChanged(): Promise<void> {
  await load();
  if (versionPrompt.value) {
    versionPrompt.value = rows.value.find(r => r.id === versionPrompt.value?.id) || versionPrompt.value;
  }
}

function openEdit(row: AiPrompt): void {
  form.value = {
    id: row.id,
    name: row.name,
    category: row.category || '通用',
    description: row.description || '',
    content: row.content,
    tags: row.tags || ''
  };
  showModal.value = true;
}

async function save(): Promise<void> {
  if (!form.value.name.trim() || !form.value.content.trim()) {
    message.warning('请填写名称与提示词内容');
    return;
  }
  saving.value = true;
  try {
    const body = {
      name: form.value.name.trim(),
      category: form.value.category.trim(),
      description: form.value.description.trim(),
      content: form.value.content,
      tags: form.value.tags.trim()
    };
    if (form.value.id) await updatePrompt(form.value.id, body);
    else await createPrompt(body);
    message.success('保存成功');
    showModal.value = false;
    await load();
  } catch (e) {
    message.error(errText(e));
  } finally {
    saving.value = false;
  }
}

async function onDelete(row: AiPrompt): Promise<void> {
  try {
    await deletePrompt(row.id);
    message.success('删除成功');
    await load();
  } catch (e) {
    message.error(errText(e));
  }
}

async function onCopy(row: AiPrompt): Promise<void> {
  const ok = await copyText(row.content);
  if (ok) message.success('提示词内容已复制');
  else message.warning('复制失败，请手动复制');
}

useAiPageBridge({
  context: () => ({
    page: '提示词库',
    keyword: keyword.value,
    category: category.value || 'ALL',
    total: rows.value.length,
    filtered: filteredRows.value.length
  }),
  actions: [
    {
      code: 'prompt.filter',
      name: '筛选提示词',
      description:
        '按关键词与分类筛选提示词，参数：{"keyword":"搜索词"}，{"category":"通用|写作|总结|分析|代码"}，留空表示清除',
      confirmText: '确认调整提示词筛选条件？',
      run: args => {
        if (typeof args.keyword === 'string') keyword.value = args.keyword.trim();
        if (typeof args.category === 'string') {
          const next = args.category.trim();
          if (next && !categoryOptions.some(opt => opt.value === next)) {
            throw new Error(`不支持的分类：${args.category}`);
          }
          category.value = next || null;
        }
        applyFilter();
        return `已筛选：关键词=${keyword.value || '全部'}，分类=${category.value || '全部'}，命中 ${filteredRows.value.length} 条`;
      }
    },
    {
      code: 'prompt.create',
      name: '打开新增提示词',
      description: '打开新增提示词弹窗，参数：{}',
      confirmText: '确认打开新增提示词表单？',
      run: () => {
        if (!hasAuth(AI_PERMS.promptAdd.code)) throw new Error('当前账号无新增提示词权限');
        openCreate();
        return '已打开新增提示词表单';
      }
    },
    {
      code: 'prompt.open_edit',
      name: '编辑提示词',
      description: '按名称或 ID 打开提示词编辑弹窗，参数：{"id":"提示词ID"} 或 {"name":"提示词名称"}',
      confirmText: '确认打开该提示词的编辑表单？',
      run: args => {
        if (!hasAuth(AI_PERMS.promptEdit.code)) throw new Error('当前账号无编辑提示词权限');
        const id = typeof args.id === 'string' ? args.id.trim() : '';
        const name = typeof args.name === 'string' ? args.name.trim() : '';
        const target = rows.value.find(r => (id && r.id === id) || (name && r.name === name));
        if (!target) throw new Error('当前列表未找到该提示词，请先筛选或刷新');
        openEdit(target);
        return `已打开「${target.name}」编辑表单`;
      }
    },
    {
      code: 'prompt.refresh',
      name: '刷新提示词列表',
      description: '重新加载提示词列表，参数：{}',
      confirmText: '确认刷新提示词列表？',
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
        <h2 class="ai-page-title">提示词库</h2>
        <p class="ai-page-desc">
          沉淀常用提示词模板，支持 {{ varHint }} 占位；发布版本后智能体可按「提示词 + 版本号」固定引用内容
        </p>
      </div>
      <NButton v-if="hasAuth(AI_PERMS.promptAdd.code)" type="primary" @click="openCreate">新增提示词</NButton>
    </div>

    <NCard size="small">
      <div class="filter-bar">
        <NSpace align="center">
          <NInput
            v-model:value="keyword"
            placeholder="搜索名称或内容"
            clearable
            style="width: 220px"
            @input="applyFilter"
          />
          <NSelect
            v-model:value="category"
            :options="categoryOptions"
            placeholder="全部分类"
            clearable
            style="width: 130px"
            @update:value="applyFilter"
          />
        </NSpace>
        <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      </div>
      <NDataTable
        :columns="columns"
        :data="filteredRows"
        :loading="loading"
        :row-key="row => row.id"
        :scroll-x="1100"
        size="small"
      />
    </NCard>

    <PromptVersionModal v-model:show="showVersions" :prompt="versionPrompt" @changed="onVersionChanged" />

    <NModal v-model:show="showModal" preset="card" :title="form.id ? '编辑提示词' : '新增提示词'" style="width: 640px">
      <NForm :model="form" label-placement="left" label-width="80">
        <NFormItem label="名称">
          <NInput v-model:value="form.name" placeholder="如：会议纪要整理" maxlength="64" />
        </NFormItem>
        <NFormItem label="分类">
          <NSelect v-model:value="form.category" :options="categoryOptions" tag filterable />
        </NFormItem>
        <NFormItem label="描述">
          <NInput v-model:value="form.description" placeholder="说明适用场景" maxlength="200" />
        </NFormItem>
        <NFormItem label="内容">
          <NInput
            v-model:value="form.content"
            type="textarea"
            :rows="10"
            placeholder="使用 {{变量名}} 声明占位变量，例如：请把以下会议记录整理为纪要：{{content}}"
          />
        </NFormItem>
        <NFormItem label="标签">
          <NInput v-model:value="form.tags" placeholder="逗号分隔，如：办公,会议" maxlength="100" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showModal = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="save">保存</NButton>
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
.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  gap: 12px;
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
