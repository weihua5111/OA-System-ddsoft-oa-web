<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NInput,
  NPagination,
  NSpace,
  NTab,
  NTabs,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { getArchiveLedger, updateArchive } from '../demo/api';
import { BORROW_STATUS_MAP } from '../demo/constants';
import { formatDate, formatMoney } from '../demo/utils/format';
import PageBar from '../demo/PageBar.vue';
import type { ArchiveRecord, BorrowStatus } from '../demo/types';

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

const BORROW_STATUS_TAG: Record<BorrowStatus, 'success' | 'warning' | 'error'> = {
  shelved: 'success',
  borrowed: 'warning',
  overdue_return: 'error'
};

const query = reactive<{ status: string; keyword: string; page: number; pageSize: number }>({
  status: '',
  keyword: '',
  page: 1,
  pageSize: 10
});

const statusKey = computed({
  get: () => query.status,
  set: v => {
    query.status = v;
    query.page = 1;
    load();
  }
});

const loading = ref(false);
const list = ref<
  (ArchiveRecord & { contractNo: string; contractName: string; amount: number; signDate: string; expiryDate: string })[]
>([]);
const total = ref(0);

async function load() {
  loading.value = true;
  try {
    const r = await getArchiveLedger({
      page: query.page,
      pageSize: query.pageSize,
      status: query.status || undefined,
      keyword: query.keyword || undefined
    });
    list.value = r.list;
    total.value = r.total;
  } finally {
    loading.value = false;
  }
}
function search() {
  query.page = 1;
  load();
}

/* 顶部指标：基于全量档案统计（演示数据量小，直接取全量） */
const stats = ref({ total: 0, shelved: 0, borrowed: 0, overdue: 0, archived: 0 });
async function loadStats() {
  const r = await getArchiveLedger({ page: 1, pageSize: 500 });
  const l = r.list;
  stats.value = {
    total: l.length,
    shelved: l.filter(x => x.status === 'shelved').length,
    borrowed: l.filter(x => x.status === 'borrowed').length,
    overdue: l.filter(x => x.status === 'overdue_return').length,
    archived: l.filter(x => x.archived).length
  };
}
async function refreshAll() {
  await Promise.all([load(), loadStats()]);
}
onMounted(refreshAll);

/* ------------------------------ 借阅/归档抽屉 ------------------------------ */
const showDrawer = ref(false);
const current = ref<(ArchiveRecord & { contractNo: string; contractName: string; amount: number }) | null>(null);
const borrowForm = reactive({ borrower: '', expectReturnTime: Date.now() + 30 * 86400000 });

function openBorrow(row: ArchiveRecord & { contractNo: string; contractName: string; amount: number }) {
  current.value = row;
  borrowForm.borrower = '张敏';
  showDrawer.value = true;
}

async function doBorrow() {
  const c = current.value;
  if (!c) return;
  if (!borrowForm.borrower.trim()) {
    message.warning('请填写借阅人');
    return;
  }
  await updateArchive(c.id, {
    borrower: borrowForm.borrower,
    borrowTime: new Date().toISOString().slice(0, 10),
    expectReturnTime: new Date(borrowForm.expectReturnTime).toISOString().slice(0, 10),
    returnTime: undefined,
    status: 'borrowed'
  });
  message.success('借阅登记成功');
  showDrawer.value = false;
  refreshAll();
}

async function doReturn(row: ArchiveRecord) {
  await updateArchive(row.id, {
    borrower: undefined,
    borrowTime: undefined,
    expectReturnTime: undefined,
    returnTime: new Date().toISOString().slice(0, 10),
    status: 'shelved'
  });
  message.success('已归还归档');
  refreshAll();
}

function doArchive(row: ArchiveRecord & { contractNo: string }) {
  dialog.info({
    title: '确认归档',
    content: `将「${row.contractNo}」登记入库并生成档案盒编号？`,
    positiveText: '归档',
    negativeText: '取消',
    onPositiveClick: async () => {
      await updateArchive(row.id, {
        archived: true,
        archiveTime: new Date().toISOString().slice(0, 10),
        archiveBox: row.archiveBox || `DA-${new Date().getFullYear()}-${String(row.id.slice(-4))}`,
        status: 'shelved'
      });
      message.success('已归档');
      refreshAll();
    }
  });
}

const columns: DataTableColumns<
  ArchiveRecord & { contractNo: string; contractName: string; amount: number; signDate: string; expiryDate: string }
> = [
  {
    title: '合同',
    key: 'contract',
    width: 230,
    render: row =>
      h('div', [
        h('div', { class: 'text-13px font-medium' }, row.contractName || '-'),
        h('div', { class: 'text-12px text-gray-400' }, row.contractNo)
      ])
  },
  {
    title: '合同金额(¥)',
    key: 'amount',
    width: 120,
    align: 'right',
    render: row => h('span', { class: 'text-13px' }, formatMoney(row.amount, 0))
  },
  {
    title: '档案盒号',
    key: 'archiveBox',
    width: 130,
    render: row => h('span', { class: 'text-13px' }, row.archiveBox || '-')
  },
  {
    title: '归档时间',
    key: 'archiveTime',
    width: 100,
    render: row => h('span', { class: 'text-13px text-gray-500' }, row.archiveTime ? formatDate(row.archiveTime) : '-')
  },
  {
    title: '借阅人',
    key: 'borrower',
    width: 90,
    render: row => h('span', { class: 'text-13px' }, row.borrower || '-')
  },
  {
    title: '借出时间',
    key: 'borrowTime',
    width: 100,
    render: row => h('span', { class: 'text-13px text-gray-500' }, row.borrowTime ? formatDate(row.borrowTime) : '-')
  },
  {
    title: '应还日期',
    key: 'expectReturnTime',
    width: 100,
    render: row =>
      h('span', { class: 'text-13px text-gray-500' }, row.expectReturnTime ? formatDate(row.expectReturnTime) : '-')
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: row =>
      h(
        NTag,
        { size: 'small', type: BORROW_STATUS_TAG[row.status], bordered: false },
        { default: () => BORROW_STATUS_MAP[row.status].label }
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render: row =>
      h(
        NSpace,
        { size: 8 },
        {
          default: () => [
            h(
              NButton,
              {
                text: true,
                size: 'small',
                type: 'primary',
                onClick: () => router.push(`/oa/contract/detail/${row.contractId}`)
              },
              { default: () => '详情' }
            ),
            row.status === 'shelved'
              ? h(
                  NButton,
                  { text: true, size: 'small', type: 'info', onClick: () => openBorrow(row) },
                  { default: () => '借阅' }
                )
              : h(
                  NButton,
                  { text: true, size: 'small', type: 'success', onClick: () => doReturn(row) },
                  { default: () => '归还' }
                ),
            !row.archived
              ? h(
                  NButton,
                  { text: true, size: 'small', type: 'warning', onClick: () => doArchive(row) },
                  { default: () => '归档' }
                )
              : null
          ]
        }
      )
  }
];
</script>

<template>
  <div class="ct-demo-page">
    <PageBar title="档案管理" kicker="ARCHIVE" subtitle="合同纸质/电子档案入库、借阅与归还全流程跟踪">
      <NButton size="small" @click="refreshAll">刷新</NButton>
    </PageBar>

    <div class="stat-strip">
      <div class="stat-tile">
        <span class="stat-label">档案总量</span>
        <strong class="stat-value">{{ stats.total }} 卷</strong>
        <span class="stat-extra">含在库与借出</span>
      </div>
      <div class="stat-tile">
        <span class="stat-label">在库</span>
        <strong class="stat-value" style="color: #119b6c">{{ stats.shelved }} 卷</strong>
        <span class="stat-extra">可随时借阅</span>
      </div>
      <div class="stat-tile">
        <span class="stat-label">已借出</span>
        <strong class="stat-value" style="color: #d78a16">{{ stats.borrowed }} 卷</strong>
        <span class="stat-extra">跟踪归还进度</span>
      </div>
      <div class="stat-tile">
        <span class="stat-label">逾期未还</span>
        <strong class="stat-value" style="color: #dd4a54">{{ stats.overdue }} 卷</strong>
        <span class="stat-extra">需催办归还</span>
      </div>
    </div>

    <NCard :bordered="false" class="!shadow-sm">
      <div class="mb-3 flex flex-wrap items-center gap-2">
        <NTabs v-model:value="statusKey" type="segment" size="small" class="shrink-0" @update:value="search">
          <NTab name="">全部状态</NTab>
          <NTab name="shelved">在库</NTab>
          <NTab name="borrowed">已借出</NTab>
          <NTab name="overdue_return">逾期未还</NTab>
        </NTabs>
        <NInput
          v-model:value="query.keyword"
          placeholder="合同名/编号/档案盒号"
          clearable
          class="!w-52"
          size="small"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" secondary @click="search">查询</NButton>
        <span class="ml-auto text-13px text-gray-400">共 {{ total }} 卷</span>
      </div>

      <NDataTable
        :columns="columns"
        :data="list"
        :loading="loading"
        :row-key="r => (r as ArchiveRecord).id"
        size="small"
        :scroll-x="1280"
      />
      <div class="mt-3 flex justify-end">
        <NPagination
          v-model:page="query.page"
          :page-size="query.pageSize"
          :item-count="total"
          size="small"
          @update:page="load"
        />
      </div>
    </NCard>

    <!-- 借阅登记抽屉 -->
    <NDrawer v-model:show="showDrawer" :width="460">
      <NDrawerContent :title="current ? `借阅登记 · ${current.contractNo}` : '借阅登记'" closable>
        <NForm label-placement="left" :label-width="84">
          <NFormItem label="借阅人" required>
            <NInput v-model:value="borrowForm.borrower" placeholder="借阅人姓名/部门" />
          </NFormItem>
          <NFormItem label="应还日期">
            <NDatePicker v-model:value="borrowForm.expectReturnTime" type="date" w-full />
          </NFormItem>
        </NForm>
        <NAlert type="info" :show-icon="false" class="mt-2">
          <span class="text-13px text-gray-500">借出后档案状态变为「已借出」，逾期未还将自动预警。</span>
        </NAlert>
        <template #footer>
          <div class="flex justify-end gap-2">
            <NButton @click="showDrawer = false">取消</NButton>
            <NButton type="primary" @click="doBorrow">确认借出</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>
