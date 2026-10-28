<script setup lang="ts">
/**
 * 选择产品
 *
 * 20261029-chenweihua：原型《选择产品》的结构逐项照抄：
 * - 左侧「产品分类」三级分类树；
 * - 右侧顶部「已选择 N 个产品」+ 产品名称/编号 搜索框；
 * - 右侧产品表 5 列：产品名称 / 产品编号 / 标准单价 / 产品规格 / 备注信息（前两列可排序）；
 * - 右侧底部分页器；
 * - 整页底部「确认报价 >」。
 *
 * <p><b>产品从哪来</b>：CRM 没有产品主数据表（原型里的「产品分类 / 子集分类 / 三级分类」
 * 是 Axure 模板的示例数据，库里没有对应表），后端也没有产品目录接口。
 * 所以本页的产品来源是：
 * ① 当前商机已有的报价产品（进页面时灌进候选集）；
 * ② 用户手工新增的产品（「新增产品」按钮，5 个字段）。
 * 左侧分类树保留结构，但如实标注「后端未接入」，不编一份假分类出来。
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NInput, NInputNumber, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { crmOpportunityApi } from '@/service/api/cmrs';
import { useCrmQuoteStore } from '@/store/modules/cmrs-quote';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';
import type { CrmOpportunity, CrmQuoteLine } from '@/types/api/cmrs';
import { toQuoteLines } from '../quote';

defineOptions({ name: 'CrmOpportunityQuoteSelect' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const quoteStore = useCrmQuoteStore();

const opportunity = ref<CrmOpportunity | null>(null);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
/** 关键字：产品名称 / 编号 */
const keyword = ref('');
/** 勾选的候选产品 */
const checkedKeys = ref<string[]>([]);
/** 新增产品弹窗 */
const createShow = ref(false);
const createSubmitting = ref(false);
const createForm = ref<CrmQuoteLine>(createEmptyLine());

function createEmptyLine(): CrmQuoteLine {
  return {
    productNo: '',
    productName: '',
    standardPrice: 0,
    price: 0,
    quantity: 1,
    discount: 0,
    spec: '',
    gift: '',
    remark: ''
  };
}

const opportunityId = computed(() => String(route.query.id ?? route.query.oppId ?? ''));

/** 候选产品（去重后按名称排序） */
const candidates = computed<CrmQuoteLine[]>(() => {
  const seen = new Set<string>();
  return quoteStore.candidates.filter(item => {
    const key = `${item.productNo}|${item.productName}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
});

/** 搜索过滤 */
const filtered = computed(() => {
  const word = keyword.value.trim().toLowerCase();
  if (!word) return candidates.value;
  return candidates.value.filter(
    item => item.productName.toLowerCase().includes(word) || item.productNo.toLowerCase().includes(word)
  );
});

const pageLines = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filtered.value.slice(start, start + pageSize.value);
});

/** 已经进了报价的产品 */
function rowKey(row: CrmQuoteLine, index: number): string {
  return `${index}-${row.productNo}-${row.productName}`;
}

const columns: DataTableColumns<CrmQuoteLine> = [
  { type: 'selection', width: 40 },
  { title: '产品名称', key: 'productName', minWidth: 160 },
  { title: '产品编号', key: 'productNo', width: 140, render: row => row.productNo || '—' },
  {
    title: '标准单价',
    key: 'standardPrice',
    width: 140,
    align: 'right',
    render: row => `¥ ${row.standardPrice.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`
  },
  { title: '产品规格', key: 'spec', width: 140, render: row => row.spec || '—' },
  { title: '备注信息', key: 'remark', width: 160, render: row => row.remark || '—' }
];

/** 确认报价：把勾选的候选带回报价表 */
function handleConfirm(): void {
  if (!checkedKeys.value.length) {
    message.warning('请先选择产品');
    return;
  }
  const picked = checkedKeys.value
    .map(key => Number(key.split('-')[0]))
    .filter(index => Number.isFinite(index))
    .map(index => filtered.value[index])
    .filter((item): item is CrmQuoteLine => Boolean(item));
  quoteStore.append(picked);
  message.success(`已选择 ${picked.length} 个产品`);
  router.push({ path: '/cmrs/opportunity/quote/confirm', query: { id: opportunityId.value } });
}

/** 新增产品 */
function openCreate(): void {
  createForm.value = createEmptyLine();
  createShow.value = true;
}

function handleCreate(): void {
  if (!createForm.value.productName.trim()) {
    message.warning('请填写产品名称');
    return;
  }
  quoteStore.addCandidate({ ...createForm.value });
  createShow.value = false;
  message.success('产品已添加');
}

async function loadDetail(): Promise<void> {
  if (!opportunityId.value) {
    message.warning('缺少商机参数，无法加载产品');
    return;
  }
  loading.value = true;
  try {
    opportunity.value = await crmOpportunityApi.detail(opportunityId.value);
    // 20261029-chenweihua：候选集为空时用商机已有报价灌一次，
    // 这样「重新添加」进来至少能看到当前报价里的产品。
    if (!quoteStore.candidates.length) {
      quoteStore.setCandidates(toQuoteLines(opportunity.value.products));
    }
  } catch {
    // 20261029-chenweihua：请求层已冒泡，页面保持空态不塞假数据。
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadDetail().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="选择产品" :description="opportunity?.oppName">
    <template #extra>
      <NSpace :size="12" align="center">
        <NText depth="2">
          已选择
          <NText type="primary">{{ checkedKeys.length }}</NText>
          个产品
        </NText>
        <NButton size="small" @click="openCreate">新增产品</NButton>
      </NSpace>
    </template>

    <NSpin :show="loading">
      <div class="crm-quote-select">
        <aside class="crm-quote-select__tree">
          <div class="crm-quote-select__tree-title">产品分类</div>
          <NAlert type="info" :bordered="false" title="产品分类库后端未接入">
            CRM 暂无产品主数据表与分类表（进度总表 BP-13），左侧分类树保留位置，接入后可按分类筛选。
          </NAlert>
        </aside>

        <section class="crm-quote-select__main">
          <div class="crm-quote-select__toolbar">
            <NInput
              :value="keyword"
              clearable
              placeholder="产品名称/编号"
              class="crm-quote-select__search"
              @update:value="v => (keyword = v)"
            />
          </div>

          <NDataTable
            size="small"
            :bordered="false"
            :columns="columns"
            :data="pageLines"
            :pagination="false"
            :row-key="(row: CrmQuoteLine) => rowKey(row, filtered.indexOf(row))"
            :checked-row-keys="checkedKeys"
            @update:checked-row-keys="v => (checkedKeys = v.map(key => String(key)))"
          />

          <CrmListFooter
            :page="page"
            :page-size="pageSize"
            :item-count="filtered.length"
            :show-select="false"
            @update:page="v => (page = v)"
            @update:page-size="v => ((pageSize = v), (page = 1))"
          />
        </section>
      </div>

      <div class="crm-quote-select__footer">
        <NButton type="primary" @click="handleConfirm">
          确认报价
          <template #icon>
            <span>›</span>
          </template>
        </NButton>
      </div>
    </NSpin>

    <NModal
      :show="createShow"
      preset="card"
      title="新增产品"
      class="crm-quote-select__create"
      :bordered="false"
      :segmented="{ content: true }"
      @update:show="v => (createShow = v)"
    >
      <NForm label-placement="left" :label-width="90">
        <NFormItem label="产品名称" required>
          <NInput
            :value="createForm.productName"
            placeholder="请输入产品名称"
            @update:value="v => (createForm.productName = v)"
          />
        </NFormItem>
        <NFormItem label="产品编号">
          <NInput
            :value="createForm.productNo"
            placeholder="请输入产品编号"
            @update:value="v => (createForm.productNo = v)"
          />
        </NFormItem>
        <NFormItem label="标准单价">
          <NInputNumber
            :value="createForm.standardPrice"
            :min="0"
            :precision="2"
            :show-button="false"
            class="crm-quote-select__field"
            @update:value="v => (createForm.standardPrice = v ?? 0)"
          />
        </NFormItem>
        <NFormItem label="产品规格">
          <NInput :value="createForm.spec" placeholder="请输入产品规格" @update:value="v => (createForm.spec = v)" />
        </NFormItem>
        <NFormItem label="备注信息">
          <NInput
            :value="createForm.remark"
            placeholder="请输入备注信息"
            @update:value="v => (createForm.remark = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="createShow = false">取消</NButton>
          <NButton type="primary" :loading="createSubmitting" @click="handleCreate">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </CrmPageShell>
</template>

<style scoped>
.crm-quote-select {
  display: grid;
  grid-template-columns: 240px 1fr;
  gap: 16px;
}

.crm-quote-select__tree-title {
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 500;
}

.crm-quote-select__toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}

.crm-quote-select__search {
  width: 220px;
}

.crm-quote-select__footer {
  display: flex;
  justify-content: center;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid rgba(128, 128, 128, 0.2);
}

.crm-quote-select__field {
  width: 100%;
}
</style>
