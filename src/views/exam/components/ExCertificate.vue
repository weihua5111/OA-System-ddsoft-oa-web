<script setup lang="ts">
// 20261115-chenweihua：证书渲染（模板正文占位符替换 + 编号 + 验真标记 + 打印下载）。
// 依赖：types/api/exam、demo/store、logic/certificate。被依赖：我的证书、证书管理。
import { computed } from 'vue';
import type { Certificate } from '@/types/api/exam';
import { db } from '../demo/store';
import { renderCertBody, validateCertNo } from '../demo/logic/certificate';

const props = defineProps<{ cert: Certificate }>();

const template = computed(() => db.certTemplates.find(t => t.id === props.cert.templateId));
const candidate = computed(() => db.candidates.find(c => c.id === props.cert.candidateId));
const exam = computed(() => db.exams.find(e => e.id === props.cert.examId));
const score = computed(() => db.scores.find(s => s.id === props.cert.scoreId));
const valid = computed(() => validateCertNo(props.cert.certNo) && props.cert.status === 'valid');
const dateStr = computed(() => new Date(props.cert.issuedAt).toLocaleDateString('zh-CN'));
const body = computed(() =>
  template.value
    ? renderCertBody(template.value, {
        name: candidate.value?.name ?? '',
        exam: exam.value?.name ?? '',
        score: score.value?.totalScore ?? 0,
        date: dateStr.value
      })
    : ''
);

function print(): void {
  window.print();
}
</script>

<template>
  <div class="ex-cert" :class="{ revoked: cert.status === 'revoked' }">
    <div class="cert-border">
      <div class="cert-head">
        <svg
          viewBox="0 0 24 24"
          width="32"
          height="32"
          fill="none"
          stroke="rgb(var(--primary-color))"
          stroke-width="1.6"
        >
          <path d="M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14M8.21 13.89 7 23l5-3 5 3-1.21-9.12" />
        </svg>
        <h2>{{ template?.title ?? '证书' }}</h2>
      </div>
      <p class="cert-body">{{ body }}</p>
      <div class="cert-foot">
        <div class="cert-issuer">
          <strong>{{ template?.issuer }}</strong>
          <span>{{ dateStr }}</span>
        </div>
        <div class="cert-no">
          <span class="no-label">证书编号</span>
          <span class="no-value">{{ cert.certNo }}</span>
          <span class="no-check" :class="valid ? 'ok' : 'bad'">{{ valid ? '✓ 验真通过' : '✗ 已撤销/无效' }}</span>
        </div>
      </div>
      <div v-if="cert.status === 'revoked'" class="cert-revoked">已撤销</div>
    </div>
    <div class="cert-actions">
      <NButton size="small" @click="print">打印 / 下载 PDF</NButton>
    </div>
  </div>
</template>

<style scoped>
.ex-cert {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.cert-border {
  position: relative;
  border: 2px solid rgb(var(--primary-color) / 0.4);
  border-radius: 6px;
  padding: 32px;
  background: var(--ex-surface);
  outline: 1px solid rgb(var(--primary-color) / 0.15);
  outline-offset: -8px;
}
.cert-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-bottom: 24px;
}
.cert-head h2 {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  letter-spacing: 0.1em;
  color: var(--ex-text);
}
.cert-body {
  font-size: 14px;
  line-height: 2;
  color: var(--ex-text);
  text-indent: 2em;
  min-height: 80px;
  margin: 0 0 32px;
}
.cert-foot {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
}
.cert-issuer {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  color: var(--ex-text-2);
}
.cert-issuer strong {
  font-size: 14px;
  color: var(--ex-text);
}
.cert-no {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}
.no-label {
  font-size: 11px;
  color: var(--ex-faint);
}
.no-value {
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ex-text);
}
.no-check {
  font-size: 11px;
}
.no-check.ok {
  color: var(--ex-success);
}
.no-check.bad {
  color: var(--ex-error);
}
.cert-revoked {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%) rotate(-18deg);
  font-size: 32px;
  font-weight: 600;
  color: rgb(var(--error-color) / 0.35);
  border: 3px solid rgb(var(--error-color) / 0.35);
  border-radius: 6px;
  padding: 4px 20px;
  pointer-events: none;
}
.ex-cert.revoked .cert-border {
  opacity: 0.7;
}
.cert-actions {
  display: flex;
  justify-content: flex-end;
}
@media print {
  .cert-actions {
    display: none;
  }
}
</style>
