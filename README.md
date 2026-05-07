# 图片编辑工具包 (Image Editor Toolkit)

基于 Canvas 和 Vite + TypeScript 开发的现代化网页端图片编辑工具。无需依赖大型框架，提供流畅、高性能的图片编辑体验。

## ✨ 功能特性 (Features)

*   **基础操作**：
    *   🖼️ **图片加载**：支持拖拽上传或点击上传本地图片。
    *   🔍 **视图控制**：支持拖拽移动画布、缩放（支持滚轮缩放和选框放大）、旋转（90度旋转）。
    *   🎨 **原图对比**：支持一键查看原图与编辑效果对比。
*   **绘图工具**：
    *   🖌️ **画笔**：自由绘制，支持调节粗细、颜色、笔触形状（圆形/方形）。
    *   📏 **形状**：支持绘制直线、矩形、圆形。
        *   *按住 Shift 键可绘制水平/垂直/45度直线、正方形、正圆。*
*   **文字标注**：
    *   📝 **文本输入**：支持多行文本输入，超出边界自动换行。
    *   🎨 **样式设置**：支持自定义文字颜色、字号、字体、对齐方式。
    *   ✋ **交互操作**：支持文字拖拽移动位置，点击已有文字可进行二次编辑。
*   **历史记录**：
    *   ↩️ **撤销/重做**：支持多步撤销 (Undo) 和重做 (Redo) 操作。
*   **导出**：
    *   💾 **保存图片**：支持将编辑完成的图片导出为 PNG 格式。

## 🛠 技术栈 (Tech Stack)

*   **Language**: TypeScript
*   **Build Tool**: Vite
*   **Rendering**: Native Canvas API (2D Context)
*   **Containerization**: Docker & Docker Compose

## 🚀 启动指南 (Getting Started)


### 本地命令启动 (Local Development)

如果你需要进行代码开发或调试，可以在本地运行。需要先安装 [Node.js](https://nodejs.org/) (建议 v16+)。

1.  **安装依赖**：
    ```bash
    npm install
    ```

2.  **启动开发服务器**：
    ```bash
    npm run dev
    ```

3.  **访问服务**：
    终端会输出访问地址，通常为：`http://localhost:3000`

## 📁 目录结构

```
.
├── src/            # 源代码
├── editor/     # 编辑器核心逻辑 (Canvas 渲染、事件处理)
├── main.ts     # 应用入口与 UI 交互
└── style.css   # 全局样式
├── package.json    # 依赖配置
└── vite.config.ts  # Vite 配置
└── README.md           # 项目说明文档
```
