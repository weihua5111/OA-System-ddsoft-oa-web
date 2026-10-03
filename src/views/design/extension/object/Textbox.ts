import { Textbox as OriginTextbox, Text, classRegistry } from 'fabric';
import type { Abortable } from 'fabric';
import type { EffectItem } from '@/views/design/types/common';
import { CENTER, DEFAULT_SVG_FONT_SIZE, LEFT, RIGHT } from '../constants';

export class Textbox extends OriginTextbox {
  public effects?: EffectItem[];

  constructor(text: string, options?: any) {
    super(text, options);
    this.effects = options.effects;
  }

  enlargeSpaces() {
    let accumulatedSpace;
    let charBound;
    let currentLineWidth;
    let diffSpace;
    let line;
    let numberOfSpaces;
    let spaces;
    for (let i = 0, len = this._textLines.length; i < len; i++) {
      if (this.textAlign !== 'justify' && (i === len - 1 || this.isEndOfWrapping(i))) {
        continue;
      }
      accumulatedSpace = 0;
      line = this._textLines[i];
      currentLineWidth = this.getLineWidth(i);
      if (currentLineWidth < this.width && (spaces = this.textLines[i].split(''))) {
        numberOfSpaces = spaces.length - 1;
        diffSpace = (this.width - currentLineWidth) / numberOfSpaces;
        for (let j = 0; j <= line.length; j++) {
          charBound = this.__charBounds[i][j];
          charBound.width += diffSpace;
          charBound.kernedWidth += diffSpace;
          charBound.left += accumulatedSpace;
          accumulatedSpace += diffSpace;
        }
      }
    }
  }

  renderEffects() {
    this.canvas?.renderAll();
  }

  _renderChar(
    method: 'fillText' | 'strokeText',
    ctx: CanvasRenderingContext2D,
    lineIndex: number,
    charIndex: number,
    _char: string,
    left: number,
    top: number
  ): void {
    if (this.effects) {
      for (let i = 0; i < this.effects.length; i++) {
        const item = this.effects[i];
        ctx.save();
        ctx.strokeStyle = item.stroke;
        ctx.lineWidth = item.strokeWidth;
        ctx.strokeText(_char, left, top);
        ctx.restore();
      }
    }
    super._renderChar(method, ctx, lineIndex, charIndex, _char, left, top);
  }
}

classRegistry.setClass(Textbox);
classRegistry.setSVGClass(Textbox);
