<script setup lang="tsx">
/**
 * 厂商账号管理。20261221-chenweihua：API Key 只写不读，编辑时留空表示沿用原密钥。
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
import { createProvider, deleteProvider, fetchProtocols, fetchProviders, testProvider, updateProvider } from '@/service/api/ai';
import type { AiProtocolOption } from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiProvider } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { errText, fmtTime } from '../shared';

defineOptions({ name: 'AiProviderTab' });

interface ProviderForm {
  id: string;
  code: string;
  name: string;
  type: string;
  baseUrl: string;
  apiKey: string;
  timeoutSeconds: number;
  maxOutputTokens: number;
  enabled: boolean;
  remark: string;
}

const message = useMessage();
const { hasAuth } = useAuth();

const loading = ref(false);
const rows = ref<AiProvider[]>([]);
const protocols = ref<AiProtocolOption[]>([
  { type: 'OPENAI_COMPATIBLE', label: 'OpenAI 兼容协议', baseUrlHint: 'https://api.deepseek.com/v1' },
  { type: 'ANTHROPIC', label: 'Anthropic Messages 原生协议', baseUrlHint: 'https://api.anthropic.com' }
]);
const protocolOptions = () => protocols.value.map(p => ({ label: p.label, value: p.type }));
const baseUrlHint = () =>
  protocols.value.find(p => p.type === form.value.type)?.baseUrlHint || 'https://api.deepseek.com/v1';
const testingId = ref('');
const showModal = ref(false);
const saving = ref(false);
const form = ref<ProviderForm>(emptyForm());

const rules: Record<string, FormItemRule[]> = {
  code: [{ required: true, message: '请输入厂商标识', trigger: ['blur', 'input'] }],
  name: [{ required: true, message: '请输入厂商名称', trigger: ['blur', 'input'] }],
  baseUrl: [{ required: true, message: '请输入接口地址', trigger: ['blur', 'input'] }]
};

function emptyForm(): ProviderForm {
  return {
    id: '',
    code: '',
    name: '',
    type: 'OPENAI_COMPATIBLE',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    timeoutSeconds: 60,
    maxOutputTokens: 4096,
    enabled: true,
    remark: ''
  };
}

const columns: DataTableColumns<AiProvider> = [
  {
    title: '厂商',
    key: 'name',
    minWidth: 160,
    render: row =>
      h('div', { class: 'cell-main' }, [
        h('div', { class: 'cell-title' }, row.name),
        h('div', { class: 'cell-sub' }, row.code)
      ])
  },
  {
    title: '协议',
    key: 'type',
    width: 120,
    render: row =>
      h(NTag, { size: 'small', type: row.type === 'ANTHROPIC' ? 'warning' : 'info', round: true }, () =>
        row.type === 'ANTHROPIC' ? 'Anthropic' : 'OpenAI 兼容'
      )
  },
  { title: '接口地址', key: 'baseUrl', ellipsis: { tooltip: true }, minWidth: 200 },
  { title: 'API Key', key: 'apiKeyMasked', width: 140, render: row => row.apiKeyMasked || '未配置' },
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
    title: '超时/输出',
    key: 'timeoutSeconds',
    width: 120,
    render: row => `${row.timeoutSeconds}s / ${row.maxOutputTokens}`
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 4 }, () => [
        hasAuth(AI_PERMS.providerExecute.code)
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
        hasAuth(AI_PERMS.providerEdit.code)
          ? h(NButton, { text: true, size: 'small', onClick: () => openEdit(row) }, () => '编辑')
          : null,
        hasAuth(AI_PERMS.providerRemove.code)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onDelete(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small', type: 'error' }, () => '删除'),
                default: () => `确认删除厂商「${row.name}」？`
              }
            )
          : null
      ])
  }
];

async function load(): Promise<void> {
  loading.value = true;
  try {
    rows.value = await fetchProviders();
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

function openEdit(row: AiProvider): void {
  form.value = {
    id: row.id,
    code: row.code,
    name: row.name,
    type: row.type === 'OPENAI' ? 'OPENAI_COMPATIBLE' : row.type || 'OPENAI_COMPATIBLE',
    baseUrl: row.baseUrl,
    apiKey: '',
    timeoutSeconds: row.timeoutSeconds,
    maxOutputTokens: row.maxOutputTokens,
    enabled: row.status === '0',
    remark: row.remark || ''
  };
  showModal.value = true;
}

async function save(): Promise<void> {
  saving.value = true;
  try {
    const body = {
      code: form.value.code.trim(),
      name: form.value.name.trim(),
      type: form.value.type,
      baseUrl: form.value.baseUrl.trim(),
      apiKey: form.value.apiKey.trim(),
      timeoutSeconds: form.value.timeoutSeconds,
      maxOutputTokens: form.value.maxOutputTokens,
      status: form.value.enabled ? '0' : '1',
      remark: form.value.remark.trim()
    };
    if (form.value.id) await updateProvider(form.value.id, body);
    else await createProvider(body);
    message.success('保存成功');
    showModal.value = false;
    await load();
  } catch (e) {
    message.error(errText(e));
  } finally {
    saving.value = false;
  }
}

async function onTest(row: AiProvider): Promise<void> {
  testingId.value = row.id;
  try {
    const res = await testProvider(row.id);
    message.success(`连通正常（${res.durationMs}ms）：${res.reply || 'OK'}`);
  } catch (e) {
    message.error(errText(e));
  } finally {
    testingId.value = '';
  }
}

async function onDelete(row: AiProvider): Promise<void> {
  try {
    await deleteProvider(row.id);
    message.success('删除成功');
    await load();
  } catch (e) {
    message.error(errText(e));
  }
}

async function loadProtocols(): Promise<void> {
  try {
    const list = await fetchProtocols();
    if (list && list.length) protocols.value = list;
  } catch {
    // 保留内置选项，避免协议清单接口不可用时阻塞厂商配置
  }
}

onMounted(() => {
  void load();
  void loadProtocols();
});
</script>

<template>
  <div>
    <div class="tab-toolbar">
      <span class="tab-hint">最后刷新：{{ fmtTime(new Date().toISOString()) }}</span>
      <NSpace>
        <NButton size="small" :loading="loading" @click="load">刷新</NButton>
        <NButton v-if="hasAuth(AI_PERMS.providerAdd.code)" size="small" type="primary" @click="openCreate">
          新增厂商
        </NButton>
      </NSpace>
    </div>
    <NDataTable
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="row => row.id"
      :scroll-x="1080"
      size="small"
    />

    <NModal v-model:show="showModal" preset="card" :title="form.id ? '编辑厂商' : '新增厂商'" style="width: 560px">
      <NForm :model="form" :rules="rules" label-placement="left" label-width="110">
        <NFormItem label="厂商标识" path="code">
          <NInput v-model:value="form.code" placeholder="如 deepseek / qwen，2-32 位" :disabled="!!form.id" />
        </NFormItem>
        <NFormItem label="厂商名称" path="name">
          <NInput v-model:value="form.name" placeholder="如 DeepSeek 官方" />
        </NFormItem>
        <NFormItem label="协议类型" path="type">
          <NSelect v-model:value="form.type" :options="protocolOptions()" style="width: 100%" />
        </NFormItem>
        <NFormItem label="接口地址" path="baseUrl">
          <NInput v-model:value="form.baseUrl" :placeholder="baseUrlHint()" />
        </NFormItem>
        <NFormItem label="API Key">
          <NInput
            v-model:value="form.apiKey"
            type="password"
            show-password-on="click"
            :placeholder="form.id ? '留空表示不修改原密钥' : '请输入 API Key'"
          />
        </NFormItem>
        <NFormItem label="超时(秒)">
          <NInputNumber v-model:value="form.timeoutSeconds" :min="5" :max="300" style="width: 160px" />
        </NFormItem>
        <NFormItem label="最大输出">
          <NInputNumber v-model:value="form.maxOutputTokens" :min="256" :max="32768" :step="256" style="width: 160px" />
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
}
.tab-hint {
  font-size: 12px;
  opacity: 0.55;
}
:deep(.cell-title) {
  font-weight: 500;
}
:deep(.cell-sub) {
  font-size: 12px;
  opacity: 0.55;
}
</style>
