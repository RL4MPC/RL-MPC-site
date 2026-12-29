# RL-MPC 导航视频对比

[打开 GitHub Pages](https://rl4mpc.github.io/RL-MPC-site/)

选择 6 人、12 人或 18 人场景，可同时播放 RL-MPC（RL150）、固定权重 MPC 和 TMPC 的视频。后两者各提供 Default、Track、Occupancy 三种方案。进度条、播放速度、暂停和重播对全部选中视频生效。

| 行人数 | 场景种子 | 视频数 |
| --- | --- | --- |
| 6 | 1347018003 | 7 |
| 12 | 784196178 | 7 |
| 18 | 507719708 | 7 |

每位行人在独立的随机起点和终点之间往返。视频由实际仿真轨迹绘制，每个案例仅供展示。素材为 1080p、30 fps 的独立 MP4，位于 `assets/roundtrip/`。旧版视频留在 `assets/scenes/`。

在仓库根目录运行 `python3 -m http.server 8000` 后访问 [本地预览](http://localhost:8000/)。网站使用 main 分支根目录直接发布。
