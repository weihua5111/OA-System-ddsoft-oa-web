<script setup lang="ts">
// 20261127-chenweihua：费用记录表——服务端分页 CRUD；金额可负（红冲）；
// 工时归集单（source=worklog）只读，仅手工单可编辑删除（后端同守卫）；凭证按 ossId 取 URL 打开。
import { h, reactive, ref } from 'vue';
import { NButton, NPopconfirm, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline, RefreshOutline } from '@vicons/ionicons5';
import { pmCostApi } from '@/service/api/pm';
import { fetchGetOssListByIds } from '@/service/api/system/oss';
import { requestErrorText, settleRequest } from '@/utils/info';
import type { PmCostRecord } from '@/types/api/pm';
import { pmSettle } from '../../../components/pm-data';
import CostFormModal from './CostFormModal.vue';
import { costSourceMeta, fmtMoney, subjectName } from './budgetShared';

const props = defineProps<{ projectId: string }>();
const emit = defineEmits<{ (e: 'changed'): void }>();

const message = useMessage();
const loading = ref(false);
const loadFailed = ref(false);
const rows = ref<PmCostRecord[]>([]);
const modalShow = ref(false);
const editing = ref<PmCostRecord | null>(null);

const pagination = reactive({
  page: 1,
  pageSize: 10,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: (info: { itemCount?: number }) => `共 ${info.itemCount ?? 0} 条`
});

async function load() {
  loading.value = true;
  loadFailed.value = false;
  const res = await pmSettle(() =>
    pmCostApi.page({ projectId: props.projectId, pageNum: pagination.page, pageSize: pagination.pageSize })
  );
  loading.value = false;
  if (!res.ok) {
    loadFailed.value = true;
    return;
  }
  rows.value = res.data?.rows ?? [];
  pagination.itemCount = Number(res.data?.total ?? 0);
}

function onPageChange(page: number) {
  pagination.page = page;
  load();
}

function onPageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  load();
}

function openCreate() {
  editing.value = null;
  modalShow.value = true;
}

function openEdit(row: PmCostRecord) {
  editing.value = row;
  modalShow.value = true;
}

function isManual(row: PmCostRecord): boolean {
  return (row.source || 'manual') === 'manual';
}

async function openVoucher(row: PmCostRecord) {
  if (!row.voucherOssId) return;
  const res = await settleRequest(() => fetchGetOssListByIds([String(row.voucherOssId)]));
  if (!res.ok) {
    message.error(requestErrorText(res.error, '凭证获取失败'));
    return;
  }
  const url = res.data?.[0]?.url;
  if (!url) {
    message.warning('凭证文件不存在或已被删除');
    return;
  }
  window.open(url, '_blank', 'noopener');
}

async function doRemove(row: PmCostRecord) {
  const res = await pmSettle(() => pmCostApi.remove(String(row.id)));
  if (!res.ok) {
    message.error(requestErrorText(res.error, '删除失败'));
    return;
  }
  message.success('费用记录已删除');
  emit('changed');
  await load();
}

// 渲染函数里 N 组件必须显式 import（unplugin 只解析模板）
const columns: DataTableColumns<PmCostRecord> = [
  { title: '日期', key: 'costDate', width: 108 },
  { title: '科目', key: 'subject', width: 84, render: row => subjectName(row.subject) },
  {
    title: '金额',
    key: 'amount',
    width: 140,
    align: 'right',
    render: row =>
      h(
        'span',
        { style: Number(row.amount) < 0 ? 'color: rgb(var(--error-color)); font-weight: 500' : 'font-weight: 500' },
        fmtMoney(row.amount)
      )
  },
  {
    title: '来源',
    key: 'source',
    width: 100,
    render: row => {
      const meta = costSourceMeta(row.source);
      return h(NTag, { size: 'small', type: meta.type, bordered: false }, () => meta.label);
    }
  },
  {
    title: '凭证',
    key: 'voucherOssId',
    width: 80,
    render: row =>
      row.voucherOssId
        ? h(NButton, { size: 'tiny', text: true, type: 'primary', onClick: () => openVoucher(row) }, () => '查看')
        : '—'
  },
  { title: '备注', key: 'remark', minWidth: 150, ellipsis: { tooltip: true }, render: row => row.remark || '—' },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render: row =>
      isManual(row)
        ? h(NSpace, { size: 4, wrap: false }, () => [
            h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(row) }, () => '编辑'),
            h(
              NPopconfirm,
              { onPositiveClick: () => doRemove(row) },
              {
                trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除'),
                default: () => '删除后项目实际成本 AC 将随之变化，确认删除？'
              }
            )
          ])
        : h('span', { style: 'font-size: 12px; color: var(--text-4)' }, '归集只读')
  }
];

load();
</script>

<template>
  <div class="pv-panel cost-records">
    <div class="block-head">
      <h3 class="block-title">费用记录</h3>
      <span class="block-extra">AC = 已通过工时成本 + 费用记录；负数金额为红冲冲销</span>
      <NButton size="small" quaternary :loading="loading" @click="load">
        <template #icon>
          <NIcon><RefreshOutline /></NIcon>
        </template>
        刷新
      </NButton>
      <NButton size="small" type="primary" @click="openCreate">
        <template #icon>
          <NIcon><AddOutline /></NIcon>
        </template>
        登记费用
      </NButton>
    </div>

    <NSpin :show="loading">
      <div class="table-body">
        <NResult v-if="loadFailed" status="error" title="费用记录加载失败" description="网络异常或无管理预算权限">
          <template #footer>
            <NButton @click="load">重试</NButton>
          </template>
        </NResult>
        <NEmpty v-else-if="!loading && rows.length === 0" description="暂无费用记录，差旅/材料/外包等支出登记到这里">
          <template #extra>
            <NButton size="small" type="primary" @click="openCreate">登记费用</NButton>
          </template>
        </NEmpty>
        <NDataTable
          v-else
          remote
          :columns="columns"
          :data="rows"
          :pagination="pagination"
          :bordered="false"
          :scroll-x="880"
          size="small"
          :row-key="(r: PmCostRecord) => String(r.id)"
          @update:page="onPageChange"
          @update:page-size="onPageSizeChange"
        />
      </div>
    </NSpin>

    <CostFormModal
      v-model:show="modalShow"
      :project-id="projectId"
      :record="editing"
      @saved="
        () => {
          emit('changed');
          load();
        }
      "
    />
  </div>
</template>

<style scoped>
/* 20261127-chenweihua：兜底面板外观——.pv-panel 实际作用域在 .pm-page/.pv-app 下，详情外壳未必带该祖先 */
.cost-records {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: 6px;
  padding: 14px 16px;
  min-width: 0;
}
.block-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.block-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
.block-extra {
  flex: 1;
  font-size: 12px;
  color: var(--text-3);
  text-align: right;
}
.table-body {
  min-height: 120px;
}
</style>
