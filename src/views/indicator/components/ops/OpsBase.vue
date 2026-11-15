<script setup lang="ts">
/**
 * 指标在线动态监测 — 基础管理页签（FR-ORG / FR-ROLE）
 * 依赖：../../data/service
 * 被依赖：../../ops.vue
 */
import { h, onMounted, ref, watch } from 'vue';
import { NTag, useMessage } from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import type { MetaLog, MetaUser, Org } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { useIndicatorStore } from '../../store';
import { errText } from '../../utils';

const store = useIndicatorStore();

const loading = ref(false);
const users = ref<MetaUser[]>([]);
const logs = ref<MetaLog[]>([]);

const message = useMessage();

const numStyle = { fontVariantNumeric: 'tabular-nums' };

const LEVEL_TAG: Record<number, { label: string; type: 'info' | 'success' | 'default' }> = {
  1: { label: '集团', type: 'info' },
  2: { label: '二级', type: 'success' },
  3: { label: '三级', type: 'default' }
};

function toTree(list: Org[]): TreeOption[] {
  return list.map(o => ({
    key: o.id,
    label: o.name,
    level: o.level,
    children: o.children?.length ? toTree(o.children) : undefined
  }));
}

const treeData = ref<TreeOption[]>([]);

function renderLabel({ option }: { option: TreeOption }) {
  const level = Number(option.level ?? 3);
  const meta = LEVEL_TAG[level] ?? LEVEL_TAG[3];
  return h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '8px' } }, [
    h(NTag, { size: 'tiny', bordered: false, type: meta.type }, () => meta.label),
    h('b', { style: { fontSize: '13px' } }, String(option.label ?? '')),
    h(
      'span',
      { style: { ...numStyle, fontSize: '11px', color: 'rgb(var(--base-text-color) / 0.45)' } },
      String(option.key)
    )
  ]);
}

const userColumns: DataTableColumns<MetaUser> = [
  { title: '姓名', key: 'name', width: 100, render: r => h('b', null, r.name) },
  {
    title: '角色',
    key: 'role',
    width: 130,
    render: r => h(NTag, { size: 'small', bordered: false, type: 'info' }, () => r.role)
  },
  { title: '所属单位', key: 'unit', minWidth: 160 },
  { title: '最近登录', key: 'lastLogin', width: 160, render: r => h('span', { style: numStyle }, r.lastLogin) }
];

const logColumns: DataTableColumns<MetaLog> = [
  { title: '时间', key: 'time', width: 150, render: r => h('span', { style: numStyle }, r.time) },
  { title: '用户', key: 'user', width: 90 },
  { title: '操作', key: 'action', minWidth: 200 },
  { title: 'IP', key: 'ip', width: 130, render: r => h('span', { style: numStyle }, r.ip) }
];

async function load() {
  loading.value = true;
  try {
    const [a, b, c] = await Promise.all([DS.get('orgs'), DS.get('users'), DS.get('logs')]);
    users.value = b;
    logs.value = c;
    treeData.value = toTree(a);
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch(() => store.version, load);
</script>

<template>
  <NSpin :show="loading">
    <div class="im-base">
      <NCard title="组织树（集团 → 二级 → 三级）" size="small" :bordered="false">
        <NTree
          :data="treeData"
          block-line
          default-expand-all
          :selectable="false"
          :render-label="renderLabel"
          class="im-base__tree"
        />
      </NCard>
      <div class="im-base__right">
        <NCard title="用户与角色" size="small" :bordered="false">
          <NDataTable
            :columns="userColumns"
            :data="users"
            size="small"
            :bordered="false"
            :row-key="(r: MetaUser) => r.name"
          />
        </NCard>
        <NCard title="操作日志" size="small" :bordered="false">
          <NDataTable
            :columns="logColumns"
            :data="logs"
            size="small"
            :bordered="false"
            :max-height="320"
            :row-key="(r: MetaLog) => `${r.time}-${r.user}`"
          />
        </NCard>
      </div>
    </div>
  </NSpin>
</template>

<style scoped>
.im-base {
  display: grid;
  grid-template-columns: 4fr 8fr;
  gap: 12px;
  align-items: start;
}

.im-base__right {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-base__tree {
  min-height: 320px;
}

@media (max-width: 1400px) {
  .im-base {
    grid-template-columns: 1fr;
  }
}
</style>
