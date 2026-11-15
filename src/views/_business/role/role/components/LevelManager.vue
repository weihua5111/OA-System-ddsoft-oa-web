<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { NAvatar, NButton, NCard, NForm, NFormItem, NGi, NGrid, NIcon, NSpace, useMessage } from 'naive-ui';
import { AddOutline, CopyOutline, TrashOutline } from '@vicons/ionicons5';
// 20261015 迁移：旧版全局 UserSelectorModal 已删除，统一改用 design 版 UserSelector。
// 差异：design 版通过 ref.show() 命令式打开（无 visible 双向绑定）；无 single prop，limit=1 即内部强制单选。
import UserSelector from '@/views/design/components/UserSelector/index.vue';
// 模板里用到了 $t（aria-label），但本项目的全局属性未做 TS 增强，
// 模板解析会先查 setup 绑定 → 报 TS2339，故显式导入（与其它页面一致）。
import { $t } from '@/locales';
import { type LevelRow, type LevelUser, createEmptyRow, loadLevels, saveLevels } from './levelStorage';

const props = withDefaults(
  defineProps<{
    /** 1=上级 2=下级 3=同级 */
    levelType: number;
    /** 主用户表单标签 */
    mainLabel?: string;
    /** 关联用户表单标签 */
    relLabel: string;
    /** 添加关联用户按钮文案 */
    relAddLabel: string;
  }>(),
  {
    mainLabel: '选择用户'
  }
);

defineOptions({ name: 'LevelManager' });

const message = useMessage();

const levelList = ref<LevelRow[]>([]);
// 20261015 design 版选择器为命令式 API：ref.show(users?) 打开，无需 visible 状态
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const currentIndex = ref(0);
const currentType = ref<'user' | 'child'>('user');

const defaultAvatar = '/image/touxiang.svg';

// 加载本地缓存数据
async function loadLevelData() {
  const res = await loadLevels(props.levelType);
  if (res.code === 0 && res.data.length > 0) {
    levelList.value = res.data;
  } else {
    levelList.value = [createEmptyRow(props.levelType)];
  }
}

function getAvatarUrl(photo?: string): string {
  if (!photo) return '';
  if (photo.startsWith('http')) return photo;
  if (photo.startsWith('/api/')) return photo.replace('/api', '');
  return photo;
}

// 新增一行
function handleAddRow() {
  levelList.value.push(createEmptyRow(props.levelType));
}

// 打开用户选择器
function handleAddUser(type: 'user' | 'child', index: number) {
  currentIndex.value = index;
  currentType.value = type;
  userSelectorRef.value?.show();
}

// 选择确认：将共享选择器的 UserItem 映射为本地 LevelUser
function handleUserSelected(users: { id: number | string; name: string; photo?: string }[]) {
  const picked: LevelUser[] = users.map(u => ({ id: u.id, name: u.name, photo: u.photo }));
  if (currentType.value === 'user') {
    levelList.value[currentIndex.value].userList = picked.slice(0, 1);
    if (picked.length > 0) {
      levelList.value[currentIndex.value].userId = picked[0].id;
      levelList.value[currentIndex.value].userName = picked[0].name;
      levelList.value[currentIndex.value].photo = picked[0].photo;
    }
  } else {
    levelList.value[currentIndex.value].children = picked;
  }
}

// 移除主用户
function handleRemoveUser(index: number, user: LevelUser) {
  levelList.value[index].userList = levelList.value[index].userList.filter(u => u.id !== user.id);
  if (levelList.value[index].userList.length === 0) {
    levelList.value[index].userId = '';
    levelList.value[index].userName = '';
    levelList.value[index].photo = '';
  }
}

// 移除关联用户
function handleRemoveChild(index: number, user: LevelUser) {
  levelList.value[index].children = levelList.value[index].children.filter(u => u.id !== user.id);
}

// 复制一行
function handleCopyRow(index: number) {
  const src = levelList.value[index];
  const copy: LevelRow = JSON.parse(JSON.stringify(src));
  const fresh = createEmptyRow(props.levelType);
  copy.id = fresh.id;
  copy.userId = '';
  copy.userName = '';
  copy.photo = '';
  copy.children = [];
  copy.userList = [];
  levelList.value.push(copy);
}

// 删除一行（至少保留一行）
function handleDeleteRow(index: number) {
  if (levelList.value.length <= 1) {
    message.warning('至少保留一行');
    return;
  }
  levelList.value.splice(index, 1);
}

// 保存全部到本地缓存
async function handleSave() {
  const res = await saveLevels(props.levelType, levelList.value);
  if (res.code === 0) {
    message.success('保存成功');
  } else {
    message.error(res.msg || '保存失败');
  }
}

onMounted(loadLevelData);
</script>

<template>
  <div class="level-container">
    <NCard :bordered="false">
      <template #header-extra>
        <NSpace>
          <NButton dashed @click="handleAddRow">
            <template #icon>
              <NIcon aria-hidden="true"><AddOutline /></NIcon>
            </template>
            新增一行
          </NButton>
          <NButton type="primary" @click="handleSave">保存全部</NButton>
        </NSpace>
      </template>

      <NSpace vertical :size="16">
        <div v-for="(item, index) in levelList" :key="item.id" class="level-row">
          <NGrid :cols="2" :x-gap="24">
            <NGi>
              <NFormItem :label="mainLabel">
                <div class="user-list">
                  <div v-for="user in item.userList" :key="user.id" class="user-item">
                    <NAvatar :src="getAvatarUrl(user.photo)" :fallback-src="defaultAvatar" round :size="48" />
                    <span class="user-name">{{ user.name }}</span>
                    <NButton
                      quaternary
                      circle
                      size="small"
                      :aria-label="$t('common.ariaLabel.close')"
                      @click="handleRemoveUser(index, user)"
                    >
                      <template #icon>
                        <Icon icon="ion:-close" aria-hidden="true" />
                      </template>
                    </NButton>
                  </div>
                  <NButton
                    quaternary
                    dashed
                    :aria-label="$t('common.ariaLabel.add')"
                    @click="handleAddUser('user', index)"
                  >
                    <template #icon>
                      <Icon icon="ion:-add" aria-hidden="true" />
                    </template>
                    添加用户
                  </NButton>
                </div>
              </NFormItem>
              <NFormItem :label="relLabel">
                <div class="user-list">
                  <div v-for="user in item.children" :key="user.id" class="user-item">
                    <NAvatar :src="getAvatarUrl(user.photo)" :fallback-src="defaultAvatar" round :size="48" />
                    <span class="user-name">{{ user.name }}</span>
                    <NButton
                      quaternary
                      circle
                      size="small"
                      :aria-label="$t('common.ariaLabel.close')"
                      @click="handleRemoveChild(index, user)"
                    >
                      <template #icon>
                        <Icon icon="ion:-close" aria-hidden="true" />
                      </template>
                    </NButton>
                  </div>
                  <NButton
                    quaternary
                    dashed
                    :aria-label="$t('common.ariaLabel.add')"
                    @click="handleAddUser('child', index)"
                  >
                    <template #icon>
                      <Icon icon="ion:-add" aria-hidden="true" />
                    </template>
                    {{ relAddLabel }}
                  </NButton>
                </div>
              </NFormItem>
            </NGi>
            <NGi>
              <NSpace vertical align="end" style="height: 100%">
                <NButton quaternary @click="handleCopyRow(index)">
                  <template #icon>
                    <NIcon aria-hidden="true"><CopyOutline /></NIcon>
                  </template>
                  复制
                </NButton>
                <NButton type="error" quaternary @click="handleDeleteRow(index)">
                  <template #icon>
                    <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                  </template>
                  删除
                </NButton>
                <NButton type="primary" @click="handleSave">保存</NButton>
              </NSpace>
            </NGi>
          </NGrid>
        </div>
      </NSpace>
    </NCard>

    <!-- 用户选择器（design 版）：主用户 limit=1 即单选，关联用户 limit=0 不限数量 -->
    <UserSelector ref="userSelectorRef" :limit="currentType === 'user' ? 1 : 0" @confirm="handleUserSelected" />
  </div>
</template>

<style scoped lang="scss">
.level-container {
  padding: 16px 0;
}

.level-row {
  padding: 16px;
  border: 1px solid var(--line-color);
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
  border: 1px solid var(--line-color);
  border-radius: 8px;
  position: relative;

  &:hover {
    border-color: #18a058;
  }

  .user-name {
    font-size: 12px;
    color: var(--text-2);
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
