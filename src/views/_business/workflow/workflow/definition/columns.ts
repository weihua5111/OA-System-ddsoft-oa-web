/**
 * 流程定义列表的表格列定义。
 *
 * 依赖：Vue 的 h()、naive-ui 的表格/按钮组件、FlowDefinition 行类型。
 * 被依赖：definition/index.vue（唯一调用方）。
 * 约束：本文件只做「行 -> VNode」的渲染，不持有任何业务状态；
 *   需要读在途状态（按钮 loading）时一律通过 ctx 传入的 ref 读取，
 *   需要触发动作时一律经 ctx.actions 回调，避免与页面产生隐式耦合。
 *
 * 为什么单独成文件：这段渲染代码占了原 index.vue 的近 1/5（约 280 行），
 * 且全部是 h() 调用，是本页最容易写错、也最需要单独审阅的一段；
 * 抽出来之后页面只保留「状态 + 动作 + 模板」，两边都可读。
 */
import type { Ref } from 'vue';
import { h } from 'vue';
import { NButton, NCheckbox, NDropdown, NPopconfirm, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns, DropdownOption } from 'naive-ui';
import type { FlowDefinition } from '@/service/api/workflow/types';
import Icon from '@/components/common/Icon.vue';

/**
 * 行数据的实际形状：老接口除 FlowDefinition 已声明的字段外，还会下发 catename
 * （业务分类的旧字段名，新接口叫 categoryName）。
 * 用交叉类型补齐而不是 `as any`，避免为读一个旧字段把整行类型丢掉。
 */
type DefinitionRow = FlowDefinition & { catename?: string };

export interface DefinitionColumnsContext {
  /** 分页状态：序号列要按「当前页起始偏移」编号，必须读实时值 */
  pagination: { page: number; pageSize: number };
  /** 行内按钮的在途状态：render 在 NDataTable 内部执行，取值时才读 .value */
  submitting: {
    restore: Ref<boolean>;
    purge: Ref<boolean>;
    undeploy: Ref<boolean>;
    externalUse: Ref<boolean>;
  };
  /** 更多下拉的在途状态：只用来让当前行按钮转圈并吃掉重复点击 */
  moreDropdown: { loading: Ref<boolean>; record: Ref<FlowDefinition | null> };
  /**
   * 20261127-chenweihua：「操作」列宽（px）。
   * 由页面测量本页按钮实际宽度后传入（actionColWidth），不再写死 440：
   * 按钮数随流程状态变化（草稿少、已删除行只有两个），写死不是换行就是留白。
   */
  actionColWidth: number;
  hasRole: (role: string) => boolean;
  buildExternalStartUrl: (row: FlowDefinition) => string;
  getMenuOptions: (row: FlowDefinition) => DropdownOption[];
  actions: {
    edit: (row: FlowDefinition) => void;
    publish: (row: FlowDefinition) => void;
    unpublish: (row: FlowDefinition) => void;
    stepSetting: (row: FlowDefinition) => void;
    hallConfig: (row: FlowDefinition) => void;
    simpleFlowEditor: (row: FlowDefinition) => void;
    restore: (row: FlowDefinition) => void;
    purge: (row: FlowDefinition) => void;
    toggleExternalUse: (row: FlowDefinition) => void;
    getExternalUseAddress: (row: FlowDefinition) => void;
    moreSelect: (key: string, row: FlowDefinition) => void;
  };
}

export function createDefinitionColumns(ctx: DefinitionColumnsContext): DataTableColumns<FlowDefinition> {
  const { pagination, submitting, moreDropdown, hasRole, buildExternalStartUrl, getMenuOptions, actions } = ctx;

  return [
    {
      title: '序号',
      key: 'index',
      width: 60,
      render: (_row, index) => (pagination.page - 1) * pagination.pageSize + index + 1
    },
    {
      title: '业务名称',
      key: 'name',
      minWidth: 180,
      ellipsis: { tooltip: true },
      render: row =>
        h(
          'span',
          {
            style: {
              color: row.isDeleted ? '#ff4d4f' : 'inherit',
              textDecoration: row.isDeleted ? 'line-through' : 'none',
              fontWeight: row.isDeleted ? 'bold' : 'normal'
            }
          },
          row.name
        )
    },
    {
      title: '版本号',
      key: 'version',
      width: 80,
      render: row => h('span', { style: { color: row.isDeleted ? 'red' : 'inherit' } }, `v${row.version}`)
    },
    {
      title: '业务状态',
      key: 'status',
      width: 100,
      render: row => {
        if (row.isDeleted) return h(NTag, { type: 'default', size: 'small' }, () => '已删除');
        // 兼容 Integer (0/1) 和 String ('draft'/'published') 两种后端状态值：
        // FlowDefinition.status 声明为字符串字面量联合，但历史数据是数字。
        // 用 as unknown 中转成联合类型，避免 const 被初始值窄化回纯字符串。
        const rawStatus = row.status as unknown as string | number;
        const statusMap: Record<string, { type: 'success' | 'warning' | 'error'; label: string }> = {
          published: { type: 'success', label: '已发布' },
          draft: { type: 'warning', label: '草稿' },
          suspended: { type: 'error', label: '已挂起' }
        };
        // 兼容旧 Integer 值：0 -> draft, 1 -> published。
        // 用 if 链而不是嵌套三元：这段归一化有三种输入形态，嵌套三元可读性差且已有 lint 告警。
        let normalizedStatus = String(rawStatus);
        if (rawStatus === 'published' || rawStatus === 1) {
          normalizedStatus = 'published';
        } else if (rawStatus === 'draft' || rawStatus === 0) {
          normalizedStatus = 'draft';
        }
        const statusConfig = statusMap[normalizedStatus] || { type: 'warning', label: '草稿' };
        return h(NTag, { type: statusConfig.type, size: 'small' }, () => statusConfig.label);
      }
    },
    {
      title: '业务分类',
      key: 'catename',
      width: 120,
      ellipsis: { tooltip: true },
      render: row => (row as DefinitionRow).catename || row.categoryName || '-'
    },
    {
      title: '创建人',
      key: 'creatorName',
      width: 120,
      ellipsis: { tooltip: true }
    },
    {
      title: '创建日期',
      key: 'createTime',
      width: 170,
      ellipsis: { tooltip: true }
    },
    {
      title: '管理部门',
      key: 'deptName',
      width: 140,
      ellipsis: { tooltip: true }
    },
    {
      title: '外部使用',
      key: 'externalUse',
      // 20261102-120 → 160：勾选后开关下方要多显示一行「新建流程 URL」，
      // 120px 里一条 URL 只能剩两三个字符，等于没显示；加宽到能看清主体路径。
      width: 160,
      align: 'center',
      render: row => {
        if (row.isDeleted) return h('span', { style: { color: 'red' } }, '-');
        // 与旧前端一致：使用 checkbox 形式，上下两行——第一行是开关 + 「获取地址」，
        // 第二行在勾选后才出现，是外部用户免登录直接发起本流程的地址。
        const enabled = row.externalUse === 1;
        const url = enabled ? buildExternalStartUrl(row) : '';
        // 外层用内联样式（不用 scoped class）：表格列的 render 在 NDataTable 内部执行，
        // 页面的 <style scoped> 的 data-v 选择器打不到这些节点，只有内联样式和全局工具类可靠生效。
        return h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' } }, [
          h('div', { class: 'flex items-center justify-center' }, [
            h(NCheckbox, {
              modelValue: enabled,
              // 20261104-chenweihua：NCheckbox 没有 loading，切换在途时置灰，避免看起来能连点
              disabled: row.version === 0 || submitting.externalUse.value,
              'onUpdate:modelValue': () => actions.toggleExternalUse(row)
            }),
            enabled
              ? h(
                  'span',
                  {
                    class: 'text-primary cursor-pointer ml-2',
                    style: { color: 'var(--wfd-primary)' },
                    onClick: (e: Event) => {
                      e.stopPropagation();
                      actions.getExternalUseAddress(row);
                    }
                  },
                  '获取地址'
                )
              : null
          ]),
          // 新建流程 URL：href 就是完整地址，外部用户新标签打开即可匿名提交。
          // rel="noopener" 防止外部页拿到 window.opener 反向操控内部系统页面；
          // 显示文本去掉协议前缀，配合 ellipsis 在窄列里仍能读出主体路径，
          // title 给完整 URL（hover 见全文，需要复制走「获取地址」弹窗）。
          enabled
            ? h(
                'a',
                {
                  href: url,
                  target: '_blank',
                  rel: 'noopener',
                  title: url,
                  style: {
                    display: 'block',
                    maxWidth: '150px',
                    fontSize: '11px',
                    lineHeight: '14px',
                    color: 'var(--wfd-primary)',
                    textDecoration: 'none',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  },
                  onClick: (e: Event) => e.stopPropagation()
                },
                url.replace(/^https?:\/\//, '')
              )
            : null
        ]);
      }
    },
    {
      title: '操作',
      key: 'actions',
      // 2026-11-02 360 → 440：「画流程图」提升为一级按钮；
      // 2026-11-07 440 → 510 → 440：新增「流程图」（极简编辑器）后，又把「画流程图」收进
      // 极简编辑器右上角（改名「完成流程图编辑器」），按钮总数回到原来，列宽随之复位。
      // 列宽不够会把「更多」挤到第二行，破坏 fixed-right 列的单行对齐。
      // 20261127-chenweihua：宽度由页面实测回填（见 ctx.actionColWidth），不再写死
      width: ctx.actionColWidth,
      fixed: 'right',
      align: 'center',
      render: row => {
        // 判断是否为草稿状态（兼容 Integer 0 / String 'draft' / version === 0）
        const rawStatus = row.status as unknown as string | number;
        const isDraft = rawStatus === 'draft' || rawStatus === 0 || row.version === 0;

        // 已删除行：只给【恢复】和【彻底删除】
        if (row.isDeleted) {
          return h(NSpace, { size: 'small', wrap: false }, () => [
            h(
              NPopconfirm,
              {
                // 20261104-chenweihua：恢复在途时确认按钮转圈（NButton 的 loading 同时会吞掉点击）
                positiveButtonProps: { loading: submitting.restore.value },
                onPositiveClick: () => actions.restore(row)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'success' }, () => '恢复'),
                default: () => `确认恢复「${row.name}」？`
              }
            ),
            hasRole('superadmin') || hasRole('admin')
              ? h(
                  NPopconfirm,
                  {
                    // 20261104-chenweihua：彻底删除在途时确认按钮转圈
                    positiveButtonProps: { loading: submitting.purge.value },
                    onPositiveClick: () => actions.purge(row)
                  },
                  {
                    trigger: () => h(NButton, { size: 'small', type: 'error' }, () => '彻底删除'),
                    default: () =>
                      `⚠️ 彻底删除后，流程定义、所有实例、审批记录、附件等所有关联数据将 100% 从数据库中永久清除且不可恢复！\n\n确认彻底删除「${row.name}」吗？`
                  }
                )
              : null
          ]);
        }

        // 正常行：发布/取消发布、编辑、步骤、使用帮助、流程图、更多
        return h(NSpace, { size: 'small', wrap: false }, () => [
          isDraft
            ? h(
                NPopconfirm,
                { onPositiveClick: () => actions.publish(row) },
                {
                  trigger: () =>
                    h(NButton, { size: 'small', type: 'success', disabled: row.isDeleted }, () => '发布业务'),
                  default: () => `确认将「${row.name}」发布为流程？`
                }
              )
            : h(
                NPopconfirm,
                {
                  // 20261104-chenweihua：取消发布在途时确认按钮转圈
                  positiveButtonProps: { loading: submitting.undeploy.value },
                  onPositiveClick: () => actions.unpublish(row)
                },
                {
                  trigger: () =>
                    h(NButton, { size: 'small', type: 'warning', disabled: row.isDeleted }, () => '取消发布'),
                  default: () => `确认将「${row.name}」取消发布并回退为草稿？`
                }
              ),
          h(NButton, { size: 'small', type: 'primary', onClick: () => actions.edit(row) }, () => '编辑'),
          h(
            NButton,
            { size: 'small', type: 'info', disabled: isDraft, onClick: () => actions.stepSetting(row) },
            () => '步骤'
          ),
          // 2026-11-03：「引导」按钮已注释，与「使用帮助」（独立配置页 /workflow/workflow/hall-config）功能重复。
          h(
            NButton,
            { size: 'small', type: 'success', ghost: true, onClick: () => actions.hallConfig(row) },
            () => '使用帮助'
          ),
          // 2026-11-07：极简流程图编辑器入口。它是「极简版」，不是完整 BPMN 设计器的替换：
          // 只画开始 / 用户任务 / 结束 + 连线，适合简单流程；网关、并行、服务任务等复杂流程
          // 仍要用完整编辑器，入口已移到极简页面右上角「完成流程图编辑器」按钮。
          h(
            NButton,
            { size: 'small', type: 'primary', ghost: true, onClick: () => actions.simpleFlowEditor(row) },
            () => '流程图'
          ),
          // 更多下拉菜单（根据状态显示不同选项）
          h(
            NDropdown,
            {
              trigger: 'click',
              options: getMenuOptions(row),
              onSelect: (key: string) => actions.moreSelect(key, row)
            },
            {
              default: () =>
                h(
                  NButton,
                  {
                    size: 'small',
                    type: 'default',
                    // 20261104-chenweihua：删除/恢复/彻底删除走这个下拉，在途时本行按钮转圈并吃掉点击
                    loading: moreDropdown.loading.value && moreDropdown.record.value === row
                  },
                  () => ['更多', h(Icon, { icon: 'material-symbols:keyboard-arrow-down', class: 'ml-1' })]
                )
            }
          )
        ]);
      }
    }
  ];
}
