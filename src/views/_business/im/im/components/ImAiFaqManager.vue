<script setup lang="ts">
/**
 * IM AI FAQ 知识库管理（后台 AI 化能力）。
 * 20261227-chenweihua：
 * 1) 支持新增/编辑/启停/删除 FAQ，保存后供 AI 推荐回复做确定性匹配；
 * 2) 「AI 起草答案」由后端模型网关生成建议答案，仅回填编辑框，必须人工确认保存；
 * 3) 组件不直接发消息，也不缓存到 localStorage，数据全部以服务端为准。
 */
import { onMounted, reactive, ref } from 'vue';
import { NButton, NInput, NPopconfirm, NSpin, NSwitch, NTag, useMessage } from 'naive-ui';
import { deleteImAiFaq, draftImAiFaqAnswer, fetchImAiFaqList, saveImAiFaq } from '@/service/api/im-ai-native';
import type { ImAiFaqAiDraftResult, ImAiFaqRecord } from '@/types/api/im-ai-native';

interface FaqForm {
  id: number | null;
  question: string;
  answer: string;
  keywords: string;
  category: string;
  enabled: boolean;
}

const message = useMessage();
const keyword = ref('');
const loading = ref(false);
const saving = ref(false);
const generating = ref(false);
/** 已加载的 FAQ 列表 */
const list = ref<ImAiFaqRecord[]>([]);
/** 是否处于编辑态（新增或编辑同用一张表单） */
const editing = ref(false);
/** 正在编辑的 FAQ ID，null 表示新增 */
const editingId = ref<number | null>(null);
const form = reactive<FaqForm>({
  id: null,
  question: '',
  answer: '',
  keywords: '',
  category: '',
  enabled: true
});

/** 加载 FAQ 列表（按关键词可选过滤） */
async function load() {
  loading.value = true;
  try {
    const res = await fetchImAiFaqList(keyword.value.trim() || undefined);
    list.value = res.items || [];
  } catch (err) {
    message.error(err instanceof Error ? err.message : '加载 FAQ 失败');
  } finally {
    loading.value = false;
  }
}

/** 进入新增态，清空表单 */
function startCreate() {
  editing.value = true;
  editingId.value = null;
  form.id = null;
  form.question = '';
  form.answer = '';
  form.keywords = '';
  form.category = '';
  form.enabled = true;
}

/** 进入编辑态，回填表单 */
function startEdit(item: ImAiFaqRecord) {
  editing.value = true;
  editingId.value = item.id;
  form.id = item.id;
  form.question = item.question || '';
  form.answer = item.answer || '';
  form.keywords = item.keywords || '';
  form.category = item.category || '';
  form.enabled = Boolean(item.enabled);
}

/** 关闭编辑表单 */
function cancelEdit() {
  editing.value = false;
  editingId.value = null;
}

/** 保存 FAQ（新增或编辑） */
async function submit() {
  const question = form.question.trim();
  const answer = form.answer.trim();
  if (!question) {
    message.warning('请填写问题');
    return;
  }
  if (!answer) {
    message.warning('请填写答案');
    return;
  }
  saving.value = true;
  try {
    await saveImAiFaq({
      id: form.id,
      question,
      answer,
      keywords: form.keywords.trim(),
      category: form.category.trim(),
      enabled: form.enabled
    });
    message.success(editingId.value ? 'FAQ 已更新' : 'FAQ 已新增');
    editing.value = false;
    editingId.value = null;
    await load();
  } catch (err) {
    message.error(err instanceof Error ? err.message : '保存失败');
  } finally {
    saving.value = false;
  }
}

/** 删除 FAQ */
async function remove(id: number) {
  try {
    await deleteImAiFaq(id);
    message.success('已删除');
    if (editingId.value === id) cancelEdit();
    await load();
  } catch (err) {
    message.error(err instanceof Error ? err.message : '删除失败');
  }
}

/** 轮询总预算：覆盖后端异步生成最坏耗时（单端点超时 12s × 故障转移最多 2 个端点 ≈ 24s，再留余量） */
const DRAFT_POLL_BUDGET_MS = 30000;

function delay(ms: number): Promise<void> {
  return new Promise<void>(resolve => {
    setTimeout(resolve, ms);
  });
}

interface DraftPollOptions {
  context?: string;
  deadline: number;
  onPending: () => void;
}

/** 单次起草请求；后端返回 pending 时按 retryAfterMs 继续重试直到拿到答案或超出总预算 */
async function requestDraftAnswer(question: string, options: DraftPollOptions): Promise<ImAiFaqAiDraftResult> {
  const res = await draftImAiFaqAnswer({ question, context: options.context });
  if (res.answer || !res.pending || Date.now() >= options.deadline) return res;
  options.onPending();
  await delay(Math.max(300, Number(res.retryAfterMs) || 600));
  return requestDraftAnswer(question, options);
}

/** 模型辅助起草答案：只回填编辑框，不自动保存；后端异步生成时按 retryAfterMs 自动轮询直到完成 */
async function aiDraft() {
  const question = form.question.trim();
  if (!question) {
    message.warning('请先填写问题，再让 AI 起草答案');
    return;
  }
  generating.value = true;
  let pendingNoticeShown = false;
  try {
    const res = await requestDraftAnswer(question, {
      context: form.keywords.trim() || undefined,
      deadline: Date.now() + DRAFT_POLL_BUDGET_MS,
      onPending: () => {
        if (pendingNoticeShown) return;
        pendingNoticeShown = true;
        message.info('AI 正在生成建议答案，请稍候…');
      }
    });
    if (res.answer) {
      form.answer = res.answer;
      message.success(`已生成建议答案（模型：${String(res.model?.model || '实时')}），请确认后保存`);
      return;
    }
    message.warning(res.message || '模型暂不可用，请手工填写答案');
  } catch (err) {
    message.error(err instanceof Error ? err.message : 'AI 起草失败');
  } finally {
    generating.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="faq-manager">
    <div class="faq-toolbar">
      <NInput
        v-model:value="keyword"
        size="small"
        clearable
        placeholder="按问题/关键词/分类检索 FAQ"
        class="faq-search"
        @keyup.enter="load"
      />
      <NButton size="small" @click="load">查询</NButton>
      <NButton size="small" type="primary" @click="startCreate">新增 FAQ</NButton>
    </div>

    <!-- 编辑表单：新增/编辑共用 -->
    <div v-if="editing" class="faq-form">
      <div class="faq-form-title">{{ editingId ? '编辑 FAQ' : '新增 FAQ' }}</div>
      <NInput
        v-model:value="form.question"
        size="small"
        type="textarea"
        :rows="2"
        maxlength="500"
        show-count
        placeholder="问题（必填）"
      />
      <NInput
        v-model:value="form.answer"
        size="small"
        type="textarea"
        :rows="4"
        maxlength="4000"
        placeholder="答案（必填）：可直接发送给同事的标准答复"
      />
      <div class="faq-form-row">
        <NInput v-model:value="form.keywords" size="small" placeholder="检索关键词，逗号/空格分隔" />
        <NInput v-model:value="form.category" size="small" placeholder="分类（可选）" />
      </div>
      <div class="faq-form-row faq-form-actions">
        <label class="faq-enabled">
          <span>启用</span>
          <NSwitch v-model:value="form.enabled" size="small" />
        </label>
        <span class="faq-actions-right">
          <NButton size="small" :loading="generating" @click="aiDraft">AI 起草答案</NButton>
          <NButton size="small" @click="cancelEdit">取消</NButton>
          <NButton size="small" type="primary" :loading="saving" @click="submit">保存</NButton>
        </span>
      </div>
    </div>

    <!-- FAQ 列表 -->
    <NSpin :show="loading">
      <div v-if="!list.length && !loading" class="faq-empty">暂无 FAQ，点击「新增 FAQ」维护常用问答</div>
      <div v-for="item in list" :key="item.id" class="faq-item">
        <div class="faq-item-head">
          <span class="faq-item-q">{{ item.question }}</span>
          <NTag size="tiny" :type="item.enabled ? 'success' : 'default'">
            {{ item.enabled ? '启用' : '停用' }}
          </NTag>
          <NTag v-if="item.category" size="tiny" type="info">{{ item.category }}</NTag>
          <span class="faq-hit">命中 {{ item.hitCount }}</span>
          <span class="faq-item-ops">
            <NButton text size="tiny" type="primary" @click="startEdit(item)">编辑</NButton>
            <NPopconfirm @positive-click="remove(item.id)">
              <template #trigger>
                <NButton text size="tiny" type="error">删除</NButton>
              </template>
              确认删除该 FAQ？
            </NPopconfirm>
          </span>
        </div>
        <div class="faq-item-a">{{ item.answer }}</div>
        <div v-if="item.keywords" class="faq-item-k">关键词：{{ item.keywords }}</div>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
/* 20261227-chenweihua：FAQ 管理区样式，紧凑排布并限制高度避免撑破弹窗 */
.faq-manager {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.faq-toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
}
.faq-search {
  flex: 1;
}
.faq-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--n-border-color, #e5e7eb);
  border-radius: 8px;
  background: rgba(0, 92, 242, 0.03);
}
.faq-form-title {
  font-size: 13px;
  font-weight: 600;
  color: #1f2329;
}
.faq-form-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.faq-form-actions {
  justify-content: space-between;
}
.faq-enabled {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #4e5969;
}
.faq-actions-right {
  display: inline-flex;
  gap: 8px;
}
.faq-empty {
  padding: 24px 0;
  text-align: center;
  font-size: 12px;
  color: #86909c;
}
.faq-item {
  padding: 8px 10px;
  margin-top: 8px;
  border: 1px solid #eef0f4;
  border-radius: 8px;
  background: #fff;
}
.faq-item-head {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-wrap: wrap;
}
.faq-item-q {
  flex: 1;
  min-width: 160px;
  font-size: 13px;
  font-weight: 600;
  color: #1f2329;
  word-break: break-word;
}
.faq-hit {
  font-size: 12px;
  color: #86909c;
}
.faq-item-ops {
  display: inline-flex;
  gap: 8px;
}
.faq-item-a {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: #4e5969;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 72px;
  overflow: hidden;
}
.faq-item-k {
  margin-top: 4px;
  font-size: 12px;
  color: #86909c;
}
</style>
