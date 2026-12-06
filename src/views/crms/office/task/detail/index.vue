<script setup lang="ts">
/**
 * 普通任务详情（结构级 1:1 对齐原型《普通任务详情》六张状态变体）
 *
 * 20261027-chenweihua：原型的六张详情图是同一套骨架、按状态换动作区：
 * - 未开始：编辑任务 / 取消任务 / 删除任务；
 * - 进行中：处理任务 / 上传附件 / 未能完成 / 取消任务 / 编辑任务 / 删除任务；
 * - 已超时：处理任务 / 编辑任务 / 取消任务 / 删除任务；
 * - 未完成 / 已完成 / 已取消：只剩删除任务。
 *
 * <p>页面从上到下逐块对齐原型：
 * 标题 + 状态 + 动作区 → 基本信息 → 相关附件 → 评论记录 → 任务动态。
 *
 * <p>20261123-chenweihua：附件已接真（统一附件上传 crm 目录 + fe_crm_task.attachments jsonb）；
 * 评论已接真（两级回复、免审核，参照信息平台文章评论，见 TaskCommentPanel）。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns, UploadCustomRequestOptions, UploadInst } from 'naive-ui';
import {
  addCrmTaskAttachment,
  cancelCrmTask,
  crmTaskApi,
  finishCrmTask,
  getCrmTaskDetail,
  removeCrmTaskAttachment,
  startCrmTask,
  unfinishCrmTask
} from '@/service/api/crms';
import { uploadFile } from '@/service/api/system/personal-setting';
import type { FileInfo } from '@/service/api/system/personal-setting';
// 20261206-chenweihua：任务与项目「关联即绑定」，详情页展示关联项目 + 同业务对象的其他任务
import { pmProjectApi } from '@/service/api/pm';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_TASK_STATUS_LABEL, CRM_TASK_TYPE_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { formatFileSize } from '@/views/crms/office/document/documentColumns';
import type { CrmApprovalFlow, CrmDocAction, CrmTask, CrmTaskAttachment, CrmTaskCmd } from '@/types/api/crms';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { TASK_PERMS } from '@/views/crms/office/perms';
import TaskCommentPanel from '@/views/crms/office/components/TaskCommentPanel.vue';
import TaskFinishModal from '@/views/crms/office/components/TaskFinishModal.vue';
import TaskFormModal from '@/views/crms/office/components/TaskFormModal.vue';
import RelatedTaskPanel from '@/views/collab-task/components/RelatedTaskPanel.vue';

defineOptions({ name: 'CrmOfficeTaskDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();

const id = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

const task = ref<CrmTask | null>(null);
const loading = ref(false);
const submitting = ref(false);

/**
 * 20261104-chenweihua（BP-04）：服务端算出来的可执行动作。
 *
 * 此前按钮显隐是本页按 status 硬编码的（isDoing / isTimeout / isFinal），
 * 服务端另有一套状态机判定 —— 两边走偏就出现「按钮能点、点了报状态不允许」。
 */
const actions = ref<CrmDocAction[]>([]);

/** 20261104-chenweihua（BP-04）：任务操作流水（动态区的数据源） */
const flow = ref<CrmApprovalFlow[]>([]);

const status = computed(() => task.value?.status ?? 'not_started');
const isDoing = computed(() => status.value === 'doing');

/** 20261123-chenweihua：参与人员姓名串（participants jsonb 已由请求层还原成数组） */
const participantsText = computed(() => (task.value?.participants ?? []).map(item => item.name).join('、') || '—');

/** 服务端是否放行这个动作 */
function allowed(action: CrmDocAction): boolean {
  return actions.value.includes(action);
}

/**
 * 20261206-chenweihua：关联项目名称。
 * 任务行只存 projectId（同一行数据项目页也在用），名称按需查一次项目详情；
 * 查不到时只显示「已关联项目」不显示名字，不能让整页详情因项目接口异常打不开。
 */
const projectName = ref('');

async function loadProjectName(): Promise<void> {
  const pid = task.value?.projectId;
  if (!pid) {
    projectName.value = '';
    return;
  }
  try {
    const project = await pmProjectApi.detail(String(pid));
    projectName.value = project?.name || '';
  } catch {
    projectName.value = '';
  }
}

/** 打开关联项目（项目详情任务页） */
function openProject(): void {
  const pid = task.value?.projectId;
  if (!pid) return;
  window.open(`/pm/projects/detail/${pid}?tab=tasks`, '_blank');
}

async function loadDetail(): Promise<void> {
  if (!id.value) return;
  loading.value = true;
  try {
    // 20261104-chenweihua（BP-04）：改走统一详情端点 ——
    // 一次给全「任务 + 可执行动作 + 操作流水」。
    const detail = await getCrmTaskDetail(id.value);
    task.value = detail.doc as CrmTask;
    actions.value = detail.actions ?? [];
    flow.value = detail.flow ?? [];
    // 关联项目名称随详情一起刷新（编辑里换了项目要立即反映）
    loadProjectName();
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留上一次的数据不置空。
  } finally {
    loading.value = false;
  }
}

function goBack(): void {
  router.push({ path: '/crms/office/task' });
}

/* 处理任务 / 未能完成 */
const finishShow = ref(false);
const finishMode = ref<'finish' | 'unfinished'>('finish');

/**
 * 开始处理（未开始 → 进行中）。
 *
 * 20261104-chenweihua（BP-04）：状态机里 not_started → doing 是唯一一条正路，
 * 此前后端没有这条路径的端点，「未开始」的任务只能取消或删除。
 */
async function handleStart(): Promise<void> {
  if (!id.value) return;
  submitting.value = true;
  try {
    await startCrmTask(id.value);
    message.success('任务已开始处理');
    await loadDetail();
  } catch {
    // 20261104-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

function openFinish(mode: 'finish' | 'unfinished'): void {
  finishMode.value = mode;
  finishShow.value = true;
}

async function submitFinish(result: string): Promise<void> {
  if (!id.value) return;
  submitting.value = true;
  try {
    // 20261104-chenweihua（BP-04）：「未能完成」此前调的是 finish 接口 ——
    // finish 只会把状态写成 finished，于是用户点「未能完成」、
    // 页面提示「已标记为未完成」，库里记的却是已完成。
    // 后端补了独立的 unfinish 端点，这里按模式分别调。
    if (finishMode.value === 'unfinished') {
      await unfinishCrmTask(id.value, result);
    } else {
      await finishCrmTask(id.value, result);
    }
    message.success(finishMode.value === 'finish' ? '任务已完成' : '任务已标记为未完成');
    finishShow.value = false;
    await loadDetail();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/* 取消任务 */

function handleCancel(): void {
  const target = task.value;
  if (!target) return;
  dialog.warning({
    title: '取消任务',
    content: `确认取消任务「${target.title}」？取消后任务不可再处理。`,
    positiveText: '确认取消',
    negativeText: '返回',
    onPositiveClick: async () => {
      try {
        await cancelCrmTask(target.id);
        message.success('任务已取消');
        await loadDetail();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/* 编辑任务 */

const formShow = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);

async function submitForm(payload: CrmTaskCmd): Promise<void> {
  submitting.value = true;
  try {
    await crmTaskApi.update(payload);
    message.success('任务已更新');
    formShow.value = false;
    await loadDetail();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/* 删除任务 */

function handleRemove(): void {
  const target = task.value;
  if (!target) return;
  dialog.warning({
    title: '删除任务',
    content: '是否确定删除对应的记录？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmTaskApi.remove(target.id);
        message.success('任务已删除');
        goBack();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/**
 * 各状态的页面名。
 *
 * 20261030-chenweihua：原型给六种状态各画了一张详情图，页面上各写了一个页面名
 * （普通任务详情(未开始) / (进行中) / (未完成) / (已完成) / (已取消) / (已超时)），
 * 这里用字面量表一一对应，不用模板串拼 —— 拼出来的名字在代码里搜不到。
 */
const TASK_DETAIL_TITLES: Record<string, string> = {
  not_started: '普通任务详情(未开始)',
  doing: '普通任务详情(进行中)',
  unfinished: '普通任务详情(未完成)',
  finished: '普通任务详情(已完成)',
  cancelled: '普通任务详情(已取消)',
  timeout: '普通任务详情(已超时)'
};

/** 任务动态里的两条固定文案（原型原文，原因备注为空时写「无」） */
const TIMELINE_UNFINISHED_TEXT = '任务未完成 原因备注：无';
const TIMELINE_CANCELLED_TEXT = '取消了任务 原因备注：无';

/**
 * 流水条目文案（BP-04）。
 *
 * 原型的写法：任务进度：0%，任务未开始 原因备注：… / 任务进度：100%，任务已完成 原因备注：… /
 * 任务未完成 原因备注：… / 取消了任务 原因备注：…。
 */
function flowText(row: CrmApprovalFlow): string {
  const remark = formatCrmText(row.remark);
  if (row.action === 'task_finish') return `任务进度：100%，任务已完成 原因备注：${remark}`;
  if (row.action === 'task_unfinish') return `任务未完成 原因备注：${remark}`;
  if (row.action === 'task_cancel') return `取消了任务 原因备注：${remark}`;
  const step = row.stepName ?? row.action;
  return remark === '—' ? step : `${step} 原因备注：${remark}`;
}

/** 页面标题（原型按状态给了六个页面名） */
const detailTitle = computed(() => TASK_DETAIL_TITLES[status.value ?? ''] ?? '普通任务详情');

/* 相关附件（20261123） */

/**
 * 20261123-chenweihua：附件已接真 —— 文件本体走统一附件上传（crm 目录），
 * 元数据登记进任务的 attachments jsonb，随详情下发。
 * 原型口径：「上传附件」只在进行中出现；删除按 edit 权限收口（后端同口径校验）。
 */
const uploadRef = ref<UploadInst | null>(null);
const attachmentUploading = ref(false);
const canUploadAttachment = computed(() => isDoing.value && hasAuth(TASK_PERMS.edit.code));
const canRemoveAttachment = computed(() => hasAuth(TASK_PERMS.edit.code));

/** 文件名后缀 → 附件格式（与客户详情附件页签同一套写法） */
function attachmentFormat(name: string): string {
  const index = name.lastIndexOf('.');
  if (index < 0 || index === name.length - 1) return '—';
  return name.slice(index + 1).toUpperCase();
}

/** 新窗口打开附件（统一上传返回的相对地址走静态映射，与文档管理同口径） */
function openAttachment(row: CrmTaskAttachment): void {
  if (!row.url) {
    message.warning('该附件没有可访问的地址');
    return;
  }
  window.open(row.url, '_blank');
}

const attachmentColumns = computed<DataTableColumns<CrmTaskAttachment>>(() => [
  { title: '附件名称', key: 'name', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '附件格式', key: 'format', width: 90, render: row => attachmentFormat(row.name) },
  { title: '文件大小', key: 'size', width: 100, render: row => formatFileSize(row.size) },
  { title: '上传时间', key: 'uploadTime', width: 160, render: row => formatCrmDateTime(row.uploadTime) },
  { title: '上传人员', key: 'uploaderName', width: 110, render: row => formatCrmText(row.uploaderName) },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render: row => {
      const buttons = [
        h(
          NButton,
          { size: 'tiny', text: true, type: 'primary', onClick: () => openAttachment(row) },
          { default: () => '下载' }
        )
      ];
      if (canRemoveAttachment.value) {
        buttons.push(
          h(
            NButton,
            { size: 'tiny', text: true, type: 'error', onClick: () => handleRemoveAttachment(row) },
            { default: () => '删除' }
          )
        );
      }
      return buttons;
    }
  }
]);

/** 附件表格行主键 */
function attachmentRowKey(row: CrmTaskAttachment): string {
  return row.id;
}

/** 上传：统一附件接口 → 登记进任务 → 重拉详情（上传人/时间由后端生成，以后端为准） */
async function handleAttachmentUpload({ file, onFinish, onError }: UploadCustomRequestOptions): Promise<void> {
  if (!file.file || !id.value) {
    onError();
    return;
  }
  attachmentUploading.value = true;
  try {
    const uploaded = await uploadFile(file.file, 'crm');
    const info = (Array.isArray(uploaded) ? uploaded[0] : uploaded) as Partial<FileInfo> | undefined;
    if (!info?.fileHref) throw new Error('上传未返回文件地址');
    await addCrmTaskAttachment(id.value, {
      name: info.fileName || file.name || '附件',
      url: info.fileHref,
      size: info.fileSize ?? file.file.size
    });
    message.success('附件已上传');
    onFinish();
    await loadDetail();
  } catch (error) {
    onError();
    message.error(error instanceof Error && error.message ? error.message : '附件上传失败');
  } finally {
    attachmentUploading.value = false;
  }
}

/** 删除附件登记（不删磁盘文件，物理删除归文件管理模块） */
function handleRemoveAttachment(row: CrmTaskAttachment): void {
  dialog.warning({
    title: '删除附件',
    content: `确认删除附件「${row.name}」？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await removeCrmTaskAttachment(id.value, row.id);
        message.success('附件已删除');
        await loadDetail();
      } catch {
        // 20261123-chenweihua：请求层已冒泡。
      }
    }
  });
}

/* 任务动态 */

/**
 * 动态条目（BP-04：改由后端的任务操作流水驱动）。
 *
 * 20261104-chenweihua：此前这一区是从任务本身反推的（未开始 / 已完成 / 未完成 / 已取消），
 * 「处理中 / 未能完成 / 取消」这些真实发生过的动作还原不出来。
 * 后端补了流水表后，这里直接渲染真实流水。
 */
const timeline = computed(() => {
  const item = task.value;
  if (!item) return [];
  if (flow.value.length) {
    return flow.value.map(row => ({
      text: flowText(row),
      operator: formatCrmText(row.operatorName),
      time: formatCrmDateTime(row.operateTime)
    }));
  }
  // 历史任务（补流水表之前建的）：仍按任务本身反推
  const entries: { text: string; operator: string; time: string }[] = [];
  if (item.createTime) {
    entries.push({
      text: `任务进度：0%，任务未开始 原因备注：${formatCrmText(item.remark)}`,
      operator: formatCrmText(item.creatorName),
      time: formatCrmDateTime(item.createTime)
    });
  }
  if (item.finishTime) {
    entries.push({
      text: `任务进度：100%，任务已完成 原因备注：${formatCrmText(item.result)}`,
      operator: formatCrmText(item.ownerName),
      time: formatCrmDateTime(item.finishTime)
    });
  }
  if (item.status === 'unfinished') {
    entries.push({
      text: item.remark ? `任务未完成 原因备注：${item.remark}` : TIMELINE_UNFINISHED_TEXT,
      operator: formatCrmText(item.ownerName),
      time: formatCrmDateTime(item.finishTime ?? item.updateTime)
    });
  }
  if (item.status === 'cancelled') {
    entries.push({
      text: item.remark ? `取消了任务 原因备注：${item.remark}` : TIMELINE_CANCELLED_TEXT,
      operator: formatCrmText(item.ownerName),
      time: formatCrmDateTime(item.finishTime ?? item.updateTime)
    });
  }
  return entries;
});

watch(id, () => {
  loadDetail().catch(() => undefined);
});

onMounted(() => {
  loadDetail().catch(() => undefined);
  fetchCrmUserOptions()
    .then(options => {
      userOptions.value = options;
    })
    .catch(() => {
      // 20261026-chenweihua：失败已冒泡，编辑表单的人员下拉暂时没有选项。
    });
});
</script>

<template>
  <CrmPageShell :title="detailTitle" :description="task ? `任务编号 ${task.taskNo}` : ''">
    <template #extra>
      <NButton size="small" @click="goBack">返回列表</NButton>
    </template>

    <NSpin :show="loading">
      <div class="crm-task-detail">
        <!-- 标题 + 状态 + 动作区 -->
        <div class="crm-task-detail__head">
          <div class="crm-task-detail__title">
            <span class="crm-task-detail__name">{{ detailTitle }}</span>
            <CrmStatusTag :code="status" :label="crmLabel(CRM_TASK_STATUS_LABEL, status)" />
          </div>
          <NSpace :size="8" align="center">
            <NButton
              v-if="allowed('task_start') && hasAuth(TASK_PERMS.edit.code)"
              size="small"
              type="primary"
              @click="handleStart"
            >
              开始处理
            </NButton>
            <NButton
              v-if="allowed('finish') && hasAuth(TASK_PERMS.edit.code)"
              size="small"
              type="primary"
              @click="openFinish('finish')"
            >
              处理任务
            </NButton>
            <NButton
              v-if="canUploadAttachment"
              size="small"
              :loading="attachmentUploading"
              @click="uploadRef?.openOpenFileDialog()"
            >
              上传附件
            </NButton>
            <NButton
              v-if="allowed('unfinish') && hasAuth(TASK_PERMS.edit.code)"
              size="small"
              @click="openFinish('unfinished')"
            >
              未能完成
            </NButton>
            <NButton v-if="allowed('cancel') && hasAuth(TASK_PERMS.edit.code)" size="small" @click="handleCancel">
              取消任务
            </NButton>
            <NButton v-if="allowed('edit') && hasAuth(TASK_PERMS.edit.code)" size="small" @click="formShow = true">
              编辑任务
            </NButton>
            <NButton
              v-if="allowed('remove') && hasAuth(TASK_PERMS.remove.code)"
              size="small"
              type="error"
              @click="handleRemove"
            >
              删除任务
            </NButton>
          </NSpace>
        </div>

        <!-- 基本信息 -->
        <section class="crm-task-detail__section">
          <h3 class="crm-task-detail__section-title">基本信息</h3>
          <NDescriptions :column="2" label-placement="left" bordered size="small">
            <NDescriptionsItem label="任务类型">
              {{ crmLabel(CRM_TASK_TYPE_LABEL, task?.taskType) }}
            </NDescriptionsItem>
            <NDescriptionsItem label="任务标题">{{ formatCrmText(task?.title) }}</NDescriptionsItem>
            <NDescriptionsItem label="完成状态：">{{ crmLabel(CRM_TASK_STATUS_LABEL, status) }}</NDescriptionsItem>
            <NDescriptionsItem label="开始时间">{{ formatCrmDateTime(task?.startTime) }}</NDescriptionsItem>
            <NDescriptionsItem label="结束时间">{{ formatCrmDateTime(task?.deadline) }}</NDescriptionsItem>
            <!-- 20261123-chenweihua：四字段接真值（此前写死 — / — / 准时 / 系统消息） -->
            <NDescriptionsItem label="紧要程度">{{ formatCrmText(task?.priority) }}</NDescriptionsItem>
            <NDescriptionsItem label="关联业务">{{ formatCrmText(task?.bizName) }}</NDescriptionsItem>
            <!-- 20261206-chenweihua：关联项目（任务与项目「关联即绑定」） -->
            <NDescriptionsItem label="关联项目">
              <NButton v-if="task?.projectId" text type="primary" @click="openProject">
                {{ projectName || '已关联项目' }}
              </NButton>
              <span v-else>—</span>
            </NDescriptionsItem>
            <NDescriptionsItem label="任务内容" :span="2">{{ formatCrmText(task?.content) }}</NDescriptionsItem>
            <NDescriptionsItem label="备注" :span="2">{{ formatCrmText(task?.remark) }}</NDescriptionsItem>
            <NDescriptionsItem label="负责人员">{{ formatCrmText(task?.ownerName) }}</NDescriptionsItem>
            <NDescriptionsItem label="参与人员">{{ participantsText }}</NDescriptionsItem>
            <NDescriptionsItem label="任务提醒">{{ formatCrmText(task?.remindType) }}</NDescriptionsItem>
            <NDescriptionsItem label="提醒方式">{{ formatCrmText(task?.remindWay) }}</NDescriptionsItem>
            <NDescriptionsItem label="创建时间">{{ formatCrmDateTime(task?.createTime) }}</NDescriptionsItem>
          </NDescriptions>
        </section>

        <!--
          相关附件（20261123：统一附件上传 + attachments jsonb，真实表格）。
          20261123-chenweihua：有附件才渲染整个区块。NUpload 必须常驻区块之外（隐藏触发器）——
          页头「上传附件」按钮经 uploadRef 打开文件选择框，若随区块一起卸载，
          无附件时页头按钮就失效了；区块内的上传按钮同样走 uploadRef。
        -->
        <NUpload
          v-if="canUploadAttachment"
          ref="uploadRef"
          abstract
          :show-file-list="false"
          :custom-request="handleAttachmentUpload"
        >
          <span class="crm-task-detail__upload-trigger" />
        </NUpload>
        <section v-if="task?.attachments?.length" class="crm-task-detail__section">
          <h3 class="crm-task-detail__section-title">相关附件</h3>
          <NSpace v-if="canUploadAttachment" :size="8" class="crm-task-detail__attach-toolbar">
            <NButton
              size="small"
              type="primary"
              :loading="attachmentUploading"
              @click="uploadRef?.openOpenFileDialog()"
            >
              上传附件
            </NButton>
          </NSpace>
          <NDataTable
            size="small"
            :columns="attachmentColumns"
            :data="task?.attachments ?? []"
            :row-key="attachmentRowKey"
            :bordered="false"
          />
        </section>

        <!--
          相关任务（20261206-chenweihua）：同一客户/订单/线索下的其他任务。
          任务已统一存 collab_task，这里按 biz_type + biz_id 取数，并排除当前任务自己。
        -->
        <section v-if="task?.bizType && task?.bizId" class="crm-task-detail__section">
          <RelatedTaskPanel
            :biz-type="task.bizType || ''"
            :biz-id="String(task.bizId)"
            :biz-name="task.bizName || ''"
            :exclude-id="id"
            title="相关任务"
            :show-create="false"
          />
        </section>

        <!-- 评论记录（20261123：两级回复、免审核，参照信息平台文章评论） -->
        <section class="crm-task-detail__section">
          <TaskCommentPanel :task-id="id" :creator-id="task?.creatorId ?? ''" />
        </section>

        <!-- 任务动态 -->
        <section class="crm-task-detail__section">
          <h3 class="crm-task-detail__section-title">任务动态</h3>
          <NTimeline v-if="timeline.length">
            <NTimelineItem
              v-for="(entry, index) in timeline"
              :key="index"
              :title="entry.operator"
              :time="entry.time"
              type="info"
            >
              <div class="crm-task-detail__timeline-text">{{ entry.text }}</div>
            </NTimelineItem>
          </NTimeline>
          <NAlert v-else type="info" :bordered="false" title="暂无动态">任务还没有产生处理记录。</NAlert>
        </section>
      </div>
    </NSpin>

    <TaskFinishModal
      :show="finishShow"
      :submitting="submitting"
      @update:show="v => (finishShow = v)"
      @submit="submitFinish"
    />

    <TaskFormModal
      :show="formShow"
      :task="task"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-task-detail__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 4px 0 14px;
  flex-wrap: wrap;
}

.crm-task-detail__title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.crm-task-detail__name {
  font-size: 15px;
  font-weight: 600;
}

.crm-task-detail__section {
  padding-bottom: 20px;
}

.crm-task-detail__section-title {
  margin: 0 0 10px;
  font-size: 14px;
  font-weight: 600;
}

.crm-task-detail__timeline-text {
  font-size: 13px;
}

.crm-task-detail__attach-toolbar {
  margin-bottom: 10px;
}

/* 20261123-chenweihua：常驻 NUpload 的隐藏触发器 —— 只借它的文件选择框，不显示任何 UI */
.crm-task-detail__upload-trigger {
  display: none;
}

.crm-task-detail__tip {
  margin-top: 12px;
}
</style>
