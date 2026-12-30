function clipboardSource({ clipboard, screen }) {
  return {
    delay: 800,
    initial: () => clipboard.readText(),
    read: () => ({ text: clipboard.readText(), position: screen.getCursorScreenPoint() }),
    error: '无法读取剪贴板，已关闭剪贴板模式。',
  };
}
module.exports = { clipboardSource };
