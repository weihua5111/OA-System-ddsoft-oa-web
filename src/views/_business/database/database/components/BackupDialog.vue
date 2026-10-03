<script setup lang="ts">
/**
 * 备份/转存弹框（Navicat 风格）
 * 支持：在线备份、转存 SQL、恢复
 */
import { computed, h, onMounted, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NDataTable,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchBackupList,
  fetchCreateBackup,
  fetchDeleteBackup,
  fetchDownloadBackup,
  fetchDumpDatabase,
  fetchRestoreBackup
} from '@/service/api/database';
import type { BackupTask } from '@/service/api/database';

interface Props {
  visible: boolean;
  connectionId: string | null;
  databaseName?: string;
}

const props = withDefaults(defineProps<Props>(), { databaseName: '' });
const emit = defineEmits<{ (e: 'update:visible', v: boolean): void }>();

const message = useMessage();
const activeTab = ref('create');
const creating = ref(false);
const dumping = ref(false);
const loading = ref(false);

/** 创建备份表单 */
const backupForm = reactive({
  backupName: '',
  backupType: 'FULL' as 'FULL' | 'STRUCTURE' | 'DATA',
  tables: [] as string[]
});

/** 转存表单 */
const dumpForm = reactive({
  includeStructure: true,
  includeData: true,
  includeRoutines: true,
  includeTriggers: true
});

/** 备份列表 */
const backupList = ref<BackupTask[]>([]);

const backupTypeOptions = [
  { label: '完整备份（结构+数据）', value: 'FULL' },
  { label: '仅结构', value: 'STRUCTURE' },
  { label: '仅数据', value: 'DATA' }
];

const backupColumns: DataTableColumns<BackupTask> = [
  { title: '备份名', key: 'backupName', ellipsis: { tooltip: true } },
  {
    title: '类型',
    key: 'backupType',
    width: 100,
    render: r => {
      const map: Record<string, string> = { FULL: '完整', STRUCTURE: '结构', DATA: '数据' };
      return h(NTag, { size: 'small', type: 'info' }, { default: () => map[r.backupType || 'FULL'] });
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: r => {
      const map: Record<string, { type: string; label: string }> = {
        PENDING: { type: 'default', label: '等待' },
        RUNNING: { type: 'warning', label: '进行中' },
        SUCCESS: { type: 'success', label: '成功' },
        FAILED: { type: 'error', label: '失败' }
      };
      const s = map[r.status || 'PENDING'];
      return h(NTag, { size: 'small', type: s.type as any }, { default: () => s.label });
    }
  },
  {
    title: '大小',
    key: 'fileSize',
    width: 100,
    render: r => (r.fileSize ? `${(r.fileSize / 1024 / 1024).toFixed(2)} MB` : '-')
  },
  {
    title: '开始时间',
    key: 'startTime',
    width: 160
  },
  {
    title: '操作',
    key: 'op',
    width: 220,
    fixed: 'right',
    render: r =>
      h(
        NSpace,
        { size: 4 },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                type: 'primary',
                onClick: () => handleDownload(r)
              },
              { default: () => '下载' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleRestore(r)
              },
              {
                trigger: () => h(NButton, { size: 'tiny' }, { default: () => '恢复' }),
                default: () => '确定要恢复该备份吗？将覆盖当前数据库！'
              }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(r)
              },
              {
                trigger: () => h(NButton, { size: 'tiny', type: 'error' }, { default: () => '删除' }),
                default: () => '确定删除该备份？'
              }
            )
          ]
        }
      )
  }
];

/** 加载备份列表 */
async function loadBackups() {
  if (!props.connectionId) return;
  loading.value = true;
  try {
    const list = await fetchBackupList({ connectionId: props.connectionId, databaseName: props.databaseName });
    backupList.value = list || [];
  } catch {
    // 静默
  } finally {
    loading.value = false;
  }
}

/** 创建备份 */
async function handleCreateBackup() {
  if (!props.connectionId || !props.databaseName) {
    message.warning('请先选择数据库连接和数据库');
    return;
  }
  creating.value = true;
  try {
    await fetchCreateBackup({
      connectionId: props.connectionId,
      databaseName: props.databaseName,
      backupName: backupForm.backupName || `backup_${Date.now()}`,
      backupType: backupForm.backupType
    });
    message.success('备份任务已创建');
    activeTab.value = 'list';
    loadBackups();
  } catch {
    message.error('创建备份失败');
  } finally {
    creating.value = false;
  }
}

/** 转存数据库 */
async function handleDump() {
  if (!props.connectionId || !props.databaseName) {
    message.warning('请先选择数据库连接和数据库');
    return;
  }
  dumping.value = true;
  try {
    const blob = await fetchDumpDatabase({
      connectionId: props.connectionId,
      databaseName: props.databaseName,
      ...dumpForm
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${props.databaseName}_dump_${Date.now()}.sql`;
    a.click();
    URL.revokeObjectURL(url);
    message.success('转存完成');
  } catch {
    message.error('转存失败');
  } finally {
    dumping.value = false;
  }
}

/** 下载备份 */
async function handleDownload(record: BackupTask) {
  if (!record.id) return;
  try {
    const blob = await fetchDownloadBackup(record.id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = record.backupName || `backup_${record.id}.sql`;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    message.error('下载失败');
  }
}

/** 恢复备份 */
async function handleRestore(record: BackupTask) {
  if (!record.id) return;
  try {
    await fetchRestoreBackup({ backupId: record.id });
    message.success('恢复成功');
  } catch {
    message.error('恢复失败');
  }
}

/** 删除备份 */
async function handleDelete(record: BackupTask) {
  if (!record.id) return;
  try {
    await fetchDeleteBackup(record.id);
    message.success('已删除');
    loadBackups();
  } catch {
    message.error('删除失败');
  }
}

watch(
  () => props.visible,
  v => {
    if (v) loadBackups();
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="备份 / 转存"
    style="width: 1000px; max-width: 95vw"
    @update:show="(v: boolean) => emit('update:visible', v)"
  >
    <NTabs v-model:value="activeTab" type="line">
      <!-- 在线备份 -->
      <NTabPane name="create" tab="在线备份">
        <NSpace vertical size="medium">
          <div class="info-bar">
            <NTag :bordered="false" type="info">当前数据库: {{ databaseName || '请选择' }}</NTag>
          </div>
          <NSpace align="center">
            <span>备份名称：</span>
            <NInput v-model:value="backupForm.backupName" placeholder="自动生成（可选）" style="width: 240px" />
            <span>备份类型：</span>
            <NSelect v-model:value="backupForm.backupType" :options="backupTypeOptions" style="width: 220px" />
          </NSpace>
          <NSpace>
            <NButton type="primary" :loading="creating" :disabled="!databaseName" @click="handleCreateBackup">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-backup" /></NIcon>
              </template>
              立即备份
            </NButton>
            <NTag :bordered="false" type="warning">提示：备份文件存储于服务器，备份完成后可下载</NTag>
          </NSpace>
        </NSpace>
      </NTabPane>

      <!-- 转存 -->
      <NTabPane name="dump" tab="数据库转存">
        <NSpace vertical size="medium">
          <div class="info-bar">
            <NTag :bordered="false" type="info">将导出 {{ databaseName || '请选择' }} 的完整 DDL + DML</NTag>
          </div>
          <NSpace>
            <NCheckbox v-model:checked="dumpForm.includeStructure">包含结构（建表语句）</NCheckbox>
            <NCheckbox v-model:checked="dumpForm.includeData">包含数据（INSERT）</NCheckbox>
            <NCheckbox v-model:checked="dumpForm.includeRoutines">包含函数/存储过程</NCheckbox>
            <NCheckbox v-model:checked="dumpForm.includeTriggers">包含触发器</NCheckbox>
          </NSpace>
          <NSpace>
            <NButton type="primary" :loading="dumping" :disabled="!databaseName" @click="handleDump">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-download" /></NIcon>
              </template>
              下载 .sql 文件
            </NButton>
          </NSpace>
        </NSpace>
      </NTabPane>

      <!-- 备份列表 -->
      <NTabPane name="list" tab="备份列表">
        <NSpace vertical>
          <NSpace>
            <NButton size="small" @click="loadBackups">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-refresh" /></NIcon>
              </template>
              刷新
            </NButton>
          </NSpace>
          <NSpin :show="loading">
            <NDataTable :columns="backupColumns" :data="backupList" :bordered="true" size="small" :max-height="400" />
            <div v-if="!loading && !backupList.length" class="empty-tip">暂无备份记录</div>
          </NSpin>
        </NSpace>
      </NTabPane>
    </NTabs>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:visible', false)">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.info-bar {
  padding: 4px 0;
}
.empty-tip {
  text-align: center;
  color: #999;
  padding: 24px 0;
}
</style>
