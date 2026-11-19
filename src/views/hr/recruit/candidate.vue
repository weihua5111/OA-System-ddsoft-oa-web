<script setup lang="ts">
// 20261116-chenweihua：候选人（P3 Task 5，FR-REC-03 / TC-REC-04）。简历录入（分节表单+附件：DTO 冻结
// resumeUrl 为单值串，取首个附件 url 投影）+渠道/标签；黑名单命中消费 P0 blacklistHit（只消费不改规则层）：
// 弹窗内按手机号即时命中提示，原因仅 BLACKLIST_VIEW 授权可见（黑名单台账同口径），命中不拦截保存
// （种子 CA1 即存量命中档案），保存时按当前名单计算 blacklistHit 标记并警示谨慎推进；手机/邮箱去重
// （编辑排除自身）；人才库沉淀：保存写 hdb.talents（source=candidate，姓名/标签对齐——已沉淀者同步
// 原记录杜绝同 talentId 双姓名，未沉淀者新建并回填 talentId；人才库是独立资产，不随候选人删除回收）。
// 依赖：demo/store、demo/source、demo/logic、core/perms、共享组件。被依赖：/hr/recruit/candidate 路由。
// 约束：页面级 REC_VIEW 守卫；R31 写入口独立复核 hrCan；R29 授权收回即关闭残留编辑弹窗；
// R44 写入口 in-flight 守卫；syncFailed 数组身份判定（leave-balance 先例）；草稿 id 与沉淀人才 id
// 打开弹窗一次生成挂 editing 模型（HrForm 全量 emit 浅合并保 id），失败重试复用防重复落库。
import { computed, h, ref, watch } from 'vue';
import type { HrCandidate } from '@/types/api/hr/talent';
import type { HrTalent } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import HrSensitive from '../components/hr-sensitive.vue';
import { hdb, localTimestamp, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { blacklistHit, maskPhone } from '../demo/logic';
import { HR_PERMS, hrCan } from '../core/perms';

const canView = computed(() => hrCan(HR_PERMS.REC_VIEW));
const canEdit = computed(() => hrCan(HR_PERMS.REC_EDIT));
// 命中原因属黑名单台账敏感信息：无 BLACKLIST_VIEW 只见命中事实，不见原因明细。
const canSeeReason = computed(() => hrCan(HR_PERMS.BLACKLIST_VIEW));

const CHANNELS = ['内推', '猎头', '招聘网站', '校园招聘'];
const channelOptions = CHANNELS.map(c => ({ label: c, value: c }));
// 派生展示行（标签串/命中/沉淀标记不落库）；手机列 HrSensitive 掩码，明文查看须 REC_EDIT 且留痕。
const candidateRows = computed(() =>
  hdb.candidates.map(c => ({
    ...c,
    tagsText: c.tags.join('、'),
    hitText: c.blacklistHit ? '黑名单命中' : '—',
    talentText: c.talentId ? '已沉淀' : '—'
  }))
);
function logPhoneView(r: { id: string; name: string }) {
  logChange({
    entity: 'candidate',
    entityId: r.id,
    entityName: r.name,
    field: 'phone(明文查看)',
    before: '',
    after: ''
  });
}
const columns = [
  { key: 'name', title: '姓名', width: 110 },
  {
    key: 'phone',
    title: '手机号',
    width: 160,
    render: (r: any) =>
      h(HrSensitive, { value: r.phone, kind: 'phone', canView: canEdit.value, onView: () => logPhoneView(r) })
  },
  { key: 'email', title: '邮箱', width: 200 },
  { key: 'channel', title: '渠道', width: 100 },
  { key: 'tagsText', title: '标签', width: 140 },
  { key: 'hitText', title: '黑名单', width: 100 },
  { key: 'talentText', title: '人才库', width: 90 },
  { key: 'createTime', title: '建档日期', width: 110 }
];

const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
const sections: HrSection[] = [
  {
    title: '基本信息',
    fields: [
      { key: 'name', label: '姓名', type: 'text', required: true },
      { key: 'phone', label: '手机号', type: 'text', required: true },
      { key: 'email', label: '邮箱', type: 'text', required: true },
      { key: 'channel', label: '渠道', type: 'select', required: true, options: channelOptions }
    ]
  },
  {
    title: '简历与标签',
    fields: [
      { key: 'tagsText', label: '标签（顿号/逗号分隔）', type: 'text' },
      { key: 'resumeFiles', label: '简历附件', type: 'attachment' }
    ]
  }
];
// 命中提示：录入手机号即时比对 P0 黑名单（blacklistHit 纯函数，口径唯一）。
const phoneHit = computed(() =>
  editing.value ? blacklistHit(String(editing.value.phone ?? '').trim(), hdb.blacklist) : undefined
);

// R29：编辑权收回即关闭残留编辑弹窗（列表查看属 REC_VIEW，不收）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  editingId.value = null;
  // 草稿 id 与沉淀人才 id 打开弹窗时一次生成挂模型，失败重试复用防重复落库。
  editing.value = {
    id: nextId('CA'),
    talentId: nextId('TL'),
    name: '',
    phone: '',
    email: '',
    channel: null,
    tagsText: '',
    resumeFiles: []
  };
}
function openEdit(row: { id: string }) {
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源再取工作副本（R39 同口径）。
  const src = hdb.candidates.find(c => c.id === row.id);
  if (!src) return;
  editingId.value = src.id;
  editing.value = {
    talentId: src.talentId || nextId('TL'),
    name: src.name,
    phone: src.phone,
    email: src.email,
    channel: src.channel,
    tagsText: src.tags.join('、'),
    resumeFiles: src.resumeUrl ? [{ name: src.resumeUrl.split('/').pop() || '简历.pdf', url: src.resumeUrl }] : []
  };
}
// 写入逐笔成功判定（leave-balance 先例）：backendWrite 返回 true 仅表示已路由不代表成功，
// 成功回填必整体替换数组（reloadDataset），故以回填数组身份判定：未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
function parseTags(v: any): string[] {
  return String(v ?? '')
    .split(/[,，、\s]+/)
    .map(s => s.trim())
    .filter(Boolean);
}
// 基础字段门独立成函数（complexity≤20）：姓名/手机/邮箱格式与渠道有效性。
function candidateFieldsError(model: Record<string, any>): string {
  if (!String(model.name ?? '').trim()) return '姓名必填';
  if (!/^1\d{10}$/.test(String(model.phone ?? '').trim())) return '手机号须为 11 位大陆手机号';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(model.email ?? '').trim())) return '邮箱格式不正确';
  if (!CHANNELS.includes(model.channel)) return '渠道无效';
  return '';
}
// 去重门：手机/邮箱唯一（编辑排除自身），重复档案会分裂面试/评价时间线。
function candidateDupError(phone: string, email: string): string {
  if (hdb.candidates.some(c => c.id !== editingId.value && c.phone === phone)) {
    return '该手机号已存在候选人档案，请勿重复录入';
  }
  if (hdb.candidates.some(c => c.id !== editingId.value && c.email === email)) {
    return '该邮箱已存在候选人档案，请勿重复录入';
  }
  return '';
}
// 写前数据门：字段门+去重门。通过返回 payload，拒绝返回提示文案（调用方弹错中止）；
// 编辑按 id 重解析真源；blacklistHit 按当前名单即时计算，不吃模型残留旧标记。
function resolveCandidate(model: Record<string, any>): HrCandidate | string {
  const err = candidateFieldsError(model) || candidateDupError(String(model.phone).trim(), String(model.email).trim());
  if (err) return err;
  const src = editingId.value ? hdb.candidates.find(c => c.id === editingId.value) : undefined;
  if (editingId.value && !src) return '候选人不存在或已被删除';
  const phone = String(model.phone).trim();
  return {
    id: editingId.value ?? model.id,
    name: String(model.name).trim(),
    phone,
    email: String(model.email).trim(),
    channel: model.channel,
    tags: parseTags(model.tagsText),
    resumeUrl: model.resumeFiles?.[0]?.url ?? '',
    blacklistHit: blacklistHit(phone, hdb.blacklist) !== undefined,
    talentId: src?.talentId || model.talentId,
    createTime: src?.createTime ?? localTimestamp()
  };
}
// 沉淀投影：已沉淀者仅同步姓名/标签（保留盘点/跟进记录），未沉淀者新建 candidate 来源档案。
function talentPayloadOf(c: HrCandidate): HrTalent {
  const existing = hdb.talents.find(t => t.id === c.talentId);
  if (existing) return { ...existing, name: c.name, tags: [...c.tags] };
  return {
    id: c.talentId,
    name: c.name,
    source: 'candidate',
    userId: '',
    tags: [...c.tags],
    performance: '',
    potential: '',
    follows: [{ time: localTimestamp(), text: '候选人建档沉淀', by: 'HR' }]
  };
}
// 台账手机一律掩码，敏感明文不进变更台账（黑名单页先例同口径）。
function candidateSnapshot(c: Pick<HrCandidate, 'name' | 'phone' | 'channel'>): string {
  return `${c.name}/${maskPhone(c.phone)}/${c.channel}`;
}
function depositLocal(talent: HrTalent, existing: HrTalent | undefined) {
  if (existing) Object.assign(existing, talent);
  else hdb.talents.push(talent);
  logChange({
    entity: 'talent',
    entityId: talent.id,
    entityName: talent.name,
    field: existing ? '候选人同步' : '候选人沉淀',
    before: '',
    after: `${talent.name}/来源=候选人`
  });
}
// 后台态沉淀走 backendWrite（不本地双写不留痕）。talent 笔必须逐笔判定（syncFailed 同口径数组身份
// 判定）：主单已落库且携 talentId，径直关弹窗会留下悬空 talentId+虚假成功语义且无重试路径。失败时
// 转编辑态（editingId=draft.id）保留弹窗引导重试补沉淀：重试主单走 update 防同 id 二次 create；
// talentId 已挂模型/落库记录，重试复用同 id 补齐悬空。返回沉淀是否成功。
async function depositBackend(talent: HrTalent, existing: HrTalent | undefined, draftId: string): Promise<boolean> {
  const beforeTalents = hdb.talents;
  const handled = await backendWrite(hdb.talents, existing ? 'update' : 'create', talent);
  if (!handled || hdb.talents === beforeTalents) {
    editingId.value = draftId;
    pushToast('error', '人才库沉淀失败，候选人已保存，请再次保存补沉淀');
    return false;
  }
  return true;
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
async function saveCandidate() {
  if (writing) {
    pushToast('error', '候选人写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  const model = editing.value;
  if (!model || !formRef.value?.validate()) return;
  // 残留无 id 模型在此补一次（草稿 id 一次生成口径）。
  if (!editingId.value && !model.id) model.id = nextId('CA');
  if (!model.talentId) model.talentId = nextId('TL');
  const draft = resolveCandidate(model);
  if (typeof draft === 'string') {
    pushToast('error', draft);
    return;
  }
  const isEdit = editingId.value !== null;
  const src = isEdit ? hdb.candidates.find(c => c.id === draft.id) : undefined;
  const before = src ? candidateSnapshot(src) : '';
  // 沉淀投影先于主单写入构造：主单失败即中止，不产生孤儿人才档案。
  const talent = talentPayloadOf(draft);
  const existingTalent = hdb.talents.find(t => t.id === talent.id);
  writing = true;
  try {
    const beforeCandidates = hdb.candidates;
    const handled = await backendWrite(hdb.candidates, isEdit ? 'update' : 'create', draft);
    if (syncFailed(handled, beforeCandidates, hdb.candidates)) return;
    if (!handled) {
      if (src) Object.assign(src, draft);
      else hdb.candidates.push(draft);
      depositLocal(talent, existingTalent);
      logChange({
        entity: 'candidate',
        entityId: draft.id,
        entityName: draft.name,
        field: isEdit ? '编辑' : '新增',
        before,
        after: candidateSnapshot(draft)
      });
      if (draft.blacklistHit) pushToast('warning', '候选人命中黑名单，请谨慎推进招聘流程');
      pushToast('success', isEdit ? '候选人已更新' : '候选人已建档并沉淀人才库');
    } else if (!(await depositBackend(talent, existingTalent, draft.id))) {
      return;
    }
    editing.value = null;
    editingId.value = null;
  } finally {
    writing = false;
  }
}
async function removeCandidate(row: { id: string }) {
  if (writing) {
    pushToast('error', '候选人写入进行中');
    return;
  }
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  const src = hdb.candidates.find(c => c.id === row.id);
  if (!src) return;
  // 引用禁删先于 backendWrite：被面试/Offer 引用的候选人删掉会让下游记录失去时间线主体。
  const refs =
    hdb.interviews.filter(iv => iv.candidateId === src.id).length +
    hdb.offers.filter(o => o.candidateId === src.id).length;
  if (refs) {
    pushToast('error', `候选人被 ${refs} 条面试或 Offer 记录引用，禁止删除`);
    return;
  }
  writing = true;
  try {
    const beforeCandidates = hdb.candidates;
    const handled = await backendWrite(hdb.candidates, 'remove', { ids: [src.id] });
    if (syncFailed(handled, beforeCandidates, hdb.candidates)) return;
    if (handled) return;
    const idx = hdb.candidates.findIndex(c => c.id === src.id);
    if (idx < 0) return;
    const [removed] = hdb.candidates.splice(idx, 1);
    const snapshot = candidateSnapshot(removed);
    logChange({
      entity: 'candidate',
      entityId: removed.id,
      entityName: removed.name,
      field: '删除',
      before: snapshot,
      after: ''
    });
    pushToast('success', `已删除候选人 ${removed.name}`, () => {
      // R42：撤销也是写入口——toast 存续期角色切换后点击须复核编辑权；插入点按当前列表状态定位。
      if (!hrCan(HR_PERMS.REC_EDIT)) return;
      hdb.candidates.splice(Math.min(idx, hdb.candidates.length), 0, removed);
      logChange({
        entity: 'candidate',
        entityId: removed.id,
        entityName: removed.name,
        field: '撤销删除',
        before: '',
        after: snapshot
      });
    });
  } finally {
    writing = false;
  }
}

defineExpose({
  candidateRows,
  editing,
  editingId,
  phoneHit,
  openCreate,
  openEdit,
  saveCandidate,
  removeCandidate
});
</script>

<template>
  <HrPage title="候选人管理">
    <template v-if="canView">
      <HrCrudTable :rows="candidateRows" :columns="columns" :search-keys="['name', 'email', 'channel', 'tagsText']">
        <template #toolbar>
          <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新建候选人</NButton>
        </template>
        <template v-if="canEdit" #actions="{ row }">
          <NButton text size="small" type="primary" @click="openEdit(row)">编辑</NButton>
          <NPopconfirm positive-text="删除" @positive-click="() => removeCandidate(row)">
            <template #trigger>
              <NButton text size="small" type="error">删除</NButton>
            </template>
            删除候选人「{{ row.name }}」？人才库沉淀不随删除回收，删除后可在提示内撤销。
          </NPopconfirm>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!editing"
        preset="card"
        :title="editingId ? '编辑候选人' : '新建候选人'"
        class="hr-candidate__modal"
        @update:show="
          (v: boolean) => {
            if (!v) editing = null;
          }
        "
      >
        <template v-if="editing">
          <NAlert v-if="phoneHit" type="warning" :bordered="false" class="hr-candidate__hit">
            该候选人手机号命中黑名单：{{ phoneHit.name
            }}{{ canSeeReason ? `（${phoneHit.reason}）` : '（原因授权可见）' }}，请谨慎推进招聘流程。
          </NAlert>
          <HrForm ref="formRef" v-model="editing" :sections="sections" />
          <NButton type="primary" block class="hr-candidate__save" @click="saveCandidate">保存</NButton>
        </template>
      </NModal>
    </template>
    <div v-else class="hr-candidate__denied">
      <NEmpty description="无招聘查看权限（hr:rec:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-candidate__modal) {
  width: 640px;
}
.hr-candidate__hit {
  margin-bottom: 10px;
}
.hr-candidate__save {
  margin-top: 12px;
}
.hr-candidate__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
