<script setup lang="ts">
/**
 * 跟进记录（结构级 1:1 对齐 Axure 原型《跟进记录_1》）
 *
 * 20261027-chenweihua：这一页的结构逐项照原型抄：
 *
 * <p><b>形态是时间轴卡片流，不是表格</b>。原型里按日期分组（03-23），
 * 每组下面是若干条跟进卡片，卡片内容 = 跟进内容 / 跟进人 + 跟进(类型) / 跟进时间 / 来自客户：xxx / 评论 / 详情。
 * 早先的版本是一张 NDataTable —— 数据对得上，但页面形态与原型完全不同。
 *
 * <p><b>筛选栏</b>：搜索关键词 / 时间范围 / 所属模块 / 跟进类型 / 跟进人员 / 查询 / 重置 / 高级搜索。
 * 高级搜索面板：输入搜索关键词 / 写跟进人员 / 写跟进时间 / 所属模块 / 跟进类型 / 所属部门 / 搜索 / 重置。
 *
 * <p><b>工具栏</b>：跟进记录 / 导出。
 *
 * <p><b>已知差距</b>：
 * ① 「评论」是原型的动作，后端没有评论表 —— 点开会明确告知尚未接入，不做假输入框；
 * ② 「详情」用弹窗展示这条跟进的完整字段（含附件 / 下次跟进），数据是真实记录；
 * ③ 原型里的「删除跟进 / 编辑跟进」在客户详情页的跟进详情弹窗中，这一页没有行内删除。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useMessage } from 'naive-ui';
import { crmFollowupApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmFollowupFormModal from '@/views/crms/followup/components/CrmFollowupFormModal.vue';
import { CRM_FOLLOWUP_BIZ_TYPE_OPTIONS } from '@/views/crms/followup/components/followupColumns';
import { useCrmUserOptions } from '@/views/crms/customer/components/useCrmUserOptions';
import { CRM_BIZ_TYPE_LABEL, CRM_FOLLOW_TYPE_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { formatCrmDateOnly } from '@/views/crms/utils/date-range';
import { crmScopeWithoutTabs } from '@/views/crms/utils/crm-scope';
import { FOLLOWUP_PERMS } from '@/views/crms/followup/perms';
import type { CrmBizType, CrmFollowType, CrmFollowup, CrmFollowupQuery } from '@/types/api/crms';

defineOptions({ name: 'CrmFollowupList' });

const route = useRoute();
const message = useMessage();
const store = useCrmStore();
const { hasAuth, hasRole } = useAuth();
// 20261106-chenweihua（审计 C-1f）：本页没有「我的/下属」页签，口径按角色取默认档；
// 跟进记录的归属列是 creator_id，后端已接上数据范围收敛，这里必须把 scope 发出去，
// 否则超管进来只会看到自己录的那几条，会以为数据丢了。
const listScope = crmScopeWithoutTabs(hasRole(['superadmin', 'admin']));
const userOptions = useCrmUserOptions();

const rows = ref<CrmFollowup[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);

/** 主筛选行 */
const keyword = ref('');
const dateRange = ref<[number, number] | null>(null);
const bizType = ref<string | null>(null);
const followType = ref<string | null>(null);
const creatorId = ref<string | null>(null);
/** 高级搜索面板 */
const deptId = ref<string | null>(null);
const advancedShow = ref(false);
/** 关联业务对象（从客户详情 / 线索列表跳过来时带上） */
const bizId = ref<string | null>(null);

const formShow = ref(false);
const detailRow = ref<CrmFollowup | null>(null);

const followTypeOptions = buildCrmOptions(CRM_FOLLOW_TYPE_LABEL);

/** 导出列：原型的时间轴页导的是「跟进内容 / 跟进人 / 跟进类型 / 跟进时间 / 来自客户」 */
const exportColumns = computed(() => [
  { key: 'content', title: '跟进内容' },
  { key: 'creatorName', title: '跟进人' },
  { key: 'followType', title: '跟进类型' },
  { key: 'followTime', title: '跟进时间' },
  { key: 'bizName', title: '来自客户' }
]);

function buildFollowupQuery(): CrmFollowupQuery {
  const query: CrmFollowupQuery = { scope: listScope };
  if (keyword.value.trim()) query.keyword = keyword.value.trim();
  if (bizType.value) query.bizType = bizType.value as CrmBizType;
  if (followType.value) query.followType = followType.value as CrmFollowType;
  if (creatorId.value) query.creatorId = creatorId.value;
  if (deptId.value) query.deptId = deptId.value;
  if (bizId.value) query.bizId = bizId.value;
  if (dateRange.value) {
    query.dateStart = formatCrmDateOnly(dateRange.value[0]);
    query.dateEnd = formatCrmDateOnly(dateRange.value[1]);
  }
  return query;
}

/** 导出用的查询条件：后端按这个范围取数 */
const exportQuery = computed<Record<string, unknown>>(() => ({ ...buildFollowupQuery() }));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmFollowupApi.page({
      ...buildFollowupQuery(),
      pageNum: page.value,
      pageSize: pageSize.value
    });
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

/**
 * 按日期分组的时间轴。
 *
 * 20261027-chenweihua：分组键取跟进时间的「日期段」，展示成原型的「03-23」；
 * 组内保持接口返回顺序（后端按 follow_time 倒序），所以同一天里最新的在最前。
 */
const groups = computed(() => {
  const buckets = new Map<string, CrmFollowup[]>();
  rows.value.forEach(row => {
    const day = (row.followTime ?? '').slice(0, 10);
    const bucket = buckets.get(day);
    if (bucket) {
      bucket.push(row);
      return;
    }
    buckets.set(day, [row]);
  });
  return [...buckets.entries()].map(([day, items]) => ({ day, label: day.slice(5), items }));
});

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  keyword.value = '';
  dateRange.value = null;
  bizType.value = null;
  followType.value = null;
  creatorId.value = null;
  deptId.value = null;
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 新增跟进时的业务对象类型：没选时兜底为客户（表单里会提示补选） */
const currentBizType = computed(() => (bizType.value ?? 'customer') as CrmBizType);

function openCreate(): void {
  formShow.value = true;
}

/** 详情：展示这条跟进的完整字段 */
function openDetail(row: CrmFollowup): void {
  detailRow.value = row;
}

/** 评论：后端没有评论表，明确告知而不是给一个存不住的输入框 */
function handleComment(): void {
  message.info('评论功能尚未接入后端，当前只能查看跟进详情');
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

/** 业务类型中文（卡片上的「来自客户」） */
function bizTypeLabel(type?: string | null): string {
  if (!type) return '—';
  return CRM_BIZ_TYPE_LABEL[type as CrmBizType] ?? type;
}

/** 跟进类型中文 */
function followTypeLabel(type?: string | null): string {
  if (!type) return '—';
  return CRM_FOLLOW_TYPE_LABEL[type as CrmFollowType] ?? type;
}

/**
 * 读取 URL 上的 bizType / bizId。
 *
 * 20261027-chenweihua：客户详情、线索列表等页面会带这两个参数跳过来，
 * 直接透传给接口就能看到该对象的跟进流水，不必让用户再选一遍。
 */
function readRouteQuery(): void {
  const rawType = route.query.bizType;
  const type = Array.isArray(rawType) ? rawType[0] : rawType;
  if (typeof type === 'string' && type) bizType.value = type;

  const rawId = route.query.bizId;
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  if (typeof id === 'string' && id) {
    // 20261027-chenweihua：bizId 是业务对象主键 —— 跟进记录本身没有该字段，
    // 但契约的查询条件里有（bizId），带上后这一页只显示该对象的跟进流水。
    bizId.value = id;
  }
}

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  readRouteQuery();
  userOptions.load().catch(() => undefined);
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="跟进记录" description="按线索 / 客户 / 商机 / 订单回看销售动作的时间线。">
    <!-- 原型的主筛选行 -->
    <div class="crm-followup-list__filter crm-filter-row">
      <NInput
        class="crm-followup-list__keyword"
        :value="keyword"
        placeholder="搜索关键词"
        clearable
        @update:value="v => (keyword = v ?? '')"
      />
      <NDatePicker
        class="crm-followup-list__range"
        type="daterange"
        :value="dateRange"
        clearable
        placeholder="时间范围"
        @update:value="v => (dateRange = v)"
      />
      <NSelect
        class="crm-followup-list__item"
        :value="bizType"
        :options="CRM_FOLLOWUP_BIZ_TYPE_OPTIONS"
        placeholder="所属模块"
        clearable
        @update:value="v => (bizType = v)"
      />
      <NSelect
        class="crm-followup-list__item"
        :value="followType"
        :options="followTypeOptions"
        placeholder="跟进类型"
        clearable
        @update:value="v => (followType = v)"
      />
      <NSelect
        class="crm-followup-list__item"
        :value="creatorId"
        :options="userOptions.options.value"
        :loading="userOptions.loading.value"
        filterable
        clearable
        placeholder="跟进人员"
        @update:value="v => (creatorId = v)"
      />
      <NSpace :size="8" :wrap="false">
        <NButton type="primary" :loading="loading" @click="handleSearch">查询</NButton>
        <NButton @click="handleReset">重置</NButton>
        <NButton text type="primary" @click="advancedShow = !advancedShow">高级搜索</NButton>
      </NSpace>
    </div>

    <!-- 原型的「高级搜索」展开面板 -->
    <div v-if="advancedShow" class="crm-followup-list__advanced">
      <NInput
        class="crm-followup-list__keyword"
        :value="keyword"
        placeholder="输入搜索关键词"
        clearable
        @update:value="v => (keyword = v ?? '')"
      />
      <NSelect
        class="crm-followup-list__item"
        :value="creatorId"
        :options="userOptions.options.value"
        :loading="userOptions.loading.value"
        filterable
        clearable
        placeholder="写跟进人员"
        @update:value="v => (creatorId = v)"
      />
      <NDatePicker
        class="crm-followup-list__range"
        type="daterange"
        :value="dateRange"
        clearable
        placeholder="写跟进时间"
        @update:value="v => (dateRange = v)"
      />
      <NSelect
        class="crm-followup-list__item"
        :value="bizType"
        :options="CRM_FOLLOWUP_BIZ_TYPE_OPTIONS"
        placeholder="所属模块"
        clearable
        @update:value="v => (bizType = v)"
      />
      <NSelect
        class="crm-followup-list__item"
        :value="followType"
        :options="followTypeOptions"
        placeholder="跟进类型"
        clearable
        @update:value="v => (followType = v)"
      />
      <NInput
        class="crm-followup-list__item"
        :value="deptId"
        placeholder="所属部门"
        clearable
        @update:value="v => (deptId = v)"
      />
      <NSpace :size="8" :wrap="false">
        <NButton type="primary" @click="handleSearch">搜索</NButton>
        <NButton @click="handleReset">重置</NButton>
      </NSpace>
    </div>

    <!--
      20261102-chenweihua（BP-06 收尾）：「导入」按钮关掉 ——
      原型《跟进记录》这一页只有「批量导出」，没有「批量导入」；
      之前是工具栏默认给了个「导入」，用户点进去才发现这个域根本没有导入功能。
      「跟进」也不在后端声明的导入域清单里（`GET /crm/import/modules`），
      与其给一个永远点不动的按钮，不如按原型不放。
    -->
    <CrmListToolbar
      module="followup"
      list="timeline"
      :query="exportQuery"
      :export-columns="exportColumns"
      export-file-name="跟进记录"
      :show-column-setting="false"
      :show-sort="false"
      :show-view-switch="false"
      :show-add="hasAuth(FOLLOWUP_PERMS.add.code)"
      :show-import="false"
      @add="openCreate"
    >
      <template #tip>共 {{ total }} 条跟进</template>
    </CrmListToolbar>

    <!-- 原型的时间轴卡片流：按日期分组 -->
    <div v-if="loading" class="crm-followup-list__loading">
      <NSpin size="small" />
    </div>
    <NEmpty v-else-if="!groups.length" description="暂无跟进记录" class="crm-followup-list__empty" />

    <section v-for="group in groups" :key="group.day" class="crm-followup-list__group">
      <h3 class="crm-followup-list__day">{{ group.label }}</h3>
      <NCard v-for="row in group.items" :key="row.id" class="crm-followup-list__card" size="small">
        <p class="crm-followup-list__content">{{ row.content }}</p>
        <div class="crm-followup-list__meta">
          <NAvatar round :size="20">{{ (row.creatorName ?? '?').slice(0, 1) }}</NAvatar>
          <span>{{ row.creatorName ?? '—' }}</span>
          <NTag size="small" :bordered="false">跟进({{ followTypeLabel(row.followType) }})</NTag>
          <span class="crm-followup-list__time">{{ formatCrmDateTime(row.followTime) }}</span>
        </div>
        <div class="crm-followup-list__source">
          来自{{ bizTypeLabel(row.bizType) }}：
          <NText strong>{{ formatCrmText(row.bizName) }}</NText>
        </div>
        <NSpace :size="12" class="crm-followup-list__actions">
          <NButton text type="primary" size="tiny" @click="handleComment">评论</NButton>
          <NButton text size="tiny" @click="openDetail(row)">详情</NButton>
        </NSpace>
      </NCard>
    </section>

    <NPagination
      class="crm-followup-list__pagination"
      :page="page"
      :page-size="pageSize"
      :item-count="total"
      :page-sizes="[10, 20, 50, 100]"
      show-size-picker
      show-quick-jumper
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
    />

    <!-- 跟进详情 -->
    <NModal
      :show="detailRow !== null"
      preset="card"
      :style="{ width: '640px', maxHeight: '85vh' }"
      class="crm-followup-list__detail"
      title="跟进详情"
      :bordered="false"
      @update:show="v => (detailRow = v ? detailRow : null)"
    >
      <template v-if="detailRow">
        <p>
          <NText strong>跟进内容：</NText>
          {{ detailRow.content }}
        </p>
        <p>
          <NText strong>跟进人：</NText>
          {{ detailRow.creatorName ?? '—' }}
        </p>
        <p>
          <NText strong>跟进类型：</NText>
          {{ followTypeLabel(detailRow.followType) }}
        </p>
        <p>
          <NText strong>跟进时间：</NText>
          {{ formatCrmDateTime(detailRow.followTime) }}
        </p>
        <p>
          <NText strong>业务对象：</NText>
          {{ bizTypeLabel(detailRow.bizType) }} · {{ formatCrmText(detailRow.bizName) }}
        </p>
        <p>
          <NText strong>下次跟进：</NText>
          {{ formatCrmDateTime(detailRow.nextFollowupTime) }}
        </p>
        <p>
          <NText strong>下次跟进内容：</NText>
          {{ formatCrmText(detailRow.nextContent) }}
        </p>
        <p>
          <NText strong>相关附件：</NText>
          {{ detailRow.attachments?.length ? detailRow.attachments.map(a => a.name).join('、') : '—' }}
        </p>
        <p>
          <NText strong>创建时间：</NText>
          {{ formatCrmDateTime(detailRow.createTime) }}
        </p>
      </template>
    </NModal>

    <CrmFollowupFormModal
      :show="formShow"
      :biz-type="currentBizType"
      biz-id=""
      biz-name=""
      @update:show="v => (formShow = v)"
      @saved="store.bump()"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-followup-list__filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.crm-followup-list__keyword {
  width: 200px;
}

.crm-followup-list__item {
  width: 150px;
}

.crm-followup-list__range {
  width: 240px;
}

.crm-followup-list__advanced {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  margin-bottom: 12px;
  border-radius: 6px;
  background: rgb(var(--n-color-hover));
}

.crm-followup-list__loading,
.crm-followup-list__empty {
  padding: 32px 0;
  text-align: center;
}

.crm-followup-list__group {
  margin-bottom: 8px;
}

.crm-followup-list__day {
  padding: 6px 0;
  margin: 0 0 8px;
  font-size: 14px;
  color: rgb(var(--n-text-color-3));
}

.crm-followup-list__card {
  margin-bottom: 8px;
}

.crm-followup-list__content {
  margin: 0 0 8px;
  line-height: 1.6;
}

.crm-followup-list__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
}

.crm-followup-list__time {
  margin-left: auto;
}

.crm-followup-list__source {
  margin-top: 6px;
  font-size: 12px;
}

.crm-followup-list__actions {
  margin-top: 6px;
}

.crm-followup-list__pagination {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
