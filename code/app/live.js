import { loadCameras, nearest, nextPage, pairAt } from './cameras.js';

const LIVE_ID = 'Anr15FA9OCI';
const LIVE_EN_ID = 'IimtbuqYIE8';
const SECOND_LIVE_ID = 'HXGANE2pRrA';

export const createLive = ({ tg, live, topic, place, telegram = false }) => {
    let liveEn = false;
    let mode = 'news';
    let camIds = [];
    let camPage = 0;
    let livePlayer;
    let secondLivePlayer;
    let livePlayerReady = false;
    let secondLivePlayerReady = false;
    let audioOn = false;
    let playGen = 0;
    let holding = false;
    let loadingCams = false;
    const playerVars = {
        autoplay: 1,
        controls: 0,
        modestbranding: 1,
        rel: 0,
        playsinline: 1,
        disablekb: 1,
        enablejsapi: 1,
        origin: window.location.origin,
    };
    const playLive = (player, videoId, volume) => {
        if (player.getVideoData?.()?.video_id === videoId) player.playVideo();
        else player.loadVideoById(videoId);
        player.setVolume(volume);
        if (player === livePlayer && (!telegram || audioOn)) player.unMute();
        else player.mute();
    };
    const cuePlayers = () => {
        const [first, second] = mode === 'cameras'
            ? pairAt(camIds, camPage)
            : [liveEn ? LIVE_EN_ID : LIVE_ID, SECOND_LIVE_ID];
        if (livePlayerReady) first ? playLive(livePlayer, first, 100) : livePlayer.stopVideo();
        if (secondLivePlayerReady) second ? playLive(secondLivePlayer, second, 50) : secondLivePlayer.stopVideo();
    };
    const busy = on => {
        const el = live.querySelector(':scope > p');
        if (el) el.hidden = !on;
    };
    const holdThenPlay = () => {
        if (!telegram) {
            holding = false;
            busy(false);
            cuePlayers();
            return;
        }
        if (livePlayerReady) livePlayer.stopVideo();
        if (secondLivePlayerReady) secondLivePlayer.stopVideo();
        holding = true;
        busy(true);
    };
    const startLivePlayers = () => {
        holding = false;
        busy(false);
        cuePlayers();
    };
    const initLivePlayers = () => {
        if (livePlayer || !window.YT?.Player) return;
        livePlayer = new window.YT.Player('liveFrame', {
            videoId: LIVE_ID,
            playerVars,
            events: {
                onReady: event => {
                    livePlayerReady = true;
                    event.target.setVolume(100);
                    if (live.hidden) event.target.mute();
                    else if (!holding && !loadingCams) cuePlayers();
                },
            },
        });
        secondLivePlayer = new window.YT.Player('liveSecondFrame', {
            videoId: SECOND_LIVE_ID,
            playerVars,
            events: {
                onReady: event => {
                    secondLivePlayerReady = true;
                    event.target.setVolume(50);
                    if (live.hidden) event.target.mute();
                    else if (!holding && !loadingCams) cuePlayers();
                },
            },
        });
    };
    const remountLive = () => {
        livePlayer?.destroy?.();
        secondLivePlayer?.destroy?.();
        livePlayer = undefined;
        secondLivePlayer = undefined;
        livePlayerReady = false;
        secondLivePlayerReady = false;
        [...live.querySelectorAll('.live-player')].forEach((slot, i) => {
            slot.replaceChildren();
            const div = document.createElement('div');
            div.id = i ? 'liveSecondFrame' : 'liveFrame';
            slot.appendChild(div);
        });
        initLivePlayers();
    };
    window.onYouTubeIframeAPIReady = initLivePlayers;
    if (window.YT?.Player) initLivePlayers();
    live.addEventListener('click', () => {
        if (live.hidden) return;
        if (!livePlayerReady) {
            initLivePlayers();
            return;
        }
        audioOn = true;
        if (holding) {
            holding = false;
            if (!loadingCams) {
                busy(false);
                cuePlayers();
            }
        } else if (!loadingCams) {
            cuePlayers();
        }
        livePlayer.setVolume(100);
        livePlayer.unMute();
        if (!loadingCams) livePlayer.playVideo();
    });
    const paintChrome = () => {
        const on = !live.hidden;
        tg.SecondaryButton?.setParams?.({ position: 'left' });
        if (!on) {
            tg.SecondaryButton?.hide();
            tg.BackButton?.hide();
        } else if (mode === 'cameras') {
            tg.SecondaryButton?.setText('LIVE NEWS');
            tg.SecondaryButton?.show();
            tg.BackButton?.show();
        } else {
            tg.SecondaryButton?.setText('LIVE CAMERAS');
            tg.SecondaryButton?.show();
            tg.BackButton?.show();
        }
        tg.MainButton.setText(on ? (mode === 'cameras' ? 'NEXT' : liveEn ? 'JAPANESE' : 'ENGLISH') : 'LIVE NEWS');
        const bar = document.getElementById('chrome');
        if (on) document.body.style.setProperty('--chrome-h', `${bar.offsetHeight}px`);
        else document.body.style.removeProperty('--chrome-h');
    };
    const setLive = on => {
        liveEn = false;
        playGen += 1;
        loadingCams = false;
        if (!on) {
            mode = 'news';
            camPage = 0;
            audioOn = false;
        }
        live.hidden = !on;
        initLivePlayers();
        paintChrome();
        if (on) holdThenPlay();
        else {
            holding = false;
            busy(false);
            if (telegram && livePlayer) {
                remountLive();
            } else {
                if (livePlayerReady) livePlayer.stopVideo();
                if (secondLivePlayerReady) secondLivePlayer.stopVideo();
            }
        }
        tg.HapticFeedback.impactOccurred('heavy');
    };
    const setCameras = async () => {
        if (live.hidden) return;
        const gen = ++playGen;
        if (mode === 'cameras' || loadingCams) {
            loadingCams = false;
            mode = 'news';
            camPage = 0;
            paintChrome();
            if (telegram && !audioOn) holdThenPlay();
            else startLivePlayers();
            return;
        }
        loadingCams = true;
        if (telegram) {
            mode = 'cameras';
            paintChrome();
            if (!audioOn) {
                holding = true;
                busy(true);
            } else {
                holding = false;
                busy(true);
            }
        }
        const spots = await loadCameras();
        if (gen !== playGen || live.hidden) return;
        loadingCams = false;
        const { lat, lon } = place?.() || {};
        camIds = nearest(spots, lat, lon, 10).map(s => s.video_id);
        camPage = 0;
        if (!camIds.length) {
            mode = 'news';
            paintChrome();
            if (telegram && !audioOn) holdThenPlay();
            else startLivePlayers();
            return;
        }
        mode = 'cameras';
        paintChrome();
        if (!holding) startLivePlayers();
    };
    const nextCams = () => {
        if (loadingCams || !camIds.length) return;
        camPage = nextPage(camIds.length, camPage);
        if (!holding) startLivePlayers();
    };
    const swapLang = () => {
        if (mode === 'cameras') {
            nextCams();
            return;
        }
        liveEn = !liveEn;
        tg.MainButton.setText(liveEn ? 'JAPANESE' : 'ENGLISH');
        if (!holding) startLivePlayers();
    };
    const syncLive = () => {
        if (topic.value === 'japan') tg.MainButton.show();
        else {
            if (!live.hidden) setLive(false);
            tg.MainButton.hide();
        }
    };
    return { setLive, swapLang, syncLive, setCameras };
};
