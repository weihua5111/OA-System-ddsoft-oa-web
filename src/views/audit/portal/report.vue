<script setup lang="ts">
// 20261225-chenweihua：FE-W07-03 线上举报入口。
// 匿名开关、举报分类、被举报对象/单位、事项描述、附件清单模拟、4 位验证码；
// 提交后生成工单与查询码，回执卡片展示查询码并跳转进度查询。数据出口：fraudCoreApi.report。
import { defineOptions, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NInput, NSelect, NSpin, NSwitch, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { fraudCoreApi } from '../api/fraud-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { TicketAttachment } from '../demo/ext/fraud-core';

defineOptions({ name: 'PortalReport' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const categories = ref<string[]>([]);

const form = reactive({
  anonymous: true,
  category: null as string | null,
  targetName: '',
  targetUnit: '',
  matter: '',
  reporter: '',
  captcha: ''
});

const attachments = ref<TicketAttachment[]>([]);
const receipt = ref<{ ticketCode: string; queryCode: string } | null>(null);

const CAPTCHA_CODE = '6284';

async function loadCategories(): Promise<void> {
  try {
    categories.value = await fraudCoreApi.ticket.categories();
  } catch {
    categories.value = [];
  }
}

onMounted(loadCategories);

function addAttachment(): void {
  const idx = attachments.value.length + 1;
  attachments.value.push({ name: `举报附件_${idx}.pdf`, size: `${120 + idx * 40} KB` });
}

function removeAttachment(idx: number): void {
  attachments.value.splice(idx, 1);
}

async function submit(): Promise<void> {
  if (!form.category) {
    toastError('请选择举报分类');
    return;
  }
  if (!form.targetName.trim()) {
    toastError('请填写被举报对象');
    return;
  }
  if (!form.matter.trim()) {
    toastError('请填写举报事项描述');
    return;
  }
  if (form.captcha.trim().length !== 4) {
    toastError('请输入 4 位验证码');
    return;
  }
  loading.value = true;
  err.value = '';
  try {
    const res = await fraudCoreApi.report.submit({
      anonymous: form.anonymous,
      category: form.category,
      targetName: form.targetName,
      targetUnit: form.targetUnit,
      matter: form.matter,
      reporter: form.reporter,
      attachments: attachments.value,
      captcha: form.captcha.trim()
    });
    receipt.value = res;
    toastOk('举报已提交，请保存查询码');
  } catch (e) {
    err.value = errText(e);
    toastError(e);
  } finally {
    loading.value = false;
  }
}

function resetForm(): void {
  form.category = null;
  form.targetName = '';
  form.targetUnit = '';
  form.matter = '';
  form.reporter = '';
  form.captcha = '';
  attachments.value = [];
  receipt.value = null;
}

function goQuery(): void {
  router.push('/audit/portal/report/query');
}
</script>

<template>
  <AuditPage title="廉洁举报入口" desc="面向员工与外部人员的舞弊线索举报渠道，全程保密受理；提交后凭查询码跟踪办理进度">
    <template #actions>
      <NButton size="small" @click="goQuery">查询办理进度</NButton>
    </template>

    <PanelCard title="举报保密声明" extra="受理范围与保护承诺">
      <div class="notice">
        本渠道受理采购、资金、资产、销售合同、人事与信息合规等方面的舞弊线索。举报人信息按保密要求单独归档，
        未经举报人同意不对外披露；对打击报复举报人的行为，一经查实将依规依纪严肃追责。
      </div>
    </PanelCard>

    <PanelCard title="填写举报信息">
      <NSpin :show="loading">
        <div v-if="receipt" class="receipt">
          <div class="receipt-title">举报提交成功</div>
          <div class="receipt-desc">请妥善保存以下查询码，凭查询码可在「举报进度查询」中跟踪办理进度。</div>
          <div class="receipt-grid">
            <div>
              <label>查询码</label>
              <span class="mono">{{ receipt.queryCode }}</span>
            </div>
            <div>
              <label>工单编号</label>
              <span class="mono">{{ receipt.ticketCode }}</span>
            </div>
          </div>
          <div class="receipt-actions">
            <NButton size="small" type="primary" @click="goQuery">查询办理进度</NButton>
            <NButton size="small" @click="resetForm">再提交一条</NButton>
          </div>
        </div>

        <div v-else class="form-grid">
          <div class="f-row">
            <label>是否匿名</label>
            <div class="switch-line">
              <NSwitch v-model:value="form.anonymous" size="small" />
              <span class="switch-text">
                {{ form.anonymous ? '匿名举报（不记录举报人信息）' : '实名举报（将登记联系方式）' }}
              </span>
            </div>
          </div>
          <div class="f-row">
            <label>
              举报分类
              <i>*</i>
            </label>
            <NSelect
              v-model:value="form.category"
              size="small"
              placeholder="选择举报事项分类"
              :options="categories.map(c => ({ label: c, value: c }))"
            />
          </div>
          <div class="f-row">
            <label>
              被举报对象
              <i>*</i>
            </label>
            <NInput v-model:value="form.targetName" size="small" placeholder="姓名 / 岗位 / 部门" maxlength="60" />
          </div>
          <div class="f-row">
            <label>事发单位</label>
            <NInput v-model:value="form.targetUnit" size="small" placeholder="如：华东分公司" maxlength="60" />
          </div>
          <div v-if="!form.anonymous" class="f-row">
            <label>举报人姓名</label>
            <NInput v-model:value="form.reporter" size="small" placeholder="实名举报人姓名" maxlength="30" />
          </div>
          <div class="f-row span2">
            <label>
              事项描述
              <i>*</i>
            </label>
            <NInput
              v-model:value="form.matter"
              type="textarea"
              size="small"
              :rows="4"
              maxlength="1000"
              placeholder="请说明时间、地点、涉及人员、事项经过与相关证据线索，尽量提供可核查的信息"
            />
          </div>
          <div class="f-row span2">
            <label>附件材料</label>
            <div class="attach-box">
              <div v-for="(a, i) in attachments" :key="i" class="attach-row">
                <NTag size="tiny" :bordered="false">附件</NTag>
                <span class="attach-name">{{ a.name }}</span>
                <span class="attach-size">{{ a.size }}</span>
                <NButton text type="error" size="tiny" @click="removeAttachment(i)">移除</NButton>
              </div>
              <NButton size="small" @click="addAttachment">添加附件（模拟）</NButton>
            </div>
          </div>
          <div class="f-row">
            <label>
              验证码
              <i>*</i>
            </label>
            <div class="captcha-line">
              <div class="captcha-box">{{ CAPTCHA_CODE }}</div>
              <NInput
                v-model:value="form.captcha"
                size="small"
                maxlength="4"
                placeholder="输入右侧 4 位验证码"
                style="width: 180px"
              />
            </div>
          </div>
        </div>

        <div v-if="err" class="err">提交失败：{{ err }}</div>

        <div class="form-foot">
          <NButton size="small" type="primary" :loading="loading" @click="submit">提交举报</NButton>
          <NButton size="small" @click="resetForm">清空表单</NButton>
        </div>
      </NSpin>
    </PanelCard>
  </AuditPage>
</template>

<style scoped>
.notice {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.switch-line {
  display: flex;
  align-items: center;
  gap: 10px;
}
.switch-text {
  color: var(--pv-muted);
  font-size: 12px;
}
.attach-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.attach-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.attach-name {
  color: var(--pv-text);
}
.attach-size {
  color: var(--pv-muted);
  font-size: 11px;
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
.form-foot {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}
.err {
  margin-top: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.receipt {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.receipt-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.receipt-desc {
  font-size: 12px;
  color: var(--pv-muted);
}
.receipt-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  padding: 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.receipt-grid label {
  display: block;
  margin-bottom: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.receipt-grid .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.receipt-actions {
  display: flex;
  gap: 12px;
}
@media (max-width: 1280px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
