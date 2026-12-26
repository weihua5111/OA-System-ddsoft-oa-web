<script setup lang="tsx">
/**
 * 模型实例管理。20261221-chenweihua：一个厂商下可挂多个模型，CHAT/EMBEDDING 各自只能有一个默认模型。
 */
import { h, onMounted, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormItemRule } from 'naive-ui';
import { createModel, deleteModel, fetchModels, fetchProviders, testModel, updateModel } from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiModel, AiProvider } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { errText, formatCost } from '../shared';

defineOptions({ name: 'AiModelTab' });

interface ModelForm {
  id: string;
  providerId: string | null;
  modelKey: string;
  displayName: string;
  modelType: string;
  contextLength: number;
  maxOutput: number;
  inputPrice: number;
  outputPrice: number;
  isDefault: boolean;
  enabled: boolean;
  remark: string;
}

const message = useMessage();
const { hasAuth } = useAuth();

const loading = ref(false);
const providers = ref<AiProvider[]>([]);
const rows = ref<AiModel[]>([]);
const filterProviderId = ref<string | null>(null);
const filterType = ref<string | null>(null);
const testingId = ref('');
const showModal = ref(false);
const saving = ref(false);
const form = ref<ModelForm>(emptyForm());

const providerOptions = ref<{ label: string; value: string }[]>([]);
const typeOptions = [
  { label: '对话 CHAT', value: 'CHAT' },
  { label: '向量 EMBEDDING', value: 'EMBEDDING' },
  { label: '重排 RERANK', value: 'RERANK' },
  { label: '视觉 VISION', value: 'VISION' }
];
const rules: Record<string, FormItemRule[]> = {
  providerId: [{ required: true, message: '请选择所属厂商', trigger: ['blur', 'change'] }],
  modelKey: [{ required: true, message: '请输入模型标识', trigger: ['blur', 'input'] }]
};

function emptyForm(): ModelForm {
  return {
    id: '',
    providerId: null,
    modelKey: '',
    displayName: '',
    modelType: 'CHAT',
    contextLength: 8192,
    maxOutput: 4096,
    inputPrice: 0,
    outputPrice: 0,
    isDefault: false,
    enabled: true,
    remark: ''
  };
}

const columns: DataTableColumns<AiModel> = [
  {
    title: '模型',
    key: 'displayName',
    minWidth: 180,
    render: row =>
      h('div', {}, [
        h('div', { class: 'cell-title' }, row.displayName || row.modelKey),
        h('div', { class: 'cell-sub' }, row.modelKey)
      ])
  },
  { title: '所属厂商', key: 'providerId', width: 110, render: row => providerName(row.providerId) },
  {
    title: '类型',
    key: 'modelType',
    width: 100,
    render: row => {
      const tag: Record<string, { label: string; type: 'primary' | 'info' | 'warning' | 'success' }> = {
        CHAT: { label: '对话', type: 'primary' },
        EMBEDDING: { label: '向量', type: 'info' },
        RERANK: { label: '重排', type: 'warning' },
        VISION: { label: '视觉', type: 'success' }
      };
      const t = tag[row.modelType] || { label: row.modelType, type: 'primary' as const };
      return h(NTag, { size: 'small', type: t.type, round: true }, () => t.label);
    }
  },
  {
    title: '上下文/输出',
    key: 'contextLength',
    width: 130,
    render: row => `${row.contextLength ?? 0} / ${row.maxOutput}`
  },
  {
    title: '价格(入/出)',
    key: 'inputPrice',
    width: 160,
    render: row => `${formatCost(row.inputPrice)} / ${formatCost(row.outputPrice)} 每千Token`
  },
  {
    title: '默认',
    key: 'isDefault',
    width: 70,
    render: row =>
      row.isDefault === '1' ? h(NTag, { size: 'small', type: 'warning', round: true }, () => '默认') : '-'
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: row =>
      h(NTag, { size: 'small', type: row.status === '0' ? 'success' : 'default', round: true }, () =>
        row.status === '0' ? '启用' : '停用'
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 190,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 4 }, () => [
        hasAuth(AI_PERMS.modelExecute.code)
          ? h(
              NButton,
              {
                text: true,
                size: 'small',
                type: 'primary',
                loading: testingId.value === row.id,
                onClick: () => onTest(row)
              },
              () => '测试'
            )
          : null,
        hasAuth(AI_PERMS.modelEdit.code)
          ? h(NButton, { text: true, size: 'small', onClick: () => openEdit(row) }, () => '编辑')
          : null,
        hasAuth(AI_PERMS.modelRemove.code)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onDelete(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small', type: 'error' }, () => '删除'),
                default: () => `确认删除模型「${row.displayName || row.modelKey}」？`
              }
            )
          : null
      ])
  }
];

function providerName(id: string): string {
  const p = providers.value.find(item => item.id === id);
  return p ? p.name : id || '-';
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    const [pList, mList] = await Promise.all([
      fetchProviders(),
      fetchModels({
        providerId: filterProviderId.value || undefined,
        modelType: filterType.value || undefined
      })
    ]);
    providers.value = pList;
    providerOptions.value = pList.map(p => ({ label: `${p.name}（${p.code}）`, value: p.id }));
    rows.value = mList;
  } catch (e) {
    message.error(errText(e));
  } finally {
    loading.value = false;
  }
}

function openCreate(): void {
  form.value = emptyForm();
  form.value.providerId = filterProviderId.value;
  showModal.value = true;
}

function openEdit(row: AiModel): void {
  form.value = {
    id: row.id,
    providerId: row.providerId,
    modelKey: row.modelKey,
    displayName: row.displayName,
    modelType: row.modelType,
    contextLength: row.contextLength ?? 8192,
    maxOutput: row.maxOutput,
    inputPrice: Number(row.inputPrice ?? 0),
    outputPrice: Number(row.outputPrice ?? 0),
    isDefault: row.isDefault === '1',
    enabled: row.status === '0',
    remark: row.remark || ''
  };
  showModal.value = true;
}

async function save(): Promise<void> {
  saving.value = true;
  try {
    const body = {
      providerId: form.value.providerId,
      modelKey: form.value.modelKey.trim(),
      displayName: form.value.displayName.trim(),
      modelType: form.value.modelType,
      contextLength: form.value.contextLength,
      maxOutput: form.value.maxOutput,
      inputPrice: form.value.inputPrice,
      outputPrice: form.value.outputPrice,
      isDefault: form.value.isDefault ? '1' : '0',
      status: form.value.enabled ? '0' : '1',
      remark: form.value.remark.trim()
    };
    if (form.value.id) await updateModel(form.value.id, body);
    else await createModel(body);
    message.success('保存成功');
    showModal.value = false;
    await load();
  } catch (e) {
    message.error(errText(e));
  } finally {
    saving.value = false;
  }
}

async function onTest(row: AiModel): Promise<void> {
  testingId.value = row.id;
  try {
    const res = await testModel(row.id);
    message.success(`模型可用（${res.durationMs}ms）：${res.reply || 'OK'}`);
  } catch (e) {
    message.error(errText(e));
  } finally {
    testingId.value = '';
  }
}

async function onDelete(row: AiModel): Promise<void> {
  try {
    await deleteModel(row.id);
    message.success('删除成功');
    await load();
  } catch (e) {
    message.error(errText(e));
  }
}

onMounted(load);
</script>

<template>
  <div>
    <div class="tab-toolbar">
      <NSpace>
        <NSelect
          v-model:value="filterProviderId"
          :options="providerOptions"
          placeholder="全部厂商"
          clearable
          style="width: 180px"
          @update:value="load"
        />
        <NSelect
          v-model:value="filterType"
          :options="typeOptions"
          placeholder="全部类型"
          clearable
          style="width: 150px"
          @update:value="load"
        />
      </NSpace>
      <NSpace>
        <NButton size="small" :loading="loading" @click="load">刷新</NButton>
        <NButton v-if="hasAuth(AI_PERMS.modelAdd.code)" size="small" type="primary" @click="openCreate">
          新增模型
        </NButton>
      </NSpace>
    </div>
    <NDataTable
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="row => row.id"
      :scroll-x="1180"
      size="small"
    />

    <NModal v-model:show="showModal" preset="card" :title="form.id ? '编辑模型' : '新增模型'" style="width: 580px">
      <NForm :model="form" :rules="rules" label-placement="left" label-width="110">
        <NFormItem label="所属厂商" path="providerId">
          <NSelect v-model:value="form.providerId" :options="providerOptions" placeholder="请选择厂商" />
        </NFormItem>
        <NFormItem label="模型标识" path="modelKey">
          <NInput v-model:value="form.modelKey" placeholder="如 deepseek-chat / text-embedding-v3" />
        </NFormItem>
        <NFormItem label="显示名称">
          <NInput v-model:value="form.displayName" placeholder="留空则使用模型标识" />
        </NFormItem>
        <NFormItem label="模型类型">
          <NSelect v-model:value="form.modelType" :options="typeOptions" :disabled="!!form.id" />
        </NFormItem>
        <NFormItem label="上下文长度">
          <NInputNumber v-model:value="form.contextLength" :min="0" :step="1024" style="width: 180px" />
        </NFormItem>
        <NFormItem label="最大输出">
          <NInputNumber v-model:value="form.maxOutput" :min="0" :step="512" style="width: 180px" />
        </NFormItem>
        <NFormItem label="输入价(千Token)">
          <NInputNumber v-model:value="form.inputPrice" :min="0" :precision="4" style="width: 180px" />
        </NFormItem>
        <NFormItem label="输出价(千Token)">
          <NInputNumber v-model:value="form.outputPrice" :min="0" :precision="4" style="width: 180px" />
        </NFormItem>
        <NFormItem label="设为默认">
          <NSwitch v-model:value="form.isDefault" />
        </NFormItem>
        <NFormItem label="启用状态">
          <NSwitch v-model:value="form.enabled" />
        </NFormItem>
        <NFormItem label="备注">
          <NInput v-model:value="form.remark" type="textarea" :rows="2" maxlength="500" />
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
.tab-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  gap: 12px;
  flex-wrap: wrap;
}
:deep(.cell-title) {
  font-weight: 500;
}
:deep(.cell-sub) {
  font-size: 12px;
  opacity: 0.55;
}
</style>
