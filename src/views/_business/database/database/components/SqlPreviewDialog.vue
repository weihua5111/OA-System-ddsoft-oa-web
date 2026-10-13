<script setup lang="ts">
/**
 * 20261013-chenweihua: 「先预览 SQL 再执行」对话框（FE4.4）
 *
 * <p>核心安全交互：涉及 DDL/DML 的语句必须先把<b>将要执行的语句原文</b>摊给用户看，
 * 危险等级还要二次确认。这样做的理由很直接 —— 后端 Agent C 在做 F6.5 强制，
 * 前端这一层不是重复，而是<b>让用户在点下去之前真的看清楚自己在改什么</b>。</p>
 *
 * <p>判定逻辑全部委托给 {@link ../utils/sqlAnalyzer}（纯函数、有单测），
 * 本组件只负责展示与确认，避免「改模板时顺手改坏安全判定」。</p>
 */
import { computed, ref, watch } from 'vue';
import { NAlert, NButton, NCheckbox, NModal, NSpace, NTag, NText } from 'naive-ui';
import { type SqlAnalysis, analyzeSql } from '../utils/sqlAnalyzer';

const props = withDefaults(defineProps<Props>(), {
  title: 'SQL 执行预览',
  confirmText: '确认执行',
  loading: false
});

const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void;
  (e: 'confirm'): void;
  (e: 'cancel'): void;
}>();

interface Props {
  visible: boolean;
  /** 将要执行的 SQL 原文 */
  sql: string;
  /** 标题 */
  title?: string;
  /** 确认按钮文案 */
  confirmText?: string;
  /** 执行中 */
  loading?: boolean;
  /** 隐藏确认按钮（只预览不执行时用） */
  readonly?: boolean;
}

const confirmed = ref(false);
/** 分析结果 —— 空 SQL 时返回安全态，不会误弹红色警告 */
const analysis = computed<SqlAnalysis>(() => analyzeSql(props.sql));

/** 危险等级 → naive-ui 标签类型 */
const tagType = computed<'default' | 'info' | 'success' | 'warning' | 'error'>(() => {
  switch (analysis.value.dangerLevel) {
    case 'danger':
      return 'error';
    case 'caution':
      return 'warning';
    case 'safe':
      return 'success';
    default:
      return 'info';
  }
});

const tagText = computed(() => {
  switch (analysis.value.dangerLevel) {
    case 'danger':
      return '高风险';
    case 'caution':
      return '需确认';
    default:
      return '安全';
  }
});

/**
 * 确认按钮是否可点
 *
 * 🔴 危险语句必须用户<b>手动勾选</b>「我已确认」才能点执行。
 * 如果只靠 NPopconfirm 的「确定」按钮，用户在弹窗里点了「确定」就等于执行了 ——
 * 但他很可能根本没读完上面的 SQL。这条路径就是 FE4.4 存在的意义。
 */
const canConfirm = computed(() => {
  if (!props.sql.trim()) return false;
  if (analysis.value.requiresConfirm && !confirmed.value) return false;
  return true;
});

function handleConfirm() {
  if (!canConfirm.value) return;
  emit('confirm');
}

function handleCancel() {
  emit('cancel');
  emit('update:visible', false);
}

// 每次打开都要重置勾选状态：否则上一次确认过，这次新开就默认放行
watch(
  () => props.visible,
  v => {
    if (v) {
      confirmed.value = false;
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="title"
    style="width: 760px; max-width: 95vw"
    :mask-closable="false"
    @update:show="(v: boolean) => emit('update:visible', v)"
  >
    <NSpace vertical size="medium">
      <!-- 风险摘要 -->
      <div class="risk-summary">
        <NTag :type="tagType" size="small">{{ tagText }}</NTag>
        <NTag size="small" type="info">{{ analysis.label }}</NTag>
        <span class="risk-reason">{{ analysis.reason }}</span>
      </div>

      <!-- 无 WHERE 的全表操作：单独用最醒目的样式再喊一次 -->
      <NAlert v-if="analysis.unboundedOps.length" type="error" :show-icon="true">
        <ul class="op-list">
          <li v-for="op in analysis.unboundedOps" :key="op">{{ op }}</li>
        </ul>
      </NAlert>

      <!-- 将要执行的语句 -->
      <div>
        <div class="section-label">将要执行的语句</div>
        <pre class="sql-preview">{{ sql || '（空）' }}</pre>
      </div>

      <!-- 涉及的表 -->
      <div v-if="analysis.referencedTables.length">
        <div class="section-label">涉及对象</div>
        <NSpace size="small">
          <NTag v-for="t in analysis.referencedTables" :key="t" size="tiny" type="default">
            {{ t }}
          </NTag>
        </NSpace>
      </div>

      <!-- 危险语句的强制确认 -->
      <NAlert v-if="analysis.requiresConfirm" type="warning" :show-icon="true">
        <NText depth="2" class="confirm-hint">这条语句会修改数据或结构。请确认上方 SQL 与你的预期一致后再执行。</NText>
        <NCheckbox v-model:checked="confirmed" class="confirm-check">我已核对上述语句，确认执行</NCheckbox>
      </NAlert>
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton
          v-if="!readonly"
          :type="analysis.dangerLevel === 'danger' ? 'error' : 'primary'"
          :disabled="!canConfirm"
          :loading="loading"
          @click="handleConfirm"
        >
          {{ confirmText }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.risk-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.risk-reason {
  font-size: 13px;
  color: var(--text-color-2);
}

.section-label {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-color-2);
}

.sql-preview {
  margin: 0;
  padding: 12px;
  max-height: 320px;
  overflow: auto;
  background: var(--hover-color);
  border: 1px solid var(--border-color);
  border-radius: 4px;
  font-family: 'Monaco', 'Menlo', 'Courier New', monospace;
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
}

.op-list {
  margin: 0;
  padding-left: 18px;
}

.confirm-hint {
  font-size: 13px;
}

.confirm-check {
  margin-top: 8px;
}
</style>
