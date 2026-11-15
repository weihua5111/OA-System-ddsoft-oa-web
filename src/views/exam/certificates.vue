<script setup lang="ts">
// 20261115-chenweihua：证书管理（模板维护 + 证书列表 + 编号验真 + 撤销 + 渲染下载）。
// 依赖：demo/store、demo/grading、logic/certificate、ExPage/ExBadge/ExCertificate。
import { h, ref } from 'vue';
import { type DataTableColumns, NButton, NDataTable } from 'naive-ui';
import type { CertTemplate, Certificate } from '@/types/api/exam';
import { db, pushToast } from './demo/store';
import { removeCertTemplate, revokeCertificate, saveCertTemplate } from './demo/grading';
import { validateCertNo } from './demo/logic/certificate';
import { C } from './demo/theme';
import ExPage from './components/ExPage.vue';
import ExBadge from './components/ExBadge.vue';
import ExCertificate from './components/ExCertificate.vue';

const tab = ref('certs');
const candName = (id: string) => db.candidates.find(c => c.id === id)?.name ?? id;
const examName = (id: string) => db.exams.find(e => e.id === id)?.name ?? id;
const active = ref<Certificate | null>(null);

const certColumns: DataTableColumns<Certificate> = [
  { title: '证书编号', key: 'certNo', width: 200, render: row => h('span', { class: 'mono' }, row.certNo) },
  { title: '持有人', key: 'candidate', width: 90, render: row => candName(row.candidateId) },
  { title: '考试', key: 'exam', minWidth: 180, ellipsis: { tooltip: true }, render: row => examName(row.examId) },
  {
    title: '验真',
    key: 'valid',
    width: 90,
    render: row =>
      h(ExBadge, {
        text: validateCertNo(row.certNo) ? '通过' : '失败',
        color: validateCertNo(row.certNo) ? C.green : C.red
      })
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row =>
      h(ExBadge, { text: row.status === 'valid' ? '有效' : '已撤销', color: row.status === 'valid' ? C.green : C.gray })
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    render: row =>
      h('div', { class: 'row-actions' }, [
        h(
          NButton,
          { size: 'tiny', quaternary: true, type: 'primary', onClick: () => (active.value = row) },
          () => '查看'
        ),
        row.status === 'valid'
          ? h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'error', onClick: () => revokeCertificate(row.id, '管理员撤销') },
              () => '撤销'
            )
          : null
      ])
  }
];

// 验真工具
const verifyInput = ref('');
const verifyResult = ref<boolean | null>(null);
function doVerify(): void {
  verifyResult.value = validateCertNo(verifyInput.value.trim());
}

// 模板
const tplColumns: DataTableColumns<CertTemplate> = [
  { title: '模板名称', key: 'name', width: 180 },
  { title: '证书标题', key: 'title', width: 180 },
  { title: '签发单位', key: 'issuer', width: 180 },
  {
    title: '绑定考试',
    key: 'exams',
    width: 100,
    render: row => db.exams.filter(e => e.certTemplateId === row.id).length
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    render: row =>
      h('div', { class: 'row-actions' }, [
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openTpl(row) }, () => '编辑'),
        h(
          NButton,
          { size: 'tiny', quaternary: true, type: 'error', onClick: () => removeCertTemplate(row.id) },
          () => '删除'
        )
      ])
  }
];
const tplVisible = ref(false);
function blankTpl(): CertTemplate {
  return {
    id: '',
    name: '',
    title: '',
    body: '兹证明 {name} 已通过《{exam}》，成绩 {score} 分，特发此证。日期：{date}。',
    issuer: ''
  };
}
const tplForm = ref<CertTemplate>(blankTpl());
function openTpl(row?: CertTemplate): void {
  tplForm.value = row ? JSON.parse(JSON.stringify(row)) : blankTpl();
  tplVisible.value = true;
}
async function saveTpl(): Promise<void> {
  if (!tplForm.value?.name.trim()) {
    pushToast('error', '模板名称必填');
    return;
  }
  await saveCertTemplate(tplForm.value);
  tplVisible.value = false;
}
</script>

<template>
  <ExPage
    title="证书管理"
    :desc="`证书 ${db.certificates.length} 张 · 模板 ${db.certTemplates.length} 套 · 编号含校验位可验真`"
  >
    <template #actions>
      <NButton v-if="tab === 'templates'" size="small" type="primary" @click="openTpl()">新建模板</NButton>
    </template>

    <NTabs :value="tab" type="line" @update:value="(v: any) => (tab = v)">
      <NTabPane name="certs" :tab="`证书列表（${db.certificates.length}）`">
        <div class="verify-bar">
          <NInput
            :value="verifyInput"
            size="small"
            placeholder="输入证书编号验真，如 CERT-XX2026E3-0001-X"
            class="verify-input"
            @update:value="(v: any) => (verifyInput = v)"
          />
          <NButton size="small" @click="doVerify">验真</NButton>
          <ExBadge
            v-if="verifyResult !== null"
            :text="verifyResult ? '编号有效' : '编号无效或已篡改'"
            :color="verifyResult ? C.green : C.red"
          />
        </div>
        <NDataTable
          :columns="certColumns"
          :data="db.certificates"
          :row-key="(r: Certificate) => r.id"
          size="small"
          :bordered="false"
          :max-height="520"
        />
      </NTabPane>
      <NTabPane name="templates" :tab="`证书模板（${db.certTemplates.length}）`">
        <NDataTable
          :columns="tplColumns"
          :data="db.certTemplates"
          :row-key="(r: CertTemplate) => r.id"
          size="small"
          :bordered="false"
        />
      </NTabPane>
    </NTabs>

    <NDrawer :show="!!active" :width="640" @update:show="(v: boolean) => !v && (active = null)">
      <NDrawerContent title="证书详情" closable @close="active = null">
        <ExCertificate v-if="active" :cert="active" />
      </NDrawerContent>
    </NDrawer>

    <NModal
      :show="tplVisible"
      preset="card"
      :title="tplForm?.id ? '编辑模板' : '新建模板'"
      class="tpl-modal"
      @update:show="(v: boolean) => (tplVisible = v)"
    >
      <NForm v-if="tplForm" label-placement="left" label-width="80" size="small">
        <NFormItem label="模板名称" required>
          <NInput :value="tplForm.name" @update:value="(v: any) => (tplForm.name = v)" />
        </NFormItem>
        <NFormItem label="证书标题">
          <NInput :value="tplForm.title" @update:value="(v: any) => (tplForm.title = v)" />
        </NFormItem>
        <NFormItem label="正文">
          <NInput :value="tplForm.body" type="textarea" :rows="3" @update:value="(v: any) => (tplForm.body = v)" />
        </NFormItem>
        <NFormItem label="签发单位">
          <NInput :value="tplForm.issuer" @update:value="(v: any) => (tplForm.issuer = v)" />
        </NFormItem>
        <p class="tpl-hint">占位符：{name} 姓名 · {exam} 考试名 · {score} 成绩 · {date} 日期</p>
      </NForm>
      <template #footer>
        <div class="modal-foot">
          <NButton size="small" @click="tplVisible = false">取消</NButton>
          <NButton size="small" type="primary" @click="saveTpl">保存</NButton>
        </div>
      </template>
    </NModal>
  </ExPage>
</template>

<style scoped>
.verify-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.verify-input {
  width: 360px;
}
.mono {
  font-variant-numeric: tabular-nums;
  font-size: 12px;
}
.row-actions {
  display: flex;
  gap: 2px;
}
.tpl-modal {
  width: 520px;
}
.tpl-hint {
  font-size: 12px;
  color: var(--ex-faint);
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
