// Match the fixed artboards in renderScreen. Dashboards use a fluid viewport.
export function previewSize({ platform, viewport }, fragment) {
  switch (platform) {
    case 'web': return { width: 1280, height: 800 };
    case 'watch': return { width: 410, height: 502 };
    case 'fold':
      if (viewport === '1180x900' || fragment.includes('class="fu-shell"')) return { width: 1180, height: 900 };
      return { width: fragment.includes('class="ff-shell"') ? 590 : 466, height: 678 };
    case 'dashboard':
    case 'game':
    case 'datascreen': return { width: 1280, height: 946 };
    default: return { width: 390, height: 844 };
  }
}

// Runs inside Playwright. Return locations only, never project text or image URLs.
export async function inspectLayout() {
  await document.fonts.ready;
  const root = document.documentElement;
  const issues = [];
  function flag(type, el) {
    const { x, y } = el.getBoundingClientRect();
    issues.push({ type, tag: el.localName, x: Math.round(x), y: Math.round(y) });
  }
  if (root.scrollWidth > innerWidth + 1) flag('横向溢出', root);
  for (const img of document.images) {
    if (img.complete && !img.naturalWidth) flag('图片未加载', img);
  }
  for (const el of document.querySelectorAll('body *')) {
    if (!el.clientWidth || !el.clientHeight) continue;
    const css = getComputedStyle(el);
    if (css.visibility !== 'visible') continue;
    if (el.childElementCount === 0 && el.textContent.trim() &&
        ((/hidden|clip/.test(css.overflowX) && el.scrollWidth > el.clientWidth + 1) ||
         (/hidden|clip/.test(css.overflowY) && el.scrollHeight > el.clientHeight + 1))) flag('文字可能截断', el);
    if (!el.matches('button:enabled,a[href],input:enabled,[role=button],[data-go]')) continue;
    const rect = el.getBoundingClientRect();
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    if (x >= 0 && y >= 0 && x < innerWidth && y < innerHeight &&
        !el.contains(document.elementFromPoint(x, y))) flag('操作中心被遮挡', el);
  }
  return { width: innerWidth, height: Math.max(innerHeight, root.scrollHeight), count: issues.length, issues: issues.slice(0, 30) };
}
