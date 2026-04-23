/* Speedtest client logic */

const PING_ROUNDS = 10;
const DOWNLOAD_SIZE = 20 * 1024 * 1024; // 20 MB
const UPLOAD_SIZE = 10 * 1024 * 1024;   // 10 MB
const UPLOAD_CHUNK = 1 * 1024 * 1024;   // 1 MB per XHR

function setStatus(msg) {
  document.getElementById('status').textContent = msg;
}

function setProgress(pct) {
  const wrap = document.getElementById('progress-wrap');
  const bar = document.getElementById('progress-bar');
  if (pct === null) {
    wrap.classList.remove('visible');
    bar.style.width = '0%';
  } else {
    wrap.classList.add('visible');
    bar.style.width = Math.min(100, pct) + '%';
  }
}

function setCardActive(id) {
  ['card-ping', 'card-download', 'card-upload'].forEach((c) => {
    const el = document.getElementById(c);
    el.classList.remove('active');
  });
  if (id) document.getElementById(id).classList.add('active');
}

function setCardDone(id) {
  const el = document.getElementById(id);
  el.classList.remove('active');
  el.classList.add('done');
}

function resetCards() {
  ['card-ping', 'card-download', 'card-upload'].forEach((c) => {
    const el = document.getElementById(c);
    el.classList.remove('active', 'done');
  });
  document.getElementById('val-ping').textContent = '--';
  document.getElementById('val-download').textContent = '--';
  document.getElementById('val-upload').textContent = '--';
}

// ─── Ping ──────────────────────────────────────────────────────────────────────
async function measurePing() {
  setCardActive('card-ping');
  setStatus('Midiendo ping…');
  const latencies = [];
  for (let i = 0; i < PING_ROUNDS; i++) {
    const t0 = performance.now();
    await fetch('/ping?r=' + Math.random(), { cache: 'no-store' });
    latencies.push(performance.now() - t0);
    setProgress(((i + 1) / PING_ROUNDS) * 100);
    await sleep(50);
  }
  latencies.sort((a, b) => a - b);
  const median = latencies[Math.floor(latencies.length / 2)];
  document.getElementById('val-ping').textContent = Math.round(median);
  setCardDone('card-ping');
  return median;
}

// ─── Download ─────────────────────────────────────────────────────────────────
function measureDownload() {
  return new Promise((resolve, reject) => {
    setCardActive('card-download');
    setStatus('Midiendo velocidad de descarga…');
    setProgress(0);

    const xhr = new XMLHttpRequest();
    xhr.open('GET', '/download?size=' + DOWNLOAD_SIZE + '&r=' + Math.random(), true);
    xhr.responseType = 'arraybuffer';
    xhr.setRequestHeader('Cache-Control', 'no-cache');

    const t0 = performance.now();
    let lastLoaded = 0;
    let lastTime = t0;

    xhr.onprogress = (e) => {
      if (e.lengthComputable) {
        const pct = (e.loaded / e.total) * 100;
        setProgress(pct);

        const now = performance.now();
        const dt = (now - lastTime) / 1000;
        if (dt > 0.3) {
          const bits = (e.loaded - lastLoaded) * 8;
          const speed = bits / dt / 1e6;
          document.getElementById('val-download').textContent = speed.toFixed(1);
          lastLoaded = e.loaded;
          lastTime = now;
        }
      }
    };

    xhr.onload = () => {
      const elapsed = (performance.now() - t0) / 1000;
      const bits = DOWNLOAD_SIZE * 8;
      const speed = bits / elapsed / 1e6;
      document.getElementById('val-download').textContent = speed.toFixed(1);
      setCardDone('card-download');
      resolve(speed);
    };

    xhr.onerror = () => reject(new Error('Download test failed'));
    xhr.send();
  });
}

// ─── Upload ───────────────────────────────────────────────────────────────────
async function measureUpload() {
  setCardActive('card-upload');
  setStatus('Midiendo velocidad de subida…');
  setProgress(0);

  const data = new Uint8Array(UPLOAD_CHUNK);
  crypto.getRandomValues(data);
  const blob = new Blob([data]);

  const chunks = Math.round(UPLOAD_SIZE / UPLOAD_CHUNK);
  const t0 = performance.now();

  for (let i = 0; i < chunks; i++) {
    await uploadChunk(blob);
    setProgress(((i + 1) / chunks) * 100);
    const elapsed = (performance.now() - t0) / 1000;
    const uploaded = (i + 1) * UPLOAD_CHUNK;
    const speed = (uploaded * 8) / elapsed / 1e6;
    document.getElementById('val-upload').textContent = speed.toFixed(1);
  }

  const elapsed = (performance.now() - t0) / 1000;
  const speed = (UPLOAD_SIZE * 8) / elapsed / 1e6;
  document.getElementById('val-upload').textContent = speed.toFixed(1);
  setCardDone('card-upload');
  return speed;
}

function uploadChunk(blob) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/upload?r=' + Math.random(), true);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.onload = resolve;
    xhr.onerror = () => reject(new Error('Upload chunk failed'));
    xhr.send(blob);
  });
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function startTest() {
  const btn = document.getElementById('btn-start');
  btn.disabled = true;
  btn.textContent = 'Probando…';

  resetCards();
  setProgress(0);

  try {
    await measurePing();
    await measureDownload();
    await measureUpload();

    setProgress(null);
    setStatus('¡Test completado!');
    btn.textContent = 'Repetir Test';
  } catch (err) {
    setStatus('Error: ' + err.message);
    btn.textContent = 'Reintentar';
  } finally {
    btn.disabled = false;
  }
}
