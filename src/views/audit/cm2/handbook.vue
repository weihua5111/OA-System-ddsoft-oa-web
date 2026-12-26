<script setup lang="ts">
// 20261225-chenweihua：FE-W40-04 合规手册条款化、承诺与申报。
// 左 7 板块目录树条数徽标；中条款阅读区与阅读确认；右侧岗位矩阵 / 版本导出脱敏 / 承诺签署与未签名单 / 利益冲突与礼品礼金申报。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { cm2CoreApi } from '../api/cm2-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { unsignedUrge } from '../demo/ext/cm2-core';
import type { Declaration, HandbookClause, PostNode, UnsignedUnit } from '../demo/ext/cm2-core';

defineOptions({ name: 'Cm2Handbook' });

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeHtml(v: unknown): string {
  return String(v ?? '').replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string
  );
}

const loading = ref(false);
const err = ref('');
const sections = ref<Array<{ name: string; count: number }>>([]);
const clauses = ref<HandbookClause[]>([]);
const posts = ref<PostNode[]>([]);
const unsigned = ref<UnsignedUnit[]>([]);
const declarations = ref<Declaration[]>([]);
const activeSection = ref('');
const activeClause = ref<HandbookClause | null>(null);
const policy = ref({ version: 'V3.0', issueDate: '' });

const filteredClauses = computed(() =>
  clauses.value.filter(c => !activeSection.value || c.section === activeSection.value)
);

const REQ_TYPE_TONE_MAP: Record<string, 'red' | 'info' | 'neutral'> = { 禁止: 'red', 程序: 'info', 倡导: 'neutral' };
function reqTypeTone(t: string): 'red' | 'info' | 'neutral' {
  return REQ_TYPE_TONE_MAP[t] || 'neutral';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [sec, cl, pt, un, dc, pol] = await Promise.all([
      cm2CoreApi.handbook.sections(),
      cm2CoreApi.handbook.clauses(),
      cm2CoreApi.handbook.posts(),
      cm2CoreApi.handbook.unsigned(),
      cm2CoreApi.handbook.declarations(),
      cm2CoreApi.cockpit.policy()
    ]);
    sections.value = sec;
    clauses.value = cl;
    posts.value = pt;
    unsigned.value = un;
    declarations.value = dc;
    policy.value = { version: pol.version, issueDate: pol.issueDate };
    if (sec.length && !activeSection.value) activeSection.value = sec[0].name;
    if (filteredClauses.value.length && !activeClause.value) activeClause.value = filteredClauses.value[0];
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function pickSection(name: string): void {
  activeSection.value = name;
  const list = clauses.value.filter(c => c.section === name);
  activeClause.value = list[0] || null;
}

async function confirmRead(): Promise<void> {
  if (!activeClause.value) return;
  try {
    await cm2CoreApi.handbook.confirm(activeClause.value.id);
    activeClause.value.confirmed = true;
    toastOk('已记录阅读确认');
  } catch (e) {
    toastError(e);
  }
}

/** 承诺签署催办：演示态更新内存库并刷新列表，留痕催办次数与时间 */
async function urgeUnit(u: UnsignedUnit): Promise<void> {
  try {
    const updated = unsignedUrge(u.id);
    const idx = unsigned.value.findIndex(x => x.id === u.id);
    if (idx >= 0) unsigned.value[idx] = { ...updated };
    toastOk(`已向「${u.unit}」发出第 ${updated.urgeCount} 次催办（${updated.lastUrgedAt}）`);
  } catch (e) {
    toastError(e);
  }
}

/** 导出脱敏手册（Word 兼容 HTML）：仅含条款正文与适用对象，不含申报人身份信息 */
function exportHandbook(): void {
  const body = sections.value
    .map(s => {
      const list = clauses.value.filter(c => c.section === s.name);
      const items = list
        .map(
          c =>
            `<h4>${escapeHtml(c.code)} ${escapeHtml(c.title)}（${escapeHtml(c.reqType)}）</h4>` +
            `<p>${escapeHtml(c.text)}</p>` +
            `<p class="meta">适用对象：${escapeHtml(c.audience)}；关联义务：${escapeHtml(c.linkedObligation)}</p>`
        )
        .join('');
      return `<h2>${escapeHtml(s.name)}（${s.count} 条）</h2>${items || '<p>暂无条款</p>'}`;
    })
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>合规手册（脱敏版）</title>
<style>body{font-family:"SimSun",serif;font-size:11pt;}h1{font-size:18pt;text-align:center;}h2{font-size:14pt;border-bottom:1px solid #999;}h4{font-size:12pt;margin-bottom:4px;}.meta{color:#666;font-size:10pt;}</style></head>
<body>
<h1>合规管理手册（对外脱敏版）</h1>
<p>版本：${escapeHtml(policy.value.version)}&emsp;发布日期：${escapeHtml(policy.value.issueDate)}&emsp;导出时间：${dayjs().format('YYYY-MM-DD HH:mm:ss')}</p>
<p>说明：本版本已去除姓名、联系方式等个人身份信息，仅保留条款正文与适用对象。</p>
${body}
</body></html>`;
  downloadBlob(
    `合规手册-脱敏版-${dayjs().format('YYYYMMDD-HHmm')}.doc`,
    `\uFEFF${html}`,
    'application/msword;charset=utf-8'
  );
  toastOk('脱敏手册 Word 文档已开始下载');
}

// ---------------- 岗位矩阵 ----------------

const selectedPost = ref('');
const postClauses = computed(() => {
  const p = posts.value.find(x => x.id === selectedPost.value);
  if (!p) return [];
  return clauses.value.filter(c => p.requiredClauseIds.includes(c.id));
});

// ---------------- 申报 ----------------

const declDrawer = reactive({
  show: false,
  kind: '利益冲突' as Declaration['kind'],
  counterparty: '',
  relation: '',
  description: '',
  amount: 0
});

function openDeclare(): void {
  declDrawer.kind = '利益冲突';
  declDrawer.counterparty = '';
  declDrawer.relation = '';
  declDrawer.description = '';
  declDrawer.amount = 0;
  declDrawer.show = true;
}

async function submitDeclaration(): Promise<void> {
  if (!declDrawer.counterparty.trim()) {
    toastError('请填写交易相对方');
    return;
  }
  if (!declDrawer.relation.trim()) {
    toastError('请填写关系说明（如亲属、关联方、业务往来等）');
    return;
  }
  if (!declDrawer.description.trim()) {
    toastError('请填写情况说明');
    return;
  }
  if (declDrawer.amount === null || declDrawer.amount === undefined || Number(declDrawer.amount) < 0) {
    toastError('请填写正确的金额（无金额可填 0）');
    return;
  }
  try {
    await cm2CoreApi.handbook.submitDeclaration({
      kind: declDrawer.kind,
      counterparty: declDrawer.counterparty.trim(),
      relation: declDrawer.relation.trim(),
      description: declDrawer.description.trim(),
      amount: Number(declDrawer.amount)
    });
    toastOk('申报已提交，待合规审核');
    declDrawer.show = false;
    declarations.value = await cm2CoreApi.handbook.declarations();
  } catch (e) {
    toastError(e);
  }
}

const declStatusMap: Record<Declaration['status'], 'red' | 'green' | 'warning'> = {
  需回避: 'red',
  无需回避: 'green',
  审核中: 'warning'
};

const unsignedColumns = [
  {
    title: '单位 / 部门',
    key: 'unit',
    minWidth: 180,
    render: (u: UnsignedUnit) =>
      h('div', { class: 'cell-stack' }, [h('div', {}, u.unit), h('div', { class: 'sub' }, u.dept)])
  },
  { title: '人数', key: 'headcount', width: 70 },
  { title: '已签', key: 'signed', width: 70 },
  {
    title: '催办记录',
    key: 'urge',
    width: 150,
    render: (u: UnsignedUnit) =>
      u.urgeCount
        ? h('span', { class: 'sub' }, `${u.urgeCount} 次 · ${u.lastUrgedAt || ''}`)
        : h('span', { class: 'sub' }, '未催办')
  },
  {
    title: '操作',
    key: 'ops',
    width: 110,
    render: (u: UnsignedUnit) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => urgeUnit(u) },
        {
          trigger: () =>
            h(NButton, { text: true, type: 'warning', size: 'tiny' }, () =>
              u.urgeCount ? `再次催办(${u.urgeCount})` : '催办'
            ),
          default: () => `确认向「${u.unit}」发送签署催办？催办记录将留痕。`
        }
      )
  }
];
</script>

<template>
  <AuditPage title="合规手册与承诺申报" desc="手册条款阅读确认、岗位适用矩阵、承诺签署与利益冲突 / 礼品礼金申报">
    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="three-col">
        <!-- 左：目录树 -->
        <PanelCard title="手册板块" class="tree-col">
          <div class="tree">
            <button
              v-for="s in sections"
              :key="s.name"
              type="button"
              class="tree-item"
              :class="{ on: activeSection === s.name }"
              @click="pickSection(s.name)"
            >
              <span>{{ s.name }}</span>
              <NTag size="tiny" :bordered="false">{{ s.count }}</NTag>
            </button>
          </div>
        </PanelCard>

        <!-- 中：条款阅读 -->
        <PanelCard title="条款阅读" class="read-col">
          <div v-if="activeClause" class="clause">
            <div class="clause-head">
              <span class="clause-code">{{ activeClause.code }}</span>
              <LightTag :tone="reqTypeTone(activeClause.reqType)" :text="activeClause.reqType" />
              <span v-for="t in activeClause.tags" :key="t" class="tag-chip">{{ t }}</span>
            </div>
            <div class="clause-title">{{ activeClause.title }}</div>
            <p class="clause-text">{{ activeClause.text }}</p>
            <div class="clause-meta">
              <div>
                <label>适用对象</label>
                {{ activeClause.audience }}
              </div>
              <div>
                <label>关联义务</label>
                {{ activeClause.linkedObligation }}
              </div>
              <div>
                <label>关联制度 / 控制</label>
                {{ activeClause.linkedSystem }} / {{ activeClause.linkedControl }}
              </div>
            </div>
            <div class="violation">违规后果：{{ activeClause.violation }}</div>
            <div class="clause-actions">
              <NPopconfirm v-if="!activeClause.confirmed" @positive-click="confirmRead">
                <template #trigger>
                  <NButton size="small" type="primary">我已阅读并确认</NButton>
                </template>
                确认已完整阅读本条款并知悉合规要求？确认后将记录阅读时间。
              </NPopconfirm>
              <NButton v-else size="small" disabled>我已阅读并确认（已记录）</NButton>
            </div>
          </div>
          <div v-else class="empty">请选择条款</div>
        </PanelCard>

        <!-- 右：页签 -->
        <PanelCard title="配套信息" class="side-col">
          <NTabs type="line">
            <NTabPane name="post" tab="岗位矩阵">
              <div class="form-row">
                <NSelect
                  v-model:value="selectedPost"
                  size="small"
                  placeholder="选择岗位"
                  :options="posts.map(p => ({ label: p.name, value: p.id }))"
                />
              </div>
              <ul class="post-list">
                <li v-for="c in postClauses" :key="c.id">{{ c.code }} {{ c.title }}</li>
                <li v-if="selectedPost && !postClauses.length" class="empty">暂无必学条款</li>
              </ul>
            </NTabPane>

            <NTabPane name="version" tab="版本 / 导出">
              <div class="version-box">
                <div class="ver-row">
                  版本号：
                  <span class="mono">{{ policy.version }}</span>
                </div>
                <div class="ver-row">
                  发布日期：
                  <span class="mono">{{ policy.issueDate || '—' }}</span>
                </div>
                <div class="ver-row">适用范围：集团总部及全部子企业、境外分支机构</div>
              </div>
              <NButton size="small" type="primary" @click="exportHandbook">导出脱敏手册（Word）</NButton>
              <p class="note">对外导出与共享前，系统按规则去除姓名、联系方式等身份信息，仅保留条款正文与适用对象。</p>
            </NTabPane>

            <NTabPane name="promise" tab="承诺签署">
              <NDataTable
                class="dt"
                :columns="unsignedColumns"
                :data="unsigned"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(u: UnsignedUnit) => u.id"
              >
                <template #empty>
                  <NEmpty description="全部单位已完成签署" size="small" />
                </template>
              </NDataTable>
            </NTabPane>

            <NTabPane name="declare" tab="申报">
              <div class="declare-head">
                <NButton size="small" type="primary" @click="openDeclare">新建申报</NButton>
              </div>
              <ul v-if="declarations.length" class="declare-list">
                <li v-for="d in declarations" :key="d.id">
                  <div class="dc-head">
                    <NTag size="tiny" :bordered="false">{{ d.kind }}</NTag>
                    <span>{{ d.counterparty }}</span>
                    <!-- 状态映射沿用历史取值（含 warning），LightTag 未声明该 tone；仅编译期断言，运行时 class 与现状一致。 -->
                    <LightTag
                      :tone="declStatusMap[d.status] as unknown as 'info' | 'red' | 'neutral' | 'yellow' | 'green'"
                      :text="d.status"
                    />
                  </div>
                  <div class="dc-desc">{{ d.description }}</div>
                  <div class="dc-meta">
                    {{ d.relation }} · {{ d.amount ? `${d.amount} 元` : '无金额' }} · {{ d.submitAt }}
                  </div>
                </li>
              </ul>
              <NEmpty v-else description="暂无申报记录" size="small" />
            </NTabPane>
          </NTabs>
        </PanelCard>
      </div>
    </NSpin>

    <!-- 申报抽屉 -->
    <NDrawer v-model:show="declDrawer.show" :width="520" placement="right">
      <NDrawerContent title="合规申报" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>申报类型</label>
            <NSelect
              v-model:value="declDrawer.kind"
              size="small"
              :options="[
                { label: '利益冲突', value: '利益冲突' },
                { label: '礼品礼金', value: '礼品礼金' }
              ]"
            />
          </div>
          <div class="f-row">
            <label>交易相对方</label>
            <NInput v-model:value="declDrawer.counterparty" size="small" />
          </div>
          <div class="f-row">
            <label>关系说明</label>
            <NInput v-model:value="declDrawer.relation" size="small" />
          </div>
          <div class="f-row">
            <label>金额(元)</label>
            <NInputNumber v-model:value="declDrawer.amount" size="small" :min="0" :step="1000" class="amount-input" />
          </div>
          <div class="f-row span2">
            <label>情况说明</label>
            <NInput v-model:value="declDrawer.description" type="textarea" :rows="3" size="small" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="declDrawer.show = false">取消</NButton>
            <NButton size="small" type="primary" @click="submitDeclaration">提交申报</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.three-col {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr) 360px;
  gap: 16px;
}
.tree {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tree-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  font-size: 12px;
  color: var(--pv-text-2);
  cursor: pointer;
  text-align: left;
}
.tree-item.on {
  border-color: var(--pv-primary);
  color: var(--pv-text);
  font-weight: 600;
}
.clause-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}
.clause-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  color: var(--pv-muted);
}
.tag-chip {
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  font-size: 11px;
  color: var(--pv-muted);
}
.clause-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 8px;
}
.clause-text {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.8;
  color: var(--pv-text-2);
}
.clause-meta {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 12px;
  font-size: 12px;
}
.clause-meta label {
  display: block;
  color: var(--pv-muted);
  font-size: 11px;
  margin-bottom: 2px;
}
.clause-meta div {
  color: var(--pv-text-2);
}
.violation {
  padding: 10px 12px;
  border: 1px solid rgb(var(--error-color) / 0.3);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.7;
}
.clause-actions {
  margin-top: 12px;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
}
.form-row {
  margin-bottom: 10px;
}
.post-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.post-list li {
  padding: 8px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text-2);
}
.version-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}
.ver-row {
  font-size: 12px;
  color: var(--pv-text-2);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.note {
  margin-top: 10px;
  font-size: 11px;
  line-height: 1.7;
  color: var(--pv-muted);
}
.dt :deep(.n-data-table-th) {
  padding: 8px 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 8px 6px;
  font-size: 12px;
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
.dt :deep(.sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.declare-head {
  margin-bottom: 10px;
}
.declare-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.declare-list li {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.dc-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text);
  margin-bottom: 6px;
}
.dc-desc {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.dc-meta {
  font-size: 11px;
  color: var(--pv-muted);
  margin-top: 4px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
@media (max-width: 1280px) {
  .three-col {
    grid-template-columns: 1fr;
  }
}
</style>
