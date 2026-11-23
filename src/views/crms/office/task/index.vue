<script setup lang="ts">
/**
 * 任务管理（结构级 1:1 对齐原型《任务管理》）
 *
 * 20261027-chenweihua：这一页的结构逐项照原型抄：
 *
 * <p><b>页签（一层 5 个）</b>：全部任务 / 我发起的 / 我负责的 / 我参与的 / 下属负责的。
 *
 * <p><b>筛选行</b>：任务类型（普通任务⌄）/ 搜索关键词 / 任务状态 / 发起人员 /
 * 负责人员 / 开始时间 / 查询 / 重置。
 * 注意原型的**第一个控件是任务类型**，不是搜索框 —— 与其他列表页不同，这里照抄。
 *
 * <p><b>工具栏</b>：添加⌄ / 导出⌄。原型没有导入、排序、列表（列设置），
 * 所以这一页的工具栏只有两个按钮。
 *
 * <p><b>列表形态</b>：原型不是表格，是**横向卡片流**（见 {@link CrmTaskCard}）。
 *
 * <p><b>底栏</b>：只有分页器 —— 原型的任务页没有「全选 / 反选 / 更多操作」。
 *
 * <p><b>已知差距（后端暂无字段/入参）</b>：
 * - 「完成进度」只给能算出来的（已完成 100% / 未开始 0%），其余显示「—」；
 * - 「我参与的」「下属负责的」两个页签：后端暂不支持按参与人筛选，
 *     「我参与的」按 bizType 关联的口径临时实现不了，页面上标注为暂不可用；
 * - 「发起人员」下拉的原型选项写的是审批状态（Axure 注释复制串了），
 *     这里按「人员选择」实现。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { crmTaskApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmExportDropdown from '@/views/crms/components/CrmExportDropdown.vue';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { crmScopeWithoutTabs } from '@/views/crms/utils/crm-scope';
import type { CrmBizType, CrmTask, CrmTaskCmd, CrmTaskStatus, CrmTaskType } from '@/types/api/crms';
import { TASK_PERMS } from '@/views/crms/office/perms';
import { OFFICE_TASK_STATUS_OPTIONS, OFFICE_TASK_TYPE_OPTIONS } from '@/views/crms/office/components/officeDict';
import CrmTaskCard from '@/views/crms/office/components/CrmTaskCard.vue';
import CrmTaskCardHeader from '@/views/crms/office/components/CrmTaskCardHeader.vue';
import TaskFormModal from '@/views/crms/office/components/TaskFormModal.vue';

defineOptions({ name: 'CrmOfficeTask' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const { hasAuth, hasRole } = useAuth();
const store = useCrmStore();
const authStore = useAuthStore();

const rows = ref<CrmTask[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const userOptions = ref<CrmPickerOption[]>([]);
const activeTab = ref('all');

const filters = ref({
  taskType: null as CrmTaskType | null,
  keyword: '',
  status: null as CrmTaskStatus | null,
  creatorId: null as string | null,
  ownerId: null as string | null,
  dateRange: null as [string, string] | null
});

const currentUserId = computed(() => {
  const userId = authStore.userInfo.user?.userId;
  return userId === undefined || userId === null ? '' : String(userId);
});

/**
 * 「全部任务」档的数据范围（契约 §2.2）。
 *
 * 20261106-chenweihua：此前这一页不发 scope，后端默认口径把「全部」收成「我的」，
 * 管理员进来会以为任务列表少了大半。
 * 「我发起的 / 我负责的」两档把人选写在 creatorId / ownerId 上，
 * 后端按「显式条件优先」处理，那种情况下 scope 不参与收敛。
 */
const taskScope = computed(() => crmScopeWithoutTabs(hasRole(['superadmin', 'admin'])));

/** 允许的业务类型（与契约 §3.3 的 CrmBizType 一致） */
const BIZ_TYPES: CrmBizType[] = ['lead', 'customer', 'opportunity', 'order'];

/** 从路由 query 取业务上下文；取值不在枚举内就当作没有 */
const bizType = computed<CrmBizType | null>(() => {
  const raw = route.query.bizType;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' && BIZ_TYPES.includes(value as CrmBizType) ? (value as CrmBizType) : null;
});

const bizId = computed<string | null>(() => {
  const raw = route.query.bizId;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' && value ? value : null;
});

const bizName = computed<string | null>(() => {
  const raw = route.query.bizName;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' && value ? value : null;
});

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const query: Record<string, unknown> = {
      pageNum: page.value,
      pageSize: pageSize.value,
      keyword: filters.value.keyword.trim() || undefined,
      status: filters.value.status ?? undefined,
      taskType: filters.value.taskType ?? undefined,
      ownerId: filters.value.ownerId ?? undefined,
      creatorId: filters.value.creatorId ?? undefined,
      dateStart: filters.value.dateRange ? filters.value.dateRange[0] : undefined,
      dateEnd: filters.value.dateRange ? filters.value.dateRange[1] : undefined,
      bizType: bizType.value ?? undefined,
      bizId: bizId.value ?? undefined,
      scope: taskScope.value
    };
    // 20261027-chenweihua：页签落到具体的人员条件上 ——
    // 后端没有「任务分类」入参，但 creatorId / ownerId 有，语义等价。
    if (activeTab.value === 'created' && currentUserId.value) query.creatorId = currentUserId.value;
    if (activeTab.value === 'owned' && currentUserId.value) query.ownerId = currentUserId.value;
    const res = await crmTaskApi.page(query);
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

async function loadOptions(): Promise<void> {
  try {
    userOptions.value = await fetchCrmUserOptions();
  } catch {
    // 20261026-chenweihua：失败已冒泡，不塞空数组假装「没有可选人员」。
  }
}

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = {
    taskType: null,
    keyword: '',
    status: null,
    creatorId: null,
    ownerId: null,
    dateRange: null
  };
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleTabChange(key: string): void {
  activeTab.value = key;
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

/* ---------------- 表单弹窗 ---------------- */

const formShow = ref(false);
const submitting = ref(false);

function openCreate(): void {
  formShow.value = true;
}

async function submitForm(payload: CrmTaskCmd): Promise<void> {
  submitting.value = true;
  try {
    if (payload.id) {
      await crmTaskApi.update(payload);
      message.success('任务已更新');
    } else {
      await crmTaskApi.create(payload);
      message.success('任务已创建');
    }
    formShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

function goDetail(task: CrmTask): void {
  router.push({ path: '/crms/office/task/detail', query: { id: task.id } });
}

/** 导出用的查询条件（与列表同口径） */
const exportQuery = computed<Record<string, unknown>>(() => ({
  keyword: filters.value.keyword.trim() || undefined,
  status: filters.value.status ?? undefined,
  taskType: filters.value.taskType ?? undefined,
  ownerId: filters.value.ownerId ?? undefined,
  creatorId: filters.value.creatorId ?? undefined,
  scope: taskScope.value
}));

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  loadData().catch(() => undefined);
  loadOptions().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="任务管理" description="跨线索、客户、商机的待办统一在这里跟踪">
    <!-- 原型的一层页签：全部任务 / 我发起的 / 我负责的 / 我参与的 / 下属负责的 -->
    <NTabs :value="activeTab" type="line" class="crm-office-task__tabs" @update:value="handleTabChange">
      <NTabPane name="all">
        <template #tab>全部任务</template>
      </NTabPane>
      <NTabPane name="created">
        <template #tab>我发起的</template>
      </NTabPane>
      <NTabPane name="owned">
        <template #tab>我负责的</template>
      </NTabPane>
      <NTabPane name="joined">
        <template #tab>我参与的</template>
      </NTabPane>
      <NTabPane name="subordinate">
        <template #tab>下属负责的</template>
      </NTabPane>
    </NTabs>

    <NAlert v-if="bizType && bizId" type="info" :bordered="false" size="small" class="crm-office-task__tip">
      本页从{{ bizName || '关联业务' }}带入，列表已按该业务过滤，新建任务也会自动关联该业务。
    </NAlert>

    <div class="crm-office-task__filter-row crm-filter-row">
      <NSpace :size="8" align="center" :wrap="true">
        <NSelect
          :value="filters.taskType"
          :options="OFFICE_TASK_TYPE_OPTIONS"
          clearable
          placeholder="普通任务"
          class="crm-office-task__item"
          @update:value="v => (filters.taskType = v)"
        >
          <template #arrow>
            <span>▾</span>
          </template>
        </NSelect>
        <NInput
          :value="filters.keyword"
          placeholder="搜索关键词"
          clearable
          class="crm-office-task__item"
          @update:value="v => (filters.keyword = v)"
          @keyup:enter="handleSearch"
        />
        <NSelect
          :value="filters.status"
          :options="OFFICE_TASK_STATUS_OPTIONS"
          clearable
          placeholder="任务状态"
          class="crm-office-task__item"
          @update:value="v => (filters.status = v)"
        />
        <NSelect
          :value="filters.creatorId"
          :options="userOptions"
          filterable
          clearable
          placeholder="发起人员"
          class="crm-office-task__item"
          @update:value="v => (filters.creatorId = v)"
        />
        <NSelect
          :value="filters.ownerId"
          :options="userOptions"
          filterable
          clearable
          placeholder="负责人员"
          class="crm-office-task__item"
          @update:value="v => (filters.ownerId = v)"
        />
        <NDatePicker
          :formatted-value="filters.dateRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          clearable
          class="crm-office-task__date"
          @update:formatted-value="v => (filters.dateRange = v)"
        />
        <NButton type="primary" @click="handleSearch">查询</NButton>
        <NButton @click="handleReset">重置</NButton>
      </NSpace>
    </div>

    <NAlert type="info" :bordered="false" size="small" class="crm-office-task__tip">
      卡片上的「完成进度」后端暂无对应字段（fe_crm_task 无该列），
      当前显示为「—」；「我参与的」「下属负责的」两个页签后端暂不支持按参与人筛选，随 BP 包补齐。
    </NAlert>

    <div class="crm-office-task__toolbar">
      <NSpace :size="8" align="center">
        <NButton v-if="hasAuth(TASK_PERMS.add.code)" type="primary" @click="openCreate">
          添加
          <template #icon>
            <span>▾</span>
          </template>
        </NButton>
        <CrmExportDropdown module="task" :query="exportQuery" file-name="任务管理" />
      </NSpace>
    </div>

    <NSpin :show="loading">
      <!--
        20261123-chenweihua：统一表头只渲染一次（原先每张卡片行内自带一组标签）。
        放在 __cards 之外，避免占据 nth-child 序号打乱斑马纹的奇偶行。
      -->
      <CrmTaskCardHeader v-if="rows.length" />
      <div class="crm-office-task__cards">
        <CrmTaskCard v-for="task in rows" :key="task.id" :task="task" @detail="goDetail" />
        <NEmpty v-if="!rows.length && !loading" description="暂无任务" class="crm-office-task__empty" />
      </div>
    </NSpin>

    <div class="crm-office-task__footer">
      <NPagination
        :page="page"
        :page-size="pageSize"
        :item-count="total"
        :page-sizes="[10, 20, 50, 100]"
        show-size-picker
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </div>

    <TaskFormModal
      :show="formShow"
      :task="null"
      :biz-type="bizType"
      :biz-id="bizId"
      :biz-name="bizName"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-office-task__tabs {
  margin-bottom: 12px;
}

.crm-office-task__filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.crm-office-task__item {
  width: 160px;
}

.crm-office-task__date {
  width: 260px;
}

.crm-office-task__tip {
  margin-bottom: 12px;
}

.crm-office-task__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 12px 0;
  flex-wrap: wrap;
}

/* 20261123-chenweihua：顶部/表头分隔线由 CrmTaskCardHeader 自带（border-top/bottom），
   这里不再画 border-top，避免与表头底边叠成双线。 */

/* 20261123-chenweihua：斑马纹 —— 隔行加底色让行与行更易区分。
   此前用 var(--n-color-hover)：那是 Naive 组件级内联变量，只注入 n-组件根元素，
   .crm-task-card 是普通 div 取不到 → 变量未定义使整条 background 失效，斑马纹不显示。
   改用全局语义令牌 --fill-2（global.css 注明供斑马纹用，明暗主题自适应）；
   偶数行 hover 用 --hover-strong（两主题下都比 --fill-2 深一档），
   并以更高优先级盖过斑马底色与卡片自身的 :hover 规则。 */
.crm-office-task__cards :deep(.crm-task-card:nth-child(even)) {
  background: var(--fill-2);
}

.crm-office-task__cards :deep(.crm-task-card:nth-child(even):hover) {
  background: var(--hover-strong);
}

.crm-office-task__empty {
  padding: 32px 0;
}

.crm-office-task__footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
