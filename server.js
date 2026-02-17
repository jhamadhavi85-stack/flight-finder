const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');
const { generateFlights } = require('./mockFlights');

const PORT = process.env.PORT || 3000;

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  if (pathname === '/api/search' && req.method === 'GET') {
    return handleSearch(parsedUrl.query, res);
  }

  let filePath = path.join(__dirname, 'public', pathname === '/' ? 'index.html' : pathname);
  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not found' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
});

function handleSearch(query, res) {
  try {
    const { origin, destination, windowStart, windowEnd, tripDuration, numStops } = query;

    if (!origin || !destination || !windowStart || !windowEnd || !tripDuration) {
      return sendJSON(res, 400, { error: 'Missing required parameters.' });
    }

    const dur = parseInt(tripDuration, 10);
    const stops = parseInt(numStops ?? '1', 10);

    if (isNaN(dur) || dur < 1 || dur > 90) {
      return sendJSON(res, 400, { error: 'Trip duration must be 1-90 days.' });
    }
    if (isNaN(stops) || stops < 0 || stops > 3) {
      return sendJSON(res, 400, { error: 'Stops must be 0-3.' });
    }

    const start = new Date(windowStart + 'T00:00:00');
    const end = new Date(windowEnd + 'T00:00:00');

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return sendJSON(res, 400, { error: 'Invalid date format.' });
    }
    if (end <= start) {
      return sendJSON(res, 400, { error: 'Window end must be after window start.' });
    }

    const candidates = [];
    const cursor = new Date(start);

    while (true) {
      const departDate = cursor.toISOString().split('T')[0];
      const returnDateObj = new Date(cursor);
      returnDateObj.setDate(returnDateObj.getDate() + dur);
      const returnDate = returnDateObj.toISOString().split('T')[0];

      if (returnDateObj > end) break;

      const outboundFlights = generateFlights(origin, destination, departDate, stops);
      const returnFlights = generateFlights(destination, origin, returnDate, stops);

      if (outboundFlights.length > 0 && returnFlights.length > 0) {
        candidates.push({
          departDate,
          returnDate,
          outbound: outboundFlights[0],
          return: returnFlights[0],
          totalPrice: outboundFlights[0].price + returnFlights[0].price,
        });
      }

      cursor.setDate(cursor.getDate() + 1);
    }

    if (candidates.length === 0) {
      return sendJSON(res, 400, {
        error: 'No valid date combinations found. Make sure the window is large enough for the trip duration.',
      });
    }

    const best = candidates.reduce((min, c) => (c.totalPrice < min.totalPrice ? c : min), candidates[0]);

    sendJSON(res, 200, { best, candidates });
  } catch (err) {
    console.error('Search error:', err);
    sendJSON(res, 500, { error: 'Internal server error.' });
  }
}

function sendJSON(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

server.listen(PORT, () => {
  console.log(`\n  FlightFlex running at http://localhost:${PORT}\n`);
});
