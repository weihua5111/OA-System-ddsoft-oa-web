<!--
  20261006-chenweihua
  AddressBook3Viewer — 通讯录(三)
  三Tab（组织架构/外部联系人/我的群组）+ 搜索融合 + 部门树展开
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 通讯录(三)：三Tab + 搜索融合 + 部门树
 */
import { computed, reactive, ref } from 'vue';
import Avatar from '../shared/Avatar.vue';
import { resolveBizList } from '../../../core/data/bizData';

interface Contact {
  id: string;
  name: string;
  avatar?: string;
  isLeader?: boolean;
  company?: string;
  type?: string;
}

interface DeptNode {
  id: string;
  name: string;
  members: Contact[];
}

interface Group {
  id: string;
  name: string;
  memberCount: number;
}

interface AddressBook3Config {
  orgTree?: DeptNode[];
  externalContacts?: Contact[];
  groups?: Group[];
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: AddressBook3Config;
    width?: number;
    height?: number;
  }>(),
  { width: 360, height: 480 }
);

const defaultOrg: DeptNode[] = [
  { id: '1', name: '总经办', members: [{ id: '1', name: '张总', isLeader: true }] },
  {
    id: '2',
    name: '技术部',
    members: [
      { id: '2', name: '李工' },
      { id: '3', name: '王工', isLeader: true }
    ]
  },
  { id: '3', name: '产品部', members: [{ id: '4', name: '产品经理', isLeader: true }] },
  { id: '4', name: '市场部', members: [{ id: '5', name: '市场专员' }] }
];

const defaultExternal: Contact[] = [
  { id: 'e1', name: '客户A', company: 'ABC科技', type: '客户' },
  { id: 'e2', name: '供应商B', company: 'XYZ制造', type: '供应商' },
  { id: 'e3', name: '合作伙伴C', company: 'DEF咨询', type: '合作伙伴' }
];

const defaultGroups: Group[] = [
  { id: 'g1', name: '项目组A', memberCount: 12 },
  { id: 'g2', name: '技术分享', memberCount: 28 },
  { id: 'g3', name: '全员通知', memberCount: 156 }
];

const tabs = [
  { id: 'org', name: '组织架构' },
  { id: 'external', name: '外部联系人' },
  { id: 'groups', name: '我的群组' }
];

const activeTab = ref('org');
const searchText = ref('');
const deptExpanded = reactive<Record<string, boolean>>({ '1': true });

const orgTree = computed(() => resolveBizList<DeptNode>(props.config, 'orgTree', { mock: defaultOrg }));
const externalContacts = computed(() =>
  resolveBizList<Contact>(props.config, 'externalContacts', { mock: defaultExternal })
);
const groups = computed(() => resolveBizList<Group>(props.config, 'groups', { mock: defaultGroups }));

const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#ffffff'
}));

function toggleDept(id: string) {
  deptExpanded[id] = !deptExpanded[id];
}
function handleContact(_c: Contact) {}
function handleGroup(_g: Group) {}
</script>

<template>
  <div class="ab3" :style="rootStyle">
    <div class="ab3__tabs">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        class="ab3__tab"
        :class="{ 'is-active': activeTab === tab.id }"
        @click="activeTab = tab.id"
      >
        {{ tab.name }}
      </button>
    </div>
    <input v-model="searchText" type="text" placeholder="搜索" class="ab3__search" />
    <div class="ab3__content">
      <!-- 组织架构 -->
      <div v-if="activeTab === 'org'" class="ab3__panel">
        <div v-for="dept in orgTree" :key="dept.id" class="ab3__dept">
          <div class="ab3__dept-title" @click="toggleDept(dept.id)">
            <span>{{ deptExpanded[dept.id] ? '▼' : '▶' }}</span>
            {{ dept.name }}
          </div>
          <div v-if="deptExpanded[dept.id]" class="ab3__dept-members">
            <button v-for="c in dept.members" :key="c.id" type="button" class="ab3__member" @click="handleContact(c)">
              <Avatar :name="c.name" :src="c.avatar" size="sm" />
              <span>{{ c.name }}</span>
              <span v-if="c.isLeader" class="ab3__badge">主管</span>
            </button>
          </div>
        </div>
      </div>
      <!-- 外部联系人 -->
      <div v-else-if="activeTab === 'external'" class="ab3__panel">
        <button
          v-for="c in externalContacts"
          :key="c.id"
          type="button"
          class="ab3__ext-contact"
          @click="handleContact(c)"
        >
          <Avatar :name="c.name" :src="c.avatar" size="sm" />
          <div class="ab3__ext-info">
            <span class="ab3__ext-name">{{ c.name }}</span>
            <span class="ab3__ext-company">{{ c.company }}</span>
          </div>
          <span class="ab3__ext-type">{{ c.type }}</span>
        </button>
      </div>
      <!-- 我的群组 -->
      <div v-else class="ab3__panel">
        <button v-for="g in groups" :key="g.id" type="button" class="ab3__group" @click="handleGroup(g)">
          <div class="ab3__group-icon">👥</div>
          <div class="ab3__group-info">
            <span class="ab3__group-name">{{ g.name }}</span>
            <span class="ab3__group-count">{{ g.memberCount }}人</span>
          </div>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ab3 {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.ab3__tabs {
  display: flex;
  border-bottom: 1px solid #e5e7eb;
}
.ab3__tab {
  flex: 1;
  padding: 12px 0;
  border: none;
  border-bottom: 2px solid transparent;
  background: none;
  font-size: 14px;
  color: #6b7280;
  cursor: pointer;
  transition: all 0.15s;
}
.ab3__tab.is-active {
  color: #4a33b8;
  border-bottom-color: #4a33b8;
  font-weight: 600;
}
.ab3__search {
  margin: 10px 16px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  font-size: 13px;
  outline: none;
}
.ab3__content {
  flex: 1;
  overflow-y: auto;
  padding: 0 12px 12px;
}
.ab3__panel {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ab3__dept {
  border-radius: 8px;
  overflow: hidden;
}
.ab3__dept-title {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 8px;
  font-size: 14px;
  font-weight: 600;
  color: #374151;
  cursor: pointer;
  background: #f9fafb;
  border-radius: 8px;
}
.ab3__dept-members {
  padding: 4px 0 4px 20px;
}
.ab3__member {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px;
  border: none;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
  text-align: left;
  font-size: 13px;
}
.ab3__member:hover {
  background: #f3f4f6;
}
.ab3__badge {
  margin-left: auto;
  padding: 1px 6px;
  border-radius: 4px;
  background: #fef3c7;
  color: #b45309;
  font-size: 10px;
}
.ab3__ext-contact {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 8px;
  border: none;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
  text-align: left;
}
.ab3__ext-contact:hover {
  background: #f9fafb;
}
.ab3__ext-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ab3__ext-name {
  font-size: 14px;
  font-weight: 600;
}
.ab3__ext-company {
  font-size: 12px;
  color: #9ca3af;
}
.ab3__ext-type {
  padding: 2px 8px;
  border-radius: 4px;
  background: #e7f0ff;
  color: #2563eb;
  font-size: 11px;
}
.ab3__group {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 8px;
  border: none;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
  text-align: left;
}
.ab3__group:hover {
  background: #f9fafb;
}
.ab3__group-icon {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: #f3f1fa;
  font-size: 18px;
}
.ab3__group-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ab3__group-name {
  font-size: 14px;
  font-weight: 600;
}
.ab3__group-count {
  font-size: 12px;
  color: #9ca3af;
}
</style>
