<script setup lang="ts">
// F0-1：开放集成面板（API Key 管理 + Webhook 订阅 + 集成日志）。
// 依赖：@/service/api/asset、demo/index、demo/f0-map、demo/source、cell。被依赖：setting.vue。
// 约束：禁用 Key / 停用 Webhook 属破坏操作，必须二次确认；后台态写操作调接口失败不回退种子。
import { computed, onMounted, ref, watch } from 'vue';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import {
  addApiKey,
  addWebhook,
  getApiKeyPage,
  getOpenApiLogPage,
  getWebhookPage,
  removeApiKey,
  setApiKeyStatus,
  setWebhookStatus
} from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import type { ApiKeySaveDTO, WebhookSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { mapApiKeyVO, mapOpenApiLogVO, mapWebhookVO } from '../demo/f0-map';
import { blockDemoWrite, isBackendMode } from '../demo/source';
import type { ApiKey, OpenApiLog, Webhook } from '../demo/f0-types';
import { ASSET_F0_PERMS } from '../perms';
import { tagCell, toneFrom } from './cell';
import AsTable from './AsTable.vue';

defineOptions({ name: 'OpenIntegrationPanel' });

const message = useMessage();
const dialog = useDialog();
// 20261220-chenweihua：新建/启停/删除分属不同权限码，按权限隐藏对应按钮与行动作。
const { hasAuth } = useAuth();
const canAdd = computed(() => hasAuth(ASSET_F0_PERMS.openApiAdd.code));
const canEdit = computed(() => hasAuth(ASSET_F0_PERMS.openApiEdit.code));
const canRemove = computed(() => hasAuth(ASSET_F0_PERMS.openApiRemove.code));
const keyActions = computed<('view' | 'edit')[]>(() => {
  const list: ('view' | 'edit')[] = [];
  if (canEdit.value) list.push('edit');
  if (canRemove.value) list.push('view');
  return list;
});
const activeTab = ref('key');
const keyShow = ref(false);
const webhookShow = ref(false);
const keyModalStyle = { width: '560px' };
const webhookModalStyle = { width: '560px' };

// 后台态 db.* 被清空，用本地 ref 承接分页结果；演示态直接读 db。
const backendKeys = ref<ApiKey[]>([]);
const backendWebhooks = ref<Webhook[]>([]);
const backendLogs = ref<OpenApiLog[]>([]);
const keyRows = computed(() => (isBackendMode() ? backendKeys.value : db.apiKeys));
const webhookRows = computed(() => (isBackendMode() ? backendWebhooks.value : db.webhooks));
const logRows = computed(() => (isBackendMode() ? backendLogs.value : db.openApiLogs));

async function loadAll(): Promise<void> {
  if (!isBackendMode()) return;
  const [keys, hooks, logs] = await Promise.allSettled([
    getApiKeyPage({ pageNum: 1, pageSize: 200 }),
    getWebhookPage({ pageNum: 1, pageSize: 200 }),
    getOpenApiLogPage({ pageNum: 1, pageSize: 200 })
  ]);
  backendKeys.value = keys.status === 'fulfilled' ? keys.value.rows.map(mapApiKeyVO) : [];
  backendWebhooks.value = hooks.status === 'fulfilled' ? hooks.value.rows.map(mapWebhookVO) : [];
  backendLogs.value = logs.status === 'fulfilled' ? logs.value.rows.map(mapOpenApiLogVO) : [];
}

onMounted(loadAll);
watch(isBackendMode, loadAll);

const keyStatusTone: Record<string, 'success' | 'default'> = {
  启用: 'success',
  禁用: 'default'
};
const hookStatusTone: Record<string, 'success' | 'default'> = {
  启用: 'success',
  停用: 'default'
};

const keyColumns: DataTableColumns<ApiKey> = [
  {
    title: '应用',
    key: 'appName',
    width: 160,
    render: (r: ApiKey) => `${r.appName} · ${r.keyName}`
  },
  {
    title: 'Key 前缀',
    key: 'keyPrefix',
    width: 180,
    render: (r: ApiKey) => r.keyPrefix
  },
  {
    title: '权限范围',
    key: 'scopes',
    minWidth: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '调用次数',
    key: 'callCount',
    width: 100,
    render: (r: ApiKey) => r.callCount.toLocaleString('zh-CN')
  },
  {
    title: '最近调用',
    key: 'lastUsedAt',
    width: 150,
    render: (r: ApiKey) => r.lastUsedAt ?? '—'
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: (r: ApiKey) => tagCell(r.status, toneFrom(keyStatusTone, r.status))
  }
];

const webhookColumns: DataTableColumns<Webhook> = [
  { title: '名称', key: 'name', width: 180 },
  { title: '推送地址', key: 'url', minWidth: 260, ellipsis: { tooltip: true } },
  { title: '订阅事件', key: 'events', width: 180, ellipsis: { tooltip: true } },
  {
    title: '成功率',
    key: 'successRate',
    width: 96,
    render: (r: Webhook) => `${r.successRate}%`
  },
  {
    title: '最近推送',
    key: 'lastPushAt',
    width: 150,
    render: (r: Webhook) => r.lastPushAt ?? '—'
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: (r: Webhook) => tagCell(r.status, toneFrom(hookStatusTone, r.status))
  }
];

const logStatusTone: Record<string, 'success' | 'warning' | 'error'> = {
  '200': 'success',
  '401': 'warning',
  '403': 'error',
  '500': 'error'
};

const logColumns: DataTableColumns<OpenApiLog> = [
  { title: '时间', key: 'time', width: 168 },
  { title: '应用', key: 'appName', width: 140 },
  {
    title: '方法',
    key: 'method',
    width: 80,
    render: (r: OpenApiLog) => tagCell(r.method, 'info')
  },
  { title: '路径', key: 'path', minWidth: 220, ellipsis: { tooltip: true } },
  {
    title: '状态码',
    key: 'statusCode',
    width: 88,
    render: (r: OpenApiLog) => tagCell(String(r.statusCode), toneFrom(logStatusTone, String(r.statusCode), 'error'))
  },
  { title: '来源 IP', key: 'ip', width: 130 },
  {
    title: '耗时(ms)',
    key: 'costMs',
    width: 96,
    render: (r: OpenApiLog) => r.costMs
  }
];

async function toggleKey(row: ApiKey): Promise<void> {
  const next = row.status === '启用' ? '禁用' : '启用';
  if (next === '禁用') {
    dialog.warning({
      title: '禁用 API Key',
      content: `确认禁用「${row.appName}」？禁用后该 Key 的调用将立即返回 401，且不可恢复，请确认调用方已切换。`,
      positiveText: '确认禁用',
      negativeText: '取消',
      onPositiveClick: () => applyKeyStatus(row, next)
    });
  } else {
    await applyKeyStatus(row, next);
  }
}

async function applyKeyStatus(row: ApiKey, next: '禁用' | '启用'): Promise<void> {
  if (isBackendMode()) {
    try {
      await setApiKeyStatus(row.id, {
        status: next === '启用' ? 'ACTIVE' : 'DISABLED'
      });
      row.status = next;
      message.success(`API Key 已${next}（已同步后台）`);
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  row.status = next;
  message.success(`API Key 已${next}（演示数据仅存于当前会话）`);
}

async function removeKey(row: ApiKey): Promise<void> {
  dialog.warning({
    title: '删除 API Key',
    content: `确认删除「${row.appName}」？删除后调用审计记录仍保留，但 Key 不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (isBackendMode()) {
        try {
          await removeApiKey(row.id);
          message.success('API Key 已删除（已同步后台）');
          await loadAll();
        } catch {
          // 请求层已原样弹出后端错误
        }
        return;
      }
      const idx = db.apiKeys.findIndex(k => k.id === row.id);
      if (idx >= 0) db.apiKeys.splice(idx, 1);
      message.success('API Key 已删除（演示数据仅存于当前会话）');
    }
  });
}

async function toggleWebhook(row: Webhook): Promise<void> {
  const next = row.status === '启用' ? '停用' : '启用';
  if (isBackendMode()) {
    try {
      await setWebhookStatus(row.id, {
        status: next === '启用' ? 'ACTIVE' : 'INACTIVE'
      });
      row.status = next;
      message.success(`Webhook 已${next}（已同步后台）`);
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  row.status = next;
  message.success(`Webhook 已${next}（演示数据仅存于当前会话）`);
}

const keyForm = reactive({ keyName: '', appName: '', scopes: '资产读' });
const webhookForm = reactive({ name: '', url: '', events: '单据生效' });
const WEBHOOK_URL_PLACEHOLDER = 'https://...';

function resetKeyForm(): void {
  Object.assign(keyForm, { keyName: '', appName: '', scopes: '资产读' });
}
function resetWebhookForm(): void {
  Object.assign(webhookForm, { name: '', url: '', events: '单据生效' });
}
// 模板内联赋值（webhookForm.url = $event）会被 Volar 模板类型代码生成标记为
// dotValue 绑定，进而对 reactive 根对象追加 .value 访问（TS2339）。
// 改为具名更新函数，运行时赋值行为与内联表达式完全一致。
function updateWebhookUrl(value: string): void {
  webhookForm.url = value;
}
function updateWebhookEvents(value: unknown): void {
  webhookForm.events = value as string;
}
watch(keyShow, v => {
  if (v) resetKeyForm();
});
watch(webhookShow, v => {
  if (v) resetWebhookForm();
});

async function submitKey(): Promise<void> {
  if (!keyForm.keyName.trim() || !keyForm.appName.trim()) {
    message.warning('Key 名称与应用名称为必填项');
    return;
  }
  const payload: ApiKeySaveDTO = {
    keyName: keyForm.keyName.trim(),
    appName: keyForm.appName.trim(),
    scopes: keyForm.scopes
  };
  if (isBackendMode()) {
    try {
      const vo = await addApiKey(payload);
      message.success(`API Key 已创建，请妥善保存：${vo.apiKey ?? ''}（仅显示一次）`);
      keyShow.value = false;
      await loadAll();
    } catch {
      // 请求层已原样弹出后端错误，表单保持打开
    }
    return;
  }
  db.apiKeys.unshift({
    id: `AK${Date.now()}`,
    keyName: payload.keyName,
    appName: payload.appName,
    keyPrefix: `ak_live_${Math.random().toString(36).slice(2, 6)}****`,
    scopes: payload.scopes,
    status: '启用',
    createdAt: '2026-12-20 10:00',
    callCount: 0
  });
  keyShow.value = false;
  message.success('API Key 已创建（演示数据仅存于当前会话）');
}

async function submitWebhook(): Promise<void> {
  if (!webhookForm.name.trim() || !webhookForm.url.trim()) {
    message.warning('名称与推送地址为必填项');
    return;
  }
  if (!/^https?:\/\//.test(webhookForm.url.trim())) {
    message.warning('推送地址必须以 http:// 或 https:// 开头');
    return;
  }
  const payload: WebhookSaveDTO = {
    name: webhookForm.name.trim(),
    url: webhookForm.url.trim(),
    events: webhookForm.events
  };
  if (isBackendMode()) {
    try {
      await addWebhook(payload);
      message.success('Webhook 已创建（已同步后台）');
      webhookShow.value = false;
      await loadAll();
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  db.webhooks.unshift({
    id: `WH${Date.now()}`,
    name: payload.name,
    url: payload.url,
    events: payload.events,
    status: '启用',
    successRate: 100
  });
  webhookShow.value = false;
  message.success('Webhook 已创建（演示数据仅存于当前会话）');
}

function blocked(): void {
  blockDemoWrite(msg => message.warning(msg));
}
</script>

<template>
  <div class="integration">
    <NTabs v-model:value="activeTab" class="integration-tabs" type="line" size="small">
      <NTab name="key">API Key 管理</NTab>
      <NTab name="webhook">Webhook 订阅</NTab>
      <NTab name="log">集成日志</NTab>
    </NTabs>

    <div v-if="activeTab === 'key'" class="integration-block">
      <div class="integration-bar">
        <span class="integration-hint">对外 REST API 使用 API Key 鉴权；无 Key 或 Key 被禁用均返回 401。</span>
        <NButton v-if="canAdd" size="small" type="primary" @click="keyShow = true">＋ 新建 Key</NButton>
      </div>
      <AsTable
        :rows="keyRows"
        :columns="keyColumns"
        :search-keys="['appName', 'keyName', 'keyPrefix', 'scopes']"
        search-placeholder="搜索应用 / Key / 权限"
        :actions="keyActions"
        :action-labels="{ edit: '状态', view: '删除' }"
        :page-size="10"
        @edit="toggleKey"
        @view="removeKey"
      />
    </div>

    <div v-else-if="activeTab === 'webhook'" class="integration-block">
      <div class="integration-bar">
        <span class="integration-hint">
          事件发生后异步推送到订阅地址；推送失败按指数退避重试，成功率按近 7 日统计。
        </span>
        <NButton v-if="canAdd" size="small" type="primary" @click="webhookShow = true">＋ 新建订阅</NButton>
      </div>
      <AsTable
        :rows="webhookRows"
        :columns="webhookColumns"
        :search-keys="['name', 'url', 'events']"
        search-placeholder="搜索名称 / 地址 / 事件"
        :actions="canEdit ? ['edit'] : []"
        :action-labels="{ edit: '启停' }"
        :page-size="10"
        @edit="toggleWebhook"
      />
    </div>

    <div v-else class="integration-block">
      <div class="integration-bar">
        <span class="integration-hint">记录每一次外部调用的主键、状态码与耗时；401/403 可据此定位越权调用。</span>
        <NButton size="small" @click="blocked">导出日志</NButton>
      </div>
      <AsTable
        :rows="logRows"
        :columns="logColumns"
        :search-keys="['appName', 'path', 'ip']"
        search-placeholder="搜索应用 / 路径 / IP"
        :filters="[
          {
            key: 'statusCode',
            label: '状态码',
            options: [
              { label: '200 成功', value: '200' },
              { label: '401 未授权', value: '401' },
              { label: '403 禁止', value: '403' }
            ]
          }
        ]"
        :actions="[]"
        :page-size="12"
      />
    </div>

    <NModal v-model:show="keyShow" preset="card" title="新建 API Key" :style="keyModalStyle" :mask-closable="false">
      <NForm label-placement="left" label-width="88" size="small">
        <NFormItem label="Key 名称">
          <NInput v-model:value="keyForm.keyName" placeholder="如：财务系统对接" />
        </NFormItem>
        <NFormItem label="应用名称"><NInput v-model:value="keyForm.appName" placeholder="如：金蝶云·财务" /></NFormItem>
        <NFormItem label="权限范围">
          <NSelect
            v-model:value="keyForm.scopes"
            :options="
              ['资产读', '资产写', '单据读', '折旧读'].map(v => ({
                label: v,
                value: v
              }))
            "
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton size="small" @click="keyShow = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitKey">创建</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      v-model:show="webhookShow"
      preset="card"
      title="新建 Webhook 订阅"
      :style="webhookModalStyle"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="88" size="small">
        <NFormItem label="名称"><NInput v-model:value="webhookForm.name" placeholder="如：单据生效推送" /></NFormItem>
        <NFormItem label="推送地址">
          <NInput :value="webhookForm.url" :placeholder="WEBHOOK_URL_PLACEHOLDER" @update:value="updateWebhookUrl" />
        </NFormItem>
        <NFormItem label="订阅事件">
          <NSelect
            :value="webhookForm.events"
            :options="
              ['单据生效', '折旧过账', '预警触发', '资产变更'].map(v => ({
                label: v,
                value: v
              }))
            "
            @update:value="updateWebhookEvents"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton size="small" @click="webhookShow = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitWebhook">创建</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.integration {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.integration-block {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.integration-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.integration-hint {
  font-size: 12px;
  color: var(--text-3);
}
</style>
