import { createApp } from './app';
import { config } from './config';
import { openDatabase } from './db';

const db = openDatabase(config.databasePath);
const app = createApp(db);

app.listen(config.port, () => {
  // eslint-disable-next-line no-console
  console.log(`API listening on http://localhost:${config.port} (db: ${config.databasePath})`);
});
