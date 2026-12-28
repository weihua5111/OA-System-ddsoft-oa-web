<script setup lang="ts">
// 20261227-chenweihua：IT 审计标杆 —— ITGC 控制域测试矩阵（五域分组、展开底稿、筛选、下钻、CSV/Word 导出）。
import { computed, ref } from 'vue';
import { NButton, NInput, NSelect, NTag } from 'naive-ui';
import { exportTableCsv, fileStamp } from '../../../demo/ext/depth-C10';
import type { SpecialTypeDef } from '../../../demo/ext/special-expansion-types';
import { downloadItgcWord } from './it-bench-export';
import AuditFilterBar from '../../../components/AuditFilterBar.vue';
import {
  ITB_CONCLUSION_MAP,
  ITB_DOMAIN_MAP,
  ITB_DOMAIN_ORDER,
  type ItbControl,
  type ItbControlConclusion,
  type ItbDomain,
  type ItbHitCategory,
  itbStore
} from './it-bench-data';

const props = defineProps<{ cat?: SpecialTypeDef }>();
const emit = defineEmits<{
  (e: 'navigate', targetId: string): void;
  (e: 'drillHits', category: ItbHitCategory): void;
}>();

defineOptions({ name: 'ItbItgcMatrix' });

const domainFilter = ref<ItbDomain | 'ALL'>('ALL');
const conclusionFilter = ref<ItbControlConclusion | 'ALL'>('ALL');
const keyword = ref('');
const expandedIds = ref<string[]>([]);

const domainOptions = [
  { label: '全部控制域', value: 'ALL' },
  ...ITB_DOMAIN_ORDER.map(d => ({ label: ITB_DOMAIN_MAP[d], value: d }))
];
const conclusionOptions = [
  { label: '全部结论', value: 'ALL' },
  { label: ITB_CONCLUSION_MAP.EFFECTIVE, value: 'EFFECTIVE' },
  { label: ITB_CONCLUSION_MAP.EXCEPTION, value: 'EXCEPTION' },
  { label: ITB_CONCLUSION_MAP.NA, value: 'NA' }
];

const filtered = computed<ItbControl[]>(() => {
  const text = keyword.value.trim().toLowerCase();
  return itbStore.controls.filter(c => {
    if (domainFilter.value !== 'ALL' && c.domain !== domainFilter.value) return false;
    if (conclusionFilter.value !== 'ALL' && c.conclusion !== conclusionFilter.value) return false;
    if (text && ![c.code, c.name, c.procedure, c.exceptionSummary, c.owner].some(v => v.toLowerCase().includes(text))) {
      return false;
    }
    return true;
  });
});

const groups = computed(() =>
  ITB_DOMAIN_ORDER.map(domain => ({
    domain,
    name: ITB_DOMAIN_MAP[domain],
    rows: filtered.value.filter(c => c.domain === domain),
    total: itbStore.controls.filter(c => c.domain === domain).length,
    exceptions: itbStore.controls.filter(c => c.domain === domain && c.conclusion === 'EXCEPTION').length
  })).filter(g => g.rows.length > 0)
);

function toggleExpand(id: string): void {
  const idx = expandedIds.value.indexOf(id);
  if (idx >= 0) expandedIds.value.splice(idx, 1);
  else expandedIds.value.push(id);
}

function isOpen(id: string): boolean {
  return expandedIds.value.includes(id);
}

function conclusionTagType(c: ItbControlConclusion): 'success' | 'error' | 'default' {
  if (c === 'EFFECTIVE') return 'success';
  if (c === 'EXCEPTION') return 'error';
  return 'default';
}

function domainStat(domain: ItbDomain): { effective: number; exception: number; na: number } {
  const rows = itbStore.controls.filter(c => c.domain === domain);
  return {
    effective: rows.filter(c => c.conclusion === 'EFFECTIVE').length,
    exception: rows.filter(c => c.conclusion === 'EXCEPTION').length,
    na: rows.filter(c => c.conclusion === 'NA').length
  };
}

const DRILL_HIT_MAP: Record<string, ItbHitCategory> = {
  'ITGC-AC-02': 'RESIGNED',
  'ITGC-AC-03': 'SHARED_PRIV',
  'ITGC-AC-04': 'SOD'
};

function drillHit(code: string): void {
  const category = DRILL_HIT_MAP[code];
  if (category) emit('drillHits', category);
}

function exportCsv(): void {
  exportTableCsv(
    `ITGC控制测试矩阵_${fileStamp()}.csv`,
    [
      { title: '控制编号', key: 'code' },
      { title: '控制域', render: (r: ItbControl) => ITB_DOMAIN_MAP[r.domain] },
      { title: '控制点', key: 'name' },
      { title: '控制目标', key: 'objective' },
      { title: '测试程序', key: 'procedure' },
      { title: '样本', key: 'sample' },
      { title: '样本量', key: 'sampleSize' },
      { title: '测试日期', key: 'testedAt' },
      { title: '执行人', key: 'owner' },
      { title: '结论', render: (r: ItbControl) => ITB_CONCLUSION_MAP[r.conclusion] },
      { title: '例外数', key: 'exceptionCount' },
      { title: '例外摘要', key: 'exceptionSummary' },
      { title: '证据索引', render: (r: ItbControl) => r.evidence.join('；') },
      { title: '闭环状态', key: 'closure' }
    ],
    filtered.value
  );
}

function exportWord(): void {
  downloadItgcWord(itbStore, props.cat);
}
</script>

<template>
  <section id="itb-sec-gc" class="itb-panel">
    <div class="itb-panel-head">
      <div class="itb-title-wrap">
        <h3 class="itb-title">ITGC 控制域测试矩阵</h3>
        <span class="itb-sub">
          按访问管理 / 变更管理 / 程序开发 / 运维与备份 /
          接口与日志五域组织，覆盖控制点、测试程序、样本、结论与例外；点击控制行展开底稿与证据，可下钻账号命中与运维检查。
        </span>
      </div>
      <div class="itb-actions">
        <NButton size="small" @click="exportCsv">导出矩阵 CSV</NButton>
        <NButton size="small" type="primary" ghost @click="exportWord">导出 ITGC 结论 Word</NButton>
      </div>
    </div>

    <AuditFilterBar class="itb-toolbar">
      <NSelect v-model:value="domainFilter" size="small" :options="domainOptions" class="itb-w-150" />
      <NSelect v-model:value="conclusionFilter" size="small" :options="conclusionOptions" class="itb-w-130" />
      <NInput
        v-model:value="keyword"
        size="small"
        clearable
        class="itb-mw-260"
        placeholder="搜索编号 / 控制点 / 程序 / 例外 / 执行人"
      />
      <span class="itb-sub">当前筛选 {{ filtered.length }} / {{ itbStore.controls.length }} 项</span>
    </AuditFilterBar>

    <div v-if="groups.length">
      <div v-for="g in groups" :key="g.domain" class="itb-domain">
        <button
          type="button"
          class="itb-domain-head"
          @click="domainFilter = domainFilter === g.domain ? 'ALL' : g.domain"
        >
          <span class="itb-domain-name">{{ g.name }}</span>
          <span class="itb-domain-meta">
            <span>共 {{ g.total }} 项</span>
            <span class="itb-text-success">有效 {{ domainStat(g.domain).effective }}</span>
            <span v-if="domainStat(g.domain).exception" class="itb-text-error">
              例外 {{ domainStat(g.domain).exception }}
            </span>
            <span v-if="domainStat(g.domain).na">不适用 {{ domainStat(g.domain).na }}</span>
          </span>
          <span class="itb-domain-spacer" />
          <span class="itb-domain-caret" :class="{ 'is-open': domainFilter === g.domain }">▶</span>
        </button>

        <div v-for="c in g.rows" :key="c.id" class="itb-control">
          <div class="itb-control-row" @click="toggleExpand(c.id)">
            <div class="itb-control-code">{{ c.code }}</div>
            <div class="itb-control-name">{{ c.name }}</div>
            <div class="itb-control-proc">{{ c.procedure }}</div>
            <div class="itb-control-sample itb-col-sample">{{ c.sample }}</div>
            <div>
              <NTag size="small" :bordered="false" :type="conclusionTagType(c.conclusion)">
                {{ ITB_CONCLUSION_MAP[c.conclusion] }}
              </NTag>
              <div v-if="c.exceptionCount" class="itb-cell-sub itb-text-error">例外 {{ c.exceptionCount }} 项</div>
            </div>
            <div class="itb-control-code">
              {{ c.owner }}
              <br />
              {{ c.testedAt }}
            </div>
          </div>

          <div v-if="isOpen(c.id)" class="itb-control-detail">
            <div class="itb-detail-grid">
              <div class="itb-detail-item">
                <label>控制目标</label>
                <div>{{ c.objective }}</div>
              </div>
              <div class="itb-detail-item">
                <label>测试程序</label>
                <div>{{ c.procedure }}</div>
              </div>
              <div class="itb-detail-item">
                <label>样本与样本量</label>
                <div>{{ c.sample }}（{{ c.sampleSize }}）</div>
              </div>
              <div class="itb-detail-item">
                <label>证据索引</label>
                <ul class="itb-evidence-list">
                  <li v-for="e in c.evidence" :key="e">{{ e }}</li>
                </ul>
              </div>
            </div>
            <div v-if="c.exceptionSummary" class="itb-exception-box">
              <b>例外摘要：</b>
              {{ c.exceptionSummary }}
              <div class="itb-actions itb-mt-8">
                <NButton v-if="DRILL_HIT_MAP[c.code]" size="tiny" type="primary" @click.stop="drillHit(c.code)">
                  下钻账号命中明细
                </NButton>
                <NButton
                  v-if="c.domain === 'OPS' || c.domain === 'IFACE' || c.code === 'ITGC-CH-01'"
                  size="tiny"
                  @click.stop="emit('navigate', 'itb-sec-ops')"
                >
                  下钻变更运维检查
                </NButton>
                <NButton size="tiny" quaternary @click.stop="emit('navigate', 'itb-sec-hit')">查看账号权限模型</NButton>
              </div>
            </div>
            <div v-else class="itb-sub">本控制未发现例外，测试结论为运行有效 / 不适用。</div>
          </div>
        </div>
      </div>
    </div>
    <div v-else class="itb-empty">当前筛选条件下没有控制项，请调整筛选。</div>
  </section>
</template>

<style scoped src="./it-bench.css"></style>
