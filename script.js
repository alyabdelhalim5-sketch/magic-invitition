/* ═══════════════════════════════════════════════════════════════════════
   MAGICAL WEDDING — COMPLETE SCRIPT
   Cinematic interactive engine — all modules
   ═══════════════════════════════════════════════════════════════════════ */

   'use strict';

   /* ══════════════════════════════════════════════════════════════
      CONFIG — Wedding Details (edit these to personalise)
   ══════════════════════════════════════════════════════════════ */
   const CONFIG = {
     weddingDate: new Date('2026-09-20T18:00:00'),
     brideName:   'Layla',
     groomName:   'Omar',
     venue:       'Çırağan Palace Kempinski, Istanbul',
     mapsUrl:     'https://maps.google.com/?q=Ciragan+Palace+Kempinski+Istanbul',
   };
   
   /* ══════════════════════════════════════════════════════════════
      GSAP PLUGIN REGISTRATION
   ══════════════════════════════════════════════════════════════ */
   gsap.registerPlugin(ScrollTrigger, ScrollToPlugin, MotionPathPlugin, CustomEase);
   
   /* Custom cinematic eases */
   CustomEase.create('cinematic',  '0.16, 1, 0.3, 1');
   CustomEase.create('elastic',    '0.68, -0.55, 0.265, 1.55');
   CustomEase.create('spring',     '0.34, 1.56, 0.64, 1');
   CustomEase.create('epicIn',     '0.9, 0, 0.8, 0.1');
   
   /* ══════════════════════════════════════════════════════════════
      UTILITY FUNCTIONS
   ══════════════════════════════════════════════════════════════ */
   const $ = (sel, ctx = document) => ctx.querySelector(sel);
   const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
   const rand  = (a, b) => Math.random() * (b - a) + a;
   const randInt = (a, b) => Math.floor(rand(a, b + 1));
   const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
   const lerp  = (a, b, t) => a + (b - a) * t;
   const map   = (v, a1, b1, a2, b2) => a2 + ((v - a1) / (b1 - a1)) * (b2 - a2);
   
   function hexToRgb(hex) {
     const r = parseInt(hex.slice(1, 3), 16);
     const g = parseInt(hex.slice(3, 5), 16);
     const b = parseInt(hex.slice(5, 7), 16);
     return { r, g, b };
   }
   
   /* ══════════════════════════════════════════════════════════════
      GLOBAL STATE
   ══════════════════════════════════════════════════════════════ */
   const STATE = {
     loaded:       false,
     entered:      false,
     currentPage:  0,
     mouseX:       0,
     mouseY:       0,
     mouseNX:      0,  /* -1 to 1 */
     mouseNY:      0,
     gyroX:        0,
     gyroY:        0,
     audioEnabled: false,
     audioContext: null,
     masterGain:   null,
     isMobile:     /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent),
     hasWebGL:     false,
     reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
     lenis:        null,
     rafId:        null,
   };
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 1 — WEB AUDIO ENGINE
   ══════════════════════════════════════════════════════════════ */
   const AudioEngine = (() => {
   
     let ctx, masterGain, forestAmbience, musicGain;
     let oscillators = [];
     let forestNodes = [];
     let initialized = false;
   
     function init() {
       if (initialized) return;
       try {
         ctx = new (window.AudioContext || window.webkitAudioContext)();
         masterGain = ctx.createGain();
         masterGain.gain.value = 0;
         masterGain.connect(ctx.destination);
         musicGain = ctx.createGain();
         musicGain.gain.value = 0.6;
         musicGain.connect(masterGain);
         STATE.audioContext = ctx;
         STATE.masterGain = masterGain;
         initialized = true;
       } catch (e) {
         console.warn('Web Audio API not available:', e);
       }
     }
   
     /* Low-fi wind noise generator */
     function createWindNoise() {
       if (!ctx) return null;
       const bufferSize = ctx.sampleRate * 4;
       const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
       const data = buffer.getChannelData(0);
       for (let i = 0; i < bufferSize; i++) {
         data[i] = (Math.random() * 2 - 1) * 0.15;
       }
       const source = ctx.createBufferSource();
       source.buffer = buffer;
       source.loop = true;
   
       /* Low-pass to make it wind-like */
       const filter = ctx.createBiquadFilter();
       filter.type = 'lowpass';
       filter.frequency.value = 600;
       filter.Q.value = 0.5;
   
       const gainNode = ctx.createGain();
       gainNode.gain.value = 0;
   
       source.connect(filter);
       filter.connect(gainNode);
       gainNode.connect(masterGain);
       source.start();
   
       return { source, gain: gainNode, filter };
     }
   
     /* Ethereal forest tone using oscillators */
     function createForestTone(freq, gainVal, waveform = 'sine') {
       if (!ctx) return null;
       const osc = ctx.createOscillator();
       const gainNode = ctx.createGain();
       const panNode = ctx.createStereoPanner();
   
       osc.type = waveform;
       osc.frequency.value = freq;
       gainNode.gain.value = 0;
       panNode.pan.value = rand(-0.6, 0.6);
   
       /* Subtle vibrato */
       const lfo = ctx.createOscillator();
       const lfoGain = ctx.createGain();
       lfo.frequency.value = rand(0.1, 0.4);
       lfoGain.gain.value = rand(0.5, 2);
       lfo.connect(lfoGain);
       lfoGain.connect(osc.frequency);
       lfo.start();
   
       osc.connect(gainNode);
       gainNode.connect(panNode);
       panNode.connect(masterGain);
       osc.start();
   
       gsap.to(gainNode.gain, { value: gainVal, duration: 4, ease: 'sine.inOut' });
   
       return { osc, gain: gainNode, pan: panNode };
     }
   
     /* Heartbeat synth */
     function createHeartbeat() {
       if (!ctx) return;
       function beat() {
         if (!ctx || !STATE.audioEnabled) return;
         const t = ctx.currentTime;
         const osc = ctx.createOscillator();
         const env = ctx.createGain();
         osc.frequency.value = 55;
         osc.type = 'sine';
         env.gain.setValueAtTime(0, t);
         env.gain.linearRampToValueAtTime(0.25, t + 0.02);
         env.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
         osc.connect(env);
         env.connect(masterGain);
         osc.start(t);
         osc.stop(t + 0.35);
         /* Double beat */
         const osc2 = ctx.createOscillator();
         const env2 = ctx.createGain();
         osc2.frequency.value = 60;
         osc2.type = 'sine';
         env2.gain.setValueAtTime(0, t + 0.18);
         env2.gain.linearRampToValueAtTime(0.18, t + 0.2);
         env2.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
         osc2.connect(env2);
         env2.connect(masterGain);
         osc2.start(t + 0.18);
         osc2.stop(t + 0.5);
       }
       const interval = setInterval(() => {
         if (!STATE.audioEnabled) { clearInterval(interval); return; }
         beat();
       }, 1200);
       return interval;
     }
   
     /* Magic chime on gate interactions */
     function playMagicChime(freq = 880) {
       if (!ctx || !STATE.audioEnabled) return;
       const t = ctx.currentTime;
       const osc = ctx.createOscillator();
       const env = ctx.createGain();
       const reverb = ctx.createConvolver();
       osc.frequency.value = freq;
       osc.type = 'sine';
       env.gain.setValueAtTime(0, t);
       env.gain.linearRampToValueAtTime(0.3, t + 0.01);
       env.gain.exponentialRampToValueAtTime(0.001, t + 2);
       osc.connect(env);
       env.connect(masterGain);
       /* Overtones */
       [2, 3, 4].forEach(mult => {
         const h = ctx.createOscillator();
         const hg = ctx.createGain();
         h.frequency.value = freq * mult;
         h.type = 'sine';
         hg.gain.setValueAtTime(0, t);
         hg.gain.linearRampToValueAtTime(0.12 / mult, t + 0.01);
         hg.gain.exponentialRampToValueAtTime(0.001, t + 1.5 / mult);
         h.connect(hg);
         hg.connect(masterGain);
         h.start(t);
         h.stop(t + 2);
       });
       osc.start(t);
       osc.stop(t + 2.5);
     }
   
     /* Gate open — volumetric boom */
     function playGateOpen() {
       if (!ctx || !STATE.audioEnabled) return;
       const t = ctx.currentTime;
       /* Deep rumble */
       [40, 55, 70].forEach((freq, i) => {
         const osc = ctx.createOscillator();
         const env = ctx.createGain();
         osc.frequency.value = freq;
         osc.type = 'sine';
         env.gain.setValueAtTime(0, t + i * 0.1);
         env.gain.linearRampToValueAtTime(0.4 / (i + 1), t + i * 0.1 + 0.05);
         env.gain.exponentialRampToValueAtTime(0.001, t + i * 0.1 + 2);
         osc.connect(env);
         env.connect(masterGain);
         osc.start(t + i * 0.1);
         osc.stop(t + i * 0.1 + 2.5);
       });
       /* Magic sparkle chord */
       [523, 659, 783, 1046].forEach((freq, i) => {
         setTimeout(() => playMagicChime(freq), 300 + i * 80);
       });
     }
   
     /* Fairy tale piano chord — soft major chord */
     function playFairyChord() {
       if (!ctx || !STATE.audioEnabled) return;
       const t = ctx.currentTime;
       const notes = [261.63, 329.63, 392, 523.25]; /* C E G C */
       notes.forEach((freq, i) => {
         const osc = ctx.createOscillator();
         const env = ctx.createGain();
         osc.frequency.value = freq;
         osc.type = 'triangle';
         env.gain.setValueAtTime(0, t + i * 0.08);
         env.gain.linearRampToValueAtTime(0.15 / (i + 1), t + i * 0.08 + 0.02);
         env.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 3);
         osc.connect(env);
         env.connect(masterGain);
         osc.start(t + i * 0.08);
         osc.stop(t + i * 0.08 + 3.5);
       });
     }
   
     /* Emotional climax swell — string-like pad */
     function playClimax() {
       if (!ctx || !STATE.audioEnabled) return;
       const t = ctx.currentTime;
       const chord = [130.81, 164.81, 196, 261.63, 329.63];
       chord.forEach((freq, i) => {
         const osc = ctx.createOscillator();
         const env = ctx.createGain();
         const det = ctx.createOscillator();
         const detg = ctx.createGain();
         osc.frequency.value = freq;
         osc.type = 'sawtooth';
         det.frequency.value = freq * 1.005;
         det.type = 'sawtooth';
         detg.gain.value = 0.5;
         env.gain.setValueAtTime(0, t);
         env.gain.linearRampToValueAtTime(0.08, t + 3);
         env.gain.setValueAtTime(0.08, t + 8);
         env.gain.linearRampToValueAtTime(0, t + 14);
         const filter = ctx.createBiquadFilter();
         filter.type = 'lowpass';
         filter.frequency.setValueAtTime(200, t);
         filter.frequency.linearRampToValueAtTime(3000, t + 4);
         osc.connect(filter);
         det.connect(detg);
         detg.connect(filter);
         filter.connect(env);
         env.connect(masterGain);
         osc.start(t);
         det.start(t);
         osc.stop(t + 15);
         det.stop(t + 15);
       });
     }
   
     function setMasterVolume(vol, dur = 2) {
       if (!masterGain) return;
       gsap.to(masterGain.gain, { value: vol, duration: dur, ease: 'sine.inOut' });
     }
   
     function enable() {
       if (!initialized) init();
       if (ctx && ctx.state === 'suspended') ctx.resume();
       STATE.audioEnabled = true;
       setMasterVolume(0.8, 2);
       startForestAmbience();
     }
   
     function disable() {
       STATE.audioEnabled = false;
       setMasterVolume(0, 1);
     }
   
     function startForestAmbience() {
       if (!ctx) return;
       const wind = createWindNoise();
       if (wind) {
         gsap.to(wind.gain.gain, { value: 0.4, duration: 3, ease: 'sine.inOut' });
         forestNodes.push(wind);
       }
       /* Chord drones — etheral forest tones */
       [[130, 0.04], [196, 0.03], [261, 0.025], [392, 0.02]].forEach(([f, g]) => {
         const node = createForestTone(f, g, 'sine');
         if (node) forestNodes.push(node);
       });
     }
   
     return {
       init,
       enable,
       disable,
       playMagicChime,
       playGateOpen,
       playFairyChord,
       playClimax,
       setMasterVolume,
     };
   })();
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 2 — LOADING SCREEN
   ══════════════════════════════════════════════════════════════ */
   const Loader = (() => {
   
     let progress = 0;
     let canvas, ctx2d;
   
     function init() {
       canvas = $('#loading-canvas');
       if (!canvas) return;
       canvas.width  = window.innerWidth;
       canvas.height = window.innerHeight;
       ctx2d = canvas.getContext('2d');
       drawLoadingParticles();
     }
   
     /* Floating particles on loading canvas */
     const particles = [];
     function drawLoadingParticles() {
       if (!canvas) return;
       /* Spawn */
       if (particles.length < 60 && Math.random() < 0.3) {
         particles.push({
           x: rand(0, canvas.width),
           y: rand(0, canvas.height),
           r: rand(0.5, 2.5),
           a: 0,
           vy: rand(-0.3, -0.8),
           vx: rand(-0.3, 0.3),
           life: 0,
           maxLife: rand(120, 300),
           hue: rand(40, 60),
         });
       }
       ctx2d.clearRect(0, 0, canvas.width, canvas.height);
       for (let i = particles.length - 1; i >= 0; i--) {
         const p = particles[i];
         p.life++;
         p.x += p.vx;
         p.y += p.vy;
         p.a = Math.sin((p.life / p.maxLife) * Math.PI);
         ctx2d.beginPath();
         ctx2d.arc(p.x, p.y, p.r, 0, Math.PI * 2);
         ctx2d.fillStyle = `hsla(${p.hue}, 80%, 70%, ${p.a * 0.7})`;
         ctx2d.fill();
         if (p.life >= p.maxLife) particles.splice(i, 1);
       }
       STATE.rafId = requestAnimationFrame(drawLoadingParticles);
     }
   
     function updateProgress(pct) {
       progress = pct;
       const bar = $('#loading-bar');
       const pctEl = $('#loading-pct');
       if (bar) bar.style.width = pct + '%';
       if (pctEl) pctEl.textContent = Math.round(pct) + '%';
   
       const messages = [
         'Weaving the magic…',
         'Planting the enchanted forest…',
         'Carving the golden gate…',
         'Summoning the fireflies…',
         'Polishing the moonlight…',
         'Ready for your journey…',
       ];
       const idx = Math.floor((pct / 100) * (messages.length - 1));
       const el = $('#loading-text');
       if (el) el.textContent = messages[idx];
     }
   
     function complete(callback) {
       updateProgress(100);
       cancelAnimationFrame(STATE.rafId);
       setTimeout(() => {
         const screen = $('#loading-screen');
         if (screen) {
           screen.classList.add('exit');
           setTimeout(() => {
             screen.style.display = 'none';
             STATE.loaded = true;
             callback && callback();
           }, 1200);
         }
       }, 600);
     }
   
     /* Simulate loading (assets are CDN/inline, no real loads needed) */
     function start(onComplete) {
       init();
       let pct = 0;
       const steps = [
         { target: 20, delay: 200 },
         { target: 45, delay: 400 },
         { target: 70, delay: 600 },
         { target: 88, delay: 800 },
         { target: 100, delay: 1200 },
       ];
       let stepIdx = 0;
       function tick() {
         if (stepIdx >= steps.length) {
           complete(onComplete);
           return;
         }
         const step = steps[stepIdx++];
         gsap.to({ val: pct }, {
           val: step.target,
           duration: step.delay / 1000,
           ease: 'power2.inOut',
           onUpdate: function() { updateProgress(this.targets()[0].val); },
           onComplete: tick,
         });
       }
       setTimeout(tick, 400);
     }
   
     window.addEventListener('resize', () => {
       if (canvas) {
         canvas.width  = window.innerWidth;
         canvas.height = window.innerHeight;
       }
     });
   
     return { start, updateProgress };
   })();
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 3 — PARTICLE ENGINE (canvas 2D)
   ══════════════════════════════════════════════════════════════ */
   const ParticleEngine = (() => {
   
     const canvas = $('#particle-canvas');
     let ctx;
     const particles = [];
   
     const POOLS = {
       dust:      { r: [0.5, 2],  life: [80, 200],  speed: [0.1, 0.5], colors: ['#f0d060', '#5fd8f0', '#c084fc', '#fff8d0'] },
       firefly:   { r: [1.5, 3.5],life: [150, 400], speed: [0.2, 0.8], colors: ['#a0ffd0', '#80ffb0', '#c0ffe0'] },
       leaf:      { r: [3, 8],    life: [200, 500], speed: [0.5, 1.5], colors: ['#2a6018', '#3a7a28', '#1a4010', '#4a8a30'] },
       petal:     { r: [3, 7],    life: [180, 400], speed: [0.4, 1.2], colors: ['#ff6b9d', '#ff8fab', '#ffc0d8', '#c084fc'] },
       magic:     { r: [1, 4],    life: [100, 300], speed: [0.3, 1],   colors: ['#f0d060', '#ffd0a0', '#a8f0ff', '#c084fc'] },
       blossom:   { r: [4, 9],    life: [250, 600], speed: [0.3, 0.8], colors: ['#ffb0d0', '#ff90c0', '#ffd0e8', '#ff80b0'] },
     };
   
     function init() {
       if (!canvas) return;
       canvas.width  = window.innerWidth;
       canvas.height = window.innerHeight;
       ctx = canvas.getContext('2d');
       loop();
     }
   
     function spawn(type, count, opts = {}) {
       const pool = POOLS[type];
       if (!pool) return;
       for (let i = 0; i < count; i++) {
         const color = pool.colors[randInt(0, pool.colors.length - 1)];
         const rgb = hexToRgb(color);
         particles.push({
           x:    opts.x !== undefined ? opts.x + rand(-20, 20) : rand(0, canvas.width),
           y:    opts.y !== undefined ? opts.y + rand(-10, 10) : rand(-20, canvas.height * 0.3),
           r:    rand(pool.r[0], pool.r[1]),
           vx:   rand(-pool.speed[1], pool.speed[1]),
           vy:   rand(-pool.speed[1], -pool.speed[0] * 0.3),
           life: 0,
           maxLife: rand(pool.life[0], pool.life[1]),
           color, rgb,
           type,
           spin:  rand(-0.05, 0.05),
           angle: rand(0, Math.PI * 2),
           wobble: rand(0.01, 0.05),
           wobbleAmp: rand(0.3, 1.5),
           glow:  type === 'firefly' || type === 'magic' || type === 'dust',
         });
       }
     }
   
     function spawnAt(type, x, y, count = 8) {
       spawn(type, count, { x, y });
     }
   
     function loop() {
       if (!ctx) return;
       ctx.clearRect(0, 0, canvas.width, canvas.height);
   
       for (let i = particles.length - 1; i >= 0; i--) {
         const p = particles[i];
         p.life++;
         p.angle += p.spin;
         p.vx += Math.sin(p.life * p.wobble) * p.wobbleAmp * 0.02;
         p.vy += 0.01; /* gentle gravity */
         p.x += p.vx;
         p.y += p.vy;
   
         const progress = p.life / p.maxLife;
         const alpha = Math.sin(progress * Math.PI);
   
         if (p.glow) {
           /* Glow effect */
           const grd = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
           grd.addColorStop(0, `rgba(${p.rgb.r},${p.rgb.g},${p.rgb.b},${alpha * 0.9})`);
           grd.addColorStop(0.4, `rgba(${p.rgb.r},${p.rgb.g},${p.rgb.b},${alpha * 0.3})`);
           grd.addColorStop(1, `rgba(${p.rgb.r},${p.rgb.g},${p.rgb.b},0)`);
           ctx.beginPath();
           ctx.arc(p.x, p.y, p.r * 4, 0, Math.PI * 2);
           ctx.fillStyle = grd;
           ctx.fill();
         }
   
         if (p.type === 'leaf' || p.type === 'petal' || p.type === 'blossom') {
           /* Draw as rotated ellipse */
           ctx.save();
           ctx.translate(p.x, p.y);
           ctx.rotate(p.angle);
           ctx.beginPath();
           ctx.ellipse(0, 0, p.r, p.r * 0.6, 0, 0, Math.PI * 2);
           ctx.fillStyle = `rgba(${p.rgb.r},${p.rgb.g},${p.rgb.b},${alpha * 0.85})`;
           ctx.fill();
           ctx.restore();
         } else {
           ctx.beginPath();
           ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
           ctx.fillStyle = `rgba(${p.rgb.r},${p.rgb.g},${p.rgb.b},${alpha * (p.glow ? 1 : 0.8)})`;
           ctx.fill();
         }
   
         if (p.life >= p.maxLife || p.y > canvas.height + 40) {
           particles.splice(i, 1);
         }
       }
   
       /* Continuous ambient spawn per page */
       if (STATE.entered) {
         spawnAmbient();
       }
   
       requestAnimationFrame(loop);
     }
   
     let ambientTick = 0;
     function spawnAmbient() {
       ambientTick++;
       const page = STATE.currentPage;
       if (page === 0 && ambientTick % 3 === 0) spawn('dust', 1);
       if (page === 1 && ambientTick % 4 === 0) spawn('firefly', 1);
       if (page === 1 && ambientTick % 6 === 0) spawn('petal', 1);
       if (page === 2 && ambientTick % 5 === 0) spawn('leaf', 1);
       if (page === 2 && ambientTick % 3 === 0) spawn('magic', 1);
       if (page === 3 && ambientTick % 4 === 0) spawn('petal', 1);
       if (page === 3 && ambientTick % 2 === 0) spawn('magic', 1);
       if (page === 4 && ambientTick % 5 === 0) spawn('leaf', 1);
       if (page === 5 && ambientTick % 2 === 0) spawn('magic', 1);
       if (page === 6) {
         if (ambientTick % 3 === 0) spawn('blossom', 1);
         if (ambientTick % 2 === 0) spawn('magic', 2);
       }
     }
   
     window.addEventListener('resize', () => {
       if (canvas) {
         canvas.width  = window.innerWidth;
         canvas.height = window.innerHeight;
       }
     });
   
     return { init, spawn, spawnAt };
   })();
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 4 — BUTTERFLY SYSTEM (canvas 2D)
   ══════════════════════════════════════════════════════════════ */
   const ButterflySystem = (() => {
   
     const canvases = {};
     const systems  = {};
   
     const COLORS = [
       ['#c084fc', '#a855f7'],
       ['#5fd8f0', '#38bdf8'],
       ['#fcd34d', '#f59e0b'],
       ['#ff6b9d', '#ec4899'],
       ['#a0ffd0', '#34d399'],
     ];
   
     function initCanvas(id) {
       const canvas = $(`#${id}`);
       if (!canvas) return;
       canvas.width  = canvas.offsetWidth  || window.innerWidth;
       canvas.height = canvas.offsetHeight || window.innerHeight;
       const ctx = canvas.getContext('2d');
       const butterflies = [];
       for (let i = 0; i < (STATE.isMobile ? 8 : 14); i++) {
         butterflies.push(createButterfly(canvas.width, canvas.height));
       }
       canvases[id] = { canvas, ctx };
       systems[id]  = { butterflies };
       return { canvas, ctx, butterflies };
     }
   
     function createButterfly(w, h) {
       const colors = COLORS[randInt(0, COLORS.length - 1)];
       return {
         x: rand(0, w),
         y: rand(0, h),
         vx: rand(-1.2, 1.2),
         vy: rand(-0.8, 0.8),
         size: rand(8, 20),
         wingPhase: rand(0, Math.PI * 2),
         wingSpeed: rand(0.12, 0.28),
         pathX: rand(-1, 1),
         pathY: rand(-0.5, 0.5),
         pathTimer: 0,
         pathDur: rand(80, 180),
         color1: colors[0],
         color2: colors[1],
         alpha: rand(0.4, 0.9),
         targetX: rand(0, w),
         targetY: rand(0, h),
         age: rand(0, 200),
       };
     }
   
     function drawButterfly(ctx, b, mx, my) {
       const wing = Math.sin(b.wingPhase) * 0.8;
       ctx.save();
       ctx.translate(b.x, b.y);
   
       /* Mouse attraction for nearby butterflies */
       const dx = mx - b.x;
       const dy = my - b.y;
       const dist = Math.sqrt(dx * dx + dy * dy);
       if (dist < 120) {
         b.vx += (dx / dist) * 0.05;
         b.vy += (dy / dist) * 0.05;
       }
   
       /* Draw left upper wing */
       ctx.save();
       ctx.scale(-wing, 1);
       ctx.beginPath();
       ctx.moveTo(0, 0);
       ctx.bezierCurveTo(-b.size * 1.4, -b.size * 1.2, -b.size * 2.2, -b.size * 0.5, -b.size * 1.8, b.size * 0.6);
       ctx.bezierCurveTo(-b.size * 1.2, b.size * 1.2, -b.size * 0.3, b.size * 0.4, 0, 0);
       ctx.fillStyle = b.color1 + Math.round(b.alpha * 200).toString(16).padStart(2, '0');
       ctx.fill();
       /* Wing pattern */
       ctx.beginPath();
       ctx.arc(-b.size * 0.9, -b.size * 0.4, b.size * 0.25, 0, Math.PI * 2);
       ctx.fillStyle = 'rgba(255,255,255,0.2)';
       ctx.fill();
       ctx.restore();
   
       /* Draw right upper wing (mirror) */
       ctx.save();
       ctx.scale(wing, 1);
       ctx.beginPath();
       ctx.moveTo(0, 0);
       ctx.bezierCurveTo(b.size * 1.4, -b.size * 1.2, b.size * 2.2, -b.size * 0.5, b.size * 1.8, b.size * 0.6);
       ctx.bezierCurveTo(b.size * 1.2, b.size * 1.2, b.size * 0.3, b.size * 0.4, 0, 0);
       ctx.fillStyle = b.color1 + Math.round(b.alpha * 200).toString(16).padStart(2, '0');
       ctx.fill();
       ctx.restore();
   
       /* Lower wings */
       ctx.save();
       ctx.scale(-wing * 0.8, 0.8);
       ctx.beginPath();
       ctx.moveTo(0, 0);
       ctx.bezierCurveTo(-b.size, b.size * 0.5, -b.size * 1.5, b.size * 1.4, -b.size, b.size * 1.8);
       ctx.bezierCurveTo(-b.size * 0.5, b.size * 2, 0, b.size * 1, 0, 0);
       ctx.fillStyle = b.color2 + Math.round(b.alpha * 180).toString(16).padStart(2, '0');
       ctx.fill();
       ctx.restore();
   
       ctx.save();
       ctx.scale(wing * 0.8, 0.8);
       ctx.beginPath();
       ctx.moveTo(0, 0);
       ctx.bezierCurveTo(b.size, b.size * 0.5, b.size * 1.5, b.size * 1.4, b.size, b.size * 1.8);
       ctx.bezierCurveTo(b.size * 0.5, b.size * 2, 0, b.size * 1, 0, 0);
       ctx.fillStyle = b.color2 + Math.round(b.alpha * 180).toString(16).padStart(2, '0');
       ctx.fill();
       ctx.restore();
   
       /* Body */
       ctx.beginPath();
       ctx.ellipse(0, 0, b.size * 0.1, b.size * 0.6, 0, 0, Math.PI * 2);
       ctx.fillStyle = '#1a0a00';
       ctx.fill();
   
       /* Antennae */
       ctx.strokeStyle = '#1a0a00';
       ctx.lineWidth = 0.8;
       ctx.beginPath();
       ctx.moveTo(-1, -b.size * 0.5);
       ctx.quadraticCurveTo(-b.size * 0.5, -b.size * 1.5, -b.size * 0.3, -b.size * 1.8);
       ctx.stroke();
       ctx.beginPath();
       ctx.arc(-b.size * 0.3, -b.size * 1.85, 1.5, 0, Math.PI * 2);
       ctx.fillStyle = '#1a0a00';
       ctx.fill();
       ctx.beginPath();
       ctx.moveTo(1, -b.size * 0.5);
       ctx.quadraticCurveTo(b.size * 0.5, -b.size * 1.5, b.size * 0.3, -b.size * 1.8);
       ctx.stroke();
       ctx.beginPath();
       ctx.arc(b.size * 0.3, -b.size * 1.85, 1.5, 0, Math.PI * 2);
       ctx.fill();
   
       ctx.restore();
     }
   
     function update(id, mx, my) {
       const sys = systems[id];
       const { canvas, ctx } = canvases[id];
       if (!sys || !ctx) return;
   
       ctx.clearRect(0, 0, canvas.width, canvas.height);
   
       sys.butterflies.forEach(b => {
         b.age++;
         b.wingPhase += b.wingSpeed;
         b.pathTimer++;
   
         if (b.pathTimer >= b.pathDur) {
           b.pathTimer = 0;
           b.pathDur = rand(80, 180);
           b.targetX = rand(canvas.width * 0.05, canvas.width * 0.95);
           b.targetY = rand(canvas.height * 0.05, canvas.height * 0.85);
         }
   
         /* Wander towards target */
         const tx = b.targetX - b.x;
         const ty = b.targetY - b.y;
         const d = Math.sqrt(tx * tx + ty * ty);
         if (d > 5) {
           b.vx += (tx / d) * 0.04;
           b.vy += (ty / d) * 0.04;
         }
   
         /* Damping */
         b.vx *= 0.96;
         b.vy *= 0.96;
   
         /* Clamp speed */
         const spd = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
         if (spd > 2.5) { b.vx *= 2.5 / spd; b.vy *= 2.5 / spd; }
   
         b.x = clamp(b.x + b.vx, 0, canvas.width);
         b.y = clamp(b.y + b.vy, 0, canvas.height);
   
         /* Glow aura */
         const grd = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.size * 3);
         grd.addColorStop(0, b.color1 + '18');
         grd.addColorStop(1, b.color1 + '00');
         ctx.beginPath();
         ctx.arc(b.x, b.y, b.size * 3, 0, Math.PI * 2);
         ctx.fillStyle = grd;
         ctx.fill();
   
         drawButterfly(ctx, b, mx, my);
       });
     }
   
     function initAll() {
       ['butterfly-canvas-intro', 'butterfly-canvas-forest', 'butterfly-canvas-story'].forEach(id => {
         initCanvas(id);
       });
     }
   
     function loopAll(mx, my) {
       Object.keys(systems).forEach(id => update(id, mx, my));
     }
   
     window.addEventListener('resize', () => {
       Object.values(canvases).forEach(({ canvas }) => {
         canvas.width  = canvas.offsetWidth  || window.innerWidth;
         canvas.height = canvas.offsetHeight || window.innerHeight;
       });
     });
   
     return { initAll, loopAll };
   })();
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 5 — FIREFLY SYSTEM (canvas 2D)
   ══════════════════════════════════════════════════════════════ */
   const FireflySystem = (() => {
   
     const systems = {};
   
     function create(canvasId, count = 30) {
       const canvas = $(`#${canvasId}`);
       if (!canvas) return;
       canvas.width  = window.innerWidth;
       canvas.height = window.innerHeight;
       const ctx = canvas.getContext('2d');
       const flies = [];
       for (let i = 0; i < count; i++) {
         flies.push({
           x: rand(0, canvas.width),
           y: rand(canvas.height * 0.2, canvas.height * 0.9),
           r: rand(1, 3),
           vx: rand(-0.4, 0.4),
           vy: rand(-0.3, 0.3),
           phase: rand(0, Math.PI * 2),
           blinkSpeed: rand(0.015, 0.05),
           blinkOffset: rand(0, Math.PI * 2),
           color: `hsl(${rand(120, 160)}, 90%, ${rand(70, 90)}%)`,
           pathTimer: 0,
           pathDur: rand(60, 180),
           tx: rand(0, canvas.width),
           ty: rand(0, canvas.height),
         });
       }
       systems[canvasId] = { canvas, ctx, flies };
     }
   
     function update(canvasId) {
       const sys = systems[canvasId];
       if (!sys) return;
       const { canvas, ctx, flies } = sys;
   
       ctx.clearRect(0, 0, canvas.width, canvas.height);
       const t = Date.now() * 0.001;
   
       flies.forEach(f => {
         f.phase += f.blinkSpeed;
         f.pathTimer++;
   
         if (f.pathTimer >= f.pathDur) {
           f.pathTimer = 0;
           f.pathDur = rand(60, 180);
           f.tx = rand(canvas.width * 0.05, canvas.width * 0.95);
           f.ty = rand(canvas.height * 0.1, canvas.height * 0.9);
         }
   
         const tx = f.tx - f.x;
         const ty = f.ty - f.y;
         const d = Math.sqrt(tx * tx + ty * ty);
         if (d > 5) {
           f.vx += (tx / d) * 0.02;
           f.vy += (ty / d) * 0.02;
         }
         f.vx *= 0.98;
         f.vy *= 0.98;
         f.x = clamp(f.x + f.vx, 0, canvas.width);
         f.y = clamp(f.y + f.vy, 0, canvas.height);
   
         const brightness = (Math.sin(f.phase) + 1) * 0.5;
         const alpha = brightness * 0.9;
         const r = f.r * (0.5 + brightness * 0.5);
   
         const grd = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r * 6);
         grd.addColorStop(0, `rgba(160, 255, 200, ${alpha})`);
         grd.addColorStop(0.3, `rgba(100, 255, 160, ${alpha * 0.4})`);
         grd.addColorStop(1, `rgba(0, 255, 100, 0)`);
         ctx.beginPath();
         ctx.arc(f.x, f.y, r * 6, 0, Math.PI * 2);
         ctx.fillStyle = grd;
         ctx.fill();
   
         ctx.beginPath();
         ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
         ctx.fillStyle = `rgba(200, 255, 220, ${alpha})`;
         ctx.fill();
       });
     }
   
     function initAll() {
       create('firefly-canvas-forest', STATE.isMobile ? 20 : 40);
       create('firefly-canvas-verse',  STATE.isMobile ? 15 : 30);
       create('finale-firefly-canvas', STATE.isMobile ? 30 : 70);
     }
   
     function loopAll() {
       Object.keys(systems).forEach(update);
     }
   
     window.addEventListener('resize', () => {
       Object.values(systems).forEach(({ canvas }) => {
         canvas.width  = window.innerWidth;
         canvas.height = window.innerHeight;
       });
     });
   
     return { initAll, loopAll };
   })();
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 6 — WATER REFLECTIONS (canvas 2D)
   ══════════════════════════════════════════════════════════════ */
   const WaterSystem = (() => {
   
     let canvas, ctx, w, h;
     let ripples = [];
     let t = 0;
   
     function init() {
       canvas = $('#water-canvas');
       if (!canvas) return;
       resize();
       loop();
     }
   
     function resize() {
       if (!canvas) return;
       w = canvas.width  = canvas.offsetParent ? canvas.offsetParent.offsetWidth  : window.innerWidth;
       h = canvas.height = canvas.offsetParent ? canvas.offsetParent.offsetHeight : 300;
     }
   
     function addRipple(x, y) {
       ripples.push({ x: x || rand(0, w), y: y || rand(0, h), r: 0, maxR: rand(60, 120), alpha: 0.6, speed: rand(0.8, 1.5) });
     }
   
     function loop() {
       if (!ctx) { requestAnimationFrame(loop); return; }
       ctx.clearRect(0, 0, w, h);
       t += 0.015;
   
       /* Shimmering water surface */
       for (let x = 0; x < w; x += 6) {
         const wave = Math.sin(x * 0.02 + t) * 3 + Math.sin(x * 0.05 + t * 1.5) * 1.5;
         const alpha = 0.04 + Math.abs(Math.sin(x * 0.01 + t * 0.5)) * 0.04;
         ctx.strokeStyle = `rgba(150, 200, 255, ${alpha})`;
         ctx.lineWidth = 1;
         ctx.beginPath();
         ctx.moveTo(x, wave + h * 0.1);
         ctx.lineTo(x, wave + h * 0.1 + 6);
         ctx.stroke();
       }
   
       /* Forest color reflection */
       const grd = ctx.createLinearGradient(0, 0, 0, h);
       grd.addColorStop(0, 'rgba(10, 40, 10, 0.3)');
       grd.addColorStop(0.4, 'rgba(26, 60, 26, 0.15)');
       grd.addColorStop(1, 'rgba(0, 20, 5, 0.05)');
       ctx.fillStyle = grd;
       ctx.fillRect(0, 0, w, h);
   
       /* Shimmer lines */
       for (let i = 0; i < 5; i++) {
         const sx = (i / 5 + t * 0.02) % 1 * w;
         const sw = rand(20, 80);
         const sg = ctx.createLinearGradient(sx, 0, sx + sw, 0);
         sg.addColorStop(0, 'rgba(180, 220, 255, 0)');
         sg.addColorStop(0.5, `rgba(180, 220, 255, ${Math.sin(t + i) * 0.03 + 0.03})`);
         sg.addColorStop(1, 'rgba(180, 220, 255, 0)');
         ctx.fillStyle = sg;
         ctx.fillRect(sx, rand(0, h * 0.3), sw, 2);
       }
   
       /* Ripples */
       for (let i = ripples.length - 1; i >= 0; i--) {
         const rp = ripples[i];
         rp.r += rp.speed;
         rp.alpha -= 0.008;
         ctx.beginPath();
         ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.3, 0, 0, Math.PI * 2);
         ctx.strokeStyle = `rgba(150, 200, 255, ${rp.alpha})`;
         ctx.lineWidth = 1;
         ctx.stroke();
         if (rp.alpha <= 0 || rp.r >= rp.maxR) ripples.splice(i, 1);
       }
   
       /* Auto-spawn random ripples */
       if (Math.random() < 0.01) addRipple();
   
       requestAnimationFrame(loop);
     }
   
     window.addEventListener('resize', resize);
   
     return { init, addRipple };
   })();
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 7 — STAR FIELD + AURORA + METEOR (canvas 2D, Page 7)
   ══════════════════════════════════════════════════════════════ */
   const NightSkySystem = (() => {
   
     let starCanvas, starCtx;
     let auroraCanvas, auroraCtx;
     let fireworkCanvas, fireworkCtx;
     const stars = [];
     const meteors = [];
     const fireworks = [];
     const auroraWaves = [];
     let t = 0;
     let active = false;
   
     function init() {
       starCanvas = $('#star-canvas');
       auroraCanvas = $('#aurora-canvas');
       fireworkCanvas = $('#firework-canvas');
       if (!starCanvas) return;
   
       resize();
   
       /* Create stars */
       const count = STATE.isMobile ? 180 : 350;
       for (let i = 0; i < count; i++) {
         stars.push({
           x: rand(0, starCanvas.width),
           y: rand(0, starCanvas.height * 0.7),
           r: rand(0.3, 2.2),
           alpha: rand(0.3, 1),
           twinkleSpeed: rand(0.01, 0.04),
           twinkleOffset: rand(0, Math.PI * 2),
           color: Math.random() < 0.1 ? '#c8d8ff' : (Math.random() < 0.1 ? '#ffd8a8' : '#ffffff'),
         });
       }
   
       /* Aurora waves */
       for (let i = 0; i < 5; i++) {
         auroraWaves.push({
           phase: rand(0, Math.PI * 2),
           speed: rand(0.004, 0.012),
           amp:   rand(30, 80),
           y:     rand(starCanvas.height * 0.1, starCanvas.height * 0.45),
           hue:   rand(140, 200),
           alpha: rand(0.08, 0.18),
         });
       }
   
       loop();
     }
   
     function resize() {
       [starCanvas, auroraCanvas, fireworkCanvas].forEach(c => {
         if (c) {
           c.width  = window.innerWidth;
           c.height = window.innerHeight;
         }
       });
       if (starCanvas) starCtx   = starCanvas.getContext('2d');
       if (auroraCanvas) auroraCtx = auroraCanvas.getContext('2d');
       if (fireworkCanvas) fireworkCtx = fireworkCanvas.getContext('2d');
     }
   
     function loop() {
       if (!starCtx) return;
       t += 0.016;
       drawStars();
       drawAurora();
       
       if (active) drawFireworks();
       requestAnimationFrame(loop);
     }
   
     function drawStars() {
       starCtx.clearRect(0, 0, starCanvas.width, starCanvas.height);
       stars.forEach(s => {
         const alpha = s.alpha * (0.5 + 0.5 * Math.sin(s.twinkleOffset + t * s.twinkleSpeed * 60));
         const grd = starCtx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 3);
         grd.addColorStop(0, `rgba(255,255,255,${alpha})`);
         grd.addColorStop(1, `rgba(255,255,255,0)`);
         starCtx.beginPath();
         starCtx.arc(s.x, s.y, s.r * 3, 0, Math.PI * 2);
         starCtx.fillStyle = grd;
         starCtx.fill();
         starCtx.beginPath();
         starCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
         starCtx.fillStyle = `rgba(255,255,255,${alpha})`;
         starCtx.fill();
       });
   
       /* Meteor shower */
       if (active && Math.random() < 0.02) {
         meteors.push({
           x: rand(0, starCanvas.width),
           y: rand(0, starCanvas.height * 0.3),
           vx: rand(3, 7),
           vy: rand(2, 5),
           trail: [],
           maxTrail: randInt(8, 18),
           life: 0,
           maxLife: randInt(30, 70),
         });
       }
   
       meteors.forEach((m, i) => {
         m.x += m.vx;
         m.y += m.vy;
         m.trail.push({ x: m.x, y: m.y });
         if (m.trail.length > m.maxTrail) m.trail.shift();
         m.life++;
   
         /* Draw trail */
         for (let j = m.trail.length - 1; j > 0; j--) {
           const pct = j / m.trail.length;
           starCtx.beginPath();
           starCtx.moveTo(m.trail[j - 1].x, m.trail[j - 1].y);
           starCtx.lineTo(m.trail[j].x, m.trail[j].y);
           starCtx.strokeStyle = `rgba(200, 220, 255, ${pct * 0.8})`;
           starCtx.lineWidth = pct * 2;
           starCtx.stroke();
         }
   
         if (m.life >= m.maxLife) meteors.splice(i, 1);
       });
     }
   
     function drawAurora() {
       if (!auroraCtx || !active) return;
       auroraCtx.clearRect(0, 0, auroraCanvas.width, auroraCanvas.height);
       const w = auroraCanvas.width;
   
       auroraWaves.forEach(wave => {
         wave.phase += wave.speed;
         auroraCtx.beginPath();
         const path = [];
         for (let x = 0; x <= w; x += 4) {
           const y = wave.y + Math.sin((x * 0.008) + wave.phase) * wave.amp +
                     Math.sin((x * 0.015) + wave.phase * 1.3) * (wave.amp * 0.4);
           path.push({ x, y });
         }
   
         /* Create curtain effect */
         const curtainH = wave.amp * 2.5;
         const grd = auroraCtx.createLinearGradient(0, wave.y - curtainH * 0.3, 0, wave.y + curtainH * 0.7);
         grd.addColorStop(0, `hsla(${wave.hue}, 80%, 60%, 0)`);
         grd.addColorStop(0.3, `hsla(${wave.hue}, 80%, 60%, ${wave.alpha})`);
         grd.addColorStop(0.7, `hsla(${wave.hue + 40}, 70%, 55%, ${wave.alpha * 0.6})`);
         grd.addColorStop(1, `hsla(${wave.hue + 80}, 60%, 50%, 0)`);
   
         auroraCtx.beginPath();
         auroraCtx.moveTo(path[0].x, path[0].y - curtainH * 0.3);
         path.forEach(p => auroraCtx.lineTo(p.x, p.y - curtainH * 0.3));
         const rev = [...path].reverse();
         rev.forEach(p => auroraCtx.lineTo(p.x, p.y + curtainH * 0.7));
         auroraCtx.closePath();
         auroraCtx.fillStyle = grd;
         auroraCtx.fill();
       });
     }
   
     /* Fireworks */
     function launchFirework(x, y) {
       const particles = [];
       const count = STATE.isMobile ? 40 : 70;
       const hue = rand(0, 360);
       for (let i = 0; i < count; i++) {
         const angle = (i / count) * Math.PI * 2 + rand(-0.2, 0.2);
         const speed = rand(3, 9);
         particles.push({
           x, y,
           vx: Math.cos(angle) * speed,
           vy: Math.sin(angle) * speed,
           r: rand(1, 3),
           life: 0,
           maxLife: rand(40, 90),
           hue: hue + rand(-30, 30),
           sat: rand(70, 100),
           lit: rand(50, 80),
           trail: [],
         });
       }
       fireworks.push(particles);
     }
   
     function drawFireworks() {
       if (!fireworkCtx) return;
       fireworkCtx.globalCompositeOperation = 'source-over';
       /* Fade previous frame */
       fireworkCtx.globalAlpha = 0.2;
       fireworkCtx.fillStyle = '#000';
       fireworkCtx.fillRect(0, 0, fireworkCanvas.width, fireworkCanvas.height);
       fireworkCtx.globalAlpha = 1;
       fireworkCtx.globalCompositeOperation = 'lighter';
   
       for (let fw = fireworks.length - 1; fw >= 0; fw--) {
         const particles = fireworks[fw];
         let allDead = true;
   
         for (let i = particles.length - 1; i >= 0; i--) {
           const p = particles[i];
           p.life++;
           p.vy += 0.12; /* gravity */
           p.vx *= 0.97;
           p.vy *= 0.97;
           p.x += p.vx;
           p.y += p.vy;
   
           const progress = p.life / p.maxLife;
           const alpha = 1 - progress;
   
           fireworkCtx.beginPath();
           fireworkCtx.arc(p.x, p.y, p.r * (1 - progress * 0.5), 0, Math.PI * 2);
           fireworkCtx.fillStyle = `hsla(${p.hue}, ${p.sat}%, ${p.lit}%, ${alpha})`;
           fireworkCtx.fill();
   
           /* Sparkle core */
           const grd = fireworkCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
           grd.addColorStop(0, `hsla(${p.hue}, 100%, 90%, ${alpha * 0.6})`);
           grd.addColorStop(1, `hsla(${p.hue}, 80%, 60%, 0)`);
           fireworkCtx.beginPath();
           fireworkCtx.arc(p.x, p.y, p.r * 4, 0, Math.PI * 2);
           fireworkCtx.fillStyle = grd;
           fireworkCtx.fill();
   
           if (p.life < p.maxLife) allDead = false;
         }
   
         if (allDead) fireworks.splice(fw, 1);
       }
   
       fireworkCtx.globalCompositeOperation = 'source-over';
     }
   
     function startFireworks() {
       active = true;
       /* Launch sequence */
       const positions = [
         [0.25, 0.25], [0.75, 0.2], [0.5, 0.15],
         [0.15, 0.35], [0.85, 0.3], [0.4, 0.2],
         [0.6, 0.28], [0.5, 0.1],
       ];
       positions.forEach(([px, py], i) => {
         setTimeout(() => {
           launchFirework(px * fireworkCanvas.width, py * fireworkCanvas.height);
           AudioEngine.playMagicChime([880, 1046, 1318, 1568][i % 4]);
         }, i * 400);
       });
       /* Ongoing */
       const interval = setInterval(() => {
         launchFirework(rand(0.1, 0.9) * fireworkCanvas.width, rand(0.05, 0.4) * fireworkCanvas.height);
       }, 800);
       setTimeout(() => clearInterval(interval), 10000);
     }
   
     window.addEventListener('resize', resize);
   
     return { init, startFireworks };
   })();
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 8 — GOLDEN PARTICLE CANVAS (Page 6)
   ══════════════════════════════════════════════════════════════ */
   const GoldenParticles = (() => {
   
     let canvas, ctx, particles = [];
   
     function init() {
       canvas = $('#golden-particle-canvas');
       if (!canvas) return;
       canvas.width  = window.innerWidth;
       canvas.height = window.innerHeight;
       ctx = canvas.getContext('2d');
       for (let i = 0; i < (STATE.isMobile ? 30 : 60); i++) {
         spawnOne();
       }
       loop();
     }
   
     function spawnOne() {
       particles.push({
         x: rand(0, canvas.width),
         y: rand(0, canvas.height),
         r: rand(1, 4),
         vx: rand(-0.3, 0.3),
         vy: rand(-0.8, -0.2),
         hue: rand(35, 55),
         alpha: rand(0.3, 0.9),
         life: 0,
         maxLife: rand(200, 500),
         pulse: rand(0, Math.PI * 2),
       });
     }
   
     function loop() {
       if (!ctx) return;
       ctx.clearRect(0, 0, canvas.width, canvas.height);
       for (let i = particles.length - 1; i >= 0; i--) {
         const p = particles[i];
         p.life++;
         p.pulse += 0.05;
         p.x += p.vx + Math.sin(p.pulse) * 0.3;
         p.y += p.vy;
         const progress = p.life / p.maxLife;
         const alpha = p.alpha * Math.sin(progress * Math.PI);
         const r = p.r * (0.8 + 0.2 * Math.sin(p.pulse));
   
         const grd = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 5);
         grd.addColorStop(0, `hsla(${p.hue}, 90%, 75%, ${alpha})`);
         grd.addColorStop(0.5, `hsla(${p.hue}, 80%, 60%, ${alpha * 0.3})`);
         grd.addColorStop(1, `hsla(${p.hue}, 70%, 50%, 0)`);
         ctx.beginPath();
         ctx.arc(p.x, p.y, r * 5, 0, Math.PI * 2);
         ctx.fillStyle = grd;
         ctx.fill();
   
         ctx.beginPath();
         ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
         ctx.fillStyle = `hsla(${p.hue}, 90%, 85%, ${alpha})`;
         ctx.fill();
   
         if (p.life >= p.maxLife || p.y < -10) {
           particles.splice(i, 1);
           spawnOne();
         }
       }
       requestAnimationFrame(loop);
     }
   
     return { init };
   })();
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 9 — MOUSE PHYSICS + GYROSCOPE
   ══════════════════════════════════════════════════════════════ */
   const MousePhysics = (() => {
   
     let mx = 0, my = 0;
     let smoothX = 0, smoothY = 0;
     const parallaxLayers = [];
   
     function init() {
       document.addEventListener('mousemove', onMouseMove);
       document.addEventListener('touchmove', onTouchMove, { passive: true });
   
       /* Gyroscope for mobile */
       if (window.DeviceOrientationEvent && STATE.isMobile) {
         window.addEventListener('deviceorientation', onGyro, true);
       }
   
       /* Collect parallax elements */
       $$('[data-parallax]').forEach(el => {
         parallaxLayers.push({
           el,
           depth: parseFloat(el.dataset.parallax) || 0.1,
         });
       });
     }
   
     function onMouseMove(e) {
       STATE.mouseX = e.clientX;
       STATE.mouseY = e.clientY;
       STATE.mouseNX = (e.clientX / window.innerWidth  - 0.5) * 2;
       STATE.mouseNY = (e.clientY / window.innerHeight - 0.5) * 2;
   
       /* Move custom cursor */
       const orb = $('#cursor-orb');
       if (orb) {
         orb.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
       }
     }
   
     function onTouchMove(e) {
       const t = e.touches[0];
       STATE.mouseX = t.clientX;
       STATE.mouseY = t.clientY;
       STATE.mouseNX = (t.clientX / window.innerWidth  - 0.5) * 2;
       STATE.mouseNY = (t.clientY / window.innerHeight - 0.5) * 2;
     }
   
     function onGyro(e) {
       STATE.gyroX = clamp((e.gamma || 0) / 45, -1, 1);
       STATE.gyroY = clamp((e.beta  || 0) / 45 - 0.5, -1, 1);
     }
   
     function getParallaxXY() {
       return {
         x: STATE.isMobile ? STATE.gyroX : STATE.mouseNX,
         y: STATE.isMobile ? STATE.gyroY : STATE.mouseNY,
       };
     }
   
     function updateParallax() {
       const { x, y } = getParallaxXY();
       smoothX = lerp(smoothX, x, 0.06);
       smoothY = lerp(smoothY, y, 0.06);
   
       /* Gate parallax */
       const gate = $('#gate-container');
       if (gate) {
         gate.style.transform = `translate(${smoothX * -15}px, ${smoothY * -10}px)`;
       }
   
       /* Tree parallax (countdown) */
       const tree = $('.countdown-tree-wrap');
       if (tree) {
         tree.style.transform = `translateX(calc(-50% + ${smoothX * 20}px))`;
       }
   
       /* Shaft parallax */
       $$('.shaft').forEach((shaft, i) => {
         const d = (i - 2) * 0.3;
         shaft.style.transform = `rotate(calc(var(--r, -10deg) + ${smoothX * 8 + d * 5}deg)) scaleX(${1 + Math.abs(smoothX) * 0.1})`;
       });
   
       /* Forest layers */
       const forestLayers = $$('.forest-layer');
       forestLayers.forEach((layer, i) => {
         const depth = (i + 1) * 0.15;
         layer.style.transform = `translateX(${smoothX * -depth * 30}px)`;
       });
     }
   
     return { init, updateParallax, getParallaxXY };
   })();
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 10 — COUNTDOWN TIMER
   ══════════════════════════════════════════════════════════════ */
   const CountdownTimer = (() => {
   
     const ids = {
       daysTens:  '#days-tens',
       daysOnes:  '#days-ones',
       hoursTens: '#hours-tens',
       hoursOnes: '#hours-ones',
       minsTens:  '#mins-tens',
       minsOnes:  '#mins-ones',
       secsTens:  '#secs-tens',
       secsOnes:  '#secs-ones',
     };
   
     const prev = {};
   
     function pad(n) {
       return String(n).padStart(2, '0');
     }
   
     function animateDigit(el, val) {
       if (!el) return;
       const top    = el.querySelector('.digit-top');
       const bottom = el.querySelector('.digit-bottom');
       if (!top || !bottom) return;
       top.textContent    = val;
       bottom.textContent = val;
       el.classList.remove('flip');
       void el.offsetWidth; /* Force reflow */
       el.classList.add('flip');
       setTimeout(() => el.classList.remove('flip'), 400);
     }
   
     function update() {
       const now   = new Date();
       const diff  = CONFIG.weddingDate - now;
   
       if (diff <= 0) {
         /* Wedding day! */
         $$('.timer-label').forEach(el => el.textContent = '🎉');
         return;
       }
   
       const days  = Math.floor(diff / (1000 * 60 * 60 * 24));
       const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
       const mins  = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
       const secs  = Math.floor((diff % (1000 * 60)) / 1000);
   
       const ds = pad(days);
       const hs = pad(hours);
       const ms = pad(mins);
       const ss = pad(secs);
   
       function maybeFlip(id, val) {
         const el = $(id);
         if (!el) return;
         if (prev[id] !== val) {
           animateDigit(el, val);
           prev[id] = val;
           /* Magic chime on second change */
           if (id === ids.secsOnes || id === ids.secsTens) {
             ParticleEngine.spawnAt('magic', rand(20, 80) * window.innerWidth / 100, rand(30, 70) * window.innerHeight / 100, 3);
           }
         }
       }
   
       maybeFlip(ids.daysTens,  ds[0]);
       maybeFlip(ids.daysOnes,  ds[1]);
       maybeFlip(ids.hoursTens, hs[0]);
       maybeFlip(ids.hoursOnes, hs[1]);
       maybeFlip(ids.minsTens,  ms[0]);
       maybeFlip(ids.minsOnes,  ms[1]);
       maybeFlip(ids.secsTens,  ss[0]);
       maybeFlip(ids.secsOnes,  ss[1]);
     }
   
     function start() {
       update();
       setInterval(update, 1000);
     }
   
     return { start };
   })();
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 11 — FALLING LEAVES (Matter.js physics)
   ══════════════════════════════════════════════════════════════ */
   const LeafPhysics = (() => {
   
     let engine, world, render;
     const bodies = [];
     const leafEls = [];
     const LEAF_COLORS = ['#2a6018', '#3a7a28', '#4a8a30', '#1a4010', '#5a9a38', '#c8973a', '#f0a030'];
   
     function init(containerId) {
       const container = $(`#${containerId}`);
       if (!container || STATE.reduceMotion) return;
   
       /* Create Matter.js engine (no renderer — we use DOM) */
       engine = Matter.Engine.create({ gravity: { y: 0.15, x: 0 } });
       world  = engine.world;
   
       /* Invisible floor */
       const floor = Matter.Bodies.rectangle(
         window.innerWidth / 2, window.innerHeight + 30, window.innerWidth * 2, 60, { isStatic: true }
       );
       Matter.World.add(world, [floor]);
   
       spawnLeaves(container, 12);
       loopPhysics(container);
     }
   
     function spawnLeaves(container, count) {
       for (let i = 0; i < count; i++) {
         setTimeout(() => {
           const x = rand(0, window.innerWidth);
           const w = rand(8, 16);
           const h = rand(12, 22);
           const color = LEAF_COLORS[randInt(0, LEAF_COLORS.length - 1)];
   
           const body = Matter.Bodies.rectangle(x, -20, w, h, {
             frictionAir: 0.06,
             restitution: 0.3,
             angle: rand(0, Math.PI * 2),
             density: 0.001,
           });
           Matter.Body.setVelocity(body, { x: rand(-1, 1), y: rand(0.5, 2) });
           Matter.Body.setAngularVelocity(body, rand(-0.05, 0.05));
           Matter.World.add(world, body);
   
           /* DOM leaf element */
           const el = document.createElement('div');
           el.className = 'falling-leaf';
           el.style.cssText = `
             background: ${color};
             left: 0; top: 0;
             width: ${w}px; height: ${h}px;
             border-radius: ${rand(50, 80)}% ${rand(10, 30)}%;
             box-shadow: 0 0 4px rgba(160, 255, 160, 0.15);
           `;
           container.appendChild(el);
           bodies.push(body);
           leafEls.push(el);
         }, i * 300);
       }
     }
   
     function loopPhysics(container) {
       Matter.Engine.update(engine, 1000 / 60);
   
       for (let i = bodies.length - 1; i >= 0; i--) {
         const body  = bodies[i];
         const el    = leafEls[i];
         const { x, y } = body.position;
         const angle = body.angle;
   
         if (el) {
           el.style.transform = `translate(${x}px, ${y}px) rotate(${angle}rad) translate(-50%, -50%)`;
           el.style.opacity   = clamp(1 - (y - window.innerHeight * 0.7) / (window.innerHeight * 0.3), 0, 1).toString();
         }
   
         /* Remove if off screen */
         if (y > window.innerHeight + 50) {
           Matter.World.remove(world, body);
           el && el.remove();
           bodies.splice(i, 1);
           leafEls.splice(i, 1);
           /* Respawn */
           if (container.isConnected) {
             spawnLeaves(container, 1);
           }
         }
       }
   
       requestAnimationFrame(() => loopPhysics(container));
     }
   
     return { init };
   })();
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 12 — GATE ANIMATION SEQUENCE
   ══════════════════════════════════════════════════════════════ */
   const GateSequence = (() => {
   
     let played = false;
   
     function playIntroSequence() {
       if (played) return;
       played = true;
   
       const tl = gsap.timeline();
   
       /* 1. Stars fade in from black */
       tl.to('#page-intro', { duration: 0.5, opacity: 1 }, 0);
   
       /* 2. Forest ambience audio begins */
       tl.call(() => {
         if (STATE.audioEnabled) AudioEngine.enable();
       }, [], 0.5);
   
       /* 3. Heartbeat */
       tl.call(() => AudioEngine.createHeartbeat && AudioEngine.createHeartbeat(), [], 1);
   
       /* 4. Fog creeps in */
       tl.from('.fog-layer', {
         opacity: 0, scale: 0.8, duration: 3, stagger: 0.5, ease: 'sine.inOut'
       }, 1);
   
       /* 5. Light shafts appear */
       tl.from('.shaft', {
         scaleY: 0, opacity: 0, duration: 2, stagger: 0.2, ease: 'sine.inOut', transformOrigin: 'top center'
       }, 2);
   
       /* 6. Gate SVG fades + scales in */
       tl.to('#gate-svg', {
         opacity: 1, duration: 2.5, ease: 'cinematic'
       }, 2.5);
       tl.from('#gate-svg', {
         scale: 0.7, y: 100, duration: 3, ease: 'cinematic'
       }, 2.5);
   
       /* 7. Gate glow behind */
       tl.to('#gate-glow-behind', {
         opacity: 1, duration: 2, ease: 'sine.inOut'
       }, 4);
   
       /* 8. Vines creep along the gate (stroke-dashoffset animation) */
       $$('#vine-l1, #vine-r1').forEach(el => {
         const len = el.getTotalLength ? el.getTotalLength() : 500;
         el.style.strokeDasharray  = len;
         el.style.strokeDashoffset = len;
         gsap.to(el, { strokeDashoffset: 0, duration: 3, ease: 'sine.inOut', delay: 3.5 });
       });
   
       /* 9. Vine flowers bloom */
       tl.from('.vine-flower', {
         scale: 0, opacity: 0, duration: 0.6, stagger: 0.15, ease: 'spring'
       }, 4.5);
   
       /* 10. Gate runes glow */
       tl.to('.center-rune-ring, .rune-script, .center-rune-star', {
         opacity: 1, duration: 1.5, stagger: 0.2, ease: 'sine.inOut'
       }, 5.5);
       tl.to('.rune-orb-1, .rune-orb-2, .rune-orb-3', {
         opacity: 1, duration: 1, ease: 'cinematic'
       }, 6);
   
       /* 11. Pillar rune slots light up */
       tl.to('.rune-dot', {
         opacity: 1, scale: 1.5, duration: 0.4, stagger: 0.1, ease: 'spring',
         transformOrigin: 'center center',
       }, 6.5);
   
       /* 12. Magic chimes as runes light */
       tl.call(() => AudioEngine.playMagicChime(880), [], 6);
       tl.call(() => AudioEngine.playMagicChime(1046), [], 6.3);
       tl.call(() => AudioEngine.playMagicChime(1318), [], 6.6);
   
       /* 13. Tagline words appear */
       tl.to('.tagline-word', {
         opacity: 1, y: 0, duration: 0.7, stagger: 0.12, ease: 'cinematic'
       }, 7);
   
       /* 14. ENTER button appears */
       tl.to('#enter-btn', {
         opacity: 1, y: 0, scale: 1, duration: 1, ease: 'spring'
       }, 8.5);
   
       /* 15. Hint text */
       tl.call(() => {
         $('#intro-content')?.classList.add('ready');
       }, [], 9);
   
       /* 16. Pulse rings start */
       tl.call(() => {
         $$('.pulse-ring').forEach(r => r.style.opacity = '');
       }, [], 9.5);
   
       /* 17. Butterflies appear */
       ButterflySystem.initAll();
     }
   
     function openGate() {
       AudioEngine.playGateOpen();
       ParticleEngine.spawnAt('magic', window.innerWidth / 2, window.innerHeight / 2, 40);
       ParticleEngine.spawnAt('dust',  window.innerWidth / 2, window.innerHeight / 2, 30);
   
       const tl = gsap.timeline({
         onComplete: () => {
           /* Transition to page forest */
           transitionToPage(1);
         }
       });
   
       /* Gate doors open (3D CSS) */
       tl.to('#gate-container', { duration: 0.1 }, 0);
       tl.call(() => {
         $('#gate-container').classList.add('gate-opening');
       }, [], 0);
   
       /* Light burst */
       tl.to('#gate-light-burst', {
         opacity: 1, scale: 1.5, duration: 0.6, ease: 'sine.in'
       }, 0.2);
       tl.to('#gate-light-burst', {
         opacity: 0, duration: 1.5, ease: 'sine.out'
       }, 0.8);
   
       /* Lens flare on overlay canvas */
       LensFlare.play(window.innerWidth / 2, window.innerHeight / 2);
   
       /* Gate blooms and light explodes */
       tl.to('#gate-svg', {
         filter: 'drop-shadow(0 0 80px rgba(240,208,96,1)) brightness(2)',
         duration: 0.4, ease: 'sine.in'
       }, 0.1);
   
       /* Camera push forward */
       tl.to('.page-intro', {
         scale: 1.15, duration: 2.5, ease: 'cinematic'
       }, 0.3);
   
       /* White flash transition */
       tl.to('#page-transition-overlay', {
         opacity: 1, duration: 0.8, ease: 'sine.in'
       }, 1.8);
   
       /* Leaves burst */
       for (let i = 0; i < 20; i++) {
         setTimeout(() => ParticleEngine.spawnAt('leaf', rand(0, window.innerWidth), -10, 2), i * 80);
         setTimeout(() => ParticleEngine.spawnAt('petal', rand(0, window.innerWidth), -10, 2), i * 60 + 100);
       }
     }
   
     return { playIntroSequence, openGate };
   })();
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 13 — LENS FLARE (canvas 2D — overlay canvas)
   ══════════════════════════════════════════════════════════════ */
   const LensFlare = (() => {
   
     let canvas, ctx;
   
     function init() {
       canvas = $('#overlay-canvas');
       if (!canvas) return;
       canvas.width  = window.innerWidth;
       canvas.height = window.innerHeight;
       ctx = canvas.getContext('2d');
     }
   
     function play(cx, cy) {
       if (!ctx || !canvas) return;
       let progress = 0;
       const dur = 80;
   
       const flares = [
         { dx: 0,    dy: 0,    r: 120, alpha: 0.9, hue: 50 },
         { dx: 60,   dy: 20,   r: 50,  alpha: 0.4, hue: 40 },
         { dx: -80,  dy: -30,  r: 30,  alpha: 0.3, hue: 200 },
         { dx: 140,  dy: 50,   r: 20,  alpha: 0.25, hue: 60 },
         { dx: -160, dy: -60,  r: 15,  alpha: 0.2, hue: 180 },
         { dx: 200,  dy: 80,   r: 60,  alpha: 0.15, hue: 50 },
       ];
   
       function draw() {
         ctx.clearRect(0, 0, canvas.width, canvas.height);
         progress++;
         const p = progress / dur;
         const ease = Math.sin(p * Math.PI);
   
         flares.forEach(f => {
           const x = cx + f.dx * p;
           const y = cy + f.dy * p;
           const r = f.r * ease;
           const grd = ctx.createRadialGradient(x, y, 0, x, y, r);
           grd.addColorStop(0, `hsla(${f.hue}, 80%, 90%, ${f.alpha * ease})`);
           grd.addColorStop(0.4, `hsla(${f.hue}, 70%, 75%, ${f.alpha * ease * 0.5})`);
           grd.addColorStop(1, `hsla(${f.hue}, 60%, 60%, 0)`);
           ctx.beginPath();
           ctx.arc(x, y, r, 0, Math.PI * 2);
           ctx.fillStyle = grd;
           ctx.fill();
         });
   
         /* Streaks */
         for (let i = 0; i < 8; i++) {
           const angle = (i / 8) * Math.PI * 2;
           const len = 200 * ease;
           ctx.save();
           ctx.translate(cx, cy);
           ctx.rotate(angle);
           const g = ctx.createLinearGradient(0, 0, len, 0);
           g.addColorStop(0, `rgba(255, 240, 200, ${0.3 * ease})`);
           g.addColorStop(1, `rgba(255, 240, 200, 0)`);
           ctx.fillStyle = g;
           ctx.fillRect(0, -1, len, 2);
           ctx.restore();
         }
   
         if (progress < dur) requestAnimationFrame(draw);
         else ctx.clearRect(0, 0, canvas.width, canvas.height);
       }
   
       draw();
     }
   
     window.addEventListener('resize', () => {
       if (canvas) {
         canvas.width  = window.innerWidth;
         canvas.height = window.innerHeight;
       }
     });
   
     return { init, play };
   })();
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 14 — PAGE NAVIGATION + TRANSITIONS
   ══════════════════════════════════════════════════════════════ */
   function transitionToPage(pageIndex) {
     const pages = $$('.page');
     const target = pages[pageIndex];
     if (!target) return;
   
     STATE.currentPage = pageIndex;
   
     /* Update nav dots */
     $$('.nav-dot').forEach((dot, i) => {
       dot.classList.toggle('active', i === pageIndex);
     });
   
     /* Lenis scroll to target */
     if (STATE.lenis) {
       STATE.lenis.scrollTo(target, {
         duration: 2,
         easing: t => 1 - Math.pow(1 - t, 4),
         offset: 0,
       });
     } else {
       target.scrollIntoView({ behavior: 'smooth' });
     }
   
     /* Particle burst on transition */
     ParticleEngine.spawnAt('magic', window.innerWidth / 2, window.innerHeight / 2, 12);
     AudioEngine.playFairyChord();
   
     /* Fade out transition overlay */
     setTimeout(() => {
       gsap.to('#page-transition-overlay', { opacity: 0, duration: 1, ease: 'sine.out' });
     }, 500);
   
     /* Trigger page-specific animations */
     onPageEnter(pageIndex);
   }
   
   function onPageEnter(index) {
     switch (index) {
       case 0: /* Intro — already handled */ break;
       case 1: animateForest();    break;
       case 2: animateCountdown(); break;
       case 3: animateVerse();     break;
       case 4: animateStory();     break;
       case 5: animateDetails();   break;
       case 6: animateFinale();    break;
     }
   }
   
   /* ══════════════════════════════════════════════════════════════
      PAGE ANIMATION FUNCTIONS
   ══════════════════════════════════════════════════════════════ */
   
   function animateForest() {
     gsap.to('#forest-title', {
       opacity: 1, y: 0, duration: 1.5, ease: 'cinematic', delay: 0.3
     });
     gsap.to('#forest-subtitle', {
       opacity: 1, y: 0, duration: 1.2, ease: 'cinematic', delay: 0.8
     });
     /* Spawn lots of fireflies and petals */
     for (let i = 0; i < 20; i++) {
       setTimeout(() => ParticleEngine.spawn('firefly', 2), i * 100);
       setTimeout(() => ParticleEngine.spawn('petal', 1), i * 150);
     }
     /* Animate flowers into view */
     gsap.from('.magic-flower', {
       y: 40, opacity: 0, scale: 0.6, duration: 1, stagger: 0.1, ease: 'spring', delay: 0.5
     });
     AudioEngine.playFairyChord();
   }
   
   function animateCountdown() {
     /* Tree grows up */
     gsap.to('.countdown-tree-wrap', {
       opacity: 1, y: 0, duration: 2, ease: 'cinematic'
     });
     gsap.from('.countdown-tree-wrap', {
       y: 80, duration: 2, ease: 'cinematic'
     });
     /* Content fades in */
     gsap.to('#countdown-content', {
       opacity: 1, y: 0, duration: 1.5, ease: 'cinematic', delay: 0.8
     });
     gsap.from('#countdown-content', {
       y: 40, duration: 1.5, ease: 'cinematic', delay: 0.8
     });
     /* Timer units bounce in */
     gsap.from('.timer-unit', {
       scale: 0.5, opacity: 0, duration: 0.8, stagger: 0.15, ease: 'spring', delay: 1.2
     });
     /* Start timer */
     CountdownTimer.start();
     /* Physics leaves */
     LeafPhysics.init('falling-leaves-countdown');
     /* Magic chimes */
     [523, 659, 784].forEach((f, i) => setTimeout(() => AudioEngine.playMagicChime(f), i * 200 + 1000));
   }
   
   function animateVerse() {
     /* Sun brightens */
     gsap.from('.sun-core', { scale: 0, opacity: 0, duration: 2, ease: 'cinematic' });
     gsap.from('.sun-halo', { scale: 0, opacity: 0, duration: 2.5, ease: 'cinematic', delay: 0.3 });
   
     /* Bismillah fades in */
     gsap.to('#bismillah', {
       opacity: 1, y: 0, duration: 1.5, ease: 'cinematic', delay: 0.5
     });
     gsap.from('#bismillah', { y: 30, duration: 1.5, ease: 'cinematic', delay: 0.5 });
   
     /* Arabic verse — letter by letter (word by word) */
     gsap.to('#arabic-verse', {
       opacity: 1, y: 0, duration: 2, ease: 'cinematic', delay: 1.5
     });
     gsap.from('#arabic-verse', { y: 30, duration: 2, ease: 'cinematic', delay: 1.5 });
   
     /* Translation */
     gsap.to('#verse-translation', {
       opacity: 1, y: 0, duration: 1.5, ease: 'cinematic', delay: 3
     });
     gsap.from('#verse-translation', { y: 20, duration: 1.5, ease: 'cinematic', delay: 3 });
   
     /* Emotional music swell */
     setTimeout(() => AudioEngine.playClimax(), 500);
   
     /* Golden particles bloom */
     for (let i = 0; i < 30; i++) {
       setTimeout(() => ParticleEngine.spawn('magic', 3), i * 100);
     }
   }
   
   function animateStory() {
     gsap.to('#storybook-header', {
       opacity: 1, duration: 1.5, ease: 'cinematic'
     });
   
     /* Chapters animate in on scroll */
     $$('.chapter-frame').forEach((frame, i) => {
       ScrollTrigger.create({
         trigger: frame.closest('.story-chapter'),
         start: 'top 70%',
         onEnter: () => {
           gsap.to(frame, {
             opacity: 1, y: 0, duration: 1.2, ease: 'cinematic', delay: 0.1
           });
           /* Spawn leaves per chapter */
           ParticleEngine.spawn('leaf', 5);
           ParticleEngine.spawn('petal', 5);
           AudioEngine.playMagicChime([523, 659, 784, 880][i] || 523);
         },
         once: true,
       });
     });
   }
   
   function animateDetails() {
     gsap.to('#details-title', {
       opacity: 1, y: 0, duration: 1.5, ease: 'cinematic', delay: 0.2
     });
     gsap.to('#details-subtitle', {
       opacity: 1, duration: 1.2, ease: 'cinematic', delay: 0.6
     });
     /* Cards stagger in */
     gsap.to('.detail-card', {
       opacity: 1, y: 0, duration: 1, stagger: 0.15, ease: 'spring', delay: 0.8
     });
     /* Compass */
     gsap.to('#compass-wrap', {
       opacity: 1, duration: 1, ease: 'cinematic', delay: 1.5
     });
     /* Golden particles */
     GoldenParticles.init();
     /* Chimes */
     setTimeout(() => AudioEngine.playFairyChord(), 800);
   }
   
   function animateFinale() {
     /* Stars + aurora appear */
     NightSkySystem.startFireworks();
   
     /* Finale tree blooms */
     const tl = gsap.timeline({ delay: 0.5 });
   
     tl.to('.finale-blossoms', { opacity: 1, duration: 3, ease: 'sine.inOut' })
       .to('.finale-blossom-flowers', { opacity: 1, duration: 2, ease: 'sine.inOut' }, '-=1');
   
     /* Name chars stagger in */
     tl.to('#finale-name-bride .name-char', {
       opacity: 1, y: 0, rotate: 0, duration: 0.8, stagger: 0.1, ease: 'spring'
     }, 1);
     tl.to('#finale-ampersand', {
       opacity: 1, scale: 1, duration: 1, ease: 'spring'
     }, 1.8);
     tl.to('#finale-name-groom .name-char', {
       opacity: 1, y: 0, rotate: 0, duration: 0.8, stagger: 0.1, ease: 'spring'
     }, 2.2);
   
     /* Divider */
     tl.to('#finale-divider', {
       opacity: 1, duration: 1, ease: 'sine.inOut'
     }, 3);
   
     /* Message */
     tl.to('#finale-message', {
       opacity: 1, y: 0, duration: 1.2, ease: 'cinematic'
     }, 3.5);
     tl.to('#finale-date', {
       opacity: 1, duration: 1, ease: 'cinematic'
     }, 4.2);
     tl.to('#finale-butterflies', {
       opacity: 1, duration: 1, ease: 'cinematic'
     }, 4.8);
     tl.to('#finale-actions', {
       opacity: 1, y: 0, duration: 1, ease: 'spring'
     }, 5.5);
   
     /* Aurora appears */
     tl.call(() => {
       const aurora = $('#aurora-canvas');
       if (aurora) aurora.classList.add('visible');
     }, [], 2);
   
     /* Music climax */
     tl.call(() => AudioEngine.playClimax(), [], 0);
   
     /* Blossom particles */
     for (let i = 0; i < 50; i++) {
       setTimeout(() => ParticleEngine.spawn('blossom', 2), i * 200);
       setTimeout(() => ParticleEngine.spawn('magic', 3), i * 150);
     }
   
     /* Fireflies */
     FireflySystem.loopAll && setInterval(FireflySystem.loopAll, 30);
   }
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 15 — SCROLL ORCHESTRATOR (Lenis + ScrollTrigger)
   ══════════════════════════════════════════════════════════════ */
   function initScrollSystem() {
   
     /* Lenis smooth scroll */
     const lenis = new Lenis({
       duration: 1.6,
       easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
       smoothWheel: true,
       wheelMultiplier: 0.8,
       touchMultiplier: 1.5,
     });
   
     STATE.lenis = lenis;
   
     /* Lenis + GSAP RAF */
     lenis.on('scroll', ScrollTrigger.update);
     gsap.ticker.add(time => lenis.raf(time * 1000));
     gsap.ticker.lagSmoothing(0);
   
     /* ScrollTrigger per page */
     $$('.page').forEach((page, i) => {
       ScrollTrigger.create({
         trigger: page,
         start: 'top 50%',
         end: 'bottom 50%',
         onEnter: () => {
           STATE.currentPage = i;
           updateNavDots(i);
           if (i > 0) onPageEnter(i);
         },
         onEnterBack: () => {
           STATE.currentPage = i;
           updateNavDots(i);
         },
       });
     });
   
     /* Nav dots click */
     $$('.nav-dot').forEach((dot, i) => {
       dot.addEventListener('click', () => transitionToPage(i));
     });
   }
   
   function updateNavDots(index) {
     $$('.nav-dot').forEach((dot, i) => {
       dot.classList.toggle('active', i === index);
     });
   }
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 16 — INTERACTIVE ELEMENTS
   ══════════════════════════════════════════════════════════════ */
   function initInteractions() {
   
     /* ── Enter Button ── */
     const enterBtn = $('#enter-btn');
     if (enterBtn) {
       enterBtn.addEventListener('click', () => {
         if (!STATE.audioEnabled) AudioEngine.enable();
         STATE.entered = true;
         document.body.classList.remove('no-scroll');
         document.body.classList.add('loaded');
         $('#scroll-indicator')?.classList.add('visible');
         GateSequence.openGate();
         /* Show nav and audio toggle */
         gsap.to('#page-nav', { opacity: 1, duration: 1, delay: 2.5 });
         $('#page-nav')?.classList.add('visible');
         gsap.to('#audio-toggle', { opacity: 1, y: 0, duration: 0.8, delay: 2 });
         $('#audio-toggle')?.classList.add('visible');
       });
   
       /* Particle burst on hover */
       enterBtn.addEventListener('mouseenter', () => {
         AudioEngine.playMagicChime(1318);
         ParticleEngine.spawnAt('magic', enterBtn.getBoundingClientRect().left + enterBtn.offsetWidth / 2,
                                          enterBtn.getBoundingClientRect().top  + enterBtn.offsetHeight / 2, 8);
       });
     }
   
     /* ── Audio Toggle ── */
     const audioToggle = $('#audio-toggle');
     if (audioToggle) {
       audioToggle.addEventListener('click', () => {
         if (STATE.audioEnabled) {
           AudioEngine.disable();
           audioToggle.classList.add('muted');
         } else {
           AudioEngine.enable();
           audioToggle.classList.remove('muted');
         }
       });
     }
   
     /* ── Magic Flowers ── */
     $$('.magic-flower').forEach(flower => {
       flower.addEventListener('mouseenter', () => {
         AudioEngine.playMagicChime([523, 659, 784, 880, 1046][parseInt(flower.dataset.index || 0) % 5]);
         gsap.to(flower.querySelector('.flower-center'), {
           scale: 1.5, duration: 0.3, ease: 'spring',
         });
         /* Ripple */
         const ripple = document.createElement('div');
         ripple.className = 'flower-ripple';
         ripple.style.cssText = `
           position: absolute; top: 50%; left: 50%;
           width: 40px; height: 40px;
           transform: translate(-50%, -50%);
         `;
         flower.appendChild(ripple);
         setTimeout(() => ripple.remove(), 600);
         /* Petals animate */
         gsap.to(flower.querySelectorAll('.flower-petal'), {
           scale: 1.3, duration: 0.4, stagger: 0.05, ease: 'spring'
         });
         ParticleEngine.spawnAt('magic',
           flower.getBoundingClientRect().left + flower.offsetWidth / 2,
           flower.getBoundingClientRect().top, 8
         );
       });
       flower.addEventListener('mouseleave', () => {
         gsap.to(flower.querySelector('.flower-center'), { scale: 1, duration: 0.3 });
         gsap.to(flower.querySelectorAll('.flower-petal'), { scale: 1, duration: 0.3, stagger: 0.03 });
       });
       /* Touch events */
       flower.addEventListener('touchstart', (e) => {
         e.preventDefault();
         flower.dispatchEvent(new Event('mouseenter'));
       }, { passive: false });
     });
   
     /* ── RSVP Buttons ── */
     const rsvpModal  = $('#rsvp-modal');
     const rsvpClose  = $('#rsvp-modal-close');
     const rsvpForm   = $('#rsvp-form');
     const btnRsvp    = $('#btn-rsvp');
     const finaleRsvp = $('#finale-save-btn');
   
     function openRsvp() {
       if (!rsvpModal) return;
       rsvpModal.removeAttribute('hidden');
       AudioEngine.playMagicChime(880);
       gsap.from('.rsvp-modal-inner', { scale: 0.85, opacity: 0, duration: 0.5, ease: 'spring' });
       document.body.style.overflow = 'hidden';
     }
   
     function closeRsvp() {
       if (!rsvpModal) return;
       gsap.to('.rsvp-modal-inner', {
         scale: 0.9, opacity: 0, duration: 0.3, ease: 'sine.in',
         onComplete: () => {
           rsvpModal.setAttribute('hidden', '');
           document.body.style.overflow = '';
         }
       });
     }
   
     btnRsvp?.addEventListener('click', openRsvp);
     finaleRsvp?.addEventListener('click', openRsvp);
     rsvpClose?.addEventListener('click', closeRsvp);
     $('#rsvp-modal-backdrop')?.addEventListener('click', closeRsvp);
   
     /* Close on Escape */
     document.addEventListener('keydown', e => {
       if (e.key === 'Escape' && rsvpModal && !rsvpModal.hasAttribute('hidden')) closeRsvp();
     });
   
     /* Form submit */
     rsvpForm?.addEventListener('submit', e => {
       e.preventDefault();
       const submit = $('#rsvp-submit');
       submit.textContent = 'Sending…';
       setTimeout(() => {
         rsvpForm.setAttribute('hidden', '');
         $('#rsvp-success')?.removeAttribute('hidden');
         AudioEngine.playClimax();
         ParticleEngine.spawn('magic', 20);
         ParticleEngine.spawn('blossom', 10);
       }, 1200);
     });
   
     /* ── Map button ripple ── */
     $('#btn-map')?.addEventListener('click', () => {
       AudioEngine.playMagicChime(659);
     });
   
     /* ── Share button ── */
     $('#finale-share-btn')?.addEventListener('click', () => {
       if (navigator.share) {
         navigator.share({
           title: `${CONFIG.brideName} & ${CONFIG.groomName} — Wedding Invitation`,
           text:  'You are cordially invited to witness a magical celebration of love.',
           url:   window.location.href,
         }).catch(() => {});
       } else {
         navigator.clipboard?.writeText(window.location.href);
         AudioEngine.playMagicChime(1046);
       }
     });
   
     /* ── Detail cards interactive ── */
     $$('.detail-card').forEach(card => {
       card.addEventListener('mouseenter', () => {
         AudioEngine.playMagicChime(784);
         ParticleEngine.spawnAt('magic',
           card.getBoundingClientRect().left + card.offsetWidth / 2,
           card.getBoundingClientRect().top  + card.offsetHeight / 2,
           6
         );
       });
     });
   
     /* ── Keyboard navigation ── */
     document.addEventListener('keydown', e => {
       const pages = $$('.page');
       if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
         const next = Math.min(STATE.currentPage + 1, pages.length - 1);
         transitionToPage(next);
       }
       if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
         const prev = Math.max(STATE.currentPage - 1, 0);
         transitionToPage(prev);
       }
     });
   
     /* ── Water surface click ripple ── */
     const waterSurface = $('.water-surface');
     if (waterSurface) {
       waterSurface.addEventListener('click', e => {
         const rect = waterSurface.getBoundingClientRect();
         WaterSystem.addRipple(e.clientX - rect.left, e.clientY - rect.top);
       });
     }
   }
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 17 — MAIN ANIMATION LOOP
   ══════════════════════════════════════════════════════════════ */
   let lastTime = 0;
   function mainLoop(timestamp) {
     const dt = timestamp - lastTime;
     lastTime = timestamp;
   
     /* Butterfly loop */
     ButterflySystem.loopAll(STATE.mouseX, STATE.mouseY);
   
     /* Firefly loop */
     FireflySystem.loopAll();
   
     /* Mouse parallax */
     MousePhysics.updateParallax();
   
     requestAnimationFrame(mainLoop);
   }
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 18 — WebGL CHECK + THREE.JS FOREST SCENE
   ══════════════════════════════════════════════════════════════ */
   const ThreeForest = (() => {
   
     let renderer, scene, camera, composer;
     let particles3D, trees = [];
     let time = 0;
   
     function checkWebGL() {
       try {
         const canvas = document.createElement('canvas');
         const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
         STATE.hasWebGL = !!gl;
       } catch (e) {
         STATE.hasWebGL = false;
       }
     }
   
     function initScene(containerId) {
       checkWebGL();
       if (!STATE.hasWebGL || typeof THREE === 'undefined') return;
   
       const container = $(`#${containerId}`);
       if (!container) return;
   
       /* Renderer */
       renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
       renderer.setSize(window.innerWidth, window.innerHeight);
       renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
       renderer.setClearColor(0x000000, 0);
       container.appendChild(renderer.domElement);
   
       /* Scene + Camera */
       scene  = new THREE.Scene();
       camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
       camera.position.set(0, 1, 8);
   
       /* Fog */
       scene.fog = new THREE.FogExp2(0x0a1a0d, 0.08);
   
       /* Lighting */
       const ambient = new THREE.AmbientLight(0x152a10, 0.8);
       scene.add(ambient);
       const sun = new THREE.DirectionalLight(0xf0d060, 1.2);
       sun.position.set(5, 10, 5);
       scene.add(sun);
       const fill = new THREE.PointLight(0xa0ffd0, 0.5, 20);
       fill.position.set(-3, 3, 2);
       scene.add(fill);
       const rim = new THREE.PointLight(0x5fd8f0, 0.3, 15);
       rim.position.set(3, 5, -2);
       scene.add(rim);
   
       /* Ground plane */
       const groundGeo = new THREE.PlaneGeometry(100, 100, 10, 10);
       const groundMat = new THREE.MeshLambertMaterial({ color: 0x0a1f0a });
       const ground = new THREE.Mesh(groundGeo, groundMat);
       ground.rotation.x = -Math.PI / 2;
       ground.position.y = -1;
       scene.add(ground);
   
       /* Tree instances */
       createTrees();
   
       /* Particle cloud */
       create3DParticles();
   
       /* Window resize */
       window.addEventListener('resize', () => {
         camera.aspect = window.innerWidth / window.innerHeight;
         camera.updateProjectionMatrix();
         renderer.setSize(window.innerWidth, window.innerHeight);
       });
   
       animate3D();
     }
   
     function createTree(x, z, h = 4, spread = 2) {
       const group = new THREE.Group();
   
       /* Trunk */
       const trunkGeo = new THREE.CylinderGeometry(0.1, 0.2, h, 8);
       const trunkMat = new THREE.MeshLambertMaterial({ color: 0x3a1f0a });
       const trunk = new THREE.Mesh(trunkGeo, trunkMat);
       trunk.position.y = h / 2;
       group.add(trunk);
   
       /* Canopy layers */
       for (let i = 0; i < 3; i++) {
         const r = spread * (1 - i * 0.25);
         const canopyGeo = new THREE.ConeGeometry(r, h * 0.5, 8);
         const hue = 0.28 + rand(-0.05, 0.05);
         const canopyMat = new THREE.MeshLambertMaterial({
           color: new THREE.Color().setHSL(hue, 0.6, 0.15 + i * 0.05)
         });
         const canopy = new THREE.Mesh(canopyGeo, canopyMat);
         canopy.position.y = h * 0.6 + i * (h * 0.3);
         group.add(canopy);
       }
   
       group.position.set(x, -1, z);
       group.userData.swaySpeed = rand(0.3, 0.8);
       group.userData.swayAmt   = rand(0.01, 0.03);
       scene.add(group);
       trees.push(group);
     }
   
     function createTrees() {
       /* Forest arrangement */
       const positions = [
         [-6, -3, 4, 2.5], [-4, -4, 5, 3],  [-2, -5, 3.5, 2],
         [2, -5, 4, 2.5],  [4, -4, 5, 3],   [6, -3, 4, 2.5],
         [-8, -2, 6, 3.5], [8, -2, 6, 3.5], [0, -6, 3, 2],
         [-5, -1, 5, 3],   [5, -1, 5, 3],   [-3, -3, 4, 2.5],
         [3, -3, 4, 2.5],  [-7, -4, 5, 3],  [7, -4, 5, 3],
       ];
       positions.forEach(([x, z, h, s]) => createTree(x, z, h, s));
     }
   
     function create3DParticles() {
       const count = STATE.isMobile ? 400 : 800;
       const geo = new THREE.BufferGeometry();
       const pos = new Float32Array(count * 3);
       const col = new Float32Array(count * 3);
   
       for (let i = 0; i < count; i++) {
         pos[i * 3]     = rand(-10, 10);
         pos[i * 3 + 1] = rand(-1, 8);
         pos[i * 3 + 2] = rand(-8, 2);
         const hue = rand(0.08, 0.18);
         const c = new THREE.Color().setHSL(hue, 0.9, 0.6);
         col[i * 3]     = c.r;
         col[i * 3 + 1] = c.g;
         col[i * 3 + 2] = c.b;
       }
   
       geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
       geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
   
       const mat = new THREE.PointsMaterial({
         size: 0.06,
         vertexColors: true,
         transparent: true,
         opacity: 0.8,
         sizeAttenuation: true,
       });
   
       particles3D = new THREE.Points(geo, mat);
       scene.add(particles3D);
     }
   
     function animate3D() {
       if (!renderer) return;
       requestAnimationFrame(animate3D);
       time += 0.005;
   
       /* Sway trees */
       trees.forEach(tree => {
         tree.rotation.z = Math.sin(time * tree.userData.swaySpeed) * tree.userData.swayAmt;
         tree.rotation.x = Math.sin(time * tree.userData.swaySpeed * 0.7) * tree.userData.swayAmt * 0.5;
       });
   
       /* Float particles */
       if (particles3D) {
         particles3D.rotation.y  = time * 0.03;
         const positions = particles3D.geometry.attributes.position.array;
         for (let i = 0; i < positions.length; i += 3) {
           positions[i + 1] += Math.sin(time + i) * 0.0005;
         }
         particles3D.geometry.attributes.position.needsUpdate = true;
       }
   
       /* Camera sway based on mouse */
       camera.position.x = lerp(camera.position.x, STATE.mouseNX * 1.5, 0.02);
       camera.position.y = lerp(camera.position.y, 1 + STATE.mouseNY * 0.8, 0.02);
       camera.lookAt(0, 2, 0);
   
       renderer.render(scene, camera);
     }
   
     return { initScene };
   })();
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 19 — LOADING MESSAGES ROTATION
   ══════════════════════════════════════════════════════════════ */
   function rotateLoadingMessages() {
     const el = $('#loading-text');
     if (!el) return;
     const msgs = [
       'Weaving the magic…',
       'Growing the ancient trees…',
       'Carving golden runes…',
       'Summoning the fireflies…',
       'Polishing each moonbeam…',
       'Breathing life into the forest…',
       'Almost ready for your journey…',
     ];
     let idx = 0;
     setInterval(() => {
       idx = (idx + 1) % msgs.length;
       gsap.to(el, {
         opacity: 0, y: -10, duration: 0.3, ease: 'sine.in',
         onComplete: () => {
           el.textContent = msgs[idx];
           gsap.to(el, { opacity: 1, y: 0, duration: 0.3, ease: 'sine.out' });
         }
       });
     }, 1200);
   }
   
   /* ══════════════════════════════════════════════════════════════
      MODULE 20 — RESIZE HANDLER
   ══════════════════════════════════════════════════════════════ */
   function initResizeHandler() {
     let resizeTimeout;
     window.addEventListener('resize', () => {
       clearTimeout(resizeTimeout);
       resizeTimeout = setTimeout(() => {
         ScrollTrigger.refresh();
       }, 200);
     });
   }
   
   /* ══════════════════════════════════════════════════════════════
      BOOT SEQUENCE
   ══════════════════════════════════════════════════════════════ */
   document.addEventListener('DOMContentLoaded', () => {
   
     /* Init modules that need DOM */
     ParticleEngine.init();
     FireflySystem.initAll();
     WaterSystem.init();
     NightSkySystem.init();
     LensFlare.init();
     MousePhysics.init();
     initResizeHandler();
     rotateLoadingMessages();
   
     /* First interaction — init audio */
     const firstInteraction = () => {
       AudioEngine.init();
       document.removeEventListener('click', firstInteraction);
       document.removeEventListener('touchstart', firstInteraction);
     };
     document.addEventListener('click', firstInteraction);
     document.addEventListener('touchstart', firstInteraction, { passive: true });
   
     /* Loading sequence */
     Loader.start(() => {
       /* Initialise Three.js after load */
       ThreeForest.initScene('scene-intro');
   
       /* Scroll system */
       initScrollSystem();
   
       /* Interactions */
       initInteractions();
   
       /* Begin intro sequence */
       GateSequence.playIntroSequence();
   
       /* Main loop */
       requestAnimationFrame(mainLoop);
   
       /* Init butterfly canvases (needs DOM to be visible) */
       setTimeout(() => ButterflySystem.initAll(), 500);
     });
   
     /* Preload Three.js scenes for other pages lazily */
     setTimeout(() => {
       ThreeForest.initScene('scene-forest');
     }, 5000);
   
   });
   
   /* ══════════════════════════════════════════════════════════════
      SERVICE WORKER (cache for offline) — optional
   ══════════════════════════════════════════════════════════════ */
   if ('serviceWorker' in navigator) {
     window.addEventListener('load', () => {
       /* Register SW only if sw.js exists */
       navigator.serviceWorker.register('./sw.js').catch(() => {});
     });
   }
   