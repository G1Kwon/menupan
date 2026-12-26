import { startServer } from '../server.mjs';

// 테스트 프로세스가 먼저 끝나도 서버가 남지 않게 한다.
process.on('disconnect', () => process.exit());

const server = await startServer({ dataPath: process.argv[2], port: 0 });
process.send(server.address().port);
