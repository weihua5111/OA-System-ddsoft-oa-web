<script setup lang="ts">
// 20261218-chenweihua：会议执行（主持人视角：进行中会议、议程推进、签到看板与二维码/扫码签到、纪要录入、材料上传）。
// 依赖：demo/store、demo/theme、McPage、McMaterialUploader、McQrCode、McSigninPanel。被依赖：路由 meeting-center_execute。
// 约束：签到统一走 store.addSignin（去重/拦截/日志/撤销）；二维码链接携带会议 id + 签到码，由独立签到页校验。
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NInput, NModal, NSelect, NTag } from 'naive-ui';
import McPage from './components/McPage.vue';
import McUserPicker from './components/McUserPicker.vue';
import McMaterialUploader from './components/McMaterialUploader.vue';
import McMinutesFiles from './components/McMinutesFiles.vue';
import McQrCode from './components/McQrCode.vue';
import McSigninPanel from './components/McSigninPanel.vue';
import {
  addSignin,
  changeStatus,
  db,
  guardLocked,
  pushToast,
  saveMinutes as saveMinutesToSource,
  signinBlockedReason,
  signinCodeOf
} from './demo/source';
import { type TagType, meetingStatusColor, meetingStatusLabel } from './demo/theme';
import type { SigninRecord } from './demo/types';

defineOptions({ name: 'MeetingCenterExecute' });

const route = useRoute();
const router = useRouter();

/** 可执行/可签到的会议：进行中、已发布、已完成（补签） */
const candidateMeetings = computed(() =>
  db.meetings.filter(m => m.status === 'ongoing' || m.status === 'published' || m.status === 'completed')
);
const activeId = ref<string>(String(route.query.meetingId || ''));
const activeMeeting = computed(() => {
  const list = candidateMeetings.value;
  return (
    list.find(m => m.id === activeId.value) ||
    list.find(m => m.status === 'ongoing') ||
    list.find(m => m.status === 'published') ||
    list[0] ||
    db.meetings[0]
  );
});

const meetingOptions = computed(() =>
  candidateMeetings.value.map(m => ({ label: `${m.title} · ${m.date} ${m.start}`, value: m.id }))
);

const showSignin = ref(false);
const signinName = ref('');
const signinDept = ref('');

const showQr = ref(false);
const qrTab = ref<'qr' | 'scan'>('qr');

const minutesDraft = ref(activeMeeting.value.minutes);
const saved = ref(false);
watch(
  () => activeMeeting.value.id,
  () => {
    minutesDraft.value = activeMeeting.value.minutes;
    saved.value = false;
    signinName.value = '';
    signinDept.value = '';
  }
);

function selectMeeting(id: string): void {
  activeId.value = id;
}

/** 签到链接：独立签到页 + 会议 id + 签到码（扫码页据此校验链接合法性） */
const signinCode = computed(() => signinCodeOf(activeMeeting.value.id));
const signinUrl = computed(() => {
  const href = router.resolve({
    path: '/meeting-signin',
    query: { m: activeMeeting.value.id, code: signinCode.value }
  }).href;
  return new URL(href, window.location.origin).href;
});
const blockedReason = computed(() => signinBlockedReason(activeMeeting.value));

/** 签到看板行：参与人（含已签到记录）+ 名单外访客签到 */
interface SignRow {
  key: string;
  name: string;
  dept: string;
  signed: boolean;
  time?: string;
  type?: SigninRecord['type'];
}
const signRows = computed<SignRow[]>(() => {
  const m = activeMeeting.value;
  const byName = new Map(m.signins.map(s => [s.name, s]));
  const rows: SignRow[] = m.participants.map(p => {
    const rec = byName.get(p.name);
    return { key: p.id, name: p.name, dept: p.dept, signed: Boolean(rec), time: rec?.time, type: rec?.type };
  });
  m.signins.forEach(s => {
    if (!m.participants.some(p => p.name === s.name)) {
      rows.push({ key: s.id, name: s.name, dept: s.dept, signed: true, time: s.time, type: s.type });
    }
  });
  return rows.sort((a, b) => Number(b.signed) - Number(a.signed));
});
const signedCount = computed(() => activeMeeting.value.signins.length);
const totalCount = computed(() => Math.max(activeMeeting.value.participants.length, signedCount.value));
const signinRate = computed(() => (totalCount.value ? Math.round((signedCount.value / totalCount.value) * 100) : 0));

function openSignin(): void {
  signinName.value = '';
  signinDept.value = '';
  showSignin.value = true;
}
function pickSigninUser(users: { name: string; dept?: string }[]): void {
  const u = users[0];
  signinName.value = u?.name || '';
  signinDept.value = u?.dept || activeMeeting.value.participants.find(x => x.name === signinName.value)?.dept || '';
}
async function submitSignin(): Promise<void> {
  if (!signinName.value.trim()) {
    pushToast('warning', '请填写签到人姓名');
    return;
  }
  if (
    await addSignin({
      meetingId: activeMeeting.value.id,
      name: signinName.value,
      dept: signinDept.value,
      type: 'manual'
    })
  ) {
    showSignin.value = false;
  }
}
/** 看板行内「代签」：未签到参与人一键手动签到 */
async function quickSign(row: SignRow): Promise<void> {
  if (row.signed) return;
  await addSignin({ meetingId: activeMeeting.value.id, name: row.name, dept: row.dept, type: 'manual' });
}

function openQr(tab: 'qr' | 'scan' = 'qr'): void {
  qrTab.value = tab;
  showQr.value = true;
}

async function copyText(text: string, okMsg: string): Promise<void> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      pushToast('success', okMsg);
      return;
    }
  } catch {
    // 无剪贴板权限时走降级复制
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    pushToast('success', okMsg);
  } catch {
    pushToast('warning', '复制失败，请手动选择链接复制');
  }
}

function toggleAgenda(id: string): void {
  if (guardLocked(activeMeeting.value)) return;
  const a = activeMeeting.value.agenda.find(x => x.id === id);
  if (a) a.done = !a.done;
}

async function startMeeting(): Promise<void> {
  if (guardLocked(activeMeeting.value)) return;
  await changeStatus(activeMeeting.value.id, 'ongoing', '开始会议');
}
async function finishMeeting(): Promise<void> {
  if (guardLocked(activeMeeting.value)) return;
  await changeStatus(activeMeeting.value.id, 'completed', '结束会议');
}
async function saveMinutes(): Promise<void> {
  if (guardLocked(activeMeeting.value)) return;
  await saveMinutesToSource(activeMeeting.value.id, minutesDraft.value);
  saved.value = true;
  window.setTimeout(() => {
    saved.value = false;
  }, 2000);
}
function goDetail(): void {
  router.push(`/meeting-center/detail/${activeMeeting.value.id}`);
}
/** 直达会议详情的「会议议程」页签 */
function goAgenda(): void {
  router.push({ path: `/meeting-center/detail/${activeMeeting.value.id}`, query: { tab: '会议议程' } });
}

function tagType(key: string): TagType {
  return meetingStatusColor[key] || 'default';
}
</script>

<template>
  <McPage
    :title="`会议执行 · ${activeMeeting.title}`"
    desc="主持人视角：推进议程、组织签到（二维码/扫码/代签）、录入纪要与上传材料"
  >
    <template #actions>
      <NSelect
        size="small"
        class="meeting-switch"
        :value="activeMeeting.id"
        :options="meetingOptions"
        @update:value="selectMeeting"
      />
      <NButton size="small" @click="goDetail">查看详情</NButton>
      <NButton size="small" type="primary" :disabled="Boolean(blockedReason)" @click="openQr('qr')">签到二维码</NButton>
      <NButton v-if="activeMeeting.status === 'published'" size="small" type="primary" @click="startMeeting">
        开始会议
      </NButton>
      <NButton v-if="activeMeeting.status === 'ongoing'" size="small" type="success" @click="finishMeeting">
        结束会议
      </NButton>
    </template>

    <div class="exec-grid">
      <section class="mc-panel exec-main">
        <div class="mc-panel-head">
          <h3 class="mc-panel-title">议程推进</h3>
          <span class="mc-panel-extra">当前状态：{{ meetingStatusLabel[activeMeeting.status] }}</span>
        </div>
        <div class="panel-body">
          <div v-for="a in activeMeeting.agenda" :key="a.id" class="agenda-item" :class="{ done: a.done }">
            <button class="check" @click="toggleAgenda(a.id)">{{ a.done ? '✓' : '' }}</button>
            <div class="agenda-main">
              <div class="agenda-title">{{ a.sort }}. {{ a.title }}</div>
              <div class="agenda-meta mc-muted">{{ a.speaker }} · {{ a.dept }} · {{ a.minutes }} 分钟</div>
            </div>
            <NTag size="tiny" :type="a.done ? 'success' : 'default'" :bordered="false">
              {{ a.done ? '已讨论' : '待讨论' }}
            </NTag>
          </div>
          <div v-if="!activeMeeting.agenda.length" class="empty">
            该会议暂无议程，
            <button class="text-btn" @click="goAgenda">去会议详情添加议题</button>
          </div>
        </div>
      </section>

      <aside class="mc-panel exec-side">
        <div class="mc-panel-head">
          <h3 class="mc-panel-title">签到看板</h3>
          <div class="head-actions">
            <NButton size="tiny" quaternary type="primary" :disabled="Boolean(blockedReason)" @click="openQr('qr')">
              二维码
            </NButton>
            <NButton size="tiny" quaternary type="primary" :disabled="Boolean(blockedReason)" @click="openSignin">
              手动签到
            </NButton>
          </div>
        </div>
        <div class="panel-body">
          <div class="signin-stat">
            <div class="signin-stat-num">
              <strong>{{ signedCount }}</strong>
              <span>/ {{ totalCount }} 人已签到</span>
              <em>{{ signinRate }}%</em>
            </div>
            <div class="signin-bar"><i :style="{ width: `${signinRate}%` }" /></div>
            <div class="signin-code-row">
              <span class="code-chip">
                签到码
                <b>{{ signinCode }}</b>
              </span>
              <button class="text-btn" @click="copyText(signinUrl, '签到链接已复制')">复制签到链接</button>
            </div>
            <div v-if="blockedReason" class="signin-blocked">{{ blockedReason }}</div>
          </div>
          <div class="signin-list">
            <div v-for="row in signRows" :key="row.key" class="signin-row" :class="{ unsigned: !row.signed }">
              <span class="signin-avatar" :class="{ on: row.signed }">{{ row.name.slice(0, 1) }}</span>
              <div class="signin-main">
                <strong>{{ row.name }}</strong>
                <span class="mc-faint">{{ row.dept }}</span>
              </div>
              <template v-if="row.signed">
                <span class="mc-faint signin-time">{{ row.time }}</span>
                <span class="signin-type" :class="row.type">{{ row.type === 'qr' ? '扫码' : '手动' }}</span>
              </template>
              <template v-else>
                <span class="mc-faint signin-time">未签到</span>
                <button class="text-btn" :disabled="Boolean(blockedReason)" @click="quickSign(row)">代签</button>
              </template>
            </div>
            <div v-if="!signRows.length" class="empty">暂无参与人</div>
          </div>
        </div>
      </aside>
    </div>

    <section class="mc-panel">
      <div class="mc-panel-head">
        <h3 class="mc-panel-title">会议纪要录入</h3>
        <span class="mc-panel-extra">演示态本地保存，正式版走 /api/meeting/minutes/save</span>
      </div>
      <div class="panel-body">
        <NInput v-model:value="minutesDraft" type="textarea" :rows="5" placeholder="记录讨论要点、决议与结论…" />
        <div class="minutes-attach">
          <McMinutesFiles :meeting-id="activeMeeting.id" />
        </div>
        <div class="minutes-foot">
          <span v-if="saved" class="saved-hint">纪要已保存</span>
          <NButton size="small" type="primary" @click="saveMinutes">保存纪要</NButton>
        </div>
      </div>
    </section>

    <section class="mc-panel">
      <div class="mc-panel-head">
        <h3 class="mc-panel-title">会议材料上传</h3>
        <span class="mc-panel-extra">会议助理 / 发布人 / 记录人可上传纪要、文档与录像</span>
      </div>
      <div class="panel-body">
        <McMaterialUploader :meeting-id="activeMeeting.id" compact />
      </div>
    </section>

    <!-- 签到二维码弹层：投影二维码 / 模拟扫码签到（同页演示扫码流程） -->
    <NModal v-model:show="showQr" preset="card" title="会议签到" style="width: 480px; max-width: 94vw">
      <div class="mc-modal">
        <div class="qr-tabs">
          <button :class="{ on: qrTab === 'qr' }" @click="qrTab = 'qr'">签到二维码</button>
          <button :class="{ on: qrTab === 'scan' }" @click="qrTab = 'scan'">模拟扫码签到</button>
        </div>

        <template v-if="qrTab === 'qr'">
          <div class="qr-body">
            <McQrCode :text="signinUrl" :size="220" />
            <div class="qr-info">
              <div class="qr-meeting">{{ activeMeeting.title }}</div>
              <div class="mc-faint qr-when">
                {{ activeMeeting.date }} {{ activeMeeting.start }}-{{ activeMeeting.end }}
              </div>
              <div class="qr-code-label">签到码</div>
              <div class="qr-code">{{ signinCode }}</div>
              <div class="qr-actions">
                <NButton size="small" @click="copyText(signinUrl, '签到链接已复制')">复制签到链接</NButton>
                <NButton size="small" @click="copyText(signinCode, '签到码已复制')">复制签到码</NButton>
              </div>
            </div>
          </div>
          <div class="qr-link">{{ signinUrl }}</div>
          <p class="qr-note">
            参会人用手机扫码（或打开链接）后选择本人姓名即可签到，结果实时汇入右侧签到看板。
            演示环境数据保存在本机浏览器，同一浏览器多标签间实时同步；正式版由后端实时汇总。
          </p>
        </template>

        <template v-else>
          <McSigninPanel :meeting-id="activeMeeting.id" source="qr" />
        </template>
      </div>
    </NModal>

    <NModal v-model:show="showSignin" preset="card" title="手动签到 / 代签" style="width: 440px; max-width: 92vw">
      <div class="mc-modal form-grid">
        <label class="field span-2">
          <span>选择签到人（人员选择器）</span>
          <McUserPicker :model-value="signinName" placeholder="选择人员，自动带出部门" @pick="pickSigninUser" />
        </label>
        <label class="field">
          <span>姓名</span>
          <NInput v-model:value="signinName" size="small" placeholder="可手填访客姓名" />
        </label>
        <label class="field">
          <span>部门</span>
          <NInput v-model:value="signinDept" size="small" />
        </label>
      </div>
      <template #footer>
        <div class="modal-foot">
          <NButton size="small" @click="showSignin = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitSignin">确认签到</NButton>
        </div>
      </template>
    </NModal>
  </McPage>
</template>

<style scoped>
/* NModal 挂到 body，主题别名在弹层内重新挂载，避免 --mc-* 丢失 */
.mc-modal {
  --mc-primary: rgb(var(--primary-color));
  --mc-primary-soft: rgb(var(--primary-color) / 0.12);
  --mc-surface: rgb(var(--container-bg-color));
  --mc-text: rgb(var(--base-text-color));
  --mc-muted: rgb(var(--base-text-color) / 0.72);
  --mc-faint: rgb(var(--base-text-color) / 0.42);
  --mc-border: rgb(var(--base-text-color) / 0.12);
  --mc-border-soft: rgb(var(--base-text-color) / 0.08);
  --mc-hover: rgb(var(--base-text-color) / 0.045);
  --mc-info: rgb(var(--info-color));
}
.meeting-switch {
  width: 220px;
}
.exec-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr);
  gap: 12px;
}
.exec-main,
.exec-side {
  min-width: 0;
}
.panel-body {
  padding: 12px 16px 16px;
}
.head-actions {
  display: flex;
  align-items: center;
  gap: 2px;
}
.agenda-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--mc-border-soft);
}
.agenda-item:last-child {
  border-bottom: 0;
}
.check {
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  border: 1px solid var(--mc-border);
  border-radius: 4px;
  background: transparent;
  color: var(--mc-primary);
  font-size: 12px;
  cursor: pointer;
}
.agenda-item.done .check {
  border-color: var(--mc-primary);
  background: var(--mc-primary-soft);
}
.agenda-main {
  flex: 1;
  min-width: 0;
}
.agenda-title {
  font-size: 13px;
}
.agenda-item.done .agenda-title {
  color: var(--mc-muted);
  text-decoration: line-through;
}
.agenda-meta {
  margin-top: 4px;
  font-size: 11px;
}
.signin-stat {
  padding: 4px 0 12px;
  font-size: 12px;
  color: var(--mc-muted);
}
.signin-stat-num {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.signin-stat-num strong {
  font-size: 22px;
  color: var(--mc-text);
}
.signin-stat-num em {
  margin-left: auto;
  font-style: normal;
  font-weight: 600;
  color: var(--mc-primary);
}
.signin-bar {
  height: 6px;
  margin-top: 8px;
  border-radius: 3px;
  background: var(--mc-hover);
  overflow: hidden;
}
.signin-bar i {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--mc-primary);
  transition: width 0.25s ease;
}
.signin-code-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 10px;
}
.code-chip {
  padding: 3px 9px;
  border-radius: 12px;
  background: var(--mc-primary-soft);
  color: var(--mc-primary);
  font-size: 11px;
}
.code-chip b {
  margin-left: 4px;
  font-size: 13px;
  letter-spacing: 0.08em;
  font-variant-numeric: tabular-nums;
}
.text-btn {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--mc-primary);
  font-size: 11px;
  cursor: pointer;
}
.text-btn:disabled {
  color: var(--mc-faint);
  cursor: not-allowed;
}
.signin-blocked {
  margin-top: 10px;
  padding: 6px 10px;
  border-radius: 6px;
  background: rgb(var(--warning-color) / 0.12);
  color: var(--mc-warning);
  font-size: 11px;
}
.signin-list {
  max-height: 300px;
  overflow-y: auto;
}
.signin-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--mc-border-soft);
  font-size: 12px;
}
.signin-row:last-child {
  border-bottom: 0;
}
.signin-row.unsigned {
  opacity: 0.78;
}
.signin-avatar {
  width: 26px;
  height: 26px;
  flex: 0 0 26px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--mc-hover);
  color: var(--mc-muted);
  font-size: 11px;
}
.signin-avatar.on {
  background: var(--mc-primary-soft);
  color: var(--mc-primary);
}
.signin-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.signin-main strong {
  font-weight: 500;
}
.signin-main span {
  font-size: 10px;
}
.signin-time {
  font-variant-numeric: tabular-nums;
}
.signin-type {
  width: 30px;
  text-align: right;
  font-size: 11px;
  color: var(--mc-info);
}
.signin-type.manual {
  color: var(--mc-muted);
}
.minutes-attach {
  margin-top: 12px;
}
.minutes-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
}
.saved-hint {
  font-size: 12px;
  color: var(--mc-success);
}
.empty {
  padding: 24px;
  text-align: center;
  color: var(--mc-faint);
  font-size: 12px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--mc-muted);
}
.field.span-2 {
  grid-column: span 2;
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 18px;
}
.qr-tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 14px;
  padding: 3px;
  border-radius: 9px;
  background: var(--mc-hover);
}
.qr-tabs button {
  flex: 1;
  height: 30px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--mc-muted);
  font-size: 12px;
  cursor: pointer;
}
.qr-tabs button.on {
  background: var(--mc-surface);
  color: var(--mc-primary);
  font-weight: 600;
  box-shadow: 0 1px 4px rgb(var(--base-text-color) / 0.1);
}
.qr-body {
  display: flex;
  align-items: center;
  gap: 18px;
}
.qr-info {
  flex: 1;
  min-width: 0;
}
.qr-meeting {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.45;
}
.qr-when {
  margin-top: 4px;
  font-size: 11px;
}
.qr-code-label {
  margin-top: 12px;
  font-size: 11px;
  color: var(--mc-muted);
}
.qr-code {
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--mc-primary);
  font-variant-numeric: tabular-nums;
}
.qr-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.qr-link {
  margin-top: 12px;
  padding: 7px 10px;
  border-radius: 6px;
  background: var(--mc-hover);
  color: var(--mc-muted);
  font-size: 11px;
  word-break: break-all;
}
.qr-note {
  margin: 10px 0 0;
  font-size: 11px;
  line-height: 1.7;
  color: var(--mc-faint);
}
@media (max-width: 1100px) {
  .exec-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 520px) {
  .qr-body {
    flex-direction: column;
    align-items: center;
  }
  .qr-info {
    width: 100%;
  }
}
</style>
