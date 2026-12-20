# Free Block Games – 方块掉落与游戏速查

[English](./README.md)

专为 **[FreeBlockGames.com](https://freeblockgames.com/)** 打造的轻量级 Manifest V3 浏览器侧边栏扩展（支持 Chrome、Edge、Firefox）。

## 核心功能

- **常驻浏览器侧边栏（Side Panel）** — 点击工具栏图标即可展开侧边栏，切标签页或点网页其他区域都不会误关，键盘操作更顺手。
- **内置离线「Block Drop」掉落方块小游戏** — 支持幽灵落点预览、下一个方块预览、键盘（方向键 / WASD / 空格直落 / P 暂停）与鼠标按钮双操作、本地最高分、复古 Web Audio 音效与**自动存档**。
- **方块游戏速查（游戏库 Tab）** — 搜索官网精选的方块解谜、掉落与流沙、2048 与合成、打砖块、色彩滑动、体素建造等免费网页游戏。
- **本地收藏与随机推荐** — 一键星标收藏常玩游戏，或点击「Random」立刻推荐一款。
- **极简权限 & 纯本地代码** — 仅使用 `sidePanel` 界面权限（不申请 `host_permissions` / `content_scripts`，无敏感权限弹窗），小游戏 100% 本地运行。

## 本地开发与打包

需要 Node.js 22+：

```bash
# 运行单元测试与多语言校验
npm run check

# 打包 Chrome/Edge 与 Firefox 安装包到 dist/
npm run package
```

## 隐私与开源协议

- [隐私政策](./PRIVACY.md)
- [MIT License](./LICENSE)
