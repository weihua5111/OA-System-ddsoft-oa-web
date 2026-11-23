<script setup lang="ts">
import { computed, ref } from 'vue';

const searchText = ref('');
const currentLetter = ref('');

const alphabet = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
  'M',
  'N',
  'O',
  'P',
  'Q',
  'R',
  'S',
  'T',
  'U',
  'V',
  'W',
  'X',
  'Y',
  'Z'
];

const allContacts = ref([
  { id: 1, name: '安琪', position: '产品经理', dept: '产品部', color: '#409eff' },
  { id: 2, name: '白琳', position: 'UI设计师', dept: '设计部', color: '#67c23a' },
  { id: 3, name: '白雪', position: '前端开发', dept: '技术部', color: '#e6a23c' },
  { id: 4, name: '陈伟', position: '后端开发', dept: '技术部', color: '#f56c6c' },
  { id: 5, name: '陈晓', position: '测试工程师', dept: '技术部', color: '#909399' },
  { id: 6, name: '邓超', position: '运维工程师', dept: '技术部', color: '#c71585' },
  { id: 7, name: '董洁', position: '财务主管', dept: '财务部', color: '#008b8b' },
  { id: 8, name: '范晓萱', position: '市场经理', dept: '市场部', color: '#6b8e23' },
  { id: 9, name: '高圆圆', position: 'HR专员', dept: '人力部', color: '#daa520' },
  { id: 10, name: '何润东', position: '销售总监', dept: '销售部', color: '#4682b4' },
  { id: 11, name: '胡歌', position: '架构师', dept: '技术部', color: '#bc8f8f' },
  { id: 12, name: '黄晓明', position: '运营经理', dept: '运营部', color: '#f0e68c' },
  { id: 13, name: '霍建华', position: '项目经理', dept: '项目部', color: '#dda0dd' },
  { id: 14, name: '贾乃亮', position: '商务专员', dept: '商务部', color: '#98fb98' },
  { id: 15, name: '金星', position: '行政专员', dept: '行政部', color: '#deb887' }
]);

const filteredContacts = computed(() => {
  if (!searchText.value) return allContacts.value;
  const keyword = searchText.value.toLowerCase();
  return allContacts.value.filter(
    c =>
      c.name.toLowerCase().includes(keyword) ||
      c.position.toLowerCase().includes(keyword) ||
      c.dept.toLowerCase().includes(keyword)
  );
});

const groupedContacts = computed(() => {
  const groups: Record<string, typeof allContacts.value> = {};
  filteredContacts.value.forEach(contact => {
    const letter = contact.name.charAt(0).toUpperCase();
    if (!groups[letter]) {
      groups[letter] = [];
    }
    groups[letter].push(contact);
  });

  return Object.keys(groups)
    .sort()
    .map(letter => ({
      letter,
      contacts: groups[letter]
    }));
});

const scrollToLetter = (letter: string) => {
  currentLetter.value = letter;
  const element = document.getElementById(`letter-${letter}`);
  if (element) {
    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

const handleContactClick = (contact: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const showGroupChat = () => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
const showAddFriend = () => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
const showScan = () => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
</script>

<template>
  <div class="address-book-panel-v2">
    <!-- 顶部搜索栏 -->
    <div class="search-bar">
      <div class="search-box">
        <svg
          class="search-icon"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="M21 21l-4.35-4.35" />
        </svg>
        <input v-model="searchText" type="text" class="search-input" placeholder="搜索姓名、部门、职位..." />
        <button v-if="searchText" class="clear-btn" @click="searchText = ''">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
    </div>

    <!-- 快速索引 -->
    <div class="quick-index">
      <span
        v-for="letter in alphabet"
        :key="letter"
        class="index-letter"
        :class="{ active: currentLetter === letter }"
        role="button"
        tabindex="0"
        @click="scrollToLetter(letter)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        {{ letter }}
      </span>
    </div>

    <!-- 通讯录列表 -->
    <div class="contact-container">
      <!-- 按字母分组 -->
      <div v-for="group in groupedContacts" :key="group.letter" class="contact-group">
        <div :id="'letter-' + group.letter" class="letter-header">
          <span class="letter">{{ group.letter }}</span>
          <span class="count">{{ group.contacts.length }}人</span>
        </div>
        <div class="group-contacts">
          <div
            v-for="contact in group.contacts"
            :key="contact.id"
            class="contact-row"
            role="button"
            tabindex="0"
            @click="handleContactClick(contact)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="contact-left">
              <ElAvatar :size="44" :style="{ backgroundColor: contact.color }">
                {{ contact.name.charAt(0) }}
              </ElAvatar>
              <div class="contact-details">
                <div class="contact-name">{{ contact.name }}</div>
                <div class="contact-position">{{ contact.position }} · {{ contact.dept }}</div>
              </div>
            </div>
            <div class="contact-right">
              <div class="contact-phone">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path
                    d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 底部操作栏 -->
    <div class="bottom-bar">
      <div
        class="action-item"
        role="button"
        tabindex="0"
        @click="showGroupChat"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="action-icon blue">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        </div>
        <span>群聊</span>
      </div>
      <div
        class="action-item"
        role="button"
        tabindex="0"
        @click="showAddFriend"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="action-icon green">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="8.5" cy="7" r="4" />
            <line x1="20" y1="8" x2="20" y2="14" />
            <line x1="23" y1="11" x2="17" y2="11" />
          </svg>
        </div>
        <span>添加</span>
      </div>
      <div
        class="action-item"
        role="button"
        tabindex="0"
        @click="showScan"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="action-icon purple">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
        </div>
        <span>扫一扫</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.address-book-panel-v2 {
  width: 100%;
  height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  display: flex;
  flex-direction: column;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

.search-bar {
  padding: 12px 16px;
  background: var(--fill-2, rgb(247, 248, 250));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.search-box {
  display: flex;
  align-items: center;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  padding: 8px 12px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.search-icon {
  color: #999;
  margin-right: 8px;
}

.search-input {
  flex: 1;
  border: none;
  outline: none;
  font-size: 14px;
  background: transparent;
}

.clear-btn {
  background: none;
  border: none;
  padding: 4px;
  cursor: pointer;
  color: #999;
  display: flex;
  align-items: center;
}

.quick-index {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 2px;
  padding: 8px 16px;
  background: var(--fill-2, rgb(247, 248, 250));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.index-letter {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: #666;
  cursor: pointer;
  border-radius: 4px;
  transition: all 0.2s;
}

.index-letter:hover {
  background: #409eff;
  color: #fff;
}

.index-letter.active {
  background: #409eff;
  color: #fff;
}

.contact-container {
  flex: 1;
  overflow-y: auto;
}

.contact-group {
  padding: 8px 0;
}

.letter-header {
  display: flex;
  align-items: center;
  padding: 6px 16px;
  background: var(--fill-2, rgb(247, 248, 250));
  position: sticky;
  top: 0;
}

.letter {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-right: 8px;
}

.count {
  font-size: 11px;
  color: #999;
}

.group-contacts {
  padding: 0 16px;
}

.contact-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
  transition: background 0.2s;
}

.contact-row:hover {
  background: #f9f9f9;
}

.contact-row:last-child {
  border-bottom: none;
}

.contact-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.contact-details {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.contact-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}

.contact-position {
  font-size: 12px;
  color: #999;
}

.contact-right {
  display: flex;
  align-items: center;
}

.contact-phone {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #e6f7ff;
  border-radius: 50%;
  color: #409eff;
  cursor: pointer;
  transition: all 0.2s;
}

.contact-phone:hover {
  background: #409eff;
  color: #fff;
}

.bottom-bar {
  display: flex;
  justify-content: space-around;
  padding: 12px 0;
  background: var(--fill-2, rgb(247, 248, 250));
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.action-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  padding: 8px 16px;
  border-radius: 8px;
  transition: background 0.2s;
}

.action-item:hover {
  background: var(--fill-3, rgb(240, 241, 245));
}

.action-item span {
  font-size: 12px;
  color: #666;
}

.action-icon {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  color: #fff;
}

.action-icon.blue {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.action-icon.green {
  background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%);
}

.action-icon.purple {
  background: linear-gradient(135deg, #8e2de2 0%, #4a00e0 100%);
}
</style>
