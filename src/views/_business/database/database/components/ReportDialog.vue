<script setup lang="ts">
/**
 * 数据报表（Navicat 风格）
 * - 报表列表
 * - 编写 SQL → 选择图表类型 → 实时预览
 * - 保存报表
 */
import { computed, h, nextTick, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NInput,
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
  fetchDeleteReport,
  fetchPreviewReport,
  fetchReportList,
  fetchSaveReport,
  fetchUpdateReport
} from '@/service/api/database';
import type { Report, SqlResultData } from '@/service/api/database';

interface Props {
  visible: boolean;
  connectionId: string | null;
}
const props = defineProps<Props>();
const emit = defineEmits<{ (e: 'update:visible', v: boolean): void }>();

const message = useMessage();
const activeTab = ref('list');
const reportList = ref<Report[]>([]);
const loading = ref(false);

/** 编辑器 */
const formData = reactive<Partial<Report>>({
  id: undefined,
  name: '',
  description: '',
  sql: "SELECT 1 AS id, 'A' AS category, 100 AS value UNION ALL SELECT 2, 'B', 200 UNION ALL SELECT 3, 'C', 150",
  chartType: 'bar',
  category: ''
});
const previewData = ref<SqlResultData | null>(null);
const previewing = ref(false);

const chartTypeOptions = [
  { label: '表格', value: 'table' },
  { label: '柱状图', value: 'bar' },
  { label: '折线图', value: 'line' },
  { label: '饼图', value: 'pie' },
  { label: '面积图', value: 'area' },
  { label: '散点图', value: 'scatter' }
];

const reportColumns: DataTableColumns<Report> = [
  { title: '名称', key: 'name', ellipsis: { tooltip: true } },
  {
    title: '类型',
    key: 'chartType',
    width: 80,
    render: r => {
      const map: Record<string, string> = {
        table: '表格',
        bar: '柱状图',
        line: '折线图',
        pie: '饼图',
        area: '面积图',
        scatter: '散点图'
      };
      return h(NTag, { size: 'small', type: 'info' }, { default: () => map[r.chartType || 'table'] });
    }
  },
  { title: '分类', key: 'category', width: 120 },
  { title: '创建时间', key: 'createTime', width: 160 },
  {
    title: '操作',
    key: 'op',
    width: 200,
    render: r =>
      h(
        NSpace,
        { size: 4 },
        {
          default: () => [
            h(NButton, { size: 'tiny', onClick: () => handleEdit(r) }, { default: () => '编辑' }),
            h(NButton, { size: 'tiny', type: 'error', onClick: () => handleDelete(r) }, { default: () => '删除' })
          ]
        }
      )
  }
];

async function loadReports() {
  loading.value = true;
  try {
    const list = await fetchReportList();
    reportList.value = list || [];
  } catch {
  } finally {
    loading.value = false;
  }
}

function handleEdit(r: Report) {
  Object.assign(formData, r);
  activeTab.value = 'edit';
}

async function handleDelete(r: Report) {
  if (!r.id) return;
  try {
    await fetchDeleteReport(r.id);
    message.success('已删除');
    loadReports();
  } catch {
    message.error('删除失败');
  }
}

async function handlePreview() {
  if (!props.connectionId) {
    message.warning('请先选择数据库连接');
    return;
  }
  if (!formData.sql?.trim()) {
    message.warning('请输入 SQL');
    return;
  }
  previewing.value = true;
  try {
    const data = await fetchPreviewReport({
      connectionId: props.connectionId,
      sql: formData.sql,
      maxRows: 1000
    });
    previewData.value = data;
    message.success('预览成功');
  } catch {
    previewData.value = null;
    message.error('预览失败');
  } finally {
    previewing.value = false;
  }
}

async function handleSave() {
  if (!formData.name) {
    message.warning('请输入报表名称');
    return;
  }
  try {
    if (formData.id) {
      await fetchUpdateReport(formData.id, formData);
    } else {
      await fetchSaveReport(formData as Report);
    }
    message.success('保存成功');
    activeTab.value = 'list';
    loadReports();
  } catch {
    message.error('保存失败');
  }
}

function newReport() {
  Object.assign(formData, {
    id: undefined,
    name: '',
    description: '',
    sql: '',
    chartType: 'table',
    category: ''
  });
  previewData.value = null;
  activeTab.value = 'edit';
}

watch(
  () => props.visible,
  v => {
    if (v) loadReports();
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="数据报表"
    style="width: 1200px; max-width: 95vw; height: 80vh"
    :segmented="{ content: 'soft', footer: 'soft' }"
    @update:show="(v: boolean) => emit('update:visible', v)"
  >
    <NTabs v-model:value="activeTab" type="line">
      <!-- 列表 -->
      <NTabPane name="list" tab="报表列表">
        <NSpace vertical>
          <NSpace>
            <NButton type="primary" @click="newReport">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-add" /></NIcon>
              </template>
              新建报表
            </NButton>
            <NButton @click="loadReports">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-refresh" /></NIcon>
              </template>
              刷新
            </NButton>
          </NSpace>
          <NDataTable :columns="reportColumns" :data="reportList" :bordered="true" size="small" :max-height="500" />
        </NSpace>
      </NTabPane>

      <!-- 编辑 -->
      <NTabPane name="edit" tab="编辑报表">
        <NSpace vertical>
          <NSpace align="center" wrap>
            <span>名称：</span>
            <NInput v-model:value="formData.name" placeholder="报表名称" style="width: 200px" />
            <span>分类：</span>
            <NInput v-model:value="formData.category" placeholder="如：业务/系统" style="width: 160px" />
            <span>图表：</span>
            <NSelect v-model:value="formData.chartType" :options="chartTypeOptions" style="width: 120px" />
            <NButton type="primary" :loading="previewing" @click="handlePreview">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-play-arrow" /></NIcon>
              </template>
              预览
            </NButton>
            <NButton @click="handleSave">保存</NButton>
          </NSpace>
          <NInput v-model:value="formData.description" placeholder="报表描述（可选）" />
          <NInput
            v-model:value="formData.sql"
            type="textarea"
            :rows="6"
            placeholder="输入 SQL 查询语句"
            style="font-family: 'Monaco', 'Menlo', 'Courier New', monospace"
          />
          <div v-if="previewData" class="preview-area">
            <h4>预览结果 ({{ previewData.rows?.length || 0 }} 行)</h4>
            <NDataTable
              :columns="(previewData.columns || []).map(c => ({ title: c.name, key: c.name }))"
              :data="
                (previewData.rows || []).map(r => {
                  const o: Record<string, any> = {};
                  (previewData.columns || []).forEach(c => {
                    o[c.name || ''] = r[c.name || ''];
                  });
                  return o;
                })
              "
              :max-height="350"
              :bordered="true"
              size="small"
            />
            <div v-if="formData.chartType !== 'table'" class="chart-placeholder">
              <NIcon size="48" aria-hidden="true"><i class="i-material-symbols-bar-chart" /></NIcon>
              <p>图表类型：{{ chartTypeOptions.find(o => o.value === formData.chartType)?.label }}</p>
              <p class="hint">（需安装图表库 ECharts 等；当前以表格展示数据）</p>
            </div>
          </div>
        </NSpace>
      </NTabPane>
    </NTabs>
  </NModal>
</template>

<style scoped>
.preview-area {
  margin-top: 12px;
}
.preview-area h4 {
  margin: 8px 0;
  font-size: 14px;
}
.chart-placeholder {
  text-align: center;
  padding: 40px 0;
  color: #999;
}
.chart-placeholder p {
  margin: 4px 0;
}
.chart-placeholder .hint {
  font-size: 12px;
  color: #bbb;
}
</style>
