<script setup lang="ts">
// 20261115-chenweihua：人才库（FR-CORE-28 / TC-CORE-28）。内部盘点与外部候选沉淀：
// 列表（来源/标签/绩效/潜力/跟进数）+ 新建入库 + 跟进记录追加（follows: time/text/by）。
// 页面级守卫 hrCan(TALENT_VIEW)：P0 权限粒度仅 view 码（perms.ts 无独立 edit 码），可见即可维护，
// 写入口仍按 R31 独立复核，不信任按钮可见性。演示态跟进人 by 与 logChange operator/种子同口径取 'HR'；
// 后台态跟进走专用端点（B4-T4 Important-1），time/by 服务端赋值。
// 依赖：demo/store、demo/source、core/perms、共享组件。被依赖：/hr/core/talent 路由。
// 约束：R29 授权收回即关闭残留弹窗；删除/编辑不在本页范围（简报仅跟进与新建）。
import { computed, h, ref, watch } from 'vue';
import { NTag } from 'naive-ui';
import { hrTalentFollow } from '@/service/api/hr-actions';
import type { HrTalent } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import HrTimeline from '../components/hr-timeline.vue';
import { hdb, localTimestamp, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite, reloadDataset } from '../demo/source';
import { demoMode } from '../demo/mode';
import { HR_PERMS, hrCan } from './perms';

const canView = computed(() => hrCan(HR_PERMS.TALENT_VIEW));
const SOURCE_LABEL: Record<HrTalent['source'], string> = { internal: '内部盘点', candidate: '外部候选' };

const columns = [
  { key: 'name', title: '姓名', width: 100 },
  {
    key: 'source',
    title: '来源',
    width: 100,
    render: (r: any) => SOURCE_LABEL[r.source as HrTalent['source']] ?? r.source
  },
  {
    key: 'tags',
    title: '标签',
    width: 200,
    // NTag 仅供脚本 render 使用故手动 import；模板 N* 走构建期按需导入（R6）。
    render: (r: any) =>
      (r.tags as string[]).map(t => h(NTag, { size: 'small', bordered: false, style: 'margin-right:4px' }, () => t))
  },
  { key: 'performance', title: '绩效', width: 70, render: (r: any) => r.performance || '—' },
  { key: 'potential', title: '潜力', width: 70, render: (r: any) => r.potential || '—' },
  { key: 'follows', title: '跟进数', width: 80, render: (r: any) => r.follows.length }
];

const formRef = ref<InstanceType<typeof HrForm>>();
const editing = ref<Record<string, any> | null>(null);
const userOptions = computed(() => hdb.employees.map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id })));
const sections = computed<HrSection[]>(() => [
  {
    title: '人才信息',
    fields: [
      { key: 'name', label: '姓名', type: 'text', required: true },
      {
        key: 'source',
        label: '来源',
        type: 'select',
        required: true,
        options: [
          { label: '内部盘点', value: 'internal' },
          { label: '外部候选', value: 'candidate' }
        ]
      },
      { key: 'userId', label: '关联员工（内部盘点）', type: 'select', options: userOptions.value },
      { key: 'tagsText', label: '标签（逗号分隔）', type: 'text' },
      {
        key: 'performance',
        label: '绩效',
        type: 'select',
        options: ['A', 'B', 'C', 'D'].map(v => ({ label: v, value: v }))
      },
      {
        key: 'potential',
        label: '潜力',
        type: 'select',
        options: ['高', '中', '低'].map(v => ({ label: v, value: v }))
      }
    ]
  }
]);

const following = ref<string | null>(null);
const followText = ref('');

// R29：授权收回即关闭残留新建/跟进弹窗，不留可写残面。
watch(canView, v => {
  if (!v) {
    editing.value = null;
    following.value = null;
  }
});
function openCreate() {
  if (!canView.value) {
    pushToast('error', '无人才库管理权限');
    return;
  }
  editing.value = { name: '', source: 'candidate', userId: null, tagsText: '', performance: null, potential: null };
}
async function saveTalent() {
  // R31：写入口独立复核权限，不信任页面守卫与弹窗残留状态。
  if (!canView.value) {
    pushToast('error', '无人才库管理权限');
    return;
  }
  const model = editing.value;
  // 表单未挂载时 validate 取不到也按拦截处理，杜绝绕过必填直接落库。
  if (!model || !formRef.value?.validate()) return;
  const name = String(model.name).trim();
  if (!name) {
    pushToast('error', '姓名必填');
    return;
  }
  // 标签以逗号文本录入（HrForm 无标签控件），入库切分为 string[]，中英文逗号都认。
  const tags = String(model.tagsText ?? '')
    .split(/[,，]/)
    .map(t => t.trim())
    .filter(Boolean);
  const payload: HrTalent = {
    id: nextId('TL'),
    name,
    source: model.source,
    userId: model.userId ?? '',
    tags,
    performance: model.performance ?? '',
    potential: model.potential ?? '',
    follows: []
  };
  if (await backendWrite(hdb.talents, 'create', payload)) {
    editing.value = null;
    return;
  }
  hdb.talents.push(payload);
  logChange({
    entity: 'talent',
    entityId: payload.id,
    entityName: name,
    field: '新增',
    before: '',
    after: `${name}/${SOURCE_LABEL[payload.source]}/${tags.join('、')}`
  });
  pushToast('success', '人才已入库');
  editing.value = null;
}

// 按 id 重解析真源（R39 同口径）：列表行可能是旧快照，跟进必须落在当前记录上。
const currentFollow = computed(() => hdb.talents.find(t => t.id === following.value) ?? null);
// 时间线倒序由调用方保证（HrTimeline 契约），最新跟进在最上。
const followItems = computed(() =>
  [...(currentFollow.value?.follows ?? [])].reverse().map(f => ({ time: f.time, title: f.by, detail: f.text }))
);
function openFollow(row: HrTalent) {
  if (!canView.value) {
    pushToast('error', '无人才库管理权限');
    return;
  }
  followText.value = '';
  following.value = row.id;
}
async function addFollow() {
  // R31：跟进追加也是写入口，独立复核。
  if (!canView.value) {
    pushToast('error', '无人才库管理权限');
    return;
  }
  const src = currentFollow.value;
  if (!src) return;
  const text = followText.value.trim();
  if (!text) {
    pushToast('error', '跟进内容必填');
    return;
  }
  // B4-T4 Important-1：后台态跟进追加改接专用端点 POST /hr/talent/{id}/follow——
  // 通用 PUT 走 HrTalentCmd 无 follows 字段，跟进会被静默丢弃（根治）。time/by 服务端赋值
  // （审计防伪造），成功后 reload talents（follows 装配刷新）；失败零本地写不静默回退，
  // 后端 msg 由全局请求层原样弹出，弹窗保留可重试。
  if (!demoMode.value) {
    try {
      await hrTalentFollow(src.id, text);
      await reloadDataset('talent');
      pushToast('success', '跟进已追加');
      following.value = null;
    } catch {
      // 失败提示由全局请求层原样弹出后端 msg；不本地双写 follows/台账
    }
    return;
  }
  // R16：跟进时刻取本地时钟（toISOString 是 UTC，负偏移时区下会跨日）。
  const payload = { ...src, follows: [...src.follows, { time: localTimestamp(), text, by: 'HR' }] };
  const before = `${src.follows.length} 条`;
  src.follows = payload.follows;
  logChange({ entity: 'talent', entityId: src.id, entityName: src.name, field: '跟进', before, after: text });
  pushToast('success', '跟进已追加');
  following.value = null;
}

defineExpose({ editing, following, followText, openCreate, openFollow, saveTalent, addFollow });
</script>

<template>
  <HrPage title="人才库">
    <template v-if="canView">
      <HrCrudTable :rows="hdb.talents" :columns="columns" :search-keys="['name', 'tags', 'performance', 'potential']">
        <template #toolbar>
          <NButton size="small" type="primary" @click="openCreate">新建人才</NButton>
        </template>
        <template #actions="{ row }">
          <NButton text size="small" type="primary" @click="openFollow(row)">跟进</NButton>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!editing"
        preset="card"
        title="新建人才"
        class="hr-talent__modal"
        @update:show="
          (v: boolean) => {
            if (!v) editing = null;
          }
        "
      >
        <template v-if="editing">
          <HrForm ref="formRef" v-model="editing" :sections="sections" />
          <NButton type="primary" block class="hr-talent__save" @click="saveTalent">保存</NButton>
        </template>
      </NModal>
      <NModal
        :show="!!currentFollow"
        preset="card"
        :title="`跟进：${currentFollow?.name ?? ''}`"
        class="hr-talent__modal"
        @update:show="
          (v: boolean) => {
            if (!v) following = null;
          }
        "
      >
        <template v-if="currentFollow">
          <HrTimeline :items="followItems" />
          <NInput
            :value="followText"
            type="textarea"
            :rows="3"
            placeholder="记录本次跟进内容"
            class="hr-talent__follow-input"
            @update:value="(v: string) => (followText = v)"
          />
          <NButton type="primary" block class="hr-talent__save" @click="addFollow">追加跟进</NButton>
        </template>
      </NModal>
    </template>
    <div v-else class="hr-talent__denied">
      <NEmpty description="无权限查看" />
    </div>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-talent__modal) {
  width: 640px;
}
.hr-talent__save {
  margin-top: 12px;
}
.hr-talent__follow-input {
  margin-top: 12px;
}
.hr-talent__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
