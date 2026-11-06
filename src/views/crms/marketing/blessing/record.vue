<script setup lang="ts">
/**
 * 祝福记录（结构级 1:1 对齐原型《祝福记录》）
 *
 * 20261029-chenweihua：这一页逐项照原型抄，差异都写在这里：
 *
 * <p><b>页签</b>：客户生日查询 / 祝福发送记录。
 * 「客户生日查询」那一档在《客户关怀》页里（那一页把两档做成一个页面的两个页签），
 * 所以这里点它跳到《客户关怀》页。
 *
 * <p><b>页签行右侧</b>：启用生日自动祝福 / 功能设置 / 启用节假日自动祝福 / 功能设置，
 * 两个「功能设置」分别跳到《生日自动祝福功能设置》《节假日自动祝福功能设置》。
 *
 * <p><b>筛选行</b>：发送时间 / 祝福类型 / 发送方式 / 发送状态 / 查询 / 重置。
 *
 * <p><b>列</b>：客户名称 / 联系人 / 祝福类型 / 发送方式 / 接收号码或邮件地址 / 发送状态 / 发送时间。
 *
 * <p><b>底栏</b>：全选 / 反选 / 更多操作⌄（忽略）+ 分页器。
 *
 * <p><b>20261102-chenweihua：数据源接后端（BP-07）</b> ——
 * 祝福发送记录落在客户关怀表上（关怀记录处理完就带上了接收地址与发送结果），
 * 所以这一页与《客户关怀》的「祝福发送记录」页签是同一批数据：
 * 筛选态、查询构造、列定义三样都直接复用 customer-care 目录下的那一份，
 * 两页各写一份，筛选口径迟早会分叉。
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { crmCustomerCareApi, handleCrmCustomerCare } from '@/service/api/crms';
import { useAuth } from '@/hooks/business/auth';
import type { CrmCustomerCare } from '@/types/api/crms';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import CustomerCareWishFilterBar from '@/views/crms/marketing/customer-care/components/CustomerCareWishFilterBar.vue';
import { buildCustomerCareWishColumns } from '@/views/crms/marketing/customer-care/customerCareWishColumns';
import {
  buildCustomerCareWishQuery,
  createCustomerCareWishFilters,
  filterCareWishRowsBySendTime
} from '@/views/crms/marketing/customer-care/customerCareWish';
import type { CustomerCareWishFilterValue } from '@/views/crms/marketing/customer-care/customerCareWish';
import { useBlessingAutoSwitches } from '@/views/crms/marketing/blessing/blessingSwitch';
import { crmScrollX } from '@/views/crms/utils/column';
import { crmScopeWithoutTabs } from '@/views/crms/utils/crm-scope';

defineOptions({ name: 'CrmBlessRecordList' });

const router = useRouter();
const message = useMessage();
const { hasRole } = useAuth();

/** 页签：客户生日查询 / 祝福发送记录 */
const TABS: { key: string; label: string }[] = [
  { key: 'birthday', label: '客户生日查询' },
  { key: 'wish', label: '祝福发送记录' }
];

/** 当前页签（祝福发送记录） */
const activeTab = ref('wish');

/** 自动祝福开关所在的设置页路由 */
const SETTING_ROUTES: Record<'birthday' | 'holiday', string> = {
  birthday: '/crms/marketing/blessing/birthday',
  holiday: '/crms/marketing/blessing/holiday'
};

/** 客户关怀页（客户生日查询那一档在这里） */
const CUSTOMER_CARE_ROUTE = '/crms/marketing/customer-care';

/** 自动祝福总开关（后端 blessing config 的 enabled） */
const { birthdayEnabled, holidayEnabled, load: loadSwitches, setEnabled } = useBlessingAutoSwitches();

/** 祝福发送记录 */
const rows = ref<CrmCustomerCare[]>([]);
/** 总条数 */
const total = ref(0);
/** 加载中 */
const loading = ref(false);
/** 筛选态 */
const filters = ref<CustomerCareWishFilterValue>(createCustomerCareWishFilters());
/** 分页 */
const page = ref(1);
const pageSize = ref(10);
/** 勾选行 */
const checkedRowKeys = ref<string[]>([]);

/** 开关旁的提示（原型问号图标里的说明） */
const SWITCH_TIP =
  '启用生日自动祝福和节假日自动祝福后，到了客户生日和设定的节假日，系统将自动把设置好的内容发送给客户(邮件和短信)。';

/** 表格列 */
const columns = computed(() => buildCustomerCareWishColumns());

/** 行 key */
const rowKey = (row: CrmCustomerCare): string => row.id;

/**
 * 真正展示的行。
 *
 * 20261102-chenweihua：「发送时间」后端没有入参，只对已加载的这一页过滤。
 */
const displayRows = computed(() => filterCareWishRowsBySendTime(rows.value, filters.value));

/** 底栏「更多操作」的选项（Axure 注释：忽略，至少需选择 1 条数据） */
const moreOptions = [{ label: '忽略', key: 'ignore' }];

/** 拉祝福发送记录 */
async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const query = buildCustomerCareWishQuery(filters.value, page.value, pageSize.value);
    query.scope = crmScopeWithoutTabs(hasRole(['superadmin', 'admin']));
    const res = await crmCustomerCareApi.page(query);
    rows.value = res?.rows ?? [];
    total.value = Number(res?.total ?? 0);
  } catch {
    // 20261102-chenweihua：请求层已冒泡；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

function handleTabChange(value: string): void {
  if (value === 'wish') return;
  router.push(CUSTOMER_CARE_ROUTE);
}

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = createCustomerCareWishFilters();
  page.value = 1;
  loadData().catch(() => undefined);
}

function onBirthdayAutoChange(value: boolean): void {
  setEnabled('birthday', value).catch(() => undefined);
}

function onHolidayAutoChange(value: boolean): void {
  setEnabled('holiday', value).catch(() => undefined);
}

function goSetting(kind: 'birthday' | 'holiday'): void {
  router.push(SETTING_ROUTES[kind]);
}

function handleSelectAll(): void {
  checkedRowKeys.value = displayRows.value.map(row => row.id);
}

function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = displayRows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

/**
 * 忽略：把勾选的记录置成「已忽略」。
 *
 * 20261102-chenweihua：后端没有单独的忽略动作，走处理动作改状态 ——
 * 忽略会清掉接收地址与发送结果，所以列里的值随之消失是对的（记录已被作废）。
 */
function handleMoreSelect(key: string): void {
  if (key !== 'ignore') return;
  const targets = displayRows.value.filter(row => checkedRowKeys.value.includes(row.id));
  if (!targets.length) {
    message.warning('至少需选择1条数据');
    return;
  }
  targets.forEach(row => {
    handleCrmCustomerCare(row.id, { status: 'ignored', wishContent: null, sendChannel: null })
      .then(() => {
        message.success('已忽略');
      })
      .catch(() => {
        // 20261102-chenweihua：请求层已冒泡。
      });
  });
  checkedRowKeys.value = [];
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

onMounted(() => {
  loadData().catch(() => undefined);
  loadSwitches().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="祝福记录" description="自动祝福的发送记录与开关">
    <div class="crm-bless-record__head">
      <NTabs :value="activeTab" type="line" class="crm-bless-record__tabs" @update:value="handleTabChange">
        <NTabPane v-for="tab in TABS" :key="tab.key" :name="tab.key">
          <template #tab>{{ tab.label }}</template>
        </NTabPane>
      </NTabs>

      <NSpace :size="8" align="center" class="crm-bless-record__switches">
        <NCheckbox :checked="birthdayEnabled" @update:checked="onBirthdayAutoChange">启用生日自动祝福</NCheckbox>
        <NButton size="small" @click="goSetting('birthday')">功能设置</NButton>
        <NCheckbox :checked="holidayEnabled" @update:checked="onHolidayAutoChange">启用节假日自动祝福</NCheckbox>
        <NButton size="small" @click="goSetting('holiday')">功能设置</NButton>
        <NTooltip>
          <template #trigger>
            <NButton text size="small">?</NButton>
          </template>
          {{ SWITCH_TIP }}
        </NTooltip>
      </NSpace>
    </div>

    <CustomerCareWishFilterBar
      :filters="filters"
      @update:filters="v => (filters = v)"
      @search="handleSearch"
      @reset="handleReset"
    />

    <NDataTable
      size="small"
      :bordered="false"
      :checked-row-keys="checkedRowKeys"
      :columns="columns"
      :data="displayRows"
      :loading="loading"
      :pagination="false"
      :row-key="rowKey"
      :scroll-x="crmScrollX(columns)"
      @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
    >
      <template #empty>
        <NEmpty description="暂无祝福发送记录" size="small" />
      </template>
    </NDataTable>

    <!--
      20261029-chenweihua：底栏用共享的 CrmListFooter ——
      原型底栏那一行的「10条/页」就是 Naive UI 的每页条数下拉（NPagination 的 show-size-picker），
      「条/页」这个单位文案由组件自带的语言包给出，页面不再自己画一份。
    -->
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
          <NButton size="small" :disabled="!checkedRowKeys.length">
            更多操作
            <template #icon>
              <span>▾</span>
            </template>
          </NButton>
        </NDropdown>
      </template>
    </CrmListFooter>
  </CrmPageShell>
</template>

<style scoped>
.crm-bless-record__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.crm-bless-record__tabs {
  margin-bottom: 12px;
}

.crm-bless-record__switches {
  margin-bottom: 12px;
}
</style>
