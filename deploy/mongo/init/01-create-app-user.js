// Runs once, when the mongo-data volume is empty (first start). Creates the account the backend
// uses: read and write on the application database only, never the root account.
// Values come from docker-compose.yml (MONGO_APP_*), themselves read from .env.
const dbName = process.env.MONGO_APP_DATABASE;

db.getSiblingDB(dbName).createUser({
  user: process.env.MONGO_APP_USERNAME,
  pwd: process.env.MONGO_APP_PASSWORD,
  roles: [{ role: 'readWrite', db: dbName }],
});
