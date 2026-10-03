<script setup lang="ts">
/**
 * 表单组合配置组件
 * @author chenweihua
 * 功能：复杂树形配置结构，用于配置表单组合关系
 */
import { computed, h, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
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
import type { TreeOption } from 'naive-ui';

interface Props {
  visible: boolean;
  /** 业务配置ID */
  businessId?: string;
  /** 已配置的数据 */
  configData?: FormCombinationData;
}

interface FormCombinationData {
  /** 表单组合树形结构 */
  formTree: FormTreeNode[];
  /** 组合规则 */
  rules: CombinationRule[];
  /** 表单映射关系 */
  formMappings: FormMapping[];
}

interface FormTreeNode {
  /** 节点ID */
  id: string;
  /** 节点名称 */
  name: string;
  /** 节点标识 */
  code: string;
  /** 节点类型: group-分组, form-表单, field-字段 */
  nodeType: 'group' | 'form' | 'field';
  /** 父节点ID */
  parentId?: string;
  /** 子节点 */
  children?: FormTreeNode[];
  /** 关联的表单ID */
  formId?: string;
  /** 表单名称 */
  formName?: string;
  /** 字段配置 */
  fieldConfigs?: FieldConfig[];
  /** 是否展开 */
  expanded?: boolean;
  /** 是否启用 */
  enabled?: boolean;
  /** 排序 */
  order?: number;
}

interface FieldConfig {
  /** 字段ID */
  id: string;
  /** 字段名称 */
  label: string;
  /** 字段标识 */
  fieldName: string;
  /** 字段类型 */
  fieldType: string;
  /** 是否必填 */
  required?: boolean;
  /** 是否只读 */
  readonly?: boolean;
  /** 默认值 */
  defaultValue?: string;
  /** 验证规则 */
  validateRules?: string[];
}

interface CombinationRule {
  /** 规则ID */
  id: string;
  /** 规则名称 */
  name: string;
  /** 规则类型: condition-条件, action-动作, relation-关联 */
  ruleType: 'condition' | 'action' | 'relation';
  /** 源表单/分组 */
  sourceId: string;
  /** 目标表单/分组 */
  targetId: string;
  /** 规则表达式 */
  expression: string;
  /** 是否启用 */
  enabled?: boolean;
}

interface FormMapping {
  /** 映射ID */
  id: string;
  /** 源表单ID */
  sourceFormId: string;
  /** 目标表单ID */
  targetFormId: string;
  /** 字段映射关系 */
  fieldMappings: FieldMapping[];
}

interface FieldMapping {
  /** 源字段 */
  sourceField: string;
  /** 目标字段 */
  targetField: string;
  /** 转换类型: direct-直接, computed-计算, constant-常量 */
  transformType: 'direct' | 'computed' | 'constant';
  /** 转换表达式 */
  transformExpression?: string;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  businessId: '',
  configData: undefined
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', data: FormCombinationData): void;
  (e: 'cancel'): void;
  (e: 'selectForm', node: FormTreeNode): void;
  (e: 'previewForm', node: FormTreeNode): void;
}>();

const message = useMessage();
const loading = ref(false);

// 激活的Tab
const activeTab = ref('tree');

// 表单树数据
const formTreeData = ref<FormTreeNode[]>([]);

// 展开的树节点
const expandedKeys = ref<string[]>([]);

// 选中的树节点
const selectedKeys = ref<string[]>([]);

// 当前编辑的节点
const currentNode = ref<Partial<FormTreeNode>>({});

// 是否显示节点编辑弹窗
const showNodeEditor = ref(false);

// 组合规则列表
const ruleList = ref<CombinationRule[]>([]);

// 是否显示规则编辑弹窗
const showRuleEditor = ref(false);
const currentRule = ref<Partial<CombinationRule>>({});

// 表单映射列表
const mappingList = ref<FormMapping[]>([]);

// 是否显示映射编辑弹窗
const showMappingEditor = ref(false);
const currentMapping = ref<Partial<FormMapping>>({});

// 规则类型选项
const ruleTypeOptions = [
  { label: '条件规则', value: 'condition' },
  { label: '动作规则', value: 'action' },
  { label: '关联规则', value: 'relation' }
];

// 转换类型选项
const transformTypeOptions = [
  { label: '直接映射', value: 'direct' },
  { label: '计算转换', value: 'computed' },
  { label: '常量值', value: 'constant' }
];

// 字段类型选项
const fieldTypeOptions = [
  { label: '文本', value: 'text' },
  { label: '数字', value: 'number' },
  { label: '下拉选择', value: 'select' },
  { label: '日期', value: 'date' },
  { label: '日期时间', value: 'datetime' },
  { label: '用户选择', value: 'user' },
  { label: '部门选择', value: 'dept' },
  { label: '多行文本', value: 'textarea' },
  { label: '附件', value: 'file' },
  { label: '图片', value: 'image' }
];

// 树形数据转换
const treeOptions = computed<TreeOption[]>(() => {
  return formTreeData.value.map(node => convertToTreeOption(node));
});

function convertToTreeOption(node: FormTreeNode): TreeOption {
  const option: TreeOption = {
    key: node.id,
    label: node.name,
    nodeType: node.nodeType,
    data: node
  };

  if (node.children && node.children.length > 0) {
    option.children = node.children.map(child => convertToTreeOption(child));
  }

  return option;
}

// 添加分组节点
function addGroupNode() {
  const parentId = selectedKeys.value[0] || '';
  const parentNode = findNodeById(parentId);

  currentNode.value = {
    id: `group_${Date.now()}`,
    name: '新建分组',
    code: `group_${Date.now()}`,
    nodeType: 'group',
    parentId: parentNode?.nodeType === 'group' ? parentId : '',
    enabled: true,
    order: parentNode?.children?.length || formTreeData.value.length + 1
  };
  showNodeEditor.value = true;
}

// 添加表单节点
function addFormNode() {
  const parentId = selectedKeys.value[0] || '';
  const parentNode = findNodeById(parentId);

  currentNode.value = {
    id: `form_${Date.now()}`,
    name: '新建表单',
    code: `form_${Date.now()}`,
    nodeType: 'form',
    parentId: parentNode?.nodeType === 'group' ? parentId : '',
    formId: '',
    formName: '',
    enabled: true,
    order: parentNode?.children?.length || formTreeData.value.length + 1
  };
  showNodeEditor.value = true;
}

// 添加字段节点
function addFieldNode() {
  const parentId = selectedKeys.value[0];
  if (!parentId) {
    message.warning('请先选择一个表单节点');
    return;
  }

  const parentNode = findNodeById(parentId);
  if (parentNode?.nodeType !== 'form') {
    message.warning('字段只能添加到表单节点下');
    return;
  }

  currentNode.value = {
    id: `field_${Date.now()}`,
    name: '新建字段',
    fieldName: `field_${Date.now()}`,
    nodeType: 'field',
    parentId,
    fieldType: 'text',
    required: false,
    readonly: false
  };
  showNodeEditor.value = true;
}

// 根据ID查找节点
function findNodeById(nodeId: string): FormTreeNode | undefined {
  for (const node of formTreeData.value) {
    const found = findNodeRecursive(node, nodeId);
    if (found) return found;
  }
  return undefined;
}

function findNodeRecursive(node: FormTreeNode, nodeId: string): FormTreeNode | undefined {
  if (node.id === nodeId) return node;
  if (node.children) {
    for (const child of node.children) {
      const found = findNodeRecursive(child, nodeId);
      if (found) return found;
    }
  }
  return undefined;
}

// 查找并更新节点
function updateNodeInTree(nodes: FormTreeNode[], updatedNode: FormTreeNode): boolean {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === updatedNode.id) {
      nodes[i] = updatedNode;
      return true;
    }
    if (nodes[i].children && updateNodeInTree(nodes[i].children!, updatedNode)) {
      return true;
    }
  }
  return false;
}

// 删除树节点
function deleteNode(nodeId: string) {
  deleteNodeFromTree(formTreeData.value, nodeId);
  selectedKeys.value = [];
  message.success('删除成功');
}

function deleteNodeFromTree(nodes: FormTreeNode[], nodeId: string): boolean {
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

  const node = currentNode.value as FormTreeNode;

  if (currentNode.value.parentId) {
    const parentNode = findNodeById(currentNode.value.parentId);
    if (parentNode?.children) {
      const existingIndex = parentNode.children.findIndex(n => n.id === node.id);
      if (existingIndex >= 0) {
        parentNode.children[existingIndex] = node;
      } else {
        parentNode.children.push(node);
      }
    }
  } else {
    const existingIndex = formTreeData.value.findIndex(n => n.id === node.id);
    if (existingIndex >= 0) {
      formTreeData.value[existingIndex] = node;
    } else {
      formTreeData.value.push(node);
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

// 选择表单
function handleSelectForm() {
  const node = findNodeById(selectedKeys.value[0]);
  if (node) {
    emit('selectForm', node);
  }
}

// 预览表单
function handlePreviewForm() {
  const node = findNodeById(selectedKeys.value[0]);
  if (node) {
    emit('previewForm', node);
  }
}

// 添加组合规则
function addRule() {
  currentRule.value = {
    id: `rule_${Date.now()}`,
    name: '',
    ruleType: 'condition',
    sourceId: '',
    targetId: '',
    expression: '',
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

  const rule = currentRule.value as CombinationRule;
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

// 添加表单映射
function addMapping() {
  currentMapping.value = {
    id: `mapping_${Date.now()}`,
    sourceFormId: '',
    targetFormId: '',
    fieldMappings: []
  };
  showMappingEditor.value = true;
}

// 保存映射
function saveMapping() {
  if (!currentMapping.value.sourceFormId) {
    message.warning('请选择源表单');
    return;
  }
  if (!currentMapping.value.targetFormId) {
    message.warning('请选择目标表单');
    return;
  }

  const mapping = currentMapping.value as FormMapping;
  const existingIndex = mappingList.value.findIndex(m => m.id === mapping.id);
  if (existingIndex >= 0) {
    mappingList.value[existingIndex] = mapping;
  } else {
    mappingList.value.push(mapping);
  }

  showMappingEditor.value = false;
  message.success('保存成功');
}

// 删除映射
function deleteMapping(mappingId: string) {
  mappingList.value = mappingList.value.filter(m => m.id !== mappingId);
  message.success('删除成功');
}

// 添加字段映射
function addFieldMapping() {
  if (!currentMapping.value.fieldMappings) {
    currentMapping.value.fieldMappings = [];
  }
  currentMapping.value.fieldMappings!.push({
    sourceField: '',
    targetField: '',
    transformType: 'direct'
  });
}

// 删除字段映射
function removeFieldMapping(index: number) {
  currentMapping.value.fieldMappings?.splice(index, 1);
}

// 获取节点类型标签颜色
function getNodeTypeColor(nodeType: string): string {
  const colorMap: Record<string, string> = {
    group: 'warning',
    form: 'success',
    field: 'info'
  };
  return colorMap[nodeType] || 'default';
}

// 获取节点类型标签文本
function getNodeTypeLabel(nodeType: string): string {
  const labelMap: Record<string, string> = {
    group: '分组',
    form: '表单',
    field: '字段'
  };
  return labelMap[nodeType] || nodeType;
}

// 确认保存
function handleConfirm() {
  loading.value = true;
  try {
    const configData: FormCombinationData = {
      formTree: formTreeData.value,
      rules: ruleList.value,
      formMappings: mappingList.value
    };
    emit('confirm', configData);
    emit('update:visible', false);
    message.success('表单组合配置保存成功');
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
        formTreeData.value = JSON.parse(JSON.stringify(props.configData.formTree));
        ruleList.value = JSON.parse(JSON.stringify(props.configData.rules));
        mappingList.value = JSON.parse(JSON.stringify(props.configData.formMappings));
      } else {
        // 默认数据
        formTreeData.value = [
          {
            id: 'group_1',
            name: '基础信息分组',
            code: 'basic_group',
            nodeType: 'group',
            enabled: true,
            order: 1,
            children: [
              {
                id: 'form_1',
                name: '客户信息表单',
                code: 'customer_form',
                nodeType: 'form',
                formId: 'form_customer',
                formName: '客户信息表单',
                enabled: true,
                order: 1,
                children: [
                  {
                    id: 'field_1',
                    name: '客户名称',
                    fieldName: 'customerName',
                    nodeType: 'field',
                    fieldType: 'text',
                    required: true,
                    order: 1
                  },
                  {
                    id: 'field_2',
                    name: '联系电话',
                    fieldName: 'phone',
                    nodeType: 'field',
                    fieldType: 'text',
                    required: true,
                    order: 2
                  }
                ]
              }
            ]
          },
          {
            id: 'group_2',
            name: '业务信息分组',
            code: 'business_group',
            nodeType: 'group',
            enabled: true,
            order: 2,
            children: []
          }
        ];
        ruleList.value = [];
        mappingList.value = [];
      }

      // 默认展开
      expandedKeys.value = formTreeData.value.map(n => n.id);
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="表单组合配置"
    :style="{ width: '1100px', maxHeight: '90vh' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="val => emit('update:visible', val)"
  >
    <template #header-extra>
      <NTag type="success">树形配置</NTag>
    </template>

    <NTabs v-model:value="activeTab" type="line" animated>
      <!-- 表单树配置 -->
      <NTabPane name="tree" tab="表单结构">
        <NGrid :cols="3" :x-gap="16" :y-gap="16">
          <!-- 左侧：表单树 -->
          <NGi>
            <NCard title="表单结构树" size="small" style="height: 100%">
              <template #header-extra>
                <NSpace :size="4">
                  <NButton size="tiny" @click="addGroupNode">
                    <template #icon>
                      <NIcon aria-hidden="true"><i class="i-ant-design-folder-add-outlined" /></NIcon>
                    </template>
                    分组
                  </NButton>
                  <NButton size="tiny" @click="addFormNode">
                    <template #icon>
                      <NIcon aria-hidden="true"><i class="i-ant-design-file-add-outlined" /></NIcon>
                    </template>
                    表单
                  </NButton>
                  <NButton size="tiny" @click="addFieldNode">
                    <template #icon>
                      <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
                    </template>
                    字段
                  </NButton>
                </NSpace>
              </template>

              <NSpace vertical :size="8" style="width: 100%">
                <NAlert v-if="formTreeData.length === 0" type="info" :show-icon="false">
                  <template #header>提示</template>
                  <NText depth="3">点击上方按钮添加分组、表单或字段节点</NText>
                </NAlert>

                <NTree
                  v-if="formTreeData.length > 0"
                  :data="treeOptions"
                  :expanded-keys="expandedKeys"
                  :selected-keys="selectedKeys"
                  block-line
                  selectable
                  @update:expanded-keys="handleExpandedKeys"
                  @update:selected-keys="handleTreeSelect"
                />

                <NEmpty v-if="formTreeData.length === 0" description="暂无配置" />
              </NSpace>
            </NCard>
          </NGi>

          <!-- 中间：节点配置 -->
          <NGi>
            <NCard title="节点配置" size="small" style="height: 100%">
              <template #header-extra>
                <NTag v-if="selectedKeys.length > 0" type="info">
                  {{ getNodeTypeLabel(findNodeById(selectedKeys[0])?.nodeType || '') }}
                </NTag>
              </template>

              <NSpace v-if="selectedKeys.length > 0" vertical :size="12">
                <NText depth="3">选中了：{{ findNodeById(selectedKeys[0])?.name }}</NText>

                <NDivider style="margin: 8px 0" />

                <NGrid :cols="1" :y-gap="12">
                  <NGi>
                    <NText depth="3">节点名称</NText>
                    <NInput
                      :value="findNodeById(selectedKeys[0])?.name || ''"
                      placeholder="请输入节点名称"
                      style="margin-top: 4px"
                      @update:value="
                        (val: string) => {
                          const node = findNodeById(selectedKeys[0]);
                          if (node) node.name = val;
                        }
                      "
                    />
                  </NGi>

                  <NGi v-if="findNodeById(selectedKeys[0])?.nodeType !== 'field'">
                    <NText depth="3">节点标识</NText>
                    <NInput
                      :value="findNodeById(selectedKeys[0])?.code || ''"
                      placeholder="请输入节点标识"
                      style="margin-top: 4px"
                      @update:value="
                        (val: string) => {
                          const node = findNodeById(selectedKeys[0]);
                          if (node) node.code = val;
                        }
                      "
                    />
                  </NGi>

                  <NGi v-if="findNodeById(selectedKeys[0])?.nodeType === 'form'">
                    <NText depth="3">关联表单</NText>
                    <NSpace style="margin-top: 4px">
                      <NInput
                        :value="findNodeById(selectedKeys[0])?.formName || ''"
                        placeholder="请选择表单"
                        readonly
                        style="width: 180px"
                      />
                      <NButton size="small" @click="handleSelectForm">选择</NButton>
                      <NButton size="small" @click="handlePreviewForm">预览</NButton>
                    </NSpace>
                  </NGi>

                  <NGi v-if="findNodeById(selectedKeys[0])?.nodeType === 'field'">
                    <NGrid :cols="2" :x-gap="8">
                      <NGi>
                        <NText depth="3">字段标识</NText>
                        <NInput
                          :value="findNodeById(selectedKeys[0])?.fieldName || ''"
                          placeholder="字段标识"
                          style="margin-top: 4px"
                          @update:value="
                            (val: string) => {
                              const node = findNodeById(selectedKeys[0]);
                              if (node) node.fieldName = val;
                            }
                          "
                        />
                      </NGi>
                      <NGi>
                        <NText depth="3">字段类型</NText>
                        <NSelect
                          :value="findNodeById(selectedKeys[0])?.fieldType || ''"
                          :options="fieldTypeOptions"
                          placeholder="选择类型"
                          style="margin-top: 4px"
                          @update:value="
                            (val: string) => {
                              const node = findNodeById(selectedKeys[0]);
                              if (node) node.fieldType = val;
                            }
                          "
                        />
                      </NGi>
                      <NGi>
                        <NText depth="3">必填</NText>
                        <NSwitch
                          :value="findNodeById(selectedKeys[0])?.required || false"
                          style="margin-top: 4px"
                          @update:value="
                            (val: boolean) => {
                              const node = findNodeById(selectedKeys[0]);
                              if (node) node.required = val;
                            }
                          "
                        />
                      </NGi>
                      <NGi>
                        <NText depth="3">只读</NText>
                        <NSwitch
                          :value="findNodeById(selectedKeys[0])?.readonly || false"
                          style="margin-top: 4px"
                          @update:value="
                            (val: boolean) => {
                              const node = findNodeById(selectedKeys[0]);
                              if (node) node.readonly = val;
                            }
                          "
                        />
                      </NGi>
                    </NGrid>
                  </NGi>

                  <NGi>
                    <NText depth="3">启用状态</NText>
                    <NSwitch
                      :value="findNodeById(selectedKeys[0])?.enabled ?? true"
                      style="margin-top: 4px"
                      @update:value="
                        (val: boolean) => {
                          const node = findNodeById(selectedKeys[0]);
                          if (node) node.enabled = val;
                        }
                      "
                    />
                  </NGi>
                </NGrid>

                <NDivider style="margin: 8px 0" />

                <NSpace justify="center">
                  <NPopconfirm @positive-click="deleteNode(selectedKeys[0])">
                    <template #trigger>
                      <NButton type="error" size="small">删除节点</NButton>
                    </template>
                    <template #default><span>确认删除此节点及其子节点？</span></template>
                  </NPopconfirm>
                </NSpace>
              </NSpace>

              <NEmpty v-else description="请在左侧选择要配置的节点" />
            </NCard>
          </NGi>

          <!-- 右侧：配置预览 -->
          <NGi>
            <NCard title="配置预览" size="small" style="height: 100%">
              <NSpace vertical :size="8" style="width: 100%">
                <NText depth="3">分组数量：{{ formTreeData.length }}</NText>
                <NText depth="3">
                  表单数量：{{ formTreeData.reduce((sum, g) => sum + (g.children?.length || 0), 0) }}
                </NText>
                <NText depth="3">
                  字段数量：{{
                    formTreeData.reduce(
                      (sum, g) => sum + (g.children?.reduce((s, f) => s + (f.children?.length || 0), 0) || 0),
                      0
                    )
                  }}
                </NText>

                <NDivider style="margin: 8px 0" />

                <NText strong>树形结构预览</NText>
                <div class="tree-preview">
                  <template v-for="group in formTreeData" :key="group.id">
                    <div class="preview-item group">
                      <NIcon aria-hidden="true"><i class="i-ant-design-folder-outlined" /></NIcon>
                      {{ group.name }}
                      <NTag size="tiny" type="warning">分组</NTag>
                    </div>
                    <template v-for="form in group.children || []" :key="form.id">
                      <div class="preview-item form">
                        <NIcon aria-hidden="true"><i class="i-ant-design-file-outlined" /></NIcon>
                        {{ form.name }}
                        <NTag size="tiny" type="success">表单</NTag>
                      </div>
                      <div v-for="field in form.children || []" :key="field.id" class="preview-item field">
                        <NIcon aria-hidden="true"><i class="i-ant-design-appstore-outlined" /></NIcon>
                        {{ field.name }}
                        <NTag size="tiny" type="info">字段</NTag>
                      </div>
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
              <NText depth="3">配置表单之间的组合规则，包括条件判断、动作执行和数据关联</NText>
            </NAlert>

            <NCollapse v-if="ruleList.length > 0">
              <NCollapseItem v-for="rule in ruleList" :key="rule.id" :title="rule.name" :name="rule.id">
                <template #header-extra>
                  <NSpace :size="8">
                    <NTag
                      size="small"
                      :type="
                        rule.ruleType === 'condition' ? 'info' : rule.ruleType === 'action' ? 'warning' : 'success'
                      "
                    >
                      {{ rule.ruleType === 'condition' ? '条件' : rule.ruleType === 'action' ? '动作' : '关联' }}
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
                    <NText depth="3">规则表达式</NText>
                    <NInput v-model:value="rule.expression" placeholder="请输入规则表达式" style="margin-top: 4px" />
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

      <!-- 表单映射 -->
      <NTabPane name="mappings" tab="表单映射">
        <NCard size="small">
          <template #header-extra>
            <NButton type="primary" size="small" @click="addMapping">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
              </template>
              添加映射
            </NButton>
          </template>

          <NSpace vertical :size="12" style="width: 100%">
            <NAlert v-if="mappingList.length === 0" type="info" :show-icon="false">
              <template #header>表单映射说明</template>
              <NText depth="3">配置表单之间的字段映射关系，支持直接映射、计算转换和常量值</NText>
            </NAlert>

            <NCollapse v-if="mappingList.length > 0">
              <NCollapseItem
                v-for="mapping in mappingList"
                :key="mapping.id"
                :title="`映射 ${mapping.sourceFormId} → ${mapping.targetFormId}`"
                :name="mapping.id"
              >
                <template #header-extra>
                  <NPopconfirm @positive-click="deleteMapping(mapping.id)">
                    <template #trigger>
                      <NButton size="tiny" type="error" text>
                        <NIcon aria-hidden="true"><i class="i-ant-design-delete-outlined" /></NIcon>
                      </NButton>
                    </template>
                    <template #default><span>确认删除此映射？</span></template>
                  </NPopconfirm>
                </template>

                <NGrid :cols="2" :x-gap="16">
                  <NGi>
                    <NText depth="3">源表单</NText>
                    <NInput v-model:value="mapping.sourceFormId" placeholder="请输入源表单ID" style="margin-top: 4px" />
                  </NGi>
                  <NGi>
                    <NText depth="3">目标表单</NText>
                    <NInput
                      v-model:value="mapping.targetFormId"
                      placeholder="请输入目标表单ID"
                      style="margin-top: 4px"
                    />
                  </NGi>
                </NGrid>

                <NDivider>字段映射</NDivider>

                <NSpace vertical :size="8" style="width: 100%">
                  <NButton size="small" @click="addFieldMapping">
                    <template #icon>
                      <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
                    </template>
                    添加字段映射
                  </NButton>

                  <NCollapse v-if="mapping.fieldMappings.length > 0">
                    <NCollapseItem
                      v-for="(fm, index) in mapping.fieldMappings"
                      :key="index"
                      :title="`${fm.sourceField} → ${fm.targetField}`"
                      :name="String(index)"
                    >
                      <NGrid :cols="3" :x-gap="8">
                        <NGi>
                          <NText depth="3">源字段</NText>
                          <NInput v-model:value="fm.sourceField" style="margin-top: 4px" />
                        </NGi>
                        <NGi>
                          <NText depth="3">目标字段</NText>
                          <NInput v-model:value="fm.targetField" style="margin-top: 4px" />
                        </NGi>
                        <NGi>
                          <NText depth="3">转换类型</NText>
                          <NSelect
                            v-model:value="fm.transformType"
                            :options="transformTypeOptions"
                            style="margin-top: 4px"
                          />
                        </NGi>
                      </NGrid>
                      <NButton size="tiny" type="error" text style="margin-top: 8px" @click="removeFieldMapping(index)">
                        删除此映射
                      </NButton>
                    </NCollapseItem>
                  </NCollapse>
                </NSpace>
              </NCollapseItem>
            </NCollapse>

            <NEmpty v-if="mappingList.length === 0" description="暂无表单映射">
              <template #extra>
                <NButton type="primary" @click="addMapping">添加第一个映射</NButton>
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
        <NGi v-if="currentNode.nodeType !== 'field'">
          <NText depth="3">节点标识</NText>
          <NInput v-model:value="currentNode.code" placeholder="请输入节点标识" style="margin-top: 4px" />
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
          <NText depth="3">规则表达式</NText>
          <NInput
            v-model:value="currentRule.expression"
            type="textarea"
            placeholder="请输入规则表达式，如: form1.field1 == form2.field2"
            :rows="3"
            style="margin-top: 4px"
          />
        </NGi>
      </NSpace>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="showRuleEditor = false">取消</NButton>
          <NButton type="primary" @click="saveRule">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 映射编辑弹窗 -->
    <NModal
      v-model:show="showMappingEditor"
      preset="card"
      title="编辑表单映射"
      :style="{ width: '600px' }"
      :bordered="false"
    >
      <NSpace vertical :size="16">
        <NGi>
          <NText depth="3">源表单ID</NText>
          <NInput v-model:value="currentMapping.sourceFormId" placeholder="请输入源表单ID" style="margin-top: 4px" />
        </NGi>
        <NGi>
          <NText depth="3">目标表单ID</NText>
          <NInput v-model:value="currentMapping.targetFormId" placeholder="请输入目标表单ID" style="margin-top: 4px" />
        </NGi>
      </NSpace>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="showMappingEditor = false">取消</NButton>
          <NButton type="primary" @click="saveMapping">保存</NButton>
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
.tree-preview {
  padding: 8px;
  background: var(--surface-bg-color);
  border-radius: 6px;
  max-height: 300px;
  overflow-y: auto;
}

.preview-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  font-size: 13px;
}

.preview-item.group {
  padding-left: 0;
  font-weight: 500;
  color: #f59e0b;
}

.preview-item.form {
  padding-left: 20px;
  color: #10b981;
}

.preview-item.field {
  padding-left: 40px;
  color: #6366f1;
  font-size: 12px;
}
</style>
