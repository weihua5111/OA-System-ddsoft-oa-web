<script setup lang="ts">
// 20261115-mavis：投诉建议页（投诉/建议/举报/咨询提交 + 受理记录查询 + 受理渠道说明）。
// 依赖：demo/procurement-home（submitFeedback 动作 / feedbackList / 字典 / portalContact）、components/PqSiteShell.vue。
// 被依赖：路由 /procurement/feedback。
// 约束：状态推进只走 submitFeedback；校验失败提示恰好一条（动作内 pushToast），页面不重复提示；配色走 --pv-*。
import { computed, reactive } from 'vue';
import {
  FEEDBACK_KIND_LABEL,
  FEEDBACK_STATUS_LABEL,
  feedbackList,
  portalContact,
  submitFeedback
} from '../../demo/procurement-home';
import type { FeedbackKind, FeedbackStatus } from '../../demo/procurement-home';
import PqSiteShell from '../components/PqSiteShell.vue';

defineOptions({ name: 'PqSiteFeedback' });

const KIND_OPTIONS = (Object.keys(FEEDBACK_KIND_LABEL) as FeedbackKind[]).map(k => ({
  label: FEEDBACK_KIND_LABEL[k],
  value: k
}));

const form = reactive({
  kind: 'suggestion' as FeedbackKind,
  title: '',
  projectCode: '',
  content: '',
  contact: ''
});

const records = computed(() => feedbackList());

const STATUS_TAG_TYPE: Record<FeedbackStatus, 'info' | 'warning' | 'success'> = {
  accepted: 'info',
  processing: 'warning',
  replied: 'success'
};

function onKindUpdate(v: unknown): void {
  form.kind = v as FeedbackKind;
}

function onSubmit(): void {
  const res = submitFeedback({
    kind: form.kind,
    title: form.title,
    content: form.content,
    contact: form.contact,
    projectCode: form.projectCode
  });
  if (!res.ok) return;
  form.title = '';
  form.projectCode = '';
  form.content = '';
  form.contact = '';
}

function formatAt(at: string): string {
  return at.slice(0, 16).replace('T', ' ');
}
</script>

<template>
  <PqSiteShell>
    <div class="page">
      <header class="head">
        <h1>投诉建议</h1>
        <p>对采购活动与平台服务的投诉、建议、举报与咨询，在线提交、全程留痕</p>
      </header>

      <div class="cols">
        <div class="main">
          <section class="panel">
            <div class="panel-head"><h2>在线提交</h2></div>
            <div class="form">
              <div class="form-row">
                <label class="form-label">类型</label>
                <NSelect :value="form.kind" :options="KIND_OPTIONS" class="form-kind" @update:value="onKindUpdate" />
              </div>
              <div class="form-row">
                <label class="form-label">标题</label>
                <NInput
                  :value="form.title"
                  placeholder="4–50 字，概括核心内容"
                  :maxlength="50"
                  show-count
                  @update:value="(v: unknown) => (form.title = v as string)"
                />
              </div>
              <div class="form-row">
                <label class="form-label">关联项目编号（选填）</label>
                <NInput
                  :value="form.projectCode"
                  placeholder="如 ZB20260003，便于定位相关采购活动"
                  @update:value="(v: unknown) => (form.projectCode = v as string)"
                />
              </div>
              <div class="form-row">
                <label class="form-label">内容</label>
                <NInput
                  :value="form.content"
                  type="textarea"
                  :rows="5"
                  :maxlength="500"
                  show-count
                  placeholder="10–500 字，请说明事实、诉求与相关依据"
                  @update:value="(v: unknown) => (form.content = v as string)"
                />
              </div>
              <div class="form-row">
                <label class="form-label">联系方式（选填）</label>
                <NInput
                  :value="form.contact"
                  placeholder="邮箱或电话，便于反馈处理结果"
                  @update:value="(v: unknown) => (form.contact = v as string)"
                />
              </div>
              <div class="form-actions">
                <NButton type="primary" @click="onSubmit">提交</NButton>
                <span class="form-tip">提交后生成受理编号，处理进展在下方记录中展示</span>
              </div>
            </div>
          </section>

          <section class="panel">
            <div class="panel-head">
              <h2>受理记录</h2>
              <span class="panel-sub">演示环境展示全部受理记录</span>
            </div>
            <div v-if="records.length" class="records">
              <div v-for="r in records" :key="r.id" class="record">
                <div class="record-head">
                  <NTag size="small" :bordered="false">{{ FEEDBACK_KIND_LABEL[r.kind] }}</NTag>
                  <span class="record-title">{{ r.title }}</span>
                  <NTag size="small" :bordered="false" :type="STATUS_TAG_TYPE[r.status]">
                    {{ FEEDBACK_STATUS_LABEL[r.status] }}
                  </NTag>
                </div>
                <div class="record-meta">
                  <span>编号 {{ r.id }}</span>
                  <span>{{ formatAt(r.at) }}</span>
                  <span v-if="r.projectCode">关联 {{ r.projectCode }}</span>
                </div>
                <p class="record-content">{{ r.content }}</p>
                <div v-if="r.reply" class="record-reply">
                  <span class="record-reply-label">处理答复：</span>
                  {{ r.reply }}
                </div>
              </div>
            </div>
            <NEmpty v-else description="暂无受理记录" class="empty" />
          </section>
        </div>

        <aside class="side">
          <section class="panel">
            <div class="panel-head"><h2>受理范围</h2></div>
            <ul class="scope">
              <li>投诉：采购活动中的程序违规、服务态度与效率问题</li>
              <li>建议：平台功能、流程与信息公开的改进意见</li>
              <li>举报：围标串标、弄虚作假等违纪线索</li>
              <li>咨询：注册、报名、投标与公示相关疑问</li>
            </ul>
            <p class="side-tip">对中标候选人公示的异议，请在公示期内通过结果公示页提出，异议处理优先于普通投诉。</p>
            <NButton size="small" block @click="$router.push('/procurement/results')">前往结果公示</NButton>
          </section>

          <section class="panel">
            <div class="panel-head"><h2>其他渠道</h2></div>
            <ul class="channels">
              <li>客服热线：{{ portalContact.hotline }}</li>
              <li>服务邮箱：{{ portalContact.email }}</li>
              <li>服务时间：{{ portalContact.hours }}</li>
            </ul>
            <p class="side-note">{{ portalContact.note }}</p>
          </section>
        </aside>
      </div>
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
.cols {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 16px;
  align-items: start;
}
.main {
  display: flex;
  flex-direction: column;
  gap: 16px;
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
  gap: 8px;
  padding-bottom: 10px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-head h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-sub {
  font-size: 11px;
  color: var(--pv-faint);
}
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.form-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.form-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.form-kind {
  max-width: 220px;
}
.form-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.form-tip {
  font-size: 12px;
  color: var(--pv-faint);
}
.records {
  display: flex;
  flex-direction: column;
}
.record {
  padding: 12px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.record:last-child {
  border-bottom: 0;
}
.record-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.record-title {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.record-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 6px;
  font-size: 11px;
  color: var(--pv-faint);
}
.record-content {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.record-reply {
  margin-top: 8px;
  padding: 8px 10px;
  background: var(--pv-primary-softer);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.record-reply-label {
  font-weight: 600;
  color: var(--pv-primary);
}
.empty {
  padding: 24px 0;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.scope {
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 1.9;
  color: var(--pv-text-2);
}
.side-tip {
  margin: 10px 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
}
.channels {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
  line-height: 2;
  color: var(--pv-text-2);
}
.side-note {
  margin: 8px 0 0;
  font-size: 11px;
  color: var(--pv-faint);
}
@media (max-width: 900px) {
  .cols {
    grid-template-columns: 1fr;
  }
}
</style>
