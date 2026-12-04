# 🎡 小朋友遊戲樂園（記憶翻翻樂 ＋ 機器人走迷宮 PWA）

專為 5 歲小朋友設計的家庭專屬遊戲入口網站，無廣告、零外部相依、離線可玩，支援 **Windows 鍵鼠**、**Chromebook 觸控/鍵鼠** 與 **iPhone / iPad 全螢幕 PWA**。兩個遊戲共用同一個星星存摺！

## 內含遊戲
1. **🃏 記憶翻翻樂（`memory.html`）**
   - 4 種可愛主題（動物、水果、交通工具、海洋）與 3 種卡片數量（6 / 12 / 16 張）
   - 翻牌中文語音朗讀、防卡關發光提示、每 3 局護眼休息提醒
2. **🤖 機器人走迷宮（`maze.html`）**
   - 類似「電流急急棒」玩法：按住起點機器人出發，**手抬起來（放開滑鼠/觸控）或碰到牆壁都會立刻失敗**，要一口氣走到終點才過關！
   - **大迷宮鏡頭跟隨**：地圖比螢幕大很多，畫面會平滑跟著機器人移動，並附有右下角**即時小地圖**、**終點方向小指南針**，以及出發前可點選的「🔍 看全圖」功能
   - 3 種迷宮大小（簡單 / 普通 / 超大），每次都可隨機產生保證可通關的新迷宮，失敗也可直接「再試這一關」

---

## 💻 在 Windows 上立刻遊玩

有兩種方式，任選一種即可：

1. **最簡單（免啟動伺服器）**：直接雙擊 `index.html` 就能打開遊戲大廳選擇遊戲！
2. **完整 PWA 模式（推薦）**：雙擊 `start-windows.bat`，會自動在本機啟動 `http://localhost:8080` 並打開瀏覽器（使用 Windows 內建 PowerShell，不需額外安裝任何軟體）。

---

## 🐧 部署到 Ubuntu Server（Intel N150）

直接從 GitHub clone 到 Ubuntu Server：

```bash
git clone https://github.com/howdou/kid_entry.git
cd kid_entry
```

### 方式 A：Docker Compose（最推薦，開機會自動重啟）
```bash
docker compose up -d --build
```
完成後，家裡同 Wi-Fi 的 **Chromebook** 或 **iPhone** 打開瀏覽器輸入：
`http://<你的Ubuntu區網IP>:8080` 即可進入遊戲大廳！

### 方式 B：直接用 Python3（免 Docker，快速測試）
```bash
chmod +x start-ubuntu.sh
./start-ubuntu.sh 8080
```

---

## 📱 如何把網頁「安裝成 App」（PWA）

- **iPhone / iPad**：用 **Safari** 打開遊戲大廳網址 → 點下方「分享」按鈕 → 選「**加入主畫面**」→ 點「新增」。
- **Chromebook**：用 **Chrome** 打開網址 → 點網址列右側的「安裝」圖示即可放到桌面應用程式櫃。
