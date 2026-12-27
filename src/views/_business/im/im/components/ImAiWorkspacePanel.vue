<script setup lang="ts">
/**
 * IM AI 工作台（模态面板）：未读/我未回复聚合、未读与定时摘要、待办落库/转日程、FAQ/知识库推荐、托管规则、AI 审计。
 * 20261227-chenweihua：
 * 1) 所有 AI 结果只做展示、提醒与草稿回填，不自动发送任何消息；
 * 2) 点击未读/待回复会话通过 select-session 事件交给父级走正常切会话逻辑；
 * 3) 数据按需加载（切页签/打开面板）并带错误兜底，接口失败不影响传统聊天。
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import ImAiFaqManager from './ImAiFaqManager.vue';
import {
  checkImAiDigest,
  completeImAiTodo,
  deleteImAiTakeoverRule,
  fetchImAiAuditList,
  fetchImAiDigest,
  fetchImAiDigestHistory,
  fetchImAiDigestSub,
  fetchImAiRecommendReply,
  fetchImAiTakeoverRules,
  fetchImAiTodos,
  fetchImAiUnreadAggregate,
  fetchPersistedImAiTodos,
  hitImAiFaq,
  persistImAiTodo,
  removeImAiTodo,
  saveImAiDigestSub,
  saveImAiTakeoverRule,
  scheduleImAiTodo
} from '@/service/api/im-ai-native';
import type {
  ImAiAuditItem,
  ImAiDigestRecord,
  ImAiRecommendItem,
  ImAiTakeoverRule,
  ImAiTodoRecord,
  ImAiUnreadSession,
  ImAiUnreadTotals
} from '@/types/api/im-ai-native';

/** 工作台页签 */
type WorkspaceTab = 'unread' | 'todos' | 'recommend' | 'rules' | 'faq' | 'audit';

const props = withDefaults(
  defineProps<{
    show: boolean;
    /** 打开时默认停留的页签 */
    initialTab?: WorkspaceTab;
    sessionId: string;
    sessionType?: string;
    sessionName?: string;
  }>(),
  { initialTab: 'unread', sessionType: 'friend', sessionName: '' }
);

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  /** 采纳推荐回复/FAQ 答案后回填输入框（由父级走常规发送流程） */
  (e: 'draft', text: string): void;
  /** 点击未读/待回复会话跳转 */
  (e: 'select-session', payload: { sessionId: string; type: string }): void;
}>();

const message = useMessage();
const tab = ref<WorkspaceTab>('unread');

// ---------------- 未读与我未回复 / 摘要 ----------------
const unreadLoading = ref(false);
const digestLoading = ref(false);
const unreadSessions = ref<ImAiUnreadSession[]>([]);
const unreadTotals = ref<ImAiUnreadTotals>({});
const digestText = ref('');
const digestModelUsed = ref(false);
const digestDegraded = ref(false);

// ---------------- 待办 ----------------
const todoLoading = ref(false);
const todoCandidates = ref<string[]>([]);
const persistedTodos = ref<ImAiTodoRecord[]>([]);
const todoBusyId = ref<number | null>(null);

// ---------------- 推荐回复 ----------------
const recQuery = ref('');
const recLoading = ref(false);
const recItems = ref<ImAiRecommendItem[]>([]);
const recMessage = ref('');

// ---------------- 托管规则 / 定时摘要 ----------------
const rules = ref<ImAiTakeoverRule[]>([]);
const ruleKeyword = ref('');
const ruleLoading = ref(false);
const ruleSaving = ref(false);
const digestSubEnabled = ref(false);
const digestSubHour = ref(9);
const digestSubSaving = ref(false);
const digestHistory = ref<ImAiDigestRecord[]>([]);
const digestCheckBusy = ref(false);

// ---------------- 审计 ----------------
const auditLoading = ref(false);
const auditItems = ref<ImAiAuditItem[]>([]);

/** 当前会话已落库的待办文案集合：用于把候选按钮置为「已落库」防重复点击 */
const persistedContentSet = computed(() => {
  const set = new Set<string>();
  persistedTodos.value
    .filter(item => String(item.sessionId) === String(props.sessionId))
    .forEach(item => set.add(item.content));
  return set;
});

/** 审计动作码的中文说明 */
const AUDIT_LABELS: Record<string, string> = {
  'im.ai.todo.persist': '待办落库',
  'im.ai.todo.list': '查询待办',
  'im.ai.todo.complete': '完成待办',
  'im.ai.todo.remove': '删除待办',
  'im.ai.todo.to-schedule': '待办转日程',
  'im.ai.unread.aggregate': '未读与未回复聚合',
  'im.ai.digest': '未读摘要',
  'im.ai.digest.scheduled': '定时摘要',
  'im.ai.digest.subscribe': '定时摘要设置',
  'im.ai.rule.save': '保存托管规则',
  'im.ai.rule.delete': '删除托管规则',
  'im.ai.faq.save': '保存 FAQ',
  'im.ai.faq.delete': '删除 FAQ',
  'im.ai.faq.ai-draft': 'AI 起草 FAQ 答案',
  'im.ai.recommend.reply': '推荐回复'
};

function errText(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

/** 弹窗显隐：关闭时直接回传父级 */
function onShowChange(value: boolean) {
  emit('update:show', value);
}

// ---------------- 未读聚合 / 摘要 ----------------
async function loadUnread() {
  unreadLoading.value = true;
  try {
    const res = await fetchImAiUnreadAggregate(20);
    unreadSessions.value = res.sessions || [];
    unreadTotals.value = res.totals || {};
  } catch (err) {
    message.error(errText(err, '未读聚合暂不可用'));
  } finally {
    unreadLoading.value = false;
  }
}

/** 生成未读/待回复摘要：优先真实模型，降级时给出规则摘要 */
async function runDigest() {
  digestLoading.value = true;
  try {
    const res = await fetchImAiDigest(true, 20);
    digestText.value = res.digestText || '';
    digestModelUsed.value = Boolean(res.modelUsed);
    digestDegraded.value = Boolean(res.degraded);
    unreadSessions.value = res.sessions || unreadSessions.value;
    unreadTotals.value = res.totals || unreadTotals.value;
    if (res.degraded) {
      message.warning('模型暂不可用，已使用规则摘要');
    }
  } catch (err) {
    message.error(errText(err, '生成摘要失败'));
  } finally {
    digestLoading.value = false;
  }
}

/** 点击会话行：跳转并关闭工作台 */
function openSession(row: ImAiUnreadSession) {
  emit('select-session', { sessionId: String(row.sessionId), type: row.type === 'group' ? 'group' : 'friend' });
  emit('update:show', false);
}

// ---------------- 待办 ----------------
async function loadTodos() {
  todoLoading.value = true;
  try {
    const [candidateRes, persistedRes] = await Promise.all([
      props.sessionId
        ? fetchImAiTodos({ sessionId: props.sessionId, sessionType: props.sessionType as 'friend' | 'group', limit: 20 })
        : Promise.resolve({ items: [] }),
      fetchPersistedImAiTodos({ limit: 100 })
    ]);
    todoCandidates.value = (candidateRes.items || [])
      .map(item => (item.text || '').trim())
      .filter(text => Boolean(text));
    persistedTodos.value = persistedRes.items || [];
  } catch (err) {
    message.error(errText(err, '加载待办失败'));
  } finally {
    todoLoading.value = false;
  }
}

/** 待办候选人工确认落库 */
async function persistTodo(text: string) {
  if (!props.sessionId) return;
  try {
    const res = await persistImAiTodo({
      sessionId: props.sessionId,
      sessionType: props.sessionType,
      sessionName: props.sessionName || '',
      content: text
    });
    message.success(res.duplicate ? '该待办已落库' : '待办已落库');
    const persisted = await fetchPersistedImAiTodos({ limit: 100 });
    persistedTodos.value = persisted.items || [];
  } catch (err) {
    message.error(errText(err, '待办落库失败'));
  }
}

/** 待办转日程（默认下一个整点后 1 小时，可持续 1 小时） */
async function toSchedule(todo: ImAiTodoRecord) {
  todoBusyId.value = todo.id;
  try {
    const res = await scheduleImAiTodo({ id: todo.id });
    const time = res.todo?.scheduleStartTime;
    message.success(res.duplicate ? '该待办已转日程' : `已转为日程${time ? `：${time}` : ''}`);
    await loadTodos();
  } catch (err) {
    message.error(errText(err, '转日程失败'));
  } finally {
    todoBusyId.value = null;
  }
}

/** 标记完成 */
async function completeTodo(todo: ImAiTodoRecord) {
  todoBusyId.value = todo.id;
  try {
    await completeImAiTodo(todo.id);
    message.success('已完成');
    await loadTodos();
  } catch (err) {
    message.error(errText(err, '操作失败'));
  } finally {
    todoBusyId.value = null;
  }
}

/** 删除待办 */
async function removeTodo(todo: ImAiTodoRecord) {
  todoBusyId.value = todo.id;
  try {
    await removeImAiTodo(todo.id);
    message.success('已删除');
    await loadTodos();
  } catch (err) {
    message.error(errText(err, '删除失败'));
  } finally {
    todoBusyId.value = null;
  }
}

// ---------------- 推荐回复 ----------------
async function runRecommend() {
  recLoading.value = true;
  recMessage.value = '';
  try {
    const res = await fetchImAiRecommendReply({
      sessionId: props.sessionId,
      sessionType: props.sessionType,
      query: recQuery.value.trim() || undefined,
      limit: 3
    });
    recItems.value = res.items || [];
    if (res.message) {
      recMessage.value = res.message;
    } else if (!recItems.value.length) {
      recMessage.value = '暂无匹配的 FAQ 或知识库条目，可尝试补充更具体的关键词';
    }
  } catch (err) {
    message.error(errText(err, '推荐回复暂不可用'));
  } finally {
    recLoading.value = false;
  }
}

/** 采纳推荐：回填输入框（FAQ 命中计数 +1，失败不影响回填） */
function adopt(item: ImAiRecommendItem) {
  const text = (item.answer || '').trim();
  if (!text) {
    message.warning('该推荐内容为空');
    return;
  }
  emit('draft', text);
  if (item.type === 'FAQ' && item.id) {
    hitImAiFaq(item.id).catch(() => {
      // 命中计数失败不影响主流程
    });
  }
  message.success('已填入输入框，请确认后自行发送');
  emit('update:show', false);
}

// ---------------- 托管规则 / 定时摘要 ----------------
async function loadRules() {
  ruleLoading.value = true;
  try {
    const [ruleRes, subRes, historyRes] = await Promise.all([
      fetchImAiTakeoverRules(),
      fetchImAiDigestSub(),
      fetchImAiDigestHistory(10)
    ]);
    rules.value = ruleRes.items || [];
    digestSubEnabled.value = Boolean(subRes.enabled);
    digestSubHour.value = Number(subRes.runHour ?? 9);
    digestHistory.value = historyRes.items || [];
  } catch (err) {
    message.error(errText(err, '加载规则与摘要配置失败'));
  } finally {
    ruleLoading.value = false;
  }
}

async function addRule() {
  const keyword = ruleKeyword.value.trim();
  if (!keyword) {
    message.warning('请输入关键词');
    return;
  }
  ruleSaving.value = true;
  try {
    await saveImAiTakeoverRule({ keyword, action: 'REMIND', enabled: true });
    ruleKeyword.value = '';
    message.success('规则已保存');
    await loadRules();
  } catch (err) {
    message.error(errText(err, '保存规则失败'));
  } finally {
    ruleSaving.value = false;
  }
}

async function toggleRule(rule: ImAiTakeoverRule) {
  try {
    await saveImAiTakeoverRule({ keyword: rule.keyword, action: rule.action, enabled: !rule.enabled });
    await loadRules();
  } catch (err) {
    message.error(errText(err, '更新规则失败'));
  }
}

async function removeRule(rule: ImAiTakeoverRule) {
  try {
    await deleteImAiTakeoverRule(rule.id);
    message.success('已删除规则');
    await loadRules();
  } catch (err) {
    message.error(errText(err, '删除规则失败'));
  }
}

async function saveDigestSetting() {
  digestSubSaving.value = true;
  try {
    const hour = Math.max(0, Math.min(23, Number(digestSubHour.value ?? 9)));
    digestSubHour.value = hour;
    const res = await saveImAiDigestSub({ enabled: digestSubEnabled.value, runHour: hour });
    digestSubEnabled.value = Boolean(res.enabled);
    message.success(digestSubEnabled.value ? `已开启定时摘要（每天 ${hour} 点后首次打开生成）` : '已关闭定时摘要');
  } catch (err) {
    message.error(errText(err, '保存定时摘要失败'));
  } finally {
    digestSubSaving.value = false;
  }
}

/** 立即检查定时摘要是否到期，到期则生成当天摘要 */
async function runDigestCheck() {
  digestCheckBusy.value = true;
  try {
    const res = await checkImAiDigest();
    if (res.due && res.digest) {
      message.success('今日定时摘要已生成');
    } else if (res.digest) {
      message.info('今日定时摘要已存在');
    } else {
      message.info('未到定时摘要时间或未开启订阅');
    }
    await loadRules();
  } catch (err) {
    message.error(errText(err, '检查定时摘要失败'));
  } finally {
    digestCheckBusy.value = false;
  }
}

// ---------------- 审计 ----------------
async function loadAudit() {
  auditLoading.value = true;
  try {
    const res = await fetchImAiAuditList(50);
    auditItems.value = res.items || [];
  } catch (err) {
    message.error(errText(err, '加载审计失败'));
  } finally {
    auditLoading.value = false;
  }
}

/** 切页签时按需加载对应数据 */
function onTabChange(name: string) {
  tab.value = name as WorkspaceTab;
  if (name === 'todos') loadTodos();
  else if (name === 'rules') loadRules();
  else if (name === 'audit') loadAudit();
}

/** 打开面板：回到默认页签并刷新未读聚合 + 惰性检查定时摘要 */
async function onOpen() {
  tab.value = props.initialTab || 'unread';
  loadUnread();
  onTabChange(tab.value);
  try {
    const res = await checkImAiDigest();
    if (res.due && res.digest) {
      message.success('今日定时摘要已生成，可在「规则与摘要」查看');
    }
  } catch {
    // 定时摘要检查失败不打断工作台打开
  }
}

watch(
  () => props.show,
  opened => {
    if (opened) onOpen();
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="AI 工作台"
    :bordered="false"
    class="ai-ws-modal"
    :style="{ width: '880px', maxWidth: '94vw' }"
    @update:show="onShowChange"
  >
    <NTabs :value="tab" type="line" size="small" @update:value="onTabChange">
      <!-- 1. 未读与我未回复 -->
      <NTabPane name="unread" tab="未读与我未回复">
        <div class="ws-toolbar">
          <span class="ws-summary">
            未读会话 {{ unreadTotals.unreadSessions || 0 }} · 未读 {{ unreadTotals.totalUnread || 0 }} 条 · @我
            {{ unreadTotals.totalMention || 0 }} 条 · 我未回复 {{ unreadTotals.waitingReply || 0 }} 个
          </span>
          <span class="ws-actions">
            <NButton size="small" :loading="unreadLoading" @click="loadUnread">刷新</NButton>
            <NButton size="small" type="primary" :loading="digestLoading" @click="runDigest">生成未读摘要</NButton>
          </span>
        </div>
        <div v-if="digestText" class="ws-digest">
          <div class="ws-digest-head">
            <span>未读摘要</span>
            <NTag size="tiny" :type="digestModelUsed ? 'success' : 'warning'">
              {{ digestModelUsed ? '实时模型' : digestDegraded ? '规则摘要（模型降级）' : '规则摘要' }}
            </NTag>
          </div>
          <div class="ws-digest-text">{{ digestText }}</div>
        </div>
        <NSpin :show="unreadLoading">
          <div v-if="!unreadSessions.length && !unreadLoading" class="ws-empty">当前没有未读或待回复的会话</div>
          <div
            v-for="row in unreadSessions"
            :key="row.sessionId"
            class="ws-row ws-row-click"
            @click="openSession(row)"
          >
            <div class="ws-row-main">
              <div class="ws-row-title">
                <span class="ws-row-name">{{ row.name }}</span>
                <NTag size="tiny" type="info">{{ row.type === 'group' ? '群聊' : '单聊' }}</NTag>
                <NTag v-if="row.unread > 0" size="tiny" type="error">未读 {{ row.unread }}</NTag>
                <NTag v-if="row.mentionUnread > 0" size="tiny" type="warning">@我 {{ row.mentionUnread }}</NTag>
                <NTag v-if="row.waitingReply" size="tiny">我未回复</NTag>
                <NTag v-if="row.notDisturb" size="tiny">免打扰</NTag>
              </div>
              <div class="ws-row-text">
                <span v-if="row.lastFromName" class="ws-row-from">{{ row.lastFromName }}：</span>{{ row.lastMessage }}
              </div>
              <div v-if="row.ruleReminder" class="ws-row-rule">{{ row.ruleReminder }}</div>
            </div>
            <div class="ws-row-side">{{ row.lastChatTime || '' }}</div>
          </div>
        </NSpin>
      </NTabPane>

      <!-- 2. 待办落库 / 转日程 -->
      <NTabPane name="todos" tab="待办">
        <NSpin :show="todoLoading">
          <div class="ws-section-title">当前会话待办候选（需人工确认后落库）</div>
          <div v-if="!todoCandidates.length" class="ws-empty">当前会话没有识别到待办候选</div>
          <div v-for="(text, idx) in todoCandidates" :key="idx" class="ws-row">
            <div class="ws-row-main">
              <div class="ws-row-text">{{ text }}</div>
            </div>
            <div class="ws-row-side">
              <NButton
                size="tiny"
                type="primary"
                :disabled="persistedContentSet.has(text)"
                @click="persistTodo(text)"
              >
                {{ persistedContentSet.has(text) ? '已落库' : '落库' }}
              </NButton>
            </div>
          </div>

          <div class="ws-section-title">我的待办（落库）</div>
          <div v-if="!persistedTodos.length" class="ws-empty">暂无已落库待办</div>
          <div v-for="todo in persistedTodos" :key="todo.id" class="ws-row">
            <div class="ws-row-main">
              <div class="ws-row-title">
                <span class="ws-row-name">{{ todo.content }}</span>
                <NTag v-if="todo.status === 'DONE'" size="tiny" type="success">已完成</NTag>
                <NTag v-else-if="todo.status === 'SCHEDULED'" size="tiny" type="info">已转日程</NTag>
                <NTag v-else size="tiny" type="warning">待处理</NTag>
              </div>
              <div class="ws-row-text">
                会话：{{ todo.sessionName || todo.sessionId }}
                <template v-if="todo.scheduleStartTime"> · 日程：{{ todo.scheduleStartTime }}</template>
                <template v-if="todo.createdAt"> · 落库：{{ todo.createdAt }}</template>
              </div>
            </div>
            <div class="ws-row-side ws-todo-ops">
              <NButton
                v-if="todo.status === 'PENDING'"
                size="tiny"
                :loading="todoBusyId === todo.id"
                @click="toSchedule(todo)"
              >
                转日程
              </NButton>
              <NButton
                v-if="todo.status !== 'DONE'"
                size="tiny"
                :loading="todoBusyId === todo.id"
                @click="completeTodo(todo)"
              >
                完成
              </NButton>
              <NPopconfirm @positive-click="removeTodo(todo)">
                <template #trigger>
                  <NButton text size="tiny" type="error">删除</NButton>
                </template>
                确认删除该待办？
              </NPopconfirm>
            </div>
          </div>
        </NSpin>
      </NTabPane>

      <!-- 3. 推荐回复 -->
      <NTabPane name="recommend" tab="推荐回复">
        <div class="ws-toolbar">
          <NInput
            v-model:value="recQuery"
            size="small"
            clearable
            class="ws-flex1"
            placeholder="输入要回复的内容/关键词；留空则用当前会话最近消息匹配"
            @keyup.enter="runRecommend"
          />
          <NButton size="small" type="primary" :loading="recLoading" @click="runRecommend">匹配推荐</NButton>
        </div>
        <div v-if="recMessage" class="ws-empty">{{ recMessage }}</div>
        <div v-for="(item, idx) in recItems" :key="`${item.type}-${item.id ?? idx}`" class="ws-row">
          <div class="ws-row-main">
            <div class="ws-row-title">
              <NTag size="tiny" :type="item.type === 'FAQ' ? 'success' : 'info'">
                {{ item.type === 'FAQ' ? 'FAQ' : '知识库' }}
              </NTag>
              <span class="ws-row-name">{{ item.title }}</span>
              <span class="ws-score">匹配度 {{ Math.round(item.score * 100) }}%</span>
            </div>
            <div class="ws-row-text ws-answer">{{ item.answer }}</div>
          </div>
          <div class="ws-row-side">
            <NButton size="tiny" type="primary" @click="adopt(item)">填入输入框</NButton>
          </div>
        </div>
      </NTabPane>

      <!-- 4. 托管规则与定时摘要 -->
      <NTabPane name="rules" tab="规则与摘要">
        <NSpin :show="ruleLoading">
          <div class="ws-section-title">托管关键词规则（命中后在未读/摘要中提醒，不自动发送）</div>
          <div class="ws-toolbar">
            <NInput
              v-model:value="ruleKeyword"
              size="small"
              class="ws-flex1"
              maxlength="50"
              placeholder="输入关键词，如：加急、合同、今天"
              @keyup.enter="addRule"
            />
            <NButton size="small" type="primary" :loading="ruleSaving" @click="addRule">添加规则</NButton>
          </div>
          <div v-if="!rules.length" class="ws-empty">暂无托管规则</div>
          <div v-for="rule in rules" :key="rule.id" class="ws-row">
            <div class="ws-row-main">
              <span class="ws-row-name">{{ rule.keyword }}</span>
            </div>
            <div class="ws-row-side ws-todo-ops">
              <NTag size="tiny" :type="rule.enabled ? 'success' : 'default'">
                {{ rule.enabled ? '启用' : '停用' }}
              </NTag>
              <NButton text size="tiny" @click="toggleRule(rule)">{{ rule.enabled ? '停用' : '启用' }}</NButton>
              <NPopconfirm @positive-click="removeRule(rule)">
                <template #trigger>
                  <NButton text size="tiny" type="error">删除</NButton>
                </template>
                确认删除该规则？
              </NPopconfirm>
            </div>
          </div>

          <div class="ws-section-title">定时摘要</div>
          <div class="ws-toolbar">
            <label class="ws-inline">
              <span>启用</span>
              <NSwitch v-model:value="digestSubEnabled" size="small" />
            </label>
            <label class="ws-inline">
              <span>每天</span>
              <NInputNumber v-model:value="digestSubHour" size="small" :min="0" :max="23" style="width: 92px" />
              <span>点后生成</span>
            </label>
            <span class="ws-actions">
              <NButton size="small" :loading="digestCheckBusy" @click="runDigestCheck">立即检查</NButton>
              <NButton size="small" type="primary" :loading="digestSubSaving" @click="saveDigestSetting">
                保存设置
              </NButton>
            </span>
          </div>
          <div v-if="!digestHistory.length" class="ws-empty">暂无定时摘要记录</div>
          <div v-for="item in digestHistory" :key="item.id" class="ws-row">
            <div class="ws-row-main">
              <div class="ws-row-title">
                <NTag size="tiny" type="info">{{ item.digestDate }}</NTag>
                <span class="ws-score">{{ item.createdAt }}</span>
              </div>
              <div class="ws-row-text ws-answer">{{ item.content }}</div>
            </div>
          </div>
        </NSpin>
      </NTabPane>

      <!-- 5. FAQ 管理 -->
      <NTabPane name="faq" tab="FAQ 管理">
        <ImAiFaqManager v-if="tab === 'faq'" />
      </NTabPane>

      <!-- 6. AI 审计 -->
      <NTabPane name="audit" tab="AI 审计">
        <div class="ws-toolbar">
          <span class="ws-summary">最近 50 条 AI 操作留痕（安全底座）</span>
          <span class="ws-actions">
            <NButton size="small" :loading="auditLoading" @click="loadAudit">刷新</NButton>
          </span>
        </div>
        <NSpin :show="auditLoading">
          <div v-if="!auditItems.length && !auditLoading" class="ws-empty">暂无审计记录</div>
          <div v-for="item in auditItems" :key="item.id" class="ws-row">
            <div class="ws-row-main">
              <div class="ws-row-title">
                <NTag size="tiny" :type="item.blocked ? 'warning' : 'info'">
                  {{ AUDIT_LABELS[item.action] || item.action }}
                </NTag>
                <span class="ws-score">{{ item.createdAt }}</span>
                <span v-if="item.durationMs != null" class="ws-score">{{ item.durationMs }}ms</span>
              </div>
              <div v-if="item.detail" class="ws-row-text">{{ item.detail }}</div>
            </div>
          </div>
        </NSpin>
      </NTabPane>
    </NTabs>
  </NModal>
</template>

<style scoped>
/* 20261227-chenweihua：AI 工作台弹窗样式，列表限定高度滚动，避免遮挡输入区 */
.ai-ws-modal :deep(.n-card__content) {
  padding-top: 8px;
}
.ws-toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  margin: 4px 0 8px;
  flex-wrap: wrap;
}
.ws-flex1 {
  flex: 1;
  min-width: 180px;
}
.ws-summary {
  flex: 1;
  font-size: 12px;
  color: #4e5969;
}
.ws-actions {
  display: inline-flex;
  gap: 8px;
}
.ws-section-title {
  margin: 10px 0 6px;
  font-size: 12px;
  font-weight: 600;
  color: #1f2329;
}
.ws-empty {
  padding: 14px 0;
  text-align: center;
  font-size: 12px;
  color: #86909c;
}
.ws-digest {
  padding: 8px 10px;
  margin-bottom: 8px;
  border: 1px solid rgba(0, 92, 242, 0.18);
  border-radius: 8px;
  background: rgba(0, 92, 242, 0.04);
}
.ws-digest-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
  color: #1f2329;
}
.ws-digest-text {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.7;
  color: #333;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 180px;
  overflow-y: auto;
}
.ws-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  margin-bottom: 6px;
  border: 1px solid #eef0f4;
  border-radius: 8px;
  background: #fff;
}
.ws-row-click {
  cursor: pointer;
  transition: border-color 0.15s;
}
.ws-row-click:hover {
  border-color: rgba(0, 92, 242, 0.45);
}
.ws-row-main {
  flex: 1;
  min-width: 0;
}
.ws-row-title {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.ws-row-name {
  font-size: 13px;
  font-weight: 600;
  color: #1f2329;
  word-break: break-word;
}
.ws-row-text {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: #4e5969;
  word-break: break-word;
}
.ws-answer {
  white-space: pre-wrap;
  max-height: 120px;
  overflow-y: auto;
}
.ws-row-from {
  color: #1f2329;
  font-weight: 600;
}
.ws-row-rule {
  margin-top: 4px;
  font-size: 12px;
  color: #d97706;
}
.ws-row-side {
  flex: none;
  font-size: 12px;
  color: #86909c;
  white-space: nowrap;
}
.ws-todo-ops {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.ws-score {
  font-size: 12px;
  color: #86909c;
}
.ws-inline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #4e5969;
}
/* 页签内容统一限定高度滚动，避免弹窗超高 */
.ai-ws-modal :deep(.n-tab-pane) {
  max-height: 62vh;
  overflow-y: auto;
  padding-right: 4px;
}
</style>
