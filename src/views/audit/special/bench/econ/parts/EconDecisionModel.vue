<script setup lang="ts">
// 20261227：经济责任审计标杆专版 —— “三重一大”决策台账与合规性校验模型。
// 本地确定性规则引擎（econ-data.validateDecisionList）输出命中明细与证据链，支持按命中类型筛选、下钻与 CSV 导出。
import { computed, ref } from 'vue';
import { NButton, NDrawer, NDrawerContent, NSelect } from 'naive-ui';
import { toastOk } from '../../../../feedback';
import AuditGlyph from '../../../../components/AuditGlyph.vue';
import { exportDecisionsCsv } from '../econ-export';
import {
  type EconDecision,
  type EconHit,
  type EconHitCode,
  type EconLeader,
  HIT_META,
  POST_EVAL_MAP,
  fmtWan
} from '../econ-data';

const props = defineProps<{
  leader: EconLeader;
  decisions: EconDecision[];
  hitIndex: Record<string, EconHit[]>;
}>();

const hitCode = ref<string>('ALL');
const selectedId = ref<string | null>(null);

const codeOptions = computed(() => {
  const present = new Set<EconHitCode>();
  props.decisions.forEach(d => (props.hitIndex[d.id] || []).forEach(h => present.add(h.code)));
  const options = [
    { label: '全部决策', value: 'ALL' },
    { label: '仅看命中事项', value: 'HIT' }
  ];
  Array.from(present).forEach(code => {
    options.push({ label: HIT_META[code].label, value: code });
  });
  return options;
});

const filtered = computed(() =>
  props.decisions.filter(d => {
    const hs = props.hitIndex[d.id] || [];
    if (hitCode.value === 'HIT') return hs.length > 0;
    if (hitCode.value !== 'ALL') return hs.some(h => h.code === hitCode.value);
    return true;
  })
);

const summary = computed(() => {
  const allHits = props.decisions.flatMap(d => props.hitIndex[d.id] || []);
  const high = allHits.filter(h => h.level === 'HIGH').length;
  const highAmount = props.decisions
    .filter(d => (props.hitIndex[d.id] || []).some(h => h.level === 'HIGH'))
    .reduce((s, d) => s + d.amountWan, 0);
  return {
    total: props.decisions.length,
    hits: allHits.length,
    high,
    highAmount
  };
});

const selected = computed(() => props.decisions.find(d => d.id === selectedId.value) || null);
const selectedHits = computed(() => (selected.value ? props.hitIndex[selected.value.id] || [] : []));

function exportCsv(): void {
  if (!filtered.value.length) {
    toastOk('当前筛选结果为空，无可导出数据');
    return;
  }
  exportDecisionsCsv(props.leader, filtered.value, props.hitIndex);
  toastOk(`已按当前筛选导出 ${filtered.value.length} 项决策台账（CSV，含 BOM）`);
}

function mark(ok: boolean, label: string): string {
  return ok ? `已${label}` : `未${label}`;
}

const HIT_CLASS: Record<string, string> = {
  HIGH: 'eb-tag-h',
  MID: 'eb-tag-m',
  LOW: 'eb-tag-l'
};
const HIT_TEXT: Record<string, string> = {
  HIGH: '高风险',
  MID: '中风险',
  LOW: '低风险'
};
function hitClass(level: string): string {
  return HIT_CLASS[level] || 'eb-tag-neutral';
}
function hitLevelText(level: string): string {
  return HIT_TEXT[level] || '提示';
}
</script>

<template>
  <section class="eb-card">
    <div class="eb-card-head">
      <div>
        <h3 class="eb-card-title">“三重一大”决策台账与合规性校验模型</h3>
        <p class="eb-card-sub">
          校验前置研究 / 法律审查 / 集体决策 / 会议纪要 / 表决人数 / 审批权限 / 先执行后补会 / 招标倒置 / 拆分规避 /
          后评估；金额为
          <b>项目涉及金额（决策口径）</b>
          。
        </p>
      </div>
      <div class="eb-card-extra">
        <NButton size="small" type="primary" ghost @click="exportCsv">导出筛选结果 CSV</NButton>
      </div>
    </div>

    <div class="eb-kpi-row eb-u-fa3e1c7d">
      <div class="eb-kpi">
        <span class="eb-kpi-label">抽查决策事项</span>
        <span class="eb-kpi-num">
          {{ summary.total }}
          <small>项</small>
        </span>
        <span class="eb-kpi-foot">覆盖党委会 / 总办会 / 传签</span>
      </div>
      <div class="eb-kpi is-high">
        <span class="eb-kpi-label">模型命中异常</span>
        <span class="eb-kpi-num">
          {{ summary.hits }}
          <small>条</small>
        </span>
        <span class="eb-kpi-foot">按决策事项逐条校验</span>
      </div>
      <div class="eb-kpi is-high">
        <span class="eb-kpi-label">高风险命中</span>
        <span class="eb-kpi-num">
          {{ summary.high }}
          <small>条</small>
        </span>
        <span class="eb-kpi-foot">含未上会 / 越权 / 程序倒置</span>
      </div>
      <div class="eb-kpi is-mid">
        <span class="eb-kpi-label">高风险事项涉及金额</span>
        <span class="eb-kpi-num">
          {{ fmtWan(summary.highAmount) }}
          <small>万元</small>
        </span>
        <span class="eb-kpi-foot">项目涉及金额口径，非问题金额</span>
      </div>
    </div>

    <div class="eb-filter-bar">
      <span class="eb-filter-label">命中类型筛选：</span>
      <NSelect v-model:value="hitCode" size="small" :options="codeOptions" class="eb-u-1ff62d9d" />
      <span class="eb-filter-label">当前 {{ filtered.length }} / {{ decisions.length }} 项</span>
    </div>

    <div class="eb-table-wrap">
      <table class="eb-table">
        <thead>
          <tr>
            <th>编号</th>
            <th class="eb-u-513ea216">决策事项</th>
            <th>类别</th>
            <th class="eb-u-438700fa">会议 / 日期</th>
            <th>项目金额(万元)</th>
            <th class="eb-u-b66caf85">程序要素</th>
            <th class="eb-u-4694d62a">校验命中</th>
            <th class="eb-u-f95ebd2a">详情</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="d in filtered" :key="d.id">
            <td class="eb-mono">{{ d.id }}</td>
            <td>
              <button type="button" class="eb-link eb-strong" @click="selectedId = d.id">
                {{ d.title }}
              </button>
              <div class="eb-mono eb-u-f005b881">执行 {{ d.execDate }} · {{ d.status }}</div>
            </td>
            <td class="eb-nowrap">{{ d.category }}</td>
            <td>
              <div>{{ d.meetingName || '无会议（传签/未上会）' }}</div>
              <div class="eb-mono">{{ d.meetingDate || '—' }}</div>
            </td>
            <td class="eb-num">{{ fmtWan(d.amountWan) }}</td>
            <td>
              <div class="eb-u-67266988">
                <span
                  :style="{
                    color: d.preReview ? 'var(--pv-success)' : 'var(--pv-error)'
                  }"
                >
                  {{ mark(d.preReview, '前置') }}
                </span>
                <span
                  :style="{
                    color: d.legalReview ? 'var(--pv-success)' : 'var(--pv-error)'
                  }"
                >
                  {{ mark(d.legalReview, '法审') }}
                </span>
                <span
                  :style="{
                    color: d.collective ? 'var(--pv-success)' : 'var(--pv-error)'
                  }"
                >
                  {{ mark(d.collective, '集体') }}
                </span>
                <span
                  :style="{
                    color: d.minutesComplete ? 'var(--pv-success)' : 'var(--pv-error)'
                  }"
                >
                  {{ mark(d.minutesComplete, '纪要') }}
                </span>
              </div>
              <div class="eb-mono eb-u-1d1dc4d1">
                表决 {{ d.voteFor }}/{{ d.requiredAttendees }} ·
                {{ POST_EVAL_MAP[d.postEval] }}
              </div>
            </td>
            <td>
              <div v-if="(hitIndex[d.id] || []).length" class="eb-u-5e254dbb">
                <span v-for="h in hitIndex[d.id]" :key="h.code" class="eb-tag" :class="hitClass(h.level)">
                  {{ h.label }}
                </span>
              </div>
              <span v-else class="eb-tag eb-tag-ok">未命中</span>
            </td>
            <td>
              <button type="button" class="eb-link" @click="selectedId = d.id">证据链</button>
            </td>
          </tr>
          <tr v-if="!filtered.length">
            <td colspan="8" class="eb-empty">当前筛选条件下无决策事项</td>
          </tr>
        </tbody>
      </table>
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
            <dt>决策编号</dt>
            <dd class="eb-mono">{{ selected.id }}</dd>
            <dt>事项类别</dt>
            <dd>{{ selected.category }}</dd>
            <dt>会议</dt>
            <dd>{{ selected.meetingName || '无会议记录' }}（{{ selected.meetingDate || '无日期' }}）</dd>
            <dt>执行日期</dt>
            <dd>{{ selected.execDate }} · {{ selected.status }}</dd>
            <dt>项目涉及金额</dt>
            <dd class="eb-num">{{ fmtWan(selected.amountWan) }} 万元（决策口径）</dd>
            <dt>本级权限</dt>
            <dd class="eb-num">{{ fmtWan(selected.authorityLimitWan) }} 万元</dd>
            <dt>参会/表决</dt>
            <dd>
              {{ selected.attendees }}/{{ selected.requiredAttendees }} 人；同意 {{ selected.voteFor }}、反对
              {{ selected.voteAgainst }}、弃权
              {{ selected.voteAbstain }}
            </dd>
            <dt>后评估</dt>
            <dd>{{ POST_EVAL_MAP[selected.postEval] }}</dd>
            <dt v-if="selected.note">审计备注</dt>
            <dd v-if="selected.note">{{ selected.note }}</dd>
          </dl>
        </div>

        <div class="eb-drawer-section">
          <h4>合规校验命中明细（{{ selectedHits.length }}）</h4>
          <div v-if="!selectedHits.length" class="eb-note">该事项未命中本地规则，仍需结合访谈与原件复核。</div>
          <div v-for="h in selectedHits" :key="h.code" class="eb-hit-item eb-u-d51702bf" :class="`is-${h.level}`">
            <div class="eb-hit-head">
              <span class="eb-tag" :class="hitClass(h.level)">{{ hitLevelText(h.level) }}</span>
              <span>{{ h.label }}</span>
            </div>
            <div class="eb-hit-detail">{{ h.detail }}</div>
            <div class="eb-hit-evidence">证据：{{ h.evidence.join('；') }}</div>
          </div>
        </div>

        <div class="eb-drawer-section">
          <h4>证据链材料清单</h4>
          <ul class="eb-evidence-list">
            <li v-for="e in selected.evidence" :key="e.name">
              <span
                :style="{
                  color: e.present ? 'var(--pv-success)' : 'var(--pv-error)'
                }"
              >
                <AuditGlyph :name="e.present ? 'check' : 'cross'" :size="14" />
              </span>
              {{ e.name }}
              <span class="eb-mono">（{{ e.source }}）</span>
              <span v-if="!e.present" class="eb-tag eb-tag-h eb-u-da472840">缺失</span>
            </li>
          </ul>
        </div>
      </NDrawerContent>
    </NDrawer>
  </section>
</template>
