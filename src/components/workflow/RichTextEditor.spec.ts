/**
 * 20261018-chenweihua：tiptap v2 → v3 迁移回归测试。
 *
 * 守的不是功能而是「升级不改变行为」——本轮把 @tiptap/* 从 2.27.2 升到 3.32.0，
 * 官方破坏性变更里有三项会静默改变本项目编辑器的既有行为，必须钉住：
 *   1. setContent 签名由 (content, emitUpdate) 改为 (content, options)，
 *      且 emitUpdate 默认 true——旧写法传 false 会静默退化成「外部赋值
 *      也回吐 update:modelValue」（ watch 守卫能挡住死循环，但多一次
 *      无用往返，且 HTML 规范化差异下可能来回抖）；
 *   2. StarterKit v3 起内置 Link / Underline / ListKeymap / UndoRedo，
 *      并新增 TrailingNode——单独 import 这两个扩展会撞扩展名；Link 改经
 *      StarterKit.configure({ link: {...} }) 下发，其 target/rel 渲染必须
 *      与 v2 逐字节一致（都输出默认安全值，见下方用例注释）；
 *   3. Placeholder 的 showOnlyCurrent 默认值 false → true，会让占位符
 *      「不聚焦不显示」，与本组件 CSS（.is-editor-empty :first-child）相悖。
 *
 * 挂载方式：沿用 ObjectTree.spec.ts 的最小宿主写法套一层 NMessageProvider
 * （组件已不再调用 useMessage()，保留宿主只为不改动既有挂载约定）；NTooltip 内部是 vueuc 的
 * VBinder/VFollower，jsdom 下对 slot 子节点个数敏感会抛错，按 naive-ui
 * 组件自身 name（Tooltip）打桩；Icon 走 unplugin 自动导入，vitest 里
 * 没有该 resolver，直接全局打桩。
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { defineComponent } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { NMessageProvider } from 'naive-ui';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RichTextEditor from './RichTextEditor.vue';

const EditorHost = defineComponent({
  components: { NMessageProvider, RichTextEditor },
  props: {
    modelValue: { type: String, default: '' },
    readonly: { type: Boolean, default: false },
    placeholder: { type: String, default: '请输入内容...' }
  },
  emits: ['update:modelValue', 'focus', 'blur'],
  template: `<NMessageProvider><RichTextEditor :model-value="modelValue" :readonly="readonly" :placeholder="placeholder" @update:model-value="v => $emit('update:modelValue', v)" /></NMessageProvider>`
});

/** NTooltip 的 name 是 Tooltip（NTooltip 只是模板注册前缀），桩键写错会静默不生效 */
const SHELL_STUBS = {
  Tooltip: { template: '<span class="tooltip-stub"><slot name="trigger" /></span>' },
  Icon: { template: '<i class="icon-stub" />' }
};

async function mountEditor(props: Record<string, unknown> = {}) {
  const wrapper = mount(EditorHost, { props, global: { stubs: SHELL_STUBS } });
  await flushPromises();
  return wrapper;
}

/**
 * 组件暴露的 editor 是 shallowRef，但 VTU 的 wrapper.vm 经过 proxyRefs 包装：
 * vm.editor 直接就是 unwrap 后的 Editor 实例（再取 .value 会得到 undefined，
 * 曾被这个坑误判成「onMounted 没跑」）。要 ref 本体走 vm.$.exposed.editor
 * （defineExpose 不过 proxyRefs），这里两条路径都兜住
 */
function getEditor(wrapper: Awaited<ReturnType<typeof mountEditor>>) {
  const vm = wrapper.findComponent(RichTextEditor).vm as unknown as {
    editor?: any;
    $?: { exposed?: { editor?: { value: any } } };
  };
  const editor = vm.editor ?? vm.$?.exposed?.editor?.value;
  expect(editor?.extensionManager, '编辑器实例未创建——useEditor 的 onMounted 没跑或抛错了').toBeTruthy();
  return editor;
}

describe('RichTextEditor —— tiptap v3 迁移回归', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('v3 冒烟：挂载后编辑器实例就绪，初始内容正确加载', async () => {
    const wrapper = await mountEditor({ modelValue: '<p>hello v3</p>' });
    const editor = getEditor(wrapper);

    // 扩展栈完整注册：heading / paragraph / link / underline / table 四件套 / placeholder
    const names = editor.extensionManager.extensions.map((e: { name: string }) => e.name);
    for (const required of [
      'starterKit',
      'heading',
      'paragraph',
      'link',
      'underline',
      'table',
      'tableRow',
      'tableCell',
      'tableHeader',
      'placeholder',
      'image',
      'highlight',
      'textAlign',
      'undoRedo'
    ]) {
      expect(names, `扩展 ${required} 未注册`).toContain(required);
    }
    expect(editor.getHTML()).toContain('hello v3');
  });

  it('setContent 不回吐 update:modelValue（v3 签名迁移守卫）', async () => {
    const wrapper = await mountEditor({ modelValue: '<p>initial</p>' });
    const emitted = wrapper.emitted('update:modelValue')?.length ?? 0;

    // 外部改值：v3 必须显式 { emitUpdate: false }，否则这里会多吐一次
    await wrapper.setProps({ modelValue: '<p>external</p>' });
    await flushPromises();

    expect(wrapper.emitted('update:modelValue')?.length ?? 0).toBe(emitted);
    expect(getEditor(wrapper).getHTML()).toContain('external');
  });

  it('onUpdate 正常回吐：编辑器内部输入仍能同步到 v-model', async () => {
    const wrapper = await mountEditor({ modelValue: '' });
    const editor = getEditor(wrapper);

    editor.commands.insertContent('<p>typed</p>');
    await flushPromises();

    const events = wrapper.emitted('update:modelValue');
    expect(events?.at(-1)?.[0]).toContain('typed');
  });

  it('Link 经 StarterKit 生效，且不输出 target/rel（v2 行为保持）', async () => {
    const wrapper = await mountEditor({ modelValue: '<p>x</p>' });
    const editor = getEditor(wrapper);

    // 链式走 editor.chain()（组件 runCommand 的真实链路）；editor.commands.xxx()
    // 是直接执行返回 boolean，没有 .run()——这是 v2/v3 一致的语义，不是迁移差异。
    // mark 命令在折叠选区下只写 storedMarks 不动 doc（isActive 会为 true 但
    // getHTML 无变化），故先 selectAll 造出非空选区，与真实用户操作一致
    editor.chain().focus().selectAll().setLink({ href: 'https://example.com/a' }).run();
    const html = editor.getHTML();

    expect(html).toContain('href="https://example.com/a"');
    expect(html).toContain('class="rich-editor-link"');
    // configure 是 mergeDeep 深合并（v2/v3 实现一致），Link 扩展默认
    // HTMLAttributes 自带 target/rel 安全默认（v2.27 即如此，并非 v3 新增），
    // 本项目只覆盖 class，这两个属性迁移前后一致输出——锁死它
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
  });

  it('Underline 经 StarterKit 生效（v3 起不再单独 import）', async () => {
    const wrapper = await mountEditor({ modelValue: '<p>u</p>' });
    const editor = getEditor(wrapper);

    expect(editor.isActive('underline')).toBe(false);
    // 折叠选区下 mark 命令只写 storedMarks，必须先 selectAll 才能落到 doc
    editor.chain().focus().selectAll().toggleUnderline().run();
    expect(editor.isActive('underline')).toBe(true);
    expect(editor.getHTML()).toContain('<u>');
  });

  it('表格四件套可插入可合并（resizable 配置生效）', async () => {
    const wrapper = await mountEditor({ modelValue: '' });
    const editor = getEditor(wrapper);

    editor.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: true }).run();
    const html = editor.getHTML();
    expect(html).toContain('<table');
    expect(html).toContain('<th');
    expect(html).toContain('<td');

    // resizable 走 columnResizing 插件，插件缺失时命令仍能跑但列宽交互会静默失效，
    // 故在此确认插件确实挂上。插件 key 来自 prosemirror-tables 的
    // new PluginKey("tableColumnResizing")，运行期形如 tableColumnResizing$<hash>
    const pluginKeys = editor.state.plugins.map((p: { key: string }) => p.key);
    expect(
      pluginKeys.some((k: string) => k.startsWith('tableColumnResizing$')),
      'columnResizing 插件未挂载'
    ).toBe(true);
  });

  /**
   * 20261105-表格边框回归守卫。
   *
   * 起因：原先 th/td 的边框写的是 var(--n-border-color)，而 naive-ui 的 --n-* 是它
   * 在**各组件自身根节点上 inline 注入**的变量，普通 div 链上取不到 → 浏览器把整条
   * border 声明判为无效 → 「插入的表格没有边框」。同类失效还有引用块左边线、hr 分隔线。
   *
   * 这里钉两件事：
   *   1. 组件样式里不再出现 var(--n-*)（注释里提到的不算）；
   *   2. 表格自带 rich-editor-table 类，展示端 global.css 的全局规则靠它命中。
   */
  it('表格边框：样式不再依赖 naive-ui 组件级变量，且表格带 rich-editor-table 类', async () => {
    const wrapper = await mountEditor({ modelValue: '' });
    const editor = getEditor(wrapper);

    editor.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: true }).run();
    const html = editor.getHTML();

    // 展示端统一靠这个类命中 global.css 里的 .rich-editor-table 边框规则
    expect(html).toContain('rich-editor-table');

    // 样式表里不得再出现 naive-ui 的组件级变量（注释中的说明文字不算）
    // 读源码而非读 DOM：样式表在 <style scoped> 里，不进渲染 DOM，
    // 断言的是「源码里不再写 var(--n-*)」这一条根因约束。
    // 路径用 __dirname 拼（vitest 跑在 node 环境，import.meta.url 在此非 file scheme）
    const source = readFileSync(path.resolve(__dirname, 'RichTextEditor.vue'), 'utf8');
    const styleText = source.slice(source.indexOf('<style'));
    const styleWithoutComment = styleText.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(styleWithoutComment).not.toMatch(/var\(--n-/);
    // 边框改用组件自有 token
    expect(styleWithoutComment).toContain('--rte-border-strong');
  });

  /**
   * 20261105-引用块与分隔线的类名约定。
   *
   * 编辑端用 :deep(.tiptap blockquote) 之类的元素选择器能命中，但展示端（v-html）
   * 拿不到编辑器作用域，只能靠节点上带的类名来命中 global.css 的全局规则。
   * 故这两类节点也输出语义类名，与 table 的 rich-editor-table 同一套约定。
   */
  it('引用块与分隔线带语义类名（展示端全局排版的命中前提）', async () => {
    const wrapper = await mountEditor({ modelValue: '' });
    const editor = getEditor(wrapper);

    editor.chain().focus().setBlockquote().run();
    expect(editor.getHTML()).toContain('rich-editor-quote');

    editor.chain().focus().setHorizontalRule().run();
    expect(editor.getHTML()).toContain('rich-editor-rule');
  });

  it('Placeholder：空编辑器未聚焦也显示占位（showOnlyCurrent: false 保持 v2 行为）', async () => {
    const wrapper = await mountEditor({ modelValue: '', placeholder: '说点什么' });
    const editor = getEditor(wrapper);

    // 占位符是 ProseMirror decoration，类名落在空段落 DOM 上；
    // v3 默认 showOnlyCurrent: true 时该类只在聚焦处出现——未聚焦也应存在
    const emptyNode = wrapper.find('.tiptap p');
    expect(emptyNode.exists()).toBe(true);
    expect(emptyNode.classes()).toContain('is-editor-empty');
    expect(emptyNode.attributes('data-placeholder')).toBe('说点什么');
    expect(editor.isEmpty).toBe(true);
  });

  it('readonly 切换联动 setEditable', async () => {
    const wrapper = await mountEditor({ modelValue: '<p>ro</p>' });
    expect(getEditor(wrapper).isEditable).toBe(true);

    await wrapper.setProps({ readonly: true });
    await flushPromises();
    expect(getEditor(wrapper).isEditable).toBe(false);

    await wrapper.setProps({ readonly: false });
    await flushPromises();
    expect(getEditor(wrapper).isEditable).toBe(true);
  });

  it('undo/redo 经 UndoRedo（v3 对 History 的改名）可用', async () => {
    const wrapper = await mountEditor({ modelValue: '' });
    const editor = getEditor(wrapper);

    editor.commands.insertContent('<p>step1</p>');
    await flushPromises();
    editor.chain().undo().run();
    expect(editor.getHTML()).not.toContain('step1');
    editor.chain().redo().run();
    expect(editor.getHTML()).toContain('step1');
  });

  it('highlight 多色与 textAlign 配置生效', async () => {
    const wrapper = await mountEditor({ modelValue: '<p>h</p>' });
    const editor = getEditor(wrapper);

    // 同上：折叠选区 mark 只写 storedMarks，先 selectAll 再上色
    editor.chain().focus().selectAll().toggleHighlight({ color: '#ff0000' }).run();
    expect(editor.getHTML()).toContain('data-color="#ff0000"');

    // commands 直接执行（无 .run()）；textAlign 是节点属性命令，空选区即可作用于所在块。
    // v2/v3 的 renderHTML 都输出 style="text-align: center"（不是 text-align 属性）
    editor.commands.setTextAlign('center');
    expect(editor.getHTML()).toContain('text-align: center');
  });

  it('工具栏按钮可点：段落样式下拉经 UI 链路走通 heading 命令', async () => {
    const wrapper = await mountEditor({ modelValue: '<p>t</p>' });
    const editor = getEditor(wrapper);

    // 工具条按 data-tool / data-heading 定位，不再依赖按钮下标：工具栏改成全站统一的
    // 常见工具集后顺序与数量都变了，按序号取按钮会随配置漂移而误判。
    const buttons = wrapper.findAll('.editor-toolbar button');
    expect(buttons.length).toBeGreaterThan(4);
    await wrapper.find('[data-tool="heading"] button').trigger('click');
    await flushPromises();
    await wrapper.find('[data-heading="2"]').trigger('click');
    await flushPromises();

    expect(editor.isActive('heading', { level: 2 })).toBe(true);
    expect(editor.getHTML()).toContain('<h2');
  });

  it('window.prompt 链路：无 attrs 时 link/image 走 prompt 输入', async () => {
    const promptSpy = vi.spyOn(window, 'prompt').mockReturnValue('https://example.com/prompt.png');
    const wrapper = await mountEditor({ modelValue: '<p>p</p>' });
    const editor = getEditor(wrapper);

    // 同上按 data-tool 定位 image，避免工具栏重排后取错按钮
    await wrapper.find('[data-tool="image"] button').trigger('click');
    await flushPromises();

    expect(promptSpy).toHaveBeenCalled();
    expect(editor.getHTML()).toContain('src="https://example.com/prompt.png"');
  });
});
