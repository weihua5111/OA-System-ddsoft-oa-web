<script setup lang="ts">
// 20261117-chenweihua：我的档案（P4 Task 3，FR-POR-01）。员工本人只读投影（消费 P0 profile 字段口径）：
// 关键字段（部门/岗位/职级/员工状态）标注「由单据驱动变更」；敏感字段本人可见（HrSensitive canView=页面守卫，
// 每次明文查看留痕 R19）；非关键字段变更走「维护申请」——仅白名单字段逐字段留申请痕，不改档案真源，
// 生效由 HR 持 PROFILE_EDIT 处理（申请≠生效，与 P0 档案编辑直写口径区分）。
// selfUserId 投影消费 P2 payslip.vue:31-34 口径（演示态 U1/后台态登录 userId，服务端登录态是最终裁决）。
// POR_VIEW 页面守卫；R31 写入口独立复核；R29 授权收回关申请弹窗；R44 in-flight；
// 后台态留痕经 backendWrite(changeLog)+回填数组身份判定（syncFailed 口径），不写本地幻影台账。
// 依赖：demo/store、demo/source、demo/mode、core/perms、core/profile/meta、共享组件。被依赖：/hr/portal/my-profile 路由。
import { computed, ref, watch } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import type { HrChangeLog } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import HrSensitive from '../components/hr-sensitive.vue';
import HrStatusTag from '../components/hr-status-tag.vue';
import { hdb, localTimestamp, nextId, pushToast } from '../demo/store';
import type { ChangeArgs } from '../demo/store';
import { backendWrite } from '../demo/source';
import { demoMode } from '../demo/mode';
import { HR_PERMS, hrCan } from '../core/perms';
import { EDITABLE_BASIC_KEYS, EDUCATION_OPTIONS } from '../core/profile/meta';

const canView = computed(() => hrCan(HR_PERMS.POR_VIEW));
// 本人 userId：演示态映射 U1；后台态取登录态（空串=未登录，档案空态不泄露任何他人数据）。
const selfUserId = computed(() => {
  if (demoMode.value) return 'U1';
  return String(useAuthStore().userInfo.user?.userId ?? '');
});
const selfEmp = computed(() => hdb.employees.find(e => e.id === selfUserId.value));
const deptName = computed(() => hdb.depts.find(d => d.id === selfEmp.value?.deptId)?.name ?? '—');
const postName = computed(() => hdb.posts.find(p => p.id === selfEmp.value?.postId)?.name ?? '—');
const levelName = computed(() => hdb.levels.find(l => l.id === selfEmp.value?.levelId)?.name ?? '—');

const SEX_LABEL: Record<string, string> = { '0': '男', '1': '女', '2': '未知' };
const keyFields = computed(() => [
  { label: '部门', text: deptName.value },
  { label: '岗位', text: postName.value },
  { label: '职级', text: levelName.value }
]);
// 只读展示字段与 P0 basic-tab 同口径（敏感三项另走 HrSensitive，不在此明文铺开）。
const plainFields = computed(() => {
  const e = selfEmp.value;
  if (!e) return [];
  const otherPosts = e.otherPostIds.map(id => hdb.posts.find(p => p.id === id)?.name ?? id).join('、');
  const fields = [
    { label: '工号', text: e.employeeNo },
    { label: '姓名', text: e.name },
    { label: '性别', text: SEX_LABEL[e.sex] ?? '未知' },
    { label: '入职日期', text: e.entryDate },
    { label: '转正日期', text: e.formalDate },
    { label: '试用期（月）', text: String(e.probationMonths) },
    { label: '最高学历', text: e.education },
    { label: '邮箱', text: e.email },
    { label: '出生日期', text: e.birthday },
    { label: '参加工作日期', text: e.workStartDate },
    { label: '账号状态', text: e.accountActive ? '启用' : '停用' },
    { label: '兼岗', text: otherPosts }
  ];
  if (e.empStatus === 'left' || e.empStatus === 'retired') {
    fields.push({ label: '离职日期', text: e.leaveDate }, { label: '离职原因', text: e.leaveReason });
  }
  return fields;
});

// 留痕统一入口：演示态本地 push；后台态经 changeLog 资源写入，成功以回填数组身份判定
// （backendWrite 返回 true 仅表示已路由，hrCreate 失败被吞错仍返回 true——leave-balance syncFailed 先例）。
async function appendLog(args: ChangeArgs): Promise<boolean> {
  const entry: HrChangeLog = { id: nextId('CL'), sourceDoc: '', operator: 'HR', time: localTimestamp(), ...args };
  const before = hdb.changeLogs;
  const handled = await backendWrite(hdb.changeLogs, 'create', entry);
  if (handled) {
    if (hdb.changeLogs === before) {
      pushToast('error', '同步失败，请重试');
      return false;
    }
    return true;
  }
  hdb.changeLogs.push(entry);
  return true;
}
// 敏感字段本人可见：每次明文查看都留痕（R19，basic-tab logView 同口径）。
function logView(field: string) {
  const emp = selfEmp.value;
  if (!emp) return;
  appendLog({
    entity: 'employee',
    entityId: emp.id,
    entityName: emp.name,
    field: `${field}(明文查看)`,
    before: '',
    after: ''
  }).catch(() => {});
}

const showRequest = ref(false);
const requestModel = ref<Record<string, any>>({});
const formRef = ref<InstanceType<typeof HrForm>>();
// 维护申请只放行 P0 白名单六字段（与 HR 编辑表单同源），关键字段不入表单、由单据驱动。
const requestSections = computed<HrSection[]>(() => [
  {
    title: '可维护字段（关键字段由单据驱动变更）',
    fields: [
      { key: 'education', label: '最高学历', type: 'select', options: EDUCATION_OPTIONS },
      { key: 'address', label: '居住地址', type: 'text' },
      { key: 'email', label: '邮箱', type: 'text' },
      { key: 'phone', label: '手机号', type: 'text' },
      { key: 'birthday', label: '出生日期', type: 'date' },
      { key: 'workStartDate', label: '参加工作日期', type: 'date' }
    ]
  }
]);
// R29：门户查看权收回即关闭残留申请弹窗，不留残留写入面。
watch(canView, v => {
  if (!v) showRequest.value = false;
});
function openRequest() {
  // R31：入口独立复核，不信任按钮可见性。
  if (!canView.value || !selfEmp.value) {
    pushToast('error', '无自助门户访问权限');
    return;
  }
  const e = selfEmp.value as Record<string, any>;
  const model: Record<string, any> = {};
  EDITABLE_BASIC_KEYS.forEach(k => {
    model[k] = e[k] ?? '';
  });
  requestModel.value = model;
  showRequest.value = true;
}
function onRequestShow(v: boolean) {
  if (!v) showRequest.value = false;
}
// R44：后台态写是异步的，in-flight 期间第二击拒绝，finally 复位。
let writing = false;
async function submitRequest() {
  if (writing) {
    pushToast('error', '维护申请写入进行中');
    return;
  }
  // R31：写入口独立复核权限，授权收回后残留调用路径一律拒写。
  if (!canView.value) {
    pushToast('error', '无自助门户访问权限');
    return;
  }
  const emp = selfEmp.value;
  if (!emp) return;
  if (formRef.value && !formRef.value.validate()) return;
  const target = emp as Record<string, any>;
  const clean: Record<string, any> = {};
  EDITABLE_BASIC_KEYS.forEach(k => {
    if (k in requestModel.value) {
      clean[k] = typeof requestModel.value[k] === 'string' ? requestModel.value[k].trim() : requestModel.value[k];
    }
  });
  // 值未变的字段不写噪声留痕（P0 saveBasic 同口径）；申请只留痕，档案真源一字不动。
  const changed = EDITABLE_BASIC_KEYS.filter(k => k in clean && String(target[k] ?? '') !== String(clean[k] ?? ''));
  if (!changed.length) {
    pushToast('info', '维护申请内容无变化');
    return;
  }
  writing = true;
  try {
    for (const k of changed) {
      // eslint-disable-next-line no-await-in-loop -- 逐字段串行：后台态逐笔同步后才写下一笔，失败即中止防半截留痕
      const ok = await appendLog({
        entity: 'employee',
        entityId: emp.id,
        entityName: emp.name,
        field: `${k}(维护申请)`,
        before: String(target[k] ?? ''),
        after: String(clean[k] ?? '')
      });
      if (!ok) return;
    }
    showRequest.value = false;
    pushToast('success', '维护申请已提交，待 HR 审核处理');
  } finally {
    writing = false;
  }
}

defineExpose({
  canView,
  selfUserId,
  selfEmp,
  showRequest,
  requestModel,
  requestSections,
  openRequest,
  submitRequest,
  logView
});
</script>

<template>
  <HrPage title="我的档案">
    <!-- 20261119-chenweihua：维护申请行汇入标题行工具条（用户反馈与标题同行），窄屏由页框 head 自动换行 -->
    <template #toolbar>
      <div v-if="canView && selfEmp" class="my-pf__actions">
        <NButton size="small" type="primary" @click="openRequest">维护申请</NButton>
        <span class="my-pf__hint">
          部门/岗位/职级/员工状态由入职/转正/异动/离职单据驱动变更；其余字段修改经 HR 审核后生效
        </span>
      </div>
    </template>
    <template v-if="canView && selfEmp">
      <div class="my-pf__head">
        <div class="my-pf__avatar">{{ selfEmp.name.slice(0, 1) }}</div>
        <div class="my-pf__meta">
          <div class="my-pf__name">
            {{ selfEmp.name }}
            <HrStatusTag :status="selfEmp.empStatus" />
          </div>
          <div class="my-pf__sub">{{ selfEmp.employeeNo }} · {{ deptName }} · {{ postName }} · {{ levelName }}</div>
        </div>
      </div>
      <div class="my-pf__grid">
        <div v-for="f in keyFields" :key="f.label" class="my-pf__field">
          <span class="my-pf__label">{{ f.label }}</span>
          <span class="my-pf__value">
            {{ f.text }}
            <NTag size="small" type="warning" :bordered="false">由单据驱动变更</NTag>
          </span>
        </div>
        <div class="my-pf__field">
          <span class="my-pf__label">员工状态</span>
          <span class="my-pf__value">
            <HrStatusTag :status="selfEmp.empStatus" />
            <NTag size="small" type="warning" :bordered="false">由单据驱动变更</NTag>
          </span>
        </div>
        <div v-for="f in plainFields" :key="f.label" class="my-pf__field">
          <span class="my-pf__label">{{ f.label }}</span>
          <span class="my-pf__value">{{ f.text || '—' }}</span>
        </div>
        <div class="my-pf__field">
          <span class="my-pf__label">手机号</span>
          <span class="my-pf__value">
            <HrSensitive :value="selfEmp.phone" kind="phone" :can-view="canView" @view="logView('phone')" />
          </span>
        </div>
        <div class="my-pf__field">
          <span class="my-pf__label">身份证号</span>
          <span class="my-pf__value">
            <HrSensitive :value="selfEmp.idCard" kind="idCard" :can-view="canView" @view="logView('idCard')" />
          </span>
        </div>
        <div class="my-pf__field">
          <span class="my-pf__label">银行卡号</span>
          <span class="my-pf__value">
            <HrSensitive :value="selfEmp.bankCard" kind="bank" :can-view="canView" @view="logView('bankCard')" />
          </span>
        </div>
      </div>
      <NModal :show="showRequest" preset="card" title="档案维护申请" class="my-pf__modal" @update:show="onRequestShow">
        <HrForm ref="formRef" v-model="requestModel" :sections="requestSections" />
        <template #footer>
          <NSpace justify="end">
            <NButton @click="showRequest = false">取消</NButton>
            <NButton type="primary" @click="submitRequest">提交申请</NButton>
          </NSpace>
        </template>
      </NModal>
    </template>
    <div v-else-if="canView" class="my-pf__empty">
      <NEmpty description="暂无本人档案（未登录或后台未就绪）" />
    </div>
    <div v-else class="my-pf__empty">
      <NEmpty description="无自助门户访问权限（hr:por:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
.my-pf__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--app-radius, 6px);
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--divider-color, #efeff5);
}
.my-pf__avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 600;
  flex-shrink: 0;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
  background: color-mix(in srgb, rgb(var(--primary-color)) 12%, transparent);
}
.my-pf__meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.my-pf__name {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
}
.my-pf__sub {
  font-size: 12px;
  opacity: 0.7;
}
.my-pf__actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
}
.my-pf__hint {
  font-size: 12px;
  opacity: 0.65;
}
.my-pf__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 4px 20px;
  /* 20261119-chenweihua：维护申请行移入标题行后，字段网格与档案头卡片补 12px 垂直间距。 */
  margin-top: 12px;
}
.my-pf__field {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  padding: 7px 0;
  font-size: 13px;
  border-bottom: 1px dashed var(--divider-color, #efeff5);
}
.my-pf__label {
  width: 110px;
  flex-shrink: 0;
  opacity: 0.65;
}
.my-pf__value {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  min-width: 0;
  word-break: break-all;
}
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.my-pf__modal) {
  width: 640px;
}
.my-pf__empty {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
