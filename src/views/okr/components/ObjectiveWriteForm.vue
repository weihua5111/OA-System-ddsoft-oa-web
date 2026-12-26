<script setup lang="ts">
/**
 * OKR · 新建 / 编辑目标表单
 *
 * 20261108-chenweihua：从目标管理页（原 `okr/objective/index.vue` 内联）抽成共享件。
 * <p>
 * 抽它的原因与 {@code info/news/articleColumns.ts} 同源：
 * 超级表单实例的「目标」tab 必须和目标管理页用同一份目标表单，
 * 两边各写一套必然漂移（字段集、校验口径、提交参数都会慢慢不一致），
 * 而实例 tab 的数据源是实例过滤接口，表单本身不该重写。
 *
 * 与原页面实现的差异只有一处：提交成功后向外抛业务 ID。
 * 实例 tab 需要拿到新目标的 ID 去补挂实例关联（`/superform/instance/{id}/record/link`），
 * 而原页面自己刷新列表即可，不需要这个 ID。
 */
import { computed, reactive, ref, watch } from 'vue';
import type { UploadFileInfo } from 'naive-ui';
import { createKeyResultWithPlan, createObjective, updateObjective } from '@/service/api/okr';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import FileUpload from '@/components/custom/file-upload.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import OkrWriteDrawer from '@/views/okr/components/OkrWriteDrawer.vue';
import ObjectiveKrQuickRows from '@/views/okr/components/ObjectiveKrQuickRows.vue';
import { serializeAttachments, toUploadFileList } from '@/views/okr/utils/attach';
import { parsePeople, peopleNames, serializePeople } from '@/views/okr/utils/people';
import { notifyError, notifyWarn } from '@/views/okr/utils/notify';
import {
  KR_TYPE_LABEL,
  OBJECTIVE_VISIBILITY_DEFAULT,
  OBJECTIVE_VISIBILITY_LABEL,
  OBJECTIVE_VISIBILITY_ORDER
} from '@/types/api/okr';
import type {
  KrDirection,
  KrType,
  ObjectiveVisibility,
  OkrCycle,
  OkrObjective,
  OkrObjectiveCmd,
  OkrTeam
} from '@/types/api/okr';
import type { OkrPerson } from '@/views/okr/utils/people';
import type { DeptItem } from '@/components/DeptSelectorModal.vue';

const props = withDefaults(
  defineProps<{
    /** 弹框显隐（受控） */
    show: boolean;
    /** 编辑对象；null / undefined 表示新建 */
    objective?: OkrObjective | null;
    /** 周期候选（组件自己过滤掉已归档周期） */
    cycles: OkrCycle[];
    /** 部门候选，用于编辑回显时按 deptId 找部门名 */
    teams?: OkrTeam[];
    /** 上级目标候选；由调用方按「同周期 + 排除自身子树」过滤后传入 */
    parentOptions?: Array<{ label: string; value: string }>;
    /** 新建时的默认周期 */
    defaultCycleId?: string;
    /** 新建时的默认归属部门 */
    defaultDeptId?: string;
    /** 新建时的默认上级（对齐树里「加子目标」用） */
    initialParentId?: string;
  }>(),
  {
    objective: null,
    teams: () => [],
    parentOptions: () => [],
    defaultCycleId: '',
    defaultDeptId: '',
    initialParentId: ''
  }
);

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  /** 保存成功：新��时是新目标 ID，编辑时是被编辑目标的 ID */
  (e: 'saved', objectiveId: string): void;
}>();

const submitting = ref(false);

/**
 *  表单类型按 `OkrObjectiveCmd` 的字段收窄来写，不靠字符串字面量推断：
 * 后端 `objectiveType` 是 `KrType`、`visibility` 是六档码值，
 * 而 reactive 会把它们推断成 `string`，提交时 TS2322「string 不能赋给 KrType/ObjectiveVisibility」。
 */
interface ObjectiveForm {
  title: string;
  cycleId: string;
  ownerId: string;
  /** 负责人姓名，仅用于只读输入框回显，不提交（后端 @Translation 回填） */
  ownerName: string;
  parentId: string;
  deptId: string;
  /** 部门名称，仅用于只读输入框回显，不提交 */
  deptName: string;
  objectiveType: KrType;
  weight: number;
  /**
   * 可见性档位（需求 8）。取代了原先的「对外公开」开关：`is_public` 由后端按档位反推
   * （只有 public_wall 为 '1'），界面上留两个入口等于让同一个事实有两份说法。
   */
  visibility: ObjectiveVisibility;
  sortOrder: number;
  description: string;
}

const form = reactive<ObjectiveForm>({
  title: '',
  cycleId: '',
  ownerId: '',
  ownerName: '',
  parentId: '',
  deptId: '',
  deptName: '',
  objectiveType: 'committed',
  weight: 0,
  visibility: OBJECTIVE_VISIBILITY_DEFAULT,
  sortOrder: 0,
  description: ''
});

/** 附件与表单分开存：NInput 字段是标量，附件是上传组件的文件列表，提交时再序列化成 attach_json */
const attachFiles = ref<UploadFileInfo[]>([]);

/**
 * 参与人 / 抄送人 / 指定成员名单都按数组单独存：它们是多选结果（不是标量），
 * 直接塞进 reactive 表单会丢掉「删掉某一个人」这类操作；前两份提交时序列化成 JSON 文本，
 * 指定成员那份提交成 id 数组（后端存关联表，不存快照姓名）。
 */
const participants = ref<OkrPerson[]>([]);
const ccPeople = ref<OkrPerson[]>([]);
const specifiedMembers = ref<OkrPerson[]>([]);
/**
 *  名单是否「可信」：只有从后端带回了 collaboratorIds，或用户在本弹框里选过人，
 * 才提交 collaboratorIds 覆盖后端名单。
 * 实例 tab 之类的数据源不带协作人名单，若一律提交就会把别人已有的指定成员清空——
 * 这类「改标题顺手清空名单」的丢数据，界面上完全看不出来。
 */
const specifiedRosterKnown = ref(false);
/**
 *  档位是否可信（与 specifiedRosterKnown 同一类问题，同一类防误写）。
 * 新建时当然可信；编辑时只有数据源真的带回 `visibility` 才算可信 ——
 * 实例 tab 的目标行来自超级表单的记录投影，没带这一列，照样提交 `dept_sub`
 * 就等于「打开改个标题，把别人的『仅自己可见』变成全部门可见」。
 * 用户在上下拉里亲手选过一次也算可信：他的选择就是新答案。
 */
const visibilityKnown = ref(false);
type PeopleTarget = 'participant' | 'cc' | 'specified';
/** 多选人员选择器只有一个实例，用这个标记决定这次回填到哪一份名单 */
const peopleTarget = ref<PeopleTarget>('participant');

/**
 * 负责人 / 归属部门走选择器组件：NSelect 平铺下拉在人员多时要翻几百项，
 * 部门也只能选到本团队列表里的项；选择器带组织树 + 搜索。
 * 注：这些状态 / 回调必须放在 form 之后，项目 ESLint 的 no-use-before-define 对函数体同样生效。
 */
const showDeptSelector = ref(false);
/** 人员选择器是命令式弹框（组件内部管理显隐），只能通过 ref.show() 打开 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
/** 参与人 / 抄送人 / 指定成员共用的多选人员选择器（与负责人选择器分开，避免 limit=1 把名单裁成一个人） */
const peopleSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
/** 部门选择器受控回显值（单选），只在打开时按当前 deptId 塞入一条 */
const deptSelected = ref<DeptItem[]>([]);

/** 快速录入的 KR 行（只在新建模式渲染）；弹框关闭后子组件被卸载，取不到就按「没填」处理 */
const krRowsRef = ref<InstanceType<typeof ObjectiveKrQuickRows> | null>(null);

/** 已归档周期只读（后端 assertCycleWritable 直接拒），选到提交只会报错，校验放在选项层 */
const writableCycles = computed(() => props.cycles.filter(c => c.status !== 'archived'));
const typeOptions: Array<{ label: string; value: KrType }> = [
  { label: KR_TYPE_LABEL.committed, value: 'committed' },
  { label: KR_TYPE_LABEL.aspirational, value: 'aspirational' }
];
/** 可见性选项：顺序即「由窄到宽」，最后一档会同时把目标推上公开墙 */
const visibilityOptions = OBJECTIVE_VISIBILITY_ORDER.map(code => ({
  label: OBJECTIVE_VISIBILITY_LABEL[code],
  value: code
}));

function openUserSelector(): void {
  userSelectorRef.value?.show();
}

function openDeptSelector(): void {
  deptSelected.value = form.deptId
    ? [
        {
          id: form.deptId,
          key: form.deptId,
          name: form.deptName,
          title: form.deptName
        }
      ]
    : [];
  showDeptSelector.value = true;
}

/** 选择器回调：只取第一条，目标负责人唯一，多人共责等于无人负责 */
function handleUserConfirm(users: Array<{ id: string | number; name: string }>): void {
  const first = users[0];
  if (!first) return;
  form.ownerId = String(first.id);
  form.ownerName = first.name;
}

/** 部门 id 可能是雪花字符串，全程按字符串承载，不做数值转换（会丢精度） */
function handleDeptConfirm(depts: DeptItem[]): void {
  const first = depts[0];
  form.deptId = first ? String(first.deptId ?? first.id) : '';
  form.deptName = first?.name ?? '';
}

/** 三份名单按 target 取当前值：写成 if 链而不是嵌套三元，读起来不用回溯条件 */
function currentPeopleList(target: PeopleTarget): OkrPerson[] {
  if (target === 'participant') return participants.value;
  if (target === 'cc') return ccPeople.value;
  return specifiedMembers.value;
}

/**
 * 打开参与人 / 抄送人 / 指定成员选择器。
 * 带入当前名单是为了「再次点击时还能看到已选的人」，否则每次打开都从空开始，
 * 用户会以为选择被清空了。
 */
function openPeopleSelector(target: PeopleTarget): void {
  peopleTarget.value = target;
  peopleSelectorRef.value?.show(currentPeopleList(target));
}

/** 选择器回调：三份名单都可以是多人，按 peopleTarget 回填 */
function handlePeopleConfirm(users: Array<{ id: string | number; name: string }>): void {
  const list: OkrPerson[] = users.map(user => ({
    id: String(user.id),
    name: user.name
  }));
  if (peopleTarget.value === 'participant') {
    participants.value = list;
  } else if (peopleTarget.value === 'cc') {
    ccPeople.value = list;
  } else {
    specifiedMembers.value = list;
    // 用户亲手选过，这份名单就是完整真相，可以整份覆盖后端
    specifiedRosterKnown.value = true;
  }
}

function setObjectiveType(value: string | number): void {
  form.objectiveType = value === 'aspirational' ? 'aspirational' : 'committed';
}

/**
 * NSelect 回传的是宽类型，按档位表收窄。
 * 未知码值直接忽略（绝不落进 cmd）：后端 `ofCode` 对未知值按「未声明」处理，
 * 前端跟着猜一个档位只会把「数据里到底是哪档」这件事彻底搅浑。
 */
function setVisibility(value: string | number): void {
  const code = String(value) as ObjectiveVisibility;
  if (!OBJECTIVE_VISIBILITY_ORDER.includes(code)) return;
  form.visibility = code;
  // 用户亲手选过，这一档就是要写进后端的新答案
  visibilityKnown.value = true;
}

/** 部门回显名称：优先用选择器刚选中的名字，其次按 deptId 在团队列表里找（编辑打开时 teams 可能还没回来） */
const deptDisplayName = computed(() => {
  if (form.deptName) return form.deptName;
  return props.teams.find(team => team.id === form.deptId)?.name ?? '';
});

/** 参与人 / 抄送人只读输入框的回显文本（点击后打开多选人员选择器） */
const participantNames = computed(() => peopleNames(participants.value));
const ccNames = computed(() => peopleNames(ccPeople.value));

/**
 * 指定成员输入框的回显文本。
 *  后端协作人表只存 user_id（`@Translation` 不支持 List 字段），重开编辑时拿不到姓名，
 * 这时只显示人数：把 19 位雪花 id 铺在界面上既读不出信息，也容易被误认成工号。
 * 姓名在用户重新选择时由人员选择器带出。
 */
const specifiedNames = computed(() => {
  const list = specifiedMembers.value;
  if (list.length === 0) return '';
  return list.every(item => item.name) ? peopleNames(list) : `已指定 ${list.length} 人`;
});

function resetForm(): void {
  form.title = '';
  form.cycleId = props.defaultCycleId;
  form.ownerId = '';
  form.ownerName = '';
  form.parentId = '';
  form.deptId = props.defaultDeptId;
  form.deptName = '';
  form.objectiveType = 'committed';
  form.weight = 0;
  form.visibility = OBJECTIVE_VISIBILITY_DEFAULT;
  form.sortOrder = 0;
  form.description = '';
  attachFiles.value = [];
  participants.value = [];
  ccPeople.value = [];
  specifiedMembers.value = [];
  specifiedRosterKnown.value = false;
  // 新建：表单里的默认档就是要落库的档，没有「后端已有值」需要保护
  visibilityKnown.value = true;
  krRowsRef.value?.reset();
}

/**
 * 每次打开弹框都重置一次表单：
 * 编辑态回填目标自身的字段，新建态回到默认值 —— 否则上一次编辑残留的附件 / 参与人会带进新目标。
 */
watch(
  () => props.show,
  show => {
    if (!show) return;
    const target = props.objective;
    if (!target) {
      resetForm();
      form.parentId = props.initialParentId;
      return;
    }
    form.title = target.title;
    form.cycleId = target.cycleId;
    form.ownerId = target.ownerId;
    form.ownerName = target.ownerName ?? '';
    form.parentId = target.parentId === '0' ? '' : target.parentId;
    form.deptId = target.deptId ?? '';
    form.deptName = '';
    form.objectiveType = target.objectiveType ?? 'committed';
    form.weight = target.weight;
    // 只有数据源真的带回 visibility 才认为档位可信（实例 tab 的记录投影没这一列，见 visibilityKnown）
    visibilityKnown.value = Boolean(target.visibility);
    form.visibility = target.visibility ?? OBJECTIVE_VISIBILITY_DEFAULT;
    form.sortOrder = target.sortOrder;
    form.description = target.description ?? '';
    attachFiles.value = toUploadFileList(target.attachJson);
    participants.value = parsePeople(target.participantJson);
    ccPeople.value = parsePeople(target.ccJson);
    // 只有数据源真的带回 collaboratorIds（而不是「没这个字段」）才认为名单可信，见 ref 上的说明
    specifiedRosterKnown.value = Array.isArray(target.collaboratorIds);
    specifiedMembers.value = (target.collaboratorIds ?? []).map(id => ({ id: String(id), name: '' }));
  }
);

/** 起止值直接决定方向：目标高于起始是「越大越好」，低于是「越小越好」，相等只能算「维持」 */
function inferDirection(start: number, target: number): KrDirection {
  if (target > start) return 'increase';
  if (target < start) return 'decrease';
  return 'maintain';
}

/**
 * 随目标一起把快速录入的 KR 建出来（只在新建目标时走这里）。
 *
 * 三条刻意的取舍：
 * 1. 逐条串行，不并发。后端校验「同一目标下权重之和 ≤ 100」，并发写入时各请求读到的
 *    已有权重互相看不见，四条 KR 一起提交会集体通过或集体撞墙，结果不可预期；串行才有确定顺序。
 * 2. 任一条失败就停下来，并把后端的原话抛给用户。继续往下建只会让「第几条失败」越来越难说清，
 *    而失败的行几乎必然连带后面所有行（同一条校验）。
 * 3. 失败不阻断 `emit('saved')`：目标此时已经落库，列表必须刷新，
 *    否则用户看不到刚建出来的目标，会以为整次提交没发生而再点一次。
 */
async function createQuickKeyResults(objectiveId: string): Promise<void> {
  const drafts = krRowsRef.value?.drafts() ?? [];
  if (drafts.length === 0) return;
  for (let index = 0; index < drafts.length; index += 1) {
    const draft = drafts[index];
    try {
      // eslint-disable-next-line no-await-in-loop -- 必须串行，见上方注释：并发时读不到彼此刚写入的权重
      await createKeyResultWithPlan({
        objectiveId,
        title: draft.title,
        ownerId: form.ownerId,
        deptId: form.deptId || undefined,
        startValue: draft.startValue,
        targetValue: draft.targetValue,
        unit: draft.unit || undefined,
        weight: draft.weight,
        metricType: 'numeric',
        direction: inferDirection(draft.startValue, draft.targetValue),
        sortOrder: index,
        // 20261110-chenweihua（计划层）：产品规则「新建 KR 必带 ≥1 计划、每计划 ≥1 支撑任务」
        // 由后端 createWithPlans 同事务强制（旧 create 端点不校验，是给目标内联建 KR 之外的
        // 历史链路留的口子，这里不借用，否则快速录入出来的 KR 永远进不了 /okr/gantt 四级表）。
        // 快速录入的语义是「先把指标框架敲下来」，没有逐条填计划的交互，因此这里按
        // 「一条 KR → 一项同名计划 → 一项同名任务」补最小可用的一层，名称与负责人随 KR 继承，
        // 用户随后在 KR 详情即可改标题、拆窗口、加任务；不写这层，四级列表里这些 KR 会整行缺失。
        // 快速录入的同名计划/任务不带 krId，由后端 createWithPlans 回填；提交边界按后端载荷放宽
        plans: [{ title: draft.title, tasks: [{ title: draft.title }] }] as any
      });
    } catch (error) {
      notifyError(error);
      return;
    }
  }
}

/**
 *  权重合计不在这里阻断：同一父节点下权重之和为 100 是「最终态」要求，
 * 分批录入时暂时不满 100 是合法的。后端会拒「同一父下超 100」，由 notifyError 如实呈现。
 */
async function submitWrite(): Promise<void> {
  if (!form.title.trim()) {
    notifyWarn('请填写目标标题');
    return;
  }
  if (!form.ownerId) {
    notifyWarn('请选择负责人');
    return;
  }
  if (!form.cycleId) {
    notifyWarn('请选择所属周期');
    return;
  }
  // 「指定成员可见」却一个人都没选，落库后只有作者自己能看见，与「仅自己可见」无异；
  // 与其存出一个谁也读不出意图的档位，不如在提交前拦住。
  if (form.visibility === 'specified' && specifiedMembers.value.length === 0) {
    notifyWarn('「指定成员可见」需要先选择成员');
    return;
  }
  const cmd: OkrObjectiveCmd = {
    cycleId: form.cycleId,
    parentId: form.parentId || '0',
    title: form.title.trim(),
    description: form.description.trim() || undefined,
    ownerId: form.ownerId,
    deptId: form.deptId || undefined,
    weight: form.weight,
    objectiveType: form.objectiveType,
    /**
     * 可见性两列一律「不可信就不带键」，而不是带一个 undefined：
     *  档位由后端按 `visibility` 反推 `is_public`（只有 public_wall 会进公开墙），
     * 名单是全量覆盖，两者都是「null = 这一列不动」。带键的 undefined 在 JSON 序列化后才等价，
     * 但源码里省掉键才能让上面的判定在读代码时就和线上载荷一致，也不用依赖序列化行为。
     */
    ...(visibilityKnown.value ? { visibility: form.visibility } : null),
    ...(specifiedRosterKnown.value ? { collaboratorIds: specifiedMembers.value.map(item => item.id) } : null),
    sortOrder: form.sortOrder,
    // 编辑时总是提交完整附件数组，"[]" 表示用户把附件删光了，后端据此显式清空
    attachJson: serializeAttachments(attachFiles.value),
    // 参与人 / 抄送人同样整份覆盖："[]" 表示用户清空了名单
    participantJson: serializePeople(participants.value),
    ccJson: serializePeople(ccPeople.value)
  };
  submitting.value = true;
  try {
    const editingId = props.objective?.id;
    if (editingId) {
      // 后端 update 是整行覆盖：可写列必须全量提交，漏带的列会被写成 null
      await updateObjective({ ...cmd, id: editingId });
      emit('saved', editingId);
    } else {
      // createObjective 返回 ApiResult<string>，业务 ID 在 data 里（不是整个包装对象）
      const res = await createObjective(cmd);
      const objectiveId = res.data;
      // 目标建成功才建 KR：反过来（先建 KR 再建目标）一旦目标校验失败就留下一批无主的 KR 脏数据
      await createQuickKeyResults(objectiveId);
      emit('saved', objectiveId);
    }
    emit('update:show', false);
  } catch (error) {
    notifyError(error);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <OkrWriteDrawer
    :show="show"
    mode="modal"
    width="1040px"
    :title="objective ? '编辑目标' : '新建目标'"
    :submitting="submitting"
    @update:show="emit('update:show', $event)"
    @submit="submitWrite"
  >
    <!--
      「标签在左、控件在右」的三列网格：纵向单列时一屏只能看到四五个字段，
      目标一共 9 个属性，用户要反复上下滚；三列能在一屏内填完。
    -->
    <NForm class="objective-write-form" label-placement="left" label-width="112" :show-feedback="false">
      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <!-- 标题是主字段，独占一行，避免长标题被压成一行省略号 -->
        <NGridItem :span="3">
          <NFormItem label="目标标题">
            <NInput
              :value="form.title"
              placeholder="一句话可衡量的目标，如「版本按期交付率达到 95%」"
              @update:value="form.title = $event"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="所属周期">
            <NSelect
              :value="form.cycleId"
              :options="writableCycles.map(c => ({ label: c.cycleName, value: c.id }))"
              :disabled="!!objective"
              placeholder="已归档周期不可选"
              @update:value="form.cycleId = $event"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="负责人">
            <!-- 只读输入框只做回显，点击打开人员选择器（带组织树与搜索） -->
            <NInput
              class="objective-write-form__picker"
              :value="form.ownerName"
              placeholder="点击选择负责人"
              readonly
              @click="openUserSelector"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="类型">
            <NSelect :value="form.objectiveType" :options="typeOptions" @update:value="setObjectiveType" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="上级目标">
            <NSelect
              :value="form.parentId || null"
              :options="parentOptions"
              clearable
              filterable
              placeholder="留空表示顶层目标"
              @update:value="form.parentId = $event || ''"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="归属部门">
            <NInput
              class="objective-write-form__picker"
              :value="deptDisplayName"
              placeholder="留空则不限部门"
              readonly
              @click="openDeptSelector"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="权重（0-100）">
            <NInputNumber
              :value="form.weight"
              :min="0"
              :max="100"
              :step="5"
              class="objective-write-form__field"
              @update:value="form.weight = $event ?? 0"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="排序号">
            <NInputNumber
              :value="form.sortOrder"
              :min="0"
              class="objective-write-form__field"
              @update:value="form.sortOrder = $event ?? 0"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem :span="2">
          <NFormItem label="可见性">
            <!--
              六档由窄到宽（需求 8）。这里不再放「对外公开」开关：
              is_public 是后端按档位反推的结果（只有 public_wall 为 '1'），
              两个控件写同一个事实必然出现「开关关着、档位却是公开墙」这种自相矛盾的数据。
            -->
            <NSelect :value="form.visibility" :options="visibilityOptions" @update:value="setVisibility" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem v-if="form.visibility === 'specified'" label="指定成员">
            <!-- 收窄档：除了负责人/创建人，只有名单内的人能看，部门与上级经理的既有放行都会被它盖掉 -->
            <NInput
              class="objective-write-form__picker"
              :value="specifiedNames"
              placeholder="点击选择可见成员"
              readonly
              @click="openPeopleSelector('specified')"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="参与人">
            <!-- 多选人员选择器。参与人可新建该目标下的 KR -->
            <NInput
              class="objective-write-form__picker"
              :value="participantNames"
              placeholder="点击选择参与人（可多选）"
              readonly
              @click="openPeopleSelector('participant')"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem :span="3">
          <NFormItem label="抄送人">
            <!-- 抄送人只接收通知，不参与协作、不获得写权限 -->
            <NInput
              class="objective-write-form__picker"
              :value="ccNames"
              placeholder="点击选择抄送人（可多选）"
              readonly
              @click="openPeopleSelector('cc')"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem :span="3">
          <NFormItem label="目标描述">
            <NInput
              :value="form.description"
              type="textarea"
              :rows="3"
              placeholder="背景与衡量口径"
              @update:value="form.description = $event"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem v-if="!objective" :span="3">
          <!--
            只有新建目标时才给快速录入：编辑态的目标下面通常已经挂着 KR，
            而这些行的权重是「平分 100」算出来的，直接追加会把已有 KR 的权重之和顶过 100（后端必拒）。
            编辑态要补 KR，走 KR 页的新建，那里能看到已有权重再分配。
          -->
          <ObjectiveKrQuickRows ref="krRowsRef" />
        </NGridItem>
        <NGridItem :span="3">
          <NFormItem label="附件">
            <!-- 上传成功后文件信息随目标一起提交（attach_json），编辑时按 ossId/url 回显 -->
            <!-- 本项目 ESLint 禁带参 v-model，故拆成 :file-list + @update -->
            <FileUpload :file-list="attachFiles" :max="3" @update:file-list="attachFiles = $event" />
          </NFormItem>
        </NGridItem>
      </NGrid>
    </NForm>

    <!-- 人员 / 部门选择器：z-index 必须盖过外层 1040px 弹框（naive 默认 1200 会被压住） -->
    <UserSelector ref="userSelectorRef" :limit="1" :z-index="4000" @confirm="handleUserConfirm" />
    <!-- 参与人 / 抄送人 / 指定成员共用：limit=0 表示不限人数 -->
    <UserSelector ref="peopleSelectorRef" :limit="0" :z-index="4000" @confirm="handlePeopleConfirm" />
    <DeptSelectorModal
      :visible="showDeptSelector"
      :model-value="deptSelected"
      :single="true"
      :z-index="4000"
      @update:visible="showDeptSelector = $event"
      @update:model-value="deptSelected = $event"
      @confirm="handleDeptConfirm"
    />
  </OkrWriteDrawer>
</template>

<style scoped>
/*
 * 表单的纵向间距：:show-feedback="false" 关掉了 Naive UI 的校验反馈区，
 * 而默认那点字段间距正是由这块固定高度的反馈区撑出来的 —— 实测关掉后 N 个 NFormItem 相邻间隙全是 0px。
 * 这里用 flex gap 把节奏显式补回来，比 margin-bottom 少一条 last-child 归零规则。
 */
.objective-write-form {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
}

.objective-write-form__field {
  width: 100%;
}

/* 只读输入框即选择器入口：给手型光标，否则用户不知道能点 */
.objective-write-form__picker {
  width: 100%;
  cursor: pointer;
}
</style>
