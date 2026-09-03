<script setup lang="ts">
import { ref, watch } from 'vue';
import { useLoading } from '@sa/hooks';
import { fetchNoticeOptionsList, batchSaveNoticeOptions, type SysNoticeOptions } from '@/service/api/system/notice-options';

defineOptions({
  name: 'NotificationSettings'
});

interface Props {
  visible: boolean;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'saved'): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

/** 设置列表 */
const settingsList = ref<SysNoticeOptions[]>([]);

/** 是否加载中 */
const { loading, startLoading, endLoading } = useLoading();

/** 弹窗可见性 */
const showModal = ref(false);

watch(
  () => props.visible,
  (val) => {
    showModal.value = val;
    if (val) {
      loadSettings();
    }
  }
);

watch(showModal, (val) => {
  emit('update:visible', val);
});

/** 加载设置 */
async function loadSettings() {
  startLoading();

  try {
    const optionsRes = await fetchNoticeOptionsList({ optionType: '1' });
    const optionsData = Array.isArray(optionsRes?.data) ? optionsRes.data : [];

    settingsList.value = optionsData.length > 0
      ? optionsData.sort((a, b) => Number(a.orderNum || 0) - Number(b.orderNum || 0))
      : [];
  } catch {
    settingsList.value = [];
  }

  endLoading();
}

/** 保存设置 */
async function handleSave() {
  const data = settingsList.value.map((s, index) => ({
    ...s,
    orderNum: index + 1,
    optionType: '1' as const,
    status: Number(s.status ?? 1)
  }));

  try {
    await batchSaveNoticeOptions(data);
    showModal.value = false;
    emit('saved');
  } catch {
    // ignore
  }
}

/** 切换模块显示状态 */
function toggleStatus(index: number) {
  const item = settingsList.value[index];
  if (item) {
    item.status = Number(item.status) === 1 ? 0 : 1;
  }
}

/** 上移 */
function moveUp(index: number) {
  if (index > 0) {
    const temp = settingsList.value[index];
    settingsList.value[index] = settingsList.value[index - 1];
    settingsList.value[index - 1] = temp;
    settingsList.value.forEach((s, i) => {
      s.orderNum = i + 1;
    });
  }
}

/** 下移 */
function moveDown(index: number) {
  if (index < settingsList.value.length - 1) {
    const temp = settingsList.value[index];
    settingsList.value[index] = settingsList.value[index + 1];
    settingsList.value[index + 1] = temp;
    settingsList.value.forEach((s, i) => {
      s.orderNum = i + 1;
    });
  }
}

/** 关闭弹窗 */
function handleClose() {
  showModal.value = false;
}
</script>

<template>
  <NModal
    v-model:show="showModal"
    preset="dialog"
    title="消息通知设置"
    content="配置消息通知的显示顺序和开关"
    positive-text="保存"
    negative-text="取消"
    @positive-click="handleSave"
    @negative-click="handleClose"
  >
    <div class="settings-container">
      <NSpin :show="loading">
        <div class="settings-list">
          <div v-if="settingsList.length === 0" class="empty-settings">
            <NEmpty description="暂无设置项" />
          </div>
          
          <div
            v-for="(item, index) in settingsList"
            :key="item.optionKey"
            class="settings-item"
          >
            <div class="item-left">
              <NSwitch
                :value="Number(item.status) === 1"
                @update:value="toggleStatus(index)"
              />
              <span class="item-name" :class="{ disabled: Number(item.status) !== 1 }">
                {{ item.optionLabel }}
              </span>
            </div>
            <div class="item-right">
              <NButton
                quaternary
                circle
                size="tiny"
                :disabled="index === 0"
                @click="moveUp(index)"
               :aria-label="$t('common.ariaLabel.collapse')">
                <template #icon>
                  <SvgIcon local-icon="arrow-up" />
                </template>
              </NButton>
              <NButton
                quaternary
                circle
                size="tiny"
                :disabled="index === settingsList.length - 1"
                @click="moveDown(index)"
               :aria-label="$t('common.ariaLabel.expand')">
                <template #icon>
                  <SvgIcon local-icon="arrow-down" />
                </template>
              </NButton>
            </div>
          </div>
        </div>
      </NSpin>
    </div>
  </NModal>
</template>

<style scoped lang="scss">
.settings-container {
  min-height: 200px;
  padding: 8px 0;

  .settings-list {
    display: flex;
    flex-direction: column;
    gap: 8px;

    .empty-settings {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 150px;
    }

    .settings-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 12px;
      background-color: var(--hover-color);
      border-radius: 8px;
      transition: background-color 0.2s;

      &:hover {
        background-color: var(--active-color);
      }

      .item-left {
        display: flex;
        align-items: center;
        gap: 12px;

        .item-name {
          font-size: 14px;
          color: var(--text-color-1);

          &.disabled {
            color: var(--text-color-3);
          }
        }
      }

      .item-right {
        display: flex;
        align-items: center;
        gap: 4px;
      }
    }
  }
}
</style>
