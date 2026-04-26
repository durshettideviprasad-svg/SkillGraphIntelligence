const http = require('http');
const server = http.createServer((req, res) => {
  res.writeHead(200, {'Content-Type': 'text/plain'});
  res.end('OK');
});
server.listen(3005, '0.0.0.0', () => {
  console.log('Server running on port 3005');
});