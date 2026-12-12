# dopamine-schedule（公开作品集仓库，GitHub：czynk5tcn2-afk/Tsibec-schedule-and-quiz）

- 说明和用法都在 `README.md`，接手先读它。
- 这是**公开仓库**，推送前查真实数据：只放示例课程、示例题目，检查没有真实课表、真实题库、个人信息和私人说明。
- 演示站：https://tsibec-schedule-and-quiz.czynk5tcn2.workers.dev 。Cloudflare Worker 静态资源，配置在 `wrangler.jsonc`，更新用 `npx wrangler deploy`。
- 英文版在 `site/en/`（2026-12-12 从 Tsibec-dopamine-schedule 并入），英文说明是 `README.en.md`；它的离线缓存和做题记录跟中文版分开（缓存名带 `en`，记录存 `en:` 开头的键）。
