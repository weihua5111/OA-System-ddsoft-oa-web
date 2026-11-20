<script setup lang="ts">
// 20261116-chenweihua：数据查询系统详情页（编辑页同布局的只读版，对应截图 1 的查看态）。
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NDescriptions, NDescriptionsItem, NEmpty, NSpace, NSpin, NTag } from 'naive-ui';
import { downloadDataQuerySource, fetchDataQueryDetail, fetchDataQueryOpenLink } from '@/service/api/dataquery';
import type { DataQueryDetail } from '@/types/api/dataquery';

const route = useRoute();
const router = useRouter();
const id = computed(() => String(route.params.id || ''));
const loading = ref(false);
const detail = ref<DataQueryDetail | null>(null);

onMounted(async () => {
  loading.value = true;
  try {
    detail.value = await fetchDataQueryDetail(id.value);
  } catch (error: any) {
    window.$message?.error(error?.message || '加载详情失败');
  } finally {
    loading.value = false;
  }
});

function back() {
  router.push('/data-query/list');
}

function edit() {
  router.push({ path: '/data-query/edit', query: { id: id.value } });
}

async function openQueryPage() {
  try {
    const path = await fetchDataQueryOpenLink(id.value);
    window.open(`${window.location.origin}${path}`, '_blank', 'noopener');
  } catch (error: any) {
    window.$message?.error(error?.message || '获取查询链接失败');
  }
}

async function downloadSource() {
  const filename = detail.value?.fileName || 'data-query-source';
  try {
    const result: any = await downloadDataQuerySource(id.value);
    const blob: Blob | undefined = result instanceof Blob ? result : result?.data;
    if (!blob) throw new Error('未获取到表格文件');
    const a = document.createElement('a');
    const href = URL.createObjectURL(blob);
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  } catch (error: any) {
    window.$message?.error(error?.message || '下载原表格失败');
  }
}
</script>

<template>
  <div class="dq-page">
    <div class="dq-page__head">
      <div>
        <h2 class="dq-page__title">数据查询系统详情</h2>
        <p class="dq-page__tip">配置只读展示；需要修改请点右上角「编辑」。</p>
      </div>
      <NSpace>
        <NButton @click="back">返回</NButton>
        <NButton v-if="detail?.hasSourceFile" @click="downloadSource">下载表格</NButton>
        <NButton @click="openQueryPage">查询页面</NButton>
        <NButton type="primary" @click="edit">编辑</NButton>
      </NSpace>
    </div>

    <NSpin :show="loading">
      <NEmpty v-if="!detail && !loading" description="查询系统不存在或已删除" />
      <div v-else-if="detail" class="dq-grid">
        <NCard size="small" :bordered="false" class="dq-card">
          <template #header>
            <span class="dq-card__title">基本信息</span>
          </template>
          <NDescriptions :column="1" label-placement="left" :label-width="88" size="small" bordered>
            <NDescriptionsItem label="系统名称">{{ detail.sysName }}</NDescriptionsItem>
            <NDescriptionsItem label="logo">
              <img v-if="detail.logoUrl" :src="detail.logoUrl" alt="logo" class="dq-logo" />
              <span v-else class="dq-muted">未设置</span>
            </NDescriptionsItem>
            <NDescriptionsItem label="提示文字">
              <span class="dq-prewrap">{{ detail.promptText || '—' }}</span>
            </NDescriptionsItem>
            <NDescriptionsItem label="当前表格">{{ detail.fileName || '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="数据行数">{{ detail.dataRowCount ?? 0 }} 行</NDescriptionsItem>
            <NDescriptionsItem label="状态">
              <NTag size="small" :type="detail.status === '1' ? 'success' : 'default'" :bordered="false">
                {{ detail.status === '1' ? '启用' : '停用' }}
              </NTag>
            </NDescriptionsItem>
          </NDescriptions>
        </NCard>

        <NCard size="small" :bordered="false" class="dq-card">
          <template #header>
            <span class="dq-card__title">表格配置</span>
          </template>
          <NDescriptions :column="1" label-placement="left" :label-width="88" size="small" bordered>
            <NDescriptionsItem label="表头行">{{ detail.headerRow }}</NDescriptionsItem>
            <NDescriptionsItem label="开始行">{{ detail.startRow }}</NDescriptionsItem>
            <NDescriptionsItem label="结果列">
              <NSpace :size="6">
                <NTag v-for="column in detail.resultColumns" :key="`r-${column.idx}`" size="small" :bordered="false">
                  {{ column.name }}（{{ column.letter }}）
                </NTag>
              </NSpace>
            </NDescriptionsItem>
            <NDescriptionsItem label="查询列">
              <NSpace :size="6">
                <NTag
                  v-for="column in detail.queryColumns"
                  :key="`q-${column.idx}`"
                  size="small"
                  type="info"
                  :bordered="false"
                >
                  {{ column.name }}（{{ column.letter }}）
                </NTag>
              </NSpace>
            </NDescriptionsItem>
            <NDescriptionsItem label="查询次数">
              {{ detail.queryLimit > 0 ? `${detail.queryLimit} 次/人` : '不限制' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="截止时间">{{ detail.deadline || '不限制' }}</NDescriptionsItem>
            <NDescriptionsItem label="匿名查询">
              {{ detail.anonymous ? '允许（凭链接免登录）' : '需登录' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="公开链接">/dq/{{ detail.accessCode }}</NDescriptionsItem>
            <NDescriptionsItem label="创建信息">
              {{ detail.createBy || '—' }} · {{ detail.createTime || '—' }}
            </NDescriptionsItem>
          </NDescriptions>
        </NCard>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.dq-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  min-height: 100%;
  box-sizing: border-box;
}

.dq-page__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.dq-page__title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-color, #1f2d3d);
}

.dq-page__tip {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--text-color-3, #8a94a6);
}

.dq-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

@media (max-width: 1100px) {
  .dq-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.dq-card {
  border-radius: var(--app-radius, 6px);
  background: var(--container-bg-color, #fff);
  border: 1px solid var(--border-color, #eef0f3);
}

.dq-card__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-color, #1f2d3d);
}

.dq-logo {
  max-width: 120px;
  max-height: 48px;
  object-fit: contain;
}

.dq-muted {
  font-size: 12px;
  color: var(--text-color-3, #8a94a6);
}

.dq-prewrap {
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
