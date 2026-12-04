FROM nginx:alpine

# 複製遊戲大廳與所有遊戲靜態檔案到 Nginx 預設目錄
COPY index.html hub.css memory.html styles.css app.js maze.html maze.css maze.js manifest.json sw.js /usr/share/nginx/html/
COPY icons /usr/share/nginx/html/icons

EXPOSE 80
