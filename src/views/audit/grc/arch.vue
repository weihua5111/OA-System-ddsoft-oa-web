<script setup lang="ts">
// 20261225-chenweihua：FE-W31-01 GRC 架构总览。
// 四层架构卡片（职责 / 组件数 / 成熟度）+ 能力 × 组件覆盖矩阵（纯 CSS 色点）+ 架构演进时间线；层详情抽屉。
import { computed, defineOptions, h, onMounted, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcArchMainApi } from '../api/grc-arch-main-ext-api';
import { errText } from '../feedback';
import type { ArchCoverage, ArchLayer, ArchMatrixRow, ArchOverview, DomainKey } from '../demo/ext/grc-arch-main';
import { DOMAIN_MAP } from '../demo/ext/grc-arch-main';
import PageAiAdvice from '../components/PageAiAdvice.vue';

defineOptions({ name: 'AuditGrcArch' });

const loading = ref(false);
const err = ref('');
const overview = ref<ArchOverview | null>(null);
const detailShow = ref(false);
const detail = ref<ArchLayer | null>(null);

const domainKeys = computed<DomainKey[]>(() => Object.keys(DOMAIN_MAP) as DomainKey[]);

const coverageMeta: Record<ArchCoverage, { tag: 'success' | 'warning' | 'default'; dot: string; label: string }> = {
  COVERED: { tag: 'success', dot: 'var(--pv-success)', label: '已覆盖' },
  PARTIAL: { tag: 'warning', dot: 'var(--pv-warning)', label: '部分覆盖' },
  MISSING: { tag: 'default', dot: 'var(--pv-faint)', label: '未覆盖' }
};

function cellMeta(covered: ArchCoverage): { tag: 'success' | 'warning' | 'default'; dot: string; label: string } {
  return coverageMeta[covered];
}

const matrixColumns = computed(() => [
  {
    title: '系统组件',
    key: 'component',
    width: 200,
    render: (row: ArchMatrixRow) => h('span', { class: 'row-component' }, row.component)
  },
  ...domainKeys.value.map(d => ({
    title: DOMAIN_MAP[d],
    key: d,
    align: 'center' as const,
    render: (row: ArchMatrixRow) =>
      h(NTag, { size: 'tiny', bordered: false, type: cellMeta(row.cells[d]).tag }, () => [
        h('span', { class: 'dot-cell', style: { background: cellMeta(row.cells[d]).dot } }),
        cellMeta(row.cells[d]).label
      ])
  }))
]);

function maturityDots(): number[] {
  return [1, 2, 3, 4, 5];
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    overview.value = await grcArchMainApi.arch.overview();
  } catch (e) {
    err.value = errText(e);
    overview.value = null;
  } finally {
    loading.value = false;
  }
}

function openDetail(layer: ArchLayer): void {
  detail.value = layer;
  detailShow.value = true;
}

onMounted(load);
</script>

<template>
  <AuditPage title="GRC 架构总览" desc="治理层 / 管理层 / 执行层 / 数据层四层架构、能力组件覆盖矩阵与架构演进路径">
    <PageAiAdvice page-key="grc/arch" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div v-if="overview" class="layer-grid">
        <PanelCard v-for="layer in overview.layers" :key="layer.id" :title="layer.name" :extra="layer.en">
          <p class="layer-duty">{{ layer.duty }}</p>
          <div class="layer-meta">
            <span class="meta-item">组件 {{ layer.componentCount }} 项</span>
            <span class="meta-item">
              成熟度
              <span class="dots">
                <i v-for="n in maturityDots()" :key="n" class="dot" :class="{ on: n <= layer.maturity }"></i>
              </span>
            </span>
          </div>
          <ul class="layer-components">
            <li v-for="c in layer.components" :key="c.name">
              <span class="lc-name">{{ c.name }}</span>
              <span class="lc-desc">{{ c.desc }}</span>
            </li>
          </ul>
          <NEmpty v-if="!layer.components.length" description="暂无层内组件" size="small" />
          <NButton text type="primary" size="tiny" @click="openDetail(layer)">查看层内组件</NButton>
        </PanelCard>
      </div>

      <PanelCard title="能力 × 组件覆盖矩阵" extra="治理 / 风险 / 内控 / 合规 / 审计 五域覆盖情况">
        <NDataTable
          class="dt matrix-tbl"
          :columns="matrixColumns"
          :data="overview?.matrix || []"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ArchMatrixRow) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无覆盖矩阵数据" size="small" />
          </template>
        </NDataTable>
      </PanelCard>

      <PanelCard title="架构演进时间线" extra="2023—2027 建设路径">
        <div class="timeline">
          <div v-for="node in overview?.timeline || []" :key="node.year" class="tl-node">
            <div class="tl-year">{{ node.year }}</div>
            <div class="tl-body">
              <div class="tl-title">{{ node.title }}</div>
              <div class="tl-note">{{ node.note }}</div>
            </div>
          </div>
          <NEmpty v-if="!overview?.timeline?.length" description="暂无演进时间线" size="small" />
        </div>
      </PanelCard>
    </NSpin>

    <NDrawer v-model:show="detailShow" :width="560" placement="right">
      <NDrawerContent v-if="detail" :title="`${detail.name} · ${detail.en}`" closable>
        <div class="d-block">
          <label>层职责</label>
          <p>{{ detail.duty }}</p>
        </div>
        <div class="d-block">
          <label>组件清单（{{ detail.components.length }}）</label>
          <ul class="detail-components">
            <li v-for="c in detail.components" :key="c.name">
              <span class="lc-name">{{ c.name }}</span>
              <span class="lc-desc">{{ c.desc }}</span>
            </li>
          </ul>
          <NEmpty v-if="!detail.components.length" description="暂无组件清单" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.layer-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
}
.layer-duty {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.layer-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.dots {
  display: inline-flex;
  gap: 4px;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--pv-faint);
}
.dot.on {
  background: var(--pv-primary);
}
.layer-components {
  margin: 0 0 12px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.layer-components li {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.lc-name {
  font-size: 12px;
  color: var(--pv-text);
}
.lc-desc {
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.tbl th {
  padding: 10px 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.tbl td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
}
.tbl tbody tr:last-child td {
  border-bottom: 0;
}
.center {
  text-align: center;
}
.row-component {
  min-width: 180px;
  color: var(--pv-text);
}
.dot-cell {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  margin-right: 4px;
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.tl-node {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}
.tl-year {
  flex: 0 0 64px;
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
}
.tl-body {
  flex: 1;
  min-width: 0;
  padding-left: 16px;
  border-left: 1px solid var(--pv-border-soft);
}
.tl-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.tl-note {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-muted);
  line-height: 1.6;
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.6;
}
.detail-components {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
</style>
