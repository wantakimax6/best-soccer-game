// Unified keyboard, mouse click, and on-screen touch input controller.

import { VIEW } from './config.js';

export function createInput(canvas, onFirstGesture) {
  const keys = new Set();
  const justPressed = new Set();
  const justReleased = new Set();
  const touchState = {
    moveX: 0,
    moveY: 0,
    pass: false,
    shoot: false,
    tackle: false,
    sprint: false,
    zone: false,
    prevShoot: false,
  };
  let pointerClick = null;
  let shootHoldTime = 0;
  let wasShootHeld = false;
  let touchMode = false;

  const touchRoot = document.getElementById('touch-controls');
  const touchStick = document.getElementById('touch-stick');
  const touchKnob = document.getElementById('touch-knob');

  function notifyGesture() {
    if (onFirstGesture) onFirstGesture();
  }

  function mapCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
    const drawW = VIEW.width * scale;
    const drawH = VIEW.height * scale;
    const offX = (rect.width - drawW) * 0.5;
    const offY = (rect.height - drawH) * 0.5;
    return {
      x: ((clientX - rect.left - offX) / drawW) * VIEW.width,
      y: ((clientY - rect.top - offY) / drawH) * VIEW.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    notifyGesture();
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      event.preventDefault();
    }
    if (!keys.has(code)) justPressed.add(code);
    keys.add(code);
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    justReleased.add(event.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
    justPressed.clear();
    justReleased.clear();
  });

  canvas.addEventListener('pointerdown', (event) => {
    notifyGesture();
    if (event.pointerType === 'touch') enableTouchControls(true);
    pointerClick = mapCanvasCoords(event.clientX, event.clientY);
  });

  function enableTouchControls(enabled) {
    touchMode = Boolean(enabled);
    if (touchRoot) touchRoot.classList.toggle('active', touchMode);
  }

  function isTouchEnabled() {
    return touchMode;
  }

  if (typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)) {
    if (window.innerWidth <= 920) enableTouchControls(true);
  }

  if (touchStick && touchKnob) {
    let stickId = null;
    const updateStick = (clientX, clientY) => {
      const rect = touchStick.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const maxR = rect.width * 0.36;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const ang = Math.atan2(dy, dx);
      const nx = dist > 6 ? (Math.cos(ang) * clamped) / maxR : 0;
      const ny = dist > 6 ? (Math.sin(ang) * clamped) / maxR : 0;
      touchState.moveX = nx;
      touchState.moveY = ny;
      touchKnob.style.transform = `translate(${nx * maxR}px, ${ny * maxR}px)`;
    };
    touchStick.addEventListener('pointerdown', (e) => {
      notifyGesture();
      stickId = e.pointerId;
      touchStick.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });
    touchStick.addEventListener('pointermove', (e) => {
      if (e.pointerId === stickId) updateStick(e.clientX, e.clientY);
    });
    const resetStick = (e) => {
      if (e.pointerId === stickId) {
        stickId = null;
        touchState.moveX = 0;
        touchState.moveY = 0;
        touchKnob.style.transform = 'translate(0px, 0px)';
      }
    };
    touchStick.addEventListener('pointerup', resetStick);
    touchStick.addEventListener('pointercancel', resetStick);
  }

  if (touchRoot) {
    const buttons = touchRoot.querySelectorAll('[data-btn]');
    buttons.forEach((btn) => {
      const name = btn.getAttribute('data-btn');
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        notifyGesture();
        touchState[name] = true;
        btn.classList.add('pressed');
        if (name === 'pass') justPressed.add('KeyX');
        if (name === 'tackle') justPressed.add('KeyV');
        if (name === 'zone') justPressed.add('Space');
      });
      const release = () => {
        touchState[name] = false;
        btn.classList.remove('pressed');
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    });
  }

  function isDown(code) {
    return keys.has(code);
  }

  function consumePress(code) {
    if (!justPressed.has(code)) return false;
    justPressed.delete(code);
    return true;
  }

  function sample(dt) {
    let mx = 0;
    let my = 0;
    if (isDown('ArrowLeft') || isDown('KeyA')) mx -= 1;
    if (isDown('ArrowRight') || isDown('KeyD')) mx += 1;
    if (isDown('ArrowUp') || isDown('KeyW')) my -= 1;
    if (isDown('ArrowDown') || isDown('KeyS')) my += 1;

    if (Math.abs(touchState.moveX) > 0.1 || Math.abs(touchState.moveY) > 0.1) {
      mx = touchState.moveX;
      my = touchState.moveY;
    } else {
      const mag = Math.hypot(mx, my);
      if (mag > 1) {
        mx /= mag;
        my /= mag;
      }
    }

    const sprint = isDown('ShiftLeft') || isDown('ShiftRight') || touchState.sprint;
    const passPressed = consumePress('KeyX') || consumePress('KeyJ');
    const tacklePressed = consumePress('KeyV') || consumePress('KeyL');
    const zonePressed = consumePress('Space');
    const switchPressed = consumePress('KeyQ') || consumePress('Tab');
    const pausePressed = consumePress('KeyP') || consumePress('Escape');
    const mutePressed = consumePress('KeyM');
    const confirmPressed = consumePress('Enter') || zonePressed;

    const shootHeld = isDown('KeyC') || isDown('KeyK') || touchState.shoot;
    let shootReleased = false;
    let shootPower = 0;
    if (shootHeld) {
      shootHoldTime = Math.min(0.65, shootHoldTime + dt);
      wasShootHeld = true;
    } else if (wasShootHeld) {
      shootReleased = true;
      shootPower = Math.min(1, 0.38 + shootHoldTime / 0.55);
      shootHoldTime = 0;
      wasShootHeld = false;
    }

    const click = pointerClick;
    pointerClick = null;
    justPressed.clear();
    justReleased.clear();

    return {
      moveX: mx,
      moveY: my,
      sprint,
      passPressed,
      tacklePressed,
      zonePressed,
      switchPressed,
      pausePressed,
      mutePressed,
      confirmPressed,
      shootHeld,
      shootCharge: shootHeld ? Math.min(1, shootHoldTime / 0.55) : 0,
      shootReleased,
      shootPower,
      click,
    };
  }

  return {
    sample,
    enableTouchControls,
    isTouchEnabled,
  };
}
