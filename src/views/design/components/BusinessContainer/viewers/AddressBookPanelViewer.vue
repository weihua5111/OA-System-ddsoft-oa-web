<script setup lang="ts">
import { computed, ref } from 'vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true }),
    config: undefined as any
  }
);

const searchKeyword = ref('');
const activeFilter = ref('all');
const currentPage = ref(1);
const pageSize = ref(10);
const showAddDialog = ref(false);

const filterTabs = [
  { key: 'all', label: '全部' },
  { key: 'leader', label: '主管' },
  { key: 'tech', label: '技术部' },
  { key: 'market', label: '市场部' }
];

const deptData = ref([
  {
    id: 1,
    name: '技术研发部',
    count: 28,
    children: [
      { id: 11, name: '前端开发组', count: 10 },
      { id: 12, name: '后端开发组', count: 12 },
      { id: 13, name: '测试组', count: 6 }
    ]
  },
  {
    id: 2,
    name: '市场部',
    count: 15,
    children: [
      { id: 21, name: '销售一组', count: 8 },
      { id: 22, name: '销售二组', count: 7 }
    ]
  },
  {
    id: 3,
    name: '财务部',
    count: 8,
    children: []
  },
  {
    id: 4,
    name: '人力资源部',
    count: 6,
    children: []
  },
  {
    id: 5,
    name: '行政部',
    count: 5,
    children: []
  }
]);

const contactList = ref([
  {
    id: 1,
    name: '张明',
    dept: '技术研发部-前端开发组',
    phone: '138****1234',
    email: 'zhangming@company.com',
    avatarColor: '#409eff',
    isLeader: true,
    online: true
  },
  {
    id: 2,
    name: '李华',
    dept: '技术研发部-前端开发组',
    phone: '139****5678',
    email: 'lihua@company.com',
    avatarColor: '#67c23a',
    isLeader: false,
    online: true
  },
  {
    id: 3,
    name: '王芳',
    dept: '技术研发部-后端开发组',
    phone: '137****9012',
    email: 'wangfang@company.com',
    avatarColor: '#e6a23c',
    isLeader: true,
    online: false
  },
  {
    id: 4,
    name: '刘伟',
    dept: '技术研发部-后端开发组',
    phone: '136****3456',
    email: 'liuwei@company.com',
    avatarColor: '#f56c6c',
    isLeader: false,
    online: true
  },
  {
    id: 5,
    name: '陈静',
    dept: '技术研发部-测试组',
    phone: '135****7890',
    email: 'chenjing@company.com',
    avatarColor: '#909399',
    isLeader: true,
    online: false
  },
  {
    id: 6,
    name: '赵强',
    dept: '市场部-销售一组',
    phone: '134****2345',
    email: 'zhaoqiang@company.com',
    avatarColor: '#c71585',
    isLeader: false,
    online: true
  },
  {
    id: 7,
    name: '孙丽',
    dept: '市场部-销售二组',
    phone: '133****6789',
    email: 'sunli@company.com',
    avatarColor: '#008b8b',
    isLeader: true,
    online: true
  },
  {
    id: 8,
    name: '周杰',
    dept: '财务部',
    phone: '132****0123',
    email: 'zhoujie@company.com',
    avatarColor: '#6b8e23',
    isLeader: false,
    online: false
  },
  {
    id: 9,
    name: '吴敏',
    dept: '人力资源部',
    phone: '131****4567',
    email: 'wumin@company.com',
    avatarColor: '#daa520',
    isLeader: true,
    online: true
  },
  {
    id: 10,
    name: '郑涛',
    dept: '行政部',
    phone: '130****8901',
    email: 'zhengtao@company.com',
    avatarColor: '#4682b4',
    isLeader: false,
    online: false
  }
]);

const filteredContacts = computed(() => {
  let result = contactList.value;

  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(
      c => c.name.toLowerCase().includes(keyword) || c.dept.toLowerCase().includes(keyword) || c.phone.includes(keyword)
    );
  }

  if (activeFilter.value === 'leader') {
    result = result.filter(c => c.isLeader);
  } else if (activeFilter.value === 'tech') {
    result = result.filter(c => c.dept.includes('技术'));
  } else if (activeFilter.value === 'market') {
    result = result.filter(c => c.dept.includes('市场'));
  }

  return result;
});

const totalContacts = computed(() => filteredContacts.value.length);

const handleDeptClick = (data: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleContactClick = (contact: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const sendMessage = (contact: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const callPhone = (contact: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};
</script>

<template>
  <div class="address-book-panel">
    <!-- 顶部标题栏 -->
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <div class="header-left">
        <svg class="header-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
        <span class="header-title">{{ builtinTitle || '通讯录' }}</span>
      </div>
      <div class="header-right">
        <ElInput v-model="searchKeyword" placeholder="搜索联系人" size="small" class="search-input" clearable>
          <template #prefix>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
          </template>
        </ElInput>
        <ElButton type="primary" size="small" @click="showAddDialog = true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          新增
        </ElButton>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>

    <!-- 主体内容区域 -->
    <div class="panel-body">
      <!-- 左侧部门树 -->
      <div class="dept-tree-panel">
        <div class="panel-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
          组织架构
        </div>
        <ElTree
          ref="deptTreeRef"
          :data="deptData"
          :props="{ children: 'children', label: 'name' }"
          node-key="id"
          :expand-on-click-node="false"
          :default-expanded-keys="[1, 2]"
          highlight-current
          @node-click="handleDeptClick"
        >
          <template #default="{ node, data }">
            <div class="tree-node">
              <span class="node-icon">
                <svg
                  v-if="data.children && data.children.length"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                </svg>
                <svg
                  v-else
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </span>
              <span class="node-label">{{ node.label }}</span>
              <span v-if="data.count" class="node-count">{{ data.count }}</span>
            </div>
          </template>
        </ElTree>
      </div>

      <!-- 右侧联系人列表 -->
      <div class="contact-list-panel">
        <!-- 标签筛选 -->
        <div class="filter-tabs">
          <ElTag
            v-for="tab in filterTabs"
            :key="tab.key"
            :type="activeFilter === tab.key ? 'primary' : 'info'"
            class="filter-tag"
            :class="{ active: activeFilter === tab.key }"
            @click="activeFilter = tab.key"
          >
            {{ tab.label }}
          </ElTag>
        </div>

        <!-- 联系人卡片列表 -->
        <div class="contact-list">
          <div
            v-for="contact in filteredContacts"
            :key="contact.id"
            class="contact-card"
            role="button"
            tabindex="0"
            @click="handleContactClick(contact)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="contact-avatar">
              <ElAvatar :size="48" :style="{ backgroundColor: contact.avatarColor }">
                {{ contact.name.charAt(0) }}
              </ElAvatar>
              <span v-if="contact.online" class="online-indicator"></span>
            </div>
            <div class="contact-info">
              <div class="contact-name">
                {{ contact.name }}
                <ElTag v-if="contact.isLeader" size="small" type="warning">主管</ElTag>
              </div>
              <div class="contact-dept">{{ contact.dept }}</div>
              <div class="contact-meta">
                <span class="meta-item">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path
                      d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72"
                    />
                  </svg>
                  {{ contact.phone }}
                </span>
                <span class="meta-item">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                  {{ contact.email }}
                </span>
              </div>
            </div>
            <div class="contact-actions">
              <ElTooltip content="发送消息" placement="top">
                <ElButton circle size="small" @click.stop="sendMessage(contact)">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                </ElButton>
              </ElTooltip>
              <ElTooltip content="拨打电话" placement="top">
                <ElButton circle size="small" @click.stop="callPhone(contact)">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path
                      d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72"
                    />
                  </svg>
                </ElButton>
              </ElTooltip>
            </div>
          </div>
        </div>

        <!-- 分页 -->
        <div v-if="totalContacts > pageSize" class="pagination-wrapper">
          <ElPagination
            v-model:current-page="currentPage"
            :page-size="pageSize"
            :total="totalContacts"
            layout="prev, pager, next"
            size="small"
            background
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.address-book-panel {
  width: 100%;
  height: 100%;
  background: var(--fill-2, rgb(247, 248, 250));
  display: flex;
  flex-direction: column;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.header-icon {
  width: 20px;
  height: 20px;
  color: #409eff;
}

.header-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.search-input {
  width: 180px;
}

.panel-body {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.dept-tree-panel {
  width: 220px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-right: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding: 12px;
  overflow-y: auto;
}

.panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2, rgb(102, 102, 102));
  padding: 8px 4px;
  margin-bottom: 8px;
}

.panel-title svg {
  color: #409eff;
}

.tree-node {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
}

.node-icon {
  display: flex;
  align-items: center;
  color: var(--text-3, rgb(136, 136, 136));
}

.node-label {
  flex: 1;
  font-size: 13px;
}

.node-count {
  font-size: 11px;
  color: var(--text-4, rgb(187, 187, 187));
  background: #f4f4f5;
  padding: 2px 6px;
  border-radius: 10px;
}

.contact-list-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.filter-tabs {
  display: flex;
  gap: 8px;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.filter-tag {
  cursor: pointer;
  transition: all 0.2s;
}

.filter-tag.active {
  transform: scale(1.05);
}

.contact-list {
  flex: 1;
  overflow-y: auto;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.contact-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
}

.contact-card:hover {
  border-color: #409eff;
  box-shadow: 0 2px 12px rgba(64, 158, 255, 0.1);
}

.contact-avatar {
  position: relative;
  flex-shrink: 0;
}

.online-indicator {
  position: absolute;
  bottom: 2px;
  right: 2px;
  width: 12px;
  height: 12px;
  background: #67c23a;
  border: 2px solid #fff;
  border-radius: 50%;
}

.contact-info {
  flex: 1;
  min-width: 0;
}

.contact-name {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
}

.contact-dept {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-bottom: 6px;
}

.contact-meta {
  display: flex;
  gap: 16px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
}

.meta-item svg {
  color: var(--text-4, rgb(187, 187, 187));
}

.contact-actions {
  display: flex;
  gap: 8px;
  opacity: 0;
  transition: opacity 0.2s;
}

.contact-card:hover .contact-actions {
  opacity: 1;
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  padding: 12px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

:deep(.el-tree) {
  background: transparent;
}

:deep(.el-tree-node__content) {
  height: 36px;
}

:deep(.el-tree-node.is-current > .el-tree-node__content) {
  background-color: #ecf5ff;
}
</style>
