// Keeps the app usable without a connection. When the service worker is installed it stores every file
// of the build it belongs to, so the stored copy is always one whole build. With a connection the page
// comes fresh from the network; without one, or on a very slow one, it comes from the stored copy.
const CACHE = 'musicai-preview-ab475ddd6b'; // the build puts a name made from the built files here
const FILES = ["assets/36-D39HZDfj.mp3","assets/39-CB4pCFcF.mp3","assets/42-IRLD6RFK.mp3","assets/45-BWlIvoyf.mp3","assets/48-BU2A8JRC.mp3","assets/51-tX-hNe_V.mp3","assets/54-CuFsCks2.mp3","assets/57-BRtBQMd4.mp3","assets/60-CD4ntBsZ.mp3","assets/63-BKEGqNEt.mp3","assets/66-CYviMqQy.mp3","assets/69-CfzQ9eXC.mp3","assets/72-CZe1Hhsd.mp3","assets/75-DPrw3Y_K.mp3","assets/78-CnR-jzdI.mp3","assets/81-Ds1ZToHo.mp3","assets/84-DMEVXN1-.mp3","assets/barre-BeEdtwBV.js","assets/chop-R8pvmRXb.js","assets/close-DquDyyPL.js","assets/depth-5SYNnalj.js","assets/free-B1ieensN.js","assets/hold-BCPeUUEK.js","assets/index-E85yNu5y.js","assets/index-fG4WkDoM.css","assets/instrument-sans-BVScPF0l.woff2","assets/inter-latin-wght-normal-Dx4kXJAl.woff2","assets/literata-latin-opsz-normal-BHZsWIlc.woff2","assets/mute-DVT2ZBL5.js","assets/node.browser-BtQAiMfA.js","assets/node.browser-vArpwnkf.js","assets/piano-bob-DdbdLAFl.js","assets/piano-chord-CBnEFv-D.js","assets/piano-edge-CIcmjhHG.js","assets/piano-five-BvQoXpka.js","assets/piano-flat-Cf8aPwAm.js","assets/piano-hand-DDr43apY.js","assets/piano-look-Dmd0hOqw.js","assets/piano-near-Bq20ffK6.js","assets/piano-pedal-yix5w5yf.js","assets/piano-reach-Dfscu4wa.js","assets/piano-seat-BTIFIZ6T.js","assets/piano-shoulders-CX2LMbW-.js","assets/piano-thumb-CeiXPGln.js","assets/piano-tip-Cg6roxvi.js","assets/piano-wrist-Lo1LG0GK.js","assets/pick-CBv27NDe.js","assets/press-DpAwa3f9.js","assets/rest-Diuh5ovB.js","assets/small-barre-Bwq7uuN1.js","assets/strum-Ay28a-Rl.js","assets/thumb-BSzd_-28.js","assets/tilt-CSvqrFxO.js","assets/tip-B7gO1ErZ.js","assets/wire-UOR7H6AF.js","index.html","logo.svg","look.js","manifest.webmanifest","preview.css","third-party-licenses.txt"]; // the build puts the app's files here

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(['./', ...FILES].map(async (path) => {
      // 'reload' goes past the browser's own cache, so a new build is fetched whole.
      const response = await fetch(new Request(path, { cache: 'reload' }));
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      await cache.put(path, response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith('musicai-preview-') && name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

function fromNetwork(request, patience) {
  if (!patience) return fetch(request);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('slow network')), patience);
    fetch(request).then(
      (response) => { clearTimeout(timer); resolve(response); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  // Requests to Claude go straight to the network and are never stored.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Built files have a hash in their name, so a stored copy never goes stale.
    if (url.pathname.includes('/assets/')) return (await cache.match(request)) || fetch(request);
    const page = request.mode === 'navigate';
    try {
      return await fromNetwork(request, page ? 4000 : 0);
    } catch (error) {
      const stored = (await cache.match(request, { ignoreSearch: true })) || (page ? await cache.match('./') : undefined);
      if (stored) return stored;
      if (page) return fetch(request);
      throw error;
    }
  })());
});
