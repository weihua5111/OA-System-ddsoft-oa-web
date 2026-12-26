<script setup lang="ts">
// 20261114-chenweihua：门户培训与证书——报名重复拦截、学习每次 +25% 满 100 自动结业发证；报名超 90 天未完成即过期，证书临期提醒复训。
import { computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  COURSE_VALID_DAYS,
  type PortalCourse,
  type PortalEnrollment,
  QUAL_EXPIRING_DAYS,
  certDaysToExpiry,
  courseOf,
  enrollCourse,
  enrollmentStatusLabel,
  enrollmentStatusTagType,
  enrollmentsOf,
  isCertExpiringSoon,
  isEnrollmentExpired,
  ptdb,
  studyCourse
} from '../demo/portal';
import PvHelpTip from './PvHelpTip.vue';

const pid = computed(() => ptdb.partnerId);

/** 同一课程可能多次报名（过期重报 / 复训），展示取最近一次 */
function latestEnrollment(courseId: string): PortalEnrollment | undefined {
  return enrollmentsOf(pid.value)
    .filter(e => e.courseId === courseId)
    .sort((a, b) => b.enrolledAt.localeCompare(a.enrolledAt))[0];
}

// 课程目录
function learningCell(c: PortalCourse) {
  const e = latestEnrollment(c.id);
  if (!e) return h('span', { class: 'muted' }, '未报名');
  if (e.status === 'enrolled' && isEnrollmentExpired(e)) {
    return h(NTag, { size: 'small', type: 'error', bordered: false }, () => '学习已过期');
  }
  if (e.status === 'enrolled') {
    return h('div', { class: 'tag-cell' }, [
      h(
        NTag,
        { size: 'small', type: enrollmentStatusTagType[e.status], bordered: false },
        () => enrollmentStatusLabel[e.status]
      ),
      h('span', { class: 'num' }, `${e.progress}%`)
    ]);
  }
  return h(
    NTag,
    { size: 'small', type: enrollmentStatusTagType[e.status], bordered: false },
    () => enrollmentStatusLabel[e.status]
  );
}
function courseAction(c: PortalCourse) {
  const e = latestEnrollment(c.id);
  if (!e) {
    return h(
      NButton,
      { size: 'tiny', type: 'primary', quaternary: true, onClick: () => enrollCourse(c.id) },
      { default: () => '报名' }
    );
  }
  if (e.status === 'completed') {
    return h(
      NButton,
      { size: 'tiny', type: 'info', quaternary: true, onClick: () => enrollCourse(c.id) },
      { default: () => '复训' }
    );
  }
  if (isEnrollmentExpired(e)) {
    return h(
      NButton,
      { size: 'tiny', type: 'warning', quaternary: true, onClick: () => enrollCourse(c.id) },
      { default: () => '重新报名' }
    );
  }
  return h(
    NButton,
    { size: 'tiny', type: 'primary', quaternary: true, onClick: () => studyCourse(e.id) },
    { default: () => '继续学习' }
  );
}

const courseColumns: DataTableColumns<PortalCourse> = [
  {
    title: '课程',
    key: 'title',
    minWidth: 220,
    render: c => h('div', { class: 'p-name' }, [h('div', c.title), h('div', { class: 'p-sub' }, c.code)])
  },
  { title: '类别', key: 'category', width: 80 },
  { title: '课时', key: 'hours', width: 70, render: c => h('span', { class: 'num' }, c.hours) },
  {
    title: '要求',
    key: 'required',
    width: 80,
    render: c =>
      c.required
        ? h(NTag, { size: 'small', type: 'warning', bordered: false }, () => '必修')
        : h(NTag, { size: 'small', bordered: false }, () => '选修')
  },
  { title: '我的学习', key: 'learning', width: 140, render: c => learningCell(c) },
  { title: '操作', key: 'op', width: 100, render: c => courseAction(c) }
];

// 我的证书
const certFilter = ref<string | null>(null);
const certOptions = [
  { label: '全部证书', value: 'all' },
  { label: '临期证书', value: 'expiring' }
];
const certs = computed(() => enrollmentsOf(pid.value).filter(e => e.status === 'completed' && e.certNo));
const filteredCerts = computed(() => {
  if (certFilter.value === 'expiring') return certs.value.filter(isCertExpiringSoon);
  return certs.value;
});

const certColumns: DataTableColumns<PortalEnrollment> = [
  {
    title: '课程',
    key: 'courseId',
    minWidth: 190,
    render: e => h('span', { class: 'p-name' }, courseOf(e.courseId)?.title ?? e.courseId)
  },
  { title: '证书编号', key: 'certNo', minWidth: 190, render: e => h('span', { class: 'num' }, e.certNo) },
  { title: '结业时间', key: 'completedAt', width: 105, render: e => h('span', { class: 'num' }, e.completedAt) },
  { title: '证书有效期至', key: 'certValidTo', width: 115, render: e => h('span', { class: 'num' }, e.certValidTo) },
  {
    title: '剩余有效期',
    key: 'days',
    width: 110,
    render: e => {
      const d = certDaysToExpiry(e);
      const cls = isCertExpiringSoon(e) ? 'num warn' : 'num';
      return h('span', { class: cls }, `${d} 天`);
    }
  },
  {
    title: '操作',
    key: 'op',
    width: 80,
    render: e =>
      h(
        NButton,
        { size: 'tiny', type: 'info', quaternary: true, onClick: () => enrollCourse(e.courseId) },
        { default: () => '复训' }
      )
  }
];

function showExpiringCerts(): void {
  certFilter.value = 'expiring';
}
defineExpose({ showExpiringCerts });
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明收进标题后的问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">培训与证书</h3>
      <PvHelpTip>
        报名后 {{ COURSE_VALID_DAYS }} 天内完成学习，每次学习推进 25%，满 100% 自动结业并颁发证书（有效期 365 天）；
        超期未完成即学习过期需重新报名。证书 {{ QUAL_EXPIRING_DAYS }} 天内到期请安排复训，必修课证书过期影响合规上岗。
      </PvHelpTip>
    </div>
    <div class="sub-head">课程目录（{{ ptdb.courses.length }} 门）</div>
    <NDataTable
      size="small"
      :bordered="false"
      striped
      :columns="courseColumns"
      :data="ptdb.courses"
      :row-key="(c: PortalCourse) => c.id"
      :pagination="false"
      :scroll-x="690"
      :max-height="330"
    />
    <div class="sub-head cert-head">
      我的证书（{{ filteredCerts.length }} / {{ certs.length }} 张）
      <NSelect
        :value="certFilter"
        :options="certOptions"
        placeholder="全部证书"
        clearable
        class="cert-sel"
        @update:value="(v: string | null) => (certFilter = v)"
      />
      <NButton size="tiny" quaternary type="warning" @click="showExpiringCerts">只看临期</NButton>
    </div>
    <NDataTable
      size="small"
      :bordered="false"
      striped
      :columns="certColumns"
      :data="filteredCerts"
      :row-key="(e: PortalEnrollment) => e.id"
      :pagination="false"
      :scroll-x="790"
      :max-height="300"
    />
  </section>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.sub-head {
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.cert-head {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-top: 14px;
}
.cert-sel {
  width: 130px;
}
:deep(.p-name) {
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.p-sub) {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.warn) {
  color: var(--pv-warning);
  font-weight: 600;
}
:deep(.muted) {
  color: var(--pv-faint);
}
:deep(.tag-cell) {
  display: flex;
  gap: 6px;
  align-items: center;
}
</style>
