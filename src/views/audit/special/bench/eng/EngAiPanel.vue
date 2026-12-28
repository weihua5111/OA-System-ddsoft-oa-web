<script setup lang="ts">
// 20261227：L1 工程审计标杆 —— 本地 AI 研判卡。
// 不调用后端模型：全部结论由 eng-data.ts 基于本页演示数据的确定性规则计算；
// AI 只给建议、不修改业务事实；可一键导出报告草稿 / 底稿提纲 Word(.doc)。
import { computed } from 'vue';
import { NButton } from 'naive-ui';
import { toastOk } from '../../../feedback';
import { downloadWord, fileStamp } from '../../../demo/ext/depth-C10';
import { buildEngAiSnapshot, buildEngOutlineBodyHtml, buildEngReportBodyHtml } from './eng-data';

defineOptions({ name: 'EngAiPanel' });

const snap = computed(() => buildEngAiSnapshot());

function riskCls(level: string): string {
  if (level === 'HIGH') return 'engb-risk-high';
  if (level === 'MID') return 'engb-risk-mid';
  return 'engb-risk-low';
}

function riskText(level: string): string {
  if (level === 'HIGH') return '高风险';
  if (level === 'MID') return '中风险';
  return '低风险';
}

function exportReport(): void {
  downloadWord(
    `工程审计报告草稿-AI研判-${fileStamp()}.doc`,
    `${snap.value.catalogName}专项审计报告（AI 研判草稿）`,
    buildEngReportBodyHtml()
  );
  toastOk('已导出审计报告草稿（Word .doc，真实 Blob 下载）');
}

function exportOutline(): void {
  downloadWord(
    `工程审计底稿提纲-AI研判-${fileStamp()}.doc`,
    `${snap.value.catalogName}审计报告 / 底稿提纲（AI 草稿）`,
    buildEngOutlineBodyHtml()
  );
  toastOk('已导出审计报告 / 底稿提纲（Word .doc）');
}
</script>

<template>
  <section id="engb-ai" class="engb-card">
    <header class="engb-sec-head">
      <div>
        <h2 class="engb-sec-title">本地 AI 研判卡 · 风险提示 / 证据核验 / 报告提纲</h2>
        <p class="engb-sec-sub">
          基于本页演示数据由确定性规则实时计算（生成时间 {{ snap.generatedAt }}），
          <b>不伪造后端调用、不修改任何业务事实</b>
          ；关闭或移除本卡不影响其他业务功能。
        </p>
      </div>
      <div class="engb-sec-extra">
        <NButton size="small" @click="exportOutline">导出底稿提纲 Word</NButton>
        <NButton size="small" type="primary" @click="exportReport">导出审计报告草稿 Word</NButton>
      </div>
    </header>

    <div class="engb-disclosure engb-inl-1">
      <span>AI</span>
      <span>
        <b>AI 只给建议、不修改业务事实。</b>
        本卡为前端演示态确定性规则输出，风险金额均为扫描 / 测算口径，
        不构成审计结论；正式报告须经审计组取证、复核与被审计单位征求意见后出具。
      </span>
    </div>

    <div class="engb-grid engb-grid-2 engb-inl-1">
      <div class="engb-block">
        <label>风险提示（带本页数字）</label>
        <div class="engb-inl-2">
          <div v-for="(r, i) in snap.risks" :key="i" class="engb-ai-risk" :class="riskCls(r.level)">
            <div class="engb-ai-risk-title">
              <span
                class="engb-tag engb-inl-3"
                :class="r.level === 'HIGH' ? 'engb-tag-high' : r.level === 'MID' ? 'engb-tag-mid' : 'engb-tag-low'"
              >
                {{ riskText(r.level) }}
              </span>
              {{ r.title }}
            </div>
            <div class="engb-ai-risk-detail">{{ r.detail }}</div>
          </div>
        </div>
      </div>

      <div class="engb-block">
        <label>证据核验清单（已具备 / 待补充）</label>
        <div class="engb-grid engb-grid-2 engb-inl-4">
          <div class="engb-evidence-col">
            <h4>已具备（本页数据可索引）</h4>
            <div v-for="e in snap.evidence.filter(x => x.status === 'READY')" :key="e.item" class="engb-evidence-item">
              <span class="engb-evidence-dot ready" />
              <span>
                <b>{{ e.item }}</b>
                <br />
                <span class="engb-cell-sub">来源：{{ e.source }}</span>
              </span>
            </div>
          </div>
          <div class="engb-evidence-col">
            <h4>待补充（需现场 / 跨部门取证）</h4>
            <div v-for="e in snap.evidence.filter(x => x.status === 'TODO')" :key="e.item" class="engb-evidence-item">
              <span class="engb-evidence-dot todo" />
              <span>
                <b>{{ e.item }}</b>
                <br />
                <span class="engb-cell-sub">来源：{{ e.source }}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="engb-block">
      <label>审计报告 / 底稿提纲草稿（可一键导出 Word）</label>
      <div class="engb-outline">
        <div v-for="sec in snap.outline" :key="sec.heading" class="engb-outline-sec">
          <h4>{{ sec.heading }}</h4>
          <ul>
            <li v-for="(p, i) in sec.points" :key="i">{{ p }}</li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>
