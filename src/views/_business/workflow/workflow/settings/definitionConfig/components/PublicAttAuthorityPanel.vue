<script setup lang="ts">
/**
 * PublicAttAuthorityPanel - 公共附件权限配置面板组件
 *
 * 功能：
 * 1. 允许上传公共附件
 * 2. 附件上传权限（发起人/办理人/指定人员）
 * 3. 附件可见性权限
 * 4. 附件下载权限
 * 5. 附件删除权限
 *
 * 与j前端 ProcessDefSet.vue 中的公共附件权限设置 100%对齐
 */
import { defineOptions } from 'vue';
import { computed, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NSelect,
  NSwitch,
  useMessage
} from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import type { PublicAttAuthority } from '../types';

const props = withDefaults(defineProps<Props>(), {
  steps: () => []
});

const emit = defineEmits<{
  (e: 'update:publicAttAuthority', value: PublicAttAuthority): void;
}>();

defineOptions({ name: 'PublicAttAuthorityPanel' });

interface Props {
  /** 公共附件权限配置 */
  publicAttAuthority: PublicAttAuthority;
  /** 步骤列表 */
  steps?: Array<{ key: string; label: string }>;
}

const message = useMessage();

// ==================== 常量 ====================

/** 权限人员选项 */
const authorityOptions = [
  { label: '发起人', value: 'startUser' },
  { label: '当前办理人', value: 'currentHandler' },
  { label: '全部办理人', value: 'allHandler' },
  { label: '发起人和办理人', value: 'startAndHandler' }
];

/** 操作类型选项 */
const operationOptions = [
  { label: '上传', value: 'upload' },
  { label: '下载', value: 'download' },
  { label: '删除', value: 'delete' },
  { label: '预览', value: 'preview' }
];

// ==================== 计算属性 ====================

/** 是否显示指定步骤选择器 */
const showAssignStepSelector = computed(() => props.publicAttAuthority.assignStepAuthority);

// ==================== 方法 ====================

/** 更新配置 */
function updateConfig(key: keyof PublicAttAuthority, value: any) {
  emit('update:publicAttAuthority', {
    ...props.publicAttAuthority,
    [key]: value
  });
}

/** 切换布尔值 */
function toggleBoolean(key: keyof PublicAttAuthority) {
  if (typeof props.publicAttAuthority[key] === 'boolean') {
    updateConfig(key, !props.publicAttAuthority[key]);
  }
}

/** 更新指定步骤列表 */
function updateAssignStepList(values: string[]) {
  updateConfig('assignStepAuthorityList', values);
}

/** 打开用户选择器 */
function openUserSelector() {
  message.info('用户选择器功能开发中');
}

/** 选择可见步骤 */
function handleVisibleStepChange(values: string[]) {
  updateConfig('visibleStepList', values);
}

/** 选择权限步骤 */
function handleAuthorityStepChange(values: string[]) {
  updateConfig('assignStepAuthorityList', values);
}
</script>

<template>
  <div class="public-att-authority-panel">
    <NGrid :cols="2" :x-gap="24" :y-gap="16">
      <!-- 基本设置 -->
      <NGi>
        <NCard title="基本设置" size="small">
          <NForm label-placement="left" label-width="120">
            <NFormItem label="允许上传公共附件">
              <NSwitch :value="publicAttAuthority.enabled" @update:value="val => updateConfig('enabled', val)" />
            </NFormItem>
          </NForm>
        </NCard>
      </NGi>

      <!-- 附件上传权限 -->
      <NGi>
        <NCard title="附件上传权限" size="small">
          <NForm label-placement="left" label-width="100">
            <NFormItem label="允许上传人员">
              <NSelect
                :value="publicAttAuthority.uploadAuthority"
                :options="authorityOptions"
                placeholder="请选择允许上传人员"
                style="width: 200px"
                @update:value="val => updateConfig('uploadAuthority', val)"
              />
            </NFormItem>

            <NFormItem label="指定步骤办理人">
              <NSwitch
                :value="publicAttAuthority.assignStepAuthority"
                @update:value="val => updateConfig('assignStepAuthority', val)"
              />
            </NFormItem>

            <NFormItem v-if="showAssignStepSelector" label="选择步骤">
              <NSelect
                :value="publicAttAuthority.assignStepAuthorityList"
                multiple
                :options="steps"
                placeholder="请选择允许上传的步骤"
                style="width: 250px"
                @update:value="handleAuthorityStepChange"
              />
            </NFormItem>
          </NForm>
        </NCard>
      </NGi>

      <!-- 附件可见性权限 -->
      <NGi>
        <NCard title="附件可见性权限" size="small">
          <NForm label-placement="left" label-width="100">
            <NFormItem label="可见人员">
              <NSelect
                :value="publicAttAuthority.visibleAuthority"
                :options="authorityOptions"
                placeholder="请选择可见人员"
                style="width: 200px"
                @update:value="val => updateConfig('visibleAuthority', val)"
              />
            </NFormItem>

            <NFormItem label="指定步骤可见">
              <NSwitch
                :value="publicAttAuthority.assignStepVisible"
                @update:value="val => updateConfig('assignStepVisible', val)"
              />
            </NFormItem>

            <NFormItem v-if="publicAttAuthority.assignStepVisible" label="选择步骤">
              <NSelect
                :value="publicAttAuthority.visibleStepList"
                multiple
                :options="steps"
                placeholder="请选择可见的步骤"
                style="width: 250px"
                @update:value="handleVisibleStepChange"
              />
            </NFormItem>
          </NForm>
        </NCard>
      </NGi>

      <!-- 附件下载权限 -->
      <NGi>
        <NCard title="附件下载权限" size="small">
          <NForm label-placement="left" label-width="100">
            <NFormItem label="允许下载人员">
              <NSelect
                :value="publicAttAuthority.downloadAuthority"
                :options="authorityOptions"
                placeholder="请选择允许下载人员"
                style="width: 200px"
                @update:value="val => updateConfig('downloadAuthority', val)"
              />
            </NFormItem>
          </NForm>
        </NCard>
      </NGi>

      <!-- 附件删除权限 -->
      <NGi :span="2">
        <NCard title="附件删除权限" size="small">
          <NGrid :cols="2" :x-gap="24">
            <NGi>
              <NFormItem label="允许删除人员">
                <NSelect
                  :value="publicAttAuthority.deleteAuthority"
                  :options="authorityOptions"
                  placeholder="请选择允许删除人员"
                  style="width: 200px"
                  @update:value="val => updateConfig('deleteAuthority', val)"
                />
              </NFormItem>
            </NGi>

            <NGi>
              <NFormItem label="仅上传者可删除">
                <NSwitch
                  :value="publicAttAuthority.onlyUploaderCanDelete"
                  @update:value="val => updateConfig('onlyUploaderCanDelete', val)"
                />
              </NFormItem>
            </NGi>
          </NGrid>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 说明 -->
    <NAlert type="info" class="tips-alert">
      <template #header>
        <span>公共附件权限说明</span>
      </template>
      <ul class="tips-list">
        <li>
          <strong>公共附件：</strong>
          流程中所有步骤都可以访问的附件
        </li>
        <li>
          <strong>上传权限：</strong>
          控制哪些人可以上传公共附件
        </li>
        <li>
          <strong>可见性权限：</strong>
          控制哪些人可以查看公共附件
        </li>
        <li>
          <strong>下载权限：</strong>
          控制哪些人可以下载公共附件
        </li>
        <li>
          <strong>删除权限：</strong>
          控制哪些人可以删除公共附件
        </li>
        <li>
          <strong>指定步骤：</strong>
          设置只有特定步骤的人员才具有相应权限
        </li>
      </ul>
    </NAlert>
  </div>
</template>

<style scoped>
.public-att-authority-panel {
  padding: 8px 0;
}

.tips-alert {
  margin-top: 16px;
}

.tips-list {
  margin: 0;
  padding-left: 20px;
  line-height: 1.8;
}

.tips-list li {
  margin-bottom: 4px;
}
</style>
