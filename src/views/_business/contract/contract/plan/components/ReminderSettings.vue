<script setup lang="ts">
/**
 * 提醒设置组件
 *
 * 提供合同提醒的配置功能
 */
import { computed, ref } from 'vue';
import {
  NButton,
  NCard,
  NDivider,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInputNumber,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  useMessage
} from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import { AlertOutline, CheckmarkCircleOutline } from '@vicons/ionicons5';
import type { ContractDetail } from '../../types';
import { saveContract } from '../../api';

interface Props {
  /** 合同数据 */
  contract?: ContractDetail | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update'): void;
}>();

const message = useMessage();

/** 保存状态 */
const saving = ref(false);

/** 提醒设置数据 */
const reminderSettings = ref({
  reminder: props.contract?.reminder || '0',
  beforeDay: props.contract?.beforeDay || 7,
  beforeCautionMember: props.contract?.beforeCautionMember || '1',
  beforeNum: props.contract?.beforeNum || '1',
  out: props.contract?.out || '0',
  outCautionMember: props.contract?.outCautionMember || '1',
  outNum: props.contract?.outNum || '2',
  quality: props.contract?.quality || '0',
  qualityCount: props.contract?.qualityCount || 0,
  qualityUnit: props.contract?.qualityUnit || '1',
  qualityStartDate: props.contract?.qualityStartDate || '',
  qualityNum: props.contract?.qualityNum || 7,
  qualityMember: props.contract?.qualityMember || '1'
});

/** 是否启用提醒 */
const reminderEnabled = computed({
  get: () => reminderSettings.value.reminder === '1',
  set: val => {
    reminderSettings.value.reminder = val ? '1' : '0';
  }
});

/** 提醒频次选项 */
const remindNumOptions = [
  { label: '仅一次', value: '1' },
  { label: '每天一次', value: '2' },
  { label: '每周一次', value: '3' },
  { label: '每月两次', value: '4' },
  { label: '每月一次', value: '5' }
];

/** 提醒人员选项 */
const memberOptions = [
  { label: '参与人', value: '1' },
  { label: '负责人', value: '2' },
  { label: '责任人', value: '3' }
];

/** 质保单位选项 */
const qualityUnitOptions = [
  { label: '年', value: '1' },
  { label: '月', value: '2' }
];

/** 保存设置 */
async function handleSave() {
  if (!props.contract?.id) {
    message.warning('缺少合同ID');
    return;
  }

  saving.value = true;

  try {
    const res = await saveContract({
      id: props.contract.id,
      ...reminderSettings.value
    });

    if (res?.code === '0' || res?.code === 0) {
      message.success('保存成功');
      emit('update');
    } else {
      message.error(res.message || '保存失败');
    }
  } catch (error) {
    console.error('保存失败:', error);
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}

/** 重置设置 */
function handleReset() {
  reminderSettings.value = {
    reminder: '0',
    beforeDay: 7,
    beforeCautionMember: '1',
    beforeNum: '1',
    out: '0',
    outCautionMember: '1',
    outNum: '2',
    quality: '0',
    qualityCount: 0,
    qualityUnit: '1',
    qualityStartDate: '',
    qualityNum: 7,
    qualityMember: '1'
  };
  message.info('已重置为默认值');
}
</script>

<template>
  <div class="reminder-settings">
    <NCard :bordered="false" title="提醒设置" size="small">
      <!-- 主开关 -->
      <div class="main-switch">
        <div class="switch-item">
          <span class="switch-label">启用提醒</span>
          <NSwitch v-model:value="reminderEnabled" />
        </div>
      </div>

      <template v-if="reminderEnabled">
        <NDivider />

        <!-- 到期前提醒 -->
        <div class="setting-section">
          <div class="section-header">
            <NIcon :component="AlertOutline" :size="20" aria-hidden="true" />
            <span>到期前提醒</span>
          </div>

          <NGrid :cols="3" :x-gap="16" :y-gap="12">
            <NGi>
              <div class="setting-item">
                <div class="item-label">提前天数</div>
                <NInputNumber
                  v-model:value="reminderSettings.beforeDay"
                  :min="1"
                  :max="365"
                  size="small"
                  style="width: 100%"
                />
                <span class="item-suffix">天</span>
              </div>
            </NGi>
            <NGi>
              <div class="setting-item">
                <div class="item-label">提醒人员</div>
                <NSelect
                  v-model:value="reminderSettings.beforeCautionMember"
                  :options="memberOptions"
                  size="small"
                  style="width: 100%"
                />
              </div>
            </NGi>
            <NGi>
              <div class="setting-item">
                <div class="item-label">提醒频次</div>
                <NSelect
                  v-model:value="reminderSettings.beforeNum"
                  :options="remindNumOptions"
                  size="small"
                  style="width: 100%"
                />
              </div>
            </NGi>
          </NGrid>
        </div>

        <NDivider />

        <!-- 超期提醒 -->
        <div class="setting-section">
          <div class="section-header">
            <NIcon :component="AlertOutline" :size="20" aria-hidden="true" />
            <span>超期提醒</span>
            <NSwitch v-model:value="reminderSettings.out" size="small" />
          </div>

          <template v-if="reminderSettings.out === '1'">
            <NGrid :cols="2" :x-gap="16" :y-gap="12" style="margin-top: 12px">
              <NGi>
                <div class="setting-item">
                  <div class="item-label">超期提醒人员</div>
                  <NSelect
                    v-model:value="reminderSettings.outCautionMember"
                    :options="memberOptions"
                    size="small"
                    style="width: 100%"
                  />
                </div>
              </NGi>
              <NGi>
                <div class="setting-item">
                  <div class="item-label">提醒频次</div>
                  <NSelect
                    v-model:value="reminderSettings.outNum"
                    :options="remindNumOptions"
                    size="small"
                    style="width: 100%"
                  />
                </div>
              </NGi>
            </NGrid>
          </template>
        </div>

        <NDivider />

        <!-- 质保提醒 -->
        <div class="setting-section">
          <div class="section-header">
            <NIcon :component="AlertOutline" :size="20" aria-hidden="true" />
            <span>质保提醒</span>
            <NSwitch v-model:value="reminderSettings.quality" size="small" />
          </div>

          <template v-if="reminderSettings.quality === '1'">
            <NGrid :cols="2" :x-gap="16" :y-gap="12" style="margin-top: 12px">
              <NGi>
                <div class="setting-item">
                  <div class="item-label">质保期限</div>
                  <NSpace>
                    <NInputNumber
                      v-model:value="reminderSettings.qualityCount"
                      :min="0"
                      size="small"
                      style="width: 80px"
                    />
                    <NSelect
                      v-model:value="reminderSettings.qualityUnit"
                      :options="qualityUnitOptions"
                      size="small"
                      style="width: 80px"
                    />
                  </NSpace>
                </div>
              </NGi>
              <NGi>
                <div class="setting-item">
                  <div class="item-label">提前提醒</div>
                  <NSpace>
                    <span>提前</span>
                    <NInputNumber
                      v-model:value="reminderSettings.qualityNum"
                      :min="1"
                      :max="365"
                      size="small"
                      style="width: 80px"
                    />
                    <span>天</span>
                  </NSpace>
                </div>
              </NGi>
              <NGi>
                <div class="setting-item">
                  <div class="item-label">提醒人员</div>
                  <NSelect
                    v-model:value="reminderSettings.qualityMember"
                    :options="memberOptions"
                    size="small"
                    style="width: 100%"
                  />
                </div>
              </NGi>
            </NGrid>
          </template>
        </div>

        <NDivider />

        <!-- 操作按钮 -->
        <div class="action-bar">
          <NButton @click="handleReset">重置</NButton>
          <NButton type="primary" :loading="saving" @click="handleSave">
            <template #icon>
              <NIcon :component="CheckmarkCircleOutline" aria-hidden="true" />
            </template>
            保存设置
          </NButton>
        </div>
      </template>
    </NCard>
  </div>
</template>

<style scoped>
.reminder-settings {
  padding: 8px 0;
}

.main-switch {
  padding: 8px 0;
}

.switch-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  background: #f9f9f9;
  border-radius: 8px;
}

.switch-label {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-1);
}

.setting-section {
  padding: 8px 0;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.setting-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.item-label {
  font-size: 13px;
  color: var(--text-2);
}

.item-suffix {
  font-size: 12px;
  color: var(--text-3);
}

.action-bar {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 8px;
}
</style>
