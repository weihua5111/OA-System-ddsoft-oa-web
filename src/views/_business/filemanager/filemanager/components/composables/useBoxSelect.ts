import { type Ref, ref } from 'vue';

/**
 * 20261005-陈伟华-网格视图框选
 *
 * 背景：框选逻辑原内联在 filemanager/index.vue（3500 行巨型组件）中，
 *   状态与方法散落两处（第 199 行声明、第 1322 行实现），且与文件列表加载、
 *   拖拽移动等逻辑混在同一个 script 块里，难以单独维护与复用。
 *
 * 口径：框选仅在网格视图生效——网格卡片是带 data-file-id 的连续矩形，
 *   列表视图靠 checkbox、画廊卡片未带该属性，画框都会落到空处。
 *
 * 坐标：事件坐标先减去容器视口偏移，再加上滚动量，得到的容器内坐标
 *   与 .file-grid 容器 scrollLeft/scrollTop 同一坐标系，滚动时不会错位。
 */

export interface BoxRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 网格容器选择器，需与模板中网格根节点类名保持一致 */
const GRID_SELECTOR = '.file-grid';
const GRID_ITEM_SELECTOR = '.file-grid-item';

export function useBoxSelect<T extends string>(options: {
  /** 当前视图模式，只有 grid 才启用框选 */
  viewMode: Ref<T>;
  /**
   * 选中项 id 集合，由调用方持有，本组合式函数直接读写。
   *
   * 20261111-chenweihua：类型放开为 string|number，且全程不做 Number() 转换。
   * 后端全局把数字序列化成带引号的字符串（flowengine-server application.yml 的
   * write-numbers-as-strings），因此 DOM 上的 data-file-id 与行对象的 id 都是字符串形态。
   * 这里一旦 Number()，写回的 id 就和 row-key 不同型（123 !== "123"），
   * Naive UI 严格相等比对不上，勾选态会被立刻冲掉——与列表行首勾选框丢勾同一根因。
   */
  selectedIds: Ref<Array<string | number>>;
}) {
  const { viewMode, selectedIds } = options;

  const isBoxSelecting = ref(false);
  const boxSelectionStart = ref({ x: 0, y: 0 });
  const boxSelectionRect = ref<BoxRect>({ left: 0, top: 0, width: 0, height: 0 });

  /**
   * 20261026-陈伟华：视图模式扩展为 Windows 风格后，只有「详细信息」（表格）与「画廊」
   * 不使用 .file-grid 容器；其余图标/列表/平铺/内容视图都渲染 .file-grid-item，可框选。
   */
  const isBoxSelectable = () => viewMode.value !== 'details' && viewMode.value !== 'gallery';

  /** 把鼠标事件坐标换算为网格容器内坐标（含滚动补偿） */
  function toContainerPoint(event: MouseEvent, container: HTMLElement) {
    const rect = container.getBoundingClientRect();
    return {
      x: event.clientX - rect.left + container.scrollLeft,
      y: event.clientY - rect.top + container.scrollTop
    };
  }

  /** 收集与选择矩形相交的项目 id */
  function getItemsInBoxSelection(): Array<string | number> {
    const { left, top, width, height } = boxSelectionRect.value;
    const hitIds: Array<string | number> = [];

    if (!isBoxSelectable()) return hitIds;

    const container = document.querySelector(GRID_SELECTOR) as HTMLElement | null;
    if (!container) return hitIds;

    const containerRect = container.getBoundingClientRect();
    container.querySelectorAll(GRID_ITEM_SELECTOR).forEach(item => {
      const rect = item.getBoundingClientRect();
      const itemLeft = rect.left - containerRect.left + container.scrollLeft;
      const itemTop = rect.top - containerRect.top + container.scrollTop;
      const itemRight = itemLeft + rect.width;
      const itemBottom = itemTop + rect.height;

      // 矩形相交判定（左<右 且 上<下 即视为命中，允许部分重叠）
      if (itemLeft < left + width && itemRight > left && itemTop < top + height && itemBottom > top) {
        const fileId = item.getAttribute('data-file-id');
        // 只跳过缺失/空串（getAttribute 拿不到属性时返回 null），id 原样按字符串收集
        if (fileId) hitIds.push(fileId);
      }
    });

    return hitIds;
  }

  /** 按下：仅左键、空白区域、非 Ctrl/Shift 时才起框 */
  function handleMouseDown(event: MouseEvent): void {
    if (!isBoxSelectable()) return;
    if (event.button !== 0) return;

    const target = event.target as HTMLElement;
    // 点在文件卡片或表格单元格里时不画框（那是一次点击/勾选，不是框选）
    if (target.closest(GRID_ITEM_SELECTOR) || target.closest('.n-data-table-td')) return;
    if (event.ctrlKey || event.shiftKey) return;

    const container = event.currentTarget as HTMLElement;
    const { x, y } = toContainerPoint(event, container);

    isBoxSelecting.value = true;
    boxSelectionStart.value = { x, y };
    boxSelectionRect.value = { left: x, top: y, width: 0, height: 0 };

    // 起框即清空既有选择：否则框选结果是「旧选择 + 框内」的并集，与用户预期相反
    selectedIds.value = [];
  }

  /** 拖动：实时更新选择矩形 */
  function handleMouseMove(event: MouseEvent): void {
    if (!isBoxSelecting.value) return;

    const container = event.currentTarget as HTMLElement;
    const { x, y } = toContainerPoint(event, container);

    boxSelectionRect.value = {
      left: Math.min(boxSelectionStart.value.x, x),
      top: Math.min(boxSelectionStart.value.y, y),
      width: Math.abs(x - boxSelectionStart.value.x),
      height: Math.abs(y - boxSelectionStart.value.y)
    };
  }

  /** 松开：按 Ctrl 与否决定「替换」还是「反选叠加」 */
  function handleMouseUp(event: MouseEvent): void {
    if (!isBoxSelecting.value) return;

    isBoxSelecting.value = false;
    const hitIds = getItemsInBoxSelection();

    if (event.ctrlKey) {
      // Ctrl 框选：对已选中的做反选、未选中的追加，形成「与矩形叠加」的结果
      const hitSet = new Set(hitIds);
      const next: Array<string | number> = [];
      selectedIds.value.forEach(id => {
        if (!hitSet.has(id)) next.push(id);
      });
      hitIds.forEach(id => {
        if (!selectedIds.value.includes(id)) next.push(id);
      });
      selectedIds.value = next;
    } else if (hitIds.length > 0) {
      // 普通框选直接替换；命中为空说明点在空白处，沿用按下时已清空的状态
      selectedIds.value = hitIds;
    }

    boxSelectionRect.value = { left: 0, top: 0, width: 0, height: 0 };
  }

  return {
    isBoxSelecting,
    boxSelectionRect,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp
  };
}
