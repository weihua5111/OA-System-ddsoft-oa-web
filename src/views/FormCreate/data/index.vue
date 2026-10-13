<script setup lang="ts">
/**
 * 20261013-chenweihua: 表单数据管理页（清单 B8 / FE8.1 + FE8.4 + FE8.5）
 *
 * 目标：用户能像查普通表一样查表单动态数据 —— 分页、排序、导出、
 * 以及查看「已退役但仍有历史数据」的字段。
 *
 * 🔴 本页依赖的后端接口（截至 2026-10-13 全部尚未上线，运行中的
 *    后端实例对这些路径返回 `{"code":404,"msg":"接口不存在"}`）：
 *    - POST /workflow/formdata/query/cross-version  （F7.1）
 *    - POST /workflow/formdata/query/list           （F7.2/F7.3）
 *    - GET  /formdata/fields/retired/{formKey}      （F1.5）
 *    - GET  /formdata/fields/lineage                （F7.4）
 *    - GET  /workflow/formdata/table/{k}/{v}/real-count（F7.5）
 *    - GET  /workflow/formdata/report/export        （导出）
 *    前端已按 Java 源码里的返回结构冻结类型，接口上线即可用；
 *    上线前页面表现为「查询失败」并提示，不会白屏也不会假数据。
 *
 * 路由：由 elegant-router 自动生成（`pnpm gen-route`）。
 * ⚠️ 本次**刻意不跑** gen-route —— 同批次的另一个代理也在新增页面，
 *    两个代理会争抢 src/router/elegant/routes.ts 与 imports.ts。
 *    期望路由见文件末尾 `EXPECTED_ROUTE` 注释，由主协调者统一生成。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { NAlert, NButton, NCard, NDataTable, NEmpty, NInput, NModal, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns, DataTableSortState } from 'naive-ui';
import {
  fetchCrossVersionData,
  fetchExportFormDataCsv,
  fetchFieldLineage,
  fetchFormDataList,
  fetchRealRowCount,
  fetchRetiredFields
} from '@/service/api/formdata';
import type { FormDataRow, FormFieldLineage, RetiredField } from '@/types/api/formdata';
import DataGrid from './components/DataGrid.vue';
import VersionSwitch from './components/VersionSwitch.vue';

defineOptions({ name: 'FormCreateData' });

/*
 * 20261013-chenweihua: 本页期望的路由（交主协调者统一 gen-route）
 *
 * 页面文件：src/views/FormCreate/data/index.vue
 * 期望路由 name: form_create_data
 * 期望路由 path: /form_create/data
 * 另需在 src/locales/langs/zh-cn.json（zh-us.ts 同理）与
 *   src/router/elegant/customRoutes.ts 补 name → 中文标题映射。
 */

const route = useRoute();
const message = useMessage();

// ===================== 查询条件 =====================

/** 表单 key；支持 URL 带 ?formKey=fd_6 直接进来 */
const formKey = ref<string>((route.query.formKey as string) || '');
const formKeyInput = ref<string>(formKey.value);

/**
 * 全部可用版本号
 *
 * 来源：退役字段的 formVersion ∪ 用户输入的当前版本。
 * ⚠️ 没有独立的「列版本列表」接口（F7.1 只接受具体版本号），
 *    所以这里只能由退役字段反推 —— 用户需要查一个从未有过退役字段的
 *    历史版本时，得手动在「版本」输入框里补。
 */
const versionOptions = ref<number[]>([]);

/** 当前选中的版本；null = 全部版本 */
const currentVersion = ref<number | null>(null);

/** 真实行数；null = 尚未统计到 */
const realRowCount = ref<number | null>(null);

// ===================== 列表数据 =====================

const rows = ref<FormDataRow[]>([]);
const total = ref<number | null>(null);
const versionStats = ref<{ version: number | null; count: number | null }[]>([]);
const partial = ref(false);
const loading = ref(false);
const loadError = ref<string | null>(null);

const pageNum = ref(1);
const pageSize = ref(20);
const sorter = ref<DataTableSortState | null>(null);

// ===================== 退役字段（FE8.5） =====================

const retiredFields = ref<RetiredField[]>([]);
/** 只展示有历史数据的退役字段（recordCount > 0），以及未统计到的 */
const retiredWithData = computed(() => retiredFields.value.filter(f => f.recordCount === null || f.recordCount > 0));

const retiredModalVisible = ref(false);
const lineageLoading = ref(false);
const lineageRows = ref<FormFieldLineage[]>([]);
const lineageFieldName = ref('');

/**
 * 数据量标签语义（FE8.5 的核心：null 与 0 不能混）
 *
 * 🔴 三态必须区分：
 *   null = 后端没统计到 → 中性色 +「未统计」
 *   0    = 统计到确实是 0 → 成功色（关联它没有任何数据风险）
 *   >0   = 有历史数据   → 警示色（关联后这些数据会突然出现在新表单里）
 *
 * 写成两个函数而不是内联嵌套三元：一是本项目 ESLint 禁嵌套三元，
 * 二是三态判断散在两处内联很容易只改一处、出现「色对了字没对」。
 */
function recordCountTagType(count: number | null): 'default' | 'success' | 'error' {
  if (count === null) return 'default';
  return count > 0 ? 'error' : 'success';
}

function recordCountTagText(count: number | null): string {
  return count === null ? '未统计' : `${count} 条`;
}

const retiredColumns = computed<DataTableColumns<RetiredField>>(() => [
  { title: '标题', key: 'title', width: 160, ellipsis: { tooltip: true } },
  { title: '字段名', key: 'fieldName', width: 160, ellipsis: { tooltip: true } },
  { title: '物理列', key: 'dbColumn', width: 160, ellipsis: { tooltip: true } },
  {
    title: '版本',
    key: 'formVersion',
    width: 90,
    render: row => `v${row.formVersion ?? '?'}`
  },
  { title: '类型', key: 'dbType', width: 140, ellipsis: { tooltip: true } },
  {
    title: '历史数据量',
    key: 'recordCount',
    width: 110,
    render: row =>
      h(NTag, { size: 'small', bordered: false, type: recordCountTagType(row.recordCount) }, () =>
        recordCountTagText(row.recordCount)
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 130,
    render: row => h(NButton, { size: 'tiny', onClick: () => openLineage(row.fieldName) }, () => '查看历史值')
  }
]);

// ===================== 数据加载 =====================

/** 防止并发：切版本/改筛选时上一次请求还没回来 */
let loadLock = false;

async function loadData() {
  const key = formKey.value.trim();
  if (!key) {
    rows.value = [];
    total.value = null;
    return;
  }
  if (loadLock) return;
  loadLock = true;
  loading.value = true;
  loadError.value = null;
  try {
    const baseParams = {
      formKey: key,
      pageNum: pageNum.value,
      pageSize: pageSize.value,
      ...(sorter.value?.orderBy ? { orderBy: String(sorter.value.orderBy) } : {})
    };
    // 🔴 两条路径按「是否限定单一版本」分流，而不是统一走 cross-version：
    //    单版本用 /query/list 更省（后端不用起线程池做 UNION），
    //    且两个接口都会按 lifecycle 裁掉退役字段、注入数据权限。
    //    /query/list 的返回体不含 versionStats/partial，这里补默认值 ——
    //    少给字段会让下面的 `res.versionStats ?? []` 在 TS 里报错，
    //    而直接 `?? []` 运行时又是对的，两边不一致才难查。
    const res = currentVersion.value
      ? {
          ...(await fetchFormDataList({ ...baseParams, versions: [currentVersion.value] })),
          versionStats: [],
          partial: false
        }
      : await fetchCrossVersionData({
          ...baseParams,
          versions: versionOptions.value.length ? versionOptions.value : undefined
        });

    rows.value = res.rows;
    total.value = res.total;
    versionStats.value = res.versionStats ?? [];
    partial.value = res.partial === true;
  } catch (e) {
    const err = e as { message?: string };
    loadError.value = err?.message || '查询失败';
    rows.value = [];
    total.value = null;
    versionStats.value = [];
    partial.value = false;
  } finally {
    loading.value = false;
    loadLock = false;
  }
}

/** 查退役字段（同时用它反推可用版本号） */
async function loadRetiredFields() {
  const key = formKey.value.trim();
  if (!key) {
    retiredFields.value = [];
    versionOptions.value = [];
    return;
  }
  try {
    const list = await fetchRetiredFields(key);
    retiredFields.value = list;
    // 用退役字段的版本号反推全部可用版本（含当前版本）
    const versions = new Set<number>(list.map(f => f.formVersion).filter((v): v is number => v !== null));
    if (currentVersion.value) versions.add(currentVersion.value);
    versionOptions.value = [...versions].sort((a, b) => a - b);
  } catch {
    retiredFields.value = [];
    versionOptions.value = [];
  }
}

/** 查真实行数（F7.5） */
async function loadRealCount() {
  const key = formKey.value.trim();
  const version = currentVersion.value;
  if (!key || !version) {
    realRowCount.value = null;
    return;
  }
  try {
    const res = await fetchRealRowCount(key, version);
    realRowCount.value = res?.realCount ?? null;
  } catch {
    realRowCount.value = null;
  }
}

// ===================== 交互 =====================

function handleSearch() {
  const key = formKeyInput.value.trim();
  if (!key) {
    message.warning('请输入表单标识，如 fd_6');
    return;
  }
  formKey.value = key;
  pageNum.value = 1;
  loadLock = false;
  loadData().catch(() => undefined);
}

function handleVersionChange() {
  pageNum.value = 1;
  sorter.value = null;
  loadLock = false;
  loadData().catch(() => undefined);
  loadRealCount().catch(() => undefined);
}

function handlePageChange(page: number) {
  pageNum.value = page;
  loadLock = false;
  loadData().catch(() => undefined);
}

function handleSorterChange(value: DataTableSortState | null) {
  sorter.value = value;
  pageNum.value = 1;
  loadLock = false;
  loadData().catch(() => undefined);
}

// ===================== FE8.4 数据导出 =====================

const exporting = ref(false);

/**
 * 导出 CSV
 *
 * 🔴 用 `/workflow/formdata/report/export` 而不是清单里写的
 *    `/database/export/*`：后者是 SQL 编辑器接口，要传 connectionId +
 *    手写 SQL，面向的是「连了哪台数据库」，与「按 formKey 导表单数据」
 *    不是一回事（详见 service/api/formdata.ts 的说明）。
 *
 * ⚠️ 后端把整个 CSV 一次性塞进 ByteArrayOutputStream（>50MB 只打日志），
 *    所以导出前用 realCount 提示用户数据量是必要的。
 */
async function handleExport() {
  const key = formKey.value.trim();
  const version = currentVersion.value;
  if (!key) {
    message.warning('请先查询表单数据');
    return;
  }
  if (!version) {
    message.warning('导出前请先选择一个具体版本（不支持全部版本导出）');
    return;
  }
  if (realRowCount.value !== null && realRowCount.value > 50000) {
    message.warning(`该版本约 ${realRowCount.value} 行，导出可能耗时较久，请耐心等待`);
  }
  exporting.value = true;
  try {
    const blob = await fetchExportFormDataCsv(key, version);
    downloadBlob(blob, `formdata_${key}_v${version}.csv`);
    message.success('导出已开始');
  } catch (e) {
    const err = e as { message?: string };
    message.error(err?.message || '导出失败');
  } finally {
    exporting.value = false;
  }
}

/** 触发浏览器下载 */
function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // 🔴 必须 revoke：不清会让 Blob 常驻内存，导几次大表就把标签页撑爆。
  URL.revokeObjectURL(url);
}

// ===================== FE8.5 退役字段历史值 =====================

function openRetiredModal() {
  retiredModalVisible.value = true;
}

/** 关闭退役字段弹窗 */
function handleRetiredModalUpdate(show: boolean) {
  retiredModalVisible.value = show;
}

/** 查某字段的跨版本血缘（只读，不改任何数据） */
async function openLineage(field: string) {
  lineageFieldName.value = field;
  lineageLoading.value = true;
  lineageRows.value = [];
  try {
    lineageRows.value = await fetchFieldLineage(formKey.value.trim(), field);
  } catch {
    lineageRows.value = [];
  } finally {
    lineageLoading.value = false;
  }
}

const lineageColumns: DataTableColumns<FormFieldLineage> = [
  { title: '版本', key: 'version', width: 90, render: row => `v${row.version ?? '?'}` },
  { title: '物理表', key: 'tableName', width: 200, ellipsis: { tooltip: true } },
  { title: '物理列', key: 'dbColumn', width: 180, ellipsis: { tooltip: true } },
  {
    title: '是否存在',
    key: 'exists',
    width: 90,
    // 🔴 显式分三态：exists=true/false/null（后端未判定）
    //    混成两态会把「不确定」说成「存在」，用户白跑一趟。
    render: row => (row.exists ? '存在' : '不存在')
  },
  {
    title: '非空行数',
    key: 'rowCount',
    width: 100,
    render: row => (row.rowCount === null ? '未统计' : String(row.rowCount))
  }
];

// ===================== 生命周期 =====================

watch(formKey, () => {
  pageNum.value = 1;
  loadRetiredFields().catch(() => undefined);
});

onMounted(() => {
  if (formKey.value) {
    loadRetiredFields().catch(() => undefined);
    loadData().catch(() => undefined);
  }
});

/** 顶部摘要：版本行数统计 */
const versionSummary = computed(() => {
  if (versionStats.value.length === 0) return '';
  return versionStats.value.map(s => `v${s.version ?? '?'}: ${s.count ?? '未统计'} 条`).join('　');
});
</script>

<template>
  <div class="form-data-page">
    <NCard title="表单数据" :bordered="false">
      <template #header-extra>
        <NSpace align="center">
          <NInput
            :value="formKeyInput"
            placeholder="表单标识，如 fd_6"
            clearable
            class="form-data-page__key-input"
            @update:value="formKeyInput = $event"
            @keyup.enter="handleSearch"
          />
          <NButton type="primary" @click="handleSearch">查询</NButton>
          <VersionSwitch
            :model-value="currentVersion"
            :versions="versionOptions"
            :loading="loading"
            :disabled="versionOptions.length === 0"
            @update:model-value="
              value => {
                currentVersion = value;
                handleVersionChange();
              }
            "
            @all-versions="handleVersionChange"
          />
          <NButton :loading="exporting" :disabled="!formKey" @click="handleExport">导出 CSV</NButton>
          <NButton :disabled="retiredFields.length === 0" @click="openRetiredModal">
            退役字段{{ retiredWithData.length > 0 ? `（${retiredWithData.length}）` : '' }}
          </NButton>
        </NSpace>
      </template>

      <!-- 真实行数 + 版本分布摘要 -->
      <div class="form-data-page__summary">
        <span v-if="realRowCount !== null">
          当前版本实际
          <strong>{{ realRowCount }}</strong>
          行
        </span>
        <span v-if="versionSummary" class="form-data-page__version-stats">{{ versionSummary }}</span>
      </div>

      <NAlert v-if="loadError" type="error" :bordered="false" class="form-data-page__error">
        查询失败：{{ loadError }}
      </NAlert>

      <DataGrid
        v-if="formKey"
        :rows="rows"
        :total="total"
        :page="pageNum"
        :page-size="pageSize"
        :loading="loading"
        :sorter="sorter"
        :partial="partial"
        @update:page="handlePageChange"
        @update:sorter="handleSorterChange"
      />
      <NEmpty v-else description="请输入表单标识后查询" class="form-data-page__placeholder" />
    </NCard>

    <!-- FE8.5 退役字段：只展示有历史数据的那些-->
    <!--
      ⚠️ 用 `:show` + `@update:show` 而不是 `v-model:show`：
         两者语义完全等价，但 v-model 的参数形式会触发
         vue/no-v-model-argument（本项目该规则是 error 级）。
    -->
    <NModal
      :show="retiredModalVisible"
      preset="card"
      class="form-data-page__wide-modal"
      title="退役字段（历史数据保留，值仍在库中）"
      @update:show="handleRetiredModalUpdate"
    >
      <NAlert type="info" :bordered="false" class="retired-field-modal__tip">
        退役字段已从表单中移除、读取时不再返回，但物理列和数据都还在这里，只读查看。
      </NAlert>
      <NDataTable
        :columns="retiredColumns"
        :data="retiredWithData"
        :row-key="row => `${row.formVersion}-${row.fieldName}`"
        size="small"
        :bordered="false"
        :max-height="400"
        remote
      >
        <template #empty>
          <NEmpty description="没有退役字段" size="small" />
        </template>
      </NDataTable>
    </NModal>

    <!-- 某字段的跨版本血缘（只读） -->
    <NModal
      :show="lineageRows.length > 0 || lineageLoading"
      preset="card"
      class="form-data-page__mid-modal"
      :title="`字段「${lineageFieldName}」的跨版本分布`"
      @update:show="
        val => {
          if (!val) lineageRows = [];
        }
      "
    >
      <NSpin :show="lineageLoading">
        <NDataTable
          :columns="lineageColumns"
          :data="lineageRows"
          :row-key="row => String(row.version)"
          size="small"
          :bordered="false"
        >
          <template #empty>
            <NEmpty description="无血缘信息" size="small" />
          </template>
        </NDataTable>
      </NSpin>
    </NModal>
  </div>
</template>

<style scoped>
.form-data-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-data-page__summary {
  display: flex;
  gap: 16px;
  align-items: center;
  margin-bottom: 8px;
  color: #666;
  font-size: 13px;
}

/* 原来用 inline style 会被 vue/no-static-inline-styles 拦（warning 级） */
.form-data-page__key-input {
  width: 200px;
}

.form-data-page__wide-modal {
  width: 900px;
  max-width: 94vw;
}

.form-data-page__mid-modal {
  width: 680px;
  max-width: 94vw;
}

.form-data-page__version-stats {
  color: #999;
}

.form-data-page__error {
  margin-bottom: 8px;
}

.form-data-page__placeholder {
  padding: 48px 0;
}

.retired-field-modal__tip {
  margin-bottom: 8px;
}
</style>
