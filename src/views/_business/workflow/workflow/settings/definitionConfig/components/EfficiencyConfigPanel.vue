<script setup lang="ts">
/**
 * EfficiencyConfigPanel - 效率评价配置面板组件
 *
 * 功能：
 * 1. 启用效率评价开关
 * 2. 效率规则配置（评星、文字、颜色）
 * 3. 动态添加/删除规则
 *
 * 与j前端 ProcessDefSet.vue 中的效率评价设置 100%对齐
 */
import { defineOptions } from 'vue';
import { ref, computed, watch } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NFormItem,
  NSwitch,
  NInputNumber,
  NSelect,
  NRadioGroup,
  NRadio,
  NRate,
  NInput,
  NButton,
  NSpace,
  NAlert,
  NColorPicker,
  useMessage
} from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import type { EfficiencyConfig, EfficiencyRuleItem, EfficiencyOperator } from '../types';
import { EFFICIENCY_OPERATOR_LIST } from '../types';

defineOptions({ name: 'EfficiencyConfigPanel' });

interface Props {
  /** 效率配置 */
  efficiencyConfig: EfficiencyConfig;
}

const props = withDefaults(defineProps<Props>(), {
  efficiencyConfig: () => ({
    enabled: false,
    rules: []
  })
});

const emit = defineEmits<{
  (e: 'update:efficiencyConfig', value: EfficiencyConfig): void;
}>();

const message = useMessage();

// ==================== 常量 ====================

/** 操作符选项 */
const operatorOptions = EFFICIENCY_OPERATOR_LIST.map(item => ({
  label: item.label,
  value: item.value
}));

// ==================== 方法 ====================

/** 更新配置 */
function updateConfig(key: keyof EfficiencyConfig, value: any) {
  emit('update:efficiencyConfig', {
    ...props.efficiencyConfig,
    [key]: value
  });
}

/** 切换启用状态 */
function toggleEnabled(val: boolean) {
  const newConfig = { ...props.efficiencyConfig, enabled: val };
  if (val && newConfig.rules.length === 0) {
    newConfig.rules = [createEmptyRule()];
  }
  emit('update:efficiencyConfig', newConfig);
}

/** 创建空规则 */
function createEmptyRule(): EfficiencyRuleItem {
  return {
    operator: 'GT',
    min: 0,
    minTwo: 0,
    starNum: 5,
    starAlias: '',
    starAliasColor: '#18a058'
  };
}

/** 更新规则 */
function updateRule(index: number, key: keyof EfficiencyRuleItem, value: any) {
  const newRules = [...props.efficiencyConfig.rules];
  newRules[index] = { ...newRules[index], [key]: value };
  updateConfig('rules', newRules);
}

/** 添加规则 */
function addRule() {
  const newRules = [...props.efficiencyConfig.rules, createEmptyRule()];
  updateConfig('rules', newRules);
}

/** 删除规则 */
function deleteRule(index: number) {
  if (props.efficiencyConfig.rules.length <= 1) {
    message.warning('至少保留一条规则');
    return;
  }
  const newRules = props.efficiencyConfig.rules.filter((_, i) => i !== index);
  updateConfig('rules', newRules);
}

/** 是否显示最小值2（用于BETWEEN操作符） */
function showMinTwo(operator: EfficiencyOperator): boolean {
  return operator === 'BETWEEN';
}
</script>

<template>
  <div class="efficiency-config-panel">
    <NGrid :cols="1" :x-gap="16" :y-gap="16">
      <!-- 启用效率评价 -->
      <NGi>
        <NCard title="效率评价设置" size="small">
          <NFormItem label="启用效率评价">
            <NSwitch
              :value="efficiencyConfig.enabled"
              @update:value="toggleEnabled"
            />
            <span class="tip-text">按大于、大于等于、小于、小于等于、介于顺序进行配置</span>
          </NFormItem>

          <template v-if="efficiencyConfig.enabled">
            <div class="rules-container">
              <div
                v-for="(rule, index) in efficiencyConfig.rules"
                :key="index"
                class="rule-item"
              >
                <div class="rule-row">
                  <span class="rule-label">当办理耗时</span>

                  <NSelect
                    :value="rule.operator"
                    :options="operatorOptions"
                    style="width: 120px"
                    @update:value="val => updateRule(index, 'operator', val)"
                  />

                  <NInputNumber
                    :value="rule.min"
                    :min="0"
                    :precision="0"
                    style="width: 100px"
                    @update:value="val => updateRule(index, 'min', val)"
                  />

                  <template v-if="showMinTwo(rule.operator)">
                    <span class="rule-label">与</span>
                    <NInputNumber
                      :value="rule.minTwo"
                      :min="0"
                      :precision="0"
                      style="width: 100px"
                      @update:value="val => updateRule(index, 'minTwo', val)"
                    />
                  </template>

                  <span class="rule-label">分钟时，评星为：</span>

                  <NRate
                    :value="rule.starNum"
                    @update:value="val => updateRule(index, 'starNum', val)"
                  />

                  <span class="rule-label">文字为：</span>

                  <NInput
                    :value="rule.starAlias"
                    placeholder="评星别名"
                    style="width: 100px"
                    @update:value="val => updateRule(index, 'starAlias', val)"
                  />

                  <NColorPicker
                    :value="rule.starAliasColor"
                    :swatches="[
                      '#18a058', '#2080f0', '#faad14', '#f5222d',
                      '#722ed1', '#13c2c2', '#eb2f96', '#fa541c'
                    ]"
                    style="width: 60px"
                    @update:value="val => updateRule(index, 'starAliasColor', val)"
                  />

                  <NSpace>
                    <NButton
                      type="primary"
                      text
                      @click="addRule"
                    >
                      <template #icon>
                        <Icon icon="ant-design:plus-outlined" aria-hidden="true" />
                      </template>
                    </NButton>

                    <NButton
                      v-if="efficiencyConfig.rules.length > 1"
                      type="error"
                      text
                      @click="deleteRule(index)"
                    >
                      <template #icon>
                        <Icon icon="ant-design:delete-outlined" aria-hidden="true" />
                      </template>
                    </NButton>
                  </NSpace>
                </div>
              </div>
            </div>
          </template>
        </NCard>
      </NGi>

      <!-- 说明 -->
      <NGi>
        <NAlert type="info">
          <template #header>
            <span>效率评价说明</span>
          </template>
          <ul class="tips-list">
            <li><strong>效率评价：</strong>根据办理耗时自动计算评星和别名</li>
            <li><strong>评星规则：</strong>可设置1-5颗星，颜色用于在流程图中显示</li>
            <li><strong>操作符顺序：</strong>按配置顺序匹配，第一个满足条件的规则生效</li>
            <li><strong>分钟计算：</strong>从本步骤接收到提交之间的时间</li>
          </ul>
        </NAlert>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.efficiency-config-panel {
  padding: 8px 0;
}

.tip-text {
  margin-left: 12px;
  color: var(--n-text-color-3);
  font-size: 12px;
}

.rules-container {
  margin-top: 16px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

.rule-item {
  padding: 12px;
  margin-bottom: 12px;
  background: var(--n-color);
  border-radius: 4px;
}

.rule-item:last-child {
  margin-bottom: 0;
}

.rule-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.rule-label {
  white-space: nowrap;
  color: var(--n-text-color-2);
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
