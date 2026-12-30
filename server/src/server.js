const app = require('./app');
const ENV = require('./config/env');

app.listen(ENV.PORT, () => {
  console.log(`Zyra HRMS API running on port ${ENV.PORT} (client host: ${ENV.CLIENT_HOST})`);
});
