<script setup lang="ts">
/**
 * CRM 列表导出下拉（原型「导出」按钮 + 「导出处理中」面板）
 *
 * 20261026-chenweihua：原型点「导出」不是立刻下载文件，而是弹一个「导出处理中」面板：
 * 「批量导出 N 条数据，共在生成导出文件 X%」+ 进度条 + 「下载导出文件」+「导出文件管理」。
 * 这是**全量导出**（不受当前页 10 条限制），后端异步生成，前端轮询进度。
 * 早先的版本只有「导出本页 CSV」，导出全量时要先手工翻页把数据凑齐 —— 不成立。
 *
 * 20261026-chenweihua：列设置/排序等面板都是「点开即用」，导出多一步：
 * 因为导出要真跑一次后端任务，点了「导出」用户得知道「已经提交了、在生成中」，
 * 所以这里用弹窗而不是下拉菜单承载进度。
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NModal, NProgress, NSpace, NText } from 'naive-ui';
import { crmExportApi } from '@/service/api/crms';
import type { CrmExportTask, CrmExportTaskColumn } from '@/types/api/crms';

interface Props {
  /** 模块名（后端据此选导出器） */
  module: string;
  /** 当前列表的筛选条件，原样传给后端当导出范围 */
  query?: Record<string, unknown>;
  /** 导出文件名前缀 */
  fileName?: string;
  /**
   * 导出列。
   *
   * 20261026-chenweihua：导出列由前端传 —— 页面上勾了哪些列就导哪些列，
   * 列名也用页面上显示的文案，导出文件与屏幕所见一致。
   */
  columns?: CrmExportTaskColumn[];
  /**
   * 按钮文案。
   *
   * 20261027-chenweihua：原型《通话记录_1》把导出按钮写成「下载⌄」，
   * 《短信记录_1》写成「导出⌄」—— 同一个组件按页面取不同文案。
   */
  label?: string;
  /**
   * 触发方式。
   *
   * 20261027-chenweihua：'hidden' 时只留弹窗、不画按钮 ——
   * 原型这两个按钮是**下拉菜单**（下载全部 / 下载所选、当前分类 / 选中数据），
   * 触发器由页面自己画（NDropdown），本组件只负责提交任务与展示进度。
   */
  trigger?: 'button' | 'hidden';
}

const props = withDefaults(defineProps<Props>(), {
  label: '导出',
  trigger: 'button'
});

/** 面板是否打开 */
const show = ref(false);
/** 正在提交任务 */
const submitting = ref(false);
/** 任务 id */
const taskId = ref('');
/** 任务详情 */
const task = ref<CrmExportTask | null>(null);
/** 轮询定时器 */
let timer: ReturnType<typeof setInterval> | null = null;

/** 进度：没有任务时是 0 */
const progress = computed(() => task.value?.progress ?? 0);
/** 是否已完成 */
const done = computed(() => task.value?.status === 'success');
/** 是否失败 */
const failed = computed(() => task.value?.status === 'failed');
/** 导出总条数 */
const totalCount = computed(() => task.value?.totalCount ?? 0);

/** 状态文案 */
const statusText = computed(() => {
  if (failed.value) return '导出失败';
  if (done.value) return '导出完成';
  return '导出处理中';
});

/** 停止轮询 */
function stopPolling(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

/** 轮询任务进度 */
async function poll(): Promise<void> {
  if (!taskId.value) return;
  try {
    const detail = await crmExportApi.detail(taskId.value);
    task.value = detail;
    if (detail.status === 'success' || detail.status === 'failed') {
      stopPolling();
    }
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示，这里停轮询即可，
    // 面板停在「处理中」比疯狂重试好。
    stopPolling();
  }
}

/** 提交导出任务 */
async function submit(): Promise<void> {
  submitting.value = true;
  try {
    const id = await crmExportApi.createTask({
      module: props.module,
      query: props.query ?? {},
      columns: props.columns ?? [],
      fileName: props.fileName
    });
    taskId.value = id;
    task.value = null;
    show.value = true;
    stopPolling();
    timer = setInterval(() => {
      poll().catch(() => undefined);
    }, 1000);
    await poll();
  } finally {
    submitting.value = false;
  }
}

/** 下载导出文件 */
function download(): void {
  if (!taskId.value) return;
  window.open(crmExportApi.downloadUrl(taskId.value), '_blank');
}

watch(show, value => {
  if (!value) stopPolling();
});

// 弹窗没关就切走页面时，watch 不会触发 ⇒ 秒级轮询会一直跑在已卸载的组件上
onBeforeUnmount(stopPolling);

defineExpose({ open: () => (show.value = true), submit });
</script>

<template>
  <!--
 20261027-chenweihua：按钮与弹窗是两个根节点，用一层 span 收口 —— 本仓的模板解析器不接受片段根节点（vue/no-parsing-error），
       NModal 会 teleport 到 body，span 只包住按钮，不影响弹窗位置。 
-->
  <span class="crm-export-dropdown">
    <NButton v-if="props.trigger === 'button'" :loading="submitting" @click="submit">
      <template #icon>
        <i class="i-lucide-download" />
      </template>
      {{ props.label }}
    </NButton>

    <NModal
      :show="show"
      preset="card"
      style="width: 420px; max-height: 85vh"
      title="导出处理中"
      :mask-closable="false"
      :close-on-esc="false"
      @update:show="v => (show = v)"
    >
      <div class="crm-export">
        <NText depth="3">{{ statusText }}</NText>
        <p class="crm-export__desc">
          批量导出
          <strong>{{ totalCount }}</strong>
          条数据，共在生成导出文件
          <strong>{{ progress }}%</strong>
        </p>
        <NProgress
          type="line"
          :percentage="progress"
          :processing="!done && !failed"
          :status="failed ? 'error' : 'default'"
        />
        <p v-if="failed" class="crm-export__error">{{ task?.errorMsg || '导出失败，请重试' }}</p>
        <NSpace class="crm-export__footer" justify="end">
          <NButton size="small" @click="show = false">关闭</NButton>
          <NButton size="small" :disabled="!done" @click="download">下载导出文件</NButton>
          <NButton size="small" tag="a" href="/crms/record/export" target="_blank">导出文件管理</NButton>
        </NSpace>
      </div>
    </NModal>
  </span>
</template>

<style scoped>
.crm-export-dropdown {
  display: inline-flex;
  align-items: center;
}

.crm-export__desc {
  margin: 8px 0 12px;
  font-size: 13px;
}

.crm-export__error {
  margin: 8px 0 0;
  font-size: 13px;
  color: rgb(var(--n-error-color));
}

.crm-export__footer {
  margin-top: 16px;
}
</style>
