/* 連線測試用的牽線伺服器（9017 埠）。先在任一暫存資料夾 npm i peer，再 PEER_DIR=<那個資料夾>/ node ps.mjs */
import { createRequire } from 'module'; const { PeerServer } = createRequire(process.env.PEER_DIR)('peer'); PeerServer({ host: '0.0.0.0', port: 9017, path: '/' }); console.log('up');
