<script setup lang="ts">
// 20261225-chenweihua：FE-G1-02 项目工作台（项目作业主入口）。
// 顶部项目概览 + 阶段步骤条；8 个作业入口卡片；关联底稿/发现/报告/归档快捷入口；按项目过滤的待办与提醒。
import { computed, defineOptions, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AuditGlyph from '../components/AuditGlyph.vue';
import AiAdvice from '../components/AiAdvice.vue';
import GapBReadonlyBadge from '../components/gap/gapB-ReadonlyBadge.vue';
import { projectApi } from '../api/project-ext-api';
import { errText, toastOk } from '../feedback';
import { c04Advice, downloadMarkdown } from '../demo/ext/depth-C04';
import { PROJECT_STAGES, PROJECT_STATUS_MAP, PROJECT_TYPE_MAP } from '../demo/ext/project-ext';
import type { AuditProject, Milestone, ProjectTask, SampleRecord, SchemeVersion } from '../demo/ext/project-ext';

defineOptions({ name: 'AuditProjectHome' });

const route = useRoute();
const router = useRouter();
const pid = String(route.params.id || '');

const loading = ref(false);
const err = ref('');
const project = ref<AuditProject | null>(null);

const members = ref(0);
const tasks = ref<ProjectTask[]>([]);
const milestones = ref<Milestone[]>([]);
const samples = ref<SampleRecord[]>([]);
const schemes = ref<SchemeVersion[]>([]);

const stageIndex = computed(() => {
  if (!project.value) return 0;
  const i = PROJECT_STAGES.indexOf(project.value.stage);
  return i >= 0 ? i : 0;
});

const todoList = computed(() => {
  const out: Array<{ level: 'warning' | 'error' | 'info'; title: string; meta: string; to: string }> = [];
  tasks.value
    .filter(t => t.status === 'DELAYED')
    .forEach(t =>
      out.push({
        level: 'error',
        title: `任务延期：${t.name}`,
        meta: `负责人 ${t.owner} · 计划 ${t.planDate}`,
        to: `/audit/project/${pid}/tasks`
      })
    );
  tasks.value
    .filter(t => t.status === 'PENDING')
    .slice(0, 3)
    .forEach(t =>
      out.push({
        level: 'info',
        title: `待启动：${t.name}`,
        meta: `负责人 ${t.owner} · 优先级 ${priorityLabel(t.priority)}`,
        to: `/audit/project/${pid}/tasks`
      })
    );
  milestones.value
    .filter(m => m.alert === 'OVER' || m.status === 'DELAYED')
    .forEach(m =>
      out.push({
        level: 'error',
        title: `里程碑超期：${m.name}`,
        meta: `计划 ${m.planDate} · 责任人 ${m.owner}`,
        to: `/audit/project/${pid}/milestones`
      })
    );
  milestones.value
    .filter(m => m.alert === 'NEAR' && m.status === 'DOING')
    .forEach(m =>
      out.push({
        level: 'warning',
        title: `里程碑临近：${m.name}`,
        meta: `计划 ${m.planDate} · 责任人 ${m.owner}`,
        to: `/audit/project/${pid}/milestones`
      })
    );
  samples.value
    .filter(s => s.result === 'MAJOR')
    .forEach(s =>
      out.push({
        level: 'error',
        title: `抽样重大异常：${s.population}`,
        meta: `样本 ${s.sampleSize}/${s.popSize} · ${s.code}`,
        to: `/audit/project/${pid}/sampling`
      })
    );
  schemes.value
    .filter(s => s.approveStatus === 'REVIEWING')
    .forEach(s =>
      out.push({
        level: 'warning',
        title: `方案待审批：版本 ${s.version}`,
        meta: `编制人 ${s.author}`,
        to: `/audit/project/${pid}/scheme`
      })
    );
  return out;
});

const entryCards = computed(() => [
  { key: 'team', title: '团队成员', desc: '项目分工、角色与投入工时', to: `/audit/project/${pid}/team` },
  {
    key: 'independence',
    title: '独立性声明',
    desc: '利益冲突申报与回避复核',
    to: `/audit/project/${pid}/independence`
  },
  { key: 'pre-audit', title: '审前调查', desc: '单位情况、内控现状与风险线索', to: `/audit/project/${pid}/pre-audit` },
  { key: 'scheme', title: '审计方案', desc: '目标范围、重点内容与版本审批', to: `/audit/project/${pid}/scheme` },
  { key: 'programs', title: '审计程序', desc: '程序清单、执行状态与结论', to: `/audit/project/${pid}/programs` },
  { key: 'tasks', title: '任务分工', desc: '任务进度、负责人与优先级', to: `/audit/project/${pid}/tasks` },
  { key: 'milestones', title: '项目里程碑', desc: '关键节点计划与达成情况', to: `/audit/project/${pid}/milestones` },
  { key: 'sampling', title: '审计抽样', desc: '抽样总体、样本量与样本结果', to: `/audit/project/${pid}/sampling` }
]);

const quickLinks = [
  { title: '资料清单（PBC）', desc: '被审计单位报送资料', to: '/audit/pbc/list' },
  { title: '审计发现问题', desc: '现场发现与问题归集', to: '/audit/finding/list' },
  { title: '审计报告', desc: '报告编制与签发', to: '/audit/report/list' },
  { title: '审计底稿', desc: '项目工作底稿索引', to: `/audit/workpaper/${pid}/index` },
  { title: '项目档案', desc: '归档资料与台账', to: '/audit/archive/list' }
];

function priorityLabel(p: string): string {
  if (p === 'HIGH') return '高';
  if (p === 'MID') return '中';
  return '低';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await projectApi.project.get(pid);
    project.value = p;
    const [memberRows, taskRows, msRows, smRows, scRows] = await Promise.all([
      projectApi.member.list(p.id),
      projectApi.task.list(p.id),
      projectApi.milestone.list(p.id),
      projectApi.sample.list(p.id),
      projectApi.scheme.versions(p.id)
    ]);
    members.value = memberRows.length;
    tasks.value = taskRows;
    milestones.value = msRows;
    samples.value = smRows;
    schemes.value = scRows;
  } catch (e) {
    err.value = errText(e);
    project.value = null;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function go(path: string): void {
  router.push(path);
}

function tagType(level: string): 'error' | 'warning' | 'info' {
  return level as 'error' | 'warning' | 'info';
}

function exportOverview(): void {
  const p = project.value;
  if (!p) return;
  const md = [
    `# 审计项目概览 · ${p.name}`,
    '',
    `- 项目编号：${p.code}`,
    `- 状态 / 阶段：${PROJECT_STATUS_MAP[p.status]} / ${p.stage}`,
    `- 类型：${PROJECT_TYPE_MAP[p.type]}`,
    `- 被审计单位：${p.auditedUnit}`,
    `- 负责人：${p.owner}`,
    `- 计划周期：${p.planStart} ~ ${p.planEnd}`,
    `- 当前进度：${p.progress}%`,
    `- 团队成员：${members.value} 人`,
    '',
    '## 待办与提醒',
    ...(todoList.value.length
      ? todoList.value.map(t => `- [${t.level}] ${t.title}（${t.meta}）`)
      : ['- 当前暂无待办事项']),
    '',
    '## 项目说明',
    p.remark || '-'
  ].join('\n');
  downloadMarkdown(`审计项目概览_${p.code}.md`, md);
  toastOk('项目概览已导出（Markdown）');
}
</script>

<template>
  <AuditPage title="项目工作台" desc="项目作业主入口：概览、阶段进度、作业入口、待办提醒与关联底稿/发现/报告">
    <AiAdvice :advice="c04Advice('project/home')" page-key="project/home" />
    <template #actions>
      <GapBReadonlyBadge
        reason="项目工作台为概览、待办与作业导航视图，本页仅提供刷新、导出概览与页面跳转，不涉及提交、关闭、作废等状态变更操作，因此无二次确认场景；具体办理请进入对应作业子页。"
      />
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!project" @click="exportOverview">导出概览</NButton>
      <NButton size="small" @click="go('/audit/project/list')">返回项目列表</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">
        <span>加载失败：{{ err }}</span>
        <NButton size="tiny" type="primary" @click="load">重试</NButton>
      </div>
      <NEmpty v-else-if="!project && !loading" description="未找到对应项目">
        <NButton size="small" type="primary" @click="go('/audit/project/list')">返回项目列表</NButton>
      </NEmpty>

      <template v-else-if="project">
        <!-- 项目概览 -->
        <div class="overview">
          <div class="ov-head">
            <div>
              <div class="ov-name">{{ project.name }}</div>
              <div class="ov-meta">
                <NTag size="small" :bordered="false">{{ PROJECT_STATUS_MAP[project.status] }}</NTag>
                <NTag size="small" type="info" :bordered="false">{{ PROJECT_TYPE_MAP[project.type] }}</NTag>
                <span class="mono">{{ project.code }}</span>
              </div>
            </div>
            <div class="ov-progress">
              <div class="prog-track"><div class="prog-fill" :style="{ width: `${project.progress}%` }" /></div>
              <span class="prog-num">{{ project.progress }}%</span>
            </div>
          </div>
          <div class="ov-grid">
            <div>
              <label>被审计单位</label>
              {{ project.auditedUnit }}
            </div>
            <div>
              <label>项目负责人</label>
              {{ project.owner }}
            </div>
            <div>
              <label>计划周期</label>
              {{ project.planStart }} ~ {{ project.planEnd }}
            </div>
            <div>
              <label>团队成员</label>
              {{ members }} 人
            </div>
          </div>
        </div>

        <!-- 阶段步骤条 -->
        <div class="stage-panel">
          <div class="stage-steps">
            <div
              v-for="(s, i) in PROJECT_STAGES"
              :key="s"
              class="stage-step"
              :class="{ active: i === stageIndex, done: i < stageIndex }"
            >
              <span class="stage-dot">
                <AuditGlyph v-if="i < stageIndex" name="check" :size="13" />
                <span v-else>{{ i + 1 }}</span>
              </span>
              <span class="stage-label">{{ s }}</span>
            </div>
          </div>
        </div>

        <!-- 作业入口 -->
        <div class="cards">
          <button v-for="c in entryCards" :key="c.key" class="entry-card" @click="go(c.to)">
            <div class="entry-title">{{ c.title }}</div>
            <div class="entry-desc">{{ c.desc }}</div>
          </button>
        </div>

        <div class="layout">
          <!-- 待办与提醒 -->
          <div class="panel">
            <div class="panel-head">
              <span class="panel-title">待办与提醒</span>
              <span class="panel-extra">{{ todoList.length }} 项</span>
            </div>
            <div v-if="!todoList.length" class="empty-inline">当前暂无待办事项</div>
            <div v-for="(t, i) in todoList" :key="i" class="todo-row">
              <NTag size="small" :bordered="false" :type="tagType(t.level)">
                {{ t.level === 'error' ? '超期' : t.level === 'warning' ? '提醒' : '待办' }}
              </NTag>
              <div class="todo-body">
                <button class="todo-title" @click="go(t.to)">{{ t.title }}</button>
                <div class="todo-meta">{{ t.meta }}</div>
              </div>
            </div>
          </div>

          <!-- 关联快捷入口 -->
          <div class="panel">
            <div class="panel-head">
              <span class="panel-title">关联业务</span>
            </div>
            <div class="quick-list">
              <button v-for="q in quickLinks" :key="q.title" class="quick-row" @click="go(q.to)">
                <div>
                  <div class="quick-title">{{ q.title }}</div>
                  <div class="quick-desc">{{ q.desc }}</div>
                </div>
                <span class="quick-arrow">›</span>
              </button>
            </div>
          </div>
        </div>
      </template>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.err {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.overview {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.ov-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.ov-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
}
.ov-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
}
.ov-progress {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 220px;
  min-width: 0;
}
.prog-track {
  flex: 1;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.prog-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.prog-num {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.ov-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
  margin-top: 16px;
  font-size: 12px;
  color: var(--pv-text);
}
.ov-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.stage-panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
}
.stage-steps {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.stage-step {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-muted);
}
/* 20261227-chenweihua：步骤之间加“>”形箭头，明确先后顺序（最后一步不显示） */
.stage-step:not(:last-child)::after {
  content: '';
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  margin-left: 2px;
  border-top: 1.5px solid var(--pv-faint);
  border-right: 1.5px solid var(--pv-faint);
  transform: rotate(45deg);
}
.stage-step .stage-dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  font-variant-numeric: tabular-nums;
}
.stage-step.done .stage-dot {
  background: var(--pv-success);
  color: var(--pv-surface);
}
.stage-step.active {
  color: var(--pv-text);
  font-weight: 600;
}
.stage-step.active .stage-dot {
  background: var(--pv-primary);
  color: var(--pv-surface);
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
}
.entry-card {
  text-align: left;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  cursor: pointer;
  min-width: 0;
}
.entry-card:hover {
  border-color: var(--pv-primary);
}
.entry-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.entry-desc {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.layout {
  display: grid;
  grid-template-columns: 3fr 2fr;
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
.panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-extra {
  font-size: 12px;
  color: var(--pv-muted);
}
.empty-inline {
  font-size: 12px;
  color: var(--pv-muted);
  padding: 8px 0;
}
.todo-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.todo-row:last-child {
  border-bottom: 0;
}
.todo-body {
  min-width: 0;
}
.todo-title {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.todo-title:hover {
  color: var(--pv-primary);
}
.todo-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.quick-list {
  display: flex;
  flex-direction: column;
}
.quick-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--pv-border-soft);
  background: transparent;
  border-left: 0;
  border-right: 0;
  border-top: 0;
  cursor: pointer;
  text-align: left;
}
.quick-row:last-child {
  border-bottom: 0;
}
.quick-title {
  font-size: 13px;
  color: var(--pv-text);
}
.quick-desc {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.quick-arrow {
  color: var(--pv-muted);
  font-size: 16px;
}
</style>
