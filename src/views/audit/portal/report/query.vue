<script setup lang="ts">
// 20261225-chenweihua：FE-W07-04 举报进度查询。
// 凭查询码 + 4 位验证码查询工单进度时间轴（已受理/初核/立案/调查/反馈）；
// 错误查询码给出中文提示，页面列出演示查询码供试用。数据出口：fraudCoreApi.report。
import { defineOptions, onMounted, reactive, ref } from 'vue';
import { NButton, NEmpty, NInput, NSpin, NTag } from 'naive-ui';
import AuditPage from '../../components/AuditPage.vue';
import PanelCard from '../../components/PanelCard.vue';
import { fraudCoreApi } from '../../api/fraud-core-ext-api';
import { errText, toastError } from '../../feedback';
import type { FraudTicket, TicketStatus } from '../../demo/ext/fraud-core';
import AuditFilterBar from '../../components/AuditFilterBar.vue';

defineOptions({ name: 'PortalReportQuery' });

const loading = ref(false);
const err = ref('');
const codes = ref<string[]>([]);
const ticket = ref<FraudTicket | null>(null);

const form = reactive({ queryCode: '', captcha: '' });
const CAPTCHA_CODE = '7391';

const STATUS_MAP: Record<TicketStatus, { label: string; type: 'default' | 'info' | 'warning' | 'success' | 'error' }> =
  {
    PENDING: { label: '待受理', type: 'default' },
    ACCEPTED: { label: '已受理', type: 'info' },
    INITIAL: { label: '初核中', type: 'warning' },
    FILED: { label: '已立案', type: 'info' },
    INVESTIGATING: { label: '调查中', type: 'warning' },
    FEEDBACK: { label: '已反馈', type: 'success' },
    CLOSED: { label: '已办结', type: 'success' },
    REJECTED: { label: '已退回', type: 'error' }
  };

async function loadCodes(): Promise<void> {
  try {
    codes.value = await fraudCoreApi.report.demoCodes();
  } catch {
    codes.value = [];
  }
}

onMounted(loadCodes);

async function query(): Promise<void> {
  if (!form.queryCode.trim()) {
    toastError('请输入查询码');
    return;
  }
  if (form.captcha.trim().length !== 4) {
    toastError('请输入 4 位验证码');
    return;
  }
  if (form.captcha.trim() !== CAPTCHA_CODE) {
    toastError('验证码不正确，请按右侧字符输入');
    return;
  }
  loading.value = true;
  err.value = '';
  ticket.value = null;
  try {
    const res = await fraudCoreApi.report.query(form.queryCode.trim());
    ticket.value = res;
  } catch (e) {
    err.value = errText(e, '查询码不存在或已被注销，请核对后重试');
  } finally {
    loading.value = false;
  }
}

function fillCode(code: string): void {
  form.queryCode = code;
  ticket.value = null;
  err.value = '';
}
</script>

<template>
  <AuditPage title="举报进度查询" desc="凭举报受理回执上的查询码跟踪工单办理进度；查询过程不展示举报人身份信息">
    <PanelCard title="查询条件">
      <AuditFilterBar class="query-line">
        <NInput
          v-model:value="form.queryCode"
          size="small"
          placeholder="查询码，如 JB-2026-000123"
          clearable
          style="width: 240px"
          @keyup.enter="query"
        />
        <div class="captcha-line">
          <div class="captcha-box">{{ CAPTCHA_CODE }}</div>
          <NInput
            v-model:value="form.captcha"
            size="small"
            maxlength="4"
            placeholder="4 位验证码"
            style="width: 150px"
          />
        </div>
        <NButton size="small" type="primary" :loading="loading" @click="query">查询</NButton>
      </AuditFilterBar>
      <div class="demo-codes">
        <span class="demo-label">演示查询码：</span>
        <button v-for="c in codes" :key="c" class="code-chip" @click="fillCode(c)">{{ c }}</button>
      </div>
      <div v-if="err" class="err">{{ err }}</div>
    </PanelCard>

    <NSpin :show="loading">
      <PanelCard v-if="ticket" :title="`工单进度 ${ticket.code}`">
        <div class="head-row">
          <div class="head-meta">
            <NTag size="small" :bordered="false" :type="STATUS_MAP[ticket.status].type">
              {{ STATUS_MAP[ticket.status].label }}
            </NTag>
            <span>分类：{{ ticket.category }}</span>
            <span>被举报对象：{{ ticket.targetName }}</span>
            <span>事发单位：{{ ticket.targetUnit }}</span>
          </div>
        </div>

        <div v-if="ticket.timeline.length" class="timeline">
          <div v-for="(t, i) in ticket.timeline" :key="i" class="tl-item">
            <div class="tl-dot" :class="{ last: i === ticket.timeline.length - 1 }"></div>
            <div class="tl-body">
              <div class="tl-head">
                <span class="tl-stage">{{ t.stage }}</span>
                <span class="tl-time">{{ t.at }}</span>
              </div>
              <div class="tl-note">{{ t.note }}</div>
              <div class="tl-by">经办人：{{ t.by }}</div>
            </div>
          </div>
        </div>
        <NEmpty v-else description="暂无进度记录" size="small" />

        <div v-if="ticket.conclusion" class="d-block">
          <label>调查结论</label>
          <p>{{ ticket.conclusion }}</p>
        </div>
        <div v-if="ticket.feedback" class="d-block">
          <label>反馈意见</label>
          <p>{{ ticket.feedback }}</p>
        </div>
      </PanelCard>

      <PanelCard v-else-if="!loading && !err" title="查询结果">
        <NEmpty description="输入查询码与验证码后，在此查看工单办理进度" size="small" />
      </PanelCard>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.query-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.captcha-line {
  display: flex;
  align-items: center;
  gap: 10px;
}
.captcha-box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 32px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 4px;
  color: var(--pv-text);
}
.demo-codes {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}
.demo-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.code-chip {
  padding: 4px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-primary);
  font-size: 12px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  cursor: pointer;
}
.code-chip:hover {
  background: var(--pv-fill);
}
.err {
  margin-top: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.head-row {
  margin-bottom: 16px;
}
.head-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.tl-item {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr);
  gap: 12px;
}
.tl-dot {
  width: 10px;
  height: 10px;
  margin-top: 4px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.tl-dot.last {
  background: var(--pv-success);
}
.tl-body {
  min-width: 0;
}
.tl-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.tl-stage {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.tl-time {
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.tl-note {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.tl-by {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.d-block {
  margin-top: 16px;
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
  line-height: 1.55;
  white-space: pre-wrap;
}
</style>
