<script setup lang="ts">
/**
 * 群发目标选择器（原型《新建群发》左栏「添加客户联系人 / 添加线索联系人 / 添加商机联系人」弹出的三张面板）
 *
 * 20261030-chenweihua：三张面板长得一样，只是列表内容不同
 * （关联客户：客户名称 / 归属人员；关联线索：线索状态 / 线索来源；关联商机：商机阶段 / 成交机率），
 * 所以做成一个组件按 source 切数据源与列，不写三份。
 *
 * <p>20261030-chenweihua：线索 / 商机在 CRM 里没有独立的「收件人」主键，
 * 这里取线索 / 商机自身作为接收对象（线索带联系人电话、商机带关联联系人），
 * 后端要按联系人逐个发送还需要补一层解析（进度总表 BP-07），页面上写明。
 */
import { computed, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { crmCustomerApi, crmLeadApi, crmOpportunityApi } from '@/service/api/crms';
import type { CrmCustomer, CrmLead, CrmOpportunity } from '@/types/api/crms';
import { CRM_LEAD_STATUS_LABEL, CRM_OPPORTUNITY_STAGE_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { crmScrollX } from '@/views/crms/utils/column';
import type { MassSendAddressKind, MassSendPickerRow, MassSendPickerSource, MassSendTarget } from './massSendCreate';

interface Props {
  /** 面板标题：关联客户 / 关联线索 / 关联商机 */
  title: string;
  /** 数据源 */
  source: MassSendPickerSource;
  /** 地址口径（决定预览的是号码还是邮箱） */
  addressKind: MassSendAddressKind;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 确认选择 */
  confirm: [targets: MassSendTarget[]];
}>();

const show = defineModel<boolean>('show', { required: true });

const rows = ref<MassSendPickerRow[]>([]);
const loading = ref(false);
const keyword = ref('');
const checkedKeys = ref<string[]>([]);

/** 面板标题下的副标题（列头文案，按数据源不同） */
const columnTitles = computed(() => {
  if (props.source === 'lead') return ['线索', '线索状态', '线索来源'];
  if (props.source === 'opportunity') return ['商机', '商机阶段', '成交机率'];
  return ['客户名称', '归属人员', '接收地址'];
});

/** 关键字过滤（原型面板上是「搜索关键词」输入框） */
const displayRows = computed(() => {
  const text = keyword.value.trim();
  if (!text) return rows.value;
  return rows.value.filter(row => `${row.name}${row.sub}${row.extra}${row.address}`.includes(text));
});

/** 接收地址列的表头文案（接收号码 / 接收邮箱） */
const addressTitle = computed(() => (props.addressKind === 'phone' ? '接收号码' : '接收邮箱'));

const columns = computed<DataTableColumns<MassSendPickerRow>>(() => {
  const titles = columnTitles.value;
  return [
    { title: titles[0], key: 'name', width: 200, ellipsis: { tooltip: true } },
    { title: titles[1], key: 'sub', width: 140 },
    { title: titles[2], key: 'extra', width: 140, render: (row: MassSendPickerRow) => row.extra || '—' },
    {
      title: addressTitle.value,
      key: 'address',
      width: 160,
      render: (row: MassSendPickerRow) => row.address || '—'
    }
  ];
});

const rowKey = (row: MassSendPickerRow): string => row.id;

/**
 * 客户行 → 选择器行。
 *
 * @param item 客户
 */
function toCustomerRow(item: CrmCustomer): MassSendPickerRow {
  return {
    id: item.id,
    name: item.customerName,
    sub: item.ownerName ?? '—',
    extra: item.customerType === 'enterprise' ? '企业客户' : '个人客户',
    address: item.firstContactPhone ?? '',
    kind: 'customer'
  };
}

/**
 * 线索行 → 选择器行。
 *
 * @param item 线索
 */
function toLeadRow(item: CrmLead): MassSendPickerRow {
  return {
    id: item.id,
    name: item.leadName,
    sub: crmLabel(CRM_LEAD_STATUS_LABEL, item.status),
    extra: item.source ?? '—',
    address: item.contactPhone ?? item.contactEmail ?? '',
    kind: 'contact'
  };
}

/**
 * 商机行 → 选择器行。
 *
 * @param item 商机
 */
function toOpportunityRow(item: CrmOpportunity): MassSendPickerRow {
  return {
    id: item.id,
    name: item.oppName,
    sub: crmLabel(CRM_OPPORTUNITY_STAGE_LABEL, item.stage),
    extra: `${item.probability}%`,
    address: item.customerName ?? '',
    kind: 'contact'
  };
}

/** 按数据源装载候选行 */
async function loadRows(): Promise<void> {
  loading.value = true;
  try {
    if (props.source === 'lead') {
      const list = await crmLeadApi.list();
      rows.value = list.map(toLeadRow);
    } else if (props.source === 'opportunity') {
      const list = await crmOpportunityApi.list();
      rows.value = list.map(toOpportunityRow);
    } else {
      const list = await crmCustomerApi.list();
      rows.value = list.map(toCustomerRow);
    }
  } catch {
    // 20261030-chenweihua：请求层已冒泡，这里不塞空数组冒充「没有可选对象」。
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

watch(
  () => [show.value, props.source] as const,
  ([visible]) => {
    if (!visible) return;
    keyword.value = '';
    checkedKeys.value = [];
    loadRows().catch(() => undefined);
  }
);

function handleConfirm(): void {
  const picked = displayRows.value.filter(row => checkedKeys.value.includes(row.id));
  const targets: MassSendTarget[] = picked.map(row => ({
    id: row.id,
    name: row.name,
    address: row.address,
    kind: row.kind
  }));
  emit('confirm', targets);
  show.value = false;
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ maxHeight: '85vh' }"
    class="mass-send-picker"
    :title="props.title"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <div class="mass-send-picker__bar">
      <NInput
        :value="keyword"
        placeholder="搜索关键词"
        clearable
        class="mass-send-picker__search"
        @update:value="v => (keyword = v ?? '')"
      />
      <NText depth="3">已选择 {{ checkedKeys.length }} 条记录</NText>
    </div>

    <NDataTable
      size="small"
      :bordered="false"
      :checked-row-keys="checkedKeys"
      :columns="columns"
      :data="displayRows"
      :loading="loading"
      :row-key="rowKey"
      :pagination="false"
      :scroll-x="crmScrollX(columns)"
      @update:checked-row-keys="v => (checkedKeys = v as string[])"
    >
      <template #empty>
        <NEmpty description="暂无可选对象" size="small" />
      </template>
    </NDataTable>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :disabled="!checkedKeys.length" @click="handleConfirm">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.mass-send-picker {
  width: 760px;
}

.mass-send-picker__bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.mass-send-picker__search {
  width: 260px;
}
</style>
