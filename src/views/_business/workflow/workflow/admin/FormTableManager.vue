<script setup lang="ts">
/**
 * 20260723-新增：表单物理业务表管理页面（管理员）
 *
 * 列出 fe_frm_<formKey>_<version> 物理业务表，查看 schema、数据条数；
 * 支持手动触发迁移（act_ru_variable / act_hi_varinst / fe_wf_instance_draft → 物理业务表）。
 */
import { ref, onMounted, h } from 'vue';
import { NCard, NButton, NSpace, NDataTable, NTag, NEmpty, NSpin, NStatistic, NGrid, NGi, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';


;;;
import {
  fetchListPhysicalTables,
  fetchMigrationStatus,
  fetchMigrateNow,
  type PhysicalTableInfo,
  type MigrationStatus
} from '@/service/api/workflow';

defineOptions({ name: 'WorkflowFormTableManager' });

const message = useMessage();
const loading = ref(false);
const tables = ref<PhysicalTableInfo[]>([]);
const status = ref<MigrationStatus | null>(null);

const columns: DataTableColumns<PhysicalTableInfo> = [
  { title: 'ID', key: 'id', width: 60 },
  { title: '表单 Key', key: 'formKey', width: 160 },
  { title: '版本', key: 'formVersion', width: 80 },
  { title: '物理表名', key: 'tableName', width: 240 },
  { title: '中文名', key: 'tableComment', ellipsis: { tooltip: true } },
  { title: '状态', key: 'activated', width: 90, render: (row) => {
    return h(NTag, { type: row.activated === 1 ? 'success' : 'default', size: 'small' }, () =>
      row.activated === 1 ? '已激活' : '未激活');
  }},
  { title: '记录数', key: 'recordCount', width: 100 },
  { title: '实际存在', key: 'actuallyExists', width: 100, render: (row) => {
    return h(NTag, { type: row.actuallyExists ? 'success' : 'error', size: 'small' }, () =>
      row.actuallyExists ? '是' : '否');
  }},
  { title: '创建时间', key: 'createdTime', width: 170 },
];

async function loadAll() {
  loading.value = true;
  try {
    // 前端 request 工具已剥 R 包装，直接得到 inner data
    const [tblList, st] = await Promise.all([
      fetchListPhysicalTables(),
      fetchMigrationStatus()
    ]);
    tables.value = Array.isArray(tblList) ? tblList : [];
    status.value = st || null;
  } catch (e: any) {
    message.error('加载失败: ' + (e?.message || e));
  } finally {
    loading.value = false;
  }
}

async function doMigrate() {
  loading.value = true;
  try {
    const res = await fetchMigrateNow();
    if (res && (res.migratedDrafts !== undefined || res.migratedVars !== undefined)) {
      message.success('迁移完成: 草稿 ' + (res.migratedDrafts || 0) + ' 条, Flowable 变量 ' + (res.migratedVars || 0) + ' 条');
      await loadAll();
    } else {
      message.error('迁移响应异常');
    }
  } catch (e: any) {
    message.error('迁移异常: ' + (e?.message || e));
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadAll();
});
</script>

<template>
  <div class="form-table-manager">
    <NCard title="表单物理业务表管理（fe_frm_*）" size="small">
      <template #header-extra>
        <NSpace>
          <NButton @click="loadAll" :loading="loading" size="small">刷新</NButton>
          <NButton type="primary" @click="doMigrate" :loading="loading" size="small">
            手动迁移
          </NButton>
        </NSpace>
      </template>

      <!-- 迁移状态统计 -->
      <NGrid x-gap="12" y-gap="12" cols="6" responsive="screen" :collapsed="false">
        <NGi>
          <NStatistic label="物理表数" :value="status?.totalPhysicalTables || 0" />
        </NGi>
        <NGi>
          <NStatistic label="迁移草稿数" :value="status?.migratedDrafts || 0" />
        </NGi>
        <NGi>
          <NStatistic label="迁移 RU 变量" :value="status?.migratedRuVars || 0" />
        </NGi>
        <NGi>
          <NStatistic label="迁移 HI 变量" :value="status?.migratedHiVars || 0" />
        </NGi>
        <NGi>
          <NStatistic label="迁移失败" :value="status?.failedCount || 0" />
        </NGi>
        <NGi>
          <NStatistic label="迁移日志总数" :value="status?.totalMigrationLogs || 0" />
        </NGi>
      </NGrid>
    </NCard>

    <NCard title="物理表列表" size="small" class="mt-12px">
      <NSpin :show="loading">
        <NDataTable
          v-if="tables.length > 0"
          :columns="columns"
          :data="tables"
          :pagination="{ pageSize: 20 }"
          :bordered="false"
          size="small"
        />
        <NEmpty v-else description="暂无物理表" />
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.form-table-manager {
  padding: 16px;
}
.mt-12px {
  margin-top: 12px;
}
</style>