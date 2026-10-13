<script setup lang="ts">
/**
 * 20261013-chenweihua: 同名字段关联对话框（清单 B5 / FE5.5）
 *
 * 存在的理由：用户删了「备注」(Fabc) 又新建「备注」(Fxyz)，
 * 系统会**新增一列空值**，用户期望看到历史值却是空的。
 * 本弹窗让用户在「关联历史退役字段」与「新建独立字段」之间显式选择。
 *
 * 🔴🔴 RK5（硬性要求，绝不能违反）：**默认选中「新建独立字段」**
 *
 * 为什么不默认关联：两个都叫「备注」的字段语义可能完全不同
 * （比如旧的「备注」是客户意见、新的「备注」是内部处理意见）。
 * 自动关联 = 把两批语义不同的数据混进同一列，且**没有任何提示**，
 * 用户要到查数据时才发现串了，那时已经无法区分哪些值来自哪一批。
 * 所以这里必须让用户自己决定，而且默认给他「安全」的那一边。
 *
 * 🔴 数据量必须展示：关联选项旁给出 recordCount，
 *    让用户判断「值不值得关联」。0 行 ⇒ 关联无风险；
 *    上万行 ⇒ 这些数据会突然出现在新表单里，需要先想清楚。
 *
 * 候选来源：GET /formdata/fields/retired/{formKey}（后端已按版本倒序排好）。
 *
 * ⚠️ UI 库：naive-ui。本项目**没有** naive-ui 组件自动注册
 *    （vite.config.mts 里没有 naive-ui 的 Components Resolver），
 *    所有组件必须从 'naive-ui' 显式 import，否则模板里是未知组件 → 空白且只在控制台 warn。
 */
import { computed, ref, watch } from 'vue';
import { NAlert, NButton, NEmpty, NInput, NModal, NRadio, NRadioGroup, NSpin, NTag } from 'naive-ui';
import type { RetiredField } from '@/types/api/formdata';

/** 选择结果：关联到哪个历史字段 */
type AssociateChoice = 'associate' | 'standalone';

const props = defineProps<{
  /** 当前新建的字段名（form-create 的 field 值） */
  newField: string;
  /** 当前新建的字段标题（用户看到的名字） */
  newTitle: string;
  /** 候选历史退役字段（已由调用方查好传入，本组件不自己发请求） */
  candidates: RetiredField[];
  /** 是否正在提交（禁用按钮，防重复点击） */
  submitting?: boolean;
}>();

const emit = defineEmits<{
  /**
   * 用户点了「确定」
   *
   * 🔴 `associate: false` 时 `oldField` 一定为 undefined ——
   *    调用方据此**不调**关联保存接口，而不是传空串。
   */
  (e: 'confirm', payload: { associate: boolean; oldField?: string; oldVersion?: number }): void;
  (e: 'cancel'): void;
}>();

/**
 * 选中项
 *
 * 🔴 初始值硬编码为 `'standalone'` 而不是跟着候选列表走 ——
 *    这就是 RK5 的落点。哪怕只有一个候选、哪怕用户是从「新建同名字段」
 *    的入口点进来的，默认也必须是独立字段。
 */
const choice = ref<AssociateChoice>('standalone');

/** 关联时选中的历史字段 fieldName；null = 尚未选 */
const selectedOldField = ref<string | null>(null);

/** 搜索关键词：候选多时按标题/字段名过滤 */
const keyword = ref('');

/**
 * 关键词过滤后的候选
 *
 * 匹配 title 与 fieldName 两列：用户记得的是「备注」这个标题，
 * 但排查问题时手里拿到的往往是 Fabc123 这个字段名。
 */
const filteredCandidates = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return props.candidates;
  return props.candidates.filter(c => `${c.title} ${c.fieldName} ${c.dbColumn}`.toLowerCase().includes(kw));
});

/** 是否可以确定：关联模式下必须先选中一个历史字段 */
const canConfirm = computed(() => {
  if (choice.value === 'standalone') return true;
  return selectedOldField.value !== null;
});

/** 关联模式下当前选中的历史字段对象（用于卡片高亮与行数确认） */
const selectedCandidate = computed(() => {
  if (!selectedOldField.value) return null;
  return props.candidates.find(c => c.fieldName === selectedOldField.value) ?? null;
});

/**
 * 每次打开弹窗都重置选择
 *
 * ⚠️ 不重置的后果很隐蔽：用户第一次选了「关联」，取消后再次新建字段时
 *    弹窗会带着上次的旧选择打开，可能直接命中上次那条历史字段 ——
 *    看着像用户的选择，实际是残留状态。
 */
watch(
  () => props.newField,
  () => {
    choice.value = 'standalone';
    selectedOldField.value = null;
    keyword.value = '';
  }
);

/**
 * 20261013-chenweihua: 格式化后端返回的 ISO 8601 时间
 *
 * 🔴 后端 `RetiredFieldVO.createTime` 是 `yyyy-MM-ddTHH:mm:ss`
 *    （注意 T 分隔，不是空格）。直接 new Date() 在部分浏览器会得到
 *    Invalid Date，于是模板渲染出「退役于 Invalid Date」。
 *    这里显式把 T 换成空格再格式化。
 */
function formatTime(iso?: string): string {
  if (!iso) return '—';
  const normalized = iso.replace('T', ' ');
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * 数据量文案
 *
 * 🔴 recordCount 为 null 时**不能显示「0 条」** ——
 *    null 的语义是「没统计到」，显示 0 会让用户以为关联没有风险。
 */
function recordCountText(item: RetiredField): string {
  if (item.recordCount === null) return '数据量未统计';
  return `已有 ${item.recordCount} 条数据`;
}

/** 数据量高亮：有数据时用警示色，0 行/未统计用常规色 */
function recordCountType(item: RetiredField): 'error' | 'success' | 'default' {
  if (item.recordCount === null) return 'default';
  if (item.recordCount > 0) return 'error';
  return 'success';
}

/**
 * 切换「关联 / 独立」
 *
 * ⚠️ 显式写成函数而不是模板里的 v-model:value：
 *   本项目 vue/no-v-model-argument 是 error 级，v-model:value 过不了门禁。
 *   语义与 v-model 完全一致。
 *
 * 🔴 切到「关联」时**不清空**已选的 selectedOldField：
 *   用户的操作顺序通常是「先选字段，再确认模式」或反过来，
 *   任一顺序都不该把对方的已选状态抹掉。
 */
function handleChoiceChange(value: AssociateChoice) {
  choice.value = value;
}

function handleConfirm() {
  if (!canConfirm.value) return;
  if (choice.value === 'standalone') {
    // 🔴 独立字段：显式 associate=false + 不带 oldField，
    //    让调用方能靠 payload.associate 判定「不要调关联接口」
    emit('confirm', { associate: false });
    return;
  }
  const picked = selectedCandidate.value;
  if (!picked) return;
  emit('confirm', {
    associate: true,
    oldField: picked.fieldName,
    oldVersion: picked.formVersion ?? 1
  });
}

function handleCancel() {
  emit('cancel');
}
</script>

<template>
  <NModal
    :show="true"
    preset="card"
    class="field-associate-dialog"
    :mask-closable="false"
    :closable="false"
    role="dialog"
    aria-modal="true"
    aria-label="检测到同名历史字段"
    @esc="handleCancel"
  >
    <template #header>
      <span class="field-associate-dialog__title">⚠ 检测到同名历史字段</span>
    </template>

    <div class="field-associate-dialog__body">
      <!-- 新建字段的说明：标题 + 字段名，让用户确认弹的是哪个字段 -->
      <p class="field-associate-dialog__new">
        新建「{{ newTitle }}」（{{ newField }}）
        <br />
        与历史退役字段同名：
      </p>

      <!-- 候选列表：展示 标题/字段/版本/类型/数据量/退役时间 -->
      <NSpin :show="submitting === true">
        <div v-if="filteredCandidates.length === 0" class="field-associate-dialog__empty">
          <NEmpty size="small" description="没有匹配的历史退役字段" />
        </div>
        <ul v-else class="field-associate-dialog__candidates">
          <li
            v-for="item in filteredCandidates"
            :key="`${item.formVersion}-${item.fieldName}`"
            class="field-associate-dialog__candidate"
            :class="{ 'is-picked': choice === 'associate' && selectedOldField === item.fieldName }"
          >
            <label class="field-associate-dialog__radio">
              <NRadio
                :checked="choice === 'associate' && selectedOldField === item.fieldName"
                @change="
                  () => {
                    choice = 'associate';
                    selectedOldField = item.fieldName;
                  }
                "
              />
              <span class="field-associate-dialog__name">{{ item.title || '(无标题)' }}</span>
              <span class="field-associate-dialog__field">({{ item.fieldName }})</span>
              <NTag size="small" :bordered="false" type="info">v{{ item.formVersion ?? '?' }}</NTag>
            </label>
            <div class="field-associate-dialog__meta">
              <span>类型 {{ item.dbType || '未知' }}</span>
              <NTag size="small" :bordered="false" :type="recordCountType(item)">
                {{ recordCountText(item) }}
              </NTag>
              <span>退役于 {{ formatTime(item.createTime) }}</span>
            </div>
          </li>
        </ul>
      </NSpin>

      <!--
        🔴 候选多于 5 条时才显示搜索框：候选少时它是纯噪音，
            多到需要筛选时才有用。
      -->
      <!--
        ⚠️ 用 `:value` + `@update:value` 而不是 `v-model:value`：
           语义等价，但 v-model 的参数形式在本项目是 error 级规则。
      -->
      <NInput
        v-if="candidates.length > 5"
        :value="keyword"
        size="small"
        clearable
        placeholder="按标题 / 字段名过滤历史字段"
        class="field-associate-dialog__search"
        @update:value="keyword = $event"
      />

      <NAlert
        v-if="choice === 'associate' && !selectedOldField"
        type="warning"
        :bordered="false"
        class="field-associate-dialog__hint"
      >
        请先选择一个要关联的历史字段
      </NAlert>

      <!-- 两个选项都必须有说明文字（验收项③） -->
      <NRadioGroup
        :value="choice"
        class="field-associate-dialog__choices"
        :name="`field-associate-${newField}`"
        @update:value="handleChoiceChange"
      >
        <NRadio value="associate" class="field-associate-dialog__choice">
          <div class="field-associate-dialog__choice-label">关联到历史字段</div>
          <div class="field-associate-dialog__choice-desc">历史数据立即可见</div>
        </NRadio>
        <NRadio value="standalone" class="field-associate-dialog__choice">
          <div class="field-associate-dialog__choice-label">新建独立字段（默认）</div>
          <div class="field-associate-dialog__choice-desc">视为全新字段，历史数据不显示</div>
        </NRadio>
      </NRadioGroup>

      <p v-if="selectedCandidate && choice === 'associate'" class="field-associate-dialog__confirm-hint">
        确定后，新字段「{{ newTitle }}」将读写列
        <code>{{ selectedCandidate.dbColumn || selectedCandidate.fieldName }}</code>
        ，该列现有 {{ selectedCandidate.recordCount ?? '未知' }} 条历史数据会立即显示。
      </p>
    </div>

    <template #footer>
      <div class="field-associate-dialog__footer">
        <NButton :disabled="submitting === true" @click="handleCancel">取消</NButton>
        <NButton
          type="primary"
          :disabled="!canConfirm || submitting === true"
          :loading="submitting === true"
          @click="handleConfirm"
        >
          确定
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.field-associate-dialog__title {
  font-size: 15px;
  font-weight: 600;
}

/* 原来用 inline style 会被 vue/no-static-inline-styles 拦 */
.field-associate-dialog {
  width: 560px;
  max-width: 92vw;
}

.field-associate-dialog__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.field-associate-dialog__new {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
}

.field-associate-dialog__empty {
  padding: 12px 0;
}

.field-associate-dialog__candidates {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 220px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

.field-associate-dialog__candidate {
  padding: 8px 10px;
  border: 1px solid rgb(224 224 230);
  border-radius: 6px;
  cursor: pointer;
}

.field-associate-dialog__candidate.is-picked {
  border-color: #18a058;
  background-color: rgb(24 160 88 / 6%);
}

.field-associate-dialog__radio {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 13px;
}

.field-associate-dialog__name {
  font-weight: 600;
}

.field-associate-dialog__field {
  color: rgb(24 160 88);
}

.field-associate-dialog__meta {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-top: 4px;
  padding-left: 24px;
  color: #999;
  font-size: 12px;
}

.field-associate-dialog__search {
  margin-top: 4px;
}

.field-associate-dialog__choices {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px dashed rgb(224 224 230);
}

.field-associate-dialog__choice-label {
  font-size: 13px;
}

.field-associate-dialog__choice-desc {
  color: #999;
  font-size: 12px;
}

.field-associate-dialog__confirm-hint {
  margin: 0;
  padding: 8px 10px;
  border-radius: 4px;
  background-color: rgb(255 255 255 / 0%);
  font-size: 12px;
  line-height: 1.7;
}

.field-associate-dialog__footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
