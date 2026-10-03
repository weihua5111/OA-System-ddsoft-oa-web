import type { Object as FabricObject, ImageSource } from 'fabric';
import { Image, classRegistry } from 'fabric';
import type { QRCodeProps } from '@/views/design/types/canvas';

export class QRCode extends Image {
  constructor(element: ImageSource, options?: FabricObject<QRCodeProps>) {
    super(element, { filters: [], ...options });
  }
}

classRegistry.setClass(QRCode, 'QRCode');
