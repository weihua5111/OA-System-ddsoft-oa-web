<script setup lang="ts">
// FE-AUDIT-110：指标展示治理 / 屏蔽配置。
// 按指标配置展示名称、屏蔽级别（不屏蔽 / 部分脱敏 / 完全屏蔽 / 仅汇总）、可见角色与组织范围、
// 屏蔽开关、审批人与生效状态；支持新增治理规则（演示内存态）。
import { computed, defineOptions, h, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSwitch,
  NTag,
  NTimeline,
  NTimelineItem
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { toastError, toastOk } from '../feedback';
import {
  DISPLAY_RULES,
  type DisplayRule,
  type GovStatus,
  INDICATOR_CONFIGS,
  type MaskLevel
} from '../demo/ext/fe-audit-107-114';

defineOptions({ name: 'AuditPlatformDisplayGovernance' });

const rows = ref<DisplayRule[]>(DISPLAY_RULES.map(r => ({ ...r })));

const query = reactive({
  keyword: '',
  maskLevel: null as MaskLevel | null,
  status: null as GovStatus | null,
  hidden: null as 'true' | 'false' | null
});
const applied = reactive({
  keyword: '',
  maskLevel: null as MaskLevel | null,
  status: null as GovStatus | null,
  hidden: null as 'true' | 'false' | null
});

const MASK_META: Record<MaskLevel, { text: string; tone: 'green' | 'yellow' | 'red' | 'info' }> = {
  NONE: { text: '不屏蔽', tone: 'green' },
  PARTIAL: { text: '部分脱敏', tone: 'yellow' },
  FULL: { text: '完全屏蔽', tone: 'red' },
  AGG: { text: '仅汇总', tone: 'info' }
};
const STATUS_META: Record<GovStatus, { text: string; type: 'success' | 'warning' | 'default' | 'error' }> = {
  ACTIVE: { text: '生效中', type: 'success' },
  PENDING: { text: '待审批', type: 'warning' },
  EXPIRED: { text: '已过期', type: 'default' },
  REJECTED: { text: '已驳回', type: 'error' }
};

const OPERATOR = '当前用户（演示态）';
const MASK_OPTIONS = (Object.keys(MASK_META) as MaskLevel[]).map(k => ({ label: MASK_META[k].text, value: k }));
const STATUS_OPTIONS = (Object.keys(STATUS_META) as GovStatus[]).map(k => ({ label: STATUS_META[k].text, value: k }));
const HIDDEN_OPTIONS = [
  { label: '已屏蔽', value: 'true' },
  { label: '未屏蔽', value: 'false' }
];

function search(): void {
  applied.keyword = query.keyword;
  applied.maskLevel = query.maskLevel;
  applied.status = query.status;
  applied.hidden = query.hidden;
}
function reset(): void {
  query.keyword = '';
  query.maskLevel = null;
  query.status = null;
  query.hidden = null;
  search();
}

const filtered = computed(() => {
  const kw = applied.keyword.trim().toLowerCase();
  return rows.value.filter(r => {
    if (applied.maskLevel && r.maskLevel !== applied.maskLevel) return false;
    if (applied.status && r.status !== applied.status) return false;
    if (applied.hidden !== null && r.hidden !== (applied.hidden === 'true')) return false;
    if (
      kw &&
      !`${r.indicatorCode} ${r.indicatorName} ${r.displayName} ${r.roles} ${r.orgs} ${r.reason}`
        .toLowerCase()
        .includes(kw)
    )
      return false;
    return true;
  });
});

const stats = computed(() => ({
  total: rows.value.length,
  hidden: rows.value.filter(r => r.hidden).length,
  masked: rows.value.filter(r => r.maskLevel === 'PARTIAL' || r.maskLevel === 'AGG').length,
  active: rows.value.filter(r => r.status === 'ACTIVE').length,
  pending: rows.value.filter(r => r.status === 'PENDING').length,
  rejected: rows.value.filter(r => r.status === 'REJECTED').length
}));

// ---------------- 操作 / 审批轨迹（演示会话内存留痕） ----------------

interface RuleTrace {
  time: string;
  title: string;
  desc: string;
  operator: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'default';
}
const traceMap = reactive<Record<string, RuleTrace[]>>({});

function traceOf(id: string): RuleTrace[] {
  if (!traceMap[id]) {
    const row = rows.value.find(r => r.id === id);
    traceMap[id] = [
      {
        time: `${row?.effectiveFrom || '-'} 09:00`,
        title: '治理规则登记',
        desc: `屏蔽级别 ${row ? MASK_META[row.maskLevel].text : '-'}；可见范围：${row?.visibleScope || '-'}；审批人：${row?.approver || '待指定'}。`,
        operator: row?.approver || '治理管理员（演示）',
        type: 'default'
      }
    ];
  }
  return traceMap[id];
}

function toggleHidden(row: DisplayRule, value: boolean): void {
  row.hidden = value;
  if (value && row.maskLevel === 'NONE') row.maskLevel = 'FULL';
  if (!value && row.maskLevel === 'FULL') row.maskLevel = 'NONE';
  traceMap[row.id]?.unshift({
    time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    title: value ? '看板屏蔽开关打开' : '看板屏蔽开关关闭',
    desc: value
      ? `指标「${row.displayName}」已在看板与移动端屏蔽${row.maskLevel === 'FULL' ? '，屏蔽级别同步为完全屏蔽' : ''}。`
      : `指标「${row.displayName}」已恢复展示${row.maskLevel === 'NONE' ? '，屏蔽级别同步为不屏蔽' : ''}。`,
    operator: OPERATOR,
    type: value ? 'warning' : 'success'
  });
  toastOk(value ? `指标「${row.displayName}」已在看板与移动端屏蔽并留痕` : `指标「${row.displayName}」已恢复展示并留痕`);
}

// ---------------- 新增规则抽屉 ----------------

const drawer = reactive({
  show: false,
  saving: false,
  form: {
    indicatorCode: null as string | null,
    displayName: '',
    maskLevel: 'PARTIAL' as MaskLevel,
    visibleScope: '按角色',
    roles: '',
    orgs: '',
    reason: '',
    approver: '',
    effectiveFrom: dayjs().format('YYYY-MM-DD')
  }
});

const indicatorOptions = INDICATOR_CONFIGS.map(i => ({ label: `${i.code} · ${i.name}`, value: i.code }));
const SCOPE_OPTIONS = ['集团全部', '按角色', '按组织', '仅汇总'].map(s => ({ label: s, value: s }));

function openCreate(): void {
  drawer.form = {
    indicatorCode: null,
    displayName: '',
    maskLevel: 'PARTIAL',
    visibleScope: '按角色',
    roles: '',
    orgs: '',
    reason: '',
    approver: '',
    effectiveFrom: dayjs().format('YYYY-MM-DD')
  };
  drawer.show = true;
}

function onPickIndicator(code: string | null): void {
  const hit = INDICATOR_CONFIGS.find(i => i.code === code);
  if (hit) drawer.form.displayName = hit.name;
}

function submit(): void {
  if (!drawer.form.indicatorCode) {
    toastError('请选择指标');
    return;
  }
  if (!drawer.form.displayName.trim()) {
    toastError('请填写展示名称');
    return;
  }
  if (!drawer.form.effectiveFrom || !dayjs(drawer.form.effectiveFrom).isValid()) {
    toastError('请选择有效的生效日期');
    return;
  }
  if (drawer.form.visibleScope === '按角色' && !drawer.form.roles.trim()) {
    toastError('可见范围为「按角色」时必须填写可见角色');
    return;
  }
  if (drawer.form.visibleScope === '按组织' && !drawer.form.orgs.trim()) {
    toastError('可见范围为「按组织」时必须填写授权组织');
    return;
  }
  if (!drawer.form.reason.trim()) {
    toastError('请填写治理原因与依据');
    return;
  }
  if (!drawer.form.approver.trim()) {
    toastError('请指定审批人');
    return;
  }
  drawer.saving = true;
  window.setTimeout(() => {
    const hit = INDICATOR_CONFIGS.find(i => i.code === drawer.form.indicatorCode);
    const newId = `DG-NEW-${Date.now()}`;
    rows.value.unshift({
      id: newId,
      indicatorCode: drawer.form.indicatorCode as string,
      indicatorName: hit?.name || '',
      displayName: drawer.form.displayName.trim(),
      maskLevel: drawer.form.maskLevel,
      visibleScope: drawer.form.visibleScope,
      roles: drawer.form.roles.trim() || '待配置角色',
      orgs: drawer.form.orgs.trim() || '待配置组织',
      hidden: drawer.form.maskLevel === 'FULL',
      reason: drawer.form.reason.trim(),
      approver: drawer.form.approver.trim(),
      effectiveFrom: drawer.form.effectiveFrom,
      status: 'PENDING'
    });
    traceMap[newId] = [
      {
        time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
        title: '治理规则提交审批',
        desc: `提交人：${OPERATOR}；审批人：${drawer.form.approver.trim()}；生效日期：${drawer.form.effectiveFrom}。`,
        operator: OPERATOR,
        type: 'warning'
      }
    ];
    drawer.saving = false;
    drawer.show = false;
    toastOk('治理规则已提交审批，可在清单中执行审批并查看轨迹');
  }, 300);
}

// ---------------- 审批 / 轨迹抽屉 ----------------

const approval = reactive({
  show: false,
  saving: false,
  item: null as DisplayRule | null,
  decision: 'APPROVE' as 'APPROVE' | 'REJECT',
  opinion: ''
});

function openApproval(row: DisplayRule): void {
  approval.item = row;
  approval.decision = 'APPROVE';
  approval.opinion = '';
  approval.show = true;
}

function submitApproval(): void {
  if (!approval.item) return;
  if (approval.decision === 'REJECT' && !approval.opinion.trim()) {
    toastError('驳回时必须填写审批意见');
    return;
  }
  const item = approval.item;
  const from = item.status;
  approval.saving = true;
  window.setTimeout(() => {
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    if (approval.decision === 'APPROVE') {
      item.status = 'ACTIVE';
      item.hidden = item.maskLevel === 'FULL';
      traceMap[item.id]?.unshift({
        time: now,
        title: `审批通过：${STATUS_META[from].text} → 生效中`,
        desc: `审批人（指定）：${item.approver}；审批意见：${approval.opinion.trim() || '同意，按规则生效。'}`,
        operator: OPERATOR,
        type: 'success'
      });
      toastOk(`规则「${item.displayName}」已审批通过并生效`);
    } else {
      item.status = 'REJECTED';
      traceMap[item.id]?.unshift({
        time: now,
        title: `审批驳回：${STATUS_META[from].text} → 已驳回`,
        desc: `审批人（指定）：${item.approver}；驳回意见：${approval.opinion.trim()}`,
        operator: OPERATOR,
        type: 'error'
      });
      toastOk(`规则「${item.displayName}」已驳回并留痕`);
    }
    approval.saving = false;
    approval.show = false;
  }, 300);
}

const columns = [
  {
    title: '指标',
    key: 'indicatorName',
    minWidth: 200,
    render: (r: DisplayRule) =>
      h('div', { class: 'cell-stack' }, [
        h('span', { class: 'cell-main' }, r.indicatorName),
        h('span', { class: 'mono' }, r.indicatorCode)
      ])
  },
  { title: '展示名称', key: 'displayName', minWidth: 170, ellipsis: { tooltip: true } },
  {
    title: '屏蔽级别',
    key: 'maskLevel',
    width: 100,
    render: (r: DisplayRule) => h(LightTag, { tone: MASK_META[r.maskLevel].tone, text: MASK_META[r.maskLevel].text })
  },
  { title: '可见范围', key: 'visibleScope', width: 90 },
  { title: '可见角色', key: 'roles', minWidth: 170, ellipsis: { tooltip: true } },
  { title: '授权组织', key: 'orgs', minWidth: 170, ellipsis: { tooltip: true } },
  {
    title: '看板屏蔽',
    key: 'hidden',
    width: 96,
    render: (r: DisplayRule) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => toggleHidden(r, !r.hidden) },
        {
          trigger: () => h(NSwitch, { size: 'small', value: r.hidden }),
          default: () =>
            r.hidden
              ? `确认恢复指标「${r.displayName}」的看板展示？`
              : `确认屏蔽指标「${r.displayName}」？屏蔽后看板与移动端将不可见。`
        }
      )
  },
  { title: '治理原因', key: 'reason', minWidth: 220, ellipsis: { tooltip: true } },
  {
    title: '审批 / 生效',
    key: 'approver',
    width: 150,
    render: (r: DisplayRule) =>
      h('div', { class: 'cell-stack' }, [
        h('span', { class: 'cell-main' }, r.approver),
        h('span', { class: 'cell-sub num' }, r.effectiveFrom)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: DisplayRule) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_META[r.status].type }, () => STATUS_META[r.status].text)
  },
  {
    title: '操作',
    key: 'ops',
    width: 96,
    fixed: 'right' as const,
    render: (r: DisplayRule) =>
      h(
        NButton,
        { text: true, type: 'primary', size: 'tiny', onClick: () => openApproval(r) },
        () => (r.status === 'PENDING' ? '审批' : '轨迹')
      )
  }
];
</script>

<template>
  <AuditPage
    title="指标展示治理"
    desc="统一管理指标在驾驶舱、看板与移动端的展示名称、脱敏/屏蔽级别、角色与组织可见范围，屏蔽操作留痕并走审批（FE-AUDIT-110）"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="指标 / 展示名 / 角色 / 原因"
          clearable
          class="w-240"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.maskLevel"
          size="small"
          placeholder="屏蔽级别"
          clearable
          :options="MASK_OPTIONS"
          class="w-130"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          class="w-120"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.hidden"
          size="small"
          placeholder="屏蔽开关"
          clearable
          :options="HIDDEN_OPTIONS"
          class="w-120"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </div>
      <NButton size="small" type="primary" @click="openCreate">新增屏蔽规则</NButton>
    </template>

    <section class="stat-grid">
      <div class="stat">
        <span class="stat-k">治理规则</span>
        <b class="stat-v">{{ stats.total }}</b>
        <span class="stat-s">覆盖核心经营与风险指标</span>
      </div>
      <div class="stat">
        <span class="stat-k">已屏蔽</span>
        <b class="stat-v danger">{{ stats.hidden }}</b>
        <span class="stat-s">看板与移动端不可见</span>
      </div>
      <div class="stat">
        <span class="stat-k">脱敏 / 汇总</span>
        <b class="stat-v warn">{{ stats.masked }}</b>
        <span class="stat-s">部分脱敏或仅汇总</span>
      </div>
      <div class="stat">
        <span class="stat-k">生效中</span>
        <b class="stat-v good">{{ stats.active }}</b>
        <span class="stat-s">审批通过并执行</span>
      </div>
      <div class="stat">
        <span class="stat-k">待审批</span>
        <b class="stat-v info">{{ stats.pending }}</b>
        <span class="stat-s">新增/变更规则</span>
      </div>
      <div class="stat">
        <span class="stat-k">已驳回</span>
        <b class="stat-v danger">{{ stats.rejected }}</b>
        <span class="stat-s">审批未通过规则</span>
      </div>
    </section>

    <PanelCard title="展示治理规则" extra="屏蔽与脱敏规则在指标语义层统一生效，前端不单独硬编码">
      <NDataTable
        class="dt"
        :columns="columns"
        :data="filtered"
        :bordered="false"
        size="small"
        :pagination="false"
        :scroll-x="1830"
        :row-key="(r: DisplayRule) => r.id"
      >
        <template #empty>
          <NEmpty description="暂无符合条件的展示治理规则" size="small" />
        </template>
      </NDataTable>
    </PanelCard>

    <NDrawer v-model:show="drawer.show" :width="620" placement="right">
      <NDrawerContent title="新增指标展示治理规则" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              选择指标
              <i>*</i>
            </label>
            <NSelect
              v-model:value="drawer.form.indicatorCode"
              size="small"
              filterable
              placeholder="按编号 / 名称检索指标"
              :options="indicatorOptions"
              @update:value="onPickIndicator"
            />
          </div>
          <div class="f-row">
            <label>
              展示名称
              <i>*</i>
            </label>
            <NInput v-model:value="drawer.form.displayName" size="small" placeholder="前端展示名称" />
          </div>
          <div class="f-row">
            <label>屏蔽级别</label>
            <NSelect v-model:value="drawer.form.maskLevel" size="small" :options="MASK_OPTIONS" />
          </div>
          <div class="f-row">
            <label>可见范围</label>
            <NSelect v-model:value="drawer.form.visibleScope" size="small" :options="SCOPE_OPTIONS" />
          </div>
          <div class="f-row">
            <label>
              生效日期
              <i>*</i>
            </label>
            <NDatePicker
              v-model:formatted-value="drawer.form.effectiveFrom"
              type="date"
              size="small"
              value-format="yyyy-MM-dd"
              clearable
              style="width: 100%"
            />
          </div>
          <div class="f-row span2">
            <label>
              可见角色
              <i v-if="drawer.form.visibleScope === '按角色'">*</i>
            </label>
            <NInput v-model:value="drawer.form.roles" size="small" placeholder="如 集团领导 / 财务条线 / 审计（按角色授权时必填）" />
          </div>
          <div class="f-row span2">
            <label>
              授权组织
              <i v-if="drawer.form.visibleScope === '按组织'">*</i>
            </label>
            <NInput v-model:value="drawer.form.orgs" size="small" placeholder="如 集团本部及二级单位财务负责人（按组织授权时必填）" />
          </div>
          <div class="f-row span2">
            <label>
              治理原因
              <i>*</i>
            </label>
            <NInput
              v-model:value="drawer.form.reason"
              type="textarea"
              size="small"
              :rows="3"
              placeholder="说明敏感依据、合规要求与脱敏口径"
            />
          </div>
          <div class="f-row span2">
            <label>
              审批人
              <i>*</i>
            </label>
            <NInput v-model:value="drawer.form.approver" size="small" placeholder="如 总会计师 / 首席风险官" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="drawer.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="drawer.saving" @click="submit">提交审批</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 审批 / 轨迹抽屉 -->
    <NDrawer v-model:show="approval.show" :width="560" placement="right">
      <NDrawerContent v-if="approval.item" :title="`规则审批 · ${approval.item.id}`" closable>
        <div class="d-head">
          <div class="d-name">{{ approval.item.displayName }}（{{ approval.item.indicatorCode }}）</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="STATUS_META[approval.item.status].type">
              {{ STATUS_META[approval.item.status].text }}
            </NTag>
            <LightTag :tone="MASK_META[approval.item.maskLevel].tone" :text="MASK_META[approval.item.maskLevel].text" />
            <span class="num">生效日期 {{ approval.item.effectiveFrom }}</span>
          </div>
        </div>
        <div class="d-info">
          <div><label>指标名称</label><span>{{ approval.item.indicatorName }}</span></div>
          <div><label>可见范围</label><span>{{ approval.item.visibleScope }} · {{ approval.item.roles }} · {{ approval.item.orgs }}</span></div>
          <div><label>治理原因</label><span>{{ approval.item.reason }}</span></div>
          <div><label>指定审批人</label><span>{{ approval.item.approver }}</span></div>
        </div>

        <template v-if="approval.item.status === 'PENDING'">
          <div class="f-row span2">
            <label>审批结论</label>
            <NRadioGroup v-model:value="approval.decision" size="small">
              <NRadioButton value="APPROVE">审批通过</NRadioButton>
              <NRadioButton value="REJECT">驳回</NRadioButton>
            </NRadioGroup>
          </div>
          <div class="f-row span2">
            <label>
              审批意见
              <i v-if="approval.decision === 'REJECT'">*</i>
            </label>
            <NInput
              v-model:value="approval.opinion"
              type="textarea"
              size="small"
              :rows="3"
              :placeholder="approval.decision === 'REJECT' ? '驳回必须填写原因与修改要求' : '可填写审批意见，留空则按默认同意意见记录'"
            />
          </div>
        </template>

        <div class="trace-block">
          <div class="trace-title">操作 / 审批轨迹（{{ traceOf(approval.item.id).length }}）</div>
          <NTimeline>
            <NTimelineItem
              v-for="(trace, idx) in traceOf(approval.item.id)"
              :key="idx"
              :type="trace.type"
              :title="trace.title"
              :time="`${trace.time} · ${trace.operator}`"
            >
              <div class="trace-desc">{{ trace.desc }}</div>
            </NTimelineItem>
          </NTimeline>
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="approval.show = false">关闭</NButton>
            <NButton
              v-if="approval.item.status === 'PENDING'"
              size="small"
              type="primary"
              :loading="approval.saving"
              @click="submitApproval"
            >
              提交审批结论
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px;
}
.stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.stat-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.stat-v {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-v.good {
  color: rgb(var(--success-color));
}
.stat-v.warn {
  color: rgb(var(--warning-color));
}
.stat-v.danger {
  color: rgb(var(--error-color));
}
.stat-v.info {
  color: rgb(var(--info-color));
}
.stat-s {
  font-size: 11px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.w-240 {
  width: 240px;
}
.w-130 {
  width: 130px;
}
.w-120 {
  width: 120px;
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.cell-main) {
  color: var(--pv-text);
  line-height: 1.4;
}
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
  align-items: start;
}
.f-row label {
  color: var(--pv-text-2);
  line-height: 28px;
}
.f-row.span2 label {
  line-height: 24px;
}
.f-row label i {
  margin-left: 2px;
  color: rgb(var(--error-color));
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.d-head {
  margin-bottom: 14px;
}
.d-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 8px;
  line-height: 1.5;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  margin-bottom: 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.d-info div {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  gap: 10px;
  font-size: 12px;
  line-height: 1.6;
}
.d-info label {
  color: var(--pv-muted);
}
.d-info span {
  color: var(--pv-text-2);
  word-break: break-word;
}
.trace-block {
  margin-top: 16px;
  padding: 12px 14px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.trace-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 10px;
}
.trace-desc {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
  word-break: break-word;
}
@media (max-width: 1280px) {
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
