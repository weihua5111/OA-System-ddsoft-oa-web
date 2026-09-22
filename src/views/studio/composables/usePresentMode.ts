/**
 * 演示模式：F5 进出、方向键翻画框幻灯片；只动 viewport。
 *
 * 性能归属：L0；红线 R2/R3 —— 切页不写 document、不每帧写无关 ref。
 * 20260922-chenweihua（P1-T27-01）
 */

import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { useDocumentStore } from '../stores/document';
import { useViewportStore } from '../stores/viewport';
import { clampSlideIndex, listFrameSlides, slideWorldRect } from '../utils/preview';

export interface UsePresentModeReturn {
  presenting: Ref<boolean>;
  slideIndex: Ref<number>;
  slideCount: Ref<number>;
  slideLabel: Ref<string>;
  enter: () => void;
  exit: () => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
}

export function usePresentMode(): UsePresentModeReturn {
  const document = useDocumentStore();
  const viewport = useViewportStore();
  const presenting = ref(false);
  const slideIndex = ref(-1);

  const slides = computed(() => listFrameSlides(document.orderedComponents));
  const slideCount = computed(() => slides.value.length);
  const slideLabel = computed(() => {
    if (!presenting.value) return '';
    const n = slideCount.value;
    if (n <= 0) return '无画框可演示';
    return `${slideIndex.value + 1} / ${n}`;
  });

  function fitCurrent(): void {
    const list = slides.value;
    const i = clampSlideIndex(slideIndex.value, list.length);
    slideIndex.value = i;
    if (i < 0) return;
    const node = list[i];
    if (!node) return;
    viewport.fitToRect(slideWorldRect(node));
  }

  function enter(): void {
    presenting.value = true;
    slideIndex.value = slideCount.value > 0 ? 0 : -1;
    fitCurrent();
  }

  function exit(): void {
    presenting.value = false;
    slideIndex.value = -1;
  }

  function toggle(): void {
    if (presenting.value) exit();
    else enter();
  }

  function next(): void {
    if (!presenting.value) return;
    const n = slideCount.value;
    if (n <= 0) return;
    slideIndex.value = (slideIndex.value + 1) % n;
    fitCurrent();
  }

  function prev(): void {
    if (!presenting.value) return;
    const n = slideCount.value;
    if (n <= 0) return;
    slideIndex.value = (slideIndex.value - 1 + n) % n;
    fitCurrent();
  }

  function onKey(event: KeyboardEvent): void {
    const t = event.target;
    if (t instanceof HTMLElement) {
      const tag = t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || t.isContentEditable) return;
    }
    if (event.code === 'F5') {
      event.preventDefault();
      toggle();
      return;
    }
    if (!presenting.value) return;
    if (event.code === 'Escape') {
      event.preventDefault();
      exit();
      return;
    }
    if (event.code === 'ArrowRight' || event.code === 'ArrowDown' || event.code === 'Space') {
      event.preventDefault();
      next();
      return;
    }
    if (event.code === 'ArrowLeft' || event.code === 'ArrowUp') {
      event.preventDefault();
      prev();
    }
  }

  // 切页后若在演示中，重算幻灯片并夹紧下标
  watch(
    () => document.doc?.currentPageId,
    () => {
      if (!presenting.value) return;
      slideIndex.value = clampSlideIndex(slideIndex.value, slideCount.value);
      fitCurrent();
    }
  );

  // 仅在组件 setup 内绑键盘；单测直接调 enter/next 不挂监听
  if (getCurrentInstance()) {
    onMounted(() => {
      window.addEventListener('keydown', onKey, { capture: true });
    });
    onBeforeUnmount(() => {
      window.removeEventListener('keydown', onKey, { capture: true });
    });
  }

  return {
    presenting,
    slideIndex,
    slideCount,
    slideLabel,
    enter,
    exit,
    toggle,
    next,
    prev
  };
}
