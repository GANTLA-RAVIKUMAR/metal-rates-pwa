'use strict';

const OUNCE_GRAMS = 31.1034768;
const REFRESH_INTERVAL = 15 * 60 * 1000;
const CACHE_KEY = 'metalRatesCache';
const WEIGHT_KEY = 'metalRatesWeight';
const API = {
  gold: 'https://api.gold-api.com/price/XAU',
  silver: 'https://api.gold-api.com/price/XAG',
  platinum: 'https://api.gold-api.com/price/XPT',
  fx: 'https://open.er-api.com/v6/latest/USD'
};

let weight = Number(localStorage.getItem(WEIGHT_KEY)) || 1;
let rates = null;
let refreshing = false;
let deferredInstallPrompt = null;

const $ = id => document.getElementById(id);
const fmt = n => new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2, minimumFractionDigits: 2
}).format(n);

function setStatus(label, offline = false) {
  $('liveLabel').textContent = label;
  $('status').classList.toggle('offline', offline);
}

function render() {
  if (!rates) return;
  for (const key of ['gold', 'silver', 'platinum']) {
    const value = rates[key] / OUNCE_GRAMS * weight;
    const node = $(key);
    node.replaceChildren(document.createTextNode('₹' + fmt(value)));
    const small = document.createElement('small');
    small.textContent = `INR · ${weight === 1000 ? '1 kg' : weight + ' g'}`;
    node.appendChild(small);
  }
  $('unitLabel').textContent = weight === 1000 ? 'Per 1 kilogram' : `Per ${weight} gram${weight === 1 ? '' : 's'}`;
}

function showCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (!cached?.rates || !cached?.lastUpdated) return false;
    const values = ['gold', 'silver', 'platinum'].map(k => Number(cached.rates[k]));
    if (values.some(v => !Number.isFinite(v) || v <= 0)) return false;
    rates = cached.rates;
    render();
    $('updated').textContent = 'Last saved · ' + new Date(cached.lastUpdated).toLocaleString('en-IN');
    setStatus('SAVED DATA', true);
    return true;
  } catch (_) {
    return false;
  }
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function refresh() {
  if (refreshing) return;
  refreshing = true;
  const button = $('refresh');
  button.disabled = true;
  button.textContent = 'Updating…';
  $('message').classList.remove('error');

  try {
    const [g, s, p, fx] = await Promise.all([
      fetchJson(API.gold), fetchJson(API.silver),
      fetchJson(API.platinum), fetchJson(API.fx)
    ]);
    const usdInr = Number(fx?.rates?.INR);
    const getPrice = o => Number(o?.price ?? o?.value ?? o?.ask);
    const usdPrices = { gold: getPrice(g), silver: getPrice(s), platinum: getPrice(p) };
    if (!Number.isFinite(usdInr) || usdInr <= 0 ||
        Object.values(usdPrices).some(v => !Number.isFinite(v) || v <= 0)) {
      throw new Error('The rate provider returned incomplete data.');
    }

    rates = {
      gold: usdPrices.gold * usdInr,
      silver: usdPrices.silver * usdInr,
      platinum: usdPrices.platinum * usdInr
    };
    const now = new Date();
    localStorage.setItem(CACHE_KEY, JSON.stringify({ rates, lastUpdated: now.toISOString() }));
    render();
    $('updated').textContent = 'Updated ' + now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    setStatus('LIVE DATA');
    $('message').textContent = 'Spot-market estimate converted to INR. Excludes GST, making charges, local premiums and dealer margins.';
  } catch (error) {
    const hasSavedData = rates !== null || showCache();
    setStatus(hasSavedData ? 'SAVED DATA' : 'OFFLINE', true);
    $('message').classList.add('error');
    $('message').textContent = hasSavedData
      ? 'Live update unavailable. Showing the last saved rates; connect to the internet and refresh to update.'
      : 'Could not load rates. Check your internet connection and try again.';
    if (!hasSavedData) $('updated').textContent = 'Live update unavailable';
  } finally {
    refreshing = false;
    button.disabled = false;
    button.textContent = '↻ Refresh rates';
  }
}

document.querySelectorAll('.tab').forEach(button => {
  const selected = Number(button.dataset.weight) === weight;
  button.setAttribute('aria-selected', String(selected));
  button.addEventListener('click', () => {
    weight = Number(button.dataset.weight);
    localStorage.setItem(WEIGHT_KEY, String(weight));
    document.querySelectorAll('.tab').forEach(tab =>
      tab.setAttribute('aria-selected', String(tab === button)));
    render();
  });
});

$('refresh').addEventListener('click', refresh);

window.addEventListener('online', refresh);
window.addEventListener('offline', () => {
  if (rates) setStatus('SAVED DATA', true);
  else setStatus('OFFLINE', true);
});

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  $('install').style.display = 'inline-block';
});
$('install').addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  $('install').style.display = 'none';
});
window.addEventListener('appinstalled', () => {
  $('install').style.display = 'none';
  deferredInstallPrompt = null;
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(error => {
      console.error('Service worker registration failed:', error);
    });
  });
}

showCache();
refresh();
setInterval(() => {
  if (document.visibilityState === 'visible') refresh();
}, REFRESH_INTERVAL);
