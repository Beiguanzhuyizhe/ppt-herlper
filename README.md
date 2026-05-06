# 🐱 PPT 课堂助手

> 大学生课堂复习神器：PPT 悬停释义 + 词典管理 + 学习总结 + AI 问答 + 猫猫养成

## 功能一览

| 功能 | 说明 |
|------|------|
| 📄 **PPT 悬停释义** | 上传 .pptx 文件，鼠标悬停任意词语 → AI 自动解释 |
| 📋 **剪贴板模式** | 在任何软件中复制文本（Ctrl+C）→ 自动弹出释义浮窗 |
| 🔍 **OCR 模式**（试验性） | 鼠标悬停屏幕任意区域 → 截图识别文字 → 弹出解释 |
| 📚 **词典系统** | 自动收集词条，分类管理，支持搜索/编辑/导出 Markdown |
| 📊 **今日总结** | 学习时间统计、时间分配饼图、正确率分析 |
| ❓ **每日测验** | AI 根据词典自动出题，选择题巩固知识 |
| 🐱 **猫猫养成** | 学习积累 XP 解锁猫猫成长阶段 + 皮肤 |
| 🤖 **多种性格** | 严谨学术 / 比喻通俗 / 简明扼要 / 苏格拉底 |
| ⚙️ **多模型支持** | DeepSeek、通义千问、OpenAI 兼容 |

## 系统要求

- **操作系统**: Windows 10 / 11 (x64)
- **内存**: ≥ 4GB
- **网络**: 需要连接 API 服务（DeepSeek / 通义千问）
- **必选**: 有效的 API Key（[DeepSeek](https://platform.deepseek.com/) 或 [通义千问](https://dashscope.aliyun.com/)）

## 快速开始

### 方式一：下载安装包（推荐）

1. 下载 `PPT课堂助手 Setup.exe` 安装包
2. 双击安装，按提示完成安装
3. 启动应用 → 进入「设置」页面 → 配置 API Key
4. 开始使用！

### 方式二：源码运行

```bash
# 1. 克隆项目
cd ppt-helper

# 2. 安装依赖（如在中国大陆，使用镜像加速）
npm install

# 3. 开发模式运行
npm run dev

# 4. 构建生产版本
npm run build

# 5. 打包为 exe 安装包
npm run pack
```

### 镜像加速（中国大陆用户）

```bash
ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/" \
  npm install --registry=https://registry.npmmirror.com
```

## 使用指南

### 1️⃣ 配置 API Key

第一次使用需进入「设置」页面：
1. 选择 API 提供商（DeepSeek / 通义千问）
2. 输入你的 API Key
3. 选择模型（推荐：`deepseek-chat` 或 `qwen-plus`）
4. 选择回答风格

### 2️⃣ PPT 阅读模式

1. 点击「PPT 阅读」→ 上传 .pptx 文件
2. 鼠标悬停在任意词语上 → 等待延迟时间 → 弹出释义浮窗
3. 浮窗内可「加入词典」「继续追问」
4. 右侧底部猫猫图标显示养成进度

### 3️⃣ 剪贴板模式

1. 在系统托盘右键 → 开启「悬停模式」
2. 在任何软件（浏览器、PDF阅读器、Word等）中选中文字 → Ctrl+C 复制
3. 自动弹出释义浮窗

### 4️⃣ 词典管理

- 自动收录你在 PPT 中悬停过的词条
- 支持手动添加、编辑、删除
- 按课程分类筛选
- 支持导出为 Markdown 文件

### 5️⃣ 每日测验

- 根据词典中的词条自动生成选择题
- 答对获得经验值
- 每日可多次挑战

## 项目结构

```
ppt-helper/
├── package.json              # 依赖和脚本
├── vite.config.ts            # Vite 构建配置
├── electron/
│   ├── main.js               # Electron 主进程（窗口、托盘、IPC）
│   └── preload.js            # 预加载脚本（contextBridge）
├── src/
│   ├── index.html            # 入口 HTML
│   ├── main.tsx              # React 入口
│   ├── App.tsx               # 主应用组件
│   ├── store/
│   │   └── useStore.ts       # zustand 全局状态管理
│   ├── services/
│   │   ├── api.ts            # API 调用（DeepSeek/Qwen）
│   │   ├── dictionary.ts     # 词典服务
│   │   ├── pptParser.ts      # PPTX 解析
│   │   └── learningStats.ts  # 学习统计
│   ├── pages/
│   │   ├── Dashboard.tsx     # 今日学习总结
│   │   ├── Dictionary.tsx    # 词典管理
│   │   ├── PPTViewer.tsx     # PPT 阅读 + 悬停释义
│   │   ├── QuizPage.tsx      # 每日测验
│   │   └── Settings.tsx      # 设置
│   ├── components/
│   │   ├── CatCompanion.tsx  # 猫猫养成（SVG 线描）
│   │   └── FloatingPopup.tsx # 全局浮窗组件
│   └── styles/
│       └── global.css        # 全局样式
├── resources/
│   └── icon.png              # 应用图标
└── README.md
```

## 技术栈

| 技术 | 用途 |
|------|------|
| Electron 33 | 桌面框架 |
| React 18 + TypeScript | UI 开发 |
| Ant Design 5 | UI 组件库 |
| zustand | 状态管理 |
| Vite 6 | 构建工具 |
| jszip | PPTX 文件解析 |
| recharts | 学习统计图表 |
| tesseract.js | OCR 文字识别（试验性） |
| electron-builder | 打包为 exe 安装包 |

## API 配置说明

### DeepSeek

- 官网：[https://platform.deepseek.com/](https://platform.deepseek.com/)
- API 地址：`https://api.deepseek.com`
- 模型：`deepseek-chat`（推荐）/ `deepseek-reasoner`
- 价格：极低，注册即送额度

### 通义千问

- 官网：[https://dashscope.aliyun.com/](https://dashscope.aliyun.com/)
- API 地址：`https://dashscope.aliyuncs.com/compatible-mode`
- 模型：`qwen-plus`（推荐）/ `qwen-turbo` / `qwen-max`
- 价格：有免费额度

## 开发指南

```bash
# 开发模式（热更新）
npm run dev

# 仅构建渲染进程
npm run build:renderer

# 完整构建
npm run build

# 打包为安装包
npm run pack

# 打包并发布
npm run dist
```

## 常见问题

**Q: 无法下载 Electron？**
A: 使用镜像：`ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/" npm install`

**Q: API 调用失败？**
A: 检查 API Key 是否正确，以及网络是否能访问 API 服务（中国大陆可能需要配置代理）

**Q: PPT 解析不完整？**
A: 当前版本提取 PPTX 中的文本内容，暂不支持图表/图片的识别。复杂排版的 PPT 可能出现文本顺序偏差。

**Q: OCR 模式不准确？**
A: OCR 模式为试验性功能，基于 tesseract.js 实现。中英文混合或数学公式场景识别率有限，建议优先使用剪贴板模式和 PPT 内置模式。

## License

MIT
