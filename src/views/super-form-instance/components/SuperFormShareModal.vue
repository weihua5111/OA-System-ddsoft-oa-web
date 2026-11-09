<script setup lang="ts">
/**
 * 20261108-chenweihua：超级表单实例的「分享」弹框
 * <p>
 * 打开时拉一次已分享人员；「添加人员」走设计器版 UserSelector（命令式 ref.show()，
 * limit=0 为多选），选中后一次性提交；「取消分享」逐人删除。
 */
import { nextTick, ref, watch } from 'vue';
import { NAvatar, NButton, NEmpty, NModal, NSpace, NSpin, useMessage } from 'naive-ui';
import { createSuperFormShares, deleteSuperFormShare, fetchSuperFormShares } from '@/service/api/superFormCollab';
import type { SuperFormShare } from '@/service/api/superFormCollab';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

const props = defineProps<{
  /** 弹框显隐 */
  show: boolean;
  /** 实例 ID */
  instanceId: string;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
}>();

defineOptions({ name: 'SuperFormShareModal' });

/** UserSelector 选中的人员结构（UserSelector 未导出该类型，这里按其契约本地声明） */
interface UserItem {
  id: string | number;
  name: string;
  photo?: string;
  dept?: string;
}

const message = useMessage();

/**
 * 20261108-chenweihua：弹框宽度写在脚本里再绑定。
 * <p>
 * NModal 会 teleport 到 body，scoped 样式打不进去，只能靠 style prop；
 * 写成脚本常量是为了不在模板里留静态内联样式。
 */
const modalStyle = { width: '520px' };

const loading = ref(false);
const saving = ref(false);
const shares = ref<SuperFormShare[]>([]);

async function loadShares() {
  if (!props.instanceId) return;
  loading.value = true;
  try {
    const { data, error } = await fetchSuperFormShares(props.instanceId);
    if (error) {
      message.error(error.message || '分享列表加载失败');
      return;
    }
    shares.value = data ?? [];
  } catch {
    // 业务失败会被请求封装 re-throw，落到这里
    message.error('分享列表加载失败');
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.show,
  async value => {
    if (!value) return;
    await loadShares();
    // 20261109-chenweihua：历史没有分享过 → 不弹这个空弹框，直接弹人员选择器。
    // 有分享记录时才展示「已有分享记录 + 下方分享按钮」的弹框。
    if (!shares.value.length) {
      emit('update:show', false);
      await nextTick();
      openSelector();
    }
  }
);

function handleUpdateShow(value: boolean) {
  emit('update:show', value);
}

/* ===================== 添加人员 ===================== */

const selectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

function openSelector() {
  selectorRef.value?.show();
}

async function onUserConfirm(users: UserItem[]) {
  if (!users?.length) return;
  saving.value = true;
  try {
    const { error } = await createSuperFormShares(
      props.instanceId,
      users.map(item => String(item.id))
    );
    if (error) {
      message.error(error.message || '分享失败');
      return;
    }
    message.success('分享成功');
    await loadShares();
  } catch {
    message.error('分享失败');
  } finally {
    saving.value = false;
  }
}

/* ===================== 取消分享 ===================== */

async function handleRemove(row: SuperFormShare) {
  saving.value = true;
  try {
    const { error } = await deleteSuperFormShare(props.instanceId, row.userId);
    if (error) {
      message.error(error.message || '取消分享失败');
      return;
    }
    message.success('已取消分享');
    await loadShares();
  } catch {
    message.error('取消分享失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="super-form-share-modal">
    <NModal
      preset="card"
      title="分享"
      :show="show"
      :style="modalStyle"
      :bordered="false"
      @update:show="handleUpdateShow"
    >
      <NSpin :show="loading">
        <div class="share-modal__body">
          <NSpace v-if="shares.length" vertical :size="8">
            <div v-for="item in shares" :key="item.userId" class="share-modal__item">
              <NAvatar round size="small">{{ item.userName?.slice(0, 1) }}</NAvatar>
              <div class="share-modal__meta">
                <span class="share-modal__name">{{ item.userName }}</span>
                <span class="share-modal__extra">由 {{ item.sharedByName }} 分享于 {{ item.createTime }}</span>
              </div>
              <NButton text type="error" size="small" :disabled="saving" @click="handleRemove(item)">取消分享</NButton>
            </div>
          </NSpace>
          <NEmpty v-else-if="!loading" description="还没有分享给任何人" size="small" />
        </div>
      </NSpin>

      <template #footer>
        <NSpace justify="end">
          <NButton type="primary" :loading="saving" @click="openSelector">添加人员</NButton>
        </NSpace>
      </template>
    </NModal>

    <!--
 20261109-chenweihua：选择器必须放在 NModal 外面。
         NModal 关闭时默认不渲染内容（display-directive='if'），
         放在里面的话「没有分享记录 → 直接弹选择器」这条路根本拿不到 ref。 
-->
    <!-- 20261108-chenweihua：选择器弹在弹框之上，需要更高的 z-index，否则会被本弹框盖住 -->
    <UserSelector ref="selectorRef" :limit="0" :z-index="3000" @confirm="onUserConfirm" />
  </div>
</template>

<style scoped>
.share-modal__body {
  min-height: 120px;
  max-height: 420px;
  overflow: auto;
}
.share-modal__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line-color);
}
.share-modal__meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.share-modal__name {
  font-size: 14px;
  color: rgb(var(--primary-color, 0 122 255));
}
.share-modal__extra {
  font-size: 12px;
  opacity: 0.65;
}
</style>
