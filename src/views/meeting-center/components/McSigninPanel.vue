<script setup lang="ts">
// 会议签到交互面板（扫码签到页 / 执行页「模拟扫码签到」共用）。
// 依赖：demo/source（addSignin/db）、demo/types。被依赖：signin.vue（独立签到页）、execute.vue（扫码弹层）。
// 约束：签到统一走数据源适配层（演示态本地去重/日志，后台态带签到码调后端）；本组件不另存状态，读 db 实时刷新。
import { computed, ref, watch } from 'vue';
import { NInput } from 'naive-ui';
import { addSignin, db } from '../demo/source';
import type { Participant } from '../demo/types';

const props = withDefaults(
  defineProps<{
    meetingId: string;
    /** 记录签到方式：扫码页与模拟扫码为 qr；嵌入手动场景可传 manual */
    source?: 'qr' | 'manual';
    /** 扫码链接携带的签到码，后台态签到接口需要它做二次校验 */
    code?: string;
  }>(),
  { source: 'qr', code: '' }
);

const emit = defineEmits<{ (e: 'done', name: string): void }>();

defineOptions({ name: 'McSigninPanel' });

const meeting = computed(() => db.meetings.find(m => m.id === props.meetingId));
const keyword = ref('');
const selectedName = ref('');
const guestName = ref('');
const guestDept = ref('');
const successName = ref('');
const successTime = ref('');

/** 已签到姓名集合：以签到记录为准（参与人上的 signin 标记只是冗余回写） */
const signedSet = computed(() => new Set((meeting.value?.signins || []).map(s => s.name)));
const signedCount = computed(() => meeting.value?.signins.length || 0);
const totalCount = computed(() => Math.max(meeting.value?.participants.length || 0, signedCount.value));
const rate = computed(() =>
  totalCount.value ? Math.min(100, Math.round((signedCount.value / totalCount.value) * 100)) : 0
);

const filtered = computed<Participant[]>(() => {
  const list = meeting.value?.participants || [];
  const kw = keyword.value.trim();
  if (!kw) return list;
  return list.filter(p => `${p.name}${p.dept}`.includes(kw));
});

const selectedDept = computed(() => meeting.value?.participants.find(p => p.name === selectedName.value)?.dept || '');

const canSubmit = computed(() => {
  if (selectedName.value && !signedSet.value.has(selectedName.value)) return true;
  return Boolean(guestName.value.trim()) && !signedSet.value.has(guestName.value.trim());
});

function roleLabel(role: Participant['role']): string {
  return role === 'host' ? '主持人' : role === 'recorder' ? '记录人' : '参会人';
}

function pick(p: Participant): void {
  if (signedSet.value.has(p.name)) return;
  selectedName.value = selectedName.value === p.name ? '' : p.name;
  guestName.value = '';
  guestDept.value = '';
}

async function submit(): Promise<void> {
  const name =
    selectedName.value && !signedSet.value.has(selectedName.value) ? selectedName.value : guestName.value.trim();
  const dept = selectedName.value && name === selectedName.value ? selectedDept.value : guestDept.value;
  if (!name) return;
  if (!(await addSignin({ meetingId: props.meetingId, name, dept, type: props.source, code: props.code }))) return;
  successName.value = name;
  successTime.value = new Date().toTimeString().slice(0, 5);
  selectedName.value = '';
  guestName.value = '';
  guestDept.value = '';
  emit('done', name);
}

function reset(): void {
  successName.value = '';
  keyword.value = '';
}

watch(
  () => props.meetingId,
  () => {
    selectedName.value = '';
    guestName.value = '';
    guestDept.value = '';
    successName.value = '';
    keyword.value = '';
  }
);
</script>

<template>
  <div class="sp">
    <div v-if="!meeting" class="sp-empty">会议不存在或已被删除</div>

    <div v-else-if="successName" class="sp-success">
      <div class="sp-check">
        <svg
          viewBox="0 0 24 24"
          width="34"
          height="34"
          fill="none"
          stroke="currentColor"
          stroke-width="2.4"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </div>
      <strong class="sp-success-name">{{ successName }} 签到成功</strong>
      <span class="sp-success-time">{{ successTime }} · 已记入签到记录</span>
      <button class="sp-btn ghost" @click="reset">继续签到</button>
    </div>

    <template v-else>
      <div class="sp-stat">
        <div class="sp-stat-text">
          <strong>{{ signedCount }}</strong>
          <span>/ {{ totalCount }} 人已签到</span>
          <em>{{ rate }}%</em>
        </div>
        <div class="sp-bar"><i :style="{ width: `${rate}%` }" /></div>
      </div>

      <NInput v-model:value="keyword" size="large" placeholder="搜索姓名 / 部门" clearable />

      <div class="sp-list">
        <button
          v-for="p in filtered"
          :key="p.id"
          class="sp-person"
          :class="{ on: selectedName === p.name, signed: signedSet.has(p.name) }"
          :disabled="signedSet.has(p.name)"
          @click="pick(p)"
        >
          <span class="sp-avatar">{{ p.name.slice(0, 1) }}</span>
          <span class="sp-main">
            <strong>{{ p.name }}</strong>
            <small>{{ p.dept }} · {{ roleLabel(p.role) }}</small>
          </span>
          <span class="sp-tag">
            {{ signedSet.has(p.name) ? '已签到' : selectedName === p.name ? '已选择' : '选择' }}
          </span>
        </button>
        <div v-if="!filtered.length" class="sp-empty small">名单内暂无匹配人员，可在下方以访客身份签到</div>
      </div>

      <div class="sp-guest">
        <div class="sp-guest-title">不在名单中？访客签到</div>
        <div class="sp-guest-row">
          <NInput v-model:value="guestName" size="large" placeholder="姓名" />
          <NInput v-model:value="guestDept" size="large" placeholder="部门 / 单位（可选）" />
        </div>
      </div>

      <button class="sp-btn primary" :disabled="!canSubmit" @click="submit">立即签到</button>
      <p class="sp-note">签到即视为本人到场；已签到人员不可重复签到。</p>
    </template>
  </div>
</template>

<style scoped>
.sp {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.sp-stat {
  padding: 12px 14px;
  border-radius: 10px;
  background: rgb(var(--primary-color) / 0.08);
}
.sp-stat-text {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.72);
}
.sp-stat-text strong {
  font-size: 22px;
  color: rgb(var(--base-text-color));
}
.sp-stat-text em {
  margin-left: auto;
  font-style: normal;
  font-weight: 600;
  color: rgb(var(--primary-color));
}
.sp-bar {
  height: 6px;
  margin-top: 8px;
  border-radius: 3px;
  background: rgb(var(--base-text-color) / 0.08);
  overflow: hidden;
}
.sp-bar i {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: rgb(var(--primary-color));
  transition: width 0.25s ease;
}
.sp-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 260px;
  overflow-y: auto;
  padding-right: 2px;
}
.sp-person {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  border: 1px solid rgb(var(--base-text-color) / 0.1);
  border-radius: 10px;
  background: rgb(var(--container-bg-color));
  color: rgb(var(--base-text-color));
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.sp-person:hover:not(:disabled) {
  border-color: rgb(var(--primary-color));
}
.sp-person.on {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.08);
}
.sp-person.signed {
  cursor: not-allowed;
  opacity: 0.62;
}
.sp-avatar {
  width: 30px;
  height: 30px;
  flex: 0 0 30px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgb(var(--primary-color) / 0.12);
  color: rgb(var(--primary-color));
  font-size: 12px;
  font-weight: 600;
}
.sp-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.sp-main strong {
  font-size: 13px;
  font-weight: 600;
}
.sp-main small {
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.58);
}
.sp-tag {
  flex: 0 0 auto;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.5);
}
.sp-person.on .sp-tag {
  color: rgb(var(--primary-color));
  font-weight: 600;
}
.sp-person.signed .sp-tag {
  color: rgb(var(--success-color));
}
.sp-guest {
  padding-top: 10px;
  border-top: 1px dashed rgb(var(--base-text-color) / 0.14);
}
.sp-guest-title {
  margin-bottom: 8px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.58);
}
.sp-guest-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.sp-btn {
  height: 40px;
  border: 1px solid transparent;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.sp-btn.primary {
  background: rgb(var(--primary-color));
  color: rgb(255 255 255);
}
.sp-btn.primary:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.sp-btn.ghost {
  margin-top: 6px;
  padding: 0 22px;
  border-color: rgb(var(--base-text-color) / 0.16);
  background: transparent;
  color: rgb(var(--base-text-color));
  font-weight: 500;
}
.sp-note {
  margin: 0;
  font-size: 11px;
  line-height: 1.6;
  color: rgb(var(--base-text-color) / 0.48);
  text-align: center;
}
.sp-success {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 22px 12px 12px;
  text-align: center;
}
.sp-check {
  width: 64px;
  height: 64px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgb(var(--success-color) / 0.14);
  color: rgb(var(--success-color));
}
.sp-success-name {
  font-size: 17px;
}
.sp-success-time {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.58);
}
.sp-empty {
  padding: 22px 8px;
  text-align: center;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.45);
}
.sp-empty.small {
  padding: 12px 8px;
}
</style>
