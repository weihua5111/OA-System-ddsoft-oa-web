<script setup lang="ts">
// 20261115-mavis：制度与办事指南（制度文件目录、关键合规口径、办事流程与模板下载）。
// 依赖：demo/procurement.ts（保证金上限 / 公示期 / 委员会人数等合规常量）。被依赖：路由 /procurement/rules。
// 约束：合规阈值一律引用数据层常量，不在页面硬编码；制度与模板为演示目录，下载仅提示。
import { useRouter } from 'vue-router';
import {
  COMMITTEE_EXPERT_RATIO,
  COMMITTEE_MIN_SIZE,
  DEPOSIT_CAP_RATIO,
  DEPOSIT_REFUND_DAYS,
  PUBLICITY_MIN_DAYS
} from '../../demo/procurement';
import { PORTAL_DOCUMENTS } from '../../demo/procurement-home';
import { pushToast } from '../../demo/store';
import PqSiteShell from '../components/PqSiteShell.vue';

defineOptions({ name: 'PqSiteRules' });

const router = useRouter();

// 20261115-mavis：制度目录与首页「法律法规」栏共用 procurement-home 的同一份数据，避免两处维护
const documents = PORTAL_DOCUMENTS;

const compliance = [
  { key: 'deposit', label: '投标保证金上限', text: `不得超过项目估算价的 ${DEPOSIT_CAP_RATIO * 100}%` },
  { key: 'refund', label: '保证金退还', text: `中标通知书发出后 ${DEPOSIT_REFUND_DAYS} 日内退还未中标人保证金` },
  { key: 'publicity', label: '中标候选人公示期', text: `不少于 ${PUBLICITY_MIN_DAYS} 日，公示期内可提出异议` },
  {
    key: 'committee',
    label: '评标委员会',
    text: `不少于 ${COMMITTEE_MIN_SIZE} 人且为单数，专家占比不低于 ${Math.round(COMMITTEE_EXPERT_RATIO * 100)}%`
  }
];

const steps = [
  {
    key: 'register',
    title: '注册与准入',
    desc: '提交主体信息与资质附件，审核通过后入库',
    link: '/procurement/register'
  },
  {
    key: 'notice',
    title: '查看公告',
    desc: '按品类筛选招标公告，确认报名与投标截止时间',
    link: '/procurement/notices'
  },
  { key: 'apply', title: '报名', desc: '在标段报名页提交报名，等待资格审查', link: '/procurement/workbench/bid' },
  {
    key: 'deposit',
    title: '缴纳保证金',
    desc: '按公告要求缴纳，金额不得超过估算价的 2%',
    link: '/procurement/workbench/bid'
  },
  {
    key: 'bid',
    title: '递交投标文件',
    desc: '截止前递交技术标与商务标，可撤回或重新递交',
    link: '/procurement/workbench/bid'
  },
  { key: 'result', title: '结果公示', desc: '中标候选人公示不少于 3 日，可依法提出异议', link: '/procurement/results' }
];

const templates = [
  { name: '投标文件封面模板.docx', size: '24 KB' },
  { name: '法定代表人授权书模板.docx', size: '18 KB' },
  { name: '资格证明文件清单.xlsx', size: '12 KB' },
  { name: '澄清答复函模板.docx', size: '16 KB' }
];

function download(name: string): void {
  pushToast('info', `演示环境不提供真实下载：${name}`);
}

function go(link: string): void {
  router.push(link);
}
</script>

<template>
  <PqSiteShell>
    <div class="page">
      <header class="head">
        <h1>制度与办事指南</h1>
        <p>采购制度文件、关键合规口径与办事流程；模板下载为演示目录</p>
      </header>

      <section class="panel">
        <div class="panel-head">
          <h2>制度文件</h2>
        </div>
        <div class="doc-list">
          <div v-for="d in documents" :key="d.no" class="doc">
            <div class="doc-main">
              <span class="doc-name">{{ d.name }}</span>
              <span class="doc-meta">{{ d.no }} · {{ d.scope }} · 生效 {{ d.effective }}</span>
            </div>
            <NButton size="small" tertiary @click="download(d.name)">查看</NButton>
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>关键合规口径</h2>
        </div>
        <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
          <NGi v-for="c in compliance" :key="c.key">
            <div class="rule">
              <div class="rule-label">{{ c.label }}</div>
              <div class="rule-text">{{ c.text }}</div>
            </div>
          </NGi>
        </NGrid>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>办事流程</h2>
        </div>
        <div class="steps">
          <div v-for="(s, i) in steps" :key="s.key" class="step">
            <div class="step-no">{{ i + 1 }}</div>
            <div class="step-main">
              <div class="step-title">{{ s.title }}</div>
              <div class="step-desc">{{ s.desc }}</div>
            </div>
            <NButton size="small" tertiary @click="go(s.link)">前往</NButton>
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>模板下载</h2>
        </div>
        <div class="doc-list">
          <div v-for="t in templates" :key="t.name" class="doc">
            <div class="doc-main">
              <span class="doc-name">{{ t.name }}</span>
              <span class="doc-meta">{{ t.size }}</span>
            </div>
            <NButton size="small" tertiary @click="download(t.name)">下载</NButton>
          </div>
        </div>
      </section>
    </div>
  </PqSiteShell>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* 20261115-chenweihua：页头标题与说明改一行显示（基线对齐），窄屏放不下时整段换行 */
.head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.head h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}
.head p {
  margin: 0;
  font-size: 13px;
  color: var(--pv-muted);
}
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 10px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-head h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.doc-list {
  display: flex;
  flex-direction: column;
}
.doc {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.doc:last-child {
  border-bottom: 0;
}
.doc-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.doc-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.doc-meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-faint);
}
.rule {
  padding: 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.rule-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.rule-text {
  margin-top: 4px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--pv-text);
}
.steps {
  display: flex;
  flex-direction: column;
}
.step {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.step:last-child {
  border-bottom: 0;
}
.step-no {
  flex: 0 0 auto;
  width: 24px;
  height: 24px;
  font-size: 12px;
  font-weight: 600;
  line-height: 24px;
  color: var(--pv-primary);
  text-align: center;
  background: var(--pv-primary-softer);
  border-radius: 4px;
}
.step-main {
  flex: 1 1 auto;
  min-width: 0;
}
.step-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.step-desc {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-faint);
}
</style>
