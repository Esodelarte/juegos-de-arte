// Service worker de «Juegos de arte» (ESO DEL ARTE)
// Permite usar la app sin conexión después de abrirla una vez con internet.
// Cuando cambies index.html no hace falta tocar este archivo: con conexión
// siempre se descarga la versión nueva; sin conexión se usa la guardada.

const CACHE = 'juegos-de-arte-v2';
const ARCHIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Intenta la red durante unos segundos; si no hay, usa la copia guardada.
function redConLimite(peticion, ms) {
  return new Promise((ok, ko) => {
    const t = setTimeout(() => ko(new Error('sin red')), ms);
    fetch(peticion).then((r) => { clearTimeout(t); ok(r); }, (err) => { clearTimeout(t); ko(err); });
  });
}

self.addEventListener('fetch', (e) => {
  const peticion = e.request;
  if (peticion.method !== 'GET') return;

  // La página principal: primero internet (para tener siempre la última versión)
  if (peticion.mode === 'navigate') {
    e.respondWith(
      redConLimite(new Request(peticion.url, { cache: 'no-cache' }), 4000)
        .then((resp) => {
          if (resp.ok) {
            const copia = resp.clone();
            caches.open(CACHE).then((c) => c.put('./index.html', copia));
          }
          return resp;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Resto (iconos, fuentes, imágenes…): copia guardada al momento y se actualiza en segundo plano
  e.respondWith(
    caches.match(peticion).then((guardada) => {
      const deRed = fetch(peticion)
        .then((resp) => {
          if (resp && (resp.ok || resp.type === 'opaque')) {
            const copia = resp.clone();
            caches.open(CACHE).then((c) => c.put(peticion, copia));
          }
          return resp;
        })
        .catch(() => guardada);
      return guardada || deRed;
    })
  );
});
