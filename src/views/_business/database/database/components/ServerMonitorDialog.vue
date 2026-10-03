<script setup lang="ts">
/**
 * 服务器监控（Navicat 风格）
 * - 数据库状态
 * - 变量
 * - 进程（可终止）
 * - 数据库管理
 */
import { computed, h, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NProgress,
  NSelect,
  NSpace,
  NSpin,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchCreateDatabase,
  fetchDatabaseList,
  fetchDropDatabase,
  fetchKillProcess,
  fetchServerProcesses,
  fetchServerStatus,
  fetchServerVariables
} from '@/service/api/database';
import type { ServerProcess, ServerStatus, ServerVariable } from '@/service/api/database';

interface Props {
  visible: boolean;
  connectionId: string | null;
}
const props = defineProps<Props>();
const emit = defineEmits<{ (e: 'update:visible', v: boolean): void }>();

const message = useMessage();
const activeTab = ref('status');
const loading = ref(false);
const status = ref<ServerStatus | null>(null);
const variables = ref<ServerVariable[]>([]);
const processes = ref<ServerProcess[]>([]);
const databases = ref<string[]>([]);

const varSearch = ref('');
const filteredVars = computed(() => {
  if (!varSearch.value) return variables.value;
  const kw = varSearch.value.toLowerCase();
  return variables.value.filter(v => (v.name || '').toLowerCase().includes(kw));
});

const procColumns: DataTableColumns<ServerProcess> = [
  { title: 'ID', key: 'id', width: 60 },
  { title: '用户', key: 'user', width: 100 },
  { title: '主机', key: 'host', width: 140, ellipsis: { tooltip: true } },
  { title: '数据库', key: 'database', width: 120 },
  { title: '命令', key: 'command', width: 100 },
  { title: '时间(s)', key: 'time', width: 80, align: 'right' },
  {
    title: '状态',
    key: 'state',
    width: 100,
    render: r => h(NTag, { size: 'small', type: 'info', bordered: false }, () => r.state || '-')
  },
  { title: 'SQL', key: 'info', ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'op',
    width: 80,
    fixed: 'right',
    render: r =>
      h(
        NPopconfirm,
        {
          onPositiveClick: () => handleKill(r)
        },
        {
          trigger: () => h(NButton, { size: 'tiny', type: 'error' }, () => '终止'),
          default: () => `确定终止进程 ${r.id}？`
        }
      )
  }
];

const varColumns: DataTableColumns<ServerVariable> = [
  { title: '变量名', key: 'name', width: 280, ellipsis: { tooltip: true } },
  { title: '当前值', key: 'value', ellipsis: { tooltip: true } },
  {
    title: '作用域',
    key: 'scope',
    width: 100,
    render: r => (r.scope ? h(NTag, { size: 'small', type: 'info' }, () => r.scope) : '-')
  }
];

async function loadStatus() {
  if (!props.connectionId) return;
  loading.value = true;
  try {
    status.value = await fetchServerStatus({ connectionId: props.connectionId });
  } catch {
    status.value = null;
  } finally {
    loading.value = false;
  }
}

async function loadVariables() {
  if (!props.connectionId) return;
  try {
    variables.value = await fetchServerVariables({ connectionId: props.connectionId });
  } catch {
    variables.value = [];
  }
}

async function loadProcesses() {
  if (!props.connectionId) return;
  try {
    processes.value = await fetchServerProcesses({ connectionId: props.connectionId });
  } catch {
    processes.value = [];
  }
}

async function loadDatabases() {
  if (!props.connectionId) return;
  try {
    databases.value = await fetchDatabaseList({ connectionId: props.connectionId });
  } catch {
    databases.value = [];
  }
}

async function handleKill(p: ServerProcess) {
  if (!props.connectionId || !p.id) return;
  try {
    await fetchKillProcess({ connectionId: props.connectionId, processId: p.id });
    message.success('已终止');
    loadProcesses();
  } catch {
    message.error('终止失败');
  }
}

const newDbName = ref('');
const newDbCharset = ref('utf8mb4');
async function handleCreateDb() {
  if (!props.connectionId || !newDbName.value) {
    message.warning('请输入数据库名');
    return;
  }
  try {
    await fetchCreateDatabase({
      connectionId: props.connectionId,
      databaseName: newDbName.value,
      charset: newDbCharset.value
    });
    message.success('创建成功');
    newDbName.value = '';
    loadDatabases();
  } catch {
    message.error('创建失败');
  }
}

async function handleDropDb(name: string) {
  if (!props.connectionId) return;
  try {
    await fetchDropDatabase({ connectionId: props.connectionId, databaseName: name });
    message.success('已删除');
    loadDatabases();
  } catch {
    message.error('删除失败');
  }
}

function handleRefresh() {
  if (activeTab.value === 'status') loadStatus();
  else if (activeTab.value === 'variables') loadVariables();
  else if (activeTab.value === 'processes') loadProcesses();
  else if (activeTab.value === 'databases') loadDatabases();
}

watch(
  () => props.visible,
  v => {
    if (v) {
      loadStatus();
      loadVariables();
      loadProcesses();
      loadDatabases();
    }
  }
);

/** 运行时长格式化 */
function formatUptime(seconds?: number): string {
  if (!seconds) return '-';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${d}天 ${h}时 ${m}分`;
}

/** 字节格式化 */
function formatBytes(bytes?: number): string {
  if (!bytes) return '-';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(2)} ${units[i]}`;
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="服务器监控"
    style="width: 1100px; max-width: 95vw; height: 80vh"
    :segmented="{ content: 'soft', footer: 'soft' }"
    @update:show="(v: boolean) => emit('update:visible', v)"
  >
    <NTabs v-model:value="activeTab" type="line" @update:value="handleRefresh">
      <!-- 状态 -->
      <NTabPane name="status" tab="状态">
        <NSpin :show="loading">
          <NGrid v-if="status" :cols="3" :x-gap="12" :y-gap="12">
            <NGi>
              <NCard size="small" hoverable>
                <NStatistic label="版本">
                  <span class="text-12px">{{ status.version || '-' }}</span>
                </NStatistic>
              </NCard>
            </NGi>
            <NGi>
              <NCard size="small" hoverable>
                <NStatistic label="运行时长" :value="formatUptime(status.uptime)" />
              </NCard>
            </NGi>
            <NGi>
              <NCard size="small" hoverable>
                <NStatistic label="活跃线程" :value="status.threads || 0" />
              </NCard>
            </NGi>
            <NGi>
              <NCard size="small" hoverable>
                <NStatistic label="最大连接" :value="status.maxConnections || 0" />
              </NCard>
            </NGi>
            <NGi :span="2">
              <NCard size="small" hoverable>
                <NStatistic label="数据目录">
                  <span class="text-12px font-mono">{{ status.dataDir || '-' }}</span>
                </NStatistic>
              </NCard>
            </NGi>
          </NGrid>
          <NEmpty v-else-if="!loading" description="加载失败，请检查后端接口 /database/monitor/status" />
        </NSpin>
      </NTabPane>

      <!-- 变量 -->
      <NTabPane name="variables" tab="服务器变量">
        <NSpace vertical>
          <NSpace align="center">
            <NInput v-model:value="varSearch" placeholder="搜索变量..." clearable style="width: 240px" />
            <NButton @click="loadVariables">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-refresh" /></NIcon>
              </template>
              刷新
            </NButton>
          </NSpace>
          <NDataTable :columns="varColumns" :data="filteredVars" :bordered="true" size="small" :max-height="500" />
        </NSpace>
      </NTabPane>

      <!-- 进程 -->
      <NTabPane name="processes" tab="进程列表">
        <NSpace vertical>
          <NSpace>
            <NButton type="primary" @click="loadProcesses">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-refresh" /></NIcon>
              </template>
              刷新
            </NButton>
            <NTag :bordered="false" type="info">共 {{ processes.length }} 个进程</NTag>
          </NSpace>
          <NDataTable
            :columns="procColumns"
            :data="processes"
            :bordered="true"
            size="small"
            :max-height="500"
            :scroll-x="1100"
          />
        </NSpace>
      </NTabPane>

      <!-- 数据库 -->
      <NTabPane name="databases" tab="数据库管理">
        <NSpace vertical>
          <NCard size="small" hoverable>
            <NSpace align="center">
              <span>新建数据库：</span>
              <NInput v-model:value="newDbName" placeholder="数据库名" style="width: 200px" />
              <span>字符集：</span>
              <NSelect
                v-model:value="newDbCharset"
                :options="[
                  { label: 'utf8mb4', value: 'utf8mb4' },
                  { label: 'utf8', value: 'utf8' },
                  { label: 'gbk', value: 'gbk' },
                  { label: 'latin1', value: 'latin1' }
                ]"
                style="width: 140px"
              />
              <NButton type="primary" @click="handleCreateDb">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-add" /></NIcon>
                </template>
                创建
              </NButton>
            </NSpace>
          </NCard>

          <NCard size="small" hoverable title="数据库列表">
            <NSpin :show="loading">
              <NDataTable
                :columns="[
                  { title: '序号', key: 'index', width: 60, render: (_r, i) => i + 1 },
                  { title: '数据库名', key: 'name' },
                  {
                    title: '操作',
                    key: 'op',
                    width: 100,
                    render: (r: any) =>
                      h(
                        NPopconfirm,
                        {
                          onPositiveClick: () => handleDropDb(r.name)
                        },
                        {
                          trigger: () => h(NButton, { size: 'tiny', type: 'error' }, () => '删除'),
                          default: () => `确定删除数据库 ${r.name}？此操作不可恢复！`
                        }
                      )
                  }
                ]"
                :data="databases.map(d => ({ name: d }))"
                :bordered="true"
                size="small"
              />
              <NEmpty v-if="!databases.length && !loading" description="暂无数据库" />
            </NSpin>
          </NCard>
        </NSpace>
      </NTabPane>
    </NTabs>
  </NModal>
</template>

<style scoped>
.text-12px {
  font-size: 12px;
}
.font-mono {
  font-family: 'Monaco', 'Menlo', 'Courier New', monospace;
}
</style>
