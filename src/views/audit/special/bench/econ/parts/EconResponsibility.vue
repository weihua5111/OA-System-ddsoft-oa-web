<script setup lang="ts">
// 20261227：经济责任审计标杆专版 —— 问题责任认定（直接/主管/领导）+ 廉洁从业与信访线索。
// 支持责任类型筛选、明细下钻、按筛选全量导出 CSV；项目涉及金额与问题金额严格分列。
import { computed, ref } from 'vue';
import { NButton, NDrawer, NDrawerContent, NTag } from 'naive-ui';
import { toastOk } from '../../../../feedback';
import { exportCluesCsv, exportFindingsCsv } from '../econ-export';
import {
  CLUE_STATUS_MAP,
  type EconClue,
  type EconDecision,
  type EconFinding,
  type EconPowerItem,
  FINDING_STATUS_MAP,
  RESP_TYPE_MAP,
  RESP_TYPE_ORDER,
  type RespType,
  SEVERITY_MAP,
  fmtWan
} from '../econ-data';

const props = defineProps<{
  findings: EconFinding[];
  clues: EconClue[];
  powers: EconPowerItem[];
  decisions: EconDecision[];
}>();

type Filter = 'ALL' | RespType;
const filter = ref<Filter>('ALL');
const selectedId = ref<string | null>(null);

const powerMap = computed<Record<string, EconPowerItem>>(() => Object.fromEntries(props.powers.map(p => [p.id, p])));

const stats = computed(() =>
  RESP_TYPE_ORDER.map(t => {
    const rows = props.findings.filter(f => f.responsibility === t);
    return {
      type: t,
      count: rows.length,
      issueAmount: rows.reduce((s, f) => s + f.issueAmountWan, 0),
      projectAmount: rows.reduce((s, f) => s + f.projectAmountWan, 0)
    };
  })
);

const totalIssue = computed(() => props.findings.reduce((s, f) => s + f.issueAmountWan, 0));
const totalProject = computed(() => props.findings.reduce((s, f) => s + f.projectAmountWan, 0));
const openCount = computed(() => props.findings.filter(f => f.status !== 'CLOSED').length);

const filtered = computed(() =>
  filter.value === 'ALL' ? props.findings : props.findings.filter(f => f.responsibility === filter.value)
);

const selected = computed(() => props.findings.find(f => f.id === selectedId.value) || null);
const selectedDecisions = computed(() =>
  selected.value ? props.decisions.filter(d => selected.value?.decisionIds.includes(d.id)) : []
);

const clueIssueAmount = computed(() => props.clues.reduce((s, c) => s + c.amountWan, 0));

function countOf(t: Filter): number {
  return t === 'ALL' ? props.findings.length : props.findings.filter(f => f.responsibility === t).length;
}

function exportFindings(): void {
  if (!filtered.value.length) {
    toastOk('当前筛选结果为空，无可导出数据');
    return;
  }
  exportFindingsCsv(filtered.value, powerMap.value);
  toastOk(`已按责任筛选导出 ${filtered.value.length} 个问题（CSV，含 BOM）`);
}

function exportClues(): void {
  if (!props.clues.length) {
    toastOk('当前对象无廉洁线索，无可导出数据');
    return;
  }
  exportCluesCsv(props.clues);
  toastOk(`已导出 ${props.clues.length} 条廉洁从业与信访线索（CSV）`);
}

function respClass(t: RespType): string {
  if (t === 'DIRECT') return 'eb-tag-h';
  if (t === 'SUPERVISORY') return 'eb-tag-m';
  return 'eb-tag-l';
}
function sevClass(s: string): string {
  if (s === 'HIGH') return 'eb-tag-h';
  if (s === 'MID') return 'eb-tag-m';
  return 'eb-tag-l';
}
function clueClass(s: string): string {
  if (s === 'VERIFIED') return 'eb-tag-h';
  if (s === 'PENDING') return 'eb-tag-m';
  return 'eb-tag-ok';
}
function kpiClass(t: RespType, count: number): string {
  if (t === 'DIRECT' && count > 0) return 'is-high';
  if (t === 'SUPERVISORY' && count > 0) return 'is-mid';
  return '';
}
function statusType(s: string): 'warning' | 'info' | 'success' {
  if (s === 'CLOSED') return 'success';
  if (s === 'RECTIFYING') return 'warning';
  return 'info';
}
</script>

<template>
  <section class="eb-card">
    <div class="eb-card-head">
      <div>
        <h3 class="eb-card-title">问题责任认定与廉洁从业小结</h3>
        <p class="eb-card-sub">
          按直接责任 / 主管责任 /
          领导责任统计并可下钻；「项目涉及金额」为决策合同口径，「问题金额」为审计认定口径，二者分列不混用。
        </p>
      </div>
      <div class="eb-card-extra">
        <NButton size="small" type="primary" ghost @click="exportFindings">导出问题责任 CSV</NButton>
        <NButton size="small" ghost @click="exportClues">导出廉洁线索 CSV</NButton>
      </div>
    </div>

    <div class="eb-kpi-row eb-u-fa3e1c7d">
      <div v-for="s in stats" :key="s.type" class="eb-kpi" :class="kpiClass(s.type, s.count)">
        <span class="eb-kpi-label">{{ RESP_TYPE_MAP[s.type] }}</span>
        <span class="eb-kpi-num">
          {{ s.count }}
          <small>项</small>
        </span>
        <span class="eb-kpi-foot">
          问题金额 {{ fmtWan(s.issueAmount) }} 万元 / 项目涉及 {{ fmtWan(s.projectAmount) }} 万元
        </span>
      </div>
      <div class="eb-kpi is-mid">
        <span class="eb-kpi-label">问题金额合计（认定口径）</span>
        <span class="eb-kpi-num">
          {{ fmtWan(totalIssue) }}
          <small>万元</small>
        </span>
        <span class="eb-kpi-foot">项目涉及金额合计 {{ fmtWan(totalProject) }} 万元</span>
      </div>
      <div class="eb-kpi">
        <span class="eb-kpi-label">未闭环问题</span>
        <span class="eb-kpi-num">
          {{ openCount }}
          <small>/ {{ findings.length }} 项</small>
        </span>
        <span class="eb-kpi-foot">含在途疑点需跟踪整改</span>
      </div>
    </div>

    <div class="eb-filter-bar">
      <div class="eb-seg" role="tablist" aria-label="按责任类型筛选">
        <button type="button" :class="{ 'is-active': filter === 'ALL' }" @click="filter = 'ALL'">
          全部 {{ countOf('ALL') }}
        </button>
        <button
          v-for="t in RESP_TYPE_ORDER"
          :key="t"
          type="button"
          :class="{ 'is-active': filter === t }"
          @click="filter = t"
        >
          {{ RESP_TYPE_MAP[t] }} {{ countOf(t) }}
        </button>
      </div>
      <span class="eb-filter-label">当前 {{ filtered.length }} 项</span>
    </div>

    <div class="eb-table-wrap">
      <table class="eb-table">
        <thead>
          <tr>
            <th>编号</th>
            <th class="eb-u-c1c4e59e">问题标题 / 描述</th>
            <th>关联权力</th>
            <th>责任类型</th>
            <th>严重度</th>
            <th>状态</th>
            <th>项目涉及金额(万元)</th>
            <th>问题金额(万元)</th>
            <th class="eb-u-b0627309">下钻</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="f in filtered" :key="f.id">
            <td class="eb-mono">{{ f.id }}</td>
            <td>
              <button type="button" class="eb-link eb-strong" @click="selectedId = f.id">
                {{ f.title }}
              </button>
              <div class="eb-u-28a5d25b">
                {{ f.description }}
              </div>
              <span v-if="f.provisional" class="eb-tag eb-tag-m eb-u-a18ac805">在途疑点 · 未计入台账已认定数</span>
            </td>
            <td class="eb-u-bd123a7f">
              {{ powerMap[f.powerId]?.name || f.powerId }}
            </td>
            <td>
              <span class="eb-tag" :class="respClass(f.responsibility)">{{ RESP_TYPE_MAP[f.responsibility] }}</span>
            </td>
            <td>
              <span class="eb-tag" :class="sevClass(f.severity)">{{ SEVERITY_MAP[f.severity] }}</span>
            </td>
            <td>
              <NTag size="small" :bordered="false" :type="statusType(f.status)">
                {{ FINDING_STATUS_MAP[f.status] }}
              </NTag>
            </td>
            <td class="eb-num">{{ fmtWan(f.projectAmountWan) }}</td>
            <td class="eb-num eb-strong">{{ fmtWan(f.issueAmountWan) }}</td>
            <td>
              <button type="button" class="eb-link" @click="selectedId = f.id">详情</button>
            </td>
          </tr>
          <tr v-if="!filtered.length">
            <td colspan="9" class="eb-empty">该责任类型下暂无问题记录</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="eb-u-b0043ef4">
      <div class="eb-card-title eb-u-d9b32f13">
        廉洁从业与信访线索小结（{{ clues.length }} 条 · 涉及金额 {{ fmtWan(clueIssueAmount) }} 万元）
      </div>
      <div class="eb-table-wrap">
        <table class="eb-table">
          <thead>
            <tr>
              <th>编号</th>
              <th>类型</th>
              <th class="eb-u-513ea216">线索标题 / 摘要</th>
              <th>来源 / 日期</th>
              <th>状态</th>
              <th>金额(万元)</th>
              <th class="eb-u-4694d62a">核查结果</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in clues" :key="c.id">
              <td class="eb-mono">{{ c.id }}</td>
              <td class="eb-nowrap">{{ c.type }}</td>
              <td>
                <div class="eb-strong">{{ c.title }}</div>
                <div class="eb-u-e70f5ab7">{{ c.summary }}</div>
              </td>
              <td>
                <div>{{ c.source }}</div>
                <div class="eb-mono">{{ c.receivedDate }}</div>
              </td>
              <td>
                <span class="eb-tag" :class="clueClass(c.status)">
                  {{ CLUE_STATUS_MAP[c.status] }}
                </span>
              </td>
              <td class="eb-num">{{ fmtWan(c.amountWan) }}</td>
              <td>{{ c.result }}</td>
            </tr>
            <tr v-if="!clues.length">
              <td colspan="7" class="eb-empty">本对象暂无廉洁从业与信访线索</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <NDrawer
      :show="selected !== null"
      :width="720"
      placement="right"
      @update:show="
        (v: boolean) => {
          if (!v) selectedId = null;
        }
      "
    >
      <NDrawerContent v-if="selected" closable>
        <div class="eb-drawer-section">
          <h4>{{ selected.title }}</h4>
          <dl class="eb-drawer-kv">
            <dt>问题编号</dt>
            <dd class="eb-mono">{{ selected.id }}</dd>
            <dt>责任类型</dt>
            <dd>
              <span class="eb-tag" :class="respClass(selected.responsibility)">
                {{ RESP_TYPE_MAP[selected.responsibility] }}
              </span>
            </dd>
            <dt>严重程度</dt>
            <dd>
              <span class="eb-tag" :class="sevClass(selected.severity)">{{ SEVERITY_MAP[selected.severity] }}</span>
            </dd>
            <dt>整改状态</dt>
            <dd>{{ FINDING_STATUS_MAP[selected.status] }}</dd>
            <dt>认定日期</dt>
            <dd>{{ selected.foundDate }}</dd>
            <dt>项目涉及金额</dt>
            <dd class="eb-num">
              {{ fmtWan(selected.projectAmountWan) }}
              万元（决策/合同/费用发生口径）
            </dd>
            <dt>问题金额</dt>
            <dd class="eb-num eb-strong">
              {{ fmtWan(selected.issueAmountWan) }}
              万元（审计认定违规/损失口径）
            </dd>
            <dt>关联权力</dt>
            <dd>{{ powerMap[selected.powerId]?.name || selected.powerId }}</dd>
            <dt>审计依据</dt>
            <dd>{{ selected.basis }}</dd>
          </dl>
        </div>
        <div class="eb-drawer-section">
          <h4>问题描述</h4>
          <p class="eb-u-c5d07fad">
            {{ selected.description }}
          </p>
        </div>
        <div class="eb-drawer-section">
          <h4>证据链（{{ selected.evidence.length }}）</h4>
          <ul class="eb-evidence-list">
            <li v-for="e in selected.evidence" :key="e">{{ e }}</li>
          </ul>
        </div>
        <div v-if="selectedDecisions.length" class="eb-drawer-section">
          <h4>关联决策事项</h4>
          <div v-for="d in selectedDecisions" :key="d.id" class="eb-hit-item eb-u-2937bfc9">
            <div class="eb-hit-head">
              <span class="eb-mono">{{ d.id }}</span>
              <span>{{ d.title }}</span>
            </div>
            <div class="eb-hit-detail">
              {{ d.meetingName || '无会议' }} {{ d.meetingDate }} · 项目涉及金额 {{ fmtWan(d.amountWan) }} 万元
            </div>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>
  </section>
</template>
