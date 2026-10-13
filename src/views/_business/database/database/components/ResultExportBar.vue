<script setup lang="ts">
/**
 * 20261013-chenweihua: 查询结果导出（FE4.5）
 *
 * <p>复用后端 {@code ExportController}（{@code /database/export/excel}、
 * {@code /database/export/csv}），不新建接口。</p>
 *
 * <p>🔴 导出的限行是<b>硬需求</b>，不是优化：ExportController 里两个端点都写死了
 * {@code executeQuery(..., 10000, ...)}，也就是一次最多导 1 万行。
 * 前端如果把当前页的 50 行原样导出去，用户会以为这就是全量数据 ——
 * 所以 UI 必须<b>如实告知上限</b>，并允许用户自己确认导哪一段。</p>
 */
import { computed, ref } from 'vue';
import { NAlert, NButton, NInputNumber, NRadio, NRadioGroup, NSpace, NTag, useMessage } from 'naive-ui';
import { fetchExportCsv, fetchExportExcel } from '@/service/api/database';

const props = defineProps<Props>();

const emit = defineEmits<{ (e: 'exported'): void }>();

interface Props {
  /** 连接 ID */
  connectionId: string | null;
  /** 待导出的 SQL（通常是用户当前的查询语句） */
  sql: string;
  /** 是否可导出（没连接/没 SQL 时禁用） */
  disabled?: boolean;
}

const message = useMessage();
const exporting = ref(false);
const format = ref<'excel' | 'csv'>('excel');
/** 导出行数上限 —— 与 ExportController 的 10000 硬编码保持一致 */
const maxRows = ref(10000);

/**
 * 🔴 导出用的 SQL 一定由前端自己加 LIMIT，而不是把用户原文直接送后端
 *
 * <p>两个原因：</p>
 * <ol>
 *   <li>用户原文可能没有 LIMIT，`SELECT * FROM 千万行表` 会在后端跑满 1 万行后截断，
 *       但用户在界面上看到的却像全量</li>
 *   <li>后端的 10000 是<b>硬编码</b>，前端不显式加 LIMIT 就无法在 UI 上承诺行数</li>
 * </ol>
 */
const exportSql = computed(() => {
  const base = (props.sql || '').trim().replace(/;\s*$/, '');
  if (!base) return '';
  if (/\blimit\b/i.test(base)) {
    // 用户自己写了 LIMIT：不覆盖，但提示上限
    return base;
  }
  return `${base} LIMIT ${maxRows.value}`;
});

const hasUserLimit = computed(() => /\blimit\b/i.test(props.sql || ''));

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function handleExport() {
  if (!props.connectionId) {
    message.warning('请先选择数据库连接');
    return;
  }
  if (!exportSql.value) {
    message.warning('没有可导出的 SQL');
    return;
  }

  exporting.value = true;
  try {
    const fileName = `query_result_${Date.now()}.${format.value}`;
    const payload = {
      connectionId: props.connectionId,
      sql: exportSql.value,
      fileName
    };
    // 🔴 request() 对 blob 也返回 flat 包装，Blob 在 .data 里。
    //    直接把包装对象丢给 createObjectURL 会得到一个打不开的下载文件。
    const { data: blob } = format.value === 'excel' ? await fetchExportExcel(payload) : await fetchExportCsv(payload);
    if (!blob) {
      message.error('导出失败：后端未返回文件');
      return;
    }
    triggerDownload(blob, fileName);
    message.success(`已导出（最多 ${maxRows.value} 行）`);
    emit('exported');
  } catch {
    message.error('导出失败');
  } finally {
    exporting.value = false;
  }
}
</script>

<template>
  <NSpace vertical size="small" class="export-bar">
    <div class="export-row">
      <span class="label">导出</span>
      <NRadioGroup v-model:value="format" size="small">
        <NRadio value="excel">Excel</NRadio>
        <NRadio value="csv">CSV</NRadio>
      </NRadioGroup>
      <NInputNumber
        v-model:value="maxRows"
        size="small"
        :min="1"
        :max="10000"
        :disabled="hasUserLimit"
        style="width: 120px"
      >
        <template #suffix>行</template>
      </NInputNumber>
      <NButton size="small" type="primary" :loading="exporting" :disabled="disabled || !sql" @click="handleExport">
        导出当前查询
      </NButton>
      <NTag size="tiny" type="info">上限 10000 行</NTag>
    </div>

    <NAlert v-if="hasUserLimit" type="info" :show-icon="false" class="limit-hint">
      SQL 自带 LIMIT，将按你写的条件导出。
    </NAlert>
  </NSpace>
</template>

<style scoped>
.export-bar {
  width: 100%;
}

.export-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.label {
  font-size: 13px;
  color: var(--text-color-2);
}

.limit-hint {
  font-size: 12px;
}
</style>
