// Little scenes made from the painted picture library: a place, with friends and things standing in it.
(function (root) {
  const url = (id) => '/reading/art/' + id + '.webp';
  function img(id, className) {
    const el = document.createElement('img');
    el.src = url(id); el.alt = ''; el.className = className; el.draggable = false; el.decoding = 'async';
    return el;
  }
  // cast: [picture, left %, width %, bottom %, {flip, hue}]
  function paint(frame, place, cast) {
    frame.classList.add('scene-art');
    frame.setAttribute('aria-hidden', 'true');
    frame.replaceChildren(img(place, 'scene-place'), ...(cast || []).map(([id, x, w, y, more]) => {
      const el = img(id, 'scene-who');
      el.style.left = x + '%'; el.style.width = w + '%'; el.style.bottom = (y == null ? 4 : y) + '%';
      if (more && more.flip) el.style.transform = 'scaleX(-1)';
      if (more && more.hue) el.style.filter = `hue-rotate(${more.hue}deg)`;
      return el;
    }));
    return frame;
  }
  // The chameleon who reads along: he blinks, and his eye can follow a spot on the page.
  function chameleon() {
    const box = document.createElement('span');
    box.className = 'cham'; box.setAttribute('aria-hidden', 'true');
    const eye = document.createElement('i'), pupil = document.createElement('i'), lid = document.createElement('i');
    eye.className = 'cham-eye'; pupil.className = 'cham-pupil'; lid.className = 'cham-lid';
    eye.append(pupil);
    box.append(img('who-chameleon', 'cham-body'), eye, lid);
    box.look = (x, y) => {
      const r = eye.getBoundingClientRect(), dx = x - r.left - r.width / 2, dy = y - r.top - r.height / 2, d = Math.hypot(dx, dy) || 1;
      const turned = box.closest('.cham-right') ? -1 : 1;
      pupil.style.transform = `translate(${(turned * dx / d * 34).toFixed(1)}%,${(dy / d * 34).toFixed(1)}%)`;
    };
    // One short happy move, for a win or a new page.
    box.hop = () => {
      if (box.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) box.animate([{ translate: '0 0' }, { translate: '0 -16%', rotate: '-5deg', offset: 0.4 }, { translate: '0 0' }], { duration: 480, easing: 'cubic-bezier(.3,1.5,.5,1)' });
    };
    return box;
  }
  const css = document.createElement('style');
  css.textContent = `
  .scene-art{position:relative;overflow:hidden;background:#e9dcc2}
  .scene-place{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  .scene-who{position:absolute;height:auto}
  .cham{position:relative;display:block;aspect-ratio:420/312}
  .cham-body{display:block;width:100%;height:100%}
  .cham-eye,.cham-lid{position:absolute;left:12.6%;top:23.4%;width:7.4%;aspect-ratio:1;border-radius:50%}
  .cham-eye{background:radial-gradient(circle,#e98a3c 55%,#c4602a)}
  .cham-pupil{position:absolute;inset:21%;border-radius:50%;background:radial-gradient(circle at 34% 30%,#fff 0 16%,#23140d 19%);transition:transform .25s}
  .cham-lid{left:11.6%;top:22%;width:9.4%;background:#7cc7a4;transform:scaleY(0);transform-origin:50% 10%;animation:cham-blink 5.2s infinite}
  @keyframes cham-blink{0%,94%,100%{transform:scaleY(0)}96%,97.5%{transform:scaleY(1)}}
  @media(prefers-reduced-motion:reduce){.cham-lid{animation:none}.cham-pupil{transition:none}}`;
  (document.head || document.documentElement).append(css);
  root.SceneArt = { paint, chameleon, img, url };
})(window);
