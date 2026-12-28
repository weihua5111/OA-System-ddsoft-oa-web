<script setup lang="ts">
// 20261225-chenweihua：FE-W16-07 监督协同。
// 协同机制清单（与巡视 / 纪检 / 风控 / 财务 / 人力）；线索移送台账（编号 / 移送方 / 接收方 / 事项 / 状态）+ 筛选分页；
// 联合检查记录；新建移送弹窗与移送状态流转。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import PanelCard from '../components/PanelCard.vue';
import { assuranceOpsApi } from '../api/assurance-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { C10TraceList, createPageTrail, exportTableCsv, fileStamp, requireFields } from '../demo/ext/depth-C10';
import type {
  ClueStatus,
  ClueTransfer,
  JointCmd,
  JointInspection,
  MechanismCmd,
  SynergyMechanism
} from '../demo/ext/assurance-ops';

defineOptions({ name: 'AuditAssuranceSynergy' });

const pageTrail = createPageTrail();

const CLUE_STATUS_MAP: Record<ClueStatus, string> = {
  PENDING: '待接收',
  ACCEPTED: '已接收',
  FEEDBACK: '已反馈',
  CLOSED: '办结'
};
const CLUE_TAG: Record<ClueStatus, 'warning' | 'info' | 'success' | 'default'> = {
  PENDING: 'warning',
  ACCEPTED: 'info',
  FEEDBACK: 'success',
  CLOSED: 'default'
};

const loading = ref(false);
const err = ref('');
const mechanisms = ref<SynergyMechanism[]>([]);
const clues = ref<ClueTransfer[]>([]);
const joints = ref<JointInspection[]>([]);

const query = reactive({ status: null as string | null, keyword: '' });

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [m, c, j] = await Promise.all([
      assuranceOpsApi.synergy.mechanisms(),
      assuranceOpsApi.synergy.clues({ status: query.status, keyword: query.keyword.trim() }),
      assuranceOpsApi.synergy.joints()
    ]);
    mechanisms.value = m;
    clues.value = c;
    joints.value = j;
  } catch (e) {
    err.value = errText(e);
    clues.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const CLUE_ACTION_TEXT: Record<ClueStatus, string> = {
  PENDING: '待研判',
  ACCEPTED: '接收',
  FEEDBACK: '反馈处理结果',
  CLOSED: '办结'
};

async function clueStatus(c: ClueTransfer, status: ClueStatus): Promise<void> {
  try {
    await assuranceOpsApi.synergy.clueStatus(c.id, status);
    pageTrail.push('线索状态流转', `${c.code} → ${CLUE_ACTION_TEXT[status]}`);
    toastOk(`已${CLUE_ACTION_TEXT[status]}，流转记录已更新`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新建移送 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { fromParty: '审计部', toParty: '审计部', matter: '', deadline: '', remark: '' }
});

function openCreate(): void {
  modal.form = { fromParty: '审计部', toParty: '审计部', matter: '', deadline: '', remark: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.fromParty.trim()) {
    toastError('请选择移送方');
    return;
  }
  if (!modal.form.toParty.trim()) {
    toastError('请选择接收方');
    return;
  }
  if (modal.form.fromParty === modal.form.toParty) {
    toastError('移送方与接收方不能相同');
    return;
  }
  if (!modal.form.matter.trim()) {
    toastError('请填写移送事项');
    return;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(modal.form.deadline)) {
    toastError('请选择办理截止日期');
    return;
  }
  modal.saving = true;
  try {
    await assuranceOpsApi.synergy.clueCreate({
      fromParty: modal.form.fromParty,
      toParty: modal.form.toParty,
      matter: modal.form.matter,
      deadline: modal.form.deadline,
      remark: modal.form.remark
    });
    pageTrail.push('新建线索移送', `${modal.form.fromParty} → ${modal.form.toParty}：${modal.form.matter}`);
    toastOk('线索已移送');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const clueOptions = computed(() => [
  ...new Set([...clues.value.map(c => c.fromParty), ...clues.value.map(c => c.toParty)])
]);

// ---------------- 协同机制维护 ----------------

const mechModal = reactive({ show: false, saving: false, editingId: '', form: emptyMech() });

function emptyMech(): MechanismCmd {
  return { counterpart: '', matter: '', frequency: '季度', ownerDept: '审计部', status: 'ACTIVE', note: '' };
}

function openMechCreate(): void {
  mechModal.editingId = '';
  mechModal.form = emptyMech();
  mechModal.show = true;
}

function openMechEdit(m: SynergyMechanism): void {
  mechModal.editingId = m.id;
  mechModal.form = {
    counterpart: m.counterpart,
    matter: m.matter,
    frequency: m.frequency,
    ownerDept: m.ownerDept,
    status: m.status,
    note: m.note
  };
  mechModal.show = true;
}

async function submitMech(): Promise<void> {
  const f = mechModal.form;
  const msg = requireFields([
    { label: '协同单位', value: f.counterpart },
    { label: '协同事项', value: f.matter }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  mechModal.saving = true;
  try {
    if (mechModal.editingId) {
      await assuranceOpsApi.synergy.mechanismUpdate(mechModal.editingId, f);
      pageTrail.push('编辑协同机制', f.counterpart);
      toastOk('协同机制已更新');
    } else {
      await assuranceOpsApi.synergy.mechanismCreate(f);
      pageTrail.push('新增协同机制', f.counterpart);
      toastOk('协同机制已新增');
    }
    mechModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    mechModal.saving = false;
  }
}

async function removeMech(m: SynergyMechanism): Promise<void> {
  try {
    await assuranceOpsApi.synergy.mechanismRemove(m.id);
    pageTrail.push('删除协同机制', `${m.code} ${m.counterpart}`);
    toastOk(`机制 ${m.code} 已删除`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function toggleMech(m: SynergyMechanism): Promise<void> {
  try {
    await assuranceOpsApi.synergy.mechanismUpdate(m.id, {
      counterpart: m.counterpart,
      matter: m.matter,
      frequency: m.frequency,
      ownerDept: m.ownerDept,
      status: m.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE',
      note: m.note
    });
    pageTrail.push(m.status === 'ACTIVE' ? '暂停协同机制' : '恢复协同机制', m.code);
    toastOk(m.status === 'ACTIVE' ? '机制已暂停' : '机制已恢复运行');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function removeClue(c: ClueTransfer): Promise<void> {
  try {
    await assuranceOpsApi.synergy.clueRemove(c.id);
    pageTrail.push('删除移送线索', c.code);
    toastOk(`线索 ${c.code} 已删除`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 联合检查维护 ----------------

const jointModal = reactive({ show: false, saving: false, form: { title: '', parties: '', date: '', result: '' } });

function openJointCreate(): void {
  jointModal.form = { title: '', parties: '', date: new Date().toISOString().slice(0, 10), result: '' };
  jointModal.show = true;
}

async function submitJoint(): Promise<void> {
  if (!jointModal.form.title.trim()) {
    toastError('请填写联合检查名称');
    return;
  }
  jointModal.saving = true;
  try {
    const cmd: JointCmd = {
      title: jointModal.form.title,
      parties: jointModal.form.parties,
      date: jointModal.form.date,
      result: jointModal.form.result
    };
    await assuranceOpsApi.synergy.jointCreate(cmd);
    pageTrail.push('新增联合检查记录', cmd.title);
    toastOk('联合检查记录已新增');
    jointModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    jointModal.saving = false;
  }
}

async function removeJoint(j: JointInspection): Promise<void> {
  try {
    await assuranceOpsApi.synergy.jointRemove(j.id);
    pageTrail.push('删除联合检查记录', j.code);
    toastOk(`联合检查 ${j.code} 已删除`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 导出（当前筛选全量） ----------------

function exportMechanisms(): void {
  exportTableCsv(
    `协同机制清单-${fileStamp()}.csv`,
    [
      { title: '编号', key: 'code' },
      { title: '协同条线', key: 'counterpart' },
      { title: '协同事项', key: 'matter' },
      { title: '频次', key: 'frequency' },
      { title: '牵头部门', key: 'ownerDept' },
      { title: '状态', render: (r: SynergyMechanism) => (r.status === 'ACTIVE' ? '运行中' : '暂停') },
      { title: '备注', key: 'note' }
    ],
    mechanisms.value
  );
  toastOk(`已导出 ${mechanisms.value.length} 项协同机制（CSV）`);
}

function exportClues(): void {
  exportTableCsv(
    `线索移送台账-${fileStamp()}.csv`,
    [
      { title: '编号', key: 'code' },
      { title: '移送事项', key: 'matter' },
      { title: '移送方', key: 'fromParty' },
      { title: '接收方', key: 'toParty' },
      { title: '状态', render: (r: ClueTransfer) => CLUE_STATUS_MAP[r.status] },
      { title: '截止日', key: 'deadline' },
      { title: '备注', key: 'remark' }
    ],
    clues.value
  );
  toastOk(`已按当前筛选导出 ${clues.value.length} 条线索（CSV）`);
}

function exportJoints(): void {
  exportTableCsv(
    `联合检查记录-${fileStamp()}.csv`,
    [
      { title: '编号', key: 'code' },
      { title: '检查名称', key: 'title' },
      { title: '参与方', render: (r: JointInspection) => r.parties.join('、') },
      { title: '日期', key: 'date' },
      { title: '结果', key: 'result' }
    ],
    joints.value
  );
  toastOk(`已导出 ${joints.value.length} 次联合检查（CSV）`);
}

const mechanismColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: SynergyMechanism) => h('span', { class: 'mono' }, r.code) },
  { title: '协同条线', key: 'counterpart', width: 150 },
  {
    title: '协同事项',
    key: 'matter',
    minWidth: 200,
    render: (r: SynergyMechanism) => h('div', {}, [h('div', {}, r.matter), h('div', { class: 'sub-text' }, r.note)])
  },
  { title: '频次', key: 'frequency', width: 110 },
  { title: '牵头部门', key: 'ownerDept', width: 130 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: SynergyMechanism) =>
      h(NTag, { size: 'small', bordered: false, type: r.status === 'ACTIVE' ? 'success' : 'default' }, () =>
        r.status === 'ACTIVE' ? '运行中' : '暂停'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (r: SynergyMechanism) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openMechEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => toggleMech(r) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'warning', size: 'tiny' }, () =>
                r.status === 'ACTIVE' ? '暂停' : '启用'
              ),
            default: () => (r.status === 'ACTIVE' ? '确认暂停该协同机制？' : '确认恢复该协同机制运行？')
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeMech(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除协同机制 ${r.code}？仅作用于演示内存态。`
          }
        )
      ])
  }
];

const clueColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: ClueTransfer) => h('span', { class: 'mono' }, r.code) },
  {
    title: '移送事项',
    key: 'matter',
    minWidth: 200,
    render: (r: ClueTransfer) => h('div', {}, [h('div', {}, r.matter), h('div', { class: 'sub-text' }, r.remark)])
  },
  {
    title: '移送方 → 接收方',
    key: 'parties',
    width: 170,
    render: (r: ClueTransfer) => h('span', { class: 'nowrap' }, `${r.fromParty} → ${r.toParty}`)
  },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (r: ClueTransfer) =>
      h(NTag, { size: 'small', bordered: false, type: CLUE_TAG[r.status] }, () => CLUE_STATUS_MAP[r.status])
  },
  {
    title: '截止日',
    key: 'deadline',
    width: 110,
    render: (r: ClueTransfer) => h('span', { class: 'nowrap' }, r.deadline)
  },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    render: (r: ClueTransfer) =>
      h('div', { class: 'ops' }, [
        r.status === 'PENDING'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => clueStatus(r, 'ACCEPTED') },
              {
                trigger: () => h(NButton, { text: true, type: 'info', size: 'tiny' }, () => '接收'),
                default: () => '确认接收该线索移送？接收后进入办理中。'
              }
            )
          : null,
        r.status === 'ACCEPTED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => clueStatus(r, 'FEEDBACK') },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '反馈'),
                default: () => '确认已完成办理并反馈结果？'
              }
            )
          : null,
        r.status === 'FEEDBACK'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => clueStatus(r, 'CLOSED') },
              {
                trigger: () => h(NButton, { text: true, type: 'primary', size: 'tiny' }, () => '办结'),
                default: () => '确认该线索已办结归档？'
              }
            )
          : null,
        h(
          NPopconfirm,
          { onPositiveClick: () => removeClue(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除线索 ${r.code}？仅作用于演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="监督协同" desc="与巡视、纪检、风控、财务、人力等条线的协同机制、线索移送与联合检查记录">
    <PageAiAdvice page-key="assurance/synergy" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportClues">导出线索 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建移送</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <PanelCard title="协同机制清单">
      <template #extra>
        <span class="extra-text">{{ mechanisms.length }} 项机制</span>
        <NButton size="tiny" @click="exportMechanisms">导出</NButton>
        <NButton size="tiny" type="primary" @click="openMechCreate">新增机制</NButton>
      </template>
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="mechanismColumns"
          :data="mechanisms"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无协同机制，可新增与巡视/纪检/风控等条线的协同安排" size="small">
              <NButton size="small" type="primary" @click="openMechCreate">新增机制</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>
    </PanelCard>

    <PanelCard title="线索移送台账">
      <template #extra>
        <span class="extra-text">{{ clues.length }} 条线索</span>
        <NButton size="tiny" @click="exportClues">导出</NButton>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="(Object.keys(CLUE_STATUS_MAP) as ClueStatus[]).map(k => ({ label: CLUE_STATUS_MAP[k], value: k }))"
          style="width: 120px"
          @update:value="load"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="事项 / 移送方 / 接收方"
          clearable
          style="width: 200px"
          @keyup.enter="load"
        />
      </template>
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="clueColumns"
          :data="clues"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无移送线索，可发起跨条线线索移送" size="small">
              <NButton size="small" type="primary" @click="openCreate">新建移送</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>
    </PanelCard>

    <PanelCard title="联合检查记录">
      <template #extra>
        <span class="extra-text">{{ joints.length }} 次联合检查</span>
        <NButton size="tiny" @click="exportJoints">导出</NButton>
        <NButton size="tiny" type="primary" @click="openJointCreate">新增联合检查</NButton>
      </template>
      <NSpin :show="loading">
        <div class="joint-list">
          <div v-for="j in joints" :key="j.id" class="joint-row">
            <div class="joint-head">
              <span class="joint-title">{{ j.title }}</span>
              <span class="joint-head-right">
                <span class="mono">{{ j.date }}</span>
                <NPopconfirm @positive-click="removeJoint(j)">
                  <template #trigger>
                    <NButton size="tiny" text type="error">删除</NButton>
                  </template>
                  确认删除该联合检查记录？仅作用于演示内存态。
                </NPopconfirm>
              </span>
            </div>
            <div class="joint-parties">
              <NTag v-for="p in j.parties" :key="p" size="tiny" :bordered="false" type="info">{{ p }}</NTag>
              <NEmpty v-if="!j.parties.length" size="small" description="暂无参与方" />
            </div>
            <div class="sub-text">{{ j.result }}</div>
          </div>
          <NEmpty v-if="!joints.length && !loading" description="暂无联合检查记录，可新增" size="small">
            <NButton size="small" type="primary" @click="openJointCreate">新增联合检查</NButton>
          </NEmpty>
        </div>
      </NSpin>
    </PanelCard>

    <PanelCard title="操作轨迹（演示内存态，刷新复位）">
      <C10TraceList :items="pageTrail.items" />
    </PanelCard>

    <NModal v-model:show="modal.show" preset="card" title="新建线索移送" style="width: 560px">
      <div class="form-grid">
        <div class="f-row">
          <label>
            移送方
            <i>*</i>
          </label>
          <NSelect
            v-model:value="modal.form.fromParty"
            size="small"
            :options="clueOptions.map(o => ({ label: o, value: o }))"
          />
        </div>
        <div class="f-row">
          <label>
            接收方
            <i>*</i>
          </label>
          <NSelect
            v-model:value="modal.form.toParty"
            size="small"
            :options="clueOptions.map(o => ({ label: o, value: o }))"
          />
        </div>
        <div class="f-row span2">
          <label>
            移送事项
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.matter" type="textarea" size="small" :rows="3" />
        </div>
        <div class="f-row">
          <label>
            办理截止
            <i>*</i>
          </label>
          <input v-model="modal.form.deadline" type="date" class="date-native" />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="modal.form.remark" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="mechModal.show"
      preset="card"
      :title="mechModal.editingId ? '编辑协同机制' : '新增协同机制'"
      style="width: 560px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>
            协同单位
            <i>*</i>
          </label>
          <NInput v-model:value="mechModal.form.counterpart" size="small" placeholder="如 巡视办 / 纪检监察组" />
        </div>
        <div class="f-row">
          <label>协同频次</label>
          <NSelect
            v-model:value="mechModal.form.frequency"
            size="small"
            :options="['月度', '季度', '半年度', '年度', '按需'].map(v => ({ label: v, value: v }))"
          />
        </div>
        <div class="f-row span2">
          <label>
            协同事项
            <i>*</i>
          </label>
          <NInput v-model:value="mechModal.form.matter" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row">
          <label>牵头部门</label>
          <NInput v-model:value="mechModal.form.ownerDept" size="small" />
        </div>
        <div class="f-row">
          <label>状态</label>
          <NSelect
            v-model:value="mechModal.form.status"
            size="small"
            :options="[
              { label: '运行中', value: 'ACTIVE' },
              { label: '暂停', value: 'PAUSED' }
            ]"
          />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="mechModal.form.note" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="mechModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="mechModal.saving" @click="submitMech">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="jointModal.show" preset="card" title="新增联合检查记录" style="width: 560px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            检查名称
            <i>*</i>
          </label>
          <NInput v-model:value="jointModal.form.title" size="small" placeholder="如 采购领域联合监督检查" />
        </div>
        <div class="f-row span2">
          <label>参与方</label>
          <NInput v-model:value="jointModal.form.parties" size="small" placeholder="多个参与方以逗号或顿号分隔" />
        </div>
        <div class="f-row">
          <label>日期</label>
          <input v-model="jointModal.form.date" type="date" class="date-native" />
        </div>
        <div class="f-row span2">
          <label>检查结果</label>
          <NInput v-model:value="jointModal.form.result" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="jointModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="jointModal.saving" @click="submitJoint">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.nowrap {
  white-space: nowrap;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.joint-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.joint-row {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.joint-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.joint-head-right {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.extra-text {
  font-size: 12px;
  color: var(--pv-muted);
  margin-right: 4px;
}
.joint-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.joint-parties {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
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
.date-native {
  width: 100%;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text);
  font-size: 12px;
  box-sizing: border-box;
}
.date-native:focus {
  outline: none;
  border-color: var(--pv-primary);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
