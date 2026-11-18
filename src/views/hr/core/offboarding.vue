<script setup lang="ts">
// 20261115-chenweihua：离职管理（FR-CORE-18/19/20，需求 §6.2）。生命周期闭环收尾节点：
// 离职单（草稿）→模拟审批→交接清单逐项确认→生效（effectOffboarding 停用账号+终止合同+留痕）。
// 依赖：demo/store、demo/source、demo/doc-actions、demo/hr-effects、demo/mode、core/perms、共享组件。
// 被依赖：/hr/core/offboarding 路由。
// 约束：R31 写入口独立复核 hrCan；R32 生效幂等/状态门/交接门禁先于 backendWrite 路由；
// 共享抽屉无扩展插槽（引擎只消费不改）：编辑态交接清单经 sections 逐项 select（入职清单先例），
// 审批后交接确认（抽屉只读）以列表下方 NCheckbox 面板承接（裁决 R38 同口径，引擎插槽扩展后回迁）。
// R39：后台态写回先乐观写真源再路由，回填整数组替换后按 id 重解析 current，防面板回弹与丢失更新；
// R41：草稿/驳回态清单结构可配置（添加/删除项），与勾选同一写口径。
import { computed, h, ref, watch } from 'vue';
import { NTag } from 'naive-ui';
import type { HrOffboarding } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrDocDrawer from '../components/hr-doc-drawer.vue';
import HrStatusTag from '../components/hr-status-tag.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, localTimestamp, nextId, pushToast } from '../demo/store';
import { backendEffect, backendWrite } from '../demo/source';
import { applyDocAction } from '../demo/doc-actions';
import { effectOffboarding } from '../demo/hr-effects';
import { demoMode } from '../demo/mode';
import { HR_PERMS, hrCan } from './perms';

type DocAction = 'submit' | 'approve' | 'reject' | 'cancel' | 'resubmit';
// 20261115-chenweihua：清单勾选键带索引前缀，由模型适配器与 doc.handover[i].done 互转，
// 不污染单据行字段；select 用字符串值（NSelect 值类型不含 boolean，入职清单 CHECK_KEY 先例）。
const HANDOVER_KEY = 'handoverDone_';
const HANDOVER_OPTIONS = [
  { label: '未完成', value: '0' },
  { label: '已完成', value: '1' }
];
const TYPE_OPTIONS = [
  { label: '主动辞职', value: '主动辞职' },
  { label: '协商解除', value: '协商解除' },
  { label: '辞退', value: '辞退' },
  { label: '退休', value: '退休' },
  { label: '合同到期不续', value: '合同到期不续' }
];
// 20261115-chenweihua：同一员工已有在途单不再进入发起候选——避免重复发起离职单（转正候选 R37 同口径）。
const OPEN_STATUSES = ['draft', 'pending', 'approved', 'rejected'];

const canCreate = computed(() => hrCan(HR_PERMS.OFFBOARD_CREATE));
const canApprove = computed(() => hrCan(HR_PERMS.DOC_APPROVE));
// perms.ts 未设离职独立 effect 码，生效与创建同属域内写边界（与 hr-effects 复核同码）。
const canEffect = canCreate;

const show = ref(false);
const current = ref<HrOffboarding | null>(null);
const editable = computed(() => current.value?.status === 'draft' || current.value?.status === 'rejected');

const showCreate = ref(false);
const createUserId = ref<string | null>(null);

function empOf(userId: string) {
  return hdb.employees.find(e => e.id === userId);
}
const createOptions = computed(() =>
  hdb.employees
    .filter(
      e =>
        (e.empStatus === 'regular' || e.empStatus === 'probation') &&
        !hdb.offboardings.some(o => o.userId === e.id && OPEN_STATUSES.includes(o.status))
    )
    .map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }))
);

// 20261115-chenweihua：交接确认仅在审批后（交接阶段）开放——草稿/驳回经抽屉表单编辑，
// 已生效/撤销只读；面板与抽屉同一真源 doc.handover，不构成竞争写入。
const handoverEditable = computed(() => current.value?.status === 'approved' && canCreate.value);
const handoverDone = computed(() => current.value?.handover.filter(x => x.done).length ?? 0);
const handoverTotal = computed(() => current.value?.handover.length ?? 0);

const sections = computed<HrSection[]>(() => {
  const doc = current.value;
  // 员工由发起弹窗选定，不在表单内改（转正页先例）；编辑/只读均以姓名文本展示。
  const fields: HrSection['fields'] = [{ key: 'userName', label: '员工', type: 'text' }];
  if (editable.value) {
    fields.push(
      { key: 'type', label: '离职类型', type: 'select', required: true, options: TYPE_OPTIONS },
      { key: 'lastWorkDate', label: '预计最后工作日', type: 'date', required: true },
      { key: 'settlementDays', label: '年假结算折算（天）', type: 'number' },
      { key: 'reason', label: '离职原因说明', type: 'textarea' }
    );
  } else {
    fields.push(
      { key: 'type', label: '离职类型', type: 'text' },
      { key: 'lastWorkDate', label: '预计最后工作日', type: 'date' },
      { key: 'settlementDays', label: '年假结算折算（天）', type: 'number' },
      { key: 'reason', label: '离职原因说明', type: 'textarea' }
    );
  }
  const list: HrSection[] = [
    { title: '离职信息', fields },
    { title: '附件', fields: [{ key: 'attachments', label: '附件', type: 'attachment' }] }
  ];
  if (doc?.handover.length) {
    list.push({
      title: '交接清单',
      fields: doc.handover.map((c, i) => ({
        key: `${HANDOVER_KEY}${i}`,
        label: `${c.item}（${c.owner}）`,
        type: editable.value ? ('select' as const) : ('text' as const),
        options: editable.value ? HANDOVER_OPTIONS : undefined
      }))
    });
  }
  return list;
});

// 20261115-chenweihua：编辑/只读共用 modelValue——编辑态给单据行字段+清单勾选键；
// 只读态给展示值（员工姓名、清单完成文案），避免抽屉只读分支直渲 ID/布尔（入职页同口径）。
const drawerModel = computed<Record<string, any>>(() => {
  const doc = current.value;
  if (!doc) return {};
  const m: Record<string, any> = { ...doc };
  m.userName = empOf(doc.userId)?.name ?? '—';
  doc.handover.forEach((c, i) => {
    m[`${HANDOVER_KEY}${i}`] = c.done ? '1' : '0';
  });
  if (editable.value) return m;
  // 只读态附件给名称列表，避免直渲 {name,url} JSON（入职页 R29 同口径）。
  m.attachments = doc.attachments.map(a => a.name).join('、') || '—';
  doc.handover.forEach((c, i) => {
    m[`${HANDOVER_KEY}${i}`] = c.done ? '已完成' : '未完成';
  });
  return m;
});

function onModelUpdate(v: Record<string, any>) {
  const doc = current.value;
  // R29/R31：表单写回也是写入口，独立复核创建（编辑）权，不信任抽屉可编辑态。
  if (!doc || !editable.value || !canCreate.value) return;
  doc.handover.forEach((c, i) => {
    const key = `${HANDOVER_KEY}${i}`;
    if (key in v) c.done = v[key] === '1';
  });
  // NSelect/NDatePicker/NInputNumber 清空给 null：类型保留原值、日期落空串、数值落 0，避免 null 流入生效与 DTO。
  doc.type = v.type ?? doc.type;
  doc.lastWorkDate = v.lastWorkDate ?? '';
  doc.settlementDays = v.settlementDays ?? 0;
  doc.reason = v.reason ?? '';
  doc.attachments = v.attachments ?? [];
}

function openDetail(row: HrOffboarding) {
  current.value = row;
  show.value = true;
}
// R29：编辑权收回即关闭残留编辑抽屉（与入职页同口径）；只读详情不受影响。
watch(canCreate, v => {
  if (!v && show.value && editable.value) show.value = false;
});

function blankOffboarding(userId: string): HrOffboarding {
  return {
    id: nextId('OF'),
    status: 'draft',
    processInstanceId: '',
    approvedBy: '',
    approvedTime: '',
    approvalComment: '',
    createBy: 'HR',
    createTime: localTimestamp().slice(0, 10),
    userId,
    type: '主动辞职',
    lastWorkDate: '',
    reason: '',
    // 20261115-chenweihua：新建单据交接清单与种子同口径（工作交接/资产归还/账号权限回收/财务借款结清四项）。
    handover: [
      { item: '工作交接', owner: '直属上级', done: false },
      { item: '资产归还', owner: '行政', done: false },
      { item: '账号权限回收', owner: 'IT', done: false },
      { item: '财务借款结清', owner: '财务', done: false }
    ],
    settlementDays: 0,
    attachments: []
  };
}

function setCreateUser(id: string) {
  createUserId.value = id;
}

async function onCreate() {
  // R29/R31：写入口独立复核权限，授权收回后残留调用路径一律拒写。
  if (!canCreate.value) {
    pushToast('error', '无离职单据操作权限');
    return;
  }
  if (!createUserId.value) return;
  const row = blankOffboarding(createUserId.value);
  showCreate.value = false;
  createUserId.value = null;
  // 后台态经 backendWrite 路由，创建后由回填呈现，不开本地抽屉（与入职页同口径）。
  if (await backendWrite(hdb.offboardings, 'create', row)) return;
  hdb.offboardings.push(row);
  openDetail(row);
}

async function onAction(action: DocAction) {
  const doc = current.value;
  if (!doc) return;
  // R31：非审批动作（submit/cancel/resubmit）是单据写操作，复核创建（编辑）权；抽屉按钮未按权限隐藏，残留路径一律拒写。
  if (action !== 'approve' && action !== 'reject' && !canCreate.value) {
    pushToast('error', '无离职单据操作权限');
    return;
  }
  // R29：审批是特权动作，canApprove 已隐藏按钮仍独立复核；意见由抽屉写回单据行（R3）。
  if ((action === 'approve' || action === 'reject') && !canApprove.value) {
    pushToast('error', '无审批权限');
    return;
  }
  await applyDocAction(hdb.offboardings, doc, action);
}

// 20261115-chenweihua：doEffect 同步返回 {ok,msg}（页面契约，列表/抽屉/单测同一入口）；
// 演示态走内存原子生效，后台态门禁通过后异步路由（backendWrite 自身回填与提示）。
function doEffect(doc: HrOffboarding): { ok: boolean; msg: string } {
  // R31：生效写入口独立复核权限，不信任抽屉/列表按钮可见性。
  if (!canEffect.value) {
    pushToast('error', '无离职生效权限');
    return { ok: false, msg: '无离职生效权限' };
  }
  // R32：幂等短路+状态门先于 backendWrite 路由（与 effectOffboarding 内部门同口径），非法状态不发往后端。
  if (doc.status === 'effected') {
    pushToast('success', '已生效');
    return { ok: true, msg: '已生效' };
  }
  if (doc.status !== 'approved') {
    pushToast('error', '仅已审批通过的离职单可生效');
    return { ok: false, msg: '仅已审批通过的离职单可生效' };
  }
  // 交接门禁先于路由：任一项未完成整体拒绝并列明缺项，后台态也不把未交接完成的单据发往后端。
  const undone = doc.handover.filter(x => !x.done);
  if (undone.length) {
    const msg = `交接未完成：${undone.map(x => x.item).join('、')}`;
    pushToast('error', msg);
    return { ok: false, msg };
  }
  if (!demoMode.value) {
    // B4-T2：改接 POST /hr/offboarding/{id}/effect——停用账号/终止合同/年假结算后端单事务
    // （settleAnnualOnLeave 不再客户端结算）；doEffect 同步返回（页面契约），异步回填与提示由
    // backendEffect/全局请求层承载，失败原样冒后端 msg 不本地写。
    backendEffect('offboarding', doc.id, [
      'employee',
      'contract',
      'leaveBalance',
      'leaveBalanceLog',
      'changeLog'
    ]).catch(() => {});
    return { ok: true, msg: '生效请求已提交后台' };
  }
  const r = effectOffboarding(doc);
  pushToast(r.ok ? 'success' : 'error', r.msg);
  return r;
}
function onEffect() {
  if (current.value) doEffect(current.value);
}

// 20261115-chenweihua：审批后交接确认是独立写动作（非表单编辑），done 更新走 backendWrite/update（简报口径）；
// 后台态路由回填，演示态本地写回真源；仅交接阶段（approved）且持创建权可确认。
async function updateHandover(idx: number, done: boolean) {
  const doc = current.value;
  if (!doc || !canCreate.value || doc.status !== 'approved') return;
  // R39：路由前先乐观写真源——reloadDataset 会整数组替换 hdb.offboardings，若只改 payload 不改本地行，
  // 面板回弹旧值，且下一次勾选以旧行构建 payload 会覆盖已确认项（丢失更新）。
  doc.handover[idx].done = done;
  // 以最新 doc 快照构建 payload：请求在途期间的后续勾选不得改写已发出的内容。
  const payload = { ...doc, handover: doc.handover.map(x => ({ ...x })) };
  if (await backendWrite(hdb.offboardings, 'update', payload)) {
    // R39：回填后旧行引用已脱离真源，按 id 重解析 current，面板与后续写都落在最新行上。
    current.value = hdb.offboardings.find(o => o.id === doc.id) ?? null;
  }
}

// 20261115-chenweihua：R41——草稿/驳回态清单结构可配置（添加/删除项）。与 updateHandover 同一写口径：
// 乐观写真源 → payload 快照 → backendWrite/update → 回填后按 id 重解析 current（R39）。
const newItem = ref('');
const newOwner = ref('');

async function writeHandover(handover: HrOffboarding['handover']) {
  const doc = current.value;
  // R31：写入口独立复核编辑权；仅草稿/驳回可改清单结构（approved 只确认 done，其余状态只读）。
  if (!doc || !canCreate.value || !editable.value) return;
  doc.handover = handover;
  const payload = { ...doc, handover: handover.map(x => ({ ...x })) };
  if (await backendWrite(hdb.offboardings, 'update', payload)) {
    current.value = hdb.offboardings.find(o => o.id === doc.id) ?? null;
  }
}

async function addHandoverItem() {
  const doc = current.value;
  if (!doc || !canCreate.value || !editable.value) return;
  const item = newItem.value.trim();
  const owner = newOwner.value.trim();
  if (!item || !owner) {
    pushToast('error', '请填写交接项与负责人');
    return;
  }
  newItem.value = '';
  newOwner.value = '';
  await writeHandover([...doc.handover, { item, owner, done: false }]);
}

async function removeHandoverItem(idx: number) {
  const doc = current.value;
  if (!doc) return;
  await writeHandover(doc.handover.filter((_, i) => i !== idx));
}

function renderProgress(r: HrOffboarding) {
  const done = r.handover.filter(x => x.done).length;
  const text = `${done}/${r.handover.length} 项`;
  if (done < r.handover.length) return h(NTag, { size: 'small', type: 'warning', bordered: false }, () => text);
  return text;
}

const columns = [
  { key: 'userId', title: '员工', width: 110, render: (r: any) => empOf(r.userId)?.name ?? r.userId },
  { key: 'type', title: '离职类型', width: 130 },
  { key: 'lastWorkDate', title: '预计最后工作日', width: 140 },
  { key: 'handover', title: '交接进度', width: 110, render: (r: any) => renderProgress(r) },
  { key: 'status', title: '状态', width: 90, render: (r: any) => h(HrStatusTag, { status: r.status }) }
];

defineExpose({ openDetail, doEffect, onCreate, updateHandover, setCreateUser, addHandoverItem, removeHandoverItem });
</script>

<template>
  <HrPage title="离职管理">
    <NAlert v-if="demoMode" type="info" :bordered="false" class="hr-offboarding__note">
      演示口径：离职单审批通过后，在下方「交接清单」逐项确认，全部完成方可生效（停用账号、终止合同）。
    </NAlert>
    <HrCrudTable
      :rows="hdb.offboardings"
      :columns="columns"
      :search-keys="['userId', 'type', 'reason']"
      @row-click="openDetail"
    >
      <template #toolbar>
        <NButton v-if="canCreate" size="small" type="primary" @click="showCreate = true">新建离职单</NButton>
      </template>
      <template #actions="{ row }">
        <NButton text size="small" type="primary" @click="openDetail(row)">详情</NButton>
        <NButton v-if="row.status === 'approved' && canEffect" text size="small" type="success" @click="doEffect(row)">
          生效
        </NButton>
      </template>
    </HrCrudTable>
    <NCard v-if="current" size="small" :title="`交接清单（${current.id}）`" class="hr-offboarding__handover">
      <NSpace vertical :size="8">
        <span class="hr-offboarding__progress">已完成 {{ handoverDone }}/{{ handoverTotal }} 项</span>
        <!-- R41：清单可配置后项名可能重复，key 带索引防重复键告警 -->
        <div v-for="(x, i) in current.handover" :key="`${x.item}_${i}`" class="hr-offboarding__item">
          <NCheckbox
            :checked="x.done"
            :disabled="!handoverEditable"
            @update:checked="(v: boolean) => updateHandover(i, v)"
          >
            {{ x.item }}（{{ x.owner }}）
          </NCheckbox>
          <NButton v-if="editable && canCreate" text size="small" type="error" @click="removeHandoverItem(i)">
            删除
          </NButton>
        </div>
        <NSpace v-if="editable && canCreate" align="center" :size="8">
          <NInput
            :value="newItem"
            size="small"
            placeholder="交接项"
            class="hr-offboarding__add-input"
            @update:value="(v: string) => (newItem = v)"
          />
          <NInput
            :value="newOwner"
            size="small"
            placeholder="负责人"
            class="hr-offboarding__add-input"
            @update:value="(v: string) => (newOwner = v)"
          />
          <NButton size="small" type="primary" ghost @click="addHandoverItem">添加项</NButton>
        </NSpace>
        <span v-if="handoverEditable && handoverDone < handoverTotal" class="hr-offboarding__hint">
          尚有 {{ handoverTotal - handoverDone }} 项未完成，全部完成后方可生效停用账号。
        </span>
      </NSpace>
    </NCard>
    <HrDocDrawer
      :show="show"
      :doc="current"
      :sections="sections"
      :model-value="drawerModel"
      :can-approve="canApprove"
      effect-label="生效离职"
      @update:show="v => (show = v)"
      @update:model-value="onModelUpdate"
      @action="onAction"
      @effect="onEffect"
    />
    <NModal :show="showCreate" preset="card" title="发起离职" style="width: 420px" @update:show="v => (showCreate = v)">
      <NSpace vertical :size="12">
        <NSelect
          :value="createUserId"
          :options="createOptions"
          filterable
          clearable
          placeholder="选择在职员工（已有在途离职单的不列入）"
          @update:value="(v: any) => (createUserId = v)"
        />
        <NButton type="primary" :disabled="!createUserId" @click="onCreate">生成离职草稿单</NButton>
      </NSpace>
    </NModal>
  </HrPage>
</template>

<style scoped>
.hr-offboarding__note {
  margin-bottom: 10px;
}
.hr-offboarding__handover {
  margin-top: 10px;
}
.hr-offboarding__item {
  display: flex;
  gap: 10px;
  align-items: center;
}
.hr-offboarding__add-input {
  width: 160px;
}
.hr-offboarding__progress {
  font-size: 13px;
  font-weight: 600;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（Minor-5） */
  color: rgb(var(--primary-color));
}
.hr-offboarding__hint {
  font-size: 12px;
  opacity: 0.75;
}
</style>
