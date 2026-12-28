<script setup lang="ts">
// FE-AUDIT-114：审计高频移动 H5 六屏预览（375px 手机框切换）。
// 六屏：决策驾驶舱 / 风险预警 / 整改待办 / 审计项目 / 审批 / 我的；数据复用 demo/ext/fe-audit-107-114.ts 与页面内演示数据。
// 仅作前端预览承载，不接真实移动端路由与原生能力；审批同意/驳回、催办等操作仅改写页面内存态。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { NButton, NEmpty, NInput, NModal, NSpin, NTag } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PageAiAdvice from './components/PageAiAdvice.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import GapBConfirmButton from './components/gap/gapB-ConfirmButton.vue';
import { toastError, toastOk } from './feedback';
import {
  type AnomalySeverity,
  CORRECTION_ANOMALIES,
  LEDGER_RISKS,
  REASON_CATEGORY_META,
  SUPERVISE_TASKS,
  type SuperviseStatus
} from './demo/ext/fe-audit-107-114';

defineOptions({ name: 'AuditMobilePreview' });

type ScreenKey = 'cockpit' | 'alert' | 'todo' | 'project' | 'approval' | 'me';

const SCREENS: Array<{ key: ScreenKey; label: string; title: string; desc: string; points: string[] }> = [
  {
    key: 'cockpit',
    label: '驾驶舱',
    title: '决策驾驶舱',
    desc: '集团审计与风险核心指标一屏总览，支持下钻预警、整改与项目。',
    points: ['风险/整改/预警/待审批 KPI', '近 7 日预警趋势', '重大风险 TOP3', '高频功能快捷入口']
  },
  {
    key: 'alert',
    label: '风险预警',
    title: '风险预警',
    desc: '按严重度过滤异动与预警，展示指标、组织、变动幅度与原因分类。',
    points: ['高/中/低分级筛选', '异动幅度与基线对比', '原因分类标签', '空态 NEmpty']
  },
  {
    key: 'todo',
    label: '整改待办',
    title: '整改待办',
    desc: '督查督办与整改任务进度、时限、状态跟踪，支持一键催办。',
    points: ['整改完成率概览', '状态分组筛选', '进度条与时限', '催办次数与操作']
  },
  {
    key: 'project',
    label: '审计项目',
    title: '审计项目',
    desc: '在审项目卡片：阶段、进度、组长、成员与下一里程碑。',
    points: ['项目关键词检索', '阶段与进度', '项目负责人', '空态 NEmpty']
  },
  {
    key: 'approval',
    label: '审批',
    title: '移动审批',
    desc: '审计与整改相关审批移动办理，同意/驳回即时更新待办。',
    points: ['待审批/已办切换', '金额与事由', '同意/驳回内存流转', '空态 NEmpty']
  },
  {
    key: 'me',
    label: '我的',
    title: '我的',
    desc: '审计人员个人工作台：我的项目、待办、证书与设置入口。',
    points: ['个人信息与统计', '常用功能菜单', '消息与缓存', '版本信息']
  }
];

const activeScreen = ref<ScreenKey>('cockpit');
const current = computed(() => SCREENS.find(s => s.key === activeScreen.value) || SCREENS[0]);

function switchScreen(key: ScreenKey): void {
  activeScreen.value = key;
}

// B 批：预览首屏加载态（纯前端模拟，不请求后端；刷新仅重放加载动画）
const loading = ref(true);
function refreshPreview(): void {
  loading.value = true;
  window.setTimeout(() => {
    loading.value = false;
    toastOk('预览已刷新（演示内存态，刷新浏览器复位）');
  }, 400);
}
onMounted(() => {
  window.setTimeout(() => {
    loading.value = false;
  }, 300);
});

// ---------------- 驾驶舱 ----------------

// C06：督办任务使用页面本地浅拷贝，催办计数等写操作不回写 fe-audit-107-114 共享种子（刷新复位）
const tasks = ref(SUPERVISE_TASKS.map(t => ({ ...t })));

const pendingApprovalCount = ref(5);

const cockpitKpis = computed(() => [
  {
    label: '在管风险',
    value: LEDGER_RISKS.length,
    sub: `重大 ${LEDGER_RISKS.filter(r => r.level === 'MAJOR' && r.status !== 'CLOSED').length} 项`,
    tone: 'danger'
  },
  {
    label: '整改督办',
    value: tasks.value.filter(t => t.status !== 'DONE').length,
    sub: `逾期 ${tasks.value.filter(t => t.status === 'OVERDUE').length} 项`,
    tone: 'warn'
  },
  {
    label: '本月异动',
    value: CORRECTION_ANOMALIES.length,
    sub: `高严重度 ${CORRECTION_ANOMALIES.filter(a => a.severity === 'HIGH').length} 项`,
    tone: 'info'
  },
  { label: '待我审批', value: pendingApprovalCount.value, sub: '含资金与合同类', tone: 'good' }
]);

const trendBars = [
  { day: '周一', value: 42 },
  { day: '周二', value: 58 },
  { day: '周三', value: 36 },
  { day: '周四', value: 72 },
  { day: '周五', value: 64 },
  { day: '周六', value: 28 },
  { day: '周日', value: 20 }
];

const topRisks = LEDGER_RISKS.filter(r => r.level === 'MAJOR').slice(0, 3);

// ---------------- 风险预警 ----------------

const alertFilter = ref<'ALL' | AnomalySeverity>('ALL');
const alertTabs: Array<{ key: 'ALL' | AnomalySeverity; label: string }> = [
  { key: 'ALL', label: '全部' },
  { key: 'HIGH', label: '高' },
  { key: 'MID', label: '中' },
  { key: 'LOW', label: '低' }
];
const alertList = computed(() =>
  CORRECTION_ANOMALIES.filter(a => alertFilter.value === 'ALL' || a.severity === alertFilter.value).slice(0, 8)
);
const SEV_TEXT: Record<AnomalySeverity, string> = { HIGH: '高风险', MID: '中风险', LOW: '低风险' };
const SEV_TONE: Record<AnomalySeverity, 'red' | 'yellow' | 'green'> = { HIGH: 'red', MID: 'yellow', LOW: 'green' };

// ---------------- 整改待办 ----------------

type TodoGroup = 'ALL' | 'DOING' | 'NEAR' | 'DONE';
const todoFilter = ref<TodoGroup>('ALL');
const todoTabs: Array<{ key: TodoGroup; label: string }> = [
  { key: 'ALL', label: '全部' },
  { key: 'DOING', label: '推进中' },
  { key: 'NEAR', label: '临期逾期' },
  { key: 'DONE', label: '已办结' }
];
const TODO_STATUS_TEXT: Record<SuperviseStatus, string> = {
  NOT_STARTED: '未启动',
  DOING: '推进中',
  NEAR_OVERDUE: '临期',
  OVERDUE: '已逾期',
  DONE: '已办结'
};
const TODO_STATUS_TONE: Record<SuperviseStatus, 'neutral' | 'info' | 'yellow' | 'red' | 'green'> = {
  NOT_STARTED: 'neutral',
  DOING: 'info',
  NEAR_OVERDUE: 'yellow',
  OVERDUE: 'red',
  DONE: 'green'
};
const todoList = computed(() =>
  tasks.value
    .filter(t => {
      if (todoFilter.value === 'DOING') return t.status === 'DOING' || t.status === 'NOT_STARTED';
      if (todoFilter.value === 'NEAR') return t.status === 'NEAR_OVERDUE' || t.status === 'OVERDUE';
      if (todoFilter.value === 'DONE') return t.status === 'DONE';
      return true;
    })
    .slice(0, 8)
);
function urge(t: { owner: string; urgeCount: number }): void {
  t.urgeCount += 1;
  toastOk(`已向 ${t.owner} 发送催办提醒（演示）`);
}

// ---------------- 审计项目 ----------------

interface MobileProject {
  id: string;
  code: string;
  name: string;
  leader: string;
  members: number;
  period: string;
  progress: number;
  stage: string;
  nextMilestone: string;
}
const projects = ref<MobileProject[]>([
  {
    id: 'PJ-01',
    code: 'SJ-2026-018',
    name: '华东区域公司主要负责人经济责任审计',
    leader: '周明',
    members: 6,
    period: '2026-11 ~ 2027-01',
    progress: 68,
    stage: '现场实施',
    nextMilestone: '12-30 完成底稿复核'
  },
  {
    id: 'PJ-02',
    code: 'SJ-2026-019',
    name: '集团采购与招标管理专项审计',
    leader: '张磊',
    members: 5,
    period: '2026-12 ~ 2027-02',
    progress: 42,
    stage: '疑点核查',
    nextMilestone: '01-08 移交疑点台账'
  },
  {
    id: 'PJ-03',
    code: 'SJ-2026-020',
    name: '资金支付与银行账户管理审计',
    leader: '李建国',
    members: 4,
    period: '2026-12 ~ 2027-01',
    progress: 55,
    stage: '穿行测试',
    nextMilestone: '12-28 出具阶段报告'
  },
  {
    id: 'PJ-04',
    code: 'SJ-2026-021',
    name: '西南工程项目建设跟踪审计',
    leader: '沈国栋',
    members: 7,
    period: '2026-10 ~ 2027-03',
    progress: 76,
    stage: '造价审核',
    nextMilestone: '12-27 超付款核查结论'
  },
  {
    id: 'PJ-05',
    code: 'SJ-2026-022',
    name: '境外业务合规与汇率风险审计',
    leader: '高翔',
    members: 5,
    period: '2027-01 ~ 2027-03',
    progress: 12,
    stage: '方案准备',
    nextMilestone: '01-10 完成境外资料清单'
  }
]);
const projectKeyword = ref('');
const projectList = computed(() => {
  const kw = projectKeyword.value.trim().toLowerCase();
  if (!kw) return projects.value;
  return projects.value.filter(p => `${p.code} ${p.name} ${p.leader} ${p.stage}`.toLowerCase().includes(kw));
});

// ---------------- 审批 ----------------

interface MobileApproval {
  id: string;
  title: string;
  applicant: string;
  org: string;
  amount: string;
  time: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}
const approvals = ref<MobileApproval[]>([
  {
    id: 'AP-01',
    title: '资金支付审批',
    applicant: '林婉清',
    org: '集团资金中心',
    amount: '460.00 万元',
    time: '2026-12-26 09:12',
    reason: '华东区域设备采购进度款，合同 HT-2026-1108',
    status: 'PENDING'
  },
  {
    id: 'AP-02',
    title: '合同用印审批',
    applicant: '陈思颖',
    org: '法务合规部',
    amount: '1,280.00 万元',
    time: '2026-12-26 08:40',
    reason: '东南亚项目总包补充协议，已完成会签',
    status: 'PENDING'
  },
  {
    id: 'AP-03',
    title: '采购方式变更审批',
    applicant: '吴嘉豪',
    org: '华北采购部',
    amount: '3,960.00 万元',
    time: '2026-12-25 17:26',
    reason: '原公开招标流标后申请竞争性谈判',
    status: 'PENDING'
  },
  {
    id: 'AP-04',
    title: '整改销号审批',
    applicant: '黄志远',
    org: '华南区域公司',
    amount: '—',
    time: '2026-12-25 15:08',
    reason: '费用报销附件缺失问题已整改并提交佐证',
    status: 'PENDING'
  },
  {
    id: 'AP-05',
    title: '差旅报销审批',
    applicant: '冯晓梅',
    org: '集团办公室',
    amount: '2.86 万元',
    time: '2026-12-25 11:32',
    reason: '境外项目现场审计差旅，含机票与住宿',
    status: 'PENDING'
  },
  {
    id: 'AP-06',
    title: '审计方案审批',
    applicant: '周明',
    org: '审计部',
    amount: '—',
    time: '2026-12-24 16:20',
    reason: '2027 年一季度经济责任审计方案',
    status: 'APPROVED'
  }
]);
const approvalTab = ref<'PENDING' | 'DONE'>('PENDING');
const approvalList = computed(() =>
  approvals.value.filter(a => (approvalTab.value === 'PENDING' ? a.status === 'PENDING' : a.status !== 'PENDING'))
);
function approve(a: MobileApproval, pass: boolean): void {
  if (a.status === 'PENDING') pendingApprovalCount.value = Math.max(0, pendingApprovalCount.value - 1);
  a.status = pass ? 'APPROVED' : 'REJECTED';
  toastOk(pass ? `已同意「${a.title}」（演示态）` : `已驳回「${a.title}」（演示态）`);
}

// B 批：驳回必须填写原因（必填校验 + toast 提示），通过后走既有 approve 内存流转
const rejectModal = reactive<{ show: boolean; reason: string; target: MobileApproval | null }>({
  show: false,
  reason: '',
  target: null
});
function openReject(a: MobileApproval): void {
  rejectModal.target = a;
  rejectModal.reason = '';
  rejectModal.show = true;
}
function submitReject(): void {
  if (!rejectModal.reason.trim()) {
    toastError('请填写驳回原因（必填）');
    return;
  }
  if (rejectModal.target) approve(rejectModal.target, false);
  rejectModal.show = false;
}

// ---------------- 我的 ----------------

const menus = [
  { icon: '稿', label: '我的底稿', badge: '23' },
  { icon: '证', label: '审计证书与资质', badge: '' },
  { icon: '讯', label: '消息通知', badge: '6' },
  { icon: '缓', label: '离线缓存', badge: '128MB' },
  { icon: '置', label: '设置', badge: '' },
  { icon: '助', label: '帮助与反馈', badge: '' }
];
function onMenu(label: string): void {
  toastOk(`「${label}」为移动端预览入口，正式版对接原生能力`);
}

const TABS: Array<{ key: ScreenKey; label: string }> = [
  { key: 'cockpit', label: '驾驶舱' },
  { key: 'alert', label: '预警' },
  { key: 'todo', label: '整改' },
  { key: 'project', label: '项目' },
  { key: 'approval', label: '审批' },
  { key: 'me', label: '我的' }
];
</script>

<template>
  <AuditPage
    title="移动端审计 H5 预览"
    desc="375px 宽审计高频六屏：决策驾驶舱 / 风险预警 / 整改待办 / 审计项目 / 审批 / 我的（FE-AUDIT-114，演示数据）"
  >
    <PageAiAdvice page-key="mobile-preview" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="refreshPreview">重新加载预览</NButton>
    </template>
    <NSpin :show="loading">
      <div class="preview-layout">
        <div class="phone-col">
          <div class="screen-switch">
            <button
              v-for="s in SCREENS"
              :key="s.key"
              type="button"
              class="chip"
              :class="[activeScreen === s.key ? 'chip-active' : '']"
              @click="switchScreen(s.key)"
            >
              {{ s.label }}
            </button>
          </div>

          <div class="phone">
            <div class="p-status">
              <span class="p-time">9:41</span>
              <span class="p-status-right">5G · 信号 · 100%</span>
            </div>
            <div class="p-nav">
              <div class="p-nav-title">{{ current.title }}</div>
              <div class="p-nav-sub">DDSOFT 审计移动工作台</div>
            </div>

            <div class="p-body">
              <!-- 1 决策驾驶舱 -->
              <section v-if="activeScreen === 'cockpit'" class="screen">
                <div class="hero">
                  <div class="hero-hi">早上好，周明</div>
                  <div class="hero-date">2026年12月26日 星期六 · 审计部</div>
                  <div class="hero-badge">集团审计风险驾驶舱 · 演示数据</div>
                </div>

                <div class="kpi-grid">
                  <div v-for="k in cockpitKpis" :key="k.label" class="kpi-card">
                    <span class="kpi-label">{{ k.label }}</span>
                    <b class="kpi-value" :class="[`tone-${k.tone}`]">{{ k.value }}</b>
                    <span class="kpi-sub">{{ k.sub }}</span>
                  </div>
                </div>

                <div class="m-card">
                  <div class="m-card-head">
                    <b>近 7 日预警趋势</b>
                    <span class="m-card-extra">单位：条</span>
                  </div>
                  <div class="chart">
                    <div v-for="b in trendBars" :key="b.day" class="bar-col">
                      <div class="bar-track"><div class="bar-fill" :style="{ height: `${b.value}%` }" /></div>
                      <span class="bar-label">{{ b.day }}</span>
                    </div>
                  </div>
                </div>

                <div class="quick-grid">
                  <button type="button" class="quick-item" @click="switchScreen('alert')">
                    <b>风险预警</b>
                    <span>24 条</span>
                  </button>
                  <button type="button" class="quick-item" @click="switchScreen('todo')">
                    <b>整改待办</b>
                    <span>36 项</span>
                  </button>
                  <button type="button" class="quick-item" @click="switchScreen('project')">
                    <b>审计项目</b>
                    <span>12 个</span>
                  </button>
                  <button type="button" class="quick-item" @click="switchScreen('approval')">
                    <b>移动审批</b>
                    <span>5 待办</span>
                  </button>
                </div>

                <div class="m-card">
                  <div class="m-card-head">
                    <b>重大风险 TOP3</b>
                    <span class="m-card-extra">风险台账</span>
                  </div>
                  <div v-for="r in topRisks" :key="r.id" class="risk-row">
                    <div class="risk-main">
                      <span class="risk-name">{{ r.name }}</span>
                      <span class="risk-sub">{{ r.org }} · 敞口 {{ r.exposureWan.toLocaleString() }} 万元</span>
                    </div>
                    <LightTag tone="red" text="重大" />
                  </div>
                </div>
              </section>

              <!-- 2 风险预警 -->
              <section v-else-if="activeScreen === 'alert'" class="screen">
                <div class="filter-chips">
                  <button
                    v-for="t in alertTabs"
                    :key="t.key"
                    type="button"
                    class="chip"
                    :class="[alertFilter === t.key ? 'chip-active' : '']"
                    @click="alertFilter = t.key"
                  >
                    {{ t.label }}
                  </button>
                </div>
                <div v-if="alertList.length" class="alert-list">
                  <div v-for="a in alertList" :key="a.id" class="alert-card">
                    <div class="alert-head">
                      <span class="alert-title">{{ a.indicatorName }}</span>
                      <LightTag :tone="SEV_TONE[a.severity]" :text="SEV_TEXT[a.severity]" />
                    </div>
                    <div class="alert-org">{{ a.org }} · {{ a.period }} · {{ a.id }}</div>
                    <div class="alert-values">
                      <span>
                        当期
                        <b class="num">{{ a.currentValue }}</b>
                      </span>
                      <span>
                        基线
                        <b class="num">{{ a.baselineValue }}</b>
                      </span>
                      <span class="alert-change" :class="[Math.abs(a.changePct) >= 20 ? 'change-strong' : '']">
                        {{ a.changePct > 0 ? '+' : '' }}{{ a.changePct }}{{ a.unit === 'pct' ? ' pct' : '%' }}
                      </span>
                    </div>
                    <div class="alert-foot">
                      <NTag size="small" :bordered="false" type="info">
                        {{ a.reasonCategory ? REASON_CATEGORY_META[a.reasonCategory] : '待归因' }}
                      </NTag>
                      <span class="alert-time">{{ a.detectedAt.slice(5, 16) }}</span>
                    </div>
                  </div>
                </div>
                <NEmpty v-else description="该级别暂无预警" size="small" class="m-empty" />
              </section>

              <!-- 3 整改待办 -->
              <section v-else-if="activeScreen === 'todo'" class="screen">
                <div class="progress-card">
                  <div class="pc-row">
                    <span>年度内控缺陷整改完成率</span>
                    <b class="num">88.6%</b>
                  </div>
                  <div class="p-track"><div class="p-fill" style="width: 88.6%" /></div>
                  <div class="pc-sub">共 142 项 · 已闭环 126 · 逾期 3 · 临期 8</div>
                </div>
                <div class="filter-chips">
                  <button
                    v-for="t in todoTabs"
                    :key="t.key"
                    type="button"
                    class="chip"
                    :class="[todoFilter === t.key ? 'chip-active' : '']"
                    @click="todoFilter = t.key"
                  >
                    {{ t.label }}
                  </button>
                </div>
                <div v-if="todoList.length" class="todo-list">
                  <div v-for="t in todoList" :key="t.id" class="todo-card">
                    <div class="todo-head">
                      <span class="todo-title">{{ t.title }}</span>
                      <LightTag :tone="TODO_STATUS_TONE[t.status]" :text="TODO_STATUS_TEXT[t.status]" />
                    </div>
                    <div class="todo-sub">{{ t.taskNo }} · {{ t.org }} · {{ t.owner }}</div>
                    <div class="todo-progress">
                      <div class="p-track">
                        <div
                          class="p-fill"
                          :class="[t.status === 'OVERDUE' ? 'p-danger' : '']"
                          :style="{ width: `${t.progress}%` }"
                        />
                      </div>
                      <span class="num">{{ t.progress }}%</span>
                    </div>
                    <div class="todo-foot">
                      <span class="todo-deadline">时限 {{ t.deadline }} · 催办 {{ t.urgeCount }} 次</span>
                      <GapBConfirmButton
                        size="tiny"
                        type="warning"
                        text="催办"
                        title="确认向该责任人发送催办提醒？仅作用于当前页面内存态，刷新复位。"
                        @confirm="urge(t)"
                      />
                    </div>
                  </div>
                </div>
                <NEmpty v-else description="该状态下暂无督办事项" size="small" class="m-empty" />
              </section>

              <!-- 4 审计项目 -->
              <section v-else-if="activeScreen === 'project'" class="screen">
                <NInput
                  v-model:value="projectKeyword"
                  size="small"
                  placeholder="搜索项目编号 / 名称 / 组长"
                  clearable
                  class="m-search"
                />
                <div v-if="projectList.length" class="project-list">
                  <div v-for="p in projectList" :key="p.id" class="project-card">
                    <div class="project-head">
                      <span class="project-name">{{ p.name }}</span>
                      <NTag size="small" :bordered="false" type="success">{{ p.stage }}</NTag>
                    </div>
                    <div class="project-sub">
                      {{ p.code }} · {{ p.period }} · 组长 {{ p.leader }} · {{ p.members }} 人
                    </div>
                    <div class="todo-progress">
                      <div class="p-track"><div class="p-fill" :style="{ width: `${p.progress}%` }" /></div>
                      <span class="num">{{ p.progress }}%</span>
                    </div>
                    <div class="project-milestone">下一里程碑：{{ p.nextMilestone }}</div>
                  </div>
                </div>
                <NEmpty v-else description="未找到匹配的审计项目" size="small" class="m-empty" />
              </section>

              <!-- 5 审批 -->
              <section v-else-if="activeScreen === 'approval'" class="screen">
                <div class="filter-chips">
                  <button
                    type="button"
                    class="chip"
                    :class="[approvalTab === 'PENDING' ? 'chip-active' : '']"
                    @click="approvalTab = 'PENDING'"
                  >
                    待审批（{{ approvals.filter(a => a.status === 'PENDING').length }}）
                  </button>
                  <button
                    type="button"
                    class="chip"
                    :class="[approvalTab === 'DONE' ? 'chip-active' : '']"
                    @click="approvalTab = 'DONE'"
                  >
                    已办
                  </button>
                </div>
                <div v-if="approvalList.length" class="approval-list">
                  <div v-for="a in approvalList" :key="a.id" class="approval-card">
                    <div class="approval-head">
                      <span class="approval-title">{{ a.title }}</span>
                      <NTag
                        size="small"
                        :bordered="false"
                        :type="a.status === 'PENDING' ? 'warning' : a.status === 'APPROVED' ? 'success' : 'error'"
                      >
                        {{ a.status === 'PENDING' ? '待审批' : a.status === 'APPROVED' ? '已同意' : '已驳回' }}
                      </NTag>
                    </div>
                    <div class="approval-amount">{{ a.amount }}</div>
                    <div class="approval-sub">{{ a.applicant }} · {{ a.org }} · {{ a.time }}</div>
                    <div class="approval-reason">{{ a.reason }}</div>
                    <div v-if="a.status === 'PENDING'" class="approval-ops">
                      <NButton size="small" type="error" secondary @click="openReject(a)">驳回</NButton>
                      <GapBConfirmButton
                        size="small"
                        type="primary"
                        text="同意"
                        :title="`确认同意「${a.title}」？同意后该单据进入已办，仅演示内存态，刷新复位。`"
                        @confirm="approve(a, true)"
                      />
                    </div>
                  </div>
                </div>
                <NEmpty v-else description="暂无审批单据" size="small" class="m-empty" />
              </section>

              <!-- 6 我的 -->
              <section v-else class="screen">
                <div class="me-header">
                  <div class="me-avatar">周</div>
                  <div class="me-info">
                    <div class="me-name">周明</div>
                    <div class="me-role">审计部 · 高级审计经理 · 注册会计师</div>
                    <div class="me-org">集团审计部整改与质量处</div>
                  </div>
                </div>
                <div class="me-stats">
                  <div class="me-stat">
                    <b class="num">12</b>
                    <span>我的项目</span>
                  </div>
                  <div class="me-stat">
                    <b class="num">8</b>
                    <span>待办</span>
                  </div>
                  <div class="me-stat">
                    <b class="num">46</b>
                    <span>本年完成</span>
                  </div>
                </div>
                <div class="m-card me-menu-card">
                  <button v-for="m in menus" :key="m.label" type="button" class="me-menu" @click="onMenu(m.label)">
                    <span class="me-menu-icon">{{ m.icon }}</span>
                    <span class="me-menu-label">{{ m.label }}</span>
                    <span v-if="m.badge" class="me-menu-badge">{{ m.badge }}</span>
                    <span class="me-menu-arrow">›</span>
                  </button>
                </div>
                <div class="me-version">DDSOFT 审计移动版 v4.4.2（演示预览）</div>
              </section>
            </div>

            <div class="p-tabbar">
              <button
                v-for="t in TABS"
                :key="t.key"
                type="button"
                class="tab-item"
                :class="[activeScreen === t.key ? 'tab-active' : '']"
                @click="switchScreen(t.key)"
              >
                {{ t.label }}
              </button>
            </div>
          </div>
        </div>

        <aside class="side-col">
          <PanelCard :title="`${current.title} · 预览说明`" extra="375px 宽 · FE-AUDIT-114">
            <p class="side-desc">{{ current.desc }}</p>
            <div class="side-points">
              <div v-for="p in current.points" :key="p" class="side-point">
                <span class="dot" />
                <span>{{ p }}</span>
              </div>
            </div>
          </PanelCard>
          <PanelCard title="数据与接线说明">
            <div class="side-note">
              <p>
                1. 页面复用
                <span class="mono">demo/ext/fe-audit-107-114.ts</span>
                演示数据，与风险台账、督查督办、异动纠偏同源。
              </p>
              <p>2. 审批同意/驳回、催办、筛选均为页面内存交互，不调用后端、不写库。</p>
              <p>
                3. 正式移动端建议独立 H5 路由（如
                <span class="mono">/audit/mobile/preview</span>
                ）或接入企业移动门户，复用同一审计 API 与权限体系。
              </p>
              <p>4. 本预览仅承载六屏视觉与信息结构，未引入新依赖，未修改路由与菜单。</p>
            </div>
          </PanelCard>
        </aside>
      </div>
    </NSpin>

    <!-- B 批：驳回原因必填弹窗（校验通过后执行既有驳回逻辑） -->
    <NModal v-model:show="rejectModal.show" preset="card" title="驳回审批" style="width: 420px">
      <div class="gapb-reject-form">
        <label>
          驳回原因
          <i>*</i>
        </label>
        <NInput
          v-model:value="rejectModal.reason"
          type="textarea"
          :rows="3"
          placeholder="请填写驳回原因，将随审批结果留痕（演示内存态）"
        />
      </div>
      <template #footer>
        <div class="gapb-reject-foot">
          <NButton size="small" @click="rejectModal.show = false">取消</NButton>
          <NButton size="small" type="error" @click="submitReject">确认驳回</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.preview-layout {
  display: grid;
  grid-template-columns: 375px minmax(0, 1fr);
  gap: 24px;
  /* 20261227-chenweihua：分栏同高，stretch 让右侧列撑满行高 */
  align-items: stretch;
}
.phone-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.screen-switch {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chip {
  padding: 4px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text-2);
  font-size: 12px;
  line-height: 20px;
  cursor: pointer;
}
.chip-active {
  border-color: var(--pv-primary);
  background: var(--pv-primary);
  color: #ffffff;
}
.phone {
  width: 375px;
  max-width: 100%;
  box-sizing: border-box;
  border: 8px solid #1f2937;
  border-radius: 32px;
  background: var(--pv-fill);
  overflow: hidden;
  box-shadow: 0 2px 8px rgb(15 23 42 / 0.12);
}
.p-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 16px 4px;
  background: var(--pv-surface);
  font-size: 11px;
  color: var(--pv-text);
}
.p-time {
  font-weight: 600;
}
.p-status-right {
  color: var(--pv-muted);
}
.p-nav {
  padding: 8px 16px 12px;
  background: var(--pv-surface);
  border-bottom: 1px solid var(--pv-border-soft);
}
.p-nav-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.4;
}
.p-nav-sub {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.p-body {
  height: 640px;
  overflow-y: auto;
  background: var(--pv-fill);
}
.screen {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
}
.p-tabbar {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  border-top: 1px solid var(--pv-border-soft);
  background: var(--pv-surface);
}
.tab-item {
  padding: 8px 0;
  border: 0;
  background: transparent;
  font-size: 11px;
  color: var(--pv-muted);
  cursor: pointer;
}
.tab-active {
  color: var(--pv-primary);
  font-weight: 600;
}
.hero {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
  border-radius: 12px;
  background: linear-gradient(135deg, var(--pv-primary), rgb(var(--info-color)));
  color: #ffffff;
}
.hero-hi {
  font-size: 18px;
  font-weight: 600;
}
.hero-date {
  font-size: 12px;
  opacity: 0.88;
}
.hero-badge {
  align-self: flex-start;
  margin-top: 8px;
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(255 255 255 / 0.18);
  font-size: 11px;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px;
  border-radius: 12px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
}
.kpi-label {
  font-size: 11px;
  color: var(--pv-muted);
}
.kpi-value {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
}
.tone-danger {
  color: rgb(var(--error-color));
}
.tone-warn {
  color: rgb(var(--warning-color));
}
.tone-info {
  color: rgb(var(--info-color));
}
.tone-good {
  color: rgb(var(--success-color));
}
.kpi-sub {
  font-size: 11px;
  color: var(--pv-muted);
}
.m-card {
  padding: 12px;
  border-radius: 12px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.m-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.m-card-head b {
  font-size: 13px;
  color: var(--pv-text);
}
.m-card-extra {
  font-size: 11px;
  color: var(--pv-muted);
}
.chart {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  height: 120px;
}
.bar-col {
  flex: 1 1 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  height: 100%;
}
.bar-track {
  flex: 1 1 auto;
  width: 100%;
  display: flex;
  align-items: flex-end;
}
.bar-fill {
  width: 100%;
  border-radius: 4px 4px 0 0;
  background: var(--pv-primary);
  min-height: 4px;
}
.bar-label {
  font-size: 11px;
  color: var(--pv-muted);
}
.quick-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.quick-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px 4px;
  border: 1px solid var(--pv-border-soft);
  border-radius: 12px;
  background: var(--pv-surface);
  cursor: pointer;
}
.quick-item b {
  font-size: 12px;
  color: var(--pv-text);
}
.quick-item span {
  font-size: 11px;
  color: var(--pv-muted);
}
.risk-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.risk-row:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.risk-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.risk-name {
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.5;
}
.risk-sub {
  font-size: 11px;
  color: var(--pv-muted);
}
.filter-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.alert-list,
.todo-list,
.project-list,
.approval-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.alert-card,
.todo-card,
.project-card,
.approval-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 12px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
}
.alert-head,
.todo-head,
.project-head,
.approval-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.alert-title,
.todo-title,
.project-name,
.approval-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.5;
}
.alert-org,
.todo-sub,
.project-sub,
.approval-sub {
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
.alert-values {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.alert-values b {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.alert-change {
  margin-left: auto;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.change-strong {
  color: rgb(var(--error-color));
}
.alert-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.alert-time {
  font-size: 11px;
  color: var(--pv-muted);
}
.m-empty {
  padding: 24px 0;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 12px;
}
.progress-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  border-radius: 12px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
}
.pc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--pv-text-2);
}
.pc-row b {
  font-size: 18px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.pc-sub {
  font-size: 11px;
  color: var(--pv-muted);
}
.p-track {
  flex: 1 1 auto;
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  overflow: hidden;
}
.p-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.p-fill.p-danger {
  background: rgb(var(--error-color));
}
.todo-progress {
  display: flex;
  align-items: center;
  gap: 8px;
}
.todo-progress span {
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.todo-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.todo-deadline {
  font-size: 11px;
  color: var(--pv-muted);
}
.m-search {
  width: 100%;
}
.project-milestone {
  font-size: 11px;
  color: var(--pv-text-2);
  padding-top: 8px;
  border-top: 1px solid var(--pv-border-soft);
}
.approval-amount {
  font-size: 20px;
  font-weight: 600;
  color: rgb(var(--error-color));
  font-variant-numeric: tabular-nums;
}
.approval-reason {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.approval-ops {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--pv-border-soft);
}
.me-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  border-radius: 12px;
  background: linear-gradient(135deg, var(--pv-primary), rgb(var(--info-color)));
  color: #ffffff;
}
.me-avatar {
  flex: 0 0 auto;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(255 255 255 / 0.2);
  font-size: 20px;
  font-weight: 600;
}
.me-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.me-name {
  font-size: 18px;
  font-weight: 600;
}
.me-role,
.me-org {
  font-size: 11px;
  opacity: 0.9;
}
.me-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.me-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 12px 4px;
  border-radius: 12px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
}
.me-stat b {
  font-size: 20px;
  color: var(--pv-text);
}
.me-stat span {
  font-size: 11px;
  color: var(--pv-muted);
}
.me-menu-card {
  padding: 0 12px;
}
.me-menu {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 0;
  border: 0;
  border-bottom: 1px solid var(--pv-border-soft);
  background: transparent;
  cursor: pointer;
  text-align: left;
}
.me-menu:last-child {
  border-bottom: 0;
}
.me-menu-icon {
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--pv-fill);
  color: var(--pv-primary);
  font-size: 13px;
  font-weight: 600;
}
.me-menu-label {
  flex: 1 1 auto;
  font-size: 13px;
  color: var(--pv-text);
}
.me-menu-badge {
  font-size: 11px;
  color: var(--pv-muted);
}
.me-menu-arrow {
  font-size: 16px;
  color: var(--pv-faint);
}
.me-version {
  text-align: center;
  font-size: 11px;
  color: var(--pv-muted);
  padding: 4px 0 8px;
}
.side-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.side-col > .pc {
  flex: 1 1 0;
}
.side-desc {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.side-points {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.side-point {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.dot {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  margin-top: 6px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.side-note p {
  margin: 0 0 8px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.side-note p:last-child {
  margin-bottom: 0;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
@media (max-width: 1100px) {
  .preview-layout {
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
  }
  .side-col {
    width: 100%;
  }
}
.gapb-reject-form {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.gapb-reject-form i {
  margin-left: 2px;
  font-style: normal;
  color: var(--pv-error);
}
.gapb-reject-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
