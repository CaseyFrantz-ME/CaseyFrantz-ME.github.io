'use strict';

// Every frame comes from the same camera orbit around the wrist assembly.
function mountTurntable(rotor) {
  const photo = rotor.querySelector('img');
  const bearing = rotor.closest('.orbit-art').querySelector('.bearing');
  const count = 48;
  const step = 360 / count;
  let frames = [];
  let prefix = rotor.dataset.prefix || "turn";
  let angle = 0;
  let pointer = null;
  let startX, startAngle, dragged;

  // Preserve the drawing scale except where end-on poses need extra headroom.
  function fit() {
    const height = rotor.clientHeight / rotor.clientWidth;
    const wide = prefix === 'assembly';
    const tall = Math.sin((angle - 1) * Math.PI / 24) ** 2;
    const ratio = wide ? .41 + .09 * tall : .44 + .145 * tall + .065 * Math.max(0, -Math.sin(angle * Math.PI / 24));
    const scale = Math.min(prefix === 'turn' ? 1.18 : 1.07, height / ratio);
    photo.style.setProperty('--scale', (scale * 100).toFixed(2) + '%');
  }
  function load(index) {
    if (!frames[index]) {
      const frame = new Image();
      frame.src = 'img/wrist/' + prefix + '-' + String(index).padStart(2, '0') + '.webp';
      frames[index] = frame;
    }
    return frames[index];
  }
  function prepare() {
    for (let i = 1; i <= count / 2; i++) {
      load(i);
      load(count - i);
    }
  }
  function turn(to) {
    const next = ((to % count) + count) % count;
    if (angle === next) return;
    angle = next;
    const frame = load(next);
    function update() {
      if (next !== angle || frames[next] !== frame) return;
      photo.src = frame.src;
      const degrees = next * step;
      rotor.setAttribute('aria-valuenow', degrees);
      rotor.setAttribute('aria-valuetext', degrees + ' degrees');
      bearing?.setAttribute('transform', 'rotate(' + degrees + ' 200 200)');
      fit();
    }
    if (frame.complete && frame.naturalWidth) update();
    else frame.addEventListener('load', update, {once:true});
  }

  rotor.addEventListener('pointerenter', prepare, {once:true});
  rotor.addEventListener('focus', prepare, {once:true});
  rotor.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    prepare();
    pointer = event.pointerId;
    startX = event.clientX;
    startAngle = angle;
    dragged = false;
    rotor.setPointerCapture(pointer);
  });
  rotor.addEventListener('pointermove', event => {
    if (pointer !== event.pointerId) return;
    const delta = event.clientX - startX;
    if (!dragged && Math.abs(delta) < 5) return;
    dragged = true;
    turn(startAngle + Math.round(delta * count / rotor.clientWidth));
  });
  rotor.addEventListener('pointerup', event => {
    if (pointer !== event.pointerId) return;
    if (!dragged) turn(angle + 3);
    pointer = null;
  });
  rotor.addEventListener('lostpointercapture', () => { pointer = null; });
  rotor.addEventListener('keydown', event => {
    const keys = { ArrowLeft: angle - 1, ArrowDown: angle - 1, ArrowRight: angle + 1,
      ArrowUp: angle + 1, PageUp: angle + 6, PageDown: angle - 6, Home: 0, End: count - 1 };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    turn(keys[event.key]);
  });
  const viewer = rotor.closest('.wrist-view');
  if (viewer) {
    const buttons = viewer.querySelectorAll('[data-model]');
    for (const button of buttons) {
      button.addEventListener('click', () => {
        if (prefix === button.dataset.model) return;
        prefix = button.dataset.model;
        for (const item of buttons) item.setAttribute('aria-pressed', item === button);
        frames = [];
        const previous = angle;
        angle = -1;
        photo.alt = prefix === 'assembly' ? 'Wrist with the gripper attached' : 'Wrist assembly in SolidWorks';
        rotor.setAttribute('aria-label', 'Rotate ' + photo.alt.toLowerCase());
        turn(previous);
        prepare();
      });
    }
    viewer.querySelector('.home-angle').addEventListener('click', () => turn(0));
  }
  new ResizeObserver(fit).observe(rotor);
}

function mountIndex(work) {
  const subject = work.querySelector('#subject');
  const records = [...work.querySelectorAll('.records li')];
  const buttons = work.querySelectorAll('[data-layout]');
  const count = work.querySelector('.filter-count');
  function setLayout(mode) {
    const index = mode === 'index';
    work.dataset.layout = mode;
    for (const button of buttons) {
      button.setAttribute('aria-pressed', button.dataset.layout === mode);
    }
    work.querySelector('#selected').hidden = index;
    work.querySelector('.more-heading').hidden = index;
    work.querySelector('.filter-row').hidden = !index;
    let total = 0;
    for (const row of records) {
      row.hidden = index && subject.value !== 'all' && subject.value !== row.dataset.category;
      if (!row.hidden) total++;
    }
    count.textContent = total + (total === 1 ? ' project' : ' projects');
  }
  function save(mode) {
    setLayout(mode);
    history.replaceState({ mode, subject: subject.value }, '');
  }
  for (const button of buttons) {
    button.addEventListener('click', () => save(button.dataset.layout));
  }
  subject.addEventListener('change', () => save('index'));
  function restore() {
    subject.value = history.state?.subject || 'all';
    setLayout(history.state?.mode || 'gallery');
  }
  window.addEventListener('pageshow', restore);
  restore();
}

function mountViews(section) {
  const buttons = section.querySelectorAll('[data-target]');
  for (const button of buttons) {
    button.setAttribute('aria-controls', button.dataset.target);
    button.addEventListener('click', () => {
      for (const other of buttons) {
        other.setAttribute('aria-pressed', other === button);
        document.getElementById(other.dataset.target).hidden = other !== button;
      }
    });
  }
}

function mountViewer(dialog) {
  const links = [...document.querySelectorAll('a.enlarge')];
  const photo = dialog.querySelector('img');
  const caption = dialog.querySelector('figcaption');
  const full = dialog.querySelector('a');
  const arrows = dialog.querySelectorAll('[data-move]');
  let slide;
  let gallery;
  function show(index) {
    slide = (index + gallery.length) % gallery.length;
    const link = gallery[slide];
    photo.src = full.href = link.href;
    photo.alt = link.querySelector('img').alt;
    caption.textContent = link.closest('figure').querySelector('figcaption').textContent;
    dialog.querySelector('.image-count').textContent = (slide + 1) + ' / ' + gallery.length;
    for (const arrow of arrows) arrow.hidden = gallery.length < 2;
  }
  for (const link of links) {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      gallery = links.filter(item => !item.closest('[hidden]'));
      show(gallery.indexOf(link));
      dialog.showModal();
    });
  }
  for (const arrow of arrows) {
    arrow.addEventListener('click', () => show(slide + Number(arrow.dataset.move)));
  }
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(slide - 1);
    if (event.key === 'ArrowRight') show(slide + 1);
  });
  dialog.querySelector('.dismiss').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
}

document.querySelectorAll('.rotor').forEach(mountTurntable);
document.querySelectorAll('#work').forEach(mountIndex);
document.querySelectorAll('[data-switcher]').forEach(mountViews);
document.querySelectorAll('.lightbox').forEach(mountViewer);
