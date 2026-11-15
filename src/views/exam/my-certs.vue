<script setup lang="ts">
// 20261115-chenweihua：我的证书（考生视角：证书列表 + 渲染 + 验真 + 打印下载）。
// 依赖：demo/store、ExPage/ExCertificate。
import { computed, ref } from 'vue';
import type { Certificate } from '@/types/api/exam';
import { currentCandidateId, db } from './demo/store';
import ExPage from './components/ExPage.vue';
import ExCertificate from './components/ExCertificate.vue';

const my = computed(() => db.certificates.filter(c => c.candidateId === currentCandidateId.value));
const active = ref<Certificate | null>(null);
function open(cert: Certificate): void {
  active.value = cert;
}
</script>

<template>
  <ExPage title="我的证书" :desc="`共 ${my.length} 张 · 及格自动颁发，编号可验真`">
    <NEmpty v-if="my.length === 0" description="还没有证书，通过考试后自动颁发" />
    <div v-else class="cert-grid">
      <button
        v-for="c in my"
        :key="c.id"
        class="cert-item"
        :class="{ revoked: c.status === 'revoked' }"
        @click="open(c)"
      >
        <svg
          viewBox="0 0 24 24"
          width="28"
          height="28"
          fill="none"
          stroke="rgb(var(--primary-color))"
          stroke-width="1.6"
        >
          <path d="M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14M8.21 13.89 7 23l5-3 5 3-1.21-9.12" />
        </svg>
        <span class="cert-no">{{ c.certNo }}</span>
        <span class="cert-status">{{ c.status === 'valid' ? '有效' : '已撤销' }}</span>
      </button>
    </div>

    <NDrawer :show="!!active" :width="640" @update:show="(v: boolean) => !v && (active = null)">
      <NDrawerContent title="证书详情" closable @close="active = null">
        <ExCertificate v-if="active" :cert="active" />
      </NDrawerContent>
    </NDrawer>
  </ExPage>
</template>

<style scoped>
.cert-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}
.cert-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 24px;
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  cursor: pointer;
  transition: border-color 0.15s ease;
}
.cert-item:hover {
  border-color: var(--ex-primary);
}
.cert-item.revoked {
  opacity: 0.6;
}
.cert-no {
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ex-text);
}
.cert-status {
  font-size: 11px;
  color: var(--ex-success);
}
.cert-item.revoked .cert-status {
  color: var(--ex-error);
}
</style>
