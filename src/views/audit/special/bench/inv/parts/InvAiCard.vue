<script setup lang="ts">
// 20261227：投资后评价 L1 —— 本地 AI 研判卡。
// 确定性规则结果由 inv-ai.ts 基于本页数据生成；只给建议、不修改业务事实，可导出 Word 草稿。
import { NButton, NTag } from 'naive-ui';
import type { AiSnapshot } from '../inv-ai';
import type { InvEvidenceItem } from '../inv-bench-data';
import { downloadWord, escapeHtml, fileStamp } from '../../../../demo/ext/depth-C10';

const props = defineProps<{ snapshot: AiSnapshot; evidence: InvEvidenceItem[] }>();

function riskClass(level: string): string {
  if (level === 'HIGH') return 'ib-high';
  if (level === 'MID') return 'ib-mid';
  return 'ib-low';
}

function riskTagType(level: string): 'error' | 'warning' | 'success' {
  if (level === 'HIGH') return 'error';
  if (level === 'MID') return 'warning';
  return 'success';
}

function exportDraft(): void {
  const s = props.snapshot;
  const riskHtml = s.risks
    .map(r => `<li><b>[${r.level}] ${escapeHtml(r.title)}</b><br/>${escapeHtml(r.detail)}</li>`)
    .join('');
  const evidenceRows = props.evidence
    .map(
      e =>
        `<tr><td>${escapeHtml(e.item)}</td><td>${e.status === 'READY' ? '已具备' : '待补充'}</td><td>${escapeHtml(e.source)}</td><td>${escapeHtml(e.note)}</td></tr>`
    )
    .join('');
  const outlineHtml = s.outline
    .map(
      sec => `<h3>${escapeHtml(sec.heading)}</h3><ul>${sec.points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`
    )
    .join('');
  const body = `
    <h2>一、AI 风险提示（本地确定性规则）</h2>
    <ul>${riskHtml}</ul>
    <h2>二、证据核验清单</h2>
    <table><thead><tr><th>证据项</th><th>状态</th><th>来源</th><th>说明</th></tr></thead><tbody>${evidenceRows}</tbody></table>
    <h2>三、后评价报告提纲草稿</h2>
    ${outlineHtml}
    <h2>四、研判结论草稿</h2>
    <p>${escapeHtml(s.conclusion)}</p>
    <p class="meta">声明：本草稿由前端演示数据经确定性规则生成，AI 只提供审计建议，不修改业务事实；正式结论以审计证据与复核为准。</p>`;
  downloadWord(`投资后评价AI研判草稿-${fileStamp()}.doc`, '投资后评价 AI 研判与报告提纲草稿（演示态）', body);
}
</script>

<template>
  <section id="ib-ai" class="ib-card">
    <div class="ib-card-hd">
      <div>
        <h3 class="ib-card-title">⑦ 本地 AI 研判卡（确定性规则 · 只读建议）</h3>
        <div class="ib-card-sub">
          基于本页项目、假设、现金流、里程碑、履职、预警与程序执行数据实时计算；不调用后端模型、不伪造查询。
        </div>
      </div>
      <div class="ib-card-actions">
        <NButton size="small" type="primary" ghost @click="exportDraft">导出 AI 研判 / 提纲 Word</NButton>
      </div>
    </div>

    <div class="ib-kpi-row ib-kpi-row-150">
      <div class="ib-kpi">
        <span class="ib-kpi-num" :class="snapshot.highHits ? 'ib-danger' : ''">{{ snapshot.risks.length }}</span>
        <span class="ib-kpi-label">规则提示条数</span>
      </div>
      <div class="ib-kpi">
        <span class="ib-kpi-num">{{ snapshot.highHits }}</span>
        <span class="ib-kpi-label">高风险预警命中</span>
      </div>
      <div class="ib-kpi">
        <span class="ib-kpi-num">{{ snapshot.overdueMilestones }}</span>
        <span class="ib-kpi-label">逾期里程碑</span>
      </div>
      <div class="ib-kpi">
        <span class="ib-kpi-num">{{ snapshot.checklistDone }}/{{ snapshot.checklistTotal }}</span>
        <span class="ib-kpi-label">程序已执行</span>
      </div>
      <div class="ib-kpi">
        <span class="ib-kpi-num">{{ snapshot.evidenceReady }}/{{ evidence.length }}</span>
        <span class="ib-kpi-label">证据已具备</span>
      </div>
    </div>

    <div class="ib-ai-grid">
      <div>
        <h4 class="ib-card-title ib-h4-tight">风险提示（带数字）</h4>
        <div v-for="(r, i) in snapshot.risks" :key="i" class="ib-ai-risk" :class="riskClass(r.level)">
          <span class="ib-dot" />
          <div>
            <b>
              <NTag size="tiny" :bordered="false" :type="riskTagType(r.level)" class="ib-mr-6">
                {{ r.level }}
              </NTag>
              {{ r.title }}
            </b>
            <p>{{ r.detail }}</p>
          </div>
        </div>
      </div>

      <div>
        <h4 class="ib-card-title ib-h4-tight">证据核验清单（已具备 / 待补充）</h4>
        <div class="ib-evidence-grid ib-evidence-single">
          <div v-for="e in evidence" :key="e.id" class="ib-evidence-item">
            <NTag size="tiny" :bordered="false" :type="e.status === 'READY' ? 'success' : 'error'" class="ib-flex-none">
              {{ e.status === 'READY' ? '已具备' : '待补充' }}
            </NTag>
            <div>
              <div class="ib-strong">{{ e.item }}</div>
              <div class="ib-muted">{{ e.source }} · {{ e.note }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="ib-mt-14">
      <h4 class="ib-card-title ib-h4-tight">后评价结论与报告提纲草稿</h4>
      <ol class="ib-outline">
        <li v-for="sec in snapshot.outline" :key="sec.heading">
          <b>{{ sec.heading }}</b>
          <ul>
            <li v-for="(p, i) in sec.points" :key="i">{{ p }}</li>
          </ul>
        </li>
      </ol>
      <div class="ib-disclaimer">
        AI 只给建议、不修改业务事实；本卡全部内容由本页演示数据经本地确定性规则生成，不代表后端模型或正式审计结论，关闭
        AI 不影响上方业务功能。
      </div>
    </div>
  </section>
</template>

<style scoped>
@media (max-width: 1100px) {
  .ib-ai-grid {
    grid-template-columns: 1fr !important;
  }
}
</style>
