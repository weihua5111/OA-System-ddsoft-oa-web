<script setup lang="ts">
// 20261225-chenweihua：穿透式监管视图（集团→板块→子公司→项目 四级穿透；资金/担保/股权/投资/采购/资产六类穿透指标）。
// 依赖：api-grc.ts（/supervision/penetration/tree）；被依赖：GRC 驾驶舱（下钻入口）、导航「GRC 一体化」。
// 约束：监管口径（穿透到最终受益人/最终用途/最终项目）由数据源给出，页面只做层级展示与线索闭环登记。
import { computed, onMounted, reactive, ref } from 'vue';
import { NButton, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NSwitch } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import RiskBar from './components/RiskBar.vue';
import AiAdvice from './components/AiAdvice.vue';
import { grcApi } from './api-grc';
import { errText, toastError, toastOk } from './feedback';
import { downloadCsv, fileStamp } from './demo/ext/depth-C06';
import type { PenRule } from './demo/grc-store';
import type { AiAdviceData, Light, PenetrationNode, Severity } from './types-grc';

const loading = ref(false);
const err = ref('');
const root = ref<PenetrationNode | null>(null);
const selectedId = ref('');
const rules = ref<PenRule[]>([]);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [tree, ruleList] = await Promise.all([grcApi.penetration.tree(), grcApi.penetration.rules()]);
    root.value = tree;
    rules.value = ruleList;
    if (!selectedId.value && root.value) selectedId.value = root.value.id;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const LEVEL_DEPTH: Record<PenetrationNode['level'], number> = { 集团: 0, 板块: 1, 子公司: 2, 项目: 3 };

interface FlatRow {
  node: PenetrationNode;
  depth: number;
}

function walk(node: PenetrationNode, depth: number, out: FlatRow[]): FlatRow[] {
  out.push({ node, depth });
  node.children.forEach(c => walk(c, depth + 1, out));
  return out;
}

const flat = computed<FlatRow[]>(() => (root.value ? walk(root.value, 0, []) : []));
const selected = computed(() => flat.value.find(f => f.node.id === selectedId.value)?.node || root.value);

const stats = computed(() => {
  const nodes = flat.value.map(f => f.node);
  const issues = nodes.flatMap(n => n.issues);
  const closed = issues.filter(i => i.status === '已整改' || i.status === '已关闭').length;
  return {
    nodes: nodes.length,
    metrics: nodes.reduce((sum, n) => sum + n.metrics.length, 0),
    issues: issues.length,
    high: issues.filter(i => i.severity === 'HIGH').length,
    closedRate: issues.length ? Math.round((closed / issues.length) * 100) : 100
  };
});

const LIGHT_TONE: Record<Light, 'red' | 'yellow' | 'green'> = { RED: 'red', YELLOW: 'yellow', GREEN: 'green' };
const LIGHT_TEXT: Record<Light, string> = { RED: '红线', YELLOW: '临界', GREEN: '正常' };
const SEV_TONE: Record<Severity, 'red' | 'yellow' | 'neutral'> = { HIGH: 'red', MID: 'yellow', LOW: 'neutral' };
const SEV_TEXT: Record<Severity, string> = { HIGH: '高', MID: '中', LOW: '低' };
function lightTone(l: Light): 'red' | 'yellow' | 'green' {
  return LIGHT_TONE[l];
}
function lightText(l: Light): string {
  return LIGHT_TEXT[l];
}
function sevTone(s: Severity): 'red' | 'yellow' | 'neutral' {
  return SEV_TONE[s];
}
function sevText(s: Severity): string {
  return SEV_TEXT[s];
}
function levelTone(l: PenetrationNode['level']): 'info' | 'neutral' {
  return l === '集团' ? 'info' : 'neutral';
}
function riskTone(level: string): 'red' | 'yellow' | 'green' | 'neutral' {
  if (level === '重大') return 'red';
  if (level === '较大') return 'yellow';
  if (level === '一般' || level === '低') return 'green';
  return 'neutral';
}

const advice = computed<AiAdviceData | null>(() => {
  const s = selected.value;
  if (!s) return null;
  const nums = flat.value.filter(f => f.node.level === '子公司').map(f => f.node.riskScore);
  const worst = flat.value
    .filter(f => f.node.level !== '板块')
    .reduce((a, b) => (b.node.riskScore > a.node.riskScore ? b : a));
  return {
    title: '穿透结论解读',
    text:
      `当前穿透对象「${s.name}」（${s.level}）风险分 ${s.riskScore}（${s.riskLevel}），存量问题线索 ${s.issues.length} 条。` +
      `全集团 ${nums.length} 家子公司平均风险分 ${nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : 0}，` +
      `最高为「${worst.node.name}」${worst.node.riskScore} 分，建议将其列为下一轮穿透检查重点并核对资金支付与担保备案（建议，需人工确认）。`,
    basis: [
      `启用规则：${rules.value.filter(r => r.enabled).length} / ${rules.value.length} 条（资金/担保/股权/投资/采购/资产）`,
      '数据来源：穿透树节点指标与问题线索，未使用模型推断数值',
      `统计口径：剔除板块层（${flat.value.filter(f => f.node.level === '板块').length} 个板块）计算子公司均值`
    ],
    confidence: 0.84,
    mode: '规则取数 + 模板生成 · 演示口径'
  };
});

// ---------------- C06：规则 / 节点 / 线索维护 + 导出 ----------------

const SEVERITY_OPTIONS = [
  { label: '高风险', value: 'HIGH' },
  { label: '中风险', value: 'MID' },
  { label: '低风险', value: 'LOW' }
];
const ISSUE_STATUS_OPTIONS = ['待核查', '核查中', '已确认', '已整改', '已关闭'].map(v => ({ label: v, value: v }));
const LEVEL_OPTIONS = ['集团', '板块', '子公司', '项目'].map(v => ({ label: v, value: v }));

const ruleModal = reactive({
  show: false,
  saving: false,
  editId: null as string | null,
  form: { name: '', target: '', metric: '', threshold: '', enabled: true }
});

function openRuleCreate(): void {
  ruleModal.editId = null;
  ruleModal.form = { name: '', target: '', metric: '', threshold: '', enabled: true };
  ruleModal.show = true;
}

function openRuleEdit(r: PenRule): void {
  ruleModal.editId = r.id;
  ruleModal.form = { name: r.name, target: r.target, metric: r.metric, threshold: r.threshold, enabled: r.enabled };
  ruleModal.show = true;
}

async function submitRule(): Promise<void> {
  if (!ruleModal.form.name.trim()) {
    toastError('请填写规则名称');
    return;
  }
  ruleModal.saving = true;
  try {
    await grcApi.penetration.saveRule({ id: ruleModal.editId ?? undefined, ...ruleModal.form });
    toastOk(ruleModal.editId ? '穿透规则已更新（演示内存态）' : '穿透规则已新增（演示内存态）');
    ruleModal.show = false;
    rules.value = await grcApi.penetration.rules();
  } catch (e) {
    toastError(e);
  } finally {
    ruleModal.saving = false;
  }
}

async function toggleRule(r: PenRule, enabled: boolean): Promise<void> {
  try {
    await grcApi.penetration.toggleRule(r.id, enabled);
    r.enabled = enabled;
    toastOk(enabled ? `规则「${r.name}」已启用` : `规则「${r.name}」已停用`);
  } catch (e) {
    toastError(e);
  }
}

async function removeRule(id: string): Promise<void> {
  try {
    await grcApi.penetration.removeRule(id);
    rules.value = await grcApi.penetration.rules();
    toastOk('规则已删除（演示内存态）');
  } catch (e) {
    toastError(e);
  }
}

const nodeModal = reactive({
  show: false,
  saving: false,
  editId: null as string | null,
  parentId: null as string | null,
  form: { name: '', level: '子公司' as PenetrationNode['level'], orgName: '' }
});

function openNodeCreate(parent?: PenetrationNode): void {
  nodeModal.editId = null;
  nodeModal.parentId = parent?.id ?? selected.value?.id ?? null;
  nodeModal.form = { name: '', level: '子公司', orgName: '' };
  nodeModal.show = true;
}

function openNodeEdit(node: PenetrationNode): void {
  nodeModal.editId = node.id;
  nodeModal.parentId = null;
  nodeModal.form = { name: node.name, level: node.level, orgName: node.orgName };
  nodeModal.show = true;
}

async function submitNode(): Promise<void> {
  if (!nodeModal.form.name.trim()) {
    toastError('请填写节点名称');
    return;
  }
  nodeModal.saving = true;
  try {
    if (nodeModal.editId) {
      await grcApi.penetration.updateNode(nodeModal.editId, { ...nodeModal.form });
      toastOk('穿透节点已更新');
    } else {
      await grcApi.penetration.addNode(nodeModal.parentId, { ...nodeModal.form });
      toastOk('穿透节点已新增（演示内存态）');
    }
    nodeModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    nodeModal.saving = false;
  }
}

async function removeNode(node: PenetrationNode): Promise<void> {
  try {
    await grcApi.penetration.removeNode(node.id);
    toastOk(`节点「${node.name}」及其下级已删除（演示内存态）`);
    if (selectedId.value === node.id) selectedId.value = root.value?.id ?? '';
    await load();
  } catch (e) {
    toastError(e);
  }
}

const issueModal = reactive({
  show: false,
  saving: false,
  nodeId: '',
  form: { title: '', severity: 'MID' as Severity, owner: '', due: '' }
});

function openIssueCreate(node: PenetrationNode): void {
  issueModal.nodeId = node.id;
  issueModal.form = { title: '', severity: 'MID', owner: '', due: '' };
  issueModal.show = true;
}

async function submitIssue(): Promise<void> {
  if (!issueModal.form.title.trim()) {
    toastError('请填写线索标题');
    return;
  }
  issueModal.saving = true;
  try {
    await grcApi.penetration.addIssue(issueModal.nodeId, { ...issueModal.form });
    toastOk('问题线索已登记（演示内存态）');
    issueModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    issueModal.saving = false;
  }
}

async function changeIssueStatus(nodeId: string, issueId: string, status: string): Promise<void> {
  try {
    await grcApi.penetration.updateIssueStatus(nodeId, issueId, status);
    await load();
    toastOk(`线索状态已更新为「${status}」`);
  } catch (e) {
    toastError(e);
  }
}

async function removeIssue(nodeId: string, issueId: string): Promise<void> {
  try {
    await grcApi.penetration.removeIssue(nodeId, issueId);
    toastOk('线索已删除（演示内存态）');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportIssuesCsv(): void {
  const rows = flat.value.flatMap(f =>
    f.node.issues.map(i => [f.node.name, f.node.level, i.id, i.title, sevText(i.severity), i.status, i.owner, i.due])
  );
  if (!rows.length) {
    toastError('当前穿透树暂无问题线索可导出');
    return;
  }
  downloadCsv(
    `穿透式监管线索台账-${fileStamp()}.csv`,
    ['穿透节点', '层级', '线索编号', '线索标题', '风险等级', '状态', '责任人', '整改期限'],
    rows
  );
  toastOk(`已导出 ${rows.length} 条穿透线索（CSV）`);
}
</script>

<template>
  <AuditPage
    title="穿透式监管"
    desc="集团 → 板块 → 子公司 → 项目 四级穿透；穿透到最终受益人、最终用途、最终项目，线索直连 GRC 整改闭环"
  >
    <!-- 20261227-chenweihua：AI 解读统一放在页面内容最上方，与其它审计页位置一致 -->
    <AiAdvice v-if="advice" :advice="advice" />
    <template #actions>
      <NButton size="small" @click="exportIssuesCsv">导出线索台账（CSV）</NButton>
      <NButton size="small" type="primary" @click="openRuleCreate">新增穿透规则</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !root">
      <PanelCard title="穿透监管概览" extra="穿透层级、指标与线索统计（口径见下方说明）">
        <div class="strip">
          <div class="strip-cell">
            <b class="strip-v">{{ stats.nodes }}</b>
            <span class="strip-k">穿透节点</span>
          </div>
          <div class="strip-cell">
            <b class="strip-v">{{ stats.metrics }}</b>
            <span class="strip-k">穿透指标项</span>
          </div>
          <div class="strip-cell">
            <b class="strip-v">{{ stats.issues }}</b>
            <span class="strip-k">问题线索</span>
          </div>
          <div class="strip-cell">
            <b class="strip-v">{{ stats.high }}</b>
            <span class="strip-k">高风险线索</span>
          </div>
          <div class="strip-cell">
            <b class="strip-v">{{ stats.closedRate }}%</b>
            <span class="strip-k">线索闭环率</span>
          </div>
        </div>
      </PanelCard>

      <div class="layout">
        <div class="col">
          <PanelCard title="组织与项目穿透树" :extra="`${flat.length} 个穿透节点 · 点击节点查看穿透指标与线索`">
            <div class="tree-toolbar">
              <NButton size="tiny" type="primary" secondary @click="openNodeCreate()">新增顶级节点</NButton>
              <span class="toolbar-hint">选中节点后可在右侧详情中新增下级 / 编辑 / 删除</span>
            </div>
            <div class="tree" role="tree" aria-label="穿透层级树">
              <button
                v-for="f in flat"
                :key="f.node.id"
                type="button"
                role="treeitem"
                :aria-selected="selectedId === f.node.id"
                class="tree-row"
                :class="{ on: selectedId === f.node.id }"
                :style="{ paddingLeft: `${10 + (LEVEL_DEPTH[f.node.level] || 0) * 18 + f.depth * 2}px` }"
                @click="selectedId = f.node.id"
              >
                <span class="tree-line" :class="`lv-${f.node.level}`" />
                <LightTag :tone="levelTone(f.node.level)" :text="f.node.level" />
                <span class="tree-name">{{ f.node.name }}</span>
                <span class="tree-org">{{ f.node.orgName }}</span>
                <LightTag :tone="riskTone(f.node.riskLevel)" :text="f.node.riskLevel" />
                <span class="tree-score">{{ f.node.riskScore }}</span>
                <span v-if="f.node.issues.length" class="tree-issue">{{ f.node.issues.length }} 线索</span>
              </button>
            </div>
          </PanelCard>

          <PanelCard v-if="selected" :title="`${selected.name} · 穿透指标`" :extra="selected.orgName">
            <div class="metrics">
              <div v-for="m in selected.metrics" :key="m.name" class="metric">
                <span class="metric-k">{{ m.name }}</span>
                <div class="metric-row">
                  <b class="metric-v">{{ m.value }}</b>
                  <LightTag :tone="lightTone(m.light)" :text="lightText(m.light)" />
                </div>
              </div>
              <div v-if="!selected.metrics.length"><NEmpty description="该节点暂无穿透指标" size="small" /></div>
            </div>

            <div class="node-ops">
              <NButton size="tiny" secondary @click="openNodeCreate(selected)">新增下级节点</NButton>
              <NButton size="tiny" secondary @click="openNodeEdit(selected)">编辑节点</NButton>
              <NPopconfirm :disabled="selected.id === root?.id" @positive-click="removeNode(selected)">
                <template #trigger>
                  <NButton size="tiny" type="error" ghost :disabled="selected.id === root?.id">删除节点</NButton>
                </template>
                确认删除节点「{{ selected.name }}」及其全部下级与线索？（演示内存态）
              </NPopconfirm>
              <span v-if="selected.id === root?.id" class="toolbar-hint">集团根节点不可删除</span>
            </div>

            <div class="sub-title">风险评分（规则加权）</div>
            <RiskBar :value="selected.riskScore" />

            <div class="sub-title issue-head">
              <span>问题线索（{{ selected.issues.length }}）</span>
              <NButton size="tiny" type="primary" secondary @click="openIssueCreate(selected)">登记线索</NButton>
            </div>
            <div class="issue-list">
              <div v-for="i in selected.issues" :key="i.id" class="issue issue-col">
                <div class="issue-main">
                  <span class="issue-id">{{ i.id }}</span>
                  <span class="issue-title">{{ i.title }}</span>
                </div>
                <div class="issue-meta">
                  <LightTag :tone="sevTone(i.severity)" :text="`${sevText(i.severity)}风险`" />
                  <NSelect
                    :value="i.status"
                    size="tiny"
                    :options="ISSUE_STATUS_OPTIONS"
                    style="width: 104px"
                    @update:value="
                      (v: string) => {
                        if (selected) changeIssueStatus(selected.id, i.id, v);
                      }
                    "
                  />
                  <span class="issue-owner">{{ i.owner }}</span>
                  <span class="issue-due">期限 {{ i.due }}</span>
                  <NPopconfirm
                    @positive-click="
                      () => {
                        if (selected) removeIssue(selected.id, i.id);
                      }
                    "
                  >
                    <template #trigger>
                      <NButton size="tiny" text type="error">删除</NButton>
                    </template>
                    确认删除该线索？（演示内存态）
                  </NPopconfirm>
                </div>
              </div>
              <div v-if="!selected.issues.length">
                <NEmpty description="该节点暂无问题线索，点击「登记线索」维护" size="small" />
              </div>
            </div>
          </PanelCard>
        </div>

        <div class="col">
          <PanelCard title="穿透式监督规则" :extra="`${rules.filter(r => r.enabled).length}/${rules.length} 启用`">
            <div v-for="r in rules" :key="r.id" class="rule rule-col">
              <div class="rule-main">
                <span class="rule-name">{{ r.name }}</span>
                <span class="rule-desc">{{ r.target }} · {{ r.metric }} · 处置：{{ r.threshold }}</span>
              </div>
              <div class="rule-meta">
                <NSwitch :value="r.enabled" size="small" @update:value="(v: boolean) => toggleRule(r, v)" />
                <NButton size="tiny" text type="primary" @click="openRuleEdit(r)">编辑</NButton>
                <NPopconfirm @positive-click="removeRule(r.id)">
                  <template #trigger>
                    <NButton size="tiny" text type="error">删除</NButton>
                  </template>
                  确认删除规则「{{ r.name }}」？（演示内存态）
                </NPopconfirm>
              </div>
            </div>
            <NEmpty v-if="!rules.length" description="暂无穿透规则，点击页头「新增穿透规则」维护" size="small" />
            <div class="note">
              穿透式监管聚焦「上级看得到下级、看得穿层级、管得住末梢」：资金/担保/股权/投资/采购/资产六条线穿透到最终对象；
              线索按 GRC
              协同规则（W31-05）生成整改与督办任务，闭环率纳入管理层考核（W36-10）。规则启停与编辑为前端演示内存态，刷新复位。
            </div>
          </PanelCard>
        </div>
      </div>
    </NSpin>

    <!-- 规则弹窗 -->
    <NModal
      v-model:show="ruleModal.show"
      preset="card"
      :title="ruleModal.editId ? '编辑穿透规则' : '新增穿透规则'"
      style="width: 560px"
    >
      <div class="m-form">
        <div class="f-row">
          <label>
            规则名称
            <i>*</i>
          </label>
          <NInput v-model:value="ruleModal.form.name" size="small" placeholder="如：资金流向穿透规则" />
        </div>
        <div class="f-row">
          <label>穿透对象</label>
          <NInput v-model:value="ruleModal.form.target" size="small" placeholder="如：大额资金往来" />
        </div>
        <div class="f-row">
          <label>判定口径</label>
          <NInput v-model:value="ruleModal.form.metric" size="small" placeholder="如：单笔 ≥ 5000 万元" />
        </div>
        <div class="f-row">
          <label>预警/处置阈值</label>
          <NInput v-model:value="ruleModal.form.threshold" size="small" placeholder="如：T+1 预警" />
        </div>
        <div class="f-row row-inline">
          <label>立即启用</label>
          <NSwitch v-model:value="ruleModal.form.enabled" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="ruleModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="ruleModal.saving" @click="submitRule">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 节点弹窗 -->
    <NModal
      v-model:show="nodeModal.show"
      preset="card"
      :title="nodeModal.editId ? '编辑穿透节点' : '新增穿透节点'"
      style="width: 480px"
    >
      <div class="m-form">
        <div class="f-row">
          <label>
            节点名称
            <i>*</i>
          </label>
          <NInput v-model:value="nodeModal.form.name" size="small" />
        </div>
        <div class="f-row">
          <label>层级</label>
          <NSelect v-model:value="nodeModal.form.level" size="small" :options="LEVEL_OPTIONS" />
        </div>
        <div class="f-row">
          <label>组织名称</label>
          <NInput v-model:value="nodeModal.form.orgName" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="nodeModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="nodeModal.saving" @click="submitNode">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 线索弹窗 -->
    <NModal v-model:show="issueModal.show" preset="card" title="登记穿透问题线索" style="width: 520px">
      <div class="m-form">
        <div class="f-row">
          <label>
            线索标题
            <i>*</i>
          </label>
          <NInput v-model:value="issueModal.form.title" size="small" type="textarea" :rows="2" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect v-model:value="issueModal.form.severity" size="small" :options="SEVERITY_OPTIONS" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="issueModal.form.owner" size="small" placeholder="穿透监管岗" />
        </div>
        <div class="f-row">
          <label>整改期限</label>
          <NInput v-model:value="issueModal.form.due" size="small" placeholder="YYYY-MM-DD" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="issueModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="issueModal.saving" @click="submitIssue">登记</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.strip {
  display: flex;
  align-items: stretch;
}
.strip-cell {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  border-left: 1px solid var(--pv-border-soft);
}
.strip-cell:first-child {
  padding-left: 0;
  border-left: 0;
}
.strip-v {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.strip-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.col > .pc,
.col > .aa {
  flex: 1 1 0;
}
.tree {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.tree-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
  padding: 8px 12px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.tree-row:hover {
  background: var(--pv-fill);
}
.tree-row.on {
  background: var(--pv-primary-soft);
}
.tree-line {
  flex: 0 0 3px;
  width: 3px;
  height: 18px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-border);
}
.tree-line.lv-集团 {
  background: rgb(var(--primary-color));
}
.tree-line.lv-项目 {
  background: rgb(var(--warning-color));
}
.tree-name {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.tree-org {
  flex: 1 1 60px;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.tree-score {
  flex: 0 0 auto;
  min-width: 26px;
  font-size: 13px;
  font-weight: 600;
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.tree-issue {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-muted);
}
.metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 12px;
}
.metric {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: transparent;
}
.metric.muted {
  color: var(--pv-muted);
  font-size: 12px;
}
.metric-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.metric-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.metric-v {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.sub-title {
  margin-top: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.issue-list {
  display: flex;
  flex-direction: column;
}
.issue {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.issue:last-child {
  border-bottom: 0;
}
.issue-main {
  min-width: 0;
  display: flex;
  gap: 8px;
  align-items: baseline;
}
.issue-id {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.issue-title {
  min-width: 0;
  font-size: 13px;
  color: var(--pv-text);
}
.issue-meta {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.issue-owner,
.issue-due {
  white-space: nowrap;
}
.muted-line {
  font-size: 12px;
  color: var(--pv-muted);
  padding: 8px 0;
}
.rule {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.rule:last-of-type {
  border-bottom: 0;
}
.rule-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rule-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
}
.rule-desc {
  font-size: 12px;
  color: var(--pv-muted);
}
.rule-meta {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
}
.rule-hits {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.note {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: transparent;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .strip {
    flex-wrap: wrap;
    gap: 12px 0;
  }
  .strip-cell {
    flex: 1 1 30%;
  }
}
.tree-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.toolbar-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.node-ops {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin: 10px 0 4px;
}
.issue-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.issue-col {
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
}
.issue-col .issue-meta {
  flex-wrap: wrap;
}
.rule-col {
  align-items: flex-start;
}
.m-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.m-form .f-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.m-form .f-row.row-inline {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}
.m-form label {
  font-size: 12px;
  color: var(--pv-muted);
}
.m-form label i {
  color: rgb(var(--error-color));
  font-style: normal;
  margin-left: 2px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
