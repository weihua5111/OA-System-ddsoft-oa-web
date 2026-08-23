<template>
  <div>
    <el-form-item label="占位内容">
      <el-input v-model="data.placeholder" placeholder="占位内容"></el-input>
    </el-form-item>
    <el-form-item label="默认值">
      <el-input v-model="data.valueDefault" placeholder="默认值"></el-input>
    </el-form-item>
    <el-form-item label="字典配置">
      <br />
      <el-tabs v-model="dicOption" stretch @tab-click="handleTabClick">
        <el-tab-pane label="静态数据" name="1">
          <el-tree
            ref="treeRef"
            :data="data.dicData"
            default-expand-all
            draggable
            node-key="value"
            :expand-on-click-node="false"
          >
            <template #default="{ node, data }">
              <span class="custom-tree-node">
                <span>{{ node.label }}</span>
                <span>
                  <el-button link icon="el-icon-plus" @click="handleNodeAdd(data)"></el-button>
                  <el-button link class="danger" icon="el-icon-delete" @click="handleNodeRemove(node, data)"></el-button>
                </span>
              </span>
            </template>
          </el-tree>
          <div style="margin-left: 22px;">
            <el-button link @click="handleParentNodeAdd">添加父级</el-button>
          </div>
        </el-tab-pane>
        <el-tab-pane label="远端数据" name="2">
          网址
          <el-input v-model="data.dicUrl" placeholder="远端数据字典网址"></el-input>请求方法
          <el-select v-model="data.dicMethod" placeholder="请求方法" style="width: 100%;">
            <el-option label="POST" value="post"></el-option>
            <el-option label="GET" value="get"></el-option>
          </el-select>
        </el-tab-pane>
      </el-tabs>
    </el-form-item>
    <el-form-item label="选项分隔符">
      <el-input v-model="data.separator" placeholder="选项分隔符"></el-input>
    </el-form-item>
    <el-form-item label="是否显示选中值的完整路径">
      <el-switch v-model="data.showAllLevels"></el-switch>
    </el-form-item>
    <el-form-item label="是否可清空">
      <el-switch v-model="data.clearable"></el-switch>
    </el-form-item>
    <el-form-item label="是否可搜索">
      <el-switch v-model="data.filterable"></el-switch>
    </el-form-item>
    <el-form-item label="是否只读">
      <el-switch v-model="data.readonly"></el-switch>
    </el-form-item>
    <el-form-item label="是否禁用">
      <el-switch v-model="data.disabled"></el-switch>
    </el-form-item>
    <el-form-item label="是否可见">
      <el-switch v-model="data.display"></el-switch>
    </el-form-item>
    <el-form-item label="详情是否显示边框">
      <el-switch v-model="data.showBorder"></el-switch>
    </el-form-item>
    <el-form-item label="是否必填">
      <el-switch v-model="data.required"></el-switch>
    </el-form-item>
       <el-form-item label="是否动态显示">
      <el-switch v-model="data.isShowCondition"></el-switch>
    </el-form-item>
    <el-form-item v-if="data.isShowCondition">
      <div>
        显隐字段
      </div>
      <div v-for="(item, index) in data.condition" :key="index">
        <el-input v-model="item.conditionValue" placeholder="条件值" style="width: 89%;margin-bottom:5px"></el-input>
        <el-select v-model="item.controlFields" value-key="key" style="width: 89%;margin-bottom:5px" multiple placeholder="请选择显隐字段" @change="handleChange(item.controlFields)">
          <el-option v-for="i in controlElement" :key="i.key" :label="i.value" :value="i"></el-option>
        </el-select>
        <a-icon type="plus-circle" style="margin-left: 5px" theme="twoTone" @click="copyCondition()" />
        <a-icon
          type="minus-circle"
          style="margin-left: 5px"
          theme="twoTone"
          twoToneColor="red"
          v-if="data.condition.length > 1"
          @click="delCondition(index)"
        />
      </div>
    </el-form-item>
    <el-dialog v-model="dialogVisible" :rules="dialogRules" :before-close="beforeClose">
      <el-form ref="dialogFormRef" :model="dialogForm" label-width="80px">
        <el-form-item label="label">
          <el-input v-model="dialogForm.label" placeholder="label"></el-input>
        </el-form-item>
        <el-form-item label="value">
          <el-input v-model="dialogForm.value" placeholder="value" :type="dialogInputType">
            <el-select
              v-model="dialogInputType"
              slot="append"
              placeholder="数据类型"
              style="width: 100px"
            >
              <el-option label="String" value="text"></el-option>
              <el-option label="Number" value="number"></el-option>
            </el-select>
          </el-input>
        </el-form-item>
      </el-form>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="dialogVisible = false">取 消</el-button>
          <el-button type="primary" @click="handleDialogAdd" v-if="dialogStatus == 'add'">确 定</el-button>
          <!--        <el-button type="primary" @click="handleDialogUpdate" v-else>确 定</el-button>-->
        </span>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch, reactive } from 'vue';
import { ElMessage } from 'element-plus';
import type { FormInstance } from 'element-plus';
import { resetControlData } from '../widget/index';

const props = defineProps<{
  data: any;
}>();

const emit = defineEmits<{
  (e: 'changeCondition', value: any): void;
}>();

const validator = ref({
  type: null,
  required: null,
  pattern: null,
  length: null
});

const dicOption = ref('1');
const dicCopy = ref<any[]>(JSON.parse(JSON.stringify(props.data.dicData)));
const dialogForm = ref<any>({});
const dialogVisible = ref(false);
const dialogRules = reactive({
  label: { required: true, message: '请输入label' },
  value: { required: true, message: '请输入value' }
});
const dialogStatus = ref('add');
const selectData = ref<any>(undefined);
const dialogInputType = ref('text');
const controlElement = ref<any[]>([]);
const treeRef = ref<any>(null);
const dialogFormRef = ref<FormInstance | null>(null);

onMounted(() => {
  const obj = resetControlData(props.data.condition, { forceUpdate });
  controlElement.value = obj.controlElement;
  forceUpdate();
  props.data.condition = obj.condition;
});

const forceUpdate = () => {
  // Force reactive update
};

const generateRule = () => {
  const rules: any[] = [];
  Object.keys(validator.value).forEach(key => {
    if ((validator.value as any)[key]) rules.push((validator.value as any)[key]);
  });
  props.data.rules = rules;
};

const handleTabClick = (tab: any) => {
  const { name } = tab;
  if (name == '1') {
    delete props.data.dicUrl;
    delete props.data.dicMethod;
    if (props.data.dicData.length == 0) props.data.dicData = JSON.parse(JSON.stringify(dicCopy.value));
  } else {
    props.data.dicData = [];
    props.data.dicUrl = '';
  }
};

const handleParentNodeAdd = () => {
  selectData.value = undefined;
  dialogStatus.value = 'add';
  dialogVisible.value = true;
};

const handleNodeAdd = (data: any) => {
  selectData.value = data;
  dialogStatus.value = 'add';
  dialogVisible.value = true;
};

const handleNodeRemove = (node: any, data: any) => {
  const parent = node.parent;
  const children = parent.data.children || parent.data;
  const index = children.findIndex((d: any) => d.id === data.id);
  children.splice(index, 1);
};

const handleDialogAdd = async () => {
  const valid = await dialogFormRef.value?.validate().catch(() => false);
  if (valid) {
    const { label, value } = dialogForm.value;
    const node = treeRef.value?.getNode(value);
    if (node) {
      ElMessage.error('value重复');
    } else {
      const data = selectData.value;
      const newNode: any = {
        label,
        value: dialogInputType.value == 'number' ? Number(value) : value
      };
      if (data) {
        if (!data.children) data.children = [];
        data.children.push(newNode);
      } else {
        props.data.dicData.push(newNode);
      }
      beforeClose();
    }
  }
};

const beforeClose = () => {
  dialogFormRef.value?.clearValidate();
  dialogForm.value = {};
  dialogVisible.value = false;
};

const copyCondition = () => {
  props.data.condition.push({
    conditionValue: '',
    controlFields: [],
  });
};

const delCondition = (index: number) => {
  props.data.condition.splice(index, 1);
  forceUpdate();
};

const handleChange = (controlFields: any) => {
  emit('changeCondition', controlFields);
};

watch(() => props.data.required, (val) => {
  if (val) validator.value.required = { required: true, message: `请选择${props.data.label}` };
  else validator.value.required = null;
  generateRule();
});

watch(() => props.data.dicData, (val) => {
  if (val && val.length > 0 && !Object.is(val, dicCopy.value)) dicCopy.value = JSON.parse(JSON.stringify(val));
}, { deep: true });
</script>

<style lang="scss" scoped>
.custom-tree-node {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  padding-right: 8px;
}
</style>
