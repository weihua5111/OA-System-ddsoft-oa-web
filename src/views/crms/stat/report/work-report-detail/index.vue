<script setup lang="ts">
/**
 * 报告详情
 *
 * 20261028-chenweihua：原型《报告详情》是一张工作报告的详情页，版面分七段 ——
 * 页头（标题 + 状态 + 编辑/删除按钮）→ 批阅与抄送人员 → 数据统计（七个指标块）→
 * 工作总结 → 工作计划 → 相关附件（表格）→ 相关图片 → 批阅记录 → 批阅输入框。
 *
 * <p>20261028-chenweihua：后端只提供工作报告本身（fe_crm_work_report）——
 * 批阅/抄送人员、附件、图片、批阅记录这四项后端既没有表也没有接口，
 * 所以这四段保留完整版式并显示「—」与空态，不塞假数据。
 * 「数据统计」的七个数也没有工作报告维度的聚合端点，同样显示「—」。
 *
 * <p>20261028-chenweihua：办公域原本另有一份《报告详情》实现（office/work-report/detail），
 * 版式是卡片堆叠、编辑只能改 4 个字段；原型只有一个《报告详情》页，
 * 所以以本实现（版式贴原型）为唯一入口，办公域列表的「详情」也跳到这里，
 * 编辑改用共享弹窗 WorkReportFormModal —— 字段与办公域保持一致。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { crmWorkReportApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import type { CrmWorkReport, CrmWorkReportCmd } from '@/types/api/crms';
import { formatCrmDateTime } from '@/views/crms/utils/format';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import WorkReportFormModal from '@/views/crms/office/components/WorkReportFormModal.vue';
import { WORK_REPORT_PERMS } from '@/views/crms/office/perms';

/** 原型「数据统计」那一段的七个指标 */
const STAT_ITEMS = ['新增客户', '新增线索', '新增商机', '新增联系人', '新增订单', '跟进次数', '处理工单'];

/** 附件行（后端无附件表，结构保留） */
interface AttachmentRow {
  id: string;
  uploadTime: string;
  fileName: string;
  fileType: string;
  fileSize: string;
  uploaderName: string;
  remark: string;
}

/** 批阅记录行（后端无批阅表，结构保留） */
interface CommentRow {
  id: string;
  authorName: string;
  commentTime: string;
  content: string;
}

defineOptions({ name: 'CrmStatReportWorkReportDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();
const store = useCrmStore();

/**
 * 报告 id。
 *
 * 20261028-chenweihua：路由注册方式还没定（路径参数 / query 两种都见过），
 * 两个都读，谁先给上用谁 —— 否则注册成路径参数时详情页永远取不到数据。
 */
const reportId = computed(() => {
  const raw = route.params.id ?? route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});
/** 报告详情 */
const report = ref<CrmWorkReport | null>(null);
/**
 * 批阅记录（原型是一列卡片，不是表格）。
 *
 * 20261028-chenweihua：后端没有批阅记录表也没有批阅接口，
 * 这里保留原型的卡片版式，数据恒为空 —— 版式先立住，接口补齐后直接灌数据。
 */
const comments = ref<CommentRow[]>([]);
/** 加载中 */
const loading = ref(false);
/** 编辑弹窗是否打开 */
const formShow = ref(false);
/** 删除确认弹窗是否打开 */
const showRemove = ref(false);
/** 表单提交中 */
const submitting = ref(false);
/** 删除中 */
const saving = ref(false);

/**
 * 能否编辑。
 *
 * 20261028-chenweihua：已阅（read）的报告后端直接拒绝修改
 * （「已阅的工作报告不允许修改」），所以这时把编辑按钮收掉，
 * 免得用户填完表单提交才看到报错。report 未加载出来时同样不给编辑。
 */
const canEdit = computed(() => {
  if (!hasAuth(WORK_REPORT_PERMS.edit.code)) return false;
  return Boolean(report.value) && report.value?.status !== 'read';
});
/** 能否删除 */
const canRemove = computed(() => hasAuth(WORK_REPORT_PERMS.remove.code));

/** 状态文案（原型写的是「已批阅」，后端枚举是 submitted / read） */
const statusLabel = computed(() => (report.value?.status === 'read' ? '已批阅' : '已提交'));

/**
 * 页头标题：原型的写法是「2019-04 工作月报 (赵小刚)」—— 报告名 + 提交人。
 *
 * 20261028-chenweihua：后端 title 不带提交人，这里按原型把提交人补进括号；
 * 标题里已经有提交人时不再重复追加。
 */
const displayTitle = computed(() => {
  const title = report.value?.title?.trim() ?? '';
  const name = report.value?.submitterName ?? '';
  if (!title) return '报告详情';
  if (!name || title.includes(name)) return title;
  return `${title} (${name})`;
});

/** 删除批阅记录：后端没有批阅记录接口，如实提示，不做假删除 */
function removeComment(): void {
  message.info('后端暂无批阅记录删除接口，这条批阅暂时删不掉');
}

/** 附件列（原型：上传时间 / 附件名称 / 附件格式 / 文件大小 / 上传人员 / 备注信息 / 备注） */
const attachmentColumns: DataTableColumns<AttachmentRow> = [
  { title: '上传时间', key: 'uploadTime', width: 160 },
  { title: '附件名称', key: 'fileName', width: 160 },
  { title: '附件格式', key: 'fileType', width: 100 },
  { title: '文件大小', key: 'fileSize', width: 110 },
  { title: '上传人员', key: 'uploaderName', width: 110 },
  { title: '备注信息', key: 'remark', width: 140 },
  {
    title: '备注',
    key: 'actions',
    width: 160,
    render: () => h('span', '—')
  }
];

/** 取数 */
async function loadData(): Promise<void> {
  if (!reportId.value) return;
  loading.value = true;
  try {
    report.value = await crmWorkReportApi.detail(reportId.value);
  } catch {
    // 20261028-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空对象。
  } finally {
    loading.value = false;
  }
}

/**
 * 保存修改。
 *
 * 20261028-chenweihua：弹窗只管表单字段，提交人/周期等由它按当前报告回填；
 * deptId 弹窗里没有这项，而后端 update 会把没传的字段置空
 * （同办公域列表「标记已阅」必须整条回传的原因），所以这里补回当前报告的部门。
 */
async function submitForm(payload: CrmWorkReportCmd): Promise<void> {
  submitting.value = true;
  try {
    await crmWorkReportApi.update({ ...payload, deptId: report.value?.deptId });
    message.success('工作报告已更新');
    formShow.value = false;
    store.bump();
    await loadData();
  } catch {
    // 20261028-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/** 删除报告 */
async function handleRemove(): Promise<void> {
  saving.value = true;
  try {
    await crmWorkReportApi.remove(reportId.value);
    message.success('删除成功');
    showRemove.value = false;
    store.bump();
    router.push('/crms/office/work-report');
  } finally {
    saving.value = false;
  }
}

/** 打开编辑弹窗 */
function openEdit(): void {
  formShow.value = true;
}

/** 打开删除确认 */
function openRemove(): void {
  showRemove.value = true;
}

/** 返回工作报告列表 */
function goBack(): void {
  router.push('/crms/office/work-report');
}

/**
 * 换一份报告时重新取数。
 *
 * 20261028-chenweihua：页签开了 keep-alive，从列表点另一条「详情」时组件实例会被复用，
 * onMounted 不再触发 —— 不盯着 id 变化就会一直显示上一份报告的数据。
 */
watch(
  () => reportId.value,
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell :title="displayTitle">
    <template #extra>
      <NSpace :size="8" align="center">
        <!-- 20261028-chenweihua：办公域列表的「详情」现在也跳到这里，补一个回列表的入口 -->
        <NButton size="small" @click="goBack">返回列表</NButton>
        <NTag type="success" size="small">{{ statusLabel }}</NTag>
        <NButton v-if="canEdit" @click="openEdit">
          <template #icon>
            <span>✎</span>
          </template>
          编辑报告
        </NButton>
        <NButton v-if="canRemove" type="error" @click="openRemove">
          <template #icon>
            <span>🗑</span>
          </template>
          删除报告
        </NButton>
      </NSpace>
    </template>

    <!-- 批阅人员与抄送人员（后端没有这两个字段，显示「—」） -->
    <div class="crm-report-detail__meta">
      <span>批阅人员：—</span>
      <span>抄送人员：—</span>
    </div>

    <!-- 数据统计 -->
    <section class="crm-report-detail__section">
      <h3 class="crm-report-detail__section-title">数据统计</h3>
      <div class="crm-report-detail__pills">
        <span v-for="item in STAT_ITEMS" :key="item" class="crm-report-detail__pill">{{ item }} —</span>
      </div>
      <NText depth="3" class="crm-report-detail__hint">报告维度的统计后端没有提供聚合端点，这七个数暂取不到。</NText>
    </section>

    <!-- 工作总结 -->
    <section class="crm-report-detail__section">
      <h3 class="crm-report-detail__section-title">工作总结</h3>
      <div class="crm-report-detail__text">{{ report?.workSummary || '—' }}</div>
    </section>

    <!-- 工作计划 -->
    <section class="crm-report-detail__section">
      <h3 class="crm-report-detail__section-title">工作计划</h3>
      <div class="crm-report-detail__text">{{ report?.workPlan || '—' }}</div>
    </section>

    <!-- 相关附件 -->
    <section class="crm-report-detail__section">
      <h3 class="crm-report-detail__section-title">相关附件</h3>
      <NDataTable
        size="small"
        :bordered="false"
        :columns="attachmentColumns"
        :data="[]"
        :pagination="false"
        :row-key="(row: AttachmentRow) => row.id"
      >
        <template #empty>
          <NEmpty description="工作报告没有关联附件，后端暂无附件能力" size="small" />
        </template>
      </NDataTable>
    </section>

    <!-- 相关图片 -->
    <section class="crm-report-detail__section">
      <h3 class="crm-report-detail__section-title">相关图片</h3>
      <NEmpty description="工作报告没有关联图片，后端暂无图片能力" size="small" />
    </section>

    <!-- 批阅记录（原型是一列卡片：头像 + 姓名 + 时间 + 内容 + 删除） -->
    <section class="crm-report-detail__section">
      <h3 class="crm-report-detail__section-title">批阅记录</h3>
      <div class="crm-report-detail__comments">
        <div v-for="item in comments" :key="item.id" class="crm-report-detail__comment-item">
          <span class="crm-report-detail__avatar">👤</span>
          <div class="crm-report-detail__comment-main">
            <div class="crm-report-detail__comment-meta">
              <span class="crm-report-detail__comment-author">{{ item.authorName }}</span>
              <span class="crm-report-detail__comment-time">{{ formatCrmDateTime(item.commentTime) }}</span>
            </div>
            <div class="crm-report-detail__comment-text">{{ item.content }}</div>
          </div>
          <NButton quaternary size="tiny" @click="removeComment">×</NButton>
        </div>
        <NEmpty v-if="!comments.length" description="后端暂无批阅记录能力" size="small" />
      </div>
    </section>

    <!-- 批阅输入 -->
    <div class="crm-report-detail__comment">
      <NInput placeholder="请输入批阅内容" disabled />
      <NTooltip>
        <template #trigger>
          <NButton type="primary" disabled>发布</NButton>
        </template>
        后端暂无批阅记录接口，发布功能待接口补齐
      </NTooltip>
    </div>

    <!-- 编辑弹窗：复用办公域共享弹窗，字段（类型/编号/周期等）比页内表单全 -->
    <WorkReportFormModal
      :show="formShow"
      :work-report="report"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />

    <!-- 删除确认 -->
    <NModal
      :show="showRemove"
      preset="card"
      :style="{ maxHeight: '85vh' }"
      title="删除报告"
      class="crm-report-detail__modal crm-report-detail__modal--narrow"
      @update:show="(v: boolean) => (showRemove = v)"
    >
      <NText>删除后不可恢复，确认删除这份工作报告？</NText>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showRemove = false">取消</NButton>
          <NButton type="error" :loading="saving" @click="handleRemove">确认删除</NButton>
        </NSpace>
      </template>
    </NModal>
  </CrmPageShell>
</template>

<style scoped>
.crm-report-detail__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 13px;
  opacity: 0.7;
  margin-bottom: 16px;
}

.crm-report-detail__section {
  margin-bottom: 20px;
}

.crm-report-detail__section-title {
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 600;
}

.crm-report-detail__pills {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.crm-report-detail__pill {
  padding: 8px 20px;
  border: 1px solid rgba(128, 128, 128, 0.2);
  border-radius: 999px;
  font-size: 13px;
}

.crm-report-detail__hint {
  display: block;
  margin-top: 8px;
  font-size: 12px;
}

.crm-report-detail__text {
  padding: 12px 14px;
  border-radius: 4px;
  background: rgb(var(--n-color-hover));
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
}

.crm-report-detail__comment {
  display: flex;
  align-items: center;
  gap: 12px;
}

.crm-report-detail__comments {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.crm-report-detail__comment-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid rgb(var(--n-border-color));
  border-radius: 4px;
}

.crm-report-detail__avatar {
  font-size: 16px;
}

.crm-report-detail__comment-main {
  flex: 1;
  min-width: 0;
}

.crm-report-detail__comment-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 13px;
}

.crm-report-detail__comment-author {
  font-weight: 600;
}

.crm-report-detail__comment-time {
  opacity: 0.6;
}

.crm-report-detail__comment-text {
  margin-top: 6px;
  font-size: 13px;
  line-height: 1.7;
}

.crm-report-detail__modal {
  width: 640px;
}

.crm-report-detail__modal--narrow {
  width: 420px;
}
</style>
