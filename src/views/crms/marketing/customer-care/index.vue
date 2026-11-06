<script setup lang="ts">
/**
 * 客户关怀（结构级 1:1 对齐原型《客户关怀》与《祝福记录》）
 *
 * 20261028-chenweihua：这一页逐项照原型抄，差异都写在这里：
 *
 * <p><b>页签</b>：客户生日查询 / 祝福发送记录。
 * 这两个页签在原型里是两张页面（《客户关怀》停在第一档、《祝福记录》停在第二档），
 * 页面骨架完全一样，所以合成一个页面、两个页签，各自一套筛选行与列。
 *
 * <p><b>页签行右侧</b>：启用生日自动祝福 / 功能设置 / 启用节假日自动祝福 / 功能设置。
 * 两个「功能设置」分别跳到《生日自动祝福功能设置》《节假日自动祝福功能设置》两页。
 *
 * <p><b>客户生日查询档</b>：筛选 7天内过生日客户 / 客户状态 / 客户类型 / 客户星级 / 状态；
 * 列 客户名称 / 客户星级 / 联系人 / 生日 / 状态 / 操作（动作跟状态走）。
 *
 * <p><b>祝福发送记录档</b>：筛选 发送时间 / 祝福类型 / 发送方式 / 发送状态；
 * 列 客户名称 / 联系人 / 祝福类型 / 发送方式 / 接收号码或邮件地址 / 发送状态 / 发送时间。
 *
 * <p><b>关怀记录本身由系统按生日 / 节假日生成</b>，页面不提供新建，只提供处理与忽略 ——
 * 手工新增一条关怀记录，等于凭空造一件要干的活。
 *
 * <p><b>已知差距</b>：
 * - 「客户状态 / 客户类型 / 客户星级」后端关怀查询没有这三个入参（字段挂在客户档案上），筛选位保留但禁用；
 * - 「7天内过生日客户」后端没有生日区间入参，当前只对已加载的这一页过滤；
 * - 祝福发送记录档的「发送时间」后端只有一组落在生日上的日期区间，当前只对已加载的这一页过滤；
 * - 底栏保留了「导出」：原型这一页没有导出按钮，但后端确实有 customer-care 导出器，
 *   留着比去掉更实用，导出范围跟当前筛选一致。
 *
 * <p><b>20261102-chenweihua（BP-07）</b>：
 * - 「接收号码或邮件地址」与「发送状态」两列已有数据源（关怀表补了 receiver / send_status），
 *   处理关怀时由服务端按渠道落库，没有结果的行显示「—」；
 * - 「发送状态」筛选位从禁用改为可用；
 * - 两个「自动祝福」开关接后端配置行的 enabled，与《祝福记录》页那两个开关同源。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { crmCustomerCareApi, handleCrmCustomerCare } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import type { CrmCareSendStatus, CrmCareStatus, CrmCustomerCare } from '@/types/api/crms';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import { MARKETING_PERMS } from '@/views/crms/marketing/perms';
import { useBlessingAutoSwitches } from '@/views/crms/marketing/blessing/blessingSwitch';
import { crmScrollX } from '@/views/crms/utils/column';
import { crmScopeWithoutTabs } from '@/views/crms/utils/crm-scope';
import CustomerCareFilterBar from './components/CustomerCareFilterBar.vue';
import CustomerCareHandleModal from './components/CustomerCareHandleModal.vue';
import CustomerCareWishFilterBar from './components/CustomerCareWishFilterBar.vue';
import { buildCustomerCareColumns } from './customerCareColumns';
import { buildCustomerCareWishColumns } from './customerCareWishColumns';
import { buildCustomerCareQuery, createCustomerCareFilters, daysUntilBirthday } from './customerCareFilters';
import type { CustomerCareFilterValue } from './customerCareFilters';
import {
  buildCustomerCareWishQuery,
  createCustomerCareWishFilters,
  filterCareWishRowsBySendTime
} from './customerCareWish';
import type { CustomerCareWishFilterValue } from './customerCareWish';

defineOptions({ name: 'CrmCustomerCareList' });

/** 页签：客户生日查询 / 祝福发送记录 */
type CareTabKey = 'birthday' | 'wish';

const CARE_TABS: { key: CareTabKey; label: string }[] = [
  { key: 'birthday', label: '客户生日查询' },
  { key: 'wish', label: '祝福发送记录' }
];

/** 自动祝福开关所在的设置页路由 */
const CARE_SETTING_ROUTES: Record<'birthday' | 'holiday', string> = {
  birthday: '/crms/marketing/care-setting/birthday',
  holiday: '/crms/marketing/care-setting/holiday'
};

const router = useRouter();
const message = useMessage();
const { hasAuth, hasRole } = useAuth();
const store = useCrmStore();

/** 数据范围口径：管理员看全部关怀，其余只看自己名下客户的（关怀的归属冗余自客户） */
const careScope = computed(() => crmScopeWithoutTabs(hasRole(['superadmin', 'admin'])));

const activeTab = ref<CareTabKey>('birthday');
const rows = ref<CrmCustomerCare[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref<CustomerCareFilterValue>(createCustomerCareFilters());
/** 祝福发送记录档的筛选态（与生日查询档分开，两档的筛选位本来就不一样） */
const wishFilters = ref<CustomerCareWishFilterValue>(createCustomerCareWishFilters());

/**
 * 两个自动祝福开关。
 *
 * 20261102-chenweihua（BP-07）：后端已有自动祝福配置表，
 * 开关写的是配置行的 enabled —— 与《祝福记录》页那两个开关是同一条记录，
 * 两页共用 useBlessingAutoSwitches，免得一边开着另一边关着。
 */
const { birthdayEnabled, holidayEnabled, load: loadSwitches, setEnabled } = useBlessingAutoSwitches();

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    if (activeTab.value === 'wish') {
      const query = buildCustomerCareWishQuery(wishFilters.value, page.value, pageSize.value);
      query.scope = careScope.value;
      const res = await crmCustomerCareApi.page(query);
      rows.value = res.rows;
      total.value = res.total;
      return;
    }
    const query = buildCustomerCareQuery(filters.value, page.value, pageSize.value);
    query.scope = careScope.value;
    // 客户生日查询档只看生日类关怀 —— 页签本身就是这个口径
    query.careType = 'birthday';
    const res = await crmCustomerCareApi.page(query);
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = createCustomerCareFilters();
  wishFilters.value = createCustomerCareWishFilters();
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleTabChange(value: string): void {
  activeTab.value = value as CareTabKey;
  checkedRowKeys.value = [];
  page.value = 1;
  loadData().catch(() => undefined);
}

function handlePageChange(next: number): void {
  page.value = next;
  loadData().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadData().catch(() => undefined);
}

/* ---------------- 自动祝福开关 ---------------- */

function onBirthdayAutoChange(value: boolean): void {
  setEnabled('birthday', value).catch(() => undefined);
}

function onHolidayAutoChange(value: boolean): void {
  setEnabled('holiday', value).catch(() => undefined);
}

function goCareSetting(kind: 'birthday' | 'holiday'): void {
  router.push(CARE_SETTING_ROUTES[kind]);
}

/**
 * 表格真正展示的行。
 *
 * 20261028-chenweihua：「7天内过生日客户」后端没有生日区间入参，只在前端对已加载的这一页过滤；
 * 祝福发送记录档的「发送时间」同理。
 */
const displayRows = computed<CrmCustomerCare[]>(() => {
  if (activeTab.value === 'wish') {
    return filterCareWishRowsBySendTime(rows.value, wishFilters.value);
  }
  const within = filters.value.birthdayWithinDays;
  if (!within) return rows.value;
  return rows.value.filter(row => {
    const remain = daysUntilBirthday(row.birthday);
    return remain !== null && remain <= within;
  });
});

/* ---------------- 处理弹窗 ---------------- */

const handleShow = ref(false);
const handlingCare = ref<CrmCustomerCare | null>(null);
const submitting = ref(false);

function openHandle(row: CrmCustomerCare): void {
  handlingCare.value = row;
  handleShow.value = true;
}

async function submitHandle(payload: {
  status: CrmCareStatus;
  wishContent: string | null;
  sendChannel: string | null;
  receiver: string | null;
  sendStatus: CrmCareSendStatus | null;
}): Promise<void> {
  const target = handlingCare.value;
  if (!target) return;
  submitting.value = true;
  try {
    await handleCrmCustomerCare(target.id, payload);
    message.success('关怀已处理');
    handleShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/** 忽略：后端没有单独的忽略动作，这里走处理动作把状态置成已忽略 */
function handleIgnore(row: CrmCustomerCare): void {
  handleCrmCustomerCare(row.id, { status: 'ignored', wishContent: null, sendChannel: null })
    .then(() => {
      message.success('已忽略该条关怀');
      store.bump();
    })
    .catch(() => {
      // 20261026-chenweihua：请求层已冒泡。
    });
}

/**
 * 撤销：已处理的关怀退回到未处理。
 *
 * 20261028-chenweihua：后端状态机允许「已处理 → 未处理」，撤销时要把处理痕迹一起清掉，
 * 否则状态写着未处理、处理人却还挂着。
 */
function handleRevoke(row: CrmCustomerCare): void {
  handleCrmCustomerCare(row.id, { status: 'unhandled', wishContent: null, sendChannel: null })
    .then(() => {
      message.success('已撤销该条关怀的处理结果');
      store.bump();
    })
    .catch(() => {
      // 20261026-chenweihua：请求层已冒泡。
    });
}

/* ---------------- 行内跳转 ---------------- */

function goCustomerDetail(row: CrmCustomerCare, tab: string): void {
  if (!row.customerId) {
    message.warning('这条关怀记录没有关联客户');
    return;
  }
  router.push({ path: '/crms/customer/detail', query: { id: row.customerId, tab } });
}

/* ---------------- 更多操作⌄（勾选行生效） ---------------- */

const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  // 原型《客户关怀》底栏的「更多操作」只有「忽略」一项；祝福发送记录档没有可批量执行的动作
  if (activeTab.value === 'birthday' && hasAuth(MARKETING_PERMS.customerCare.edit.code)) {
    options.push({ label: '忽略', key: 'ignore' });
  }
  return options;
});

function selectedRows(): CrmCustomerCare[] {
  return displayRows.value.filter(row => checkedRowKeys.value.includes(row.id));
}

function handleMoreSelect(key: string): void {
  const targets = selectedRows();
  if (!targets.length) {
    message.warning('至少需选择1条数据');
    return;
  }
  if (key === 'ignore') {
    targets.forEach(row => handleIgnore(row));
  }
}

/* ---------------- 全选 / 反选 ---------------- */

function handleSelectAll(): void {
  checkedRowKeys.value = displayRows.value.map(row => row.id);
}

function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = displayRows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

/* ---------------- 列 ---------------- */

const baseColumns = computed(() =>
  buildCustomerCareColumns({
    onContact: row => goCustomerDetail(row, 'contact'),
    onFollowup: row => goCustomerDetail(row, 'followup'),
    onHandle: hasAuth(MARKETING_PERMS.customerCare.edit.code) ? row => openHandle(row) : undefined,
    onIgnore: hasAuth(MARKETING_PERMS.customerCare.edit.code) ? row => handleIgnore(row) : undefined,
    onEdit: hasAuth(MARKETING_PERMS.customerCare.edit.code) ? row => openHandle(row) : undefined,
    onRevoke: hasAuth(MARKETING_PERMS.customerCare.edit.code) ? row => handleRevoke(row) : undefined
  })
);

const wishColumns = useCrmListColumns({
  baseColumns: computed(() => buildCustomerCareWishColumns()),
  module: 'customer-care',
  list: 'wish',
  selection: true
});

const {
  columns,
  defs: columnDefs,
  state: columnState,
  exportColumns
} = useCrmListColumns({
  baseColumns,
  module: 'customer-care',
  list: 'birthday',
  fixedKeys: ['action'],
  selection: true
});

/** 当前页签用的列 */
const currentColumns = computed(() => (activeTab.value === 'wish' ? wishColumns.columns.value : columns.value));

/** 当前页签用的列定义（列设置面板） */
const currentColumnDefs = computed(() => (activeTab.value === 'wish' ? wishColumns.defs.value : columnDefs.value));

/** 当前页签用的导出列 */
const currentExportColumns = computed(() =>
  activeTab.value === 'wish' ? wishColumns.exportColumns.value : exportColumns.value
);

const rowKey = (row: CrmCustomerCare): string => row.id;

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  loadData().catch(() => undefined);
  loadSwitches().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="客户关怀" description="生日与节假日关怀的处理记录">
    <div class="crm-customer-care__head">
      <NTabs :value="activeTab" type="line" class="crm-customer-care__tabs" @update:value="handleTabChange">
        <NTabPane v-for="tab in CARE_TABS" :key="tab.key" :name="tab.key">
          <template #tab>{{ tab.label }}</template>
        </NTabPane>
      </NTabs>

      <NSpace :size="8" align="center" class="crm-customer-care__switches">
        <NSwitch :value="birthdayEnabled" @update:value="onBirthdayAutoChange" />
        <NText>启用生日自动祝福</NText>
        <NButton size="small" @click="goCareSetting('birthday')">功能设置</NButton>
        <NSwitch :value="holidayEnabled" @update:value="onHolidayAutoChange" />
        <NText>启用节假日自动祝福</NText>
        <NButton size="small" @click="goCareSetting('holiday')">功能设置</NButton>
      </NSpace>
    </div>

    <CustomerCareFilterBar
      v-if="activeTab === 'birthday'"
      :filters="filters"
      @update:filters="v => (filters = v)"
      @search="handleSearch"
      @reset="handleReset"
    />
    <CustomerCareWishFilterBar
      v-else
      :filters="wishFilters"
      @update:filters="v => (wishFilters = v)"
      @search="handleSearch"
      @reset="handleReset"
    />

    <NAlert
      v-if="activeTab === 'birthday' && filters.birthdayWithinDays"
      type="warning"
      :bordered="false"
      size="small"
      class="crm-customer-care__tip"
    >
      后端关怀记录查询没有生日区间入参，「7天内过生日客户」当前只对已加载的这一页生效。
    </NAlert>
    <NAlert
      v-else-if="activeTab === 'wish' && wishFilters.sendDateRange"
      type="warning"
      :bordered="false"
      size="small"
      class="crm-customer-care__tip"
    >
      后端关怀记录查询的日期区间落在生日上，没有发送时间入参，这一项当前只对已加载的这一页生效。
    </NAlert>

    <CrmListToolbar
      module="customer-care"
      :list="activeTab === 'wish' ? 'wish' : 'birthday'"
      :column-state="activeTab === 'wish' ? wishColumns.state.value : columnState"
      :query="activeTab === 'wish' ? wishFilters : filters"
      :export-columns="currentExportColumns"
      export-file-name="客户关怀"
      :column-defs="currentColumnDefs"
      :show-add="false"
      :show-import="false"
      :show-sort="false"
      :show-column-setting="false"
      :show-batch-edit="false"
      :show-view-switch="false"
      @update:column-state="
        v => {
          if (activeTab === 'wish') wishColumns.state.value = v;
          else columnState = v;
        }
      "
    />

    <NDataTable
      class="crm-customer-care__table"
      size="small"
      :bordered="false"
      :checked-row-keys="checkedRowKeys"
      :columns="currentColumns"
      :data="displayRows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="crmScrollX(currentColumns)"
      remote
      :pagination="false"
      @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
    >
      <template #empty>
        <NEmpty description="暂无客户关怀记录" size="small" />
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
        <NDropdown v-if="moreOptions.length" :options="moreOptions" trigger="click" @select="handleMoreSelect">
          <NButton size="small">
            更多操作
            <template #icon>
              <span>▾</span>
            </template>
          </NButton>
        </NDropdown>
        <NTooltip v-else>
          <template #trigger>
            <NButton size="small" disabled>
              更多操作
              <template #icon>
                <span>▾</span>
              </template>
            </NButton>
          </template>
          这一档没有可以批量执行的动作
        </NTooltip>
      </template>
    </CrmListFooter>

    <CustomerCareHandleModal
      :show="handleShow"
      :care="handlingCare"
      :submitting="submitting"
      @update:show="v => (handleShow = v)"
      @submit="submitHandle"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-customer-care__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.crm-customer-care__tabs {
  margin-bottom: 12px;
}

.crm-customer-care__switches {
  margin-bottom: 12px;
}

.crm-customer-care__tip {
  margin-bottom: 12px;
}
</style>
