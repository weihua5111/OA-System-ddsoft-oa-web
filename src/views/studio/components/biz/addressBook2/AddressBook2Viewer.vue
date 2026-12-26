<!--
  20261006-chenweihua
  AddressBook2Viewer — 通讯录(二)
  字母索引 A-Z + 按首字母分组联系人 + 搜索过滤
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 通讯录(二)：字母索引 A-Z + 首字母分组
 * 分组算法提取为纯函数，computed 缓存，避免模板重复计算
 */
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import Avatar from '../shared/Avatar.vue';
import { resolveBizList } from '../../../core/data/bizData';

interface Contact {
  id: string;
  name: string;
  position?: string;
  dept?: string;
  avatar?: string;
}

interface AddressBook2Config {
  title?: string;
  /** 是否显示内置标题栏（默认 true），与全局 BusinessComponentConfig 契约对齐 */
  showBuiltinTitle?: boolean;
  contacts?: Contact[];
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: AddressBook2Config;
    width?: number;
    height?: number;
  }>(),
  { width: 360, height: 520 }
);

const defaultContacts: Contact[] = [
  { id: '1', name: '安琪', position: '产品经理', dept: '产品部' },
  { id: '2', name: '白琳', position: '前端开发', dept: '技术部' },
  { id: '3', name: '白雪', position: 'UI设计师', dept: '设计部' },
  { id: '4', name: '陈晨', position: '后端开发', dept: '技术部' },
  { id: '5', name: '邓芳', position: '测试工程师', dept: '质量部' },
  { id: '6', name: '方华', position: '运维工程师', dept: '运维部' },
  { id: '7', name: '郭刚', position: '项目经理', dept: '项目部' },
  { id: '8', name: '黄丽', position: '人事专员', dept: '人事部' },
  { id: '9', name: '蒋明', position: '销售经理', dept: '销售部' },
  { id: '10', name: '李强', position: '技术总监', dept: '技术部' },
  { id: '11', name: '刘洋', position: '市场专员', dept: '市场部' },
  { id: '12', name: '马军', position: '财务主管', dept: '财务部' },
  { id: '13', name: '孙涛', position: '运营专员', dept: '运营部' },
  { id: '14', name: '王磊', position: '架构师', dept: '技术部' },
  { id: '15', name: '张伟', position: 'CEO', dept: '总经办' }
];

const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');

const title = computed(() => props.config?.title || '通讯录');
const contacts = computed(() => resolveBizList<Contact>(props.config, 'contacts', { mock: defaultContacts }));
const searchText = ref('');

/** 纯函数：按首字母分组，支持搜索过滤 */
function groupByLetter(list: Contact[], kw: string): { letter: string; list: Contact[] }[] {
  const filtered = kw.trim()
    ? list.filter(c => c.name.includes(kw) || (c.position || '').includes(kw) || (c.dept || '').includes(kw))
    : list;

  const map = new Map<string, Contact[]>();
  for (const c of filtered) {
    const ch = c.name.charAt(0);
    const letter = /^[A-Za-z]$/.test(ch) ? ch.toUpperCase() : '#';
    const arr = map.get(letter) || [];
    arr.push(c);
    map.set(letter, arr);
  }

  const result: { letter: string; list: Contact[] }[] = [];
  for (const l of letters) {
    const arr = map.get(l);
    if (arr && arr.length) {
      result.push({ letter: l, list: arr });
    }
  }
  return result;
}

const groupedContacts = computed(() => groupByLetter(contacts.value, searchText.value));

function letterHasData(letter: string): boolean {
  return groupedContacts.value.some(g => g.letter === letter);
}

function scrollToLetter(letter: string) {
  const el = document.querySelector(`[data-letter="${letter}"]`);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function handleClick(_contact: Contact) {}

const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`
}));
</script>

<template>
  <div class="ab2" :style="rootStyle">
    <!-- 2026-10-10 chenweihua：补 show-title —— 此前漏传导致 PanelHeader 用默认 true，「开启标题」开关在这些组件上完全失效 -->
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle !== false" />
    <input v-model="searchText" type="text" placeholder="搜索姓名/职位/部门" class="ab2__search" />
    <div class="ab2__body">
      <div class="ab2__list">
        <div v-for="group in groupedContacts" :key="group.letter" class="ab2__group" :data-letter="group.letter">
          <div class="ab2__letter">{{ group.letter }}</div>
          <button v-for="c in group.list" :key="c.id" type="button" class="ab2__contact" @click="handleClick(c)">
            <Avatar :name="c.name" :src="c.avatar" size="sm" />
            <div class="ab2__contact-info">
              <span class="ab2__contact-name">{{ c.name }}</span>
              <span class="ab2__contact-pos">{{ c.position }}</span>
            </div>
          </button>
        </div>
        <div v-if="!groupedContacts.length" class="ab2__empty">无匹配联系人</div>
      </div>
      <div class="ab2__index">
        <button
          v-for="letter in letters"
          :key="letter"
          type="button"
          :class="{ 'has-data': letterHasData(letter) }"
          @click="scrollToLetter(letter)"
        >
          {{ letter }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ab2 {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-size: 14px;
}
.ab2__search {
  margin: 8px 16px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  font-size: 13px;
  outline: none;
}
.ab2__body {
  flex: 1;
  display: flex;
  min-height: 0;
}
.ab2__list {
  flex: 1;
  overflow-y: auto;
  padding: 0 12px 12px;
}
.ab2__group {
  margin-bottom: 8px;
}
.ab2__letter {
  padding: 6px 8px;
  font-size: 12px;
  font-weight: 700;
  color: #9ca3af;
  position: sticky;
  top: 0;
  background: inherit;
}
.ab2__contact {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px;
  border: none;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s;
}
.ab2__contact:hover {
  background: #f9fafb;
}
.ab2__contact-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.ab2__contact-name {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}
.ab2__contact-pos {
  font-size: 12px;
  color: #9ca3af;
}
.ab2__index {
  width: 28px;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 4px 0;
  overflow-y: auto;
}
.ab2__index button {
  border: none;
  background: none;
  font-size: 11px;
  color: #d1d5db;
  padding: 1px 0;
  cursor: pointer;
}
.ab2__index button.has-data {
  color: #4a33b8;
  font-weight: 700;
}
.ab2__empty {
  padding: 40px;
  text-align: center;
  color: #9ca3af;
  font-size: 13px;
}
</style>
