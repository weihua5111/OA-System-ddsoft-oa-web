<script setup lang="ts">
/**
 * 20260723-新增：表单物理业务表管理页面（管理员）
 *
 * 列出 fe_frm_<formKey>_<version> 物理业务表，查看 schema、数据条数；
 * 支持手动触发迁移（act_ru_variable / act_hi_varinst / fe_wf_instance_draft → 物理业务表）。
 */
import { h, onMounted, ref } from 'vue';
import { NButton, NCard, NDataTable, NEmpty, NGi, NGrid, NSpace, NSpin, NStatistic, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchListPhysicalTables,
  fetchMigrateNow,
  fetchMigrationStatus
} from '@/service/api/workflow';
import type { MigrationStatus, PhysicalTableInfo } from '@/service/api/workflow/types';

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
  {
    title: '状态',
    key: 'activated',
    width: 90,
    render: row => {
      return h(NTag, { type: row.activated === 1 ? 'success' : 'default', size: 'small' }, () =>
        row.activated === 1 ? '已激活' : '未激活'
      );
    }
  },
  { title: '记录数', key: 'recordCount', width: 100 },
  {
    title: '实际存在',
    key: 'actuallyExists',
    width: 100,
    render: row => {
      return h(NTag, { type: row.actuallyExists ? 'success' : 'error', size: 'small' }, () =>
        row.actuallyExists ? '是' : '否'
      );
    }
  },
  { title: '创建时间', key: 'createdTime', width: 170 }
];

async function loadAll() {
  loading.value = true;
  try {
    // flat request 返回 { data, error, response }，data 已由 transform 剥 R 包装
    const [tblRes, stRes] = await Promise.all([fetchListPhysicalTables(), fetchMigrationStatus()]);
    const tblList = tblRes.data;
    tables.value = Array.isArray(tblList) ? tblList : [];
    status.value = stRes.data ?? null;
  } catch (e: any) {
    message.error(`加载失败: ${e?.message || e}`);
  } finally {
    loading.value = false;
  }
}

async function doMigrate() {
  loading.value = true;
  try {
    const res = await fetchMigrateNow();
    const migrate = res.data;
    if (migrate && (migrate.migratedDrafts !== undefined || migrate.migratedVars !== undefined)) {
      message.success(`迁移完成: 草稿 ${migrate.migratedDrafts || 0} 条, Flowable 变量 ${migrate.migratedVars || 0} 条`);
      await loadAll();
    } else {
      message.error('迁移响应异常');
    }
  } catch (e: any) {
    message.error(`迁移异常: ${e?.message || e}`);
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
          <NButton :loading="loading" size="small" @click="loadAll">刷新</NButton>
          <NButton type="primary" :loading="loading" size="small" @click="doMigrate">手动迁移</NButton>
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
