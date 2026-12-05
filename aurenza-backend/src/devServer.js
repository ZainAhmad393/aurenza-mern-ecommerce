const port = Number(process.env.PORT) || 5000;
process.env.PORT = String(port);
const app = require('./server');
app.startServer(port);
