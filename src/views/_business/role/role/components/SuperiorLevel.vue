<template>
  <div class="level-container">
    <NCard :bordered="false">
      <NSpace vertical :size="16">
        <div v-for="(item, index) in levelList" :key="index" class="level-row">
          <NGrid :cols="2" :x-gap="24">
            <NGi>
              <NFormItem label="选择用户">
                <div class="user-list">
                  <div
                    v-for="user in item.userList"
                    :key="user.id"
                    class="user-item"
                  >
                    <NAvatar
                      :src="getAvatarUrl(user.photo)"
                      :fallback-src="defaultAvatar"
                      round
                      :size="48"
                    />
                    <span class="user-name">{{ user.name }}</span>
                    <NButton
                      quaternary
                      circle
                      size="small"
                      @click="handleRemoveUser(index, user)"
                     :aria-label="$t('common.ariaLabel.close')">
                      <template #icon>
                        <Icon icon="ion:-close" aria-hidden="true" />
                      </template>
                    </NButton>
                  </div>
                  <NButton
                    quaternary
                    dashed
                    @click="handleAddUser('user', index)"
                   :aria-label="$t('common.ariaLabel.add')">
                    <template #icon>
                      <Icon icon="ion:-add" aria-hidden="true" />
                    </template>
                    添加用户
                  </NButton>
                </div>
              </NFormItem>
              <NFormItem label="选择上级用户">
                <div class="user-list">
                  <div
                    v-for="user in item.children"
                    :key="user.id"
                    class="user-item"
                  >
                    <NAvatar
                      :src="getAvatarUrl(user.photo)"
                      :fallback-src="defaultAvatar"
                      round
                      :size="48"
                    />
                    <span class="user-name">{{ user.name }}</span>
                    <NButton
                      quaternary
                      circle
                      size="small"
                      @click="handleRemoveChild(index, user)"
                     :aria-label="$t('common.ariaLabel.close')">
                      <template #icon>
                        <Icon icon="ion:-close" aria-hidden="true" />
                      </template>
                    </NButton>
                  </div>
                  <NButton
                    quaternary
                    dashed
                    @click="handleAddUser('child', index)"
                   :aria-label="$t('common.ariaLabel.add')">
                    <template #icon>
                      <Icon icon="ion:-add" aria-hidden="true" />
                    </template>
                    添加上级
                  </NButton>
                </div>
              </NFormItem>
            </NGi>
            <NGi>
              <NSpace vertical align="end" style="height: 100%">
                <NButton @click="handleCopyRow(index)" quaternary>
                  <template #icon>
                    <NIcon aria-hidden="true"><CopyOutline /></NIcon>
                  </template>
                  复制
                </NButton>
                <NButton
                  v-if="levelList.length > 1"
                  type="error"
                  @click="handleDeleteRow(index)"
                  quaternary
                >
                  <template #icon>
                    <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                  </template>
                  删除
                </NButton>
                <NButton type="primary" @click="handleSubmit(index)">
                  提交
                </NButton>
              </NSpace>
            </NGi>
          </NGrid>
        </div>
      </NSpace>
    </NCard>

    <!-- 用户选择器 -->
    <UserSelectorModal
      v-model:show="userSelectorVisible"
      :limit="currentLimit"
      @confirm="handleUserSelected"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import {
  NCard, NFormItem, NForm, NGrid, NGi, NButton, NSpace,
  NAvatar, NIcon, useMessage
} from 'naive-ui';
import {
  CopyOutline,
  TrashOutline
} from '@vicons/ionicons5';;;

import UserSelectorModal from './UserSelectorModal.vue';
defineOptions({ name: 'SuperiorLevel' });

const props = defineProps<{
  levelType?: number; // 1: 上级 2: 下级 3: 同级
}>();

const message = useMessage();

// 状态
const levelList = ref<(UserLevel & { userList: UserInfo[] })>([]);
const userSelectorVisible = ref(false);
const currentIndex = ref(0);
const currentType = ref<'user' | 'child'>('user');
const currentLimit = ref(0);

// 默认头像
const defaultAvatar = '/image/touxiang.svg';

// 加载上下级数据
async function loadLevelData() {
  try {
    const res = await fetchQueryLevel({ levelType: props.levelType || 1 });
    if (res.code === 0) {
      if (res.data && res.data.length > 0) {
        levelList.value = res.data.map((item: UserLevel) => ({
          ...item,
          userList: item.userList || (item.userId ? [{ id: item.userId, name: item.userName, photo: item.photo }] : [])
        }));
      } else {
        levelList.value = [createEmptyLevel()];
      }
    } else {
      message.error(res.msg || '加载数据失败');
      levelList.value = [createEmptyLevel()];
    }
  } catch {
    message.error('加载数据失败');
    levelList.value = [createEmptyLevel()];
  }
}

// 创建空数据
function createEmptyLevel(): UserLevel & { userList: UserInfo[] } {
  return {
    userId: '',
    userName: '',
    levelType: props.levelType || 1,
    children: [],
    userList: []
  };
}

// 获取头像URL
function getAvatarUrl(photo?: string): string {
  if (!photo) return '';
  if (photo.startsWith('http')) return photo;
  if (photo.startsWith('/api/')) {
    return photo.replace('/api', '');
  }
  return photo;
}

// 添加用户
function handleAddUser(type: 'user' | 'child', index: number) {
  currentIndex.value = index;
  currentType.value = type;
  currentLimit.value = type === 'user' ? 1 : 0;
  userSelectorVisible.value = true;
}

// 移除用户
function handleRemoveUser(index: number, user: UserInfo) {
  levelList.value[index].userList = levelList.value[index].userList.filter(u => u.id !== user.id);
}

// 移除上级
function handleRemoveChild(index: number, user: UserInfo) {
  levelList.value[index].children = levelList.value[index].children?.filter(u => u.id !== user.id) || [];
}

// 用户选择确认
function handleUserSelected(users: UserInfo[]) {
  if (currentType.value === 'user') {
    levelList.value[currentIndex.value].userList = users;
    if (users.length > 0) {
      levelList.value[currentIndex.value].userId = users[0].id;
      levelList.value[currentIndex.value].userName = users[0].name;
    }
  } else {
    levelList.value[currentIndex.value].children = users;
  }
}

// 复制行
function handleCopyRow(index: number) {
  const copy = JSON.parse(JSON.stringify(levelList.value[index]));
  copy.id = null;
  copy.userId = '';
  copy.userName = '';
  copy.children = [];
  copy.userList = [];
  levelList.value.push(copy);
}

// 删除行
function handleDeleteRow(index: number) {
  levelList.value.splice(index, 1);
}

// 提交
async function handleSubmit(index: number) {
  try {
    const data = levelList.value[index];
    const res = await fetchSaveLevel(data);
    if (res.code === 0) {
      message.success('保存成功');
      loadLevelData();
    } else {
      message.error(res.msg || '保存失败');
    }
  } catch {
    message.error('保存失败');
  }
}

// 生命周期
onMounted(() => {
  loadLevelData();
});
</script>

<style scoped lang="scss">
.level-container {
  padding: 16px 0;
}

.level-row {
  padding: 16px;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  margin-bottom: 16px;
}

.user-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}

.user-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  position: relative;

  &:hover {
    border-color: #18a058;
  }

  .user-name {
    font-size: 12px;
    color: #666;
    max-width: 60px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .n-button {
    position: absolute;
    top: -8px;
    right: -8px;
    opacity: 0;
    transition: opacity 0.3s;
  }

  &:hover .n-button {
    opacity: 1;
  }
}
</style>
