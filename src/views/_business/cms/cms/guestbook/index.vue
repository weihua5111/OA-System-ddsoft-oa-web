<script setup lang="ts">
import { computed, h, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NForm,
  NFormItem,
  NGrid,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  NTooltip
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import { fetchAuditGuestbook, fetchGetGuestbookPage, fetchReplyGuestbook } from '@/service/api/cms';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';

const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();

const defaultSiteId = ref<CommonType.IdType>(1);
const selectedRowKeys = ref<CommonType.IdType[]>([]);
const currentRow = ref<Api.Cms.Guestbook | null>(null);
const showDetail = ref(false);
const showReplyModal = ref(false);
const replyContent = ref('');

const searchParams = reactive({
  siteId: defaultSiteId.value,
  guestbookType: null as string | null,
  auditStatus: null as Api.Cms.AuditStatus | null
});

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

const tableData = ref<Api.Cms.Guestbook[]>([]);

const auditStatusOptions = [
  { label: '待审核', value: '0' },
  { label: '已通过', value: '1' },
  { label: '已驳回', value: '2' }
];

const auditStatusColorMap: Record<string, NaiveUI.ThemeColor> = {
  '0': 'warning',
  '1': 'success',
  '2': 'error'
};

const auditStatusTextMap: Record<string, string> = {
  '0': '待审核',
  '1': '已通过',
  '2': '已驳回'
};

// 渲染审核状态单元格
function renderAuditStatus(row: Api.Cms.Guestbook) {
  return h(
    NTag,
    {
      type: auditStatusColorMap[row.auditStatus],
      size: 'small'
    },
    () => auditStatusTextMap[row.auditStatus]
  );
}

// 渲染操作单元格
function renderActions(row: Api.Cms.Guestbook) {
  const actions: ReturnType<typeof h>[] = [];

  if (hasAuth('cms:guestbook:query')) {
    actions.push(
      h(
        NTooltip,
        null,
        {
          default: () => '查看'
        },
        h(ButtonIcon, {
          text: true,
          type: 'info',
          icon: 'material-symbols:visibility-outline',
          onClick: () => handleView(row)
        })
      )
    );
  }

  if (hasAuth('cms:guestbook:reply') && row.auditStatus === '1') {
    actions.push(
      h(
        NTooltip,
        null,
        {
          default: () => '回复'
        },
        h(ButtonIcon, {
          text: true,
          type: 'primary',
          icon: 'material-symbols:reply',
          onClick: () => handleReply(row)
        })
      )
    );
  }

  if (hasAuth('cms:guestbook:audit') && row.auditStatus === '0') {
    actions.push(
      h(
        NTooltip,
        null,
        {
          default: () => '通过'
        },
        h(ButtonIcon, {
          text: true,
          type: 'success',
          icon: 'material-symbols:check',
          onClick: () => handleAudit(row.id!, '1')
        })
      )
    );

    actions.push(
      h(
        NTooltip,
        null,
        {
          default: () => '驳回'
        },
        h(ButtonIcon, {
          text: true,
          type: 'error',
          icon: 'material-symbols:close',
          onClick: () => handleAudit(row.id!, '2')
        })
      )
    );
  }

  return h('div', { class: 'flex-center gap-8px' }, actions);
}

const columns: DataTableColumns<Api.Cms.Guestbook> = [
  { type: 'selection', width: 50, fixed: 'left' },
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_, index) => (pagination.page - 1) * pagination.pageSize + index + 1
  },
  {
    title: '留言人',
    key: 'guestName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '联系电话',
    key: 'guestPhone',
    width: 120
  },
  {
    title: '留言内容',
    key: 'guestContent',
    minWidth: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '留言类型',
    key: 'guestbookType',
    width: 100,
    render: row => (row.guestbookType ? '留言' : '建议')
  },
  {
    title: 'IP地址',
    key: 'guestIp',
    width: 120
  },
  {
    title: '审核状态',
    key: 'auditStatus',
    width: 90,
    align: 'center',
    render: renderAuditStatus
  },
  {
    title: '留言时间',
    key: 'createTime',
    width: 160
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    align: 'center',
    render: renderActions
  }
];

async function fetchData() {
  startLoading();
  try {
    const params = {
      ...searchParams,
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    };
    const { data, error } = await fetchGetGuestbookPage(params);
    if (error) return;
    tableData.value = data?.list || [];
    pagination.total = data?.total || 0;
  } finally {
    endLoading();
  }
}

function handleSearch() {
  pagination.page = 1;
  fetchData();
}

function handleReset() {
  searchParams.guestbookType = null;
  searchParams.auditStatus = null;
  handleSearch();
}

function handlePageChange(page: number) {
  pagination.page = page;
  fetchData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  fetchData();
}

function handleView(row: Api.Cms.Guestbook) {
  currentRow.value = row;
  showDetail.value = true;
}

function handleReply(row: Api.Cms.Guestbook) {
  currentRow.value = row;
  replyContent.value = '';
  showReplyModal.value = true;
}

async function handleAudit(id: CommonType.IdType, status: Api.Cms.AuditStatus) {
  const { error } = await fetchAuditGuestbook(id, status);
  if (error) return;
  window.$message?.success(status === '1' ? '审核通过' : '审核驳回');
  fetchData();
}

async function handleBatchAudit(status: Api.Cms.AuditStatus) {
  if (selectedRowKeys.value.length === 0) {
    window.$message?.warning('请选择要审核的数据');
    return;
  }
  for (const id of selectedRowKeys.value) {
    await fetchAuditGuestbook(id, status);
  }
  window.$message?.success('批量审核成功');
  selectedRowKeys.value = [];
  fetchData();
}

async function handleSubmitReply() {
  if (!replyContent.value.trim()) {
    window.$message?.warning('请输入回复内容');
    return;
  }
  const { error } = await fetchReplyGuestbook({
    id: currentRow.value!.id!,
    replyContent: replyContent.value
  });
  if (error) return;
  window.$message?.success('回复成功');
  showReplyModal.value = false;
  fetchData();
}

fetchData();
</script>

<template>
  <div class="h-full flex-col-stretch gap-16px">
    <NCard :bordered="false" size="small" class="card-wrapper">
      <NForm inline label-placement="left" :show-feedback="false">
        <NGrid :cols="4" :x-gap="12" :collapsed="false">
          <NFormItem label="审核状态" path="auditStatus">
            <NSelect
              v-model:value="searchParams.auditStatus"
              :options="auditStatusOptions"
              placeholder="请选择状态"
              clearable
              class="w-full"
            />
          </NFormItem>
          <NFormItem>
            <NSpace>
              <NButton type="primary" @click="handleSearch">
                <template #icon>
                  <icon-material-symbols:search />
                </template>
                {{ $t('common.search') }}
              </NButton>
              <NButton @click="handleReset">
                <template #icon>
                  <icon-material-symbols:refresh />
                </template>
                {{ $t('common.reset') }}
              </NButton>
            </NSpace>
          </NFormItem>
        </NGrid>
      </NForm>
    </NCard>

    <NCard :bordered="false" size="small" class="flex-1 overflow-auto card-wrapper">
      <template #header>
        <NSpace align="center">
          <span>{{ $t('page.cms.guestbook.title') || '留言列表' }}</span>
          <NTag type="info" size="small">{{ pagination.total }} 条</NTag>
        </NSpace>
      </template>
      <template #header-extra>
        <NSpace v-if="hasAuth('cms:guestbook:audit')">
          <NPopconfirm @positive-click="() => handleBatchAudit('1')">
            <template #trigger>
              <NButton size="small" type="success" :disabled="selectedRowKeys.length === 0">批量通过</NButton>
            </template>
            <template #default><span>确认批量通过选中的留言？</span></template>
          </NPopconfirm>
          <NPopconfirm @positive-click="() => handleBatchAudit('2')">
            <template #trigger>
              <NButton size="small" type="error" :disabled="selectedRowKeys.length === 0">批量驳回</NButton>
            </template>
            <template #default><span>确认批量驳回选中的留言？</span></template>
          </NPopconfirm>
        </NSpace>
      </template>

      <NDataTable
        v-model:checked-row-keys="selectedRowKeys"
        :loading="loading"
        :columns="columns"
        :data="tableData"
        :row-key="(row: Api.Cms.Guestbook) => row.id"
        :scroll-x="1000"
      />

      <div class="flex justify-end pt-16px">
        <NPagination
          :page="pagination.page"
          :page-size="pagination.pageSize"
          :item-count="pagination.total"
          :page-sizes="[10, 20, 50, 100]"
          show-quick-jumper
          show-size-picker
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </NCard>

    <NModal
      v-model:show="showDetail"
      preset="card"
      :title="'留言详情 - ' + (currentRow?.guestName || '')"
      style="width: 700px; max-width: 90vw"
      :bordered="false"
    >
      <NDescriptions v-if="currentRow" label-placement="left" bordered size="small">
        <NDescriptionsItem label="留言人">{{ currentRow.guestName }}</NDescriptionsItem>
        <NDescriptionsItem label="联系电话">{{ currentRow.guestPhone || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="邮箱">{{ currentRow.guestEmail || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="工作单位">{{ currentRow.workUnit || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="IP地址">{{ currentRow.guestIp }}</NDescriptionsItem>
        <NDescriptionsItem label="审核状态">
          <NTag :type="auditStatusColorMap[currentRow.auditStatus]" size="small">
            {{ auditStatusTextMap[currentRow.auditStatus] }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="留言内容" :span="2">{{ currentRow.guestContent }}</NDescriptionsItem>
        <NDescriptionsItem label="回复内容" :span="2">{{ currentRow.replyContent || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="回复人">{{ currentRow.replyBy || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="回复时间">{{ currentRow.replyTime || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="留言时间">{{ currentRow.createTime }}</NDescriptionsItem>
      </NDescriptions>
    </NModal>

    <NModal v-model:show="showReplyModal" preset="card" title="回复留言" style="width: 500px" :bordered="false">
      <NInput
        v-model:value="replyContent"
        type="textarea"
        :rows="5"
        placeholder="请输入回复内容"
        maxlength="500"
        show-count
      />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showReplyModal = false">取消</NButton>
          <NButton type="primary" @click="handleSubmitReply">提交回复</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>
