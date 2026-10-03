<script>
import { resetControlData } from '../widget/index';

export default {
  name: 'ConfigMacroinput',
  props: ['data'],
  data() {
    return {
      validator: {
        type: null,
        required: null,
        pattern: null,
        length: null
      },
      controlElement: []
    };
  },
  watch: {
    'data.required': function (val) {
      if (val)
        this.validator.required = {
          required: true,
          message: `${this.data.label}必须填写`
        };
      else this.validator.required = null;

      this.generateRule();
    },
    'data.pattern': function (val) {
      if (val)
        this.validator.pattern = {
          pattern: new RegExp(val),
          message: `${this.data.label}格式不匹配`
        };
      else this.validator.pattern = null;

      // delete this.data.pattern
      this.generateRule();
    }
  },
  mounted() {
    const _that = this;
    const obj = resetControlData(this.data.condition, _that);
    this.controlElement = obj.controlElement;
    this.$forceUpdate();
    this.data.condition = obj.condition;
  },
  methods: {
    generateRule() {
      const rules = [];
      Object.keys(this.validator).forEach(key => {
        if (this.validator[key]) rules.push(this.validator[key]);
      });
      this.data.rules = rules;
    },
    // 添加条件
    copyCondition() {
      this.data.condition.push({
        conditionValue: '',
        controlFields: []
      });
    },
    // 删除条件
    delCondition(index) {
      this.data.condition.splice(index, 1);
      this.$forceUpdate();
    },
    handleChange(controlFields) {
      console.log(controlFields, 'controlFields');
      this.$emit('changeCondition', controlFields);
    }
  }
};
</script>

<template>
  <div>
    <ElFormItem label="设置宏控件值">
      <ElSelect v-model="data.valueDefault" style="width: 100%">
        <ElOption label="当前日期，形如 1999/01/01" value="macro_curDate_1"></ElOption>
        <ElOption label="当前日期，形如 1999年1月1日" value="macro_curDate_2"></ElOption>
        <ElOption label="当前日期，形如 1999年1月" value="macro_curDate_3"></ElOption>
        <ElOption label="当前日期，形如 1月1日" value="macro_curDate_4"></ElOption>
        <ElOption label="当前日期，形如 1999年" value="macro_curDate_5"></ElOption>
        <ElOption label="当前年份，形如 1999" value="macro_curDate_6"></ElOption>
        <ElOption label="当前时间，形如 12:00:00" value="macro_curDate_7"></ElOption>
        <ElOption label="当前日期 + 时间，形如 1999/01/01 12:00:00" value="macro_curDate_8"></ElOption>
        <ElOption label="当前星期中的第几天，形如 星期一" value="macro_curWeek_1"></ElOption>
        <ElOption label="当前用户角色" value="macro_curUser_1"></ElOption>
        <ElOption label="当前用户ID" value="macro_curUser_2"></ElOption>
        <ElOption label="当前用户工号" value="macro_curUser_14"></ElOption>
        <ElOption label="当前用户姓名" value="macro_curUser_3"></ElOption>
        <ElOption label="当前用户姓名 + 日期，形如 张三 1999/01/01" value="macro_curUser_4"></ElOption>
        <ElOption label="当前用户姓名 + 日期 + 时间，形如 张三 1999/01/01 12:00:00" value="macro_curUser_5"></ElOption>
        <ElOption label="当前用户部门(长名称)" value="macro_curUser_6"></ElOption>
        <ElOption label="当前用户部门(短名称)" value="macro_curUser_7"></ElOption>
        <ElOption label="年 + 当前用户部门(短名称)" value="macro_curUser_8"></ElOption>
        <ElOption label="当前用户职位" value="macro_curUser_9"></ElOption>
        <ElOption label="经办人IP地址" value="macro_curUser_10"></ElOption>
        <ElOption label="部门主管(本部门)" value="macro_curUser_11"></ElOption>
        <ElOption label="部门主管(上级部门)" value="macro_curUser_12"></ElOption>
        <ElOption label="部门主管(一级部门)" value="macro_curUser_13"></ElOption>
        <ElOption label="当前用户公司" value="macro_curUser_15"></ElOption>
        <ElOption label="表单名称" value="macro_flowForm_1"></ElOption>
        <ElOption label="业务开始日期，形如 1999/01/01" value="macro_flowForm_2"></ElOption>
        <ElOption label="业务开始日期 + 时间，形如 1999/01/01 12:00:00" value="macro_flowForm_3"></ElOption>
        <ElOption label="流水号" value="macro_flowForm_4"></ElOption>
        <!--<el-option label="文号计算器" value="macro_flowForm_5"></el-option>未写-->
        <!--<el-option label="来自SQL查询语句" value="macro_sqlQuery"></el-option>未写-->

        <!-- macro_selectData_代表需要用户去选择数据，deptList代表回调函数 -->
        <!--
 <el-option label="部门列表" value="macro_selectData_deptList"></el-option>
        <el-option label="人员列表" value="macro_selectData_userList"></el-option>
        <el-option label="角色列表" value="macro_selectData_roleList"></el-option>
        <el-option label="业务设置所有经办人列表" value="macro_selectData_flowAllNodeUserList"></el-option>
        <el-option label="本步骤设置经办人列表" value="macro_selectData_flowCurNodeUserList"></el-option> 
-->
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="是否只读">
      <ElSwitch v-model="data.readonly"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否可见">
      <ElSwitch v-model="data.display"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="详情是否显示边框">
      <ElSwitch v-model="data.showBorder"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否动态显示">
      <ElSwitch v-model="data.isShowCondition"></ElSwitch>
    </ElFormItem>
    <ElFormItem v-if="data.isShowCondition">
      <div>显隐字段</div>
      <div v-for="(item, index) in data.condition" :key="index">
        <ElInput v-model="item.conditionValue" placeholder="条件值" style="width: 89%; margin-bottom: 5px"></ElInput>
        <ElSelect
          v-model="item.controlFields"
          value-key="key"
          style="width: 89%; margin-bottom: 5px"
          multiple
          placeholder="请选择显隐字段"
          @change="handleChange(item.controlFields)"
        >
          <ElOption v-for="i in controlElement" :key="i.key" :label="i.value" :value="i"></ElOption>
        </ElSelect>
        <AIcon type="plus-circle" style="margin-left: 5px" theme="twoTone" @click="copyCondition()" />
        <AIcon
          v-if="data.condition.length > 1"
          type="minus-circle"
          style="margin-left: 5px"
          theme="twoTone"
          two-tone-color="red"
          @click="delCondition(index)"
        />
      </div>
    </ElFormItem>
    <ElFormItem label="校验">
      <br />
      是否必填：
      <ElSwitch v-model="data.required"></ElSwitch>
    </ElFormItem>
  </div>
</template>
