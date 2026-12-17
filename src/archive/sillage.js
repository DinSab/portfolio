import { summer } from './season';
import { optics, smooth, engrave } from './perfume';
import { valid, askSillage } from './curator';
import { maxHistory, maxQuestion } from './chat-contract';
import { readLevel, durable, refill } from './level';
import { traceReply } from './sillage-trace';

export function mountSillage(archive) {
  const doc = document,
    body = doc.body;
  const $ = (id) => doc.getElementById(id);
  const access = $('access'),
    sig = $('signature'),
    salon = $('salon'),
    folio = $('folio'),
    hero = $('hero'),
    chat = $('dialogue'),
    history = $('history'),
    greet = $('greeting'),
    ask = $('ask'),
    input = $('query'),
    dismiss = $('dismiss');
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12H21M14 5L21 12 14 19"/></svg>';
  const pct = (n) => Math.round(n * 100) + '%';
  let ready = false,
    relief,
    fx,
    layer,
    raf = 0,
    hover = 0,
    last = 0,
    clock = 0,
    rendered = 0;
  let mode = 'idle',
    start = 0,
    initial = 1,
    next,
    changed = true,
    mini,
    opened = 0,
    level = 1;
  let pending, previous, replyEnglish;
  let finishTrace;
  function revealReply() {
    finishTrace?.();
  }
  chat.addEventListener('pointerdown', revealReply);
  chat.addEventListener('wheel', revealReply, { passive: true });
  salon.addEventListener('keydown', revealReply);
  addEventListener('resize', revealReply);
  const recent = [];
  const updateLevel = () => {
    level = readLevel();
    const suffix = durable() ? '' : ' · session';
    $('remaining').textContent = pct(level) + suffix;
    sig.setAttribute(
      'aria-label',
      (archive.en ? 'Open Sillage AI. Fragrance level ' : 'Sillage AI öffnen. Füllstand ') +
        pct(level) +
        suffix,
    );
    $('invite').textContent = archive.en ? 'Ask Sillage' : 'Frag Sillage';
    sig.title = (archive.en ? 'Ask Sillage AI' : 'Frag Sillage AI') + ' · ' + pct(level) + suffix;
    $('topUp').textContent = archive.en ? 'Refill' : 'Nachfüllen';
    $('topUp').hidden = level > 0;
    dirty();
  };
  function refresh() {
    if (!ready) return;
    const ok =
      ['idle', 'index', 'detail'].includes(body.dataset.state || '') &&
      !body.classList.contains('tour') &&
      !$('panel').open;
    if (ok && !layer && body.dataset.state !== 'idle') createLayer();
    access.hidden = !ok;
    if (!salon.open && layer) layer.hidden = !ok;
    if (ok) updateLevel();
  }
  function dirty() {
    changed = true;
    rendered = 0;
    schedule();
  }
  function schedule() {
    if (!raf && ready && layer && !doc.hidden) raf = requestAnimationFrame(frame);
  }
  function dimensions() {
    mini = $('vial').getBoundingClientRect();
    if (salon.open) {
      if (!salon.classList.contains('refilling')) {
        engrave($('etch'));
        fx?.layout(
          folio.getBoundingClientRect(),
          $('mast').getBoundingClientRect(),
          ask.getBoundingClientRect(),
        );
      }
    }
    changed = false;
  }
  function fallback() {
    fx = null;
    layer?.remove();
    layer = doc.createElement('div');
    layer.id = 'stillLife';
    layer.setAttribute('aria-hidden', 'true');
    (salon.open ? salon : body).append(layer);
    dirty();
  }
  function draw(rect, focus, pump, level, age, leaving = false, alpha = 1) {
    if (!rect || !rect.width || alpha <= 0.001) {
      layer.hidden = true;
      return;
    }
    if (!fx) {
      layer.hidden = false;
      layer.style.cssText =
        'left:' +
        rect.left +
        'px;top:' +
        rect.top +
        'px;width:' +
        rect.width +
        'px;height:' +
        rect.height +
        'px;opacity:' +
        alpha +
        ';background-image:url(' +
        (summer.value ? '/archive/summer.webp' : '/archive/poster.webp') +
        ');background-size:auto ' +
        (summer.value ? 140 : 108) +
        '%;mask-image:radial-gradient(ellipse,#000 50%,transparent 77%)';
      return;
    }
    fx.draw({
      rect,
      hover: focus,
      press: pump,
      level,
      age,
      leaving,
      clock,
      still: archive.quiet,
      show: alpha,
    });
  }
  function paint(a, b, c, mask) {
    const s = salon.style;
    access.style.opacity = String(1 - b);
    s.setProperty('--a', String(a));
    s.setProperty('--b', String(b));
    s.setProperty('--c', String(c));
    s.setProperty('--mask', mask + '%');
  }
  function pump(t) {
    return smooth(0.015, 0.18, t) * (1 - smooth(0.34, 0.69, t));
  }
  function opening(t, level) {
    const f = smooth(0.77, 1.76, t);
    paint(smooth(0.24, 1.1, t), smooth(0.75, 1.41, t), smooth(1.07, 1.73, t), 125 * f);
    draw(mini, 1 - smooth(0.24, 0.93, t), pump(t), level, t < 2 ? t : null, false, 1 - smooth(1.56, 2, t));
  }
  function closing(t, level) {
    const left = 1 - smooth(0.02, 0.72, t);
    paint(1 - smooth(0.13, 1.32, t), 1 - smooth(0.04, 0.63, t), 1 - smooth(0.0, 0.42, t), 125 * left);
    draw(mini, 0, 0, level, t, true);
  }
  function frame(now) {
    raf = 0;
    if (!ready || doc.hidden || (!salon.open && (access.hidden || body.dataset.state === 'idle'))) {
      if (layer && !salon.open) layer.hidden = true;
      last = 0;
      return;
    }
    const dt = last ? Math.max(0, Math.min(0.095, (now - last) / 1000)) : 0;
    last = now;
    if (changed) dimensions();
    const reduce = archive.quiet;
    clock += reduce ? 0 : dt;
    const t = Math.max(0, (now - start) / 1000);
    const over = sig.matches(':hover,:focus-visible') && !salon.open;
    hover = reduce ? 0 : hover + ((over ? 1 : 0) - hover) * (1 - Math.exp(-dt * 8));
    if (mode === 'opening') {
      opening(reduce ? 3 : t, initial + (level - initial) * smooth(0.15, 0.6, t));
      if (t >= 2.66 || reduce) {
        mode = 'open';
      }
    } else if (mode === 'closing') {
      if (t >= 1.99 || reduce) {
        end();
        return;
      }
      closing(t, level);
    } else if (mode === 'filling') {
      const n = reduce ? 1 : smooth(0.18, 2.55, t);
      showFill(n, reduce ? 1 : smooth(0, 0.37, t) * (1 - smooth(2.98, 3.64, t)));
      if (t > 3.64 || reduce) {
        end();
        return;
      }
    } else if (mode === 'open') {
      layer.hidden = true;
      return;
    } else if (changed || now - rendered >= (over ? 16 : 41) || reduce || rendered === 0) {
      draw(mini, hover, 0, level, null);
      rendered = now;
    }
    if (!reduce || (mode !== 'idle' && mode !== 'open')) schedule();
  }
  function mount() {
    next = undefined;
    if (!layer) createLayer();
    salon.append(layer);
    salon.showModal();
    archive.suspend();
    dimensions();
  }
  function open() {
    if (mode !== 'idle' || salon.open || archive.busy || access.hidden) return;
    const fromIntro = body.dataset.state === 'idle';
    mode = 'opening';
    initial = level;
    if (!fromIntro) archive.spritz();
    localise();
    paint(0, 0, 0, 0);
    mount();
    opened = start = performance.now();
    if (!archive.quiet && !fromIntro) archive.fx('spray');
    if (archive.quiet || fromIntro) {
      mode = 'open';
      opening(3, level);
    }
    // Keep the starters visible on touchscreens until the visitor wants the keyboard.
    (matchMedia('(pointer: fine)').matches ? input : dismiss).focus({ preventScroll: true });
    schedule();
  }
  function close(action) {
    if (!salon.open || mode === 'closing') return;
    if (mode === 'filling') {
      end();
      return;
    }
    if (action && !valid(action)) return;
    revealReply();
    next = action;
    start = performance.now();
    const early = mode === 'opening' && start - opened < 900;
    mode = 'closing';
    archive.fx('close');
    if (action?.kind === 'startDirectorsCut') archive.prime();
    if (archive.quiet || early || body.dataset.state === 'idle') {
      end();
      return;
    }
    chat.inert = true;
    ask.inert = true;
    dirty();
  }
  function end() {
    mode = 'idle';
    access.style.opacity = '';
    salon.classList.remove('refilling');
    $('residue').hidden = true;
    chat.inert = ask.inert = folio.inert = false;
    body.append(layer);
    salon.close();
    archive.resume();
    refresh();
    const action = next;
    next = undefined;
    if (action && valid(action)) act(action);
    else sig.focus({ preventScroll: true });
    rendered = 0;
    dirty();
  }
  function act(action) {
    if (!valid(action)) return;
    switch (action.kind) {
      case 'openProject':
        if (action.project === 'sgLive') return archive.city();
        return archive.focus(0, { portfolio: 0, navbar: 1, archive: 2 }[action.project]);
      case 'openContact':
        return archive.direct(true);
      case 'openDirectMode':
        return archive.direct(false);
      case 'startDirectorsCut':
        return archive.play();
      case 'showExperience':
        return archive.focus(1, 0);
      case 'openAutomotiveScene':
        return archive.focus(4, 1);
      case 'navigateToChapter':
        return archive.focus(action.chapter, action.detail);
    }
  }
  sig.onclick = open;
  salon.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  dismiss.onclick = () => close();
  salon.onclick = (e) => {
    if (e.target === salon) close();
  };
  salon.addEventListener('keydown', (e) => e.stopPropagation());
  function localise() {
    const de = !archive.en;
    folio.lang = de ? 'de' : 'en';
    chat.setAttribute('aria-label', de ? 'Gespräch mit Sillage' : 'Conversation with Sillage');
    $('mast').querySelector('p').textContent = de ? 'Dins Portfolio im Gespräch' : 'Din’s portfolio in conversation';
    greet.querySelector('h3').textContent = de ? 'Was möchtest du wissen?' : 'What would you like to know?';
    greet.querySelector('p').textContent = de
      ? 'Frag mich nach Din, seinen KI-Projekten oder einem ganz anderen Thema.'
      : 'Ask me about Din, his AI projects or anything else on your mind.';
    const data = de
      ? ['Was hat Din zuletzt entwickelt?', 'Wie arbeitet Din mit KI?', 'Ist Din offen für eine 100%-Stelle?']
      : ['What has Din built recently?', 'How does Din work with AI?', 'Is Din open to a full-time role?'];
    $('starters').replaceChildren();
    for (const text of data) {
      const b = doc.createElement('button');
      b.textContent = text;
      b.insertAdjacentHTML('beforeend', arrow);
      b.onclick = () => {
        send(text);
        chat.focus({ preventScroll: true });
      };
      $('starters').append(b);
    }
    input.placeholder = de ? 'Stell deine Frage …' : 'Ask anything…';
    ask.querySelector('label').textContent = input.placeholder;
    $('notice').textContent = de
      ? 'OpenAI erhält deine Frage und bis zu 3 vorherige Frage-Antwort-Paare.'
      : 'OpenAI receives your question and up to 3 prior exchanges.';
    $('erase').textContent = de ? 'Löschen' : 'Clear chat';
    $('erase').hidden = !history.children.length;
    dismiss.setAttribute('aria-label', de ? 'Sillage AI schliessen' : 'Close Sillage AI');
    $('send').setAttribute('aria-label', de ? 'Frage senden' : 'Send question');
  }

  async function send(text) {
    if (!text || pending || mode === 'closing') return;
    revealReply();
    input.value = '';
    greet.hidden = true;
    $('erase').hidden = false;
    const box = doc.createElement('section');
    box.className = 'turn';
    const title = doc.createElement('p');
    title.className = text.length > 90 ? 'question long' : 'question';
    title.textContent = text;
    const who = doc.createElement('span');
    who.className = 'who';
    who.textContent = 'Sillage AI';
    const status = doc.createElement('span');
    status.className = 'sr';
    status.textContent = (replyEnglish ?? archive.en) ? ' Thinking…' : ' Denkt nach…';
    who.append(status);
    who.insertAdjacentHTML(
      'beforeend',
      '<span class="scent-bubble" aria-hidden="true"><i></i><i></i><i></i></span>',
    );
    const answer = doc.createElement('p');
    box.append(title, who);
    history.append(box);
    while (history.children.length > 14) history.firstChild.remove();
    chat.scrollTop = chat.scrollHeight;
    const request = (pending = new AbortController());
    $('send').disabled = true;
    const reply = await askSillage(text, replyEnglish ?? archive.en, recent, previous, request.signal);
    if (request.signal.aborted || !reply) return;
    who.dataset.source = reply.source;
    if (reply.source === 'openai') {
      who.textContent = 'Sillage AI · OpenAI';
      recent.push({ question: text, answer: reply.answer });
      if (recent.length > maxHistory) recent.shift();
    } else {
      recent.length = 0;
      who.textContent =
        reply.source === 'limit'
          ? reply.de
            ? 'Lokales Archiv · Anfragelimit erreicht'
            : 'Local archive · Request limit reached'
          : reply.de
            ? 'Lokales Archiv · OpenAI nicht erreichbar'
            : 'Local archive · OpenAI unavailable';
    }
    pending = undefined;
    $('send').disabled = false;
    previous = reply.topic;
    replyEnglish = !reply.de;
    box.lang = reply.de ? 'de' : 'en';
    answer.textContent = reply.answer;
    box.append(answer);
    if (valid(reply.action)) {
      const button = doc.createElement('button');
      button.className = 'proposal';
      button.textContent = reply.label;
      button.insertAdjacentHTML('beforeend', arrow);
      button.onclick = () => close(reply.action);
      box.append(button);
    }
    // Keep the start of a long response visible in shorter viewports.
    chat.scrollTop = chat.scrollHeight;
    const offset = who.getBoundingClientRect().top - chat.getBoundingClientRect().top;
    if (offset < 0) chat.scrollTop += offset - 8;
    if (salon.open && mode !== 'closing' && !doc.hidden && !body.classList.contains('still')) {
      finishTrace = traceReply(answer, () => {
        finishTrace = undefined;
      });
    }
  }
  ask.onsubmit = (e) => {
    e.preventDefault();
    send(input.value.trim().slice(0, maxQuestion));
  };
  $('erase').onclick = () => {
    revealReply();
    pending?.abort();
    pending = previous = replyEnglish = undefined;
    recent.length = 0;
    $('send').disabled = false;
    history.replaceChildren();
    greet.hidden = false;
    input.value = '';
    $('erase').hidden = true;
    input.focus();
  };
  function showFill(level, fade) {
    $('residue').hidden = false;
    salon.classList.add('refilling');
    const residue = $('residue');
    residue.style.opacity = fade;
    residue.querySelector('h2').textContent =
      level === 0 ? 'The last drop' : level > 0.996 ? 'A fresh start' : 'Refill';
    residue.querySelector('p').textContent = pct(level) + '  ·  Extrait de parfum';
    paint(fade, 0, 0, 0);
    draw(hero.getBoundingClientRect(), 0, 0, level, null, false, fade);
  }
  $('topUp').onclick = () => {
    if (mode !== 'idle' || archive.busy || !refill()) return;
    updateLevel();
    if (archive.quiet) {
      sig.focus();
      return;
    }
    mode = 'filling';
    salon.classList.add('refilling');
    salon.tabIndex = -1;
    mount();
    start = performance.now();
    salon.focus();
    archive.fx('open');
    dirty();
  };
  addEventListener('resize', dirty);
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) revealReply();
    if (!doc.hidden) dirty();
  });
  // Ignore the pointer trail's frequent body class updates.
  new MutationObserver((records) => {
    if (records.some((r) => r.attributeName !== 'class' || r.oldValue !== body.className)) refresh();
  }).observe(body, { attributeOldValue: true, attributeFilter: ['data-state', 'class', 'data-language'] });
  new MutationObserver(refresh).observe($('panel'), { attributes: true, attributeFilter: ['open'] });
  new MutationObserver(dirty).observe(doc.documentElement, {
    attributes: true,
    attributeFilter: ['data-season'],
  });
  function createLayer() {
    try {
      if (body.classList.contains('fallback')) throw Error('Static edition');
      fx = optics(relief, body);
      layer = fx.layer;
      layer.addEventListener('webglcontextlost', fallback, { once: true });
    } catch {
      fallback();
    }
  }
  return {
    updateLevel,
    start(img) {
      body.dataset.flacon = 'center';
      relief = img;
      ready = true;
      refresh();
    },
  };
}
