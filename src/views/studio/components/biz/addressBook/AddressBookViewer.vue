<!--
  20261006-chenweihua
  AddressBookViewer — 通讯录(一)
  部门树 + 联系人卡片 + 筛选Tab + 分页
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 通讯录(一)：部门树 + 联系人卡 + 筛选 + 分页
 * 数据默认 mock，支持 config.contacts 接口化覆盖
 */
import { computed, reactive, ref } from 'vue';
import { resolveBizList, resolveBizValue } from '../../../core/data/bizData';
import PanelHeader from '../shared/PanelHeader.vue';
import Avatar from '../shared/Avatar.vue';

interface Contact {
  id: string;
  name: string;
  dept: string;
  phone?: string;
  email?: string;
  avatar?: string;
  isLeader?: boolean;
  online?: boolean;
}

interface DeptNode {
  id: string;
  name: string;
}

interface AddressBookConfig {
  title?: string;
  /** 是否显示内置标题栏（默认 true），与全局 BusinessComponentConfig 契约对齐 */
  showBuiltinTitle?: boolean;
  contacts?: Contact[];
  depts?: DeptNode[];
  pageSize?: number;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: AddressBookConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 480 }
);

const defaultContacts: Contact[] = [
  { id: '1', name: '张三', dept: '技术研发部', isLeader: true, online: true },
  { id: '2', name: '李四', dept: '技术研发部', online: false },
  { id: '3', name: '王五', dept: '市场部', isLeader: true, online: true },
  { id: '4', name: '赵六', dept: '市场部', online: true },
  { id: '5', name: '孙七', dept: '财务部', isLeader: true, online: false },
  { id: '6', name: '周八', dept: '人力资源部', online: true },
  { id: '7', name: '吴九', dept: '行政部', isLeader: true, online: false },
  { id: '8', name: '郑十', dept: '技术研发部', online: true }
];

const defaultDepts: DeptNode[] = [
  { id: '0', name: '全部' },
  { id: '1', name: '技术研发部' },
  { id: '2', name: '市场部' },
  { id: '3', name: '财务部' },
  { id: '4', name: '人力资源部' },
  { id: '5', name: '行政部' }
];

// 20261013-chenweihua：改用 core/data/bizData 统一口径（见该文件头的说明）。
// 旧写法 `props.config?.pageSize || 6` 有实质 bug：配 0 会被当成「没配」而显示 6，
// 用户在配置面板里怎么调都不生效，且没有任何报错。0 在这里是合法值（不分页）。
const title = computed(() => resolveBizValue(props.config, 'title', { mock: '通讯录' }) ?? '');
const moreConfig = computed(() => ({ enabled: false }));
const contacts = computed(() => resolveBizList<Contact>(props.config, 'contacts', { mock: defaultContacts }));
// 这里原先读的是 config.depts，但类型里声明的字段名是 departments
// （types/business/index.ts:690），两边对不上 ⇒ 用户配的部门树永远不生效，
// 页面一直显示下面这份写死的 6 个部门。|| 写法把这个问题藏得更深：取到
// undefined 就悄悄回落，不报错、不打日志，配了跟没配一样。
// 现在按类型声明的 departments 取，同时兼容历史上可能存下来的 depts。
const deptTree = computed(() => {
  const byType = resolveBizList<DeptNode>(props.config, 'departments');
  return byType.length ? byType : resolveBizList<DeptNode>(props.config, 'depts', { mock: defaultDepts });
});
const pageSize = computed(() => resolveBizValue(props.config, 'pageSize', { mock: 6 }) ?? 6);

const searchText = ref('');
const activeFilter = ref('0');
const activeDept = ref('0');
const page = ref(1);
const showAdd = ref(false);
const newContact = reactive({ name: '', dept: '', phone: '', email: '' });

const filterTabs = [
  { id: '0', name: '全部' },
  { id: 'leader', name: '主管' },
  { id: 'tech', name: '技术部' },
  { id: 'market', name: '市场部' }
];

const filteredContacts = computed(() => {
  let list = contacts.value;
  if (activeDept.value !== '0') {
    const deptName = deptTree.value.find(d => d.id === activeDept.value)?.name;
    if (deptName) list = list.filter(c => c.dept === deptName);
  }
  if (activeFilter.value === 'leader') list = list.filter(c => c.isLeader);
  if (activeFilter.value === 'tech') list = list.filter(c => c.dept === '技术研发部');
  if (activeFilter.value === 'market') list = list.filter(c => c.dept === '市场部');
  if (searchText.value.trim()) {
    const kw = searchText.value.trim();
    list = list.filter(c => c.name.includes(kw) || c.dept.includes(kw));
  }
  return list;
});

// pageSize=0 的语义是「不分页、一页显示全部」。不特判的话：
//   n / 0 = Infinity → totalPages 变 Infinity；
//   slice(start, start + 0) = slice(x, x) = 空数组 → 列表整个空掉。
// 这就是「配了 0 反而什么都看不到」的由来，比显示默认值更糟。
const effectivePageSize = computed(() => (pageSize.value > 0 ? pageSize.value : Number.MAX_SAFE_INTEGER));

const totalPages = computed(() => Math.max(1, Math.ceil(filteredContacts.value.length / effectivePageSize.value)));

const pageContacts = computed(() => {
  const start = (page.value - 1) * effectivePageSize.value;
  return filteredContacts.value.slice(start, start + effectivePageSize.value);
});

const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`
}));

function handleMsg(_contact: Contact) {}
function handleCall(_contact: Contact) {}
function submitAdd() {
  showAdd.value = false;
  Object.assign(newContact, { name: '', dept: '', phone: '', email: '' });
}
</script>

<template>
  <div class="ab" :style="rootStyle">
    <!-- 2026-10-10 chenweihua：补 show-title —— 此前漏传导致 PanelHeader 用默认 true，「开启标题」开关在这些组件上完全失效 -->
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle !== false" :more="moreConfig" />
    <div class="ab__toolbar">
      <input v-model="searchText" type="text" placeholder="搜索姓名/部门" class="ab__search" />
      <button type="button" class="ab__add" @click="showAdd = true">+ 新增</button>
    </div>
    <div class="ab__filter">
      <button
        v-for="tab in filterTabs"
        :key="tab.id"
        type="button"
        class="ab__filter-tab"
        :class="{ 'is-active': activeFilter === tab.id }"
        @click="activeFilter = tab.id"
      >
        {{ tab.name }}
      </button>
    </div>
    <div class="ab__content">
      <aside class="ab__dept">
        <div
          v-for="dept in deptTree"
          :key="dept.id"
          class="ab__dept-item"
          :class="{ 'is-active': activeDept === dept.id }"
          @click="activeDept = dept.id"
        >
          {{ dept.name }}
        </div>
      </aside>
      <div class="ab__contacts">
        <div v-for="contact in pageContacts" :key="contact.id" class="ab__contact">
          <Avatar
            :name="contact.name"
            :src="contact.avatar"
            size="md"
            :status="contact.online ? 'online' : 'offline'"
          />
          <div class="ab__contact-info">
            <div class="ab__contact-name">
              {{ contact.name }}
              <span v-if="contact.isLeader" class="ab__leader">主管</span>
            </div>
            <div class="ab__contact-dept">{{ contact.dept }}</div>
          </div>
          <div class="ab__contact-actions">
            <button type="button" title="发消息" @click="handleMsg(contact)">💬</button>
            <button type="button" title="打电话" @click="handleCall(contact)">📞</button>
          </div>
        </div>
        <div v-if="!pageContacts.length" class="ab__empty">暂无联系人</div>
      </div>
    </div>
    <div v-if="totalPages > 1" class="ab__pager">
      <button type="button" :disabled="page <= 1" @click="page--">‹</button>
      <span>{{ page }} / {{ totalPages }}</span>
      <button type="button" :disabled="page >= totalPages" @click="page++">›</button>
    </div>

    <!-- 新增弹窗 -->
    <div v-if="showAdd" class="ab__modal" @click.self="showAdd = false">
      <div class="ab__modal-body">
        <h4>新增联系人</h4>
        <input v-model="newContact.name" placeholder="姓名" />
        <input v-model="newContact.dept" placeholder="部门" />
        <input v-model="newContact.phone" placeholder="电话" />
        <input v-model="newContact.email" placeholder="邮箱" />
        <div class="ab__modal-actions">
          <button type="button" @click="showAdd = false">取消</button>
          <button type="button" class="ab__primary" @click="submitAdd">确定</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ab {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-size: 14px;
}
.ab__toolbar {
  display: flex;
  gap: 8px;
  padding: 10px 16px;
  border-bottom: 1px solid #e5e7eb;
}
.ab__search {
  flex: 1;
  height: 32px;
  padding: 0 10px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 13px;
  outline: none;
}
.ab__add {
  padding: 0 12px;
  border: none;
  border-radius: 6px;
  background: #4a33b8;
  color: #fff;
  font-size: 13px;
  cursor: pointer;
}
.ab__filter {
  display: flex;
  gap: 4px;
  padding: 8px 16px;
  border-bottom: 1px solid #e5e7eb;
}
.ab__filter-tab {
  padding: 4px 10px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 12px;
  color: #374151;
  cursor: pointer;
}
.ab__filter-tab.is-active {
  background: #4a33b8;
  color: #fff;
  border-color: #4a33b8;
}
.ab__content {
  flex: 1;
  display: flex;
  min-height: 0;
}
.ab__dept {
  width: 120px;
  flex-shrink: 0;
  border-right: 1px solid #e5e7eb;
  padding: 8px 0;
  overflow-y: auto;
}
.ab__dept-item {
  padding: 8px 14px;
  font-size: 13px;
  color: #374151;
  cursor: pointer;
  transition: background 0.15s;
}
.ab__dept-item:hover,
.ab__dept-item.is-active {
  background: #f3f1fa;
  color: #4a33b8;
}
.ab__contacts {
  flex: 1;
  padding: 8px 12px;
  overflow-y: auto;
}
.ab__contact {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 6px;
  border-radius: 8px;
  transition: background 0.15s;
}
.ab__contact:hover {
  background: #f9fafb;
}
.ab__contact-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ab__contact-name {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
  display: flex;
  align-items: center;
  gap: 6px;
}
.ab__leader {
  padding: 1px 6px;
  border-radius: 4px;
  background: #fef3c7;
  color: #b45309;
  font-size: 10px;
  font-weight: 600;
}
.ab__contact-dept {
  font-size: 12px;
  color: #9ca3af;
}
.ab__contact-actions {
  display: flex;
  gap: 6px;
}
.ab__contact-actions button {
  border: none;
  background: none;
  font-size: 16px;
  cursor: pointer;
  opacity: 0.6;
  transition: opacity 0.15s;
}
.ab__contact-actions button:hover {
  opacity: 1;
}
.ab__empty {
  padding: 40px;
  text-align: center;
  color: #9ca3af;
  font-size: 13px;
}
.ab__pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 8px;
  border-top: 1px solid #e5e7eb;
  font-size: 13px;
}
.ab__pager button {
  width: 28px;
  height: 28px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: rgb(var(--container-bg-color, 255 255 255));
  cursor: pointer;
}
.ab__pager button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.ab__modal {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.ab__modal-body {
  width: 300px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ab__modal-body h4 {
  margin: 0;
}
.ab__modal-body input {
  height: 36px;
  padding: 0 10px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 13px;
  outline: none;
}
.ab__modal-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
.ab__modal-actions button {
  padding: 8px 16px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  cursor: pointer;
}
.ab__primary {
  background: #4a33b8 !important;
  color: #fff;
  border-color: #4a33b8 !important;
}
</style>
