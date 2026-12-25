// Turns something she made into plain pictures: a drawing, a look, or the pages of one of her books.
(function (root) {
  const SIDE = 1000, PAGES = 60;
  function load(src) {
    return new Promise((resolve) => { const i = new root.Image(); i.onload = () => resolve(i); i.onerror = () => resolve(null); i.src = src; });
  }
  function sheet(w, h, paper) {
    const c = root.document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = paper || '#fff'; x.fillRect(0, 0, w, h);
    return [c, x];
  }
  // A picture, drawn again on white at a sensible size. That also leaves behind anything hidden in a file.
  function picture(from, quality, side) {
    const w = from.videoWidth || from.naturalWidth || from.width, h = from.videoHeight || from.naturalHeight || from.height, k = Math.min(1, (side || SIDE) / Math.max(w, h));
    if (!(w > 0 && h > 0)) return '';
    const [c, x] = sheet(Math.round(w * k), Math.round(h * k));
    x.drawImage(from, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality || 0.85);
  }
  function blank(canvas) {
    const [c, x] = sheet(100, 100); x.drawImage(canvas, 0, 0, 100, 100);
    return x.getImageData(0, 0, c.width, c.height).data.every((v) => v > 250);
  }

  // A page of one of her books, painted the way the book shows it.
  async function plate(page, book, storage) {
    const W = 800, H = 600, pic = page.pic, [c, x] = sheet(W, H, '#fdf3d8');
    const cover = (i) => { const k = Math.max(W / i.naturalWidth, H / i.naturalHeight); x.drawImage(i, (W - i.naturalWidth * k) / 2, (H - i.naturalHeight * k) / 2, i.naturalWidth * k, i.naturalHeight * k); };
    if (pic && pic.draw) {
      const data = root.BookStore.getPic(storage, pic.draw), i = data && await load(data);
      if (!i) return null;
      cover(i);
    } else if (pic && pic.lib && root.BookPictures.known.has(pic.lib)) {
      const i = await load(root.BookPictures.url(pic.lib));
      if (!i) return null;
      if (pic.lib.startsWith('place-')) cover(i);
      else {
        const sky = x.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#bfe3f6'); sky.addColorStop(0.75, '#fdf3d8'); sky.addColorStop(0.76, '#b7d68c'); sky.addColorStop(1, '#a9cd84');
        x.fillStyle = sky; x.fillRect(0, 0, W, H);
        const k = Math.min(W * 0.84 / i.naturalWidth, H * 0.86 / i.naturalHeight);
        x.drawImage(i, (W - i.naturalWidth * k) / 2, H * 0.92 - i.naturalHeight * k, i.naturalWidth * k, i.naturalHeight * k);
      }
    } else if (page.stickers && page.stickers.length) {
      x.fillStyle = book.backdrop || '#fff3d6'; x.fillRect(0, 0, W, H);
      const num = (v, d) => (Number.isFinite(v) ? v : d);
      for (const st of page.stickers) {
        const known = Object.prototype.hasOwnProperty.call(root.BookStickers.art, st.art) && root.BookStickers.art[st.art];
        const i = known && await load('data:image/svg+xml,' + encodeURIComponent(known.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" ')));
        x.save();
        x.translate(num(st.x, 50) * W / 100, num(st.y, 50) * H / 100); x.rotate(num(st.rotation, 0) * Math.PI / 180);
        x.scale((st.flipX ? -1 : 1) * num(st.scale, 1), (st.flipY ? -1 : 1) * num(st.scale, 1));
        if (i) x.drawImage(i, -W * 0.13, -W * 0.13, W * 0.26, W * 0.26);
        else { x.fillStyle = '#000'; x.font = '110px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(st.emoji || '\u2B50', 0, 0); }
        x.restore();
      }
    } else return null;
    return c;
  }
  async function book(made, storage) {
    if (made.pages.length > PAGES) return null;
    const pages = [], number = (id) => made.pages.findIndex((p) => p.id === id) + 1;
    if (made.cover) { const c = await plate({ pic: made.cover }, made, storage); if (c) pages.push({ text: '', image: picture(c, 0.75) }); }
    const shift = pages.length;
    for (const p of made.pages) {
      const c = await plate(p, made, storage), out = { text: String(p.text || '') };
      if (c) out.image = picture(c, 0.75);
      if (p.choices) out.choices = p.choices.slice(0, 4).map((w) => { const n = number(w.to); return { label: String(w.label || ''), page: n ? n + shift : 0 }; });
      pages.push(out);
    }
    return pages;
  }
  root.Craft = { load, sheet, picture, blank, book };
})(window);
