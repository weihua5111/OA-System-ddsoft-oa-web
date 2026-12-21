<script setup lang="ts">
// 20261220-chenweihua：资产详情「审计轨迹」（按操作时间倒序，最多 100 条由后端保证）。
// 依赖：asset-detail 审计接口、use-asset-detail formatChanges。被依赖：ledger-detail.vue。
// 约束：列全量写 width；changes 可能是 JSON 字符串或对象，统一格式化展示。
import { h, onBeforeUnmount, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { getAssetDetailAudit } from '@/service/api/asset-detail';
import type { AssetAuditVO } from '@/types/api/asset-detail';
import { demoAudit } from '../../demo/detail';
import { isBackendMode } from '../../demo/source';
import { errorText, formatChanges, textOrDash } from '../../composables/use-asset-detail';

const props = defineProps<{ assetId: string }>();

const rows = ref<AssetAuditVO[]>([]);
const loading = ref(false);
const error = ref('');
let seq = 0;

const ACTION_LABEL: Record<string, string> = {
  CREATE: '新增',
  INSERT: '新增',
  UPDATE: '修改',
  DELETE: '删除',
  REMOVE: '删除'
};

function actionText(action?: string): string {
  if (!action) return '—';
  return ACTION_LABEL[action] ?? action;
}

const columns: DataTableColumns<AssetAuditVO> = [
  {
    title: '操作时间',
    key: 'operationTime',
    width: 160,
    render: (row: AssetAuditVO) => textOrDash(row.operationTime)
  },
  {
    title: '操作人',
    key: 'operatorName',
    width: 110,
    render: (row: AssetAuditVO) => textOrDash(row.operatorName)
  },
  {
    title: '对象表',
    key: 'tableName',
    width: 160,
    render: (row: AssetAuditVO) => textOrDash(row.tableName)
  },
  {
    title: '记录 ID',
    key: 'recordId',
    width: 160,
    render: (row: AssetAuditVO) => textOrDash(row.recordId)
  },
  {
    title: '动作',
    key: 'action',
    width: 110,
    render: (row: AssetAuditVO) => actionText(row.action)
  },
  {
    title: '变更内容',
    key: 'changes',
    width: 320,
    render: (row: AssetAuditVO) => {
      const text = formatChanges(row.changes);
      return h('div', { class: 'audit-changes', title: text }, text);
    }
  }
];

async function load(): Promise<void> {
  if (!isBackendMode()) {
    // 演示态读演示种子，不发任何后端请求
    seq += 1;
    rows.value = demoAudit(props.assetId);
    loading.value = false;
    error.value = '';
    return;
  }
  const id = props.assetId;
  if (!id) {
    rows.value = [];
    error.value = '缺少资产 ID';
    return;
  }
  seq += 1;
  const current = seq;
  loading.value = true;
  error.value = '';
  try {
    const list = await getAssetDetailAudit(id);
    if (current !== seq) return;
    const safeList = Array.isArray(list) ? list : [];
    rows.value = [...safeList].sort((a, b) =>
      String(b.operationTime ?? '').localeCompare(String(a.operationTime ?? ''))
    );
  } catch (e) {
    if (current !== seq) return;
    rows.value = [];
    error.value = errorText(e);
  } finally {
    if (current === seq) loading.value = false;
  }
}

watch([() => props.assetId, () => isBackendMode()], load, { immediate: true });
onBeforeUnmount(() => {
  seq += 1;
});

function rowKey(row: AssetAuditVO): string {
  return row.id || `${row.operationTime ?? ''}-${row.tableName ?? ''}-${row.action ?? ''}`;
}
</script>

<template>
  <div class="audit-panel">
    <div v-if="loading" class="state-box">
      <NSpin size="small" />
      <span>正在加载审计轨迹…</span>
    </div>

    <div v-else-if="error" class="state-box">
      <NAlert type="error" :bordered="false">{{ error || '请求失败，请稍后重试' }}</NAlert>
      <NButton size="small" type="primary" @click="load">重试</NButton>
    </div>

    <NDataTable
      v-else-if="rows.length"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :row-key="rowKey"
      :scroll-x="1020"
    />

    <NEmpty v-else description="暂无审计记录" size="small" />
  </div>
</template>

<style scoped>
.audit-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.state-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-start;
  padding: 12px 0;
  font-size: 13px;
  color: var(--text-2);
}

.audit-panel :deep(.audit-changes) {
  max-width: 300px;
  overflow: hidden;
  font-size: 12px;
  color: var(--text-2);
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
