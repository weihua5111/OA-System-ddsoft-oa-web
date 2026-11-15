<script setup lang="ts">
// 20261115-chenweihua：监考中心（实时考生状态墙 + 违规事件流 + 警告/强制交卷/取消资格/恢复）。
// 依赖：demo/store、demo/sessions、demo/exams、ExPage/ExBadge/ExStatRow。
import { computed, ref } from 'vue';
import { db } from './demo/store';
import { disqualifyCandidate, proctorForceSubmit, proctorWarn, restoreQualification } from './demo/sessions';
import { examCandidateStatusBadge, violationTypeBadge } from './demo/theme';
import ExPage from './components/ExPage.vue';
import ExBadge from './components/ExBadge.vue';
import ExStatRow from './components/ExStatRow.vue';

const ongoingExams = computed(() => db.exams.filter(e => e.status === 'ongoing'));
const examId = ref(ongoingExams.value[0]?.id ?? '');
const exam = computed(() => db.exams.find(e => e.id === examId.value));
const candName = (id: string) => db.candidates.find(c => c.id === id)?.name ?? id;

const rows = computed(() =>
  db.examCandidates
    .filter(ec => ec.examId === examId.value)
    .map(ec => {
      const session = db.sessions.find(
        s => s.examId === examId.value && s.candidateId === ec.candidateId && s.status === 'ongoing'
      );
      const answered = session ? Object.keys(session.answers).length : 0;
      const total = session?.questions.length ?? 0;
      return { ec, session, answered, total };
    })
);
const stats = computed(() => [
  { key: 'all', label: '参考名单', value: rows.value.length },
  { key: 'ongoing', label: '正考中', value: rows.value.filter(r => r.ec.status === 'ongoing').length },
  {
    key: 'submitted',
    label: '已交卷',
    value: rows.value.filter(r => r.ec.status === 'submitted' || r.ec.status === 'graded').length
  },
  { key: 'pending', label: '未参加', value: rows.value.filter(r => r.ec.status === 'pending').length },
  { key: 'dq', label: '取消资格', value: rows.value.filter(r => r.ec.status === 'disqualified').length }
]);

const violations = computed(() =>
  db.sessions
    .filter(s => s.examId === examId.value)
    .flatMap(s => s.violations.map(v => ({ ...v, candidateId: s.candidateId, sessionId: s.id })))
    .sort((a, b) => b.time - a.time)
);
const fmtTime = (t: number) => new Date(t).toLocaleTimeString('zh-CN', { hour12: false });

const warnVisible = ref(false);
const warnTarget = ref<{ sessionId: string; name: string } | null>(null);
const warnText = ref('请专注答题，勿切屏或查阅资料。');
function openWarn(sessionId: string, candidateId: string): void {
  warnTarget.value = { sessionId, name: candName(candidateId) };
  warnText.value = '请专注答题，勿切屏或查阅资料。';
  warnVisible.value = true;
}
function sendWarn(): void {
  if (warnTarget.value) proctorWarn(warnTarget.value.sessionId, warnText.value);
  warnVisible.value = false;
}
const dqVisible = ref(false);
const dqTarget = ref<string>('');
const dqReason = ref('多次切屏且警告无效');
function openDq(candidateId: string): void {
  dqTarget.value = candidateId;
  dqVisible.value = true;
}
function confirmDq(): void {
  disqualifyCandidate(examId.value, dqTarget.value, dqReason.value);
  dqVisible.value = false;
}
</script>

<template>
  <ExPage title="监考中心" desc="实时监控 · 违规处置 · 全程留痕">
    <template #actions>
      <NSelect
        :value="examId"
        size="small"
        :options="ongoingExams.map(e => ({ label: e.name, value: e.id }))"
        placeholder="选择进行中考试"
        class="exam-select"
        @update:value="(v: any) => (examId = v)"
      />
    </template>

    <NEmpty v-if="!exam" description="当前没有进行中的考试" />
    <template v-else>
      <ExStatRow :items="stats" />

      <div class="mon-layout">
        <div class="panel mon-wall">
          <div class="panel-head"><h3>考生状态墙</h3></div>
          <div class="wall">
            <div
              v-for="r in rows"
              :key="r.ec.id"
              class="wall-card"
              :class="{ dq: r.ec.status === 'disqualified', live: r.ec.status === 'ongoing' }"
            >
              <div class="wall-top">
                <strong>{{ candName(r.ec.candidateId) }}</strong>
                <ExBadge :conf="examCandidateStatusBadge[r.ec.status]" />
              </div>
              <div class="wall-meta">
                <span v-if="r.session">已答 {{ r.answered }}/{{ r.total }} · 切屏 {{ r.session.switchCount }}</span>
                <span v-else>{{ r.ec.ticketNo }}</span>
              </div>
              <div v-if="r.session" class="wall-ops">
                <NButton size="tiny" quaternary type="warning" @click="openWarn(r.session.id, r.ec.candidateId)">
                  警告
                </NButton>
                <NButton size="tiny" quaternary type="error" @click="proctorForceSubmit(r.session.id)">
                  强制交卷
                </NButton>
              </div>
              <div v-else-if="r.ec.status === 'disqualified'" class="wall-ops">
                <NButton size="tiny" quaternary @click="restoreQualification(examId, r.ec.candidateId)">
                  恢复资格
                </NButton>
              </div>
              <div v-else class="wall-ops">
                <NButton size="tiny" quaternary type="error" @click="openDq(r.ec.candidateId)">取消资格</NButton>
              </div>
            </div>
          </div>
        </div>

        <div class="panel mon-feed">
          <div class="panel-head">
            <h3>违规事件流（{{ violations.length }}）</h3>
          </div>
          <NEmpty v-if="violations.length === 0" description="暂无违规事件" size="small" />
          <div v-else class="feed">
            <div v-for="v in violations" :key="v.id" class="feed-row">
              <ExBadge :conf="violationTypeBadge[v.type]" />
              <div class="feed-main">
                <span class="feed-text">
                  <strong>{{ candName(v.candidateId) }}</strong>
                  {{ v.detail }}
                </span>
                <span class="feed-time">{{ fmtTime(v.time) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <NModal
      :show="warnVisible"
      preset="card"
      :title="`发送警告 · ${warnTarget?.name}`"
      class="mon-modal"
      @update:show="(v: boolean) => (warnVisible = v)"
    >
      <NInput :value="warnText" type="textarea" :rows="3" @update:value="(v: any) => (warnText = v)" />
      <template #footer>
        <div class="modal-foot">
          <NButton size="small" @click="warnVisible = false">取消</NButton>
          <NButton size="small" type="primary" @click="sendWarn">发送</NButton>
        </div>
      </template>
    </NModal>

    <NModal
      :show="dqVisible"
      preset="card"
      :title="`取消资格 · ${candName(dqTarget)}`"
      class="mon-modal"
      @update:show="(v: boolean) => (dqVisible = v)"
    >
      <p class="dq-tip">取消资格后该考生成绩记 0 分并标注「违纪」，不可申诉。</p>
      <NInput :value="dqReason" placeholder="取消资格原因" @update:value="(v: any) => (dqReason = v)" />
      <template #footer>
        <div class="modal-foot">
          <NButton size="small" @click="dqVisible = false">取消</NButton>
          <NButton size="small" type="error" @click="confirmDq">确认取消</NButton>
        </div>
      </template>
    </NModal>
  </ExPage>
</template>

<style scoped>
.exam-select {
  width: 280px;
}
.mon-layout {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 16px;
  align-items: start;
}
.panel {
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 16px;
}
.panel-head {
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--ex-border-soft);
}
.panel-head h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.wall {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.wall-card {
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.wall-card.live {
  border-color: rgb(var(--primary-color) / 0.4);
}
.wall-card.dq {
  border-color: rgb(var(--error-color) / 0.4);
  background: rgb(var(--error-color) / 0.04);
}
.wall-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.wall-top strong {
  font-size: 13px;
}
.wall-meta {
  font-size: 11px;
  color: var(--ex-faint);
}
.wall-ops {
  display: flex;
  gap: 2px;
}
.feed {
  display: flex;
  flex-direction: column;
  max-height: 480px;
  overflow-y: auto;
}
.feed-row {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 8px 0;
  border-bottom: 1px solid var(--ex-border-soft);
}
.feed-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.feed-text {
  font-size: 12px;
  color: var(--ex-text-2);
}
.feed-time {
  font-size: 11px;
  color: var(--ex-faint);
}
.mon-modal {
  width: 440px;
}
.dq-tip {
  font-size: 12px;
  color: var(--ex-error);
  margin-bottom: 12px;
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
