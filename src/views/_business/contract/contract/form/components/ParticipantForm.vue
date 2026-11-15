<script setup lang="ts">
/**
 * 参与方表单组件
 *
 * 提供合同负责人、成员和抄送人的选择管理
 */
import { computed, ref } from 'vue';
import { NAvatar, NButton, NCard, NGi, NGrid, NIcon, NPopconfirm, NText } from 'naive-ui';
// 2026-11-04 chenweihua：选择/删除按钮图标未引入导致 NIcon 渲染为空 <i>，SVG 不显示
import { AddOutline, TrashOutline } from '@vicons/ionicons5';
import { useAuthStore } from '@/store/modules/auth';
// 2026-11-04 chenweihua：photo 为空的用户按性别取项目统一默认头像，避免出现空白圆形
import { getDefaultAvatarBySex } from '@/utils/avatar';
// 2026-11-04 chenweihua：人员选择改用项目标准组件 UserSelector（文档中 UserSelectorModal 已于 20261015 移除）
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import type { ContractFormData } from '../../types';

/** UserSelector confirm 回调项（组件内部 UserItem 未导出，按所需字段声明最小结构类型；sex 用于默认头像兜底） */
interface SelectedUser {
  id: string | number;
  name: string;
  photo?: string;
  sex?: string | number;
}

interface Props {
  /** 表单数据 */
  modelValue: ContractFormData;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: ContractFormData): void;
}>();

const authStore = useAuthStore();

/** 负责人列表 */
const principalList = computed({
  get: () => props.modelValue.principalList || [],
  set: val => {
    emit('update:modelValue', {
      ...props.modelValue,
      principalList: val
    });
  }
});

/** 成员列表 */
const contractMember = computed({
  get: () => props.modelValue.contractMember || [],
  set: val => {
    emit('update:modelValue', {
      ...props.modelValue,
      contractMember: val
    });
  }
});

/** 抄送成员列表 */
const ccPersonnel = computed({
  get: () => props.modelValue.cCpersonnel || [],
  set: val => {
    emit('update:modelValue', {
      ...props.modelValue,
      cCpersonnel: val
    });
  }
});

/** 当前选择类型 */
const currentSelectType = ref<'principal' | 'member' | 'cc'>('principal');

/** 人员选择器组件实例（2026-11-04 chenweihua：通过 ref.show 打开、@confirm 回填） */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/** 负责人限选 1 人，成员/抄送不限数量（limit=0 表示不限） */
const selectorLimit = computed(() => (currentSelectType.value === 'principal' ? 1 : 0));

/** 打开人员选择器，并回显当前已选人员 */
function openUserSelector(type: 'principal' | 'member' | 'cc') {
  currentSelectType.value = type;

  let current: Array<{ id: string | number; name: string; photo?: string }> = [];
  if (type === 'principal') {
    current = principalList.value;
  } else if (type === 'member') {
    current = contractMember.value;
  } else {
    current = ccPersonnel.value;
  }

  userSelectorRef.value?.show(current.map(u => ({ id: String(u.id), name: u.name, photo: u.photo || '' })));
}

/** 人员选择确认：负责人取第一位，成员/抄送整体覆盖 */
function handleUserConfirm(users: SelectedUser[]) {
  // 2026-11-04 chenweihua：后端 photo 常为空，确认时即按性别落默认头像 URL，避免列表渲染空白圆
  const members = users.map(u => ({ id: u.id, name: u.name, photo: u.photo || getDefaultAvatarBySex(u) }));

  if (currentSelectType.value === 'principal') {
    principalList.value = members.slice(0, 1);
  } else if (currentSelectType.value === 'member') {
    contractMember.value = members;
  } else {
    ccPersonnel.value = members;
  }
}

/**
 * 获取头像URL
 *
 * 2026-11-04 chenweihua：统一项目头像约定——
 * photo 为空回退性别默认图；已是完整 URL（http/data/打包资源 /src//assets/）直接用；
 * 服务端相对路径需拼 /api 前缀（此前未拼导致图片 404 显示空白）。
 */
function getAvatarUrl(photo?: string): string {
  if (!photo) return getDefaultAvatarBySex({});
  if (/^(https?:|data:|\/src\/|\/assets\/)/.test(photo)) return photo;
  return `/api${photo}`;
}

/** 删除负责人 */
function handleDeletePrincipal(index: number) {
  const list = [...principalList.value];
  list.splice(index, 1);
  principalList.value = list;
}

/** 删除成员 */
function handleDeleteMember(index: number) {
  const list = [...contractMember.value];
  list.splice(index, 1);
  contractMember.value = list;
}

/** 删除抄送人 */
function handleDeleteCC(index: number) {
  const list = [...ccPersonnel.value];
  list.splice(index, 1);
  ccPersonnel.value = list;
}
</script>

<template>
  <div class="participant-form">
    <NGrid :cols="3" :x-gap="16" :y-gap="16">
      <!-- 负责人 -->
      <NGi>
        <NCard title="合同负责人" :bordered="false" size="small">
          <template #header-extra>
            <NButton size="tiny" type="primary" @click="openUserSelector('principal')">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              选择
            </NButton>
          </template>

          <div class="user-list">
            <div v-if="principalList.length === 0" class="empty-placeholder">
              <NText depth="3">暂无负责人</NText>
            </div>

            <div v-for="(user, index) in principalList" :key="user.id" class="user-item">
              <NAvatar :size="40" round :src="getAvatarUrl(user.photo)" />
              <div class="user-info">
                <div class="user-name">{{ user.name }}</div>
              </div>
              <NPopconfirm @positive-click="handleDeletePrincipal(index)">
                <template #trigger>
                  <NButton class="user-del-btn" size="tiny" text type="error">
                    <template #icon>
                      <NIcon :component="TrashOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </template>
                确定移除该负责人？
              </NPopconfirm>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 合同成员 -->
      <NGi>
        <NCard title="合同成员" :bordered="false" size="small">
          <template #header-extra>
            <NButton size="tiny" type="primary" @click="openUserSelector('member')">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              添加
            </NButton>
          </template>

          <div class="user-list">
            <div v-if="contractMember.length === 0" class="empty-placeholder">
              <NText depth="3">暂无成员</NText>
            </div>

            <div v-for="(user, index) in contractMember" :key="user.id" class="user-item">
              <NAvatar :size="40" round :src="getAvatarUrl(user.photo)" />
              <div class="user-info">
                <div class="user-name">{{ user.name }}</div>
              </div>
              <NPopconfirm @positive-click="handleDeleteMember(index)">
                <template #trigger>
                  <NButton class="user-del-btn" size="tiny" text type="error">
                    <template #icon>
                      <NIcon :component="TrashOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </template>
                确定移除该成员？
              </NPopconfirm>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 抄送成员 -->
      <NGi>
        <NCard title="抄送成员" :bordered="false" size="small">
          <template #header-extra>
            <NButton size="tiny" type="primary" @click="openUserSelector('cc')">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              添加
            </NButton>
          </template>

          <div class="user-list">
            <div v-if="ccPersonnel.length === 0" class="empty-placeholder">
              <NText depth="3">暂无抄送人</NText>
            </div>

            <div v-for="(user, index) in ccPersonnel" :key="user.id" class="user-item">
              <NAvatar :size="40" round :src="getAvatarUrl(user.photo)" />
              <div class="user-info">
                <div class="user-name">{{ user.name }}</div>
              </div>
              <NPopconfirm @positive-click="handleDeleteCC(index)">
                <template #trigger>
                  <NButton class="user-del-btn" size="tiny" text type="error">
                    <template #icon>
                      <NIcon :component="TrashOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </template>
                确定移除该抄送人？
              </NPopconfirm>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 人员选择器（2026-11-04 chenweihua：项目标准组件，z-index 高于全屏合同弹窗保证叠放正确） -->
    <UserSelector ref="userSelectorRef" :limit="selectorLimit" :z-index="2000" @confirm="handleUserConfirm" />
  </div>
</template>

<style scoped>
/* 2026-11-04 chenweihua：区块改为卡片布局后留白由卡片负责，去掉组件自身上下内边距 */
.participant-form {
  padding: 0;
}

.user-list {
  min-height: 100px;
}

.empty-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 0;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line-color);
}

.user-item:last-child {
  border-bottom: none;
}

/* 2026-11-04 chenweihua：不再让姓名容器撑满剩余宽度，删除按钮紧跟名字而非贴到行尾 */
.user-info {
  min-width: 0;
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

/*
  2026-11-04 chenweihua：删除按钮默认隐藏，鼠标移入人员行才显示；
  用 opacity 而非 display，保留按钮占位，避免 hover 时姓名左右跳动
*/
.user-del-btn {
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}

.user-item:hover .user-del-btn {
  opacity: 1;
  pointer-events: auto;
}
</style>
