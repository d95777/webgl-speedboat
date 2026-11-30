# 快艇绕标 · WebGL + GLSL

驾驶快艇绕过浮标。船尾的水花和尾浪实时生成，尾浪抵达岸边后，礁石周围的水位、白沫和湿痕随之变化。

## 直接玩

[下载单文件游戏](https://github.com/d95777/webgl-speedboat/raw/refs/heads/main/index.html)，保存后双击，用支持 WebGL 2 的浏览器打开。所有资源已内嵌，离线也能玩。

## 修改源码

展开的工程在 [source](source/) 目录。尾浪在 [wake.js](source/src/wake.js)，礁石附近的水面交互在 [shore.js](source/src/shore.js)。

使用 Python 3 运行 `py source/rebuild.py`，即可在 `source` 目录得到可以双击运行的 HTML。
