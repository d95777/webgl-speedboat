# 快艇绕标 · WebGL + GLSL

驾驶快艇绕过浮标。船尾的水花和尾浪实时生成，尾浪抵达岸边后，礁石周围的水位、白沫和湿痕随之变化。

![快艇经过红色浮标，弧形尾浪扫过透明浅水区](screenshots/turn.webp)

## 项目介绍

这是「不吃鱼·游戏制作 番外 EP.04」快艇绕标的原生 WebGL 2 版本。转向时，白色尾浪沿船刚刚走过的弧线展开。透过浅水可以看到沙底光纹，镜头右侧能看到礁石和岸边的浪线。过门、收旗、冲线后，画面中央会出现金锚。

## 直接玩

[下载单文件游戏](https://github.com/d95777/webgl-speedboat/raw/refs/heads/main/index.html)，保存后双击，用支持 WebGL 2 的浏览器打开。所有资源已内嵌，离线也能玩。

按住 ↑ 或 W 加油，← → 或 A、D 转向。从红黄浮标之间穿过，黄标顶灯会变绿。用船身碰到三面小旗，再从黑白格线两端之间正向冲线，就能拿到金锚。漏掉的旗可以在下一圈补收。

## 修改源码

展开的工程在 [source](source/) 目录。门灯、小旗和终点线由 [course-mesh.js](source/src/course-mesh.js) 生成三维网格，船与赛道的相交检测在 [course.js](source/src/course.js)。尾浪在 [wake.js](source/src/wake.js)，礁石附近的水面交互在 [shore.js](source/src/shore.js)。

使用 Python 3 运行 `py source/rebuild.py`，即可在 `source` 目录得到可以双击运行的 HTML。

## 冲线实机画面

![冲线后的金锚与海面上逐渐散开的尾浪](screenshots/finish.webp)
