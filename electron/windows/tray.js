function createTray({ Tray, Menu, nativeImage, app }, iconPath, open, modes) {
  const icon = nativeImage.createFromPath(iconPath);
  if (icon.isEmpty()) throw new Error('Missing tray icon');
  const tray = new Tray(icon.resize({ width: 16, height: 16 }));
  tray.setToolTip('PPT课堂助手');
  tray.on('double-click', open);
  function update() {
    const state = modes.get();
    const toggle = (name, label) => ({
      label, type: 'checkbox', checked: state[name],
      click: () => modes.set(name, !modes.get()[name]),
    });
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: '打开主界面', click: open },
      toggle('clipboard', '剪贴板模式 · 复制的文字将发送至模型'),
      toggle('ocr', 'OCR 模式 · 识别的词语将发送至模型'),
      { type: 'separator' },
      { label: '退出', click: () => app.quit() },
    ]));
  }
  update();
  return { update, destroy: () => tray.destroy() };
}
module.exports = { createTray };
