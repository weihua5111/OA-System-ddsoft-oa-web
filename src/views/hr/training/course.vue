<script setup lang="ts">
// 20261116-chenweihua：课程管理（P3 Task 10，FR-TRN-01）。课程 CRUD（名称/类别/讲师/时长/学分/
// 简介/课件附件）；名称不重名（课程名是计划组合与报名记录的解析依据）；时长须大于 0、学分非负；
// 类别词表与种子同口径（通用/专业/管理），select 收窄防自由文本漂移；被培训计划或报名引用的
// 课程禁删（删掉会让计划组合与培训记录失去课程依据，salary-structure 引用禁删先例）。
// 依赖：demo/store、demo/source、core/perms、共享组件。被依赖：/hr/training/course 路由。
// 约束：页面级 TRN_VIEW 守卫；R31 写入口独立复核收窄后的库维护权（I1，indicator.vue 先例：课程库
// 维护是全局配置动作——演示态收窄 hrAdmin，deptManager 拒；后台态仍按 TRN_EDIT 码走，后端限权）；
// R29 授权收回即关闭残留编辑弹窗；R44 写入口 in-flight 守卫；syncFailed 数组身份判定（leave-balance
// 先例）；草稿 id 打开弹窗一次生成挂 editing 模型（HrForm 全量 emit 浅合并保 id），失败重试复用防重复落库。
import { computed, ref, watch } from 'vue';
import type { HrCourse } from '@/types/api/hr/talent';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { demoMode, demoRole } from '../demo/mode';
import { HR_PERMS, hrCan } from '../core/perms';

const canView = computed(() => hrCan(HR_PERMS.TRN_VIEW));
// I1（indicator.vue 先例）：库维护是全局配置动作——演示态收窄 hrAdmin（deptManager 拒），后台态按码走。
// 写按钮可见性、R31 写入口复核与 R42 撤销闭包共用此口径，防三处漂移。
function canMaintainLibrary(): boolean {
  return demoMode.value ? demoRole.value === 'hrAdmin' : hrCan(HR_PERMS.TRN_EDIT);
}
const canEdit = computed(canMaintainLibrary);

// 类别词表与种子 seedCourses 同口径（通用/专业/管理）。
const CATEGORIES = ['通用', '专业', '管理'];
const CATEGORY_OPTIONS = CATEGORIES.map(c => ({ label: c, value: c }));

function planRefCountOf(courseId: string): number {
  return hdb.trainingPlans.filter(p => p.courseIds.includes(courseId)).length;
}
function enrollRefCountOf(courseId: string): number {
  return hdb.trainingEnrollments.filter(e => e.courseId === courseId).length;
}
// 引用计数/附件文本为派生展示字段不落库；删除守卫与列展示同一口径。
const courseRows = computed(() =>
  hdb.courses.map(c => ({
    ...c,
    attachText: `${c.attachments.length} 份`,
    planRefCount: planRefCountOf(c.id),
    enrollRefCount: enrollRefCountOf(c.id)
  }))
);
// I1：列定义随收窄写权重投影。引擎操作列按 slots.actions 存在性追加，而 slots 是 Vue 内部
// 非响应式对象，角色切换不会使引擎 tableColumns 缓存失效——此处借读 canEdit 建立依赖，
// 以 columns 数组身份变化驱动引擎重算，防降权后行内写按钮残留 DOM（写门仍由 R31 独立复核）。
const columns = computed(() => {
  // eslint-disable-next-line no-void -- 仅借读建立响应式依赖驱动列重投影，不取副作用
  void canEdit.value;
  return [
    { key: 'name', title: '课程名称', width: 170 },
    { key: 'category', title: '类别', width: 70 },
    { key: 'lecturer', title: '讲师', width: 90 },
    { key: 'hours', title: '时长(学时)', width: 90 },
    { key: 'credits', title: '学分', width: 60 },
    { key: 'attachText', title: '课件', width: 70 },
    { key: 'planRefCount', title: '计划引用', width: 90, render: (r: any) => `${r.planRefCount} 个计划` },
    { key: 'enrollRefCount', title: '报名引用', width: 90, render: (r: any) => `${r.enrollRefCount} 条` }
  ];
});

const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
const sections: HrSection[] = [
  {
    title: '课程信息',
    fields: [
      { key: 'name', label: '课程名称', type: 'text', required: true },
      { key: 'category', label: '课程类别', type: 'select', required: true, options: CATEGORY_OPTIONS },
      { key: 'lecturer', label: '讲师', type: 'text', required: true },
      { key: 'hours', label: '时长(学时)', type: 'number', required: true },
      { key: 'credits', label: '学分', type: 'number', required: true },
      { key: 'description', label: '课程简介', type: 'textarea' },
      { key: 'courseFiles', label: '课件附件', type: 'attachment' }
    ]
  }
];

// R29：编辑权收回即关闭残留编辑弹窗（列表查看属 TRN_VIEW，不收）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无培训编辑权限');
    return;
  }
  editingId.value = null;
  // 草稿 id 打开弹窗时一次生成挂模型，失败重试复用防重复落库。
  editing.value = {
    id: nextId('CO'),
    name: '',
    category: null,
    lecturer: '',
    hours: null,
    credits: null,
    description: '',
    courseFiles: []
  };
}
function openEdit(row: { id: string }) {
  if (!canEdit.value) {
    pushToast('error', '无培训编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源再取工作副本（R39 同口径）。
  const src = hdb.courses.find(c => c.id === row.id);
  if (!src) return;
  editingId.value = src.id;
  editing.value = {
    name: src.name,
    category: src.category,
    lecturer: src.lecturer,
    hours: src.hours,
    credits: src.credits,
    description: src.description,
    courseFiles: src.attachments.map(f => ({ ...f }))
  };
}
// 写入逐笔成功判定（leave-balance 先例）：backendWrite 返回 true 仅表示已路由不代表成功，
// 成功回填必整体替换数组（reloadDataset），故以回填数组身份判定：未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
function courseSnapshot(c: Pick<HrCourse, 'name' | 'category' | 'lecturer' | 'hours' | 'credits'>): string {
  return `${c.name}/${c.category}/${c.lecturer}/${c.hours}学时/${c.credits}学分`;
}
// 写前数据门：类别合法、名称不重名（排除自身）、时长大于 0、学分非负（NaN/Infinity 均拒）。
// Number(null)=0/Number(undefined)=NaN 均被有效数字门或 required 拦下。空串=通过。
function courseFieldsError(model: Record<string, any>): string {
  if (!CATEGORIES.includes(model.category)) return '课程类别无效';
  const name = String(model.name ?? '').trim();
  const selfId = editingId.value ?? model.id;
  if (hdb.courses.some(c => c.name === name && c.id !== selfId)) return `课程名称已存在：${name}`;
  const hours = Number(model.hours);
  if (!Number.isFinite(hours) || hours <= 0) return '时长须为大于 0 的有效数字';
  const credits = Number(model.credits);
  if (!Number.isFinite(credits) || credits < 0) return '学分须为非负有效数字';
  return '';
}
// 演示态落库+留痕（后台态由 backendWrite 回填，不本地双写）：编辑按 id 更新真源不重复落库，新增尾插。
function applyLocalCourse(args: { payload: HrCourse; src?: HrCourse; before: string }): void {
  const { payload, src, before } = args;
  if (src) Object.assign(src, payload);
  else hdb.courses.push(payload);
  logChange({
    entity: 'course',
    entityId: payload.id,
    entityName: payload.name,
    field: src ? '编辑' : '新增',
    before,
    after: courseSnapshot(payload)
  });
  pushToast('success', src ? '课程已更新' : '课程已新增');
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
async function saveCourse() {
  if (writing) {
    pushToast('error', '课程写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无培训编辑权限');
    return;
  }
  const model = editing.value;
  if (!model || !formRef.value?.validate()) return;
  // 残留无 id 模型在此补一次（草稿 id 一次生成口径）。
  if (!editingId.value && !model.id) model.id = nextId('CO');
  const err = courseFieldsError(model);
  if (err) {
    pushToast('error', err);
    return;
  }
  const isEdit = editingId.value !== null;
  const src = isEdit ? hdb.courses.find(c => c.id === editingId.value) : undefined;
  if (isEdit && !src) {
    pushToast('error', '课程不存在或已被删除');
    return;
  }
  const payload: HrCourse = {
    id: editingId.value ?? model.id,
    name: String(model.name).trim(),
    category: String(model.category),
    lecturer: String(model.lecturer ?? '').trim(),
    hours: Number(model.hours),
    credits: Number(model.credits),
    description: String(model.description ?? '').trim(),
    attachments: (model.courseFiles ?? []).map((f: any) => ({ name: f.name, url: f.url }))
  };
  const before = src ? courseSnapshot(src) : '';
  writing = true;
  try {
    const beforeCourses = hdb.courses;
    const handled = await backendWrite(hdb.courses, isEdit ? 'update' : 'create', payload);
    if (syncFailed(handled, beforeCourses, hdb.courses)) return;
    if (!handled) applyLocalCourse({ payload, src, before });
    editing.value = null;
    editingId.value = null;
  } finally {
    writing = false;
  }
}
async function removeCourse(row: { id: string }) {
  if (writing) {
    pushToast('error', '课程写入进行中');
    return;
  }
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无培训编辑权限');
    return;
  }
  const src = hdb.courses.find(c => c.id === row.id);
  if (!src) return;
  // 引用禁删先于 backendWrite：被计划/报名引用的课程删掉会让下游记录失去课程依据。
  const planRefs = planRefCountOf(src.id);
  const enrollRefs = enrollRefCountOf(src.id);
  if (planRefs || enrollRefs) {
    pushToast('error', `课程「${src.name}」被 ${planRefs} 个计划、${enrollRefs} 条报名引用，禁止删除`);
    return;
  }
  writing = true;
  try {
    const beforeCourses = hdb.courses;
    const handled = await backendWrite(hdb.courses, 'remove', { ids: [src.id] });
    if (syncFailed(handled, beforeCourses, hdb.courses)) return;
    if (handled) return;
    const idx = hdb.courses.findIndex(c => c.id === src.id);
    if (idx < 0) return;
    const [removed] = hdb.courses.splice(idx, 1);
    const snapshot = courseSnapshot(removed);
    logChange({
      entity: 'course',
      entityId: removed.id,
      entityName: removed.name,
      field: '删除',
      before: snapshot,
      after: ''
    });
    pushToast('success', `已删除课程 ${removed.name}`, () => {
      // R42：撤销也是写入口——toast 存续期角色切换后点击须复核收窄后的库维护权（I1 同口径）；
      // 插入点按当前列表状态定位。
      if (!canMaintainLibrary()) return;
      hdb.courses.splice(Math.min(idx, hdb.courses.length), 0, removed);
      logChange({
        entity: 'course',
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

defineExpose({ courseRows, editing, editingId, openCreate, openEdit, saveCourse, removeCourse });
</script>

<template>
  <HrPage title="课程管理">
    <template v-if="canView">
      <HrCrudTable :rows="courseRows" :columns="columns" :search-keys="['name', 'category', 'lecturer', 'description']">
        <template #toolbar>
          <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新建课程</NButton>
        </template>
        <template v-if="canEdit" #actions="{ row }">
          <NButton text size="small" type="primary" @click="openEdit(row)">编辑</NButton>
          <NPopconfirm positive-text="删除" @positive-click="() => removeCourse(row)">
            <template #trigger>
              <NButton text size="small" type="error">删除</NButton>
            </template>
            删除课程「{{ row.name }}」？删除后可在提示内撤销。
          </NPopconfirm>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!editing"
        preset="card"
        :title="editingId ? '编辑课程' : '新建课程'"
        class="hr-course__modal"
        @update:show="
          (v: boolean) => {
            if (!v) editing = null;
          }
        "
      >
        <template v-if="editing">
          <HrForm ref="formRef" v-model="editing" :sections="sections" />
          <NButton type="primary" block class="hr-course__save" @click="saveCourse">保存</NButton>
        </template>
      </NModal>
    </template>
    <div v-else class="hr-course__denied">
      <NEmpty description="无培训查看权限（hr:trn:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-course__modal) {
  width: 640px;
}
.hr-course__save {
  margin-top: 12px;
}
.hr-course__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
