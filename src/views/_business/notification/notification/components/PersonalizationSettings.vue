<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useLoading } from '@sa/hooks';
import {
  type SysNoticeOptions,
  batchSaveNoticeOptions,
  fetchNoticeOptionsList
} from '@/service/api/system/notice-options';
import { $t } from '@/locales';

const props = defineProps<Props>();

const emit = defineEmits<Emits>();

defineOptions({
  name: 'PersonalizationSettings'
});

interface Props {
  visible: boolean;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'saved'): void;
}

/** 设置列表 */
const settingsList = ref<SysNoticeOptions[]>([]);

/** 是否加载中 */
const { loading, startLoading, endLoading } = useLoading();

/** 弹窗可见性 */
const showModal = ref(false);

/** 当前编辑的设置项索引 */
const editingIndex = ref<number | null>(null);

/**
 * 预设排序列表
 * 20261202-chenweihua：icon 值要与 SvgIcon 的解析逻辑对齐：
 *   - 裸名（bell/workflow/copy）本地 SVG 有或 vite-plugin-svg-icons 打包时有 → 自动命中本地雪碧图
 *   - Iconify 标准名（冒号分隔） → 走 @iconify/vue 渲染
 * 之前全部用 local-icon="xxx"：
 *   - workflow 在 menu/ 子目录，local-icon 直接返回原名叫 icon-local-workflow，但实际是 icon-local-menu-workflow → 找不到
 *   - calendar/task/to-top/arrow-up/arrow-down/to-bottom/info/delete 本地压根没有 SVG → 找不到
 */
const presetOrders = [
  { label: '系统消息', value: '9999', icon: 'bell' }, // 本地 bell.svg
  { label: '流程消息', value: '01', icon: 'workflow' }, // 本地 menu/workflow.svg，裸名自动命中 menu-workflow
  { label: '会议消息', value: '02', icon: 'mdi:calendar-outline' },
  { label: '任务消息', value: '03', icon: 'mdi:format-list-checks' },
  { label: '抄送消息', value: '204', icon: 'copy' } // 本地 copy.svg
];

/** 可用的模块选项 */
const availableModules = computed(() => {
  return presetOrders.filter(preset => !settingsList.value.some(s => s.optionKey === preset.value));
});

/** 添加新模块 */
function handleAddModule(module: { label: string; value: string }) {
  const newItem: SysNoticeOptions = {
    optionKey: module.value,
    optionLabel: module.label,
    orderNum: settingsList.value.length + 1,
    status: 1,
    optionType: '1'
  };
  settingsList.value.push(newItem);
}

/** 弹窗显示状态变化 */
watch(
  () => props.visible,
  val => {
    showModal.value = val;
    if (val) {
      loadSettings();
    }
  }
);

watch(showModal, val => {
  emit('update:visible', val);
});

/** 加载设置 */
async function loadSettings() {
  startLoading();

  try {
    const optionsRes = await fetchNoticeOptionsList({ optionType: '1' });
    const optionsData = Array.isArray(optionsRes?.data) ? optionsRes.data : [];

    settingsList.value =
      optionsData.length > 0
        ? optionsData.sort((a, b) => Number(a.orderNum || 0) - Number(b.orderNum || 0))
        : presetOrders.map((preset, index) => ({
            optionKey: preset.value,
            optionLabel: preset.label,
            orderNum: index + 1,
            status: 1,
            optionType: '1'
          }));
  } catch {
    settingsList.value = presetOrders.map((preset, index) => ({
      optionKey: preset.value,
      optionLabel: preset.label,
      orderNum: index + 1,
      status: 1,
      optionType: '1'
    }));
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
    window.$message?.success($t('common.saveSuccess'));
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
  }
}

/** 下移 */
function moveDown(index: number) {
  if (index < settingsList.value.length - 1) {
    const temp = settingsList.value[index];
    settingsList.value[index] = settingsList.value[index + 1];
    settingsList.value[index + 1] = temp;
  }
}

/** 置顶 */
function moveToTop(index: number) {
  if (index > 0) {
    const item = settingsList.value.splice(index, 1)[0];
    settingsList.value.unshift(item);
  }
}

/** 置底 */
function moveToBottom(index: number) {
  if (index < settingsList.value.length - 1) {
    const item = settingsList.value.splice(index, 1)[0];
    settingsList.value.push(item);
  }
}

/** 删除模块 */
function removeModule(index: number) {
  settingsList.value.splice(index, 1);
}

/** 关闭弹窗 */
function handleClose() {
  showModal.value = false;
}

/** 获取模块图标 */
function getModuleIcon(code: string): string {
  const preset = presetOrders.find(p => p.value === code);
  return preset?.icon || 'mdi:cube-outline';
}
</script>

<template>
  <NModal
    v-model:show="showModal"
    preset="card"
    :title="$t('page.notification.personalizationSettings')"
    class="personalization-settings-modal"
    :style="{ width: '600px' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
  >
    <NSpin :show="loading">
      <div class="settings-container">
        <!-- 说明文字 -->
        <div class="settings-tip">
          <NIcon size="16" color="var(--primary-color)" aria-hidden="true">
            <SvgIcon icon="mdi:information-outline" />
          </NIcon>
          <span>{{ $t('page.notification.settingsTip') }}</span>
        </div>

        <!-- 设置列表 -->
        <div class="settings-list">
          <div v-if="settingsList.length === 0" class="empty-settings">
            <NEmpty :description="$t('page.notification.noSettings')" />
          </div>

          <div v-for="(item, index) in settingsList" :key="item.optionKey" class="settings-item">
            <div class="item-left">
              <div class="item-icon">
                <SvgIcon :icon="getModuleIcon(item.optionKey || '')" />
              </div>
              <div class="item-info">
                <NSwitch :value="Number(item.status) === 1" size="small" @update:value="toggleStatus(index)" />
                <span class="item-name" :class="{ disabled: Number(item.status) !== 1 }">
                  {{ item.optionLabel }}
                </span>
              </div>
            </div>
            <div class="item-right">
              <NTooltip>
                <template #trigger>
                  <NButton quaternary circle size="tiny" :disabled="index === 0" @click="moveToTop(index)">
                    <template #icon>
                      <SvgIcon icon="mdi:chevron-double-up" />
                    </template>
                  </NButton>
                </template>
                {{ $t('common.moveToTop') }}
              </NTooltip>
              <NTooltip>
                <template #trigger>
                  <NButton
                    quaternary
                    circle
                    size="tiny"
                    :disabled="index === 0"
                    :aria-label="$t('common.ariaLabel.collapse')"
                    @click="moveUp(index)"
                  >
                    <template #icon>
                      <SvgIcon icon="mdi:chevron-up" />
                    </template>
                  </NButton>
                </template>
                {{ $t('common.moveUp') }}
              </NTooltip>
              <NTooltip>
                <template #trigger>
                  <NButton
                    quaternary
                    circle
                    size="tiny"
                    :disabled="index === settingsList.length - 1"
                    :aria-label="$t('common.ariaLabel.expand')"
                    @click="moveDown(index)"
                  >
                    <template #icon>
                      <SvgIcon icon="mdi:chevron-down" />
                    </template>
                  </NButton>
                </template>
                {{ $t('common.moveDown') }}
              </NTooltip>
              <NTooltip>
                <template #trigger>
                  <NButton
                    quaternary
                    circle
                    size="tiny"
                    :disabled="index === settingsList.length - 1"
                    @click="moveToBottom(index)"
                  >
                    <template #icon>
                      <SvgIcon icon="mdi:chevron-double-down" />
                    </template>
                  </NButton>
                </template>
                {{ $t('common.moveToBottom') }}
              </NTooltip>
              <NTooltip>
                <template #trigger>
                  <NButton
                    quaternary
                    circle
                    size="tiny"
                    type="error"
                    :aria-label="$t('common.ariaLabel.delete')"
                    @click="removeModule(index)"
                  >
                    <template #icon>
                      <SvgIcon icon="mdi:delete-outline" />
                    </template>
                  </NButton>
                </template>
                {{ $t('common.remove') }}
              </NTooltip>
            </div>
          </div>
        </div>

        <!-- 添加模块 -->
        <div v-if="availableModules.length > 0" class="add-module">
          <div class="add-module-title">
            <span>{{ $t('page.notification.addModule') }}</span>
          </div>
          <div class="add-module-list">
            <NTag
              v-for="module in availableModules"
              :key="module.value"
              round
              clickable
              @click="handleAddModule(module)"
            >
              <template #icon>
                <SvgIcon :icon="module.icon" />
              </template>
              {{ module.label }}
            </NTag>
          </div>
        </div>
      </div>
    </NSpin>

    <template #footer>
      <div class="modal-footer">
        <NButton @click="handleClose">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" @click="handleSave">{{ $t('common.save') }}</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.personalization-settings-modal {
  :deep(.n-card-header) {
    padding: 12px 16px;
  }

  :deep(.n-card__content) {
    padding: 0;
  }
}

.settings-container {
  padding: 8px 16px 16px;

  .settings-tip {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px;
    margin-bottom: 16px;
    background-color: rgba(24, 144, 255, 0.08);
    border-radius: 8px;
    font-size: 13px;
    color: var(--text-color-2);
  }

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
      padding: 12px 16px;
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

        .item-icon {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          background-color: rgba(24, 144, 255, 0.1);
          display: flex;
          justify-content: center;
          align-items: center;
          font-size: 16px;
          color: var(--primary-color);
        }

        .item-info {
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
      }

      .item-right {
        display: flex;
        align-items: center;
        gap: 4px;
      }
    }
  }

  .add-module {
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px dashed var(--border-color);

    .add-module-title {
      font-size: 13px;
      color: var(--text-color-3);
      margin-bottom: 12px;
    }

    .add-module-list {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
  }
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
