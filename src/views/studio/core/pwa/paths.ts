/**
 * PWA 路径判定（与 public/sw.js 策略对齐，供单测）。
 * 20260923-chenweihua（P2-T35-02）
 */

export function isApiPath(pathname: string): boolean {
  return (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/dev-api') ||
    pathname.startsWith('/prod-api')
  );
}

export function isStaticPath(pathname: string): boolean {
  return /\.(?:js|css|mjs|map|woff2?|ttf|eot|svg|png|jpe?g|gif|webp|ico)$/i.test(pathname);
}

export function isStudioNavigate(pathname: string): boolean {
  return pathname === '/' || pathname === '/index.html' || pathname.startsWith('/studio');
}
