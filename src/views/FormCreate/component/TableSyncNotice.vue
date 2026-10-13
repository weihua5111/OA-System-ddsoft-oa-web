<script setup lang="ts">
/**
 * 20261013-chenweihua: 物理表同步状态提示
 *
 * 存在的理由：建表是异步的，用户点「保存」看到成功不代表表已建好。
 * 原实现失败只打后端 WARN 日志，用户完全无感 —— 表没建起来却不知道，
 * 等到填数据时报「表不存在」才发现问题（E13）。
 *
 * 🔴 文案是验收项，不允许简化为「失败」二字：
 *   用户最需要知道的是「我的表单到底保存成功没有」「我的数据会不会丢」。
 *
 * UI 库说明：本模块（FormCreate）既有用 element-plus 也有 naive-ui，
 * 此处跟随同目录的 PhysicalColumnPreview.vue 用 element-plus，保持视觉一致。
 */
import { computed } from 'vue';
// ⚠️ 图标必须显式 import。element-plus 图标不做全局自动注册，
//    漏 import 只会渲染空白（无报错），排查起来很费时间。
import { Loading } from '@element-plus/icons-vue';
import type { TableSyncStatus, TableSyncStatusInfo } from '@/types/api/formdata';

const props = defineProps<{
  /** 当前状态；null 表示尚未开始 */
  status: TableSyncStatus | null;
  /** 状态详情；null 表示后端尚无记录 */
  detail: TableSyncStatusInfo | null;
}>();

const emit = defineEmits<{
  /** 点击「重新同步」 */
  (e: 'retry'): void;
  /** 用户关闭提示 */
  (e: 'close'): void;
}>();

/** 是否为进行中（PENDING / SYNCING） */
const isSyncing = computed(() => props.status === 'PENDING' || props.status === 'SYNCING');

/** 是否成功 */
const isSuccess = computed(() => props.status === 'SUCCESS');

/** 是否失败 */
const isFailed = computed(() => props.status === 'FAILED');

/** NOT_REQUIRED 与 null 都不渲染任何东西 —— 没有错误就没有噪音 */
const shouldRender = computed(() => props.status !== null && props.status !== 'NOT_REQUIRED');

/** 进行中显示的表名：后端还没建好时 tableName 为 null，用占位符 */
const displayTableName = computed(() => props.detail?.tableName || '…');

/**
 * 成功态的统计摘要
 *
 * 🔴 只在有值时显示对应片段：后端某项统计为 null 时（如统计查询失败），
 * 显示「新增 null」比不显示更糟。
 */
const successSummary = computed(() => {
  const d = props.detail;
  if (!d) return '';
  const parts: string[] = [];
  // 🔴 显式判 undefined 而非用 != null：项目 ESLint 禁用 loose 比较，
  //    且后端 Jackson 可能把缺省字段序列化成 undefined，两种都要挡住。
  if (d.totalFields !== null && d.totalFields !== undefined) {
    parts.push(`字段 ${d.totalFields} 个`);
  }
  if (d.addedFields !== null && d.addedFields !== undefined && d.addedFields > 0) {
    parts.push(`新增 ${d.addedFields} 列`);
  }
  if (d.retiredFields !== null && d.retiredFields !== undefined && d.retiredFields > 0) {
    parts.push(`退役 ${d.retiredFields} 列（历史数据保留）`);
  }
  return parts.join('　');
});
</script>

<template>
  <div v-if="shouldRender" class="table-sync-notice">
    <!-- ==================== 进行中 ==================== -->
    <div v-if="isSyncing" class="table-sync-notice__syncing" role="status" aria-live="polite">
      <ElIcon class="is-loading"><Loading /></ElIcon>
      <span class="table-sync-notice__text">表单已保存，正在新建物理表 {{ displayTableName }}…</span>
    </div>

    <!-- ==================== 成功 ==================== -->
    <ElAlert v-else-if="isSuccess" type="success" :closable="true" show-icon @close="emit('close')">
      <template #title>
        <span class="table-sync-notice__title">
          物理表创建成功
          <template v-if="detail?.tableName">（{{ detail.tableName }}）</template>
        </span>
      </template>
      <template v-if="successSummary" #default>
        <div class="table-sync-notice__body">
          <span class="table-sync-notice__summary">{{ successSummary }}</span>
          <!--
            🔴 这里刻意不放「查看表结构」按钮。
               本项目当前没有表结构查看页面（formdata 相关路由尚未建立），
               放一个跳不过去的按钮就是「假按钮」——比没有这个按钮更糟：
               用户点了没反应，会以为系统坏了。
               等 B8 批次把行级数据管理页做好后再接。
          -->
        </div>
      </template>
    </ElAlert>

    <!-- ==================== 失败 ==================== -->
    <ElAlert v-else-if="isFailed" type="error" :closable="true" show-icon title="物理表同步失败" @close="emit('close')">
      <template #default>
        <div class="table-sync-notice__body table-sync-notice__body--error">
          <!--
            🔴 原样展示后端 errorMessage。
               后端保证此串含「表单内容已保存成功，不受影响」+
               「已存数据会自动降级存入兜底列，不会丢失」两句，
               不得在前端裁剪或重组，否则用户会误以为表单没保存而重填一遍。
          -->
          <p class="table-sync-notice__error-text">{{ detail?.errorMessage || '未知原因' }}</p>
          <ElButton link type="primary" size="small" @click="emit('retry')">重试同步</ElButton>
        </div>
      </template>
    </ElAlert>
  </div>
</template>

<style scoped>
.table-sync-notice {
  margin: 8px 0;
}

.table-sync-notice__syncing {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 8px 12px;
  font-size: 13px;
  color: var(--el-text-color-regular);
  background-color: var(--el-fill-color-light);
  border-radius: 4px;
}

.table-sync-notice__title {
  font-weight: 600;
}

.table-sync-notice__body {
  display: flex;
  gap: 12px;
  align-items: center;
}

.table-sync-notice__body--error {
  flex-direction: column;
  gap: 6px;
  align-items: flex-start;
}

.table-sync-notice__summary {
  font-size: 13px;
}

/* 失败原因可能较长（含技术细节），允许换行而不是撑破布局 */
.table-sync-notice__error-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
</style>
