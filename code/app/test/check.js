import { createChrome } from '../chrome.js';
import { getPlace } from '../place.js';
import { TOKYO, inJapan, nearest, nearestTwo, nextPage, pairAt } from '../cameras.js';

const scenario = new URLSearchParams(location.search).get('s') || 'feed';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));

const wait = async (fn, ms = 3000, msg = 'ready') => {
    const t = Date.now();
    while (Date.now() - t < ms) {
        if (fn()) return true;
        await sleep(20);
    }
    if (msg) ok(false, msg);
    return false;
};

const log = [];
const ok = (cond, msg) => { log.push(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); };
let sawNewsFirst = false;
let sawJapanHeld = false;
let sawJapanSwitch = false;
let sawSplash = false;
let sawIdle = false;
let sawNextNow = false;
let sawNewsVid = false;
let sawNoSplash = false;

const articles = () => $$('#feed article');
const titles = () => articles().map(a => $('h2', a).textContent.trim());
const magTitles = () => titles().filter(t => t.startsWith('M'));
const classes = () => articles().map(a => a.className.trim());
const sources = () => articles().map(a => $('.sources', a).textContent);
const href = a => (a.getAttribute('onclick') || '').match(/window\.open\('([^']*)'/)?.[1] || '';
const mapsQuery = a => {
    try { return new URL(href(a)).searchParams.get('query') || ''; }
    catch { return ''; }
};

const goJapan = () => {
    $('#topic').value = 'japan';
    $('#topic').dispatchEvent(new Event('change'));
};


const CHROME = {
    closed: { main: 'LIVE NEWS', secondary: null, back: false },
    news: { main: 'ENGLISH', secondary: 'LIVE CAMERAS', back: true },
    newsEn: { main: 'JAPANESE', secondary: 'LIVE CAMERAS', back: true },
    cameras: { main: 'NEXT', secondary: 'LIVE NEWS', back: true },
};
const readHtmlChrome = () => ({
    main: $('#MainButton').textContent,
    secondary: $('#SecondaryButton').hidden ? null : $('#SecondaryButton').textContent,
    back: !$('#BackButton').hidden,
});
const sameChrome = (got, exp, label) => {
    ok(got.main === exp.main, `${label} main`);
    ok(got.secondary === exp.secondary, `${label} secondary`);
    ok(got.back === exp.back, `${label} back`);
};
const readNativeChrome = () => {
    const { MainButton: m, SecondaryButton: s, BackButton: b } = globalThis.Telegram.WebApp;
    return { main: m.text, secondary: s.isVisible ? s.text : null, back: b.isVisible };
};
const htmlChromeApi = {
    main: () => $('#MainButton').click(),
    secondary: () => $('#SecondaryButton').click(),
    back: () => $('#BackButton').click(),
    read: readHtmlChrome,
    primaryRight: () => $('#SecondaryButton').hidden
        || $('#MainButton').getBoundingClientRect().left > $('#SecondaryButton').getBoundingClientRect().left,
};
const nativeChromeApi = {
    main: () => globalThis.Telegram.WebApp.MainButton.click(),
    secondary: () => globalThis.Telegram.WebApp.SecondaryButton.click(),
    back: () => globalThis.Telegram.WebApp.BackButton.click(),
    read: readNativeChrome,
    primaryRight: () => globalThis.Telegram.WebApp.SecondaryButton.position === 'left',
};
const walkLiveChrome = async (api, tag) => {
    sameChrome(api.read(), CHROME.closed, `${tag} closed`);
    api.main();
    if (!await wait(() => !$('#live').hidden, 3000, `${tag} open`)) return;
    sameChrome(api.read(), CHROME.news, `${tag} news`);
    ok(api.primaryRight(), `${tag} primary right`);
    api.main();
    if (!await wait(() => api.read().main.includes('JAPANESE'), 3000, `${tag} en`)) return;
    sameChrome(api.read(), CHROME.newsEn, `${tag} en`);
    api.secondary();
    if (!await wait(() => api.read().main === 'NEXT', 3000, `${tag} cameras`)) return;
    sameChrome(api.read(), CHROME.cameras, `${tag} cameras`);
    ok(api.primaryRight(), `${tag} primary right cameras`);
    api.secondary();
    if (!await wait(() => api.read().main.includes('JAPANESE'), 3000, `${tag} news again`)) return;
    sameChrome(api.read(), CHROME.newsEn, `${tag} news keeps lang`);
    api.back();
    if (!await wait(() => $('#live').hidden, 3000, `${tag} back`)) return;
    sameChrome(api.read(), CHROME.closed, `${tag} closed again`);
};
const openTgLive = async () => {
    await wait(() => globalThis.Telegram.WebApp.MainButton.isVisible, 3000, 'native main');
    globalThis.Telegram.WebApp.MainButton.click();
    await wait(() => !$('#live').hidden);
};
const liveReady = () => $('#liveFrame')?.dataset.ready === '1';
const tapLive = async () => {
    await wait(liveReady);
    $('#live > p').click();
};

const COUNT = {
    empty: 0,
    fresh: 1,
    feed: 3,
    'feed-es': 3,
    'feed-click': 3,
    lang: 3,
    'lang-es': 1,
    'lang-ja': 1,
    'lang-en': 1,
    'lang-ua': 1,
    'lang-ua-ja': 1,
    'lang-uscore': 1,
    'lang-nav': 1,
    'lang-default': 1,
    'lang-bad-nb': 1,
    'lang-keep': 1,
    'feed-count': 2,
    outage: 7,
    'outage-age': 6,
    'outage-es': 4,
    'outage-jp': 4,
    'outage-down': 3,
    'outage-resolved': 4,
    'outage-shape': 3,
    'outage-ended': 4,
    'outage-html': 3,
    'outage-created': 4,
    'outage-slow': 3,
    'outage-cache': 4,
    'outage-ttl': 4,
    'outage-cached-es': 4,
    'outage-keep': 4,
    'outage-empty': 4,
    spike: 6,
    'spike-quiet': 3,
    'spike-es': 5,
    'spike-jp': 5,
    'spike-down': 3,
    'spike-cap': 8,
    'spike-shape': 3,
    'spike-html': 3,
    'spike-floor': 5,
    'spike-noname': 4,
    'spike-red': 4,
    'spike-green': 4,
    'spike-cache': 4,
    'spike-ttl': 4,
    'spike-cached-es': 4,
    'spike-keep': 4,
    'spike-empty': 4,
    fx: 4,
    'fx-es': 4,
    'fx-jp': 4,
    'fx-down': 3,
    'fx-cache': 4,
    'fx-ttl': 4,
    'fx-cached-es': 4,
    'fx-red': 4,
    'feed-nosource': 2,
    'cluster-cache': 3,
    'cluster-ttl': 3,
    'cluster-cached-es': 3,
    'cluster-keep': 3,
    'cluster-empty': 3,
    'cluster-yday': 2,
    'topic-switch': 3,
    'lang-switch': 3,
    yesterday: 2,
    'yesterday-stale': 2,
    'yesterday-sha': 2,
    'yesterday-lang': 2,
    'yesterday-shared': 2,
    'yesterday-topic': 2,
    'yesterday-fail': 3,
    'yesterday-one': 1,
    'yesterday-jp': 2,
    'yesterday-retry': 3,
    'quake-west': 1,
    'quake-down': 5,
    'weather-down': 2,
    'weather-down-jp': 1,
    'weather-html': 1,
    'weather-city': 3,
    'weather-tg': 3,
    'weather-level': 1,
    'weather-stale': 3,
    'weather-leave': 3,
    'weather-nolm': 3,
    'weather-no-c20': 1,
    'weather-panel': 1,
    'watch-stop': 0,
    'haptic-tg': 3,
    quakes: 2,
    'quake-mag': 1,
    'quake-age': 1,
    'quake-blink': 2,
    'quake-palette': 4,
    'quake-hold': 3,
    'quake-drop': 2,
    'quake-combo': 2,
    'quake-cod': 2,
    'quake-bad-cod': 1,
    weather: 3,
    'weather-l2': 1,
    'weather-l4': 1,
    'weather-l10': 1,
    'weather-jp': 3,
    'weather-ip': 3,
    'geo-wins': 3,
    'geo-refresh': 3,
    'weather-osaka': 1,
    'weather-hokkaido': 2,
    'japan-jp': 6,
    'japan-us': 6,
    'jma-429': 1,
    'jma-wait': 4,
    'jma-switch': 4,
    'japan-es': 6,
    mix: 6,
    live: 0,
    'live-open': 0,
    'live-yt': 0,
    'live-en': 0,
    'live-back': 0,
    'live-topic': 0,
    'live-cameras': 0,
    'live-next': 0,
    'live-cams-news': 0,
    'live-cams-down': 0,
    'live-reopen': 0,
    'live-tg': 0,
    'live-tg-cams': 0,
    'live-tg-open': 0,
    'live-tg-early': 0,
    'live-tg-slow': 0,
    'live-tg-back': 0,
    'live-tg-next': 0,
    'live-tg-switch': 0,
    'live-web': 0,
    'cams-cache': 0,
    cameras: 3,
    chrome: 3,
};

const ready = async () => {
    if (scenario === 'loading') {
        await sleep(80);
        return;
    }
    if (scenario === 'stale-load') {
        $('#topic').value = 'tech';
        $('#topic').dispatchEvent(new Event('change'));
        await wait(() => titles()[0] === 'Foundry wins contract');
        return;
    }
    if (scenario === 'outage-slow') {
        await wait(() => titles()[0] === 'Foundry wins contract');
        sawNewsFirst = !classes().some(c => c.includes('quake'));
        await wait(() => titles()[0] === 'GitHub: Actions down');
        return;
    }
    if (scenario === 'jma-wait') {
        await sleep(80);
        sawJapanHeld = $('#status')?.textContent === 'Loading…' && !titles().some(t => t === 'Diet passes bill');
        await wait(() => titles().some(t => t.includes('Heavy rain')));
        return;
    }
    if (scenario === 'jma-switch') {
        await wait(() => titles()[0] === 'Four outlets on rates');
        goJapan();
        await sleep(80);
        sawJapanSwitch = $('#topic').value === 'japan'
            && $('#status')?.textContent === 'Loading…'
            && !titles().some(t => t === 'Four outlets on rates');
        await wait(() => titles().some(t => t.includes('Heavy rain')));
        return;
    }
    if (scenario === 'outage-leave') {
        await wait(() => titles()[0] === 'Foundry wins contract');
        $('#topic').value = 'finance';
        $('#topic').dispatchEvent(new Event('change'));
        await wait(() => titles()[0] === 'Four outlets on rates');
        await sleep(300);
        return;
    }
    await wait(() => !$('#status') || $('#status').textContent !== 'Loading…');
    const n = COUNT[scenario];
    if (n) await wait(() => articles().length >= n);
    if (scenario === 'topic-switch') {
        $('#topic').value = 'tech';
        $('#topic').dispatchEvent(new Event('change'));
        await wait(() => titles()[0] === 'Foundry wins contract');
    }
    if (scenario === 'lang-switch') {
        $('#lang').value = 'es';
        $('#lang').dispatchEvent(new Event('change'));
        await wait(() => titles()[0] === 'Cuatro medios sobre tipos');
    }
    if (scenario === 'yesterday-stale') {
        await wait(() => $('#feed p')?.textContent === 'YESTERDAY');
        $('#topic').value = 'tech';
        $('#topic').dispatchEvent(new Event('change'));
        await wait(() => titles()[0] === 'Foundry wins contract');
        await sleep(300);
    }
    if (scenario === 'yesterday-lang') {
        await wait(() => $('#feed p')?.nextElementSibling?.querySelector('h2')?.textContent === 'Yesterday rates');
        $('#lang').value = 'es';
        $('#lang').dispatchEvent(new Event('change'));
        await wait(() => $('#feed p')?.textContent === 'AYER'
            && $('#feed p')?.nextElementSibling?.querySelector('h2')?.textContent === 'Tipos de ayer');
    }
    if (scenario === 'yesterday-shared') {
        await wait(() => $('#feed p')?.nextElementSibling?.querySelector('h2')?.textContent === 'Yesterday rates');
        $('#lang').value = 'jp';
        $('#lang').dispatchEvent(new Event('change'));
        await wait(() => $('#feed p')?.textContent === '昨日'
            && $('#feed p')?.nextElementSibling?.querySelector('h2')?.textContent === '昨日の金利');
        $('#lang').value = 'en';
        $('#lang').dispatchEvent(new Event('change'));
        await wait(() => $('#feed p')?.textContent === 'YESTERDAY'
            && $('#feed p')?.nextElementSibling?.querySelector('h2')?.textContent === 'Yesterday rates');
    }
    if (scenario === 'yesterday-topic') {
        await wait(() => $('#feed p')?.nextElementSibling?.querySelector('h2')?.textContent === 'Yesterday rates');
        $('#topic').value = 'tech';
        $('#topic').dispatchEvent(new Event('change'));
        await wait(() => titles()[0] === 'Foundry wins contract'
            && $('#feed p')?.nextElementSibling?.querySelector('h2')?.textContent === 'Yesterday chips');
    }
    if (scenario === 'yesterday-fail' || scenario === 'yesterday-one') {
        await wait(() => $('#feed p')?.textContent === 'YESTERDAY');
    }
    if (scenario === 'yesterday-jp') {
        await wait(() => $('#feed p')?.textContent === '昨日');
    }
    if (scenario === 'yesterday-retry') {
        await wait(() => $('#feed p')?.textContent === 'YESTERDAY' && !$('#feed p')?.nextElementSibling);
        $('#lang').value = 'es';
        $('#lang').dispatchEvent(new Event('change'));
        await wait(() => $('#feed p')?.nextElementSibling?.querySelector('h2')?.textContent === 'Tipos de ayer');
    }
    if (scenario === 'weather-no-c20') {
        await wait(() => articles().length === 1 && titles()[0]?.includes('Heavy rain'));
    }
    if (scenario === 'weather-down') await sleep(180);
    if (scenario === 'jma-429') {
        await wait(() => titles().includes('Diet passes bill'));
        ok(!titles().some(t => t.includes('not responding')), 'rate limit not down');
        await wait(() => titles().some(t => t.includes('Heavy rain')), 4000, 'jma after wait');
    }
    if (scenario === 'cluster-yday') {
        await wait(() => $('#feed p')?.nextElementSibling?.querySelector('h2')?.textContent === 'Yesterday rates');
    }
    if (scenario === 'weather-leave') {
        await wait(() => titles().some(t => t.includes('Heavy rain')));
        $('#topic').value = 'finance';
        $('#topic').dispatchEvent(new Event('change'));
        await wait(() => titles()[0] === 'Four outlets on rates');
        goJapan();
        await wait(() => $('#status')?.textContent === 'No news');
    }
    if (scenario === 'weather-city') {
        await wait(() => getPlace().city === 'Shibuya');
    }
    if (scenario === 'weather-tg') await sleep(180);
    if (scenario === 'watch-stop') {
        await wait(() => !$('#status') || $('#status').textContent !== 'Loading…');
        $('#topic').value = 'finance';
        $('#topic').dispatchEvent(new Event('change'));
        await wait(() => articles().length >= 3);
        await sleep(450);
    }
    if (scenario === 'haptic-tg') {
        window.Telegram.WebApp.haptic.selection = 0;
        $('#lang').value = 'es';
        $('#lang').dispatchEvent(new Event('change'));
        await wait(() => window.Telegram.WebApp.haptic.selection > 0
            && titles()[0] === 'Cuatro medios sobre tipos');
    }
    if ((scenario.startsWith('live') && !scenario.startsWith('live-tg')) || scenario === 'cams-cache') await wait(() => !$('#chrome').hidden);
    if (scenario === 'live-tg') {
        await wait(() => globalThis.Telegram.WebApp.MainButton.isVisible, 3000, 'native main');
        await walkLiveChrome(nativeChromeApi, 'tg');
    }
    if (scenario === 'live-tg-cams') {
        await openTgLive();
        globalThis.Telegram.WebApp.SecondaryButton.click();
        sawSplash = !$('#live > p').hidden;
        sawNextNow = globalThis.Telegram.WebApp.MainButton.text === 'NEXT';
        sawNewsVid = $('#liveFrame').dataset.vid === 'Anr15FA9OCI';
        await tapLive();
        await wait(() => $('#liveFrame').dataset.vid === 'near1');
        return;
    }
    if (scenario === 'live-tg-open') {
        await openTgLive();
        await wait(liveReady);
        sawSplash = !$('#live > p').hidden;
        sawIdle = $('#liveFrame').dataset.playing === '0';
        $('#live > p').click();
        await wait(() => $('#liveFrame').dataset.playing === '1');
        return;
    }
    if (scenario === 'live-tg-early') {
        await openTgLive();
        $('#live > p').click();
        sawSplash = !$('#live > p').hidden;
        sawIdle = !liveReady() && $('#liveFrame')?.dataset.playing !== '1';
        globalThis.YT.flushReady();
        sawNewsVid = liveReady() && !$('#live > p').hidden && $('#liveFrame')?.dataset.playing !== '1';
        $('#live > p').click();
        await wait(() => $('#liveFrame').dataset.playing === '1');
        return;
    }
    if (scenario === 'live-tg-slow') {
        await openTgLive();
        globalThis.Telegram.WebApp.SecondaryButton.click();
        sawSplash = !$('#live > p').hidden;
        sawNextNow = globalThis.Telegram.WebApp.MainButton.text === 'NEXT';
        sawNewsVid = $('#liveFrame').dataset.vid === 'Anr15FA9OCI';
        await tapLive();
        await wait(() => $('#liveFrame').dataset.vid === 'near1');
        return;
    }
    if (scenario === 'live-tg-back') {
        await openTgLive();
        globalThis.Telegram.WebApp.SecondaryButton.click();
        globalThis.Telegram.WebApp.BackButton.click();
        await wait(() => $('#live').hidden);
        await sleep(400);
        return;
    }
    if (scenario === 'live-tg-next') {
        await openTgLive();
        globalThis.Telegram.WebApp.SecondaryButton.click();
        await tapLive();
        await wait(() => $('#liveFrame').dataset.vid === 'near1');
        globalThis.Telegram.WebApp.MainButton.click();
        sawNoSplash = $('#live > p').hidden;
        await wait(() => $('#liveFrame').dataset.vid === 'far');
        return;
    }
    if (scenario === 'live-tg-switch') {
        await openTgLive();
        await tapLive();
        await wait(() => $('#liveFrame').dataset.playing === '1' && $('#liveFrame').dataset.muted === '0');
        globalThis.Telegram.WebApp.MainButton.click();
        await wait(() => $('#liveFrame').dataset.vid === 'IimtbuqYIE8');
        sawNewsFirst = $('#liveFrame').dataset.muted === '0' && $('#liveFrame').dataset.playing === '1' && $('#live > p').hidden;
        globalThis.Telegram.WebApp.SecondaryButton.click();
        await wait(() => $('#liveFrame').dataset.vid === 'near1' && $('#live > p').hidden);
        sawNextNow = $('#liveFrame').dataset.muted === '0' && $('#liveFrame').dataset.playing === '1';
        globalThis.Telegram.WebApp.SecondaryButton.click();
        await wait(() => $('#liveFrame').dataset.vid === 'IimtbuqYIE8');
        sawNoSplash = $('#live > p').hidden;
        return;
    }
    if (scenario === 'live-web') await walkLiveChrome(htmlChromeApi, 'web');
    if (scenario === 'live-yt') await wait(() => $('#liveFrame')?.dataset.vid);
    const openLive = ['live-open', 'live-en', 'live-back', 'live-cameras', 'live-next', 'live-cams-news', 'live-cams-down', 'live-reopen', 'cams-cache'];
    if (openLive.includes(scenario)) {
        $('#MainButton').click();
        await wait(() => !$('#live').hidden);
    }
    if (scenario === 'live-cameras' || scenario === 'live-next' || scenario === 'live-cams-news' || scenario === 'cams-cache') {
        $('#SecondaryButton').click();
        await wait(() => $('#MainButton').textContent === 'NEXT');
        await wait(() => $('#liveFrame').dataset.vid);
    }
    if (scenario === 'live-cams-down') {
        $('#SecondaryButton').click();
        await sleep(80);
    }
    if (scenario === 'live-next') {
        const first = $('#liveFrame').dataset.vid;
        $('#MainButton').click();
        await wait(() => $('#liveFrame').dataset.vid && $('#liveFrame').dataset.vid !== first);
    }
    if (scenario === 'live-cams-news') {
        $('#SecondaryButton').click();
        await wait(() => $('#MainButton').textContent === 'ENGLISH');
    }
    if (scenario === 'live-en' || scenario === 'live-reopen') {
        $('#MainButton').click();
        await wait(() => $('#MainButton').textContent.includes('JAPANESE'));
    }
    if (scenario === 'live-back') {
        $('#BackButton').click();
        await wait(() => $('#live').hidden);
    }
    if (scenario === 'live-reopen') {
        $('#BackButton').click();
        await wait(() => $('#live').hidden);
        $('#MainButton').click();
        await wait(() => !$('#live').hidden && $('#MainButton').textContent.includes('ENGLISH'));
    }
    if (scenario === 'live-topic') {
        await wait(() => !$('#chrome').hidden);
        $('#topic').value = 'finance';
        $('#topic').dispatchEvent(new Event('change'));
        await wait(() => articles().length >= 3 && $('#chrome').hidden);
    }
};

const run = () => {
    if (scenario === 'loading') {
        ok($('#status')?.textContent === 'Loading…', 'Loading…');
        ok(!articles().length, 'no articles');
        return;
    }
    if (scenario === 'fresh') {
        ok($('#topic').value === 'japan', 'default japan');
        return;
    }
    if (scenario === 'empty' || scenario === 'feed-down') {
        ok($('#status')?.textContent === 'No news', 'No news');
        return;
    }
    if (scenario === 'feed') {
        ok(articles().length === 3, '3 articles');
        ok(classes().join() === 'high,medium,low', 'tiers high medium low');
        ok(getComputedStyle(articles()[0]).borderColor === 'rgb(255, 59, 48)', 'high #ff3b30');
        ok(getComputedStyle(articles()[1]).borderColor === 'rgb(241, 196, 15)', 'medium #f1c40f');
        ok(getComputedStyle(articles()[2]).borderColor === 'rgb(136, 136, 136)', 'low #888');
        ok(getComputedStyle($('.sources', articles()[0])).opacity === '0.65', 'sources fade');
        ok(titles()[0] === 'Four outlets on rates', 'title');
        ok(articles().every(a => $('.sources', a).textContent.includes(' · ')), 'sources ·');
        ok(articles().every(a => !a.getAttribute('onclick')), 'no onclick');
        ok($('#chrome').hidden, 'chrome hidden');
        ok($('#live').hidden, 'live hidden');
        return;
    }
    if (scenario === 'feed-es') {
        ok($('#lang').value === 'es', 'lang es');
        ok(titles()[0] === 'Cuatro medios sobre tipos', 'es title');
        return;
    }
    if (scenario === 'feed-click') {
        ok(articles()[0].getAttribute('onclick')?.includes('https://example.com/rates'), 'onclick url');
        ok(!articles()[1].getAttribute('onclick'), 'rest plain');
        return;
    }
    if (scenario === 'lang') {
        ok($('#lang').value === 'jp', 'lang jp');
        ok(titles()[0] === '金利を4社が報道', 'jp title');
        return;
    }
    if (scenario === 'lang-es') {
        ok($('#lang').value === 'es', 'system es');
        ok(titles().includes('La Dieta aprueba el proyecto'), 'es news');
        return;
    }
    if (scenario === 'lang-ja') {
        ok($('#lang').value === 'jp', 'system ja');
        ok(titles().includes('国会が法案を可決'), 'jp news');
        return;
    }
    if (scenario === 'lang-en') {
        ok($('#lang').value === 'en', 'system en');
        ok(titles().includes('Diet passes bill'), 'en news');
        return;
    }
    if (scenario === 'lang-ua') {
        ok($('#lang').value === 'es', 'ua es');
        ok(titles().includes('La Dieta aprueba el proyecto'), 'es news');
        return;
    }
    if (scenario === 'lang-ua-ja') {
        ok($('#lang').value === 'jp', 'ua ja');
        ok(titles().includes('国会が法案を可決'), 'jp news');
        return;
    }
    if (scenario === 'lang-uscore') {
        ok($('#lang').value === 'es', 'es_MX');
        ok(titles().includes('La Dieta aprueba el proyecto'), 'es news');
        return;
    }
    if (scenario === 'lang-nav') {
        ok($('#lang').value === 'jp', 'navigator.language ja');
        ok(titles().includes('国会が法案を可決'), 'jp news');
        return;
    }
    if (scenario === 'lang-default' || scenario === 'lang-bad-nb') {
        ok($('#lang').value === 'en', scenario === 'lang-bad-nb' ? 'bad nb → autoLang' : 'default en');
        ok(titles().includes('Diet passes bill'), 'en news');
        return;
    }
    if (scenario === 'lang-keep') {
        ok($('#lang').value === 'jp', 'saved beats system');
        ok(titles().includes('国会が法案を可決'), 'jp news');
        return;
    }
    if (scenario === 'feed-count') {
        ok(articles().length === 2, '2 articles');
        ok(classes().join() === 'high,low', 'count from sources');
        ok(titles().join() === 'Four sources,Two sources', 'titles');
        return;
    }
    if (scenario === 'outage') {
        ok(articles().length === 7, '4 outages + news');
        ok(titles()[0] === 'GitHub: Actions down', 'github en');
        ok(titles()[1] === 'Cloudflare: API errors', 'cloudflare');
        ok(titles()[2] === 'AWS: EC2 errors', 'aws');
        ok(titles()[3] === 'Google Cloud: us-central1 network', 'gcp');
        ok(classes().slice(0, 4).every(c => c === 'quake-high quake-recent'), '5h blink');
        ok(articles().slice(0, 4).every(a => href(a) === 'https://radar.cloudflare.com/cloud-observatory'), 'observatory');
        ok(titles()[4] === 'Foundry wins contract', 'news after');
        return;
    }
    if (scenario === 'outage-age') {
        ok(titles()[0] === 'GitHub: Actions down' && classes()[0] === 'quake-high quake-recent', '4h blinks');
        ok(titles()[1] === 'Cloudflare: API errors' && classes()[1] === 'quake-high', '6h still');
        ok(titles()[2] === 'Google Cloud: us-central1 network' && classes()[2] === 'quake-high quake-recent', 'gcp 4h');
        ok(!titles().some(t => t.includes('AWS')), '50h dropped');
        return;
    }
    if (scenario === 'outage-es') {
        ok(titles()[0] === 'GitHub: Actions down', 'es no prefix');
        ok(titles()[0].includes('GitHub'), 'en name');
        return;
    }
    if (scenario === 'outage-jp') {
        ok(titles()[0] === 'GitHub: Actions down', 'jp no prefix');
        ok(titles()[0].includes('GitHub'), 'en name');
        return;
    }
    if (scenario === 'outage-down') {
        ok(articles().length === 3, 'news kept');
        ok(!classes().some(c => c.includes('quake')) && !titles().some(t => t.includes('GitHub')), 'no outages');
        ok(titles()[0] === 'Foundry wins contract', 'tech news');
        return;
    }
    if (scenario === 'outage-resolved') {
        ok(!titles().some(t => t.includes('GitHub') || t.includes('Cloudflare')), 'resolved dropped');
        ok(titles()[0] === 'AWS: EC2 errors', 'open rss kept');
        ok(sources()[0] === 'AWS', 'aws source');
        return;
    }
    if (scenario === 'outage-shape') {
        ok(articles().length === 3, 'news only');
        ok(!classes().some(c => c.includes('quake')), 'wrong keys dropped');
        ok(titles()[0] === 'Foundry wins contract', 'tech news');
        return;
    }
    if (scenario === 'outage-ended') {
        ok(titles()[0] === 'Google Cloud: us-central1 network', 'ended 10h kept');
        ok(classes()[0] === 'quake-high', 'begin 20h no blink');
        ok(href(articles()[0]) === 'https://radar.cloudflare.com/cloud-observatory', 'observatory');
        return;
    }
    if (scenario === 'outage-html') {
        ok(articles().length === 3, 'html ignored');
        ok(!classes().some(c => c.includes('quake')), 'no parse');
        return;
    }
    if (scenario === 'outage-created') {
        ok(titles()[0] === 'GitHub: Actions down', 'created_at name');
        ok(classes()[0] === 'quake-high quake-recent', 'created_at blink');
        ok(sources()[0] === 'GitHub', 'github source');
        return;
    }
    if (scenario === 'outage-slow') {
        ok(sawNewsFirst, 'news first');
        ok(titles()[0] === 'GitHub: Actions down', 'then github');
        ok(titles().includes('Foundry wins contract'), 'news kept');
        return;
    }
    if (scenario === 'outage-cache') {
        ok(titles()[0] === 'GitHub: Actions down', 'cached');
        ok(titles()[1] === 'Foundry wins contract', 'news after');
        return;
    }
    if (scenario === 'outage-ttl') {
        ok(titles()[0] === 'GitHub: Actions down', 'expired refetched');
        ok(!titles().some(t => t.includes('Stale')), 'stale dropped');
        return;
    }
    if (scenario === 'outage-cached-es') {
        ok(titles()[0] === 'GitHub: Actions down', 'es from rows');
        ok(titles()[1] === 'Foundry wins contract', 'news after');
        return;
    }
    if (scenario === 'outage-keep') {
        ok(titles()[0] === 'GitHub: Stale incident', 'expired last-good');
        ok(titles()[1] === 'Foundry wins contract', 'news after');
        return;
    }
    if (scenario === 'outage-empty') {
        ok(titles()[0] === 'GitHub: Actions down', 'empty not a hit');
        ok(titles()[1] === 'Foundry wins contract', 'news after');
        return;
    }
    if (scenario === 'outage-leave') {
        ok(titles()[0] === 'Four outlets on rates', 'finance');
        ok(!classes().some(c => c.includes('quake')), 'no late prepend');
        return;
    }
    if (scenario === 'spike') {
        ok(titles()[0].startsWith('Drop: Dyne Therapeutics, Inc.'), 'down name');
        ok(titles()[1].startsWith('Spike: Roivant Sciences Ltd.'), 'up name');
        ok(titles()[2].startsWith('Spike: CoreWeave, Inc.'), 'second up');
        ok(!titles().some(t => t.includes('INTC') || t.includes('NVS')), 'under 20 dropped');
        ok(classes().slice(0, 3).every(c => c === 'quake-high spike'), 'dashed no blink');
        ok(titles()[0].includes('DYN') && titles()[0].includes('-21.9%'), 'ticker pct');
        ok(sources()[0] === 'finance.yahoo.com' && sources()[1] === 'finance.yahoo.com', 'yahoo source');
        ok(href(articles()[1]) === 'https://finance.yahoo.com/quote/ROIV', 'yahoo');
        ok(titles()[3] === 'Four outlets on rates', 'news after');
        return;
    }
    if (scenario === 'spike-quiet') {
        ok(articles().length === 3, 'news only');
        ok(!titles().some(t => t.includes('Spike:') || t.includes('Drop:')), '19.9 dropped');
        return;
    }
    if (scenario === 'spike-es') {
        ok(titles()[0].startsWith('Caída: Dyne Therapeutics, Inc.'), 'es down');
        ok(titles()[1].startsWith('Subida: Roivant Sciences Ltd.'), 'es up');
        ok(titles()[1].includes('Roivant Sciences Ltd.'), 'en name');
        return;
    }
    if (scenario === 'spike-jp') {
        ok(titles()[0].startsWith('急落: Dyne Therapeutics, Inc.'), 'jp down');
        ok(titles()[1].startsWith('急騰: Roivant Sciences Ltd.'), 'jp up');
        ok(titles()[1].includes('ROIV'), 'ticker');
        ok(sources()[1] === 'finance.yahoo.com', 'yahoo source');
        return;
    }
    if (scenario === 'spike-down') {
        ok(articles().length === 3, 'news kept');
        ok(!titles().some(t => t.includes('Spike:') || t.includes('Drop:')), 'no spikes');
        return;
    }
    if (scenario === 'spike-cap') {
        ok(['Drop: Foxtrot', 'Spike: Echo', 'Spike: Bravo', 'Spike: Charlie', 'Spike: Delta'].every((t, i) => titles()[i].startsWith(t)), 'abs top 5');
        ok(!titles().some(t => t.includes('AAA')), '6th dropped');
        ok(classes().slice(0, 5).every(c => c === 'quake-high spike'), 'no blink');
        return;
    }
    if (scenario === 'spike-shape') {
        ok(articles().length === 3, 'news only');
        ok(!titles().some(t => t.includes('ROIV') || t.includes('DYN')), 'wrong keys dropped');
        return;
    }
    if (scenario === 'spike-html') {
        ok(articles().length === 3, 'html ignored');
        ok(!titles().some(t => t.startsWith('Spike:') || t.startsWith('Drop:')), 'no parse');
        return;
    }
    if (scenario === 'spike-floor') {
        ok(titles()[0].startsWith('Spike: Roivant Sciences Ltd.'), '20 up kept');
        ok(titles()[1].startsWith('Drop: Dyne Therapeutics, Inc.'), '20 down kept');
        ok(!titles().some(t => t.includes('AAPL') || t.includes('NVS')), '19.9 dropped');
        return;
    }
    if (scenario === 'spike-noname') {
        ok(titles()[0].startsWith('Spike: XYZ'), 'symbol fallback');
        ok(classes()[0] === 'quake-high spike', 'dashed');
        return;
    }
    if (scenario === 'spike-red') {
        const pct = $('.high', articles()[0]);
        ok(titles()[0].startsWith('Drop: Foxtrot'), 'title');
        ok(pct?.textContent === '-21.0%', 'pct only');
        ok(pct && getComputedStyle(pct).color === 'rgb(255, 59, 48)', 'red #ff3b30');
        ok(getComputedStyle($('h2', articles()[0])).color !== 'rgb(255, 59, 48)', 'name not red');
        return;
    }
    if (scenario === 'spike-green') {
        const pct = $('.ok', articles()[0]);
        ok(titles()[0].startsWith('Spike: Echo'), 'title');
        ok(pct?.textContent === '+20.0%', 'pct only');
        ok(pct && getComputedStyle(pct).color === 'rgb(52, 199, 89)', 'green #34c759');
        ok(getComputedStyle($('h2', articles()[0])).color !== 'rgb(52, 199, 89)', 'name not green');
        return;
    }
    if (scenario === 'spike-cache') {
        ok(titles()[0].startsWith('Spike: Roivant Sciences Ltd.'), 'cached');
        ok(titles()[1] === 'Four outlets on rates', 'news after');
        return;
    }
    if (scenario === 'spike-ttl') {
        ok(titles()[0].startsWith('Spike: Roivant Sciences Ltd.'), 'expired refetched');
        ok(!titles().some(t => t.includes('Stale')), 'stale dropped');
        return;
    }
    if (scenario === 'spike-cached-es') {
        ok(titles()[0].startsWith('Subida: Roivant Sciences Ltd.'), 'es from quotes');
        ok(titles()[1] === 'Cuatro medios sobre tipos', 'news after');
        return;
    }
    if (scenario === 'spike-keep') {
        ok(titles()[0].startsWith('Spike: Stale Co'), 'expired last-good');
        ok(titles()[1] === 'Four outlets on rates', 'news after');
        return;
    }
    if (scenario === 'spike-empty') {
        ok(titles()[0].startsWith('Spike: Roivant Sciences Ltd.'), 'empty not a hit');
        ok(titles()[1] === 'Four outlets on rates', 'news after');
        return;
    }
    if (scenario === 'cluster-cache') {
        ok(titles()[0] === 'Cached rates', 'cached');
        ok(titles()[1] === 'Cached chips', 'cached second');
        return;
    }
    if (scenario === 'cluster-ttl') {
        ok(titles()[0] === 'Four outlets on rates', 'expired refetched');
        ok(!titles().some(t => t.includes('Stale')), 'stale dropped');
        return;
    }
    if (scenario === 'cluster-cached-es') {
        ok(titles()[0] === 'Tipos cacheados', 'es from cache');
        ok(titles()[1] === 'Chips cacheados', 'es second');
        return;
    }
    if (scenario === 'cluster-keep') {
        ok(titles()[0] === 'Cached rates', 'expired last-good');
        ok(!titles().some(t => t === 'Four outlets on rates'), 'no live fetch');
        return;
    }
    if (scenario === 'cluster-empty') {
        ok(titles()[0] === 'Four outlets on rates', 'empty not a hit');
        return;
    }
    if (scenario === 'cluster-yday') {
        ok(titles()[0] === 'HEAD rates', 'today from head sha');
        ok($('#feed p')?.nextElementSibling?.querySelector('h2')?.textContent === 'Yesterday rates', 'sha not cache');
        ok(!titles().includes('Cached rates'), 'cache skipped');
        return;
    }
    if (scenario === 'fx') {
        const pct = $('.ok', articles()[0]);
        ok(titles()[0].startsWith('1 USD'), 'usd');
        ok(titles()[0].includes('¥154.00'), 'rate');
        ok(pct?.textContent === '+2.7%', 'week pct');
        ok(classes()[0] === 'quake-high spike', 'stock style');
        ok(sources()[0] === 'bankofcanada.ca', 'boc');
        ok(href(articles()[0]) === 'https://www.bankofcanada.ca/rates/exchange/daily-exchange-rates/', 'link');
        ok(titles()[1] === 'Four outlets on rates', 'news after');
        return;
    }
    if (scenario === 'fx-es') {
        ok(titles()[0].startsWith('1 EUR'), 'eur');
        ok(titles()[0].includes('¥179.00'), 'es rate');
        ok($('.ok', articles()[0])?.textContent === '+2.3%', 'week pct');
        ok(classes()[0] === 'quake-high spike', 'stock style');
        ok(!titles().some(t => t.includes('1 USD')), 'no usd');
        ok(titles()[1] === 'Cuatro medios sobre tipos', 'news after');
        return;
    }
    if (scenario === 'fx-jp') {
        ok(titles()[0].startsWith('1 USD'), 'jp usd');
        ok(titles()[0].includes('¥154.00'), 'rate');
        ok($('.ok', articles()[0])?.textContent === '+2.7%', 'week pct');
        ok(!titles().some(t => t.includes('1 EUR')), 'no eur');
        return;
    }
    if (scenario === 'fx-down') {
        ok(articles().length === 3, 'news kept');
        ok(!titles().some(t => t.includes('1 USD') || t.includes('1 EUR')), 'no fx');
        return;
    }
    if (scenario === 'fx-cache') {
        ok(titles()[0].includes('1 USD') && titles()[0].includes('¥154.00'), 'cached');
        ok($('.ok', articles()[0])?.textContent === '+2.7%', 'week pct');
        ok(titles()[1] === 'Four outlets on rates', 'news after');
        return;
    }
    if (scenario === 'fx-ttl') {
        ok(titles()[0].includes('¥154.00'), 'expired refetched');
        ok($('.ok', articles()[0])?.textContent === '+2.7%', 'week pct');
        ok(!titles().some(t => t.includes('100.00')), 'stale dropped');
        return;
    }
    if (scenario === 'fx-cached-es') {
        ok(titles()[0].startsWith('1 EUR'), 'es from rates');
        ok(titles()[0].includes('¥179.00'), 'es rate');
        ok($('.ok', articles()[0])?.textContent === '+2.3%', 'week pct');
        ok(titles()[1] === 'Cuatro medios sobre tipos', 'news after');
        return;
    }
    if (scenario === 'fx-red') {
        const pct = $('.high', articles()[0]);
        ok(titles()[0].includes('¥150.00'), 'rate');
        ok(pct?.textContent === '-2.6%', 'pct only');
        ok(pct && getComputedStyle(pct).color === 'rgb(255, 59, 48)', 'red #ff3b30');
        return;
    }
    if (scenario === 'feed-nosource') {
        const orphan = articles().find(a => $('h2', a).textContent === 'Orphan headline');
        ok(orphan, 'renders without source');
        ok($('.sources', orphan).textContent === '', 'empty sources');
        ok(titles().includes('Two sources'), 'sibling kept');
        return;
    }
    if (scenario === 'topic-switch') {
        ok($('#topic').value === 'tech', 'topic tech');
        ok(titles()[0] === 'Foundry wins contract', 'tech feed');
        ok(JSON.parse(localStorage.getItem('nb')).t === 'tech', 'saved topic');
        return;
    }
    if (scenario === 'stale-load') {
        ok(titles()[0] === 'Foundry wins contract', 'second wins');
        ok(!titles().some(t => t.includes('Four outlets')), 'stale finance dropped');
        return;
    }
    if (scenario === 'lang-switch') {
        ok($('#lang').value === 'es', 'lang es');
        ok(titles()[0] === 'Cuatro medios sobre tipos', 'es feed');
        ok(JSON.parse(localStorage.getItem('nb')).l === 'es', 'saved lang');
        return;
    }
    if (scenario === 'yesterday') {
        ok(articles().length === 2, '1 today + 1 yesterday');
        ok(titles()[0] === 'HEAD rates', 'today from head');
        ok($('#feed p')?.textContent === 'YESTERDAY', 'YESTERDAY');
        ok($('#feed p').nextElementSibling?.querySelector('h2')?.textContent === 'Yesterday rates', 'yesterday after END');
        return;
    }
    if (scenario === 'yesterday-stale') {
        ok($('#topic').value === 'tech', 'topic tech');
        ok(titles()[0] === 'Foundry wins contract', 'tech feed');
        ok(!titles().some(t => t === 'Yesterday rates'), 'late yesterday dropped');
        ok(!titles().some(t => t.includes('Four outlets')), 'finance gone');
        return;
    }
    if (scenario === 'yesterday-sha') {
        ok(titles()[0] === 'HEAD rates', 'commits[0]');
        ok($('#feed p')?.nextElementSibling?.querySelector('h2')?.textContent === 'Yesterday rates', 'commits[1]');
        return;
    }
    if (scenario === 'yesterday-lang') {
        ok($('#lang').value === 'es', 'lang es');
        ok($('#feed p')?.textContent === 'AYER', 'AYER');
        ok($('#feed p')?.nextElementSibling?.querySelector('h2')?.textContent === 'Tipos de ayer', 'es yesterday');
        ok(!titles().includes('Yesterday rates'), 'en yesterday gone');
        return;
    }
    if (scenario === 'yesterday-shared') {
        ok($('#lang').value === 'en', 'lang en');
        ok(titles()[0] === 'HEAD rates', 'en today');
        ok($('#feed p')?.nextElementSibling?.querySelector('h2')?.textContent === 'Yesterday rates', 'en yesterday');
        ok(!titles().some(t => t.includes('金利')), 'no jp');
        return;
    }
    if (scenario === 'yesterday-topic') {
        ok($('#topic').value === 'tech', 'topic tech');
        ok($('#feed p')?.nextElementSibling?.querySelector('h2')?.textContent === 'Yesterday chips', 'tech yesterday');
        ok(!titles().includes('Yesterday rates'), 'finance yesterday gone');
        return;
    }
    if (scenario === 'yesterday-empty') {
        ok($('#status')?.textContent === 'No news', 'No news');
        ok(!$('#feed p'), 'no END');
        ok(!titles().includes('Yesterday rates'), 'no yesterday');
        return;
    }
    if (scenario === 'yesterday-fail') {
        ok(articles().length === 3, 'today only');
        ok($('#feed p')?.textContent === 'YESTERDAY', 'YESTERDAY');
        ok(!$('#feed p')?.nextElementSibling, 'no yesterday');
        return;
    }
    if (scenario === 'yesterday-one') {
        ok(articles().length === 1, 'today only');
        ok(titles()[0] === 'HEAD rates', 'commits[0]');
        ok($('#feed p')?.textContent === 'YESTERDAY', 'YESTERDAY');
        ok(!$('#feed p')?.nextElementSibling, 'no yesterday');
        return;
    }
    if (scenario === 'yesterday-jp') {
        ok($('#feed p')?.textContent === '昨日', '昨日');
        ok($('#feed p').nextElementSibling?.querySelector('h2')?.textContent === 'Yesterday rates', 'yesterday after');
        return;
    }
    if (scenario === 'yesterday-retry') {
        ok($('#lang').value === 'es', 'retried es');
        ok($('#feed p')?.textContent === 'AYER', 'AYER');
        ok($('#feed p')?.nextElementSibling?.querySelector('h2')?.textContent === 'Tipos de ayer', 'second fetch');
        return;
    }
    if (scenario === 'watch-stop') {
        ok($('#topic').value === 'finance', 'left japan');
        ok(getPlace().source === 'IP', 'watch cleared');
        ok(titles()[0] === 'Four outlets on rates', 'finance feed');
        return;
    }
    if (scenario === 'quakes') {
        ok(classes()[0] === 'quake-high weather-l4', 'M6.2 red-purple');
        ok(classes()[1] === 'quake-high', 'M5.4 still');
        ok(titles()[0].startsWith('M6.2') && titles()[0].includes('Tokyo Bay'), 'M6.2');
        ok(titles()[1].startsWith('M5.4'), 'M5.4');
        ok(magTitles().length === 2, '2 quakes');
        ok(titles().some(t => t.includes('Heavy rain')), 'tokyo weather');
        ok(sources().some(s => s.includes('Tokyo')), 'tokyo fallback');
        ok(href(articles()[0]) === 'https://www.google.com/maps/search/?api=1&query=35.6,139.7', 'maps url');
        ok(sources()[0].includes('JMA'), 'JMA source');
        return;
    }
    if (scenario === 'quake-mag') {
        ok(magTitles().length === 1, 'only M≥4.5');
        ok(titles()[0].startsWith('M4.5') && titles()[0].includes('Floor'), 'floor kept');
        ok(!titles().some(t => t.includes('Below') || t.startsWith('M4.4')), 'M4.4 dropped');
        ok(titles().some(t => t.includes('Heavy rain')), 'tokyo weather');
        return;
    }
    if (scenario === 'quake-age') {
        ok(magTitles().length === 1, 'only <48h');
        ok(titles()[0].includes('Inside'), '47h kept');
        ok(!titles().some(t => t.includes('Outside')), '48h dropped');
        ok(titles().some(t => t.includes('Heavy rain')), 'tokyo weather');
        return;
    }
    if (scenario === 'quake-blink') {
        ok(classes()[0] === 'quake-high quake-recent', '1h blinks');
        ok(titles()[0].includes('Fresh'), 'fresh first');
        ok(classes()[1] === 'quake-high', '2h still');
        ok(titles()[1].includes('Stale'), 'stale second');
        return;
    }
    if (scenario === 'quake-palette') {
        ok(magTitles().length === 4, '4 quakes');
        ok(titles()[0].startsWith('M6.5') && classes()[0] === 'quake-high weather-l5', 'M6.5 black blink');
        ok(sources()[0].includes('(Maximum level. JMA asks you to take measures)'), 'M6.5 note');
        ok(!sources()[1].includes('Maximum level'), 'M6.4 no note');
        ok(titles()[1].startsWith('M6.4') && classes()[1] === 'quake-high weather-l4', 'M6.4 red-purple');
        ok(titles()[2].startsWith('M5.5') && classes()[2] === 'quake-high weather-l4', 'M5.5 red-purple');
        ok(titles()[3].startsWith('M5.4') && classes()[3] === 'quake-high quake-recent', 'M5.4 red blink');
        ok(titles().some(t => t.includes('Heavy rain')), 'tokyo weather');
        return;
    }
    if (scenario === 'quake-hold') {
        ok(magTitles().length === 3, '3 old');
        ok(titles()[0].startsWith('M6.5') && classes()[0] === 'quake-high weather-l5', 'old M6.5 still blinks');
        ok(titles()[1].startsWith('M6.0') && classes()[1] === 'quake-high weather-l4', 'old M6 still blinks');
        ok(titles()[2].startsWith('M5.5') && classes()[2] === 'quake-high', 'old M5.5 still');
        ok(titles().some(t => t.includes('Heavy rain')), 'tokyo weather');
        return;
    }
    if (scenario === 'quake-combo') {
        ok(magTitles().length === 2, '2 kept');
        ok(titles()[0].startsWith('M6.0') && classes()[0] === 'quake-high weather-l4', 'M6.0 red-purple');
        ok(titles()[1].startsWith('M4.5') && classes()[1] === 'quake-high', 'edge still');
        ok(!titles().some(t => t.includes('Weak') || t.includes('Old')), 'weak/old dropped');
        ok(titles().some(t => t.includes('Heavy rain')), 'tokyo weather');
        return;
    }
    if (scenario === 'quake-drop') {
        ok(magTitles().length === 2, 'complete + no ctt');
        ok(titles().some(t => t.includes('Kept')), 'kept');
        ok(titles().some(t => t.includes('No ctt')), 'no ctt kept');
        ok(!titles().some(t => t.includes('No mag') || t.includes('No cod')), 'incomplete dropped');
        ok(titles().some(t => t.includes('Heavy rain')), 'tokyo weather');
        return;
    }
    if (scenario === 'quake-bad-cod') {
        ok(magTitles().length === 1, '1 quake');
        ok(titles()[0].includes('Kept'), 'valid kept');
        ok(!titles().some(t => t.includes('Broken') || t.includes('Half')), 'bad cod dropped');
        ok(titles().some(t => t.includes('Heavy rain')), 'tokyo weather');
        return;
    }
    if (scenario === 'quake-cod') {
        const ibaraki = articles().find(a => $('h2', a).textContent.includes('Ibaraki'));
        const urakawa = articles().find(a => $('h2', a).textContent.includes('Urakawa'));
        ok(ibaraki && $('h2', ibaraki).textContent.startsWith('M5.9'), 'compact bulletin wins');
        ok(!titles().some(t => t.includes('old decimal')), 'older eid dropped');
        const [lat, lon] = mapsQuery(ibaraki).split(',').map(Number);
        ok(Math.abs(lat - (35 + 59.9 / 60)) < 1e-3, 'compact lat');
        ok(Math.abs(lon - (140 + 5.7 / 60)) < 1e-3, 'compact lon');
        ok(href(ibaraki).startsWith('https://www.google.com/maps/search/?api=1&query='), 'maps url');
        ok(mapsQuery(urakawa) === '41.8,142.9', 'depth not lon');
        return;
    }
    if (scenario === 'quake-west') {
        ok(magTitles().length === 1, '1 quake');
        ok(titles()[0].includes('Central America'), 'west title');
        ok(mapsQuery(articles()[0]) === '5,-76.3', 'minus lon');
        ok(!href(articles()[0]).includes('+'), 'no plus');
        ok(titles().some(t => t.includes('Heavy rain')), 'tokyo weather');
        return;
    }
    if (scenario === 'quake-down') {
        ok(titles()[0] === 'JMA is not responding', 'jma down');
        ok(classes()[0] === 'quake-high quake-recent', 'blinks');
        ok(!titles().some(t => t.startsWith('M')), 'no quake');
        ok(titles().some(t => t.includes('Heavy rain')), 'tokyo weather');
        ok(titles().at(-1) === 'Diet passes bill', 'news kept');
        return;
    }
    if (scenario === 'jma-429') {
        ok(!titles().some(t => t.includes('not responding')), 'not a failure');
        ok(titles().some(t => t.includes('Heavy rain')), 'filled after wait');
        ok(titles().some(t => t === 'Diet passes bill'), 'news stayed');
        return;
    }
    if (scenario === 'jma-wait') {
        ok(sawJapanHeld, 'held loading until JMA');
        ok(titles().some(t => t.includes('Heavy rain')), 'jma then');
        ok(titles().some(t => t === 'Diet passes bill'), 'news after JMA');
        return;
    }
    if (scenario === 'jma-switch') {
        ok(sawJapanSwitch, 'japan Loading not leftover finance');
        ok($('#topic').value === 'japan', 'stayed japan');
        ok(titles().some(t => t.includes('Heavy rain')), 'japan after');
        ok(!titles().some(t => t === 'Four outlets on rates'), 'finance gone');
        return;
    }
    if (scenario === 'weather' || scenario === 'weather-ip') {
        ok(titles()[0].includes('Heavy rain') && titles()[0].includes('Level 3'), 'rain L3');
        ok(titles()[1] === 'Weather alert: Flood', 'flood L1');
        ok(titles()[2].includes('Storm') && titles()[2].includes('Level 5'), 'storm L5');
        ok(sources()[0].includes('Tokyo'), 'Tokyo');
        ok(!titles().some(t => t.startsWith('M')), 'no quake');
        ok(classes()[0].includes('quake-recent'), 'L3 blinks');
        ok(!classes()[1].includes('quake-recent'), 'L1 still');
        ok(classes()[2].includes('weather-l5'), 'L5 black blink');
        ok(sources()[2].includes('(Maximum level. JMA asks you to take measures)'), 'L5 note');
        ok(!sources()[0].includes('Maximum level'), 'L3 no note');
        if (scenario === 'weather-ip') ok(articles().length === 3, 'ip-only weather');
        ok(href(articles()[0]).includes('area_code=130000'), 'tokyo area');
        ok(!href(articles()[0]).includes('area_code=010000'), 'not nationwide');
        ok(sources()[0].includes('JMA') && sources()[0].includes('Tokyo'), 'JMA Tokyo');
        ok(href(articles()[0]).includes('#lang=en'), 'lang en');
        return;
    }
    if (scenario === 'weather-l2') {
        ok(articles().length === 1, '1 alert');
        ok(titles()[0].includes('Wind') && titles()[0].includes('Level 2'), 'L2 title');
        ok(!classes()[0].includes('quake-recent'), 'L2 still');
        return;
    }
    if (scenario === 'weather-l4') {
        ok(articles().length === 1, '1 alert');
        ok(titles()[0].includes('Wind') && titles()[0].includes('Level 4'), 'L4 title');
        ok(classes()[0] === 'quake-high weather-l4', 'L4 red-purple');
        return;
    }
    if (scenario === 'weather-l10') {
        ok(articles().length === 1, '1 alert');
        ok(titles()[0].includes('Special warning') && titles()[0].includes('Level 10'), 'numeric 10 wins');
        ok(!titles()[0].includes('Level 5'), 'lexical 8 lost');
        return;
    }
    if (scenario === 'weather-jp') {
        ok(titles()[0].includes('大雨') && titles()[0].includes('レベル3'), '雨');
        ok(titles()[1] === '気象警報: 洪水', '洪水');
        ok(titles()[2].includes('暴風') && titles()[2].includes('レベル5'), '暴風');
        ok(classes()[0].includes('quake-recent') && !classes()[1].includes('quake-recent') && classes()[2].includes('weather-l5'), 'jp blink');
        ok(sources()[2].includes('JMAは措置を取るよう求めています'), 'jp max note');
        ok(!sources()[0].includes('最大レベル'), 'L3 no note');
        ok(href(articles()[0]).includes('#lang=jp'), 'lang jp');
        return;
    }
    if (scenario === 'weather-down') {
        ok(titles()[0] === 'JMA is not responding', 'jma down');
        ok(classes()[0] === 'quake-high quake-recent', 'blinks');
        ok(titles()[1] === 'Diet passes bill', 'news kept');
        ok(!titles().some(t => t.includes('Weather')), 'no weather');
        return;
    }
    if (scenario === 'weather-down-jp') {
        ok(titles()[0] === 'JMAが応答しません', 'jp down');
        ok(classes()[0] === 'quake-high quake-recent', 'blinks');
        return;
    }
    if (scenario === 'weather-hokkaido') {
        ok(articles().length === 2, '2 alerts');
        ok(sources().every(s => s.includes('Hokkaido')), 'Hokkaido');
        ok(href(articles()[0]).includes('area_code=016000'), 'sapporo office');
        ok(href(articles()[1]).includes('area_code=014030'), 'tokachi office');
        ok(articles().every(a => !href(a).includes('area_code=011000') && !href(a).includes('area_code=010000')), 'not first/nationwide');
        return;
    }
    if (scenario === 'weather-osaka') {
        ok(articles().length === 1, '1 alert');
        ok(titles()[0].includes('Storm') && titles()[0].includes('Level 5'), 'storm');
        ok(sources()[0].includes('Osaka'), 'Osaka');
        ok(classes()[0].includes('weather-l5'), 'L5 black blink');
        ok(href(articles()[0]).includes('area_code=270000'), 'osaka area');
        ok(!href(articles()[0]).includes('area_code=010000'), 'not nationwide');
        return;
    }
    if (scenario === 'japan-jp') {
        ok(titles()[0].includes('東京湾'), 'anm');
        ok(titles()[2].startsWith('気象警報: 大雨') && titles()[2].includes('レベル3'), '雨');
        ok(titles()[3] === '気象警報: 洪水', '洪水');
        ok(titles()[4].includes('暴風') && titles()[4].includes('レベル5'), '暴風');
        ok(titles()[5] === '国会が法案を可決', 'news jp');
        return;
    }
    if (scenario === 'japan-es') {
        ok(titles()[0].includes('Tokyo Bay') && titles()[1].includes('Osaka Bay'), 'quakes en');
        ok(titles()[2].includes('Heavy rain') && titles()[4].includes('Storm'), 'weather en');
        ok(titles()[5] === 'La Dieta aprueba el proyecto', 'news es');
        ok(sources()[4].includes('(Nivel máximo. JMA pide que tome medidas)'), 'es max note');
        ok(href(articles()[2]).includes('#lang=en'), 'weather es uses en');
        return;
    }
    if (scenario === 'japan-us') {
        ok(titles()[0].startsWith('M6.2') && titles()[1].startsWith('M5.4'), 'quakes are global');
        ok(titles()[2].includes('Heavy rain'), 'tokyo weather');
        ok(sources()[2].includes('Tokyo'), 'tokyo fallback');
        ok(titles().at(-1) === 'Diet passes bill', 'news');
        return;
    }
    if (scenario === 'geo-wins') {
        ok(articles().length === 3 && sources().every(s => s.includes('Tokyo')), 'gps weather');
        return sleep(180).then(() => {
            ok(articles().length === 3 && sources().every(s => s.includes('Tokyo')), 'stale Osaka result discarded');
        });
    }
    if (scenario === 'geo-refresh') {
        ok(articles().length === 3 && sources().every(s => s.includes('Tokyo')), 'IP weather shown first');
        return sleep(400).then(() => {
            ok(articles().length === 0, 'precise location clears stale IP weather');
            ok($('#status')?.textContent === 'No news', 'Nagoya empty state rendered');
        });
    }
    if (scenario === 'mix') {
        ok(articles().length === 6, '6 items');
        ok(titles()[0].startsWith('M6.2') && titles()[1].startsWith('M5.4'), 'quakes first');
        ok(titles()[2].includes('Heavy rain') && titles()[4].includes('Storm'), 'weather types');
        ok(titles()[5] === 'Diet passes bill', 'news last');
        return;
    }
    if (scenario === 'haptic-tg') {
        ok(window.Telegram.WebApp.haptic.selection > 0, 'native haptic');
        ok(titles()[0] === 'Cuatro medios sobre tipos', 'es after change');
        return;
    }
    if (scenario === 'weather-nolm') {
        ok(titles()[0].includes('Heavy rain'), 'browser geo without LocationManager');
        ok(sources()[0].includes('Tokyo'), 'tokyo');
        return;
    }
    if (scenario === 'weather-no-c20') {
        ok(articles().length === 1, 'class10 without class20s');
        ok(titles()[0].includes('Heavy rain'), 'rain');
        return;
    }
    if (scenario === 'weather-panel') {
        ok(articles().length === 1, 'live panel kept');
        ok(titles()[0].includes('Heavy rain'), 'rain');
        ok(!titles().some(t => t.includes('Storm')), 'dead panel dropped');
        return;
    }
    if (scenario === 'weather-c20') {
        ok(articles().length === 1, 'class20 hit');
        ok(titles()[0].includes('Heavy rain'), 'rain');
        ok(href(articles()[0]).includes('area_code=130000'), 'tokyo office');
        return;
    }
    if (scenario === 'weather-html') {
        ok(articles().length === 1, 'dropped missing jp');
        ok(titles()[0].includes('Heavy rain') && titles()[0].includes('Level 3'), 'nfkc + strip');
        ok(!titles().some(t => t.includes('Flood')), 'no flood');
        return;
    }
    if (scenario === 'weather-city') {
        ok(getPlace().city === 'Shibuya', 'locality');
        ok(getPlace().country === 'Japan', 'countryName');
        return;
    }
    if (scenario === 'weather-tg') {
        ok(titles()[0].includes('Heavy rain'), 'tokyo fallback');
        ok(sources()[0].includes('Tokyo'), 'tokyo');
        return;
    }
    if (scenario === 'weather-level') {
        ok(articles().length === 1, '1 type');
        ok(titles()[0].includes('Rain') && titles()[0].includes('Level 5'), 'highest wins');
        return;
    }
    if (scenario === 'weather-stale') {
        ok(articles().length === 3 && sources().every(s => s.includes('Tokyo')), 'tokyo kept');
        return sleep(350).then(() => {
            ok(articles().length === 3 && sources().every(s => s.includes('Tokyo')), 'failed nagoya discarded');
        });
    }
    if (scenario === 'weather-leave') {
        ok($('#status')?.textContent === 'No news', 'refetch empty after leave');
        ok(!titles().some(t => t.includes('Heavy rain')), 'tokyo not frozen');
        return;
    }
    if (scenario === 'live') {
        ok(!window.Telegram?.WebApp?.initData, 'no telegram');
        ok(!$('#chrome').hidden, 'chrome on');
        ok($('#live').hidden, 'live off');
        sameChrome(readHtmlChrome(), CHROME.closed, 'html closed');
        ok($('#MainButton').classList.contains('ring'), 'ring on');
        return;
    }
    if (scenario === 'live-yt') {
        ok($('#liveFrame').dataset.vid, 'window.YT.Player primary');
        ok($('#liveSecondFrame').dataset.vid, 'window.YT.Player second');
        return;
    }
    if (scenario === 'live-open') {
        ok(!$('#live').hidden, 'overlay');
        sameChrome(readHtmlChrome(), CHROME.news, 'html news');
        ok($('#chrome').contains($('#BackButton')), 'back in chrome');
        ok(getComputedStyle($('#BackButton')).backgroundColor === getComputedStyle($('#SecondaryButton')).backgroundColor, 'back styled');
        ok($('#MainButton').getBoundingClientRect().left > $('#SecondaryButton').getBoundingClientRect().left, 'primary right');
        ok(!$('#MainButton').classList.contains('ring'), 'ring off');
        ok($('#live > p').hidden, 'no splash');
        ok($('#liveFrame').dataset.vid === 'Anr15FA9OCI', 'jp news');
        ok($('#liveSecondFrame').dataset.vid === 'HXGANE2pRrA', 'second');
        ok($('#liveFrame').dataset.vol === '100' && $('#liveSecondFrame').dataset.vol === '50', 'volumes');
        ok($('#liveFrame').dataset.muted === '0' && $('#liveSecondFrame').dataset.muted === '1', 'primary audio');
        ok($('#liveFrame').dataset.playing === '1' && $('#liveSecondFrame').dataset.playing === '1', 'playing');
        ok($('#liveFrame').dataset.loads === '0' && $('#liveSecondFrame').dataset.loads === '0', 'already cued');
        ok(document.body.style.getPropertyValue('--chrome-h'), 'chrome-h');
        const live = $('#live').getBoundingClientRect();
        const chrome = $('#chrome').getBoundingClientRect();
        const pad = parseFloat(getComputedStyle($('#live')).paddingBottom);
        ok(Math.abs(live.bottom - pad - chrome.top) < 1, 'live meets chrome');
        ok(getComputedStyle(document.body).overflow === 'hidden', 'scroll locked');
        ok(getComputedStyle($('.live-player')).backgroundColor === 'rgb(0, 0, 0)', 'player opaque');
        const slot = $('.live-player');
        const fake = slot.appendChild(document.createElement('iframe'));
        const ir = fake.getBoundingClientRect();
        const sr = slot.getBoundingClientRect();
        ok(ir.width <= sr.width + 1 && ir.height <= sr.height + 1, 'iframe fits slot');
        ok(Math.abs((ir.left + ir.right) / 2 - (sr.left + sr.right) / 2) < 2, 'iframe centered x');
        ok(Math.abs((ir.top + ir.bottom) / 2 - (sr.top + sr.bottom) / 2) < 2, 'iframe centered y');
        return;
    }
    if (scenario === 'live-en') {
        ok(!$('#live').hidden, 'overlay');
        sameChrome(readHtmlChrome(), CHROME.newsEn, 'html en');
        ok($('#liveFrame').dataset.vid === 'IimtbuqYIE8', 'en news');
        ok($('#liveFrame').dataset.loads === '1', 'same iframe');
        ok($('#liveFrame').dataset.muted === '0' && $('#liveFrame').dataset.playing === '1', 'audio play');
        return;
    }
    if (scenario === 'live-back') {
        ok($('#live').hidden, 'closed');
        sameChrome(readHtmlChrome(), CHROME.closed, 'html closed');
        ok($('#MainButton').classList.contains('ring'), 'ring back');
        ok($('#liveFrame').dataset.playing === '0', 'stopped');
        ok(!document.body.style.getPropertyValue('--chrome-h'), 'chrome-h off');
        return;
    }
    if (scenario === 'live-cameras') {
        ok(!$('#live').hidden, 'overlay');
        sameChrome(readHtmlChrome(), CHROME.cameras, 'html cameras');
        ok($('#liveFrame').dataset.vid === 'near1', 'nearest');
        ok($('#liveSecondFrame').dataset.vid === 'near2', 'second nearest');
        ok($('#liveFrame').dataset.loads === '1' && $('#liveSecondFrame').dataset.loads === '1', 'same iframe');
        ok($('#liveFrame').dataset.muted === '0' && $('#liveFrame').dataset.playing === '1', 'audio play');
        return;
    }
    if (scenario === 'live-next') {
        ok($('#liveFrame').dataset.vid === 'far', 'page 2');
        ok($('#liveSecondFrame').dataset.playing === '0', 'odd page stops second');
        return;
    }
    if (scenario === 'live-cams-news') {
        sameChrome(readHtmlChrome(), CHROME.news, 'html news');
        ok($('#liveFrame').dataset.vid === 'Anr15FA9OCI', 'news id');
        return;
    }
    if (scenario === 'live-reopen') {
        ok(!$('#live').hidden, 'reopened');
        sameChrome(readHtmlChrome(), CHROME.news, 'html reopen');
        ok($('#liveFrame').dataset.vid === 'Anr15FA9OCI', 'jp id');
        ok($('#liveFrame').dataset.muted === '0' && $('#liveFrame').dataset.playing === '1', 'audio play');
        return;
    }
    if (scenario === 'live-tg') {
        ok($('#chrome').hidden, 'html chrome off');
        ok($('#live').hidden, 'closed');
        ok(globalThis.Telegram.WebApp.SecondaryButton.position === 'left', 'native secondary left');
        return;
    }
    if (scenario === 'live-tg-cams') {
        ok(sawSplash, 'loading');
        ok(sawNextNow, 'next during load');
        ok(sawNewsVid, 'news until hold');
        ok($('#live > p').hidden, 'loading gone');
        ok(globalThis.Telegram.WebApp.MainButton.text === 'NEXT', 'next after hold');
        ok($('#liveFrame').dataset.vid === 'near1', 'cam after hold');
        ok($('#chrome').hidden, 'html chrome off');
        return;
    }
    if (scenario === 'live-tg-open') {
        ok(sawSplash, 'loading');
        ok(sawIdle, 'not playing yet');
        ok($('#live > p').textContent.trim() === 'Tap…', 'tap copy');
        ok($('#live > p').hidden, 'loading gone');
        sameChrome(readNativeChrome(), CHROME.news, 'news');
        ok($('#liveFrame').dataset.vid === 'Anr15FA9OCI', 'jp news');
        ok($('#liveFrame').dataset.playing === '1', 'playing');
        ok($('#liveFrame').dataset.muted === '0', 'unmuted after tap');
        return;
    }
    if (scenario === 'live-tg-early') {
        ok(sawSplash, 'early tap keeps overlay');
        ok(sawIdle, 'early tap idle');
        ok(sawNewsVid, 'still waiting after ready');
        ok($('#live > p').hidden, 'second tap hides overlay');
        ok($('#liveFrame').dataset.playing === '1', 'second tap plays');
        ok($('#liveFrame').dataset.vid === 'Anr15FA9OCI', 'jp news');
        return;
    }
    if (scenario === 'live-tg-slow') {
        ok(sawSplash, 'loading');
        ok(sawNextNow, 'next before fetch');
        ok(sawNewsVid, 'news during fetch');
        ok($('#liveFrame').dataset.vid === 'near1', 'cam after fetch');
        ok($('#live > p').hidden, 'loading gone');
        return;
    }
    if (scenario === 'live-tg-back') {
        ok($('#live').hidden, 'closed');
        ok($('#live > p').hidden, 'no splash');
        sameChrome(readNativeChrome(), CHROME.closed, 'closed');
        ok($('#liveFrame').dataset.playing === '0', 'stopped');
        ok($('#liveFrame').dataset.vid !== 'near1', 'no late cam');
        return;
    }
    if (scenario === 'live-tg-next') {
        ok(sawNoSplash, 'next no splash');
        ok($('#liveFrame').dataset.vid === 'far', 'page 2');
        ok($('#live > p').hidden, 'still no splash');
        sameChrome(readNativeChrome(), CHROME.cameras, 'cameras');
        return;
    }
    if (scenario === 'live-tg-switch') {
        ok(sawNewsFirst, 'lang swap keeps audio & playing');
        ok(sawNextNow, 'cam switch keeps audio without tap');
        ok(sawNoSplash, 'news switch no stuck splash');
        sameChrome(readNativeChrome(), CHROME.newsEn, 'kept en news');
        ok($('#liveFrame').dataset.vid === 'IimtbuqYIE8', 'en news vid');
        ok($('#liveFrame').dataset.muted === '0' && $('#liveFrame').dataset.playing === '1', 'still unmuted & playing');
        return;
    }
    if (scenario === 'live-cams-down') {
        sameChrome(readHtmlChrome(), CHROME.news, 'fell back to news');
        ok($('#live > p').hidden, 'splash cleared');
        ok($('#liveFrame').dataset.vid === 'Anr15FA9OCI', 'news playing');
        ok($('#liveFrame').dataset.muted === '0' && $('#liveFrame').dataset.playing === '1', 'audio kept');
        return;
    }
    if (scenario === 'live-web') {
        const main = globalThis.Telegram.WebApp.MainButton;
        ok(!globalThis.Telegram.WebApp.initData, 'empty initData');
        ok(!$('#chrome').hidden, 'html chrome');
        ok($('#MainButton').textContent === 'LIVE NEWS', 'fake LIVE NEWS');
        ok(!main.isVisible && !main.text, 'native unused');
        return;
    }
    if (scenario === 'cams-cache') {
        ok($('#liveFrame').dataset.vid === 'cached1', 'cached first');
        ok($('#liveSecondFrame').dataset.vid === 'cached2', 'cached second');
        return;
    }
    if (scenario === 'live-topic') {
        ok($('#topic').value === 'finance', 'left japan');
        ok($('#chrome').hidden, 'chrome off');
        ok(titles()[0] === 'Four outlets on rates', 'finance feed');
        ok($('#live').hidden, 'live off');
        return;
    }
    if (scenario === 'cameras') {
        const spot = (video_id, lat, lng, is_live = true) => ({ video_id, lat, lng, is_live });
        const ids = (spots, lat, lng) => nearestTwo(spots, lat, lng).map(s => s.video_id);
        const station = spot('ZN4gh5IOowM', 35.68121, 139.76478);
        const shibuya = spot('EaRgJQ--2eE', 35.6605, 139.6985);
        const osaka = spot('nVeVH2ssSYI', 34.7855, 135.4438);
        const sapporo = spot('SiNdj5dEq_8', 43.0599, 141.34751);
        const naha = spot('3e_uPkJCTNo', 26.17673, 127.64061);
        const dead = spot('deadTokyo', 35.68, 139.76, false);
        const noId = { lat: 35.68, lng: 139.76, is_live: true, video_id: '' };
        const all = [station, shibuya, osaka, sapporo, naha];
        const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
        ok(inJapan(35.68, 139.76) && inJapan(43.06, 141.35) && inJapan(26.21, 127.68), 'Honshu Hokkaido Okinawa');
        ok(!inJapan(32.78, -96.8) && !inJapan(null, 139.76) && !inJapan(35.68, undefined) && !inJapan(Number.NaN, 139.76), 'reject US/null/NaN');
        ok(eq(nearestTwo([], 35.68, 139.76), []) && eq(ids([dead, noId], 35.68, 139.76), []), 'empty when nothing live');
        ok(eq(ids([station, dead], 35.68, 139.76), ['ZN4gh5IOowM']), 'one live');
        ok(eq(ids(all, 35.68, 139.76), ['ZN4gh5IOowM', 'EaRgJQ--2eE']), 'Tokyo station then Shibuya');
        ok(ids(all, 34.69, 135.5)[0] === 'nVeVH2ssSYI', 'Osaka airport');
        ok(ids(all, 43.06, 141.35)[0] === 'SiNdj5dEq_8', 'Sapporo');
        ok(ids(all, 26.21, 127.68)[0] === '3e_uPkJCTNo', 'Naha');
        ok(eq(ids([dead, noId, shibuya, osaka], 35.68, 139.76), ['EaRgJQ--2eE', 'nVeVH2ssSYI']), 'skip dead and no id');
        ok(eq(ids(all, 32.78, -96.8), ids(all, ...TOKYO)) && eq(ids(all, null, null), ids(all, ...TOKYO)), 'outside Japan → Tokyo');
        const line = Array.from({ length: 14 }, (_, i) => spot(`c${i}`, 35.68, 139.76 + i * 0.01));
        ok(eq(nearest(line, 35.68, 139.76, 12).map(s => s.video_id), ['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11']), 'nearest 12 cap');
        ok(eq(nearest(all, 35.68, 139.76).map(s => s.video_id), ids(all, 35.68, 139.76)), 'default n=2');
        ok(eq(nearest(all, 35.68, 139.76, 1).map(s => s.video_id), ['ZN4gh5IOowM']), 'n=1');
        ok(eq(nearest([shibuya, osaka], 35.68, 139.76, 12).map(s => s.video_id), ['EaRgJQ--2eE', 'nVeVH2ssSYI']), 'fewer than n');
        const far = Array.from({ length: 12 }, (_, i) => spot(`f${i}`, 35.68, 140 + i * 0.1));
        const evicted = nearest([...far, spot('close', 35.68, 139.76)], 35.68, 139.76, 12).map(s => s.video_id);
        ok(evicted[0] === 'close' && evicted.length === 12 && !evicted.includes('f11'), 'evict farther');
        ok(inJapan(24, 122) && inJapan(46, 146) && !inJapan(23.99, 139.76) && !inJapan(35.68, 121.99), 'bbox edges');
        ok(eq(ids(all, 23.99, 139.76), ids(all, ...TOKYO)), 'just outside → Tokyo');
        ok(eq(nearest([{ video_id: 'fake', lat: 35.68, lng: 139.76, is_live: 1 }, shibuya], 35.68, 139.76, 2).map(s => s.video_id), ['EaRgJQ--2eE']), 'is_live boolean');
        const ten = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9'];
        ok(eq(pairAt(ten, 0), ['c0', 'c1']) && eq(pairAt(ten, 4), ['c8', 'c9']), 'pairAt pages');
        ok(eq(pairAt(['a', 'b', 'c'], 1), ['c']), 'pairAt leftover');
        ok(nextPage(10, 0) === 1 && nextPage(10, 4) === 0, 'nextPage wrap');
        ok(nextPage(0, 0) === 0 && nextPage(2, 0) === 0, 'nextPage stay');
        ok(nextPage(3, 0) === 1 && nextPage(3, 1) === 0, 'nextPage odd');
        const east = spot('east', 35.68, 139.9);
        const north = spot('north', 35.8, 139.76);
        ok(eq(ids([east, north], 35.68, 139.76), ['east', 'north']), 'equirectangular');
        return;
    }
    if (scenario === 'chrome') {
        ok(!window.Telegram?.WebApp?.initData, 'no native initData');
        const tg = createChrome();
        tg.ready();
        tg.expand();
        tg.disableVerticalSwipes();
        tg.setHeaderColor('secondary_bg_color');
        tg.setBackgroundColor('bg_color');
        const main = $('#MainButton');
        const secondary = $('#SecondaryButton');
        const back = $('#BackButton');
        tg.MainButton.setText('Continue');
        ok(main.textContent === 'Continue', 'MainButton.setText');
        tg.MainButton.show();
        ok(!main.hidden && !$('#chrome').hidden, 'MainButton.show');
        let clicks = 0;
        tg.MainButton.onClick(() => { clicks++; });
        main.click();
        ok(clicks === 1, 'MainButton.onClick');
        tg.MainButton.hide();
        ok(main.hidden && $('#chrome').hidden, 'MainButton.hide');
        tg.SecondaryButton.setText('Cancel');
        ok(secondary.textContent === 'Cancel', 'SecondaryButton.setText');
        tg.SecondaryButton.show();
        ok(!secondary.hidden && !$('#chrome').hidden, 'SecondaryButton.show');
        tg.SecondaryButton.hide();
        ok(secondary.hidden, 'SecondaryButton.hide');
        tg.BackButton.show();
        ok(!back.hidden && !$('#chrome').hidden, 'BackButton.show');
        let backClicks = 0;
        tg.BackButton.onClick(() => { backClicks++; });
        back.click();
        ok(backClicks === 1, 'BackButton.onClick');
        tg.BackButton.hide();
        ok(back.hidden, 'BackButton.hide');
        tg.HapticFeedback.impactOccurred('heavy');
        tg.HapticFeedback.selectionChanged();
    }
};

ready().then(run).then(() => {
    const el = document.getElementById('checks');
    el.textContent = log.join('\n') || 'FAIL unknown scenario';
    if (log.some(l => l.startsWith('FAIL'))) document.title = 'FAIL';
});
