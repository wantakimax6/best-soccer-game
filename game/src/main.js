// Application boot, fixed-timestep loop, screen state machine, and shot runner.

import { MATCH_RULES, STORAGE_KEYS, TEAMS, VIEW } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createMatchWorld, PHASE } from './match.js';
import { createRandom } from './random.js';
import { createRenderer, SCREEN } from './render.js';
import { stageShot } from './shots.js';
import { createTournament } from './tournament.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');

function loadNumber(key, fallback = 0) {
  try {
    return Number.parseInt(window.localStorage.getItem(key) ?? String(fallback), 10) || fallback;
  } catch {
    return fallback;
  }
}

function saveValue(key, val) {
  try {
    window.localStorage.setItem(key, String(val));
  } catch {
    // Storage disabled in private contexts
  }
}

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function fitCanvasDisplay() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const scale = Math.min(vw / VIEW.width, vh / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}

fitCanvasDisplay();
window.addEventListener('resize', fitCanvasDisplay);

if (shotName) {
  const renderer = createRenderer(canvas);
  const staged = stageShot(shotName, seed);
  let frames = 0;
  function paintShot() {
    renderer.draw(staged.match.state, staged.screen, {
      tournament: staged.tournament,
      cupsWon: 1,
      muted: false,
      touchEnabled: false,
    });
    frames += 1;
    if (frames < 2) requestAnimationFrame(paintShot);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintShot);
} else {
  startLiveGame();
}

function startLiveGame() {
  const rng = createRandom(seed);
  const initialMuted = loadNumber(STORAGE_KEYS.muted, 0) === 1;
  const audio = createAudio(initialMuted);
  const input = createInput(canvas, () => audio.unlock());
  const renderer = createRenderer(canvas);

  let cupsWon = loadNumber(STORAGE_KEYS.bestCupWins, 0);
  let tournament = createTournament(rng);
  let match = createMatchWorld(rng, audio, {
    homeTeam: TEAMS.SENJA,
    awayTeam: tournament.currentOpponent(),
    isFinal: false,
  });
  let screen = SCREEN.TITLE;
  let lastTime = performance.now();
  let accumulator = 0;

  function launchFixture() {
    const opp = tournament.currentOpponent();
    const isFinal = tournament.isFinalMatch();
    match = createMatchWorld(rng, audio, {
      homeTeam: TEAMS.SENJA,
      awayTeam: opp,
      isFinal,
    });
    screen = SCREEN.PLAY;
    accumulator = 0;
    announce(`Kickoff: SENJA FC vs ${opp.name}.`);
  }

  function resetCupAndBracket() {
    tournament = createTournament(rng);
    screen = SCREEN.BRACKET;
    announce('New Senja Cup bracket ready.');
  }

  function handleUiClick(btnId) {
    if (!btnId) return;
    if (btnId === 'mute' || btnId === 'mute_toggle') {
      const next = audio.setMuted(!audio.isMuted());
      saveValue(STORAGE_KEYS.muted, next ? 1 : 0);
      return;
    }
    if (btnId === 'touch') {
      input.enableTouchControls(!input.isTouchEnabled());
      return;
    }
    if (btnId === 'pause') {
      if (screen === SCREEN.PLAY) screen = SCREEN.PAUSED;
      else if (screen === SCREEN.PAUSED) screen = SCREEN.PLAY;
      return;
    }
    if (btnId === 'start_cup' || btnId === 'play_next') {
      launchFixture();
      return;
    }
    if (btnId === 'view_bracket' || btnId === 'continue_bracket') {
      screen = SCREEN.BRACKET;
      return;
    }
    if (btnId === 'reset_cup') {
      resetCupAndBracket();
      return;
    }
    if (btnId === 'play_again' || btnId === 'restart_match') {
      launchFixture();
      return;
    }
    if (btnId === 'resume') {
      screen = SCREEN.PLAY;
      return;
    }
    if (btnId === 'quit_bracket') {
      if (input.isTouchEnabled()) input.enableTouchControls(false);
      screen = SCREEN.BRACKET;
    }
  }

  function handleKeyboardScreens(sampled) {
    if (sampled.mutePressed) {
      const next = audio.setMuted(!audio.isMuted());
      saveValue(STORAGE_KEYS.muted, next ? 1 : 0);
    }
    if (sampled.pausePressed) {
      if (screen === SCREEN.PLAY) screen = SCREEN.PAUSED;
      else if (screen === SCREEN.PAUSED) screen = SCREEN.PLAY;
    }
    if (sampled.confirmPressed) {
      if (screen === SCREEN.TITLE) launchFixture();
      else if (screen === SCREEN.BRACKET) {
        if (tournament.state.round === 'CHAMPION' || tournament.state.round === 'ELIMINATED') {
          resetCupAndBracket();
        } else {
          launchFixture();
        }
      } else if (screen === SCREEN.MATCH_END) {
        screen = SCREEN.BRACKET;
      }
    }
  }

  function stepFrame(now) {
    requestAnimationFrame(stepFrame);
    const frameDt = Math.min((now - lastTime) / 1000, MAX_FRAME);
    lastTime = now;

    const sampled = input.sample(frameDt);
    if (sampled.click) {
      const hit = renderer.hitTestButton(sampled.click.x, sampled.click.y);
      handleUiClick(hit);
    }
    handleKeyboardScreens(sampled);

    if (screen === SCREEN.PLAY) {
      accumulator += frameDt;
      while (accumulator >= MATCH_RULES.step) {
        match.step(MATCH_RULES.step, sampled);
        accumulator -= MATCH_RULES.step;
        if (match.state.phase === PHASE.FULLTIME) {
          const stats = match.getStatsSummary();
          tournament.lastStats = stats;
          const result = tournament.recordMatchResult(
            match.state.score.HOME,
            match.state.score.AWAY,
            stats
          );
          if (result === 'CHAMPION') {
            cupsWon += 1;
            saveValue(STORAGE_KEYS.bestCupWins, cupsWon);
          }
          screen = SCREEN.MATCH_END;
          announce(`Full time: ${match.state.score.HOME} to ${match.state.score.AWAY}.`);
          break;
        }
      }
    } else if (screen === SCREEN.TITLE) {
      // Gentle backdrop idle motion on Title screen
      match.state.clock += frameDt;
      accumulator = 0;
    } else {
      accumulator = 0;
    }

    renderer.draw(match.state, screen, {
      tournament,
      cupsWon,
      muted: audio.isMuted(),
      touchEnabled: input.isTouchEnabled(),
      shootCharge: sampled.shootCharge,
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN.PLAY) {
      screen = SCREEN.PAUSED;
    }
  });

  announce('SENJA LEAGUE ready. Press Enter or click PLAY SENJA CUP.');
  requestAnimationFrame(stepFrame);
}
