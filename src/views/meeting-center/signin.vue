<script setup lang="ts">
// 会议扫码签到独立落地页（手机扫码打开，不带会议中心外壳）。
// 依赖：vue-router（读取 m/code）、demo/source、demo/mode、service/api/meeting、McSigninPanel、McIcon。
// 被依赖：路由 meeting-signin（/meeting-signin?m=<会议id>&code=<签到码>）。
// 约束：链接必须同时带合法会议 id 与签到码；后台态先走 /signin/check 再签到，签到 POST 由适配层携带同一签到码。
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { checkSigninLink } from '@/service/api/meeting';
import type { SigninCheckVO } from '@/types/api/meeting';
import McIcon from './components/McIcon.vue';
import McSigninPanel from './components/McSigninPanel.vue';
import { demoMode } from './demo/mode';
import { db, signinBlockedReason, signinCodeOf } from './demo/source';
import { type TagType, meetingStatusColor, meetingStatusLabel } from './demo/theme';

defineOptions({ name: 'MeetingCenterSignin' });

const route = useRoute();
const router = useRouter();

const meetingId = computed(() => String(route.query.m || ''));
const code = computed(() => String(route.query.code || ''));

const checking = ref(!demoMode.value);
const remoteCheck = ref<SigninCheckVO | null>(null);
const checkError = ref('');

// 本页独立于会议中心外壳：后台态只依赖 check 接口返回的会议摘要，不做全量回填，
// 否则会议不在回填列表里时，合法签到码也会被「本地找不到会议」拦死。
if (!demoMode.value) {
  checkSigninLink({ meetingId: meetingId.value, code: code.value })
    .then(res => {
      remoteCheck.value = res;
      if (!res.valid) {
        checkError.value = res.reason || '签到码校验失败，链接可能已失效，请重新扫码';
        return;
      }
      // 签到面板按 id 从 db 读取名录；check 只返回会议摘要，这里补一条最小记录，
      // 让面板正常渲染并承接签到回写，同时不触发全量回填，也不污染演示快照。
      const brief = res.meeting;
      if (brief && !db.meetings.some(m => m.id === brief.id)) {
        db.meetings.unshift({
          id: brief.id,
          code: '',
          title: brief.title,
          type: '例会',
          status: brief.status,
          roomId: '',
          date: brief.date,
          start: brief.start,
          end: brief.end,
          deadline: '',
          host: brief.host,
          recorder: '',
          content: '',
          noticeChannels: [],
          remindMinutes: 15,
          agenda: [],
          participants: [],
          signins: [],
          tasks: [],
          logs: [],
          minutes: '',
          attachments: 0,
          createdAt: ''
        });
      }
    })
    .catch(() => {
      checkError.value = '签到链接校验失败，请检查网络或稍后重试';
    })
    .finally(() => {
      checking.value = false;
    });
}

/** 展示与判定共用的会议：后台取 check 摘要，演示取本地库 */
const signinMeeting = computed(() => {
  if (demoMode.value) return db.meetings.find(m => m.id === meetingId.value);
  const m = remoteCheck.value?.meeting;
  // check 摘要不带 roomId，后台态会议室名降级为待定，不影响签到。
  return m ? { ...m, roomId: '' } : undefined;
});
const room = computed(() => db.rooms.find(r => r.id === signinMeeting.value?.roomId));

/** 链接校验：后台态以服务端 check 为准，演示态按本地派生码比对 */
const linkError = computed(() => {
  if (!meetingId.value || !code.value) return '签到链接不完整，请重新扫描会议现场二维码';
  if (checking.value) return '';
  if (!demoMode.value) {
    if (checkError.value) return checkError.value;
    if (!remoteCheck.value?.valid) return '签到码校验失败，链接可能已失效，请重新扫码';
    return '';
  }
  if (!signinMeeting.value) return '未找到对应会议，可能已被删除或链接有误';
  if (signinCodeOf(meetingId.value) !== code.value) return '签到码校验失败，链接可能已失效，请重新扫码';
  return '';
});

const blocked = computed(() => (signinMeeting.value ? signinBlockedReason(signinMeeting.value) : ''));

function tagType(key: string): TagType {
  return meetingStatusColor[key] || 'default';
}

function backHome(): void {
  router.push('/meeting-center/dashboard');
}
</script>

<template>
  <div class="ms-page">
    <div class="ms-card">
      <header class="ms-head">
        <div class="ms-brand">
          <span class="ms-mark">
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              stroke-width="1.9"
              stroke-linecap="round"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3.5 2" />
            </svg>
          </span>
          <div class="ms-brand-text">
            <strong>会议扫码签到</strong>
            <span>Meeting Center</span>
          </div>
        </div>
        <span class="ms-demo">{{ demoMode ? '演示环境' : '后台服务' }}</span>
      </header>

      <section v-if="checking" class="ms-invalid">
        <strong>正在校验签到链接…</strong>
      </section>

      <section v-else-if="linkError" class="ms-invalid">
        <div class="ms-invalid-icon">!</div>
        <strong>无法签到</strong>
        <p>{{ linkError }}</p>
        <button class="ms-btn" @click="backHome">进入会议中心</button>
      </section>

      <template v-else-if="signinMeeting">
        <section class="ms-meeting">
          <div class="ms-meeting-top">
            <h1>{{ signinMeeting.title }}</h1>
            <span class="ms-status" :class="`t-${tagType(signinMeeting.status)}`">
              {{ meetingStatusLabel[signinMeeting.status] }}
            </span>
          </div>
          <div class="ms-meta">
            <span>
              <McIcon name="clock" :size="16" />
              {{ signinMeeting.date }} {{ signinMeeting.start }}-{{ signinMeeting.end }}
            </span>
            <span>
              <McIcon name="pin" :size="16" />
              {{ room?.name || '待定会议室' }}
            </span>
            <span>
              <McIcon name="user" :size="16" />
              主持 {{ signinMeeting.host }}
            </span>
            <span>
              <McIcon name="signin" :size="16" />
              签到码 {{ code }}
            </span>
          </div>
        </section>

        <section v-if="blocked" class="ms-blocked">{{ blocked }}</section>
        <McSigninPanel v-else :meeting-id="signinMeeting.id" :code="code" source="qr" />

        <footer class="ms-foot">
          <span>签到数据与会议中心看板实时同步（同一浏览器标签间）</span>
          <button class="ms-link" @click="backHome">返回会议中心</button>
        </footer>
      </template>
    </div>
  </div>
</template>

<style scoped>
.ms-page {
  --mc-primary: rgb(var(--primary-color));
  --mc-primary-soft: rgb(var(--primary-color) / 0.12);
  --mc-surface: rgb(var(--container-bg-color));
  --mc-layout: rgb(var(--layout-bg-color));
  --mc-text: rgb(var(--base-text-color));
  --mc-muted: rgb(var(--base-text-color) / 0.72);
  --mc-border: rgb(var(--base-text-color) / 0.12);
  --mc-success: rgb(var(--success-color));
  --mc-warning: rgb(var(--warning-color));
  --mc-error: rgb(var(--error-color));

  min-height: 100vh;
  padding: 24px 14px 36px;
  box-sizing: border-box;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  background: var(--mc-layout);
  color: var(--mc-text);
  font-family: inherit;
}
.ms-card {
  width: min(460px, 100%);
  padding: 18px 18px 14px;
  box-sizing: border-box;
  border: 1px solid var(--mc-border);
  border-radius: 16px;
  background: var(--mc-surface);
  box-shadow: 0 18px 48px rgb(var(--base-text-color) / 0.12);
}
.ms-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.ms-brand {
  display: flex;
  align-items: center;
  gap: 10px;
}
.ms-mark {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 9px;
  background: var(--mc-primary);
  color: rgb(255 255 255);
}
.ms-brand-text {
  display: flex;
  flex-direction: column;
}
.ms-brand-text strong {
  font-size: 14px;
}
.ms-brand-text span {
  font-size: 10px;
  letter-spacing: 0.06em;
  color: var(--mc-muted);
}
.ms-demo {
  padding: 2px 8px;
  border-radius: 10px;
  background: var(--mc-primary-soft);
  color: var(--mc-primary);
  font-size: 10px;
}
.ms-meeting {
  padding: 14px;
  margin-bottom: 14px;
  border-radius: 12px;
  background: var(--mc-primary-soft);
  border: 1px solid var(--mc-border);
}
.ms-meeting-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.ms-meeting h1 {
  margin: 0;
  font-size: 17px;
  line-height: 1.4;
  font-weight: 600;
}
.ms-status {
  flex: 0 0 auto;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 11px;
  background: var(--mc-primary-soft);
  color: var(--mc-primary);
}
.ms-status.t-success {
  color: var(--mc-success);
  background: rgb(var(--success-color) / 0.12);
}
.ms-status.t-error {
  color: var(--mc-error);
  background: rgb(var(--error-color) / 0.12);
}
.ms-status.t-warning {
  color: var(--mc-warning);
  background: rgb(var(--warning-color) / 0.14);
}
.ms-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--mc-muted);
}
.ms-meta span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.ms-invalid {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 26px 10px 18px;
  text-align: center;
}
.ms-invalid-icon {
  width: 52px;
  height: 52px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgb(var(--error-color) / 0.12);
  color: var(--mc-error);
  font-size: 24px;
  font-weight: 700;
}
.ms-invalid p {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--mc-muted);
}
.ms-blocked {
  padding: 18px 14px;
  border-radius: 10px;
  background: rgb(var(--warning-color) / 0.12);
  color: var(--mc-warning);
  font-size: 13px;
  text-align: center;
}
.ms-btn {
  margin-top: 10px;
  height: 38px;
  padding: 0 20px;
  border: 0;
  border-radius: 10px;
  background: var(--mc-primary);
  color: rgb(255 255 255);
  font-size: 13px;
  cursor: pointer;
}
.ms-foot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--mc-border);
  font-size: 11px;
  color: var(--mc-muted);
  text-align: center;
}
.ms-link {
  border: 0;
  background: transparent;
  color: var(--mc-primary);
  font-size: 12px;
  cursor: pointer;
}
</style>
