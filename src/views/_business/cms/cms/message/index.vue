<script setup lang="ts">
import { h, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  NText,
  NTooltip
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import {
  fetchAuditMessage,
  fetchBatchAuditMessage,
  fetchDeleteMessage,
  fetchGetMessagePage,
  fetchReplyMessage
} from '@/service/api/cms';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';

const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();

const defaultSiteId = ref<CommonType.IdType>(1);
const selectedRowKeys = ref<CommonType.IdType[]>([]);

const searchParams = reactive({
  siteId: defaultSiteId.value,
  keyword: '',
  messageType: null as string | null,
  auditStatus: null as string | null
});

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

const tableData = ref<Api.Cms.Message[]>([]);
const detailModalVisible = ref(false);
const currentMessage = ref<Api.Cms.Message | null>(null);
const replyContent = ref('');

const columns: DataTableColumns<Api.Cms.Message> = [
  { type: 'selection', width: 50, fixed: 'left' },
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_, index) => (pagination.page - 1) * pagination.pageSize + index + 1
  },
  {
    title: '留言标题',
    key: 'title',
    minWidth: 150,
    ellipsis: { tooltip: true },
    render: row => (row.title ? row.title : h(NText, { depth: '3' }, () => '无标题'))
  },
  {
    title: '留言类型',
    key: 'messageType',
    width: 90,
    render: row => {
      const typeMap: Record<string, string> = { '1': '建议', '2': '咨询', '3': '投诉', '4': '其他' };
      return h(NTag, { size: 'small' }, () => typeMap[row.messageType] || '其他');
    }
  },
  {
    title: '留言人',
    key: 'name',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '联系方式',
    key: 'contact',
    width: 150,
    render: row => {
      const parts = [row.email, row.phone].filter(Boolean);
      if (parts.length === 0) return '-';
      return h(NText, { depth: '3' }, () => parts.join(' / '));
    }
  },
  {
    title: 'IP',
    key: 'ip',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '审核状态',
    key: 'auditStatus',
    width: 90,
    align: 'center',
    render: row => {
      const colorMap: Record<string, NaiveUI.ThemeColor> = { '0': 'warning', '1': 'success', '2': 'error' };
      const textMap: Record<string, string> = { '0': '待审', '1': '通过', '2': '驳回' };
      return h(NTag, { type: colorMap[row.auditStatus], size: 'small' }, () => textMap[row.auditStatus]);
    }
  },
  {
    title: '回复状态',
    key: 'replyStatus',
    width: 90,
    align: 'center',
    render: row =>
      h(NTag, { type: row.replyContent ? 'success' : 'default', size: 'small' }, () =>
        row.replyContent ? '已回复' : '未回复'
      )
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 160
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    align: 'center',
    render: row => {
      const actions = [];
      if (hasAuth('cms:message:view')) {
        actions.push(
          h(
            NTooltip,
            null,
            {
              default: () => '查看详情'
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
      if (hasAuth('cms:message:reply')) {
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
              icon: 'material-symbols:chat-add-on',
              onClick: () => handleReply(row)
            })
          )
        );
      }
      if (hasAuth('cms:message:audit')) {
        if (row.auditStatus === '0') {
          (actions.push(
            h(
              NTooltip,
              null,
              {
                default: () => '通过'
              },
              h(ButtonIcon, {
                text: true,
                type: 'success',
                icon: 'material-symbols:check-circle-outline',
                onClick: () => handleAudit(row.id!, '1')
              })
            )
          ),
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
                  icon: 'material-symbols:cancel-outline',
                  onClick: () => handleAudit(row.id!, '2')
                })
              )
            ));
        }
      }
      if (hasAuth('cms:message:remove')) {
        actions.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => handleDelete(row.id!) },
            {
              trigger: () =>
                h(
                  NTooltip,
                  null,
                  {
                    default: () => $t('common.delete')
                  },
                  h(ButtonIcon, { text: true, type: 'error', icon: 'material-symbols:delete-outline' })
                ),
              default: () => $t('common.confirmDelete')
            }
          )
        );
      }
      return h('div', { class: 'flex-center gap-8px' }, () => actions);
    }
  }
];

async function fetchData() {
  startLoading();
  try {
    const params = { ...searchParams, pageNo: pagination.page, pageSize: pagination.pageSize };
    const { data, error } = await fetchGetMessagePage(params);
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
  searchParams.keyword = '';
  searchParams.messageType = null;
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

function handleView(row: Api.Cms.Message) {
  currentMessage.value = row;
  replyContent.value = '';
  detailModalVisible.value = true;
}

function handleReply(row: Api.Cms.Message) {
  currentMessage.value = row;
  replyContent.value = row.replyContent || '';
  detailModalVisible.value = true;
}

async function handleDelete(id: CommonType.IdType) {
  const { error } = await fetchDeleteMessage(id);
  if (error) return;
  window.$message?.success($t('common.deleteSuccess'));
  fetchData();
}

async function handleAudit(id: CommonType.IdType, status: string) {
  const { error } = await fetchAuditMessage(id, status as Api.Cms.AuditStatus);
  if (error) return;
  window.$message?.success(status === '1' ? '审核通过' : '审核驳回');
  fetchData();
}

async function handleBatchAudit(status: string) {
  if (selectedRowKeys.value.length === 0) {
    window.$message?.warning('请先选择要审核的留言');
    return;
  }
  const { error } = await fetchBatchAuditMessage(selectedRowKeys.value, status as Api.Cms.AuditStatus);
  if (error) return;
  window.$message?.success('批量审核成功');
  selectedRowKeys.value = [];
  fetchData();
}

async function handleSubmitReply() {
  if (!currentMessage.value || !replyContent.value.trim()) {
    window.$message?.warning('请输入回复内容');
    return;
  }
  const { error } = await fetchReplyMessage({
    id: currentMessage.value.id!,
    replyContent: replyContent.value
  });
  if (error) return;
  window.$message?.success('回复成功');
  detailModalVisible.value = false;
  fetchData();
}

fetchData();
</script>

<template>
  <div class="h-full flex-col-stretch gap-16px">
    <NCard :bordered="false" size="small" class="card-wrapper">
      <NForm inline label-placement="left" :show-feedback="false">
        <NGrid :cols="4" :x-gap="12" :collapsed="false">
          <NFormItem label="关键词" path="keyword">
            <NInput
              v-model:value="searchParams.keyword"
              placeholder="请输入留言标题/内容搜索"
              clearable
              @keyup.enter="handleSearch"
            />
          </NFormItem>
          <NFormItem label="留言类型" path="messageType">
            <NSelect
              v-model:value="searchParams.messageType"
              :options="[
                { label: '全部', value: null },
                { label: '建议', value: '1' },
                { label: '咨询', value: '2' },
                { label: '投诉', value: '3' },
                { label: '其他', value: '4' }
              ]"
              placeholder="请选择类型"
              clearable
              class="w-full"
            />
          </NFormItem>
          <NFormItem label="审核状态" path="auditStatus">
            <NSelect
              v-model:value="searchParams.auditStatus"
              :options="[
                { label: '全部', value: null },
                { label: '待审核', value: '0' },
                { label: '已通过', value: '1' },
                { label: '已驳回', value: '2' }
              ]"
              placeholder="请选择状态"
              clearable
              class="w-full"
            />
          </NFormItem>
          <NFormItem>
            <NSpace>
              <NButton type="primary" @click="handleSearch">
                <template #icon><icon-material-symbols:search /></template>
                {{ $t('common.search') }}
              </NButton>
              <NButton @click="handleReset">
                <template #icon><icon-material-symbols:refresh /></template>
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
          <span>{{ $t('page.cms.message.title') || '留言列表' }}</span>
          <NTag type="info" size="small">{{ pagination.total }} 条</NTag>
        </NSpace>
      </template>
      <template #header-extra>
        <NSpace v-if="hasAuth('cms:message:audit')">
          <NButton type="success" size="small" :disabled="selectedRowKeys.length === 0" @click="handleBatchAudit('1')">
            <template #icon><icon-material-symbols:check-circle-outline /></template>
            批量通过
          </NButton>
          <NButton type="warning" size="small" :disabled="selectedRowKeys.length === 0" @click="handleBatchAudit('2')">
            <template #icon><icon-material-symbols:cancel-outline /></template>
            批量驳回
          </NButton>
        </NSpace>
      </template>

      <NDataTable
        v-model:checked-row-keys="selectedRowKeys"
        :loading="loading"
        :columns="columns"
        :data="tableData"
        :row-key="row => row.id"
        :scroll-x="1400"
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
      v-model:show="detailModalVisible"
      preset="card"
      :title="currentMessage?.title || '留言详情'"
      style="width: 700px"
    >
      <template v-if="!currentMessage">
        <NEmpty description="暂无数据" />
      </template>
      <template v-else>
        <div>
          <NAlert type="info" :show-icon="false" class="mb-16px">
            <NSpace vertical>
              <NSpace>
                <NText strong>留言类型：</NText>
                <NTag size="small">
                  {{ { '1': '建议', '2': '咨询', '3': '投诉', '4': '其他' }[currentMessage.messageType] || '其他' }}
                </NTag>
              </NSpace>
              <NSpace>
                <NText strong>留言人：</NText>
                <NText>{{ currentMessage.name }}</NText>
                <NText depth="3">({{ currentMessage.email || currentMessage.phone || '无联系方式' }})</NText>
              </NSpace>
              <NSpace>
                <NText strong>留言时间：</NText>
                <NText depth="3">{{ currentMessage.createTime }}</NText>
              </NSpace>
              <NSpace>
                <NText strong>IP地址：</NText>
                <NText depth="3">{{ currentMessage.ip }}</NText>
              </NSpace>
            </NSpace>
          </NAlert>

          <NDivider>留言内容</NDivider>
          <div class="message-content rounded bg-gray-100 p-16px">{{ currentMessage.content }}</div>

          <NDivider>回复内容</NDivider>
          <NInput
            v-model:value="replyContent"
            type="textarea"
            :rows="4"
            placeholder="请输入回复内容..."
            :maxlength="500"
            show-count
          />
        </div>
      </template>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="detailModalVisible = false">关闭</NButton>
          <NButton type="primary" @click="handleSubmitReply">
            <template #icon><icon-material-symbols:send /></template>
            提交回复
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped lang="scss">
.message-content {
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
