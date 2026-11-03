<script setup lang="ts">
/**
 * 内部消息
 *
 * 20261027-chenweihua：原型《内部消息》版面是「筛选行 → 消息表 → 底栏」，
 * 列四项：消息标题 / 接收时间 / 状态 / 操作（删除）；
 * 底栏「更多操作⌄」两项：标为已读 / 删除记录。
 *
 * <p>数据复用平台既有的站内信表（`fe_oa_notice`，走 `/admin/oanotice/findPcTotalNoticeList`），
 * 不新建 CRM 专表 —— 工单指派、任务指派这些消息本来就该出现在同一个消息中心。
 *
 * <p><b>已知差距（后端缺接口 / 缺入参）</b>：
 * - 「接收时间」筛选：后端站内信查询没有时间区间入参，这一项当前只对已加载的这一页生效；
 * - 「删除记录」：后端站内信没有删除端点，菜单项保留但禁用并写明；
 * - 「业务类型」对应后端的 module_code，取值以后端实际登记的模块编码为准。
 */
import { computed, h, onMounted, ref } from 'vue';
import { NButton, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchMessageList, markMessageAsRead } from '@/service/api/notification';
import type { SysMessage } from '@/service/api/notification';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { formatCrmDateTime } from '@/views/crms/utils/format';
import { CRM_MESSAGE_PERMS } from '@/views/crms/config/perms';

/** 已读状态选项（原型：全部 / 未读 / 已读） */
const READ_STATUS_OPTIONS: { label: string; value: '' | '0' | '1' }[] = [
  { label: '全部', value: '' },
  { label: '未读', value: '0' },
  { label: '已读', value: '1' }
];

/**
 * 业务类型选项（原型：客户 / 联系人 / 商机 / 订单 / 回款 / 退款 / 费用 / 工单 / 报告）。
 *
 * 20261027-chenweihua：值对应后端站内信的 module_code。
 */
const BIZ_TYPE_OPTIONS = [
  { label: '全部', value: '' },
  { label: '客户', value: 'customer' },
  { label: '联系人', value: 'contact' },
  { label: '商机', value: 'opportunity' },
  { label: '订单', value: 'order' },
  { label: '回款', value: 'payment' },
  { label: '退款', value: 'refund' },
  { label: '费用', value: 'expense' },
  { label: '工单', value: 'workOrder' },
  { label: '报告', value: 'workReport' }
];

defineOptions({ name: 'CrmConfigMessage' });

const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();

/** 列表数据 */
const rows = ref<SysMessage[]>([]);
/** 总条数 */
const total = ref(0);
/** 加载中 */
const loading = ref(false);
/** 当前页 */
const page = ref(1);
/** 每页条数 */
const pageSize = ref(10);
/** 勾选行 */
const checkedRowKeys = ref<string[]>([]);

/** 筛选态 */
const readFlag = ref<'' | '0' | '1'>('');
const bizType = ref('');
const receiveRange = ref<[number, number] | null>(null);

/** 有查看权限 */
const canView = computed(() => hasAuth(CRM_MESSAGE_PERMS.list.code));

/** 接收时间区间（后端没有时间入参，只对当前页生效） */
function inReceiveRange(row: SysMessage): boolean {
  if (!receiveRange.value) return true;
  const text = row.createDate || row.createTime;
  if (!text) return true;
  const at = new Date(text.replace(' ', 'T')).getTime();
  if (Number.isNaN(at)) return true;
  return at >= receiveRange.value[0] && at <= receiveRange.value[1];
}

/** 取数 */
async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await fetchMessageList({
      readFlag: readFlag.value,
      moduleCode: bizType.value,
      pageNo: page.value,
      pageSize: pageSize.value
    });
    const list = res.data?.data ?? [];
    rows.value = list.filter(inReceiveRange);
    total.value = res.data?.totalCount ?? list.length;
  } catch {
    // 20261027-chenweihua：失败已由请求层冒泡；这里保留原数据不塞空数组。
  } finally {
    loading.value = false;
  }
}

/** 查询 */
function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 重置 */
function handleReset(): void {
  readFlag.value = '';
  bizType.value = '';
  receiveRange.value = null;
  page.value = 1;
  loadData().catch(() => undefined);
}
/** 标为已读（逐条调用后端已读端点） */
async function markRowsRead(targets: SysMessage[]): Promise<void> {
  const ids = targets.map(row => row.id).filter((id): id is number => typeof id === 'number');
  if (!ids.length) return;
  await Promise.allSettled(ids.map(id => markMessageAsRead(id)));
}

/** 底栏「更多操作」 */
const moreOptions = computed(() => {
  const options: { label: string; key: string; disabled?: boolean }[] = [];
  options.push({ label: '标为已读', key: 'read' });
  // 20261027-chenweihua：后端站内信没有删除端点，菜单项保留但禁用并说明。
  options.push({ label: '删除记录', key: 'remove', disabled: true });
  return options;
});

function handleMoreSelect(key: string): void {
  if (key !== 'read') return;
  const targets = rows.value.filter(row => checkedRowKeys.value.includes(String(row.id)));
  if (!targets.length) {
    message.warning('至少需选择1条数据');
    return;
  }
  dialog.info({
    title: '标为已读',
    content: `确认将勾选的 ${targets.length} 条消息标为已读？`,
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: async () => {
      await markRowsRead(targets);
      message.success(`已标为已读 ${targets.length} 条`);
      checkedRowKeys.value = [];
      loadData().catch(() => undefined);
    }
  });
}

/** 全选 / 反选 */
function handleSelectAll(): void {
  checkedRowKeys.value = rows.value.map(row => String(row.id));
}

function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = rows.value.filter(row => !selected.has(String(row.id))).map(row => String(row.id));
}

/** 表格列 */
const columns: DataTableColumns<SysMessage> = [
  { title: '消息标题', key: 'content', width: 320, ellipsis: { tooltip: true } },
  {
    title: '接收时间',
    key: 'createDate',
    width: 170,
    render: row => formatCrmDateTime(row.createDate || row.createTime)
  },
  {
    title: '状态',
    key: 'readFlag',
    width: 100,
    render: row => (row.readFlag === '1' ? '已读' : '未读')
  },
  {
    title: '操作',
    key: 'action',
    width: 120,
    fixed: 'right',
    render: row =>
      h(
        NButton,
        {
          size: 'small',
          text: true,
          type: 'error',
          onClick: () => message.warning(`后端站内信暂未提供删除端点，无法删除「${row.content ?? ''}」`)
        },
        { default: () => '删除' }
      )
  }
];

const rowKey = (row: SysMessage): string => String(row.id);

function handlePageChange(next: number): void {
  page.value = next;
  loadData().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadData().catch(() => undefined);
}

onMounted(() => {
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="内部消息" description="工单、任务、审批等业务触发的站内消息">
    <NAlert v-if="!canView" type="warning" :bordered="false">
      当前账号没有查看内部消息的权限（{{ CRM_MESSAGE_PERMS.list.code }}）。
    </NAlert>

    <template v-else>
      <div class="crm-message__filter crm-filter-row">
        <NSelect
          :value="readFlag"
          :options="READ_STATUS_OPTIONS"
          class="crm-message__item"
          @update:value="(v: '' | '0' | '1') => (readFlag = v)"
        />
        <NDatePicker
          type="daterange"
          clearable
          :value="receiveRange"
          placeholder="接收时间"
          class="crm-message__range"
          @update:value="(v: [number, number] | null) => (receiveRange = v)"
        />
        <NSelect
          :value="bizType"
          :options="BIZ_TYPE_OPTIONS"
          class="crm-message__item"
          @update:value="(v: string) => (bizType = v)"
        />
        <NButton type="primary" :loading="loading" @click="handleSearch">查询</NButton>
        <NButton @click="handleReset">重置</NButton>
      </div>

      <NAlert type="warning" :bordered="false" size="small" class="crm-message__tip">
        「接收时间」后端站内信查询没有时间区间入参，这一项当前只对已加载的这一页生效；「删除记录」后端暂未提供删除端点。
      </NAlert>

      <NDataTable
        size="small"
        :bordered="false"
        :checked-row-keys="checkedRowKeys"
        :columns="columns"
        :data="rows"
        :loading="loading"
        :row-key="rowKey"
        remote
        :pagination="false"
        @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
      >
        <template #empty>
          <NEmpty description="暂无消息" size="small" />
        </template>
      </NDataTable>

      <CrmListFooter
        :page="page"
        :page-size="pageSize"
        :item-count="total"
        :selected-count="checkedRowKeys.length"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
        @select-all="handleSelectAll"
        @invert="handleInvert"
      >
        <template #actions>
          <NDropdown :options="moreOptions" trigger="click" @select="handleMoreSelect">
            <NButton size="small">
              更多操作
              <template #icon>
                <span>▾</span>
              </template>
            </NButton>
          </NDropdown>
        </template>
      </CrmListFooter>
    </template>
  </CrmPageShell>
</template>

<style scoped>
.crm-message__filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.crm-message__item {
  width: 170px;
}

.crm-message__range {
  width: 240px;
}

.crm-message__tip {
  margin-bottom: 8px;
}
</style>
