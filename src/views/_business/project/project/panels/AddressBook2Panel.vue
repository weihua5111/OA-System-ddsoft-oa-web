<script setup lang="ts">
/**
 * 通讯录面板组件 - 卡片式变体
 * j前端参考: @/views/addressBook/addressBook.vue
 *
 * 功能说明：
 * 1. 卡片网格布局展示联系人
 * 2. 头像、姓名、部门、职位快速展示
 * 3. 快速操作：发起聊天、打电话
 * 4. 搜索过滤功能
 * 5. 点击卡片展开详情
 */
import { computed, onMounted, ref } from 'vue';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NEmpty,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NPopover,
  NScrollbar,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import {
  BusinessOutline,
  CallOutline,
  ChatbubbleOutline,
  MailOutline,
  PersonOutline,
  RefreshOutline,
  SearchOutline
} from '@vicons/ionicons5';

const message = useMessage();

const loading = ref(false);
const searchKeyword = ref('');
const selectedDept = ref<string | null>(null);

// 联系人类型定义
interface ContactItem {
  id: string;
  name: string;
  photo: string;
  email: string;
  mobile: string;
  phone: string;
  position: string;
  positionName?: string;
  officeName: string;
  wechatId?: string;
  roleName?: string;
}

// Mock数据
const mockContacts: ContactItem[] = [
  {
    id: '1',
    name: '张三',
    photo: '/image/user-avatar/1.jpg',
    email: 'zhangsan@example.com',
    mobile: '13800138000',
    phone: '010-12345678',
    position: 'manager',
    positionName: '经理',
    officeName: '技术部',
    roleName: '管理员'
  },
  {
    id: '2',
    name: '李四',
    photo: '/image/user-avatar/2.jpg',
    email: 'lisi@example.com',
    mobile: '13800138001',
    phone: '010-12345679',
    position: 'staff',
    positionName: '专员',
    officeName: '市场部',
    roleName: '普通用户'
  },
  {
    id: '3',
    name: '王五',
    photo: '/image/user-avatar/3.jpg',
    email: 'wangwu@example.com',
    mobile: '13800138002',
    phone: '010-12345680',
    position: 'director',
    positionName: '总监',
    officeName: '销售部',
    roleName: '部门负责人'
  },
  {
    id: '4',
    name: '赵六',
    photo: '/image/user-avatar/4.jpg',
    email: 'zhaoliu@example.com',
    mobile: '13800138003',
    phone: '010-12345681',
    position: 'staff',
    positionName: '专员',
    officeName: '人力资源部',
    roleName: '普通用户'
  },
  {
    id: '5',
    name: '孙七',
    photo: '/image/user-avatar/5.jpg',
    email: 'sunqi@example.com',
    mobile: '13800138004',
    phone: '010-12345682',
    position: 'assistant',
    positionName: '助理',
    officeName: '总经理办公室',
    roleName: '普通用户'
  },
  {
    id: '6',
    name: '周八',
    photo: '/image/user-avatar/6.jpg',
    email: 'zhouba@example.com',
    mobile: '13800138005',
    phone: '010-12345683',
    position: 'engineer',
    positionName: '工程师',
    officeName: '技术部',
    roleName: '普通用户'
  },
  {
    id: '7',
    name: '吴九',
    photo: '/image/user-avatar/7.jpg',
    email: 'wujiu@example.com',
    mobile: '13800138006',
    phone: '010-12345684',
    position: 'manager',
    positionName: '经理',
    officeName: '财务部',
    roleName: '财务负责人'
  },
  {
    id: '8',
    name: '郑十',
    photo: '/image/user-avatar/8.jpg',
    email: 'zhengshi@example.com',
    mobile: '13800138007',
    phone: '010-12345685',
    position: 'staff',
    positionName: '专员',
    officeName: '市场部',
    roleName: '普通用户'
  }
];

// 所有联系人
const allContacts = ref<ContactItem[]>([]);

// 部门列表
const deptList = computed(() => {
  const depts = new Set(allContacts.value.map(c => c.officeName));
  return Array.from(depts);
});

// 过滤后的联系人
const filteredContacts = computed(() => {
  let result = allContacts.value;

  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(
      c =>
        c.name.toLowerCase().includes(keyword) ||
        c.officeName.toLowerCase().includes(keyword) ||
        c.positionName?.toLowerCase().includes(keyword)
    );
  }

  if (selectedDept.value) {
    result = result.filter(c => c.officeName === selectedDept.value);
  }

  return result;
});

// 头像基础URL
const avatarBaseUrl = '/api';

/**
 * 获取头像URL
 */
function getAvatarUrl(photo: string): string {
  return photo ? avatarBaseUrl + photo : '';
}

/**
 * 加载数据
 */
async function loadContacts() {
  loading.value = true;
  try {
    // 模拟API延迟
    await new Promise(resolve => setTimeout(resolve, 300));
    allContacts.value = mockContacts;
  } catch (error) {
    console.error('加载联系人失败:', error);
    message.error('加载联系人失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 搜索
 */
function handleSearch() {
  // 搜索由computed自动处理
}

/**
 * 按部门筛选
 */
function filterByDept(dept: string | null) {
  selectedDept.value = dept;
}

/**
 * 刷新
 */
function handleRefresh() {
  loadContacts();
  message.success('刷新成功');
}

/**
 * 发起聊天
 */
function startChat(contact: ContactItem) {
  window.open(`/im/chat?userId=${contact.id}`, '_blank');
}

/**
 * 拨打电话
 */
function makeCall(phone: string) {
  window.location.href = `tel:${phone}`;
}

/**
 * 发送邮件
 */
function sendEmail(email: string) {
  window.location.href = `mailto:${email}`;
}

/**
 * 获取职位标签类型
 */
function getPositionType(position: string): 'success' | 'info' | 'warning' {
  switch (position) {
    case 'manager':
    case 'director':
      return 'success';
    case 'engineer':
      return 'info';
    default:
      return 'warning';
  }
}

// 初始化
onMounted(() => {
  loadContacts();
});
</script>

<template>
  <div class="address-book2-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <div class="header-title">
            <NIcon :component="PersonOutline" :size="20" aria-hidden="true" />
            <span>通讯录</span>
          </div>

          <div class="header-actions">
            <NInput
              v-model:value="searchKeyword"
              placeholder="搜索姓名、部门、职位"
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <NIcon :component="SearchOutline" aria-hidden="true" />
              </template>
            </NInput>

            <NButton quaternary circle @click="handleRefresh">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
            </NButton>
          </div>
        </div>
      </template>

      <!-- 部门筛选标签 -->
      <div class="dept-filter">
        <NScrollbar x-scrollable>
          <div class="filter-tags">
            <NTag :type="selectedDept === null ? 'primary' : 'default'" class="filter-tag" @click="filterByDept(null)">
              全部
            </NTag>
            <NTag
              v-for="dept in deptList"
              :key="dept"
              :type="selectedDept === dept ? 'primary' : 'default'"
              class="filter-tag"
              @click="filterByDept(dept)"
            >
              {{ dept }}
            </NTag>
          </div>
        </NScrollbar>
      </div>

      <!-- 卡片列表 -->
      <NSpin :show="loading" style="padding: 16px">
        <NEmpty v-if="!loading && filteredContacts.length === 0" description="暂无联系人" />

        <div v-else class="contact-cards">
          <div v-for="contact in filteredContacts" :key="contact.id" class="contact-card">
            <!-- 卡片头部：头像 -->
            <div class="card-avatar">
              <NAvatar :src="getAvatarUrl(contact.photo)" :size="64" round fallback-src="/image/touxiang.svg" />
            </div>

            <!-- 卡片内容 -->
            <div class="card-content">
              <div class="contact-name">{{ contact.name }}</div>
              <NTag :type="getPositionType(contact.position)" size="small" class="position-tag">
                {{ contact.positionName }}
              </NTag>
              <div class="contact-dept">
                <NIcon :component="BusinessOutline" :size="14" aria-hidden="true" />
                {{ contact.officeName }}
              </div>
            </div>

            <!-- 卡片操作 -->
            <div class="card-actions">
              <NPopover trigger="hover" :delay="200">
                <template #trigger>
                  <NButton size="small" quaternary @click="startChat(contact)">
                    <template #icon>
                      <NIcon :component="ChatbubbleOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </template>
                <span>发起聊天</span>
              </NPopover>

              <NPopover trigger="hover" :delay="200">
                <template #trigger>
                  <NButton size="small" quaternary @click="makeCall(contact.mobile)">
                    <template #icon>
                      <NIcon :component="CallOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </template>
                <span>{{ contact.mobile }}</span>
              </NPopover>

              <NPopover trigger="hover" :delay="200">
                <template #trigger>
                  <NButton size="small" quaternary @click="sendEmail(contact.email)">
                    <template #icon>
                      <NIcon :component="MailOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </template>
                <span>{{ contact.email }}</span>
              </NPopover>
            </div>
          </div>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.address-book2-panel {
  width: 100%;
  height: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
}

.header-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 500;
  color: #34365f;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.dept-filter {
  padding: 0 16px 12px;
  border-bottom: 1px solid var(--line-color);
}

.filter-tags {
  display: flex;
  gap: 8px;
  padding: 4px 0;
}

.filter-tag {
  cursor: pointer;
  white-space: nowrap;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.filter-tag:hover {
  transform: translateY(-1px);
}

.contact-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 16px;
  padding: 4px;
}

.contact-card {
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 12px;
  padding: 20px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  cursor: pointer;
}

.contact-card:hover {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 4px 12px rgba(0, 136, 254, 0.15);
  transform: translateY(-2px);
}

.card-avatar {
  position: relative;
}

.card-content {
  text-align: center;
  width: 100%;
}

.contact-name {
  font-size: 16px;
  font-weight: 600;
  color: #34365f;
  margin-bottom: 6px;
}

.position-tag {
  margin-bottom: 6px;
}

.contact-dept {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-3);
}

.card-actions {
  display: flex;
  justify-content: center;
  gap: 4px;
  padding-top: 8px;
  border-top: 1px solid #f5f5f5;
  width: 100%;
}

:deep(.n-card__header) {
  padding: 0 16px;
}

:deep(.n-card__content) {
  padding: 0;
}

:deep(.n-avatar) {
  border: 2px solid var(--line-color);
}
</style>
