# 奶蛙 Naigua

一只奶黄色、扶着肚子站立的桌面宠物。单击会捧腹大笑，按住可以拖动。包含透明桌面应用与浏览器互动预览。

## Windows 桌面版

解压 `Naigua-Windows-x64.zip`，打开文件夹，双击 **Naigua.exe**。请保留同目录的其他文件。

- **单击奶蛙**：约 3.5 秒捧腹大笑，伴随本地合成的夸张笑声；连续点击不会叠加。
- **按住拖动**：移动桌宠，自动记住位置。拖动不会触发大笑。
- **右键奶蛙**：修改大小、音量、静音、置顶，重置位置或退出。
- **系统托盘**：隐藏、找回奶蛙，或退出程序。
- **透明区域**：鼠标点击会穿透到下方桌面和其他窗口。

应用未做商业代码签名，Windows 可能显示未知发布者提示。只运行来自你信任来源的构建。

## 从源码运行

需要 Node.js **22.12+** 或 **24+**、npm，以及带图形桌面的 Windows / macOS / Linux。

```sh
npm ci
npm start
```

`npm start` 先构建页面，再打开 Electron 透明桌宠。关闭窗口会隐藏到托盘，彻底退出请使用右键或托盘菜单。

浏览器预览：

```sh
npm run dev
```

浏览器预览包含可拖动角色、完整大笑、大小和音效设置。浏览器无法在其他桌面应用上方悬浮，也无法点击穿透其他应用；这些能力由 Electron 桌面版提供。

开发桌面版时，先运行 Vite，再在另一终端运行：

```sh
# macOS / Linux
NAIGUA_DEV_URL=http://127.0.0.1:5173 npm run desktop
# PowerShell
$env:NAIGUA_DEV_URL='http://127.0.0.1:5173'; npm run desktop
```

## 构建和验证

```sh
npm run build
npm test
npm run test:desktop
npm run package:win
```

Windows x64 便携目录输出到 `release/Naigua-win32-x64/`，无需在本地安装 Node.js。打包需要访问 Electron 官方 GitHub Release 下载域名；校验和与 TLS 验证均保留，应用本身未做代码签名。打包器使用 JavaScript 写入 Windows 元数据，无需 Wine。使用 HTTP(S) 代理的 Node.js 24 环境可以设置 `NODE_USE_ENV_PROXY=1` 后再执行下载或打包。

浏览器测试优先使用 `CHROMIUM_PATH` 指定的 Chromium，其次使用 `/usr/bin/chromium`。其他系统可先运行 `npx playwright install chromium`。测试覆盖完整大笑、重复点击、拖动、重置、偏好持久化、键盘、移动端及桌面说明。

`test:desktop` 需要图形桌面或 Xvfb，并使用构建后的页面验证原生窗口、透明像素、大笑、IPC 设置及重启恢复。在 Linux X11 环境中可额外设置 `NAIGUA_TEST_NATIVE_POINTER=1`，通过 Python 3 和系统 libX11/libXtst 验证真实鼠标拖动、点击和透明穿透。仅容器测试如无法启用 Chromium 沙箱，可设置 `NAIGUA_TEST_NO_SANDBOX=1`；正常应用启动保持默认沙箱。

## 实现

- Electron 主进程负责透明无边框窗口、置顶、托盘、屏幕边界、位置和偏好保存。
- 隔离 preload 只暴露白名单 IPC，渲染进程禁用 Node.js，并启用沙箱。
- 六格透明 PNG 动作图集配合状态机、呼吸动画和笑到抖动的形变。
- 根据当前动作的透明像素计算鼠标命中，角色之外的区域不挡住桌面。
- Web Audio 本地合成笑声，无需联网、麦克风、API 密钥或远程音频。
- 设置保存在浏览器 localStorage 或 Electron 用户数据目录；不会上传数据。

第一版支持拖动移动；自主散步暂未加入。奶蛙形象按用户参考图制作，动画是姿势序列切换配合形变，并非完整 3D 骨骼动画。
