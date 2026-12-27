<script setup lang="ts">
// 20261225-chenweihua：FE-W08-08 法规智能问答。
// 对话式界面（用户 / 回答气泡）+ 引用条文卡片（法规名、条号、原文片段、置信度）+ 点赞点踩 + 推荐问题 + 会话历史侧栏；规则匹配回答。
import { defineOptions, onMounted, ref } from 'vue';
import { NButton, NEmpty, NInput, NPopconfirm, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { resKnowledgeApi } from '../api/res-knowledge-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { RagSession } from '../demo/ext/res-knowledge';

defineOptions({ name: 'AuditKnowledgeRag' });

const loading = ref(false);
const err = ref('');
const sessions = ref<RagSession[]>([]);
const current = ref<RagSession | null>(null);
const input = ref('');
const sending = ref(false);

const recommended = [
  '采购项目什么情况下必须公开招标？',
  '大额支付和非工作日支付有什么控制要求？',
  '内控控制措施一般有哪些类型？',
  '审计问题整改如何闭环管理？',
  '审计可以要求被审计单位提供哪些资料？'
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    sessions.value = await resKnowledgeApi.ragSessions();
    if (sessions.value.length && !current.value) {
      await openSession(sessions.value[0].id);
    }
  } catch (e) {
    err.value = errText(e);
    sessions.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function openSession(id: string): Promise<void> {
  try {
    current.value = await resKnowledgeApi.ragSessionGet(id);
  } catch (e) {
    toastError(e);
  }
}

async function ask(question?: string): Promise<void> {
  const q = (question ?? input.value).trim();
  if (!q) {
    toastError('请输入问题');
    return;
  }
  sending.value = true;
  try {
    const session = await resKnowledgeApi.ragAsk(current.value?.id || null, q);
    current.value = session;
    input.value = '';
    const list = await resKnowledgeApi.ragSessions();
    sessions.value = list;
  } catch (e) {
    toastError(e);
  } finally {
    sending.value = false;
  }
}

async function feedback(messageIndex: number, fb: 'like' | 'dislike'): Promise<void> {
  if (!current.value) return;
  try {
    await resKnowledgeApi.ragFeedback(current.value.id, messageIndex, fb);
    await openSession(current.value.id);
  } catch (e) {
    toastError(e);
  }
}

async function removeSession(id: string): Promise<void> {
  try {
    await resKnowledgeApi.ragRemoveSession(id);
    toastOk('会话已删除');
    if (current.value?.id === id) current.value = null;
    await load();
  } catch (e) {
    toastError(e);
  }
}

function newSession(): void {
  current.value = null;
  input.value = '';
}
</script>

<template>
  <AuditPage title="法规智能问答" desc="基于审计知识库与法规条文的规则匹配问答，回答附引用依据与置信度">
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="newSession">新会话</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="cols">
      <PanelCard title="会话历史" :extra="`${sessions.length} 个会话`">
        <template #default>
          <div v-if="!sessions.length"><NEmpty description="暂无历史会话" size="small" /></div>
          <div
            v-for="s in sessions"
            :key="s.id"
            class="session-row"
            :class="{ active: current?.id === s.id }"
            @click="openSession(s.id)"
          >
            <div class="session-title">{{ s.title }}</div>
            <div class="session-time">{{ s.updatedAt }}</div>
            <NPopconfirm @positive-click="removeSession(s.id)">
              <template #trigger>
                <NButton text type="error" size="tiny" class="session-del" @click.stop>删除</NButton>
              </template>
              确认删除会话「{{ s.title }}」？删除后不可恢复。
            </NPopconfirm>
          </div>
        </template>
      </PanelCard>

      <PanelCard title="问答对话">
        <template #default>
          <NSpin :show="loading">
            <div class="chat-scroll">
              <div v-if="!current || !current.messages.length" class="empty chat-empty">
                <NEmpty description="输入问题开始咨询，或点击下方推荐问题" />
              </div>

              <template v-for="(msg, i) in current?.messages || []" :key="i">
                <div v-if="msg.role === 'user'" class="msg user">
                  <div class="bubble user-bubble">{{ msg.text }}</div>
                </div>
                <div v-else class="msg assistant">
                  <div class="bubble assistant-bubble">
                    <div class="answer-text">{{ msg.text }}</div>
                    <div v-if="msg.citations.length" class="cite-list">
                      <div v-for="(c, ci) in msg.citations" :key="ci" class="cite-card">
                        <div class="cite-head">
                          <span class="cite-law">{{ c.law }}</span>
                          <span class="cite-article">{{ c.article }}</span>
                          <NTag size="tiny" :bordered="false" type="info">置信度 {{ c.confidence }}%</NTag>
                        </div>
                        <div class="cite-snippet">{{ c.snippet }}</div>
                      </div>
                    </div>
                    <div class="feedback">
                      <NButton
                        text
                        size="tiny"
                        :type="msg.feedback === 'like' ? 'success' : 'default'"
                        @click="feedback(i, 'like')"
                      >
                        赞
                      </NButton>
                      <NButton
                        text
                        size="tiny"
                        :type="msg.feedback === 'dislike' ? 'error' : 'default'"
                        @click="feedback(i, 'dislike')"
                      >
                        踩
                      </NButton>
                    </div>
                  </div>
                </div>
              </template>
            </div>

            <div class="recommend">
              <span class="recommend-label">推荐问题：</span>
              <NButton v-for="q in recommended" :key="q" size="tiny" @click="ask(q)">{{ q }}</NButton>
            </div>

            <div class="ask-bar">
              <NInput
                v-model:value="input"
                size="small"
                type="textarea"
                :rows="2"
                placeholder="输入您的问题，如：采购合规、资金支付、内控缺陷、合同验收、整改闭环、审计权限"
                @keyup.enter="ask()"
              />
              <NButton size="small" type="primary" :loading="sending" @click="ask()">发送</NButton>
            </div>
          </NSpin>
        </template>
      </PanelCard>
    </div>
  </AuditPage>
</template>

<style scoped>
.cols {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 9fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.session-row {
  position: relative;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  cursor: pointer;
  margin-bottom: 8px;
}
.session-row:hover {
  border-color: var(--pv-primary);
}
.session-row.active {
  background: var(--pv-primary-soft);
  border-color: var(--pv-primary);
}
.session-title {
  font-size: 12px;
  color: var(--pv-text);
  font-weight: 600;
  padding-right: 32px;
}
.session-time {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.session-del {
  position: absolute;
  top: 8px;
  right: 8px;
}
.chat-scroll {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 360px;
  max-height: 480px;
  overflow-y: auto;
  padding: 4px 2px;
}
.msg {
  display: flex;
}
.msg.user {
  justify-content: flex-end;
}
.bubble {
  max-width: 76%;
  padding: 12px 12px;
  border-radius: var(--pv-radius);
  font-size: 12px;
  line-height: 1.6;
}
.user-bubble {
  background: var(--pv-primary-soft);
  color: var(--pv-text);
}
.assistant-bubble {
  background: var(--pv-fill);
  color: var(--pv-text);
}
.answer-text {
  white-space: pre-wrap;
}
.cite-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
}
.cite-card {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
}
.cite-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 6px;
}
.cite-law {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.cite-article {
  font-size: 11px;
  color: var(--pv-muted);
}
.cite-snippet {
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.feedback {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 8px;
}
.recommend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.recommend-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.ask-bar {
  display: flex;
  gap: 12px;
  margin-top: 12px;
  align-items: flex-start;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.chat-empty {
  display: flex;
  justify-content: center;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
@media (max-width: 1280px) {
  .cols {
    grid-template-columns: 1fr;
  }
}
</style>
