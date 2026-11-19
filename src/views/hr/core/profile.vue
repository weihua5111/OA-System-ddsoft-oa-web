<script setup lang="ts">
// 20261115-chenweihua：360°员工档案（FR-CORE-06~08）。九页签聚合 sys_user 投影与该员工全部从表：
// 基本信息（敏感掩码/关键字段单据驱动）/教育/履历/家庭（行项目编辑）/证照/合同/奖惩（只读）/
// 薪酬沿革（SALARY_VIEW 授权可见）/异动时间线（留痕+四类单据倒序合并）。
// 依赖：demo/store、demo/source、core/perms、共享组件、profile/ 子组件。被依赖：/hr/core/profile/:id 路由。
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrStatusTag from '../components/hr-status-tag.vue';
import HrTimeline from '../components/hr-timeline.vue';
import { hdb, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { HR_PERMS, hrCan } from './perms';
import ProfileBasic from './profile/basic-tab.vue';
import ProfileRowsTab from './profile/rows-tab.vue';
import {
  DOC_STATUS_LABEL,
  EDITABLE_BASIC_KEYS,
  certificateColumns,
  contractColumns,
  educationColumns,
  educationRowColumns,
  familyColumns,
  familyRowColumns,
  rewardPunishmentColumns,
  salaryColumns,
  workExpColumns,
  workExpRowColumns
} from './profile/meta';

// 20261115-chenweihua：宿主 safeTransformRoute 会把 :id 自动补成 props；直接 mount/测试经路由参数兜底。
const props = defineProps<{ id?: string }>();
const route = useRoute();
const router = useRouter();
const empId = computed(() => props.id ?? String(route.params.id ?? ''));
const employee = computed(() => hdb.employees.find(e => e.id === empId.value));

const deptName = computed(() => hdb.depts.find(d => d.id === employee.value?.deptId)?.name ?? '—');
const postName = computed(() => hdb.posts.find(p => p.id === employee.value?.postId)?.name ?? '—');
const levelName = computed(() => hdb.levels.find(l => l.id === employee.value?.levelId)?.name ?? '—');
const pageTitle = computed(() => (employee.value ? `员工档案 · ${employee.value.name}` : '员工档案'));

const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));
const canEdit = computed(() => hrCan(HR_PERMS.PROFILE_EDIT));
const tab = ref('basic');
// 20261115-chenweihua：角色切走（如演示切到 employee）时薪酬页签整体消失，
// 若停留在该页签会只剩空白，故授权收回即回基本信息。
watch(canSalary, v => {
  if (!v && tab.value === 'salary') tab.value = 'basic';
});

const eduRows = computed(() => hdb.educations.filter(r => r.userId === empId.value));
const workRows = computed(() => hdb.workExps.filter(r => r.userId === empId.value));
const familyRows = computed(() => hdb.families.filter(r => r.userId === empId.value));
const certRows = computed(() => hdb.certificates.filter(r => r.userId === empId.value));
const contractRows = computed(() => hdb.contracts.filter(r => r.userId === empId.value));
const rpRows = computed(() => hdb.rewardPunishments.filter(r => r.userId === empId.value));
const salaryRows = computed(() =>
  hdb.salaryHistory.filter(r => r.userId === empId.value).sort((a, b) => b.effectDate.localeCompare(a.effectDate))
);

// 20261115-chenweihua：只放行非关键字段白名单（与编辑表单同源），关键字段变更必须走单据生效联动；
// 演示态逐字段 Object.assign+logChange 前后值，值未变的字段不写噪声留痕。
async function saveBasic(patch: Record<string, any>) {
  // 20261115-chenweihua：R29——写入口独立复核编辑权，与 R19 明文查看同口径：
  // 不信任入口按钮 v-if，授权收回后残留调用路径一律拒写。
  if (!canEdit.value) return;
  const emp = employee.value;
  if (!emp) return;
  const clean: Record<string, any> = {};
  EDITABLE_BASIC_KEYS.forEach(k => {
    if (k in patch) clean[k] = typeof patch[k] === 'string' ? patch[k].trim() : patch[k];
  });
  if (await backendWrite(hdb.employees, 'update', { ...emp, ...clean })) return;
  const target = emp as Record<string, any>;
  let changed = 0;
  EDITABLE_BASIC_KEYS.forEach(k => {
    if (!(k in clean)) return;
    const before = String(target[k] ?? '');
    const after = String(clean[k] ?? '');
    if (before === after) return;
    Object.assign(emp, { [k]: clean[k] });
    logChange({ entity: 'employee', entityId: emp.id, entityName: emp.name, field: k, before, after });
    changed += 1;
  });
  pushToast('success', changed ? '基本信息已保存' : '基本信息无变化');
}

interface RowsSaveArgs {
  collection: 'educations' | 'workExps' | 'families';
  entity: string;
  label: string;
  idPrefix: string;
  rows: Record<string, any>[];
}
// 20261115-chenweihua：行项目整套保存——该员工旧记录整体替换为编辑结果（保留已有 id，新行补 id/userId），
// 留痕记前后条数供台账追溯；后台态经 backendWrite 路由，失败由全局请求层提示。
async function saveRows(args: RowsSaveArgs) {
  // 20261115-chenweihua：R29——同 saveBasic，行项目写入口独立复核编辑权，授权收回即拒写。
  if (!canEdit.value) return;
  const emp = employee.value;
  if (!emp) return;
  const list = (hdb as any)[args.collection] as Record<string, any>[];
  const mine = list.filter(r => r.userId === emp.id);
  const next = args.rows.map(r => ({ ...r, id: r.id || nextId(args.idPrefix), userId: emp.id }));
  if (await backendWrite(list, 'update', { userId: emp.id, rows: next })) return;
  (hdb as any)[args.collection] = [...list.filter(r => r.userId !== emp.id), ...next];
  logChange({
    entity: args.entity,
    entityId: emp.id,
    entityName: emp.name,
    field: `${args.label}(行项目)`,
    before: `${mine.length} 条`,
    after: `${next.length} 条`
  });
  pushToast('success', `${args.label}已保存`);
}
function saveEducations(rows: Record<string, any>[]) {
  return saveRows({ collection: 'educations', entity: 'education', label: '教育经历', idPrefix: 'ED', rows });
}
function saveWorkExps(rows: Record<string, any>[]) {
  return saveRows({ collection: 'workExps', entity: 'workExp', label: '工作履历', idPrefix: 'WE', rows });
}
function saveFamilies(rows: Record<string, any>[]) {
  return saveRows({ collection: 'families', entity: 'family', label: '家庭成员', idPrefix: 'FM', rows });
}

// 20261115-chenweihua：时间线=该员工留痕+四类单据按时间倒序合并；入职单尚未生效时无 userId，
// 按生效后回填的 employeeNo 匹配（candidateId 兼容人才库内部候选转员工）。
const timelineItems = computed(() => {
  const emp = employee.value;
  if (!emp) return [];
  const items: { time: string; title: string; detail?: string }[] = [];
  hdb.changeLogs
    .filter(c => c.entityId === emp.id)
    .forEach(c => {
      const isView = c.field.endsWith('(明文查看)');
      items.push({
        time: c.time,
        title: isView ? `${c.operator} ${c.field}` : `${c.operator} 修改 ${c.field}`,
        detail: isView
          ? ''
          : `${c.before || '（空）'} → ${c.after || '（空）'}${c.sourceDoc ? `（${c.sourceDoc}）` : ''}`
      });
    });
  const sources: { rows: any[]; label: string; match: (d: any) => boolean; detail: (d: any) => string }[] = [
    {
      rows: hdb.onboardings,
      label: '入职单',
      match: d => (d.employeeNo !== '' && d.employeeNo === emp.employeeNo) || d.candidateId === emp.id,
      detail: d => `计划入职 ${d.plannedEntryDate}`
    },
    {
      rows: hdb.regularizations,
      label: '转正单',
      match: d => d.userId === emp.id,
      detail: d => `转正日期 ${d.regularDate}`
    },
    {
      rows: hdb.transfers,
      label: '异动单',
      match: d => d.userId === emp.id,
      detail: d => `生效日期 ${d.effectDate}：${d.reason}`
    },
    {
      rows: hdb.offboardings,
      label: '离职单',
      match: d => d.userId === emp.id,
      detail: d => `最后工作日 ${d.lastWorkDate}（${d.type}）`
    }
  ];
  sources.forEach(src => {
    src.rows.filter(src.match).forEach(d => {
      items.push({
        time: d.createTime,
        title: `${src.label} ${d.id}（${DOC_STATUS_LABEL[d.status] ?? d.status}）`,
        detail: src.detail(d)
      });
    });
  });
  return items.sort((a, b) => b.time.localeCompare(a.time));
});

function backToRoster() {
  router.push('/hr/core/roster');
}
defineExpose({ canSalary, saveBasic });
</script>

<template>
  <HrPage :title="pageTitle">
    <template #toolbar>
      <NButton size="small" @click="backToRoster">返回花名册</NButton>
    </template>
    <template v-if="employee">
      <div class="pf-head">
        <img v-if="employee.avatar" :src="employee.avatar" class="pf-head__avatar" alt="头像" />
        <div v-else class="pf-head__avatar pf-head__avatar--text">{{ employee.name.slice(0, 1) }}</div>
        <div class="pf-head__meta">
          <div class="pf-head__name">
            {{ employee.name }}
            <HrStatusTag :status="employee.empStatus" />
          </div>
          <div class="pf-head__sub">{{ employee.employeeNo }} · {{ deptName }} · {{ postName }} · {{ levelName }}</div>
        </div>
      </div>
      <NTabs :value="tab" type="line" class="pf-tabs" @update:value="(v: string | number) => (tab = String(v))">
        <NTabPane name="basic" tab="基本信息">
          <ProfileBasic
            :employee="employee"
            :dept-name="deptName"
            :post-name="postName"
            :level-name="levelName"
            :can-edit="canEdit"
            @save="saveBasic"
          />
        </NTabPane>
        <NTabPane name="edu" tab="教育经历">
          <ProfileRowsTab
            :rows="eduRows"
            :columns="educationColumns"
            :search-keys="['school', 'major', 'degree']"
            :row-columns="educationRowColumns"
            title="教育经历"
            :can-edit="canEdit"
            @save="saveEducations"
          />
        </NTabPane>
        <NTabPane name="work" tab="工作履历">
          <ProfileRowsTab
            :rows="workRows"
            :columns="workExpColumns"
            :search-keys="['company', 'position', 'description']"
            :row-columns="workExpRowColumns"
            title="工作履历"
            :can-edit="canEdit"
            @save="saveWorkExps"
          />
        </NTabPane>
        <NTabPane name="family" tab="家庭成员">
          <ProfileRowsTab
            :rows="familyRows"
            :columns="familyColumns"
            :search-keys="['name', 'relation', 'workUnit']"
            :row-columns="familyRowColumns"
            title="家庭成员"
            :can-edit="canEdit"
            @save="saveFamilies"
          />
        </NTabPane>
        <NTabPane name="cert" tab="证照">
          <HrCrudTable
            :rows="certRows"
            :columns="certificateColumns"
            :search-keys="['type', 'certNo', 'issuer']"
            inline-toolbar
          />
        </NTabPane>
        <NTabPane name="contract" tab="合同">
          <HrCrudTable
            :rows="contractRows"
            :columns="contractColumns"
            :search-keys="['type', 'contractStatus']"
            inline-toolbar
          />
        </NTabPane>
        <NTabPane name="rp" tab="奖惩">
          <HrCrudTable
            :rows="rpRows"
            :columns="rewardPunishmentColumns"
            :search-keys="['category', 'reason']"
            inline-toolbar
          />
        </NTabPane>
        <NTabPane v-if="canSalary" name="salary" tab="薪酬沿革">
          <HrCrudTable
            :rows="salaryRows"
            :columns="salaryColumns"
            :search-keys="['effectDate', 'sourceDoc']"
            inline-toolbar
          />
        </NTabPane>
        <NTabPane name="timeline" tab="异动时间线">
          <HrTimeline :items="timelineItems" />
        </NTabPane>
      </NTabs>
    </template>
    <div v-else class="pf-empty">
      <NEmpty description="未找到该员工档案（可能已被删除或链接失效）">
        <template #extra>
          <NButton size="small" @click="backToRoster">返回花名册</NButton>
        </template>
      </NEmpty>
    </div>
  </HrPage>
</template>

<style scoped>
.pf-head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--app-radius, 6px);
  background: var(--container-bg-color, #fff);
  border: 1px solid var(--divider-color, #efeff5);
  margin-bottom: 12px;
}
.pf-head__avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}
.pf-head__avatar--text {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 600;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
  background: color-mix(in srgb, rgb(var(--primary-color)) 12%, transparent);
}
.pf-head__meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.pf-head__name {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
}
.pf-head__sub {
  font-size: 12px;
  opacity: 0.7;
}
.pf-tabs {
  flex: 1;
  min-height: 0;
}
.pf-empty {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
