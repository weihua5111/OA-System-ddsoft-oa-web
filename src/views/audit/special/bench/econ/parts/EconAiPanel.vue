<script setup lang="ts">
// 20261227：经济责任审计标杆专版 —— 本地 AI 研判卡。
// 全部结论由 econ-data.buildEconAiSnapshot 的确定性规则基于本页演示数据生成，不请求后端、不伪造模型；
// AI 只给建议、不修改业务事实；关闭本卡不影响任何业务功能。草稿可导出 Word（由父组件统一拼装下载）。
import { NButton, NTag } from 'naive-ui';
import AuditGlyph from '../../../../components/AuditGlyph.vue';
import type { EconAiSnapshot } from '../econ-data';

defineProps<{ snapshot: EconAiSnapshot }>();
const emit = defineEmits<{ (e: 'exportWord'): void }>();

const LEVEL_TEXT: Record<string, string> = {
  HIGH: '高风险',
  MID: '中风险',
  LOW: '低风险'
};
const LEVEL_CLASS: Record<string, string> = {
  HIGH: 'eb-tag-h',
  MID: 'eb-tag-m',
  LOW: 'eb-tag-ok'
};

function levelText(l: string): string {
  return LEVEL_TEXT[l] || '风险';
}
function levelClass(l: string): string {
  return LEVEL_CLASS[l] || 'eb-tag-neutral';
}
</script>

<template>
  <section class="eb-card eb-ai-card">
    <div class="eb-card-head">
      <div>
        <h3 class="eb-card-title">本地 AI 研判卡（确定性规则 · 只读建议）</h3>
        <p class="eb-card-sub">
          生成时间 {{ snapshot.generatedAt }} · 基于当前领导人员的决策、问题、线索与评分数据实时计算
        </p>
      </div>
      <div class="eb-card-extra">
        <NButton size="small" type="primary" @click="emit('exportWord')">导出报告/底稿提纲 Word</NButton>
      </div>
    </div>

    <div class="eb-ai-disclaimer eb-u-fa3e1c7d">
      <AuditGlyph name="warn" :size="15" />
      <span>
        本卡为
        <b>前端本地确定性规则</b>
        输出的审计建议与草稿提纲，不调用后端模型、不修改任何业务字段或台账数据； AI
        只给建议，正式审计结论须经审计组取证、复核与征求意见。关闭/移除本卡后，页面台账、校验、筛选与导出功能不受影响。
      </span>
    </div>

    <p class="eb-note eb-u-979c241c">{{ snapshot.summary }}</p>

    <div class="eb-grid-2 eb-u-6179637e">
      <div>
        <div class="eb-card-title eb-u-d9b32f13">风险提示（带数字与证据）</div>
        <div v-for="(r, i) in snapshot.risks" :key="`risk-${i}`" class="eb-ai-risk" :class="`is-${r.level}`">
          <h5>
            <span class="eb-tag eb-u-487b71ac" :class="levelClass(r.level)">
              {{ levelText(r.level) }}
            </span>
            {{ r.title }}
          </h5>
          <p>{{ r.detail }}</p>
          <ul>
            <li v-for="(e, j) in r.evidence" :key="j">{{ e }}</li>
          </ul>
        </div>
      </div>

      <div>
        <div class="eb-card-title eb-u-d9b32f13">证据核验清单（已具备 / 待补充）</div>
        <div class="eb-evidence-grid eb-u-d7614df5">
          <div v-for="(e, i) in snapshot.evidence" :key="`ev-${i}`" class="eb-evidence-cell">
            <span class="eb-tag eb-u-394df2c9" :class="e.status === '已具备' ? 'eb-tag-ok' : 'eb-tag-h'">
              {{ e.status }}
            </span>
            <div>
              <div class="eb-ev-name">{{ e.item }}</div>
              <div class="eb-ev-src">{{ e.source }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="eb-card-title eb-u-d9b32f13">评价结论 / 底稿提纲草稿（可导出 Word）</div>
    <div class="eb-table-wrap eb-u-f5c494b0">
      <h4 class="eb-u-30175a50">{{ snapshot.outline.title }}</h4>
      <div v-for="s in snapshot.outline.sections" :key="s.heading" class="eb-u-a7409f75">
        <div class="eb-u-744f8908">{{ s.heading }}</div>
        <ul class="eb-outline">
          <li v-for="(p, i) in s.points" :key="i">{{ p }}</li>
        </ul>
      </div>
    </div>

    <div class="eb-u-bf2a3691">
      <NTag size="small" :bordered="false" type="info">确定性规则</NTag>
      <NTag size="small" :bordered="false" type="success">只读建议</NTag>
      <NTag size="small" :bordered="false" type="default">不伪造后端调用</NTag>
      <NTag size="small" :bordered="false" type="warning">演示内存态 · 刷新复位</NTag>
    </div>
  </section>
</template>
