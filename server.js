const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files from the public directory
app.use(express.static(path.join(__dirname, 'public')));

// Raw body parser for upload test
app.use('/upload', express.raw({ type: '*/*', limit: '100mb' }));

// Ping endpoint - measures latency
app.get('/ping', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.json({ pong: Date.now() });
});

// Download endpoint - sends a large chunk of random data
app.get('/download', (req, res) => {
  const size = parseInt(req.query.size, 10) || 10 * 1024 * 1024; // default 10 MB
  const chunkSize = 64 * 1024; // 64 KB chunks
  const chunk = Buffer.alloc(chunkSize, 'x');

  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Length', size);
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  let sent = 0;
  function sendChunk() {
    while (sent < size) {
      const remaining = size - sent;
      const toSend = remaining < chunkSize ? chunk.slice(0, remaining) : chunk;
      const ok = res.write(toSend);
      sent += toSend.length;
      if (!ok) {
        res.once('drain', sendChunk);
        return;
      }
    }
    res.end();
  }
  sendChunk();
});

// Upload endpoint - receives data and discards it
app.post('/upload', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const received = req.body ? req.body.length : 0;
  res.json({ received });
});

app.listen(PORT, () => {
  console.log(`Speed test server running at http://localhost:${PORT}`);
});
