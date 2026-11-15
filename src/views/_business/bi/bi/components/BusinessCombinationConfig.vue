<script setup lang="ts">
/**
 * 业务组合配置组件
 * @author chenweihua
 * 功能：复杂树形配置结构，用于配置业务组合关系
 */
import { computed, h, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NDataTable,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NText,
  NTree,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';

interface Props {
  visible: boolean;
  /** 业务配置ID */
  businessId?: string;
  /** 已配置的数据 */
  configData?: BusinessCombinationData;
}

interface BusinessCombinationData {
  /** 业务组合树形结构 */
  businessTree: BusinessTreeNode[];
  /** 组合规则 */
  combinationRules: BusinessRule[];
  /** 依赖关系 */
  dependencies: Dependency[];
}

interface BusinessTreeNode {
  /** 节点ID */
  id: string;
  /** 节点名称 */
  name: string;
  /** 节点标识 */
  code: string;
  /** 节点类型: root-根节点, module-模块, service-服务, process-流程 */
  nodeType: 'root' | 'module' | 'service' | 'process';
  /** 父节点ID */
  parentId?: string;
  /** 子节点 */
  children?: BusinessTreeNode[];
  /** 关联的业务ID */
  businessId?: string;
  /** 业务名称 */
  businessName?: string;
  /** 配置参数 */
  configParams?: Record<string, any>;
  /** 是否启用 */
  enabled?: boolean;
  /** 排序 */
  order?: number;
  /** 图标 */
  icon?: string;
}

interface BusinessRule {
  /** 规则ID */
  id: string;
  /** 规则名称 */
  name: string;
  /** 规则类型: relation-关联, trigger-触发, validate-验证 */
  ruleType: 'relation' | 'trigger' | 'validate';
  /** 源业务ID */
  sourceBusinessId: string;
  /** 目标业务ID */
  targetBusinessId: string;
  /** 规则配置 */
  ruleConfig: RuleConfig;
  /** 是否启用 */
  enabled?: boolean;
}

interface RuleConfig {
  /** 触发方式: auto-自动, manual-手动, event-事件 */
  triggerMode: 'auto' | 'manual' | 'event';
  /** 条件表达式 */
  condition?: string;
  /** 执行动作 */
  actions?: Action[];
  /** 优先级 */
  priority?: number;
}

interface Action {
  /** 动作ID */
  id: string;
  /** 动作类型 */
  actionType: string;
  /** 动作参数 */
  params: Record<string, any>;
}

interface Dependency {
  /** 依赖ID */
  id: string;
  /** 源业务ID */
  sourceId: string;
  /** 目标业务ID */
  targetId: string;
  /** 依赖类型: required-必需, optional-可选, conflict-冲突 */
  dependencyType: 'required' | 'optional' | 'conflict';
  /** 依赖条件 */
  condition?: string;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  businessId: '',
  configData: undefined
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', data: BusinessCombinationData): void;
  (e: 'cancel'): void;
  (e: 'selectBusiness', node: BusinessTreeNode): void;
}>();

const message = useMessage();
const loading = ref(false);

// 激活的Tab
const activeTab = ref('tree');

// 业务树数据
const businessTreeData = ref<BusinessTreeNode[]>([]);

// 展开的树节点
const expandedKeys = ref<string[]>([]);

// 选中的树节点
const selectedKeys = ref<string[]>([]);

// 当前编辑的节点
const currentNode = ref<Partial<BusinessTreeNode>>({});

// 是否显示节点编辑弹窗
const showNodeEditor = ref(false);

// 组合规则列表
const ruleList = ref<BusinessRule[]>([]);

// 是否显示规则编辑弹窗
const showRuleEditor = ref(false);
const currentRule = ref<Partial<BusinessRule>>({});

// 依赖关系列表
const dependencyList = ref<Dependency[]>([]);

// 规则类型选项
const ruleTypeOptions = [
  { label: '关联规则', value: 'relation' },
  { label: '触发规则', value: 'trigger' },
  { label: '验证规则', value: 'validate' }
];

// 触发方式选项
const triggerModeOptions = [
  { label: '自动触发', value: 'auto' },
  { label: '手动触发', value: 'manual' },
  { label: '事件触发', value: 'event' }
];

// 依赖类型选项
const dependencyTypeOptions = [
  { label: '必需依赖', value: 'required' },
  { label: '可选依赖', value: 'optional' },
  { label: '冲突关系', value: 'conflict' }
];

// 节点类型选项
const nodeTypeOptions = [
  { label: '根节点', value: 'root' },
  { label: '模块', value: 'module' },
  { label: '服务', value: 'service' },
  { label: '流程', value: 'process' }
];

// 树形数据转换
const treeOptions = computed<TreeOption[]>(() => {
  return businessTreeData.value.map(node => convertToTreeOption(node));
});

function convertToTreeOption(node: BusinessTreeNode): TreeOption {
  const iconMap: Record<string, string> = {
    root: 'i-ant-design-appstore-outlined',
    module: 'i-ant-design-folder-outlined',
    service: 'i-ant-design-setting-outlined',
    process: 'i-ant-design-play-circle-outlined'
  };

  const option: TreeOption = {
    key: node.id,
    label: () =>
      h('div', { class: 'tree-node-label' }, [
        h(NIcon, { class: node.icon || iconMap[node.nodeType] || 'i-ant-design-file-outlined' }),
        h('span', {}, node.name),
        h(
          NTag,
          { size: 'tiny', type: getNodeTypeTag(node.nodeType), style: 'margin-left: 8px' },
          { default: () => getNodeTypeLabel(node.nodeType) }
        )
      ]),
    nodeType: node.nodeType,
    data: node
  };

  if (node.children && node.children.length > 0) {
    option.children = node.children.map(child => convertToTreeOption(child));
  }

  return option;
}

// 获取节点类型标签
function getNodeTypeLabel(nodeType: string): string {
  const labelMap: Record<string, string> = {
    root: '根节点',
    module: '模块',
    service: '服务',
    process: '流程'
  };
  return labelMap[nodeType] || nodeType;
}

// 获取节点类型标签颜色
function getNodeTypeTag(nodeType: string): 'success' | 'warning' | 'info' | 'error' {
  const tagMap: Record<string, 'success' | 'warning' | 'info' | 'error'> = {
    root: 'success',
    module: 'warning',
    service: 'info',
    process: 'error'
  };
  return tagMap[nodeType] || 'info';
}

// 添加根节点
function addRootNode() {
  currentNode.value = {
    id: `root_${Date.now()}`,
    name: '新建业务组合',
    code: `business_${Date.now()}`,
    nodeType: 'root',
    enabled: true,
    order: businessTreeData.value.length + 1
  };
  showNodeEditor.value = true;
}

// 添加子节点
function addChildNode() {
  const parentId = selectedKeys.value[0];
  if (!parentId) {
    message.warning('请先选择一个节点');
    return;
  }

  const parentNode = findNodeById(parentId);
  if (!parentNode) {
    message.warning('未找到父节点');
    return;
  }

  const nodeTypeMap: Record<string, ('module' | 'service' | 'process')[]> = {
    root: ['module'],
    module: ['service'],
    service: ['process']
  };

  const allowedTypes = nodeTypeMap[parentNode.nodeType] || [];

  currentNode.value = {
    id: `${allowedTypes[0] || 'node'}_${Date.now()}`,
    name: `新建${getNodeTypeLabel(allowedTypes[0] || 'node')}`,
    code: `${allowedTypes[0] || 'node'}_${Date.now()}`,
    nodeType: allowedTypes[0] || 'module',
    parentId,
    enabled: true,
    order: parentNode.children?.length || 1
  };
  showNodeEditor.value = true;
}

// 根据ID查找节点
function findNodeById(nodeId: string): BusinessTreeNode | undefined {
  for (const node of businessTreeData.value) {
    const found = findNodeRecursive(node, nodeId);
    if (found) return found;
  }
  return undefined;
}

function findNodeRecursive(node: BusinessTreeNode, nodeId: string): BusinessTreeNode | undefined {
  if (node.id === nodeId) return node;
  if (node.children) {
    for (const child of node.children) {
      const found = findNodeRecursive(child, nodeId);
      if (found) return found;
    }
  }
  return undefined;
}

// 删除树节点
function deleteNode(nodeId: string) {
  deleteNodeFromTree(businessTreeData.value, nodeId);
  selectedKeys.value = [];
  message.success('删除成功');
}

function deleteNodeFromTree(nodes: BusinessTreeNode[], nodeId: string): boolean {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === nodeId) {
      nodes.splice(i, 1);
      return true;
    }
    if (nodes[i].children && deleteNodeFromTree(nodes[i].children, nodeId)) {
      return true;
    }
  }
  return false;
}

// 保存节点编辑
function saveNode() {
  if (!currentNode.value.name) {
    message.warning('请输入节点名称');
    return;
  }

  const node = currentNode.value as BusinessTreeNode;

  if (currentNode.value.parentId) {
    const parentNode = findNodeById(currentNode.value.parentId);
    if (parentNode) {
      if (!parentNode.children) {
        parentNode.children = [];
      }
      const existingIndex = parentNode.children.findIndex(n => n.id === node.id);
      if (existingIndex >= 0) {
        parentNode.children[existingIndex] = node;
      } else {
        parentNode.children.push(node);
      }
    }
  } else {
    const existingIndex = businessTreeData.value.findIndex(n => n.id === node.id);
    if (existingIndex >= 0) {
      businessTreeData.value[existingIndex] = node;
    } else {
      businessTreeData.value.push(node);
    }
  }

  showNodeEditor.value = false;
  message.success('保存成功');
}

// 取消节点编辑
function cancelNodeEdit() {
  showNodeEditor.value = false;
  currentNode.value = {};
}

// 处理树节点选择
function handleTreeSelect(keys: string[]) {
  selectedKeys.value = keys;
}

// 处理展开键变化
function handleExpandedKeys(keys: string[]) {
  expandedKeys.value = keys;
}

// 选择业务
function handleSelectBusiness() {
  const node = findNodeById(selectedKeys.value[0]);
  if (node) {
    emit('selectBusiness', node);
  }
}

// 添加规则
function addRule() {
  currentRule.value = {
    id: `rule_${Date.now()}`,
    name: '',
    ruleType: 'relation',
    sourceBusinessId: '',
    targetBusinessId: '',
    ruleConfig: {
      triggerMode: 'auto',
      priority: 1
    },
    enabled: true
  };
  showRuleEditor.value = true;
}

// 保存规则
function saveRule() {
  if (!currentRule.value.name) {
    message.warning('请输入规则名称');
    return;
  }

  const rule = currentRule.value as BusinessRule;
  const existingIndex = ruleList.value.findIndex(r => r.id === rule.id);
  if (existingIndex >= 0) {
    ruleList.value[existingIndex] = rule;
  } else {
    ruleList.value.push(rule);
  }

  showRuleEditor.value = false;
  message.success('保存成功');
}

// 删除规则
function deleteRule(ruleId: string) {
  ruleList.value = ruleList.value.filter(r => r.id !== ruleId);
  message.success('删除成功');
}

// 添加依赖
function addDependency() {
  dependencyList.value.push({
    id: `dep_${Date.now()}`,
    sourceId: '',
    targetId: '',
    dependencyType: 'required'
  });
}

// 删除依赖
function deleteDependency(depId: string) {
  dependencyList.value = dependencyList.value.filter(d => d.id !== depId);
  message.success('删除成功');
}

// 获取选中的节点
const selectedNode = computed(() => {
  if (selectedKeys.value.length === 0) return null;
  return findNodeById(selectedKeys.value[0]);
});

// 计算统计信息
const statistics = computed(() => {
  let rootCount = 0;
  let moduleCount = 0;
  let serviceCount = 0;
  let processCount = 0;

  function countNodes(nodes: BusinessTreeNode[]) {
    for (const node of nodes) {
      switch (node.nodeType) {
        case 'root':
          rootCount++;
          break;
        case 'module':
          moduleCount++;
          break;
        case 'service':
          serviceCount++;
          break;
        case 'process':
          processCount++;
          break;
      }
      if (node.children) {
        countNodes(node.children);
      }
    }
  }

  countNodes(businessTreeData.value);

  return {
    rootCount,
    moduleCount,
    serviceCount,
    processCount,
    totalCount: rootCount + moduleCount + serviceCount + processCount
  };
});

// 确认保存
function handleConfirm() {
  loading.value = true;
  try {
    const configData: BusinessCombinationData = {
      businessTree: businessTreeData.value,
      combinationRules: ruleList.value,
      dependencies: dependencyList.value
    };
    emit('confirm', configData);
    emit('update:visible', false);
    message.success('业务组合配置保存成功');
  } finally {
    loading.value = false;
  }
}

// 关闭
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

// 监听visible变化
watch(
  () => props.visible,
  val => {
    if (val) {
      // 加载数据
      if (props.configData) {
        businessTreeData.value = JSON.parse(JSON.stringify(props.configData.businessTree));
        ruleList.value = JSON.parse(JSON.stringify(props.configData.combinationRules));
        dependencyList.value = JSON.parse(JSON.stringify(props.configData.dependencies));
      } else {
        // 默认数据
        businessTreeData.value = [
          {
            id: 'root_1',
            name: '企业业务平台',
            code: 'enterprise_platform',
            nodeType: 'root',
            enabled: true,
            order: 1,
            children: [
              {
                id: 'module_1',
                name: '客户管理模块',
                code: 'customer_module',
                nodeType: 'module',
                enabled: true,
                order: 1,
                children: [
                  {
                    id: 'service_1',
                    name: '客户信息服务',
                    code: 'customer_service',
                    nodeType: 'service',
                    businessId: 'biz_customer',
                    businessName: '客户信息管理',
                    enabled: true,
                    order: 1,
                    children: [
                      {
                        id: 'process_1',
                        name: '客户建档流程',
                        code: 'customer_create_process',
                        nodeType: 'process',
                        enabled: true,
                        order: 1
                      }
                    ]
                  }
                ]
              },
              {
                id: 'module_2',
                name: '订单管理模块',
                code: 'order_module',
                nodeType: 'module',
                enabled: true,
                order: 2,
                children: []
              }
            ]
          }
        ];
        ruleList.value = [];
        dependencyList.value = [];
      }

      // 默认展开
      expandedKeys.value = businessTreeData.value.map(n => n.id);
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="业务组合配置"
    :style="{ width: '1100px', maxHeight: '90vh' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="val => emit('update:visible', val)"
  >
    <template #header-extra>
      <NTag type="success">业务建模</NTag>
    </template>

    <NTabs v-model:value="activeTab" type="line" animated>
      <!-- 业务树配置 -->
      <NTabPane name="tree" tab="业务结构">
        <NGrid :cols="3" :x-gap="16" :y-gap="16">
          <!-- 左侧：业务树 -->
          <NGi>
            <NCard title="业务结构树" size="small" style="height: 100%; min-height: 500px">
              <template #header-extra>
                <NSpace :size="4">
                  <NButton size="tiny" type="primary" @click="addRootNode">
                    <template #icon>
                      <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
                    </template>
                    根节点
                  </NButton>
                  <NButton size="tiny" :disabled="selectedKeys.length === 0" @click="addChildNode">
                    <template #icon>
                      <NIcon aria-hidden="true"><i class="i-ant-design-node-index-outlined" /></NIcon>
                    </template>
                    子节点
                  </NButton>
                </NSpace>
              </template>

              <NSpace vertical :size="8" style="width: 100%">
                <NAlert v-if="businessTreeData.length === 0" type="info" :show-icon="false">
                  <template #header>提示</template>
                  <NText depth="3">点击"根节点"按钮创建业务组合根节点</NText>
                </NAlert>

                <NTree
                  v-if="businessTreeData.length > 0"
                  :data="treeOptions"
                  :expanded-keys="expandedKeys"
                  :selected-keys="selectedKeys"
                  block-line
                  selectable
                  @update:expanded-keys="handleExpandedKeys"
                  @update:selected-keys="handleTreeSelect"
                />

                <NEmpty v-if="businessTreeData.length === 0" description="暂无配置" />
              </NSpace>
            </NCard>
          </NGi>

          <!-- 中间：节点配置 -->
          <NGi>
            <NCard title="节点配置" size="small" style="height: 100%; min-height: 500px">
              <template #header-extra>
                <NTag v-if="selectedNode" :type="getNodeTypeTag(selectedNode?.nodeType || 'module')">
                  {{ getNodeTypeLabel(selectedNode?.nodeType || 'module') }}
                </NTag>
              </template>

              <NSpace v-if="selectedNode" vertical :size="12">
                <NText depth="3">选中了：{{ selectedNode.name }}</NText>

                <NDivider style="margin: 8px 0" />

                <NGrid :cols="1" :y-gap="12">
                  <NGi>
                    <NText depth="3">节点名称</NText>
                    <NInput v-model:value="selectedNode.name" placeholder="请输入节点名称" style="margin-top: 4px" />
                  </NGi>

                  <NGi>
                    <NText depth="3">节点标识</NText>
                    <NInput v-model:value="selectedNode.code" placeholder="请输入节点标识" style="margin-top: 4px" />
                  </NGi>

                  <NGi>
                    <NText depth="3">节点类型</NText>
                    <NSelect
                      v-model:value="selectedNode.nodeType"
                      :options="nodeTypeOptions"
                      disabled
                      style="margin-top: 4px"
                    />
                  </NGi>

                  <NGi v-if="selectedNode.nodeType === 'service'">
                    <NText depth="3">关联业务</NText>
                    <NSpace style="margin-top: 4px">
                      <NInput
                        :value="selectedNode.businessName || ''"
                        placeholder="请选择业务"
                        readonly
                        style="width: 180px"
                      />
                      <NButton size="small" @click="handleSelectBusiness">选择</NButton>
                    </NSpace>
                  </NGi>

                  <NGi>
                    <NText depth="3">启用状态</NText>
                    <NSwitch v-model:value="selectedNode.enabled" style="margin-top: 4px" />
                  </NGi>

                  <NGi>
                    <NText depth="3">排序权重</NText>
                    <NInputNumber
                      v-model:value="selectedNode.order"
                      :min="1"
                      :max="999"
                      style="margin-top: 4px; width: 100%"
                    />
                  </NGi>
                </NGrid>

                <NDivider style="margin: 8px 0" />

                <NSpace justify="center">
                  <NPopconfirm @positive-click="deleteNode(selectedKeys[0])">
                    <template #trigger>
                      <NButton type="error" size="small">删除节点</NButton>
                    </template>
                    <template #default><span>确认删除此节点及其所有子节点？</span></template>
                  </NPopconfirm>
                </NSpace>
              </NSpace>

              <NEmpty v-else description="请在左侧选择要配置的节点" />
            </NCard>
          </NGi>

          <!-- 右侧：统计预览 -->
          <NGi>
            <NCard title="配置统计" size="small" style="height: 100%; min-height: 500px">
              <NSpace vertical :size="12" style="width: 100%">
                <NGrid :cols="2" :x-gap="8" :y-gap="8">
                  <NGi>
                    <NCard size="small" embedded>
                      <NText strong>{{ statistics.rootCount }}</NText>
                      <NText depth="3" style="display: block; font-size: 12px">根节点</NText>
                    </NCard>
                  </NGi>
                  <NGi>
                    <NCard size="small" embedded>
                      <NText strong>{{ statistics.moduleCount }}</NText>
                      <NText depth="3" style="display: block; font-size: 12px">模块</NText>
                    </NCard>
                  </NGi>
                  <NGi>
                    <NCard size="small" embedded>
                      <NText strong>{{ statistics.serviceCount }}</NText>
                      <NText depth="3" style="display: block; font-size: 12px">服务</NText>
                    </NCard>
                  </NGi>
                  <NGi>
                    <NCard size="small" embedded>
                      <NText strong>{{ statistics.processCount }}</NText>
                      <NText depth="3" style="display: block; font-size: 12px">流程</NText>
                    </NCard>
                  </NGi>
                </NGrid>

                <NDivider style="margin: 8px 0" />

                <NText strong>总计：{{ statistics.totalCount }} 个节点</NText>

                <NDivider style="margin: 8px 0" />

                <NText depth="3">结构预览</NText>
                <div class="structure-preview">
                  <template v-for="root in businessTreeData" :key="root.id">
                    <div class="preview-node root">
                      <NIcon aria-hidden="true"><i class="i-ant-design-appstore-outlined" /></NIcon>
                      {{ root.name }}
                    </div>
                    <template v-for="module in root.children || []" :key="module.id">
                      <div class="preview-node module">
                        <NIcon aria-hidden="true"><i class="i-ant-design-folder-outlined" /></NIcon>
                        {{ module.name }}
                      </div>
                      <template v-for="service in module.children || []" :key="service.id">
                        <div class="preview-node service">
                          <NIcon aria-hidden="true"><i class="i-ant-design-setting-outlined" /></NIcon>
                          {{ service.name }}
                          <NTag v-if="service.businessName" size="tiny" style="margin-left: 4px">
                            {{ service.businessName }}
                          </NTag>
                        </div>
                        <div v-for="process in service.children || []" :key="process.id" class="preview-node process">
                          <NIcon aria-hidden="true"><i class="i-ant-design-play-circle-outlined" /></NIcon>
                          {{ process.name }}
                        </div>
                      </template>
                    </template>
                  </template>
                </div>
              </NSpace>
            </NCard>
          </NGi>
        </NGrid>
      </NTabPane>

      <!-- 组合规则 -->
      <NTabPane name="rules" tab="组合规则">
        <NCard size="small">
          <template #header-extra>
            <NButton type="primary" size="small" @click="addRule">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
              </template>
              添加规则
            </NButton>
          </template>

          <NSpace vertical :size="12" style="width: 100%">
            <NAlert v-if="ruleList.length === 0" type="info" :show-icon="false">
              <template #header>组合规则说明</template>
              <NText depth="3">配置业务之间的组合规则，包括关联关系、触发条件和验证逻辑</NText>
            </NAlert>

            <NCollapse v-if="ruleList.length > 0">
              <NCollapseItem v-for="rule in ruleList" :key="rule.id" :title="rule.name" :name="rule.id">
                <template #header-extra>
                  <NSpace :size="8">
                    <NTag
                      size="small"
                      :type="
                        rule.ruleType === 'relation' ? 'success' : rule.ruleType === 'trigger' ? 'warning' : 'info'
                      "
                    >
                      {{ rule.ruleType === 'relation' ? '关联' : rule.ruleType === 'trigger' ? '触发' : '验证' }}
                    </NTag>
                    <NSwitch v-model:value="rule.enabled" size="small" />
                    <NPopconfirm @positive-click="deleteRule(rule.id)">
                      <template #trigger>
                        <NButton size="tiny" type="error" text>
                          <NIcon aria-hidden="true"><i class="i-ant-design-delete-outlined" /></NIcon>
                        </NButton>
                      </template>
                      <template #default><span>确认删除此规则？</span></template>
                    </NPopconfirm>
                  </NSpace>
                </template>

                <NGrid :cols="2" :x-gap="16">
                  <NGi>
                    <NText depth="3">规则类型</NText>
                    <NSelect v-model:value="rule.ruleType" :options="ruleTypeOptions" style="margin-top: 4px" />
                  </NGi>
                  <NGi>
                    <NText depth="3">触发方式</NText>
                    <NSelect
                      v-model:value="rule.ruleConfig.triggerMode"
                      :options="triggerModeOptions"
                      style="margin-top: 4px"
                    />
                  </NGi>
                  <NGi>
                    <NText depth="3">源业务ID</NText>
                    <NInput
                      v-model:value="rule.sourceBusinessId"
                      placeholder="请输入源业务ID"
                      style="margin-top: 4px"
                    />
                  </NGi>
                  <NGi>
                    <NText depth="3">目标业务ID</NText>
                    <NInput
                      v-model:value="rule.targetBusinessId"
                      placeholder="请输入目标业务ID"
                      style="margin-top: 4px"
                    />
                  </NGi>
                  <NGi span="2">
                    <NText depth="3">条件表达式</NText>
                    <NInput
                      v-model:value="rule.ruleConfig.condition"
                      type="textarea"
                      placeholder="请输入条件表达式"
                      :rows="2"
                      style="margin-top: 4px"
                    />
                  </NGi>
                </NGrid>
              </NCollapseItem>
            </NCollapse>

            <NEmpty v-if="ruleList.length === 0" description="暂无配置规则">
              <template #extra>
                <NButton type="primary" @click="addRule">添加第一个规则</NButton>
              </template>
            </NEmpty>
          </NSpace>
        </NCard>
      </NTabPane>

      <!-- 依赖关系 -->
      <NTabPane name="dependencies" tab="依赖关系">
        <NCard size="small">
          <template #header-extra>
            <NButton type="primary" size="small" @click="addDependency">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
              </template>
              添加依赖
            </NButton>
          </template>

          <NSpace vertical :size="12" style="width: 100%">
            <NAlert v-if="dependencyList.length === 0" type="info" :show-icon="false">
              <template #header>依赖关系说明</template>
              <NText depth="3">配置业务之间的依赖关系，包括必需依赖、可选依赖和冲突关系</NText>
            </NAlert>

            <NDataTable
              v-if="dependencyList.length > 0"
              :columns="[
                { title: '源业务ID', key: 'sourceId', width: 200 },
                {
                  title: '依赖类型',
                  key: 'dependencyType',
                  width: 120,
                  render: row =>
                    h(
                      NTag,
                      {
                        size: 'small',
                        type:
                          row.dependencyType === 'required'
                            ? 'error'
                            : row.dependencyType === 'optional'
                              ? 'info'
                              : 'warning'
                      },
                      {
                        default: () =>
                          row.dependencyType === 'required'
                            ? '必需'
                            : row.dependencyType === 'optional'
                              ? '可选'
                              : '冲突'
                      }
                    )
                },
                { title: '目标业务ID', key: 'targetId', width: 200 },
                { title: '依赖条件', key: 'condition', ellipsis: { tooltip: true } },
                {
                  title: '操作',
                  key: 'actions',
                  width: 100,
                  render: row =>
                    h(
                      NButton,
                      { size: 'tiny', type: 'error', text: true, onClick: () => deleteDependency(row.id) },
                      { default: () => '删除' }
                    )
                }
              ]"
              :data="dependencyList"
              :pagination="false"
              size="small"
              bordered
            />

            <NEmpty v-if="dependencyList.length === 0" description="暂无依赖关系">
              <template #extra>
                <NButton type="primary" @click="addDependency">添加第一个依赖</NButton>
              </template>
            </NEmpty>
          </NSpace>
        </NCard>
      </NTabPane>
    </NTabs>

    <!-- 节点编辑弹窗 -->
    <NModal
      v-model:show="showNodeEditor"
      preset="card"
      :title="currentNode.id && findNodeById(currentNode.id as string) ? '编辑节点' : '新建节点'"
      :style="{ width: '400px' }"
      :bordered="false"
    >
      <NSpace vertical :size="16">
        <NGi>
          <NText depth="3">节点名称</NText>
          <NInput v-model:value="currentNode.name" placeholder="请输入节点名称" style="margin-top: 4px" />
        </NGi>
        <NGi>
          <NText depth="3">节点标识</NText>
          <NInput v-model:value="currentNode.code" placeholder="请输入节点标识" style="margin-top: 4px" />
        </NGi>
        <NGi>
          <NText depth="3">节点类型</NText>
          <NSelect v-model:value="currentNode.nodeType" :options="nodeTypeOptions" style="margin-top: 4px" />
        </NGi>
        <NGi>
          <NText depth="3">是否启用</NText>
          <NSwitch v-model:value="currentNode.enabled" style="margin-top: 4px" />
        </NGi>
      </NSpace>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="cancelNodeEdit">取消</NButton>
          <NButton type="primary" @click="saveNode">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 规则编辑弹窗 -->
    <NModal
      v-model:show="showRuleEditor"
      preset="card"
      title="编辑组合规则"
      :style="{ width: '500px' }"
      :bordered="false"
    >
      <NSpace vertical :size="16">
        <NGi>
          <NText depth="3">规则名称</NText>
          <NInput v-model:value="currentRule.name" placeholder="请输入规则名称" style="margin-top: 4px" />
        </NGi>
        <NGi>
          <NText depth="3">规则类型</NText>
          <NSelect v-model:value="currentRule.ruleType" :options="ruleTypeOptions" style="margin-top: 4px" />
        </NGi>
        <NGi>
          <NText depth="3">触发方式</NText>
          <NSelect
            v-model:value="currentRule.ruleConfig!.triggerMode"
            :options="triggerModeOptions"
            style="margin-top: 4px"
          />
        </NGi>
        <NGi>
          <NText depth="3">源业务ID</NText>
          <NInput v-model:value="currentRule.sourceBusinessId" placeholder="请输入源业务ID" style="margin-top: 4px" />
        </NGi>
        <NGi>
          <NText depth="3">目标业务ID</NText>
          <NInput v-model:value="currentRule.targetBusinessId" placeholder="请输入目标业务ID" style="margin-top: 4px" />
        </NGi>
      </NSpace>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="showRuleEditor = false">取消</NButton>
          <NButton type="primary" @click="saveRule">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="loading" @click="handleConfirm">保存配置</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.tree-node-label {
  display: flex;
  align-items: center;
  gap: 4px;
}

.structure-preview {
  padding: 8px;
  background: var(--surface-bg-color);
  border-radius: 6px;
  max-height: 300px;
  overflow-y: auto;
}

.preview-node {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  font-size: 13px;
}

.preview-node.root {
  font-weight: 600;
  color: #52c41a;
}

.preview-node.module {
  padding-left: 16px;
  color: #fa8c16;
}

.preview-node.service {
  padding-left: 32px;
  color: rgb(var(--primary-color));
}

.preview-node.process {
  padding-left: 48px;
  color: #722ed1;
  font-size: 12px;
}
</style>
