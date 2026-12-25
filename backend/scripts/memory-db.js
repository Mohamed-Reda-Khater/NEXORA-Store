'use strict';

/**
 * Starts a throwaway MongoDB instance in memory so the API can run on a machine
 * without MongoDB installed. Data lives only while this process runs.
 *
 *   npm run db:memory        # in one terminal
 *   npm run dev              # in another
 *
 * For real use, point MONGODB_URI at a normal MongoDB server or Atlas cluster.
 */
const { MongoMemoryServer } = require('mongodb-memory-server');

async function main() {
  const server = await MongoMemoryServer.create({
    instance: { port: 27017, dbName: 'store' },
  });

  console.log(`[memory-db] running at ${server.getUri()}`);
  console.log('[memory-db] set MONGODB_URI=mongodb://127.0.0.1:27017/store in backend/.env');
  console.log('[memory-db] press Ctrl+C to stop (all data is lost)');

  const stop = async () => {
    await server.stop();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch((error) => {
  console.error('[memory-db] failed to start:', error);
  process.exit(1);
});
