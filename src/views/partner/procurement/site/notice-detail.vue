<script setup lang="ts">
// 20261115-mavis：对外公告详情（基础信息、时间节点、标段信息、附件、相关公告、报名入口）。
// 依赖：demo/procurement-portal.ts（publicNoticeDetail/lotPublicInfo/projectNoticeTimeline）、demo/procurement.ts（pdb 取关联 id）。
// 被依赖：路由 /procurement/notices/:id。
// 约束：只展示公开字段；不展示限价/预算明细，只给预算区间提示；附件为演示态占位，不提供真实下载。
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { lotPublicInfo, projectNoticeTimeline, publicNoticeDetail } from '../../demo/procurement-portal';
import { pdb } from '../../demo/procurement';
import PqSiteShell from '../components/PqSiteShell.vue';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from '../../components/PvHelpTip.vue';

defineOptions({ name: 'PqSiteNoticeDetail' });

const route = useRoute();
const router = useRouter();

const notice = computed(() => publicNoticeDetail(String(route.params.id ?? '')));

/** 公告的标段与项目 id（对外展示用，不含金额明细） */
const lot = computed(() => {
  const raw = pdb.notices.find(n => n.id === String(route.params.id ?? ''));
  return raw?.lotId ? lotPublicInfo(raw.lotId) : undefined;
});

const timeline = computed(() => {
  const raw = pdb.notices.find(n => n.id === String(route.params.id ?? ''));
  return raw ? projectNoticeTimeline(raw.projectId) : [];
});

function goBack(): void {
  router.push('/procurement/notices');
}
</script>

<template>
  <PqSiteShell>
    <div v-if="notice" class="page">
      <header class="head">
        <NButton quaternary size="small" class="back" @click="goBack">← 返回公告列表</NButton>
        <div class="head-title">
          <NTag size="small" :bordered="false" type="info">{{ notice.typeName }}</NTag>
          <h1>{{ notice.title }}</h1>
        </div>
        <div class="head-meta">
          <span>项目：{{ notice.projectName }}</span>
          <span>编号：{{ notice.projectCode }}</span>
          <span>品类：{{ notice.categoryName }}</span>
          <span>发布于 {{ notice.publishAt.slice(0, 10) }}</span>
        </div>
      </header>

      <div class="cols">
        <section class="main panel">
          <h2>公告正文</h2>
          <p class="body">{{ notice.body }}</p>

          <template v-if="lot">
            <h2>标段信息</h2>
            <NDescriptions label-placement="left" :column="2" size="small" bordered>
              <NDescriptionsItem label="标段号">{{ lot.lotNo }}</NDescriptionsItem>
              <NDescriptionsItem label="标段名称">{{ lot.title }}</NDescriptionsItem>
              <NDescriptionsItem label="标的数量">{{ lot.itemCount }} 项</NDescriptionsItem>
              <NDescriptionsItem label="预算区间">{{ lot.budgetHint }}</NDescriptionsItem>
              <NDescriptionsItem label="报名截止">{{ lot.registerDeadline }}</NDescriptionsItem>
              <NDescriptionsItem label="投标截止">{{ lot.bidDeadline }}</NDescriptionsItem>
            </NDescriptions>
          </template>

          <h2>附件</h2>
          <div v-if="notice.attachments.length" class="files">
            <div v-for="f in notice.attachments" :key="f.name" class="file">
              <span class="file-name">{{ f.name }}</span>
              <span class="file-size">{{ f.size }}</span>
            </div>
          </div>
          <NEmpty v-else description="本公告无附件" />
        </section>

        <aside class="side">
          <section class="panel">
            <h2>关键节点</h2>
            <NTimeline>
              <NTimelineItem v-for="t in timeline" :key="t.id" :title="t.typeName" :time="t.publishAt.slice(0, 10)">
                {{ t.title }}
              </NTimelineItem>
            </NTimeline>
          </section>

          <section class="panel">
            <!-- 20261226-chenweihua：报名口径由整块文字收进标题后的问号悬停提示，不再占版面 -->
            <div class="p-head">
              <h2>报名与投标</h2>
              <PvHelpTip>报名需先完成供应商注册并通过资格预审，投标前按公告要求缴纳保证金。</PvHelpTip>
            </div>
            <NButton type="primary" block @click="router.push('/procurement/register')">去注册 / 报名</NButton>
            <NButton block class="mt8" @click="router.push('/procurement/workbench/bid')">进入投标中心</NButton>
          </section>
        </aside>
      </div>
    </div>

    <div v-else class="page">
      <NResult status="404" title="公告不存在" description="该公告可能已下架或链接有误">
        <template #footer>
          <NButton type="primary" @click="router.push('/procurement/notices')">返回公告列表</NButton>
        </template>
      </NResult>
    </div>
  </PqSiteShell>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.head {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.back {
  padding: 0;
  color: var(--pv-text-2);
}
.head-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}
.head-title h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.head-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.cols {
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: 16px;
  align-items: start;
}
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.panel h2 {
  margin: 0 0 10px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel h2:not(:first-child) {
  margin-top: 20px;
}
/* 20261226-chenweihua：标题 + 问号悬停提示同行对齐（间距由容器 margin-bottom 承担，h2 自身不再带外边距） */
.p-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 10px;
}
.p-head h2 {
  margin: 0;
}
.body {
  margin: 0;
  font-size: 13px;
  line-height: 1.8;
  color: var(--pv-text-2);
  white-space: pre-wrap;
}
.files {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.file {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.file-name {
  font-size: 13px;
  color: var(--pv-text);
}
.file-size {
  font-size: 12px;
  color: var(--pv-faint);
}
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.mt8 {
  margin-top: 8px;
}
@media (max-width: 900px) {
  .cols {
    grid-template-columns: 1fr;
  }
}
</style>
