var PalmCore = (function(exports) {
  "use strict";
  function project(x, y, [dx, dy, zoom]) {
    return { x: x * zoom + dx, y: y * zoom + dy };
  }
  function unproject(x, y, [dx, dy, zoom]) {
    return { x: (x - dx) / zoom, y: (y - dy) / zoom };
  }
  function snapToGrid(value, size, enabled) {
    return enabled ? Math.round(value / size) * size : value;
  }
  function compact(older, newer) {
    const block = 4096;
    const length = Math.min(older.length, newer.length);
    if (length < block * 2 || Math.max(older.length, newer.length) > 4 * 1024 * 1024) return older;
    let prefix = 0, suffix = 0;
    while (prefix + block <= length && older.slice(prefix, prefix + block) === newer.slice(prefix, prefix + block)) prefix += block;
    while (prefix + suffix + block <= length && older.slice(older.length - suffix - block, older.length - suffix) === newer.slice(newer.length - suffix - block, newer.length - suffix)) suffix += block;
    const size = older.length - prefix - suffix;
    if (size > 65536 || size > older.length / 2) return older;
    const middle = JSON.parse(JSON.stringify(older.slice(prefix, older.length - suffix)));
    return { prefix, suffix, middle };
  }
  function push(stack, value) {
    const top = stack.at(-1);
    if (typeof top === "string") stack[stack.length - 1] = compact(top, value);
    stack.push(value);
  }
  function pop(stack) {
    const value = stack.pop();
    const next = stack.at(-1);
    if (value !== void 0 && next && typeof next !== "string") {
      stack[stack.length - 1] = value.slice(0, next.prefix) + next.middle + value.slice(value.length - next.suffix);
    }
    return value;
  }
  class EditorHistory {
    constructor(limit = 50) {
      this.limit = limit;
    }
    limit;
    past = [];
    future = [];
    pending = null;
    get canUndo() {
      return this.past.length > 0;
    }
    get canRedo() {
      return this.future.length > 0;
    }
    record(before) {
      this.future.length = 0;
      if (this.past.at(-1) === before) return;
      push(this.past, before);
      if (this.past.length > this.limit) this.past.shift();
    }
    // Keep redo and any evicted snapshot available until the cell edit ends.
    recordCancelable(before) {
      const past = this.past.slice(), future = this.future.slice();
      this.record(before);
      return () => {
        if (this.past.at(-1) !== before || this.future.length) return;
        this.past = past;
        this.future = future;
      };
    }
    begin(before) {
      this.pending = before;
    }
    cancel() {
      this.pending = null;
    }
    commit(current) {
      if (this.pending !== null && this.pending !== current) this.record(this.pending);
      this.cancel();
    }
    undo(current) {
      this.cancel();
      const previous = pop(this.past);
      if (previous !== void 0) push(this.future, current);
      return previous;
    }
    redo(current) {
      this.cancel();
      const next = pop(this.future);
      if (next !== void 0) push(this.past, current);
      return next;
    }
    reset() {
      this.cancel();
      this.past.length = this.future.length = 0;
    }
  }
  function port({ x, y, w, h }, side) {
    switch (side) {
      case "top":
        return { x: x + w / 2, y };
      case "bottom":
        return { x: x + w / 2, y: y + h };
      case "left":
        return { x, y: y + h / 2 };
      case "right":
        return { x: x + w, y: y + h / 2 };
    }
  }
  function cubicPath(x1, y1, x2, y2, s1, s2) {
    const horiz = (s1 === "right" || s1 === "left") && (s2 === "left" || s2 === "right");
    const vert = (s1 === "top" || s1 === "bottom") && (s2 === "top" || s2 === "bottom");
    if (horiz && Math.abs(y1 - y2) < 1) return `M${x1},${y1} L${x2},${y2}`;
    if (vert && Math.abs(x1 - x2) < 1) return `M${x1},${y1} L${x2},${y2}`;
    const dist = Math.max(40, Math.hypot(x2 - x1, y2 - y1) * 0.45);
    let cx1 = x1, cy1 = y1, cx2 = x2, cy2 = y2;
    if (s1 === "right") cx1 = x1 + dist;
    else if (s1 === "left") cx1 = x1 - dist;
    else if (s1 === "bottom") cy1 = y1 + dist;
    else if (s1 === "top") cy1 = y1 - dist;
    if (s2 === "left") cx2 = x2 - dist;
    else if (s2 === "right") cx2 = x2 + dist;
    else if (s2 === "top") cy2 = y2 - dist;
    else if (s2 === "bottom") cy2 = y2 + dist;
    return `M${x1},${y1} C${cx1},${cy1} ${cx2},${cy2} ${x2},${y2}`;
  }
  function chooseSides(a, b) {
    const { w: aw, h: ah } = a;
    const { w: bw, h: bh } = b;
    const aCx = a.x + aw / 2, aCy = a.y + ah / 2;
    const bCx = b.x + bw / 2, bCy = b.y + bh / 2;
    const dx = bCx - aCx, dy = bCy - aCy;
    if (Math.abs(dx) >= Math.abs(dy)) {
      return dx >= 0 ? { fromSide: "right", toSide: "left" } : { fromSide: "left", toSide: "right" };
    } else {
      return dy >= 0 ? { fromSide: "bottom", toSide: "top" } : { fromSide: "top", toSide: "bottom" };
    }
  }
  function distPtSeg(px, py, x1, y1, x2, y2) {
    const A = x2 - x1, B = y2 - y1, lenSq = A * A + B * B;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * A + (py - y1) * B) / lenSq));
    return Math.hypot(px - (x1 + t * A), py - (y1 + t * B));
  }
  function beautifyStroke(pts) {
    if (pts.length < 2) return pts;
    const first = pts[0], last = pts[pts.length - 1];
    const totalDist = Math.hypot(last.x - first.x, last.y - first.y);
    let maxDev = 0;
    for (const p of pts) maxDev = Math.max(maxDev, distPtSeg(p.x, p.y, first.x, first.y, last.x, last.y));
    if (maxDev < Math.max(8, totalDist * 0.06) && totalDist > 8) {
      const angle = Math.atan2(last.y - first.y, last.x - first.x);
      const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
      const angleDiff = Math.abs((angle - snapped + Math.PI) % (Math.PI * 2) - Math.PI);
      const useAngle = angleDiff < 0.2 ? snapped : angle;
      return [first, { x: first.x + Math.cos(useAngle) * totalDist, y: first.y + Math.sin(useAngle) * totalDist }];
    }
    const isClosed = Math.hypot(first.x - last.x, first.y - last.y) < Math.max(20, totalDist * 0.2);
    if (isClosed && pts.length > 10) {
      const circle = tryCircle(pts);
      if (circle) return circle;
      const rect = tryRect(pts);
      if (rect) return rect;
    }
    return smoothStroke(pts);
  }
  function smoothStroke(pts) {
    if (pts.length <= 4) return pts;
    const out = [pts[0]];
    const W = 3;
    for (let i = 1; i < pts.length - 1; i++) {
      let sx = 0, sy = 0, cnt = 0;
      for (let j = Math.max(0, i - W); j <= Math.min(pts.length - 1, i + W); j++) {
        sx += pts[j].x;
        sy += pts[j].y;
        cnt++;
      }
      out.push({ x: sx / cnt, y: sy / cnt });
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  function tryCircle(pts) {
    let cx = 0, cy = 0;
    for (const p of pts) {
      cx += p.x;
      cy += p.y;
    }
    cx /= pts.length;
    cy /= pts.length;
    const radii = pts.map((p) => Math.hypot(p.x - cx, p.y - cy));
    const avgR = radii.reduce((a, b) => a + b, 0) / radii.length;
    const std = Math.sqrt(radii.reduce((a, b) => a + (b - avgR) ** 2, 0) / radii.length);
    if (std / avgR < 0.15 && avgR > 10) {
      const N = 80;
      return Array.from({ length: N + 1 }, (_, i) => ({ x: cx + Math.cos(i / N * Math.PI * 2) * avgR, y: cy + Math.sin(i / N * Math.PI * 2) * avgR }));
    }
    return null;
  }
  function tryRect(pts) {
    let mnX = Infinity, mnY = Infinity, mxX = -Infinity, mxY = -Infinity;
    for (const p of pts) {
      mnX = Math.min(mnX, p.x);
      mnY = Math.min(mnY, p.y);
      mxX = Math.max(mxX, p.x);
      mxY = Math.max(mxY, p.y);
    }
    const bw = mxX - mnX, bh = mxY - mnY, th = Math.max(bw, bh) * 0.15;
    let inside = pts.filter((p) => Math.min(p.x - mnX, mxX - p.x, p.y - mnY, mxY - p.y) > th).length;
    if (inside / pts.length < 0.12) {
      return [{ x: mnX, y: mnY }, { x: mxX, y: mnY }, { x: mxX, y: mxY }, { x: mnX, y: mxY }, { x: mnX, y: mnY }];
    }
    return null;
  }
  function normPts(stroke) {
    const raw = stroke.points;
    if (!raw) return [];
    return raw.map((p) => Array.isArray(p) ? { x: p[0], y: p[1] } : p);
  }
  function strokeBBox(stroke) {
    const pts = normPts(stroke);
    if (!pts || pts.length === 0) return null;
    let minX = pts[0].x, maxX = pts[0].x, minY = pts[0].y, maxY = pts[0].y;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const pad = (stroke.size || 2) * 2;
    return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
  }
  function strokeHitsPoint(stroke, wx, wy) {
    const bb = strokeBBox(stroke);
    if (!bb) return false;
    const thresh = Math.max((stroke.size || 4) * 2, 8);
    if (wx < bb.minX - thresh || wx > bb.maxX + thresh || wy < bb.minY - thresh || wy > bb.maxY + thresh) return false;
    const pts = normPts(stroke);
    for (let i = 0; i < pts.length - 1; i++) {
      if (distPtSeg(wx, wy, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) < thresh) return true;
    }
    if (pts.length === 1) return Math.hypot(wx - pts[0].x, wy - pts[0].y) < thresh;
    return false;
  }
  function parentOf(path) {
    return path.slice(0, Math.max(0, path.lastIndexOf("/")));
  }
  function promoteFolders(paths, path) {
    const prefix = path + "/";
    const kept = new Set(paths.filter((f) => f !== path && !f.startsWith(prefix)));
    const mapping = /* @__PURE__ */ new Map([[path, parentOf(path)]]);
    for (const old of paths.filter((f) => f.startsWith(prefix)).sort()) {
      const target = [mapping.get(parentOf(old)), old.split("/").at(-1)].filter(Boolean).join("/");
      let unique = target;
      for (let n = 2; kept.has(unique); n++) unique = target + " (" + n + ")";
      kept.add(unique);
      mapping.set(old, unique);
    }
    return { folders: [...kept].sort(), mapping };
  }
  const historyLimit = 10;
  function snapshotOf({ name, data, grid, view, updated }) {
    return { name, data, grid, view, updated };
  }
  function remember(project2, force = false, now = Date.now()) {
    const last = project2.history[0];
    if (!force && last && (last.data === project2.data || last.captured !== void 0 && now - last.captured < 3e5)) return project2.history;
    return [{ ...snapshotOf(project2), captured: now }, ...project2.history].slice(0, historyLimit);
  }
  const assetKey = (id) => "images:" + id;
  const encoded = /* @__PURE__ */ new WeakMap();
  function encodeImage(img) {
    const { src, originalSrc, ...rest } = img;
    const meta = JSON.stringify(rest);
    const cached = encoded.get(img);
    if (cached && cached.meta === meta && cached.src === src && cached.original === originalSrc) return cached.json;
    const json = JSON.stringify(img);
    encoded.set(img, { meta, src, original: originalSrc, json });
    return json;
  }
  const drawings = /* @__PURE__ */ new WeakMap();
  function encodeDrawing(drawing) {
    const { points, ...rest } = drawing;
    const meta = JSON.stringify(rest);
    const cached = drawings.get(drawing);
    if (cached && cached.meta === meta && cached.points === points && cached.length === points.length) return cached.json;
    const json = JSON.stringify(drawing);
    drawings.set(drawing, { meta, points, length: points.length, json });
    return json;
  }
  function parts(tree, image) {
    const { bgImages, pencilDrawings, ...body } = tree;
    if (!bgImages?.length && !pencilDrawings?.length) return [JSON.stringify(tree)];
    const json = JSON.stringify(body);
    const fields = json.length > 2 ? [json.slice(1, -1)] : [];
    if (pencilDrawings) fields.push('"pencilDrawings":[' + pencilDrawings.map(encodeDrawing).join(",") + "]");
    const result = ["{" + fields.join(",")];
    if (bgImages) {
      result.push((fields.length ? "," : "") + '"bgImages":[');
      bgImages.forEach((img, i) => {
        if (i) result.push(",");
        result.push(image(img));
      });
      result.push("]");
    }
    result.push("}");
    return result;
  }
  function assemble(chunks) {
    let data = "";
    for (const chunk of chunks) data += chunk;
    return data;
  }
  function serialize(tree, image) {
    return assemble(parts(tree, image));
  }
  function serializeTree(tree) {
    return serialize(tree, encodeImage);
  }
  function captureDraft(tree, previous) {
    const chunks = parts(tree, encodeImage);
    if (previous && previous.chunks.length === chunks.length && chunks.every((chunk, i) => chunk === previous.chunks[i])) return previous;
    return { chunks, data: assemble(chunks) };
  }
  const banks = /* @__PURE__ */ new WeakMap();
  const versions = /* @__PURE__ */ new WeakMap();
  function snapshotTree(version) {
    const hit = versions.get(version);
    if (hit?.data === version.data) return hit.tree;
    const tree = JSON.parse(version.data);
    versions.set(version, { data: version.data, tree });
    return tree;
  }
  function packDraft(project2, previous, live, capture, baseline) {
    const assets = [];
    const ids = /* @__PURE__ */ new Map();
    function index(src) {
      let id = ids.get(src);
      if (id === void 0) {
        id = assets.length;
        assets.push(src);
        ids.set(src, id);
      }
      return id;
    }
    function compactImage(img) {
      return JSON.stringify({
        ...img,
        src: index(img.src),
        originalSrc: typeof img.originalSrc === "string" ? index(img.originalSrc) : img.originalSrc
      });
    }
    const prior = banks.get(previous);
    if (!live.bgImages?.length && !project2.history.some((v) => v.data.includes('"src":'))) {
      return { record: project2, assets: [], reuse: false, liveCount: 0 };
    }
    const data = capture && live.bgImages?.length && capture.chunks[1]?.endsWith('"bgImages":[') ? capture.chunks[0] + capture.chunks[1] + live.bgImages.map(compactImage).join(",") + "]}" : capture && !live.bgImages?.length ? capture.data : serialize(live, compactImage);
    const liveCount = assets.length;
    if (prior && baseline?.record && baseline.liveCount === liveCount && project2.history === previous.history && assets.every((src, i) => prior[i] === src)) {
      return {
        record: { ...project2, data, history: baseline.record.history, assetCount: prior.length },
        assets: prior,
        reuse: true,
        liveCount
      };
    }
    const history = project2.history.map((v) => {
      if (!v.data.includes('"src":')) return v;
      try {
        return { ...v, data: serialize(snapshotTree(v), compactImage) };
      } catch {
        return v;
      }
    });
    const reuse = prior?.length === assets.length && assets.every((s, i) => s === prior[i]);
    const record = { ...project2, data, history, assetCount: assets.length };
    return { record, assets, reuse, liveCount };
  }
  function retainBank(project2, assets) {
    if (assets.length) banks.set(project2, assets);
  }
  function unpackProject(record, assets) {
    const { assetCount, ...project2 } = record;
    if (!Array.isArray(assets) || assets.length !== assetCount) throw Error("Imagens da Tree indisponíveis");
    function expand(version) {
      if (!version.data.includes('"src":')) return;
      const tree = JSON.parse(version.data);
      for (const img of tree.bgImages || []) {
        for (const field of ["src", "originalSrc"]) {
          const id = img[field];
          if (typeof id === "number") {
            if (typeof assets[id] !== "string") throw Error("Referência de imagem inválida");
            img[field] = assets[id];
          }
        }
      }
      version.data = serializeTree(tree);
    }
    expand(project2);
    project2.history = project2.history.map((version) => {
      const copy = { ...version };
      try {
        expand(copy);
      } catch {
        return version;
      }
      return copy;
    });
    retainBank(project2, assets);
    return project2;
  }
  function transact(db, mode, action) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction("session", mode);
      let result;
      let reason;
      const fail = (error) => {
        reason = error;
        tx.abort();
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(reason || tx.error || new Error("Falha no armazenamento"));
      try {
        action(tx.objectStore("session"), (value) => {
          result = value;
        }, fail);
      } catch (error) {
        fail(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }
  const projectKey = (id) => "tree:" + id;
  const summaryKey = (id) => "summary:" + id;
  function projectSummary({ id, name, folder, updated, revision, trash }) {
    return { id, name, folder, updated, revision, trash, summary: true };
  }
  function writeSummary(store, project2) {
    store.put(projectSummary(project2), summaryKey(project2.id));
  }
  function commitProject(db, project2, expected, activate = false, remove = false, assets) {
    return transact(db, "readwrite", (store, done, fail) => {
      if (project2.folder && !remove) {
        const dirs = store.get("folders");
        dirs.onsuccess = () => {
          if (!dirs.result?.includes(project2.folder)) fail(new Error("A pasta foi removida em outra aba. Reabra a biblioteca."));
        };
      }
      const key = projectKey(project2.id);
      const req = store.get(key);
      req.onsuccess = () => {
        if ((req.result?.revision ?? 0) !== expected) {
          fail(new Error("Outra aba alterou esta Tree. Baixe o JSON antes de recarregar."));
          return;
        }
        if (assets?.length && !remove) store.put(assets, assetKey(project2.id));
        else if (req.result?.assetCount && (remove || !project2.assetCount)) store.delete(assetKey(project2.id));
        if (remove) {
          store.delete(key);
          store.delete(summaryKey(project2.id));
        } else {
          store.put(project2, key);
          writeSummary(store, project2);
        }
        if (activate) store.put(project2.id, "current");
        done(project2);
      };
    });
  }
  function object(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function check(ok) {
    if (!ok) throw new Error("Tree inválida");
  }
  function records(value) {
    check(Array.isArray(value) && value.every(object));
  }
  function validateTree(state, figures) {
    check(object(state));
    const finite = (v) => typeof v === "number" && Number.isFinite(v);
    const validPosition = (item) => object(item) && finite(item.x) && finite(item.y);
    if (state.pageBook != null) {
      check(object(state.pageBook));
      const { pages, shows } = state.pageBook;
      records(pages);
      records(shows);
      const ids = /* @__PURE__ */ new Set();
      for (const p of pages) {
        check(finite(p.x) && finite(p.y) && finite(p.width) && finite(p.height) && p.width > 0 && p.height > 0);
        check(finite(p.x + p.width) && finite(p.y + p.height));
        check(typeof p.id === "string" && p.id && !ids.has(p.id));
        ids.add(p.id);
        check(typeof p.name === "string" && p.name.trim() && (!p.section || typeof p.section === "string"));
        check(typeof p.mode === "string" && ["Livre", "Contêiner", "Recorte"].includes(p.mode));
        check(typeof p.fill === "string" && typeof p.border === "string" && /^#[0-9a-f]{6}$/i.test(p.border) && (p.fill === "transparent" || /^#[0-9a-f]{6}$/i.test(p.fill)));
      }
      for (const show of shows) {
        check(typeof show.id === "string" && typeof show.name === "string");
        records(show.slides);
        check(finite(show.duration) && show.duration >= 0 && show.duration <= 3e4);
        check(typeof show.easing === "string" && ["ease-in-out", "linear", "ease-in", "ease-out"].includes(show.easing));
        for (const slide of show.slides) {
          check(ids.has(slide.page) && finite(slide.seconds) && slide.seconds > 0);
          check(!slide.notes || typeof slide.notes === "string");
        }
      }
    }
    if (state.guides != null) {
      records(state.guides);
      for (const g of state.guides) check((g.axis === "x" || g.axis === "y") && finite(g.position));
    }
    const { nodes, wires } = state;
    check(object(nodes));
    records(wires);
    const cards = Object.values(nodes);
    records(cards);
    const layers = state.layers ?? [{ id: "base", name: "Camada 1", hidden: false }];
    records(layers);
    if (state.layers != null) {
      check(Array.isArray(state.layers) && layers.length > 0);
      const ids = /* @__PURE__ */ new Set();
      for (const l of layers) {
        check(l && typeof l.id === "string" && l.id && !ids.has(l.id));
        check(typeof l.name === "string" && l.name.length <= 48 && typeof l.hidden === "boolean");
        ids.add(l.id);
      }
      check(layers.some((l) => l.id === state.activeLayer && !l.hidden));
      for (const n of cards) check(ids.has(n.layer));
    } else {
      state.activeLayer = "base";
      for (const n of cards) n.layer = "base";
    }
    state.bgImages ??= [];
    state.pencilDrawings ??= [];
    records(state.bgImages);
    records(state.pencilDrawings);
    const available = layers;
    const firstVisible = layers.find((l) => !l.hidden);
    check(firstVisible);
    for (const n of cards) check(n.points == null && n.src == null);
    for (const image of state.bgImages) check(image.points == null);
    for (const stroke of state.pencilDrawings) check(stroke.src == null);
    for (const n of [...cards, ...state.bgImages, ...state.pencilDrawings]) {
      check(n.angle == null || finite(n.angle) && Math.abs(n.angle) <= 3600);
      for (const k of ["flipX", "flipY"]) check(n[k] == null || typeof n[k] === "boolean");
      n.layer ??= firstVisible.id;
      check(available.some((l) => l.id === n.layer));
      check(n.factor == null || finite(n.factor) && n.factor > 0 && n.factor <= 100);
      for (const prop of ["group", "frame", "frameName"]) check(n[prop] == null || typeof n[prop] === "string" && n[prop].length <= 48);
    }
    const seen = /* @__PURE__ */ new Set();
    const counter = (key) => {
      const value = state[key];
      return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : 1;
    };
    const register = (key, id) => {
      check(typeof id === "number" && Number.isSafeInteger(id) && id >= 0 && id < Number.MAX_SAFE_INTEGER);
      check(!seen.has(key + id));
      seen.add(key + id);
      state[key] = Math.max(counter(key), id + 1);
    };
    for (const key of ["nodeIdCounter", "wireIdCounter", "bgImageCounter"]) state[key] = counter(key);
    for (const [id, n] of Object.entries(nodes)) {
      check(object(n));
      check(/^n\d+$/.test(id) && n.id === id && validPosition(n));
      if (n.portal != null) check(typeof n.portal === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(n.portal) && !n.figure && n.type !== "junction");
      if (n.figure != null) {
        check(typeof n.figure === "string" && Object.hasOwn(figures, n.figure) && typeof n.text === "string");
        if (n.gradient != null) {
          const g = n.gradient;
          check(object(g) && finite(g.angle) && g.angle >= 0 && g.angle <= 360 && Array.isArray(g.stops) && g.stops.length >= 2 && g.stops.length <= 5);
          for (const stop of g.stops) check(object(stop) && finite(stop.at) && stop.at >= 0 && stop.at <= 100 && typeof stop.color === "string" && /^#[a-f0-9]{6}$/i.test(stop.color));
        }
        if (n.edgeWidth != null) check(finite(n.edgeWidth) && [1, 2, 3, 4, 6, 8].includes(n.edgeWidth));
        if (n.edgeDash != null) check(n.edgeDash === "8 5" || n.edgeDash === "2 4");
        if (n.cornerRound != null) check(finite(n.cornerRound) && n.cornerRound >= 0 && n.cornerRound <= 100);
        n.showTitle = false;
      }
      if (n.stageColors != null) {
        check((n.figure === "funnel" || n.figure === "pyramid") && Array.isArray(n.stageColors) && n.stageColors.every((c) => c == null || c === "transparent" || typeof c === "string" && /^#[a-f0-9]{6}$/i.test(c)));
      }
      if (n.figure === "card") {
        check(n.reverse == null || object(n.reverse));
        for (const face of [n, n.reverse]) {
          if (!face) continue;
          check(typeof face.text === "string");
          check(face.photo == null || typeof face.photo === "string" && /^data:image\/(webp|png|jpeg);base64,[a-z0-9+/=]+$/i.test(face.photo));
          if (face.photoView != null) {
            const v = face.photoView;
            check(object(v) && finite(v.x) && finite(v.y) && (v.fit === void 0 || v.fit === "contain" || v.fit === "cover" || v.fit === "fill") && finite(v.zoom) && v.zoom >= 0.05 && v.zoom <= 20 && finite(v.angle) && [0, 90, 180, 270].includes(v.angle));
            if (v.crop != null) {
              check(Array.isArray(v.crop) && v.crop.length === 4 && v.crop.every(finite));
              const [l, t, r, b] = v.crop;
              check(l >= 0 && t >= 0 && r <= 1 && b <= 1 && r - l >= 1e-3 && b - t >= 1e-3);
            }
          }
          if (face.ink != null) {
            records(face.ink);
            for (const line of face.ink) {
              check(finite(line.weight) && line.weight > 0 && typeof line.color === "string");
              check(Array.isArray(line.points) && line.points.every((p) => Array.isArray(p) && finite(p[0]) && finite(p[1])));
            }
          }
        }
      }
      register("nodeIdCounter", Number(id.slice(1)));
      for (const value of [n.title, n.text]) check(value == null || typeof value === "string");
      for (const key of ["bar", "headerColor", "fontFamily", "fontSize", "fontColor"]) {
        check(n[key] == null || !/["<>;]/.test(String(n[key])));
      }
      for (const value of [n.w, n.h]) check(value == null || finite(value) && value > 0);
    }
    const endpoints = /* @__PURE__ */ new Set([...Object.keys(nodes), ...state.bgImages.map((img) => img.id)]);
    for (const wire of wires) {
      if (wire.free != null) {
        check(Array.isArray(wire.free) && wire.free.length === 2 && wire.free.every(validPosition));
        check(wire.from == null && wire.to == null && layers.some((l) => l.id === wire.layer));
      } else {
        check(typeof wire.from === "string" && typeof wire.to === "string");
        check(endpoints.has(wire.from) && endpoints.has(wire.to));
      }
      if (wire.via != null) check(Array.isArray(wire.via) && wire.via.every(validPosition));
      if (wire.handles != null) {
        records(wire.handles);
        for (const pair of wire.handles) for (const k of ["in", "out"]) check(pair[k] == null || validPosition(pair[k]));
      }
      check(wire.width == null || finite(wire.width) && wire.width > 0 && wire.width <= 32);
      check(wire.color == null || wire.color === "transparent" || typeof wire.color === "string" && /^#[0-9a-f]{6}$/i.test(wire.color));
      check(wire.label == null || typeof wire.label === "string" && wire.label.length <= 40);
      register("wireIdCounter", wire.id);
    }
    for (const img of state.bgImages) {
      check(typeof img.id === "string");
      check(/^img\d+$/.test(img.id) && validPosition(img));
      register("bgImageCounter", Number(img.id.slice(3)));
      check([img.w, img.h].every((v) => finite(v) && v > 0));
      check(typeof img.src === "string" && /^data:image\/[\w.+-]+;base64,[a-z0-9+/=]+$/i.test(img.src));
    }
    for (const stroke of state.pencilDrawings) {
      check(Array.isArray(stroke.points) && stroke.points.length > 0);
      check(stroke.size == null || finite(stroke.size) && stroke.size > 0);
      for (const p of stroke.points) check(Array.isArray(p) ? finite(p[0]) && finite(p[1]) : validPosition(p));
    }
    return state;
  }
  function incomingTrees(projects, id) {
    return projects.filter((p) => {
      if (p.trash || p.id === id || typeof p.data !== "string" || !p.data.includes('"portal"')) return false;
      try {
        const cards = JSON.parse(p.data).nodes;
        return Object.values(cards).some((card) => card?.portal === id);
      } catch {
        return false;
      }
    });
  }
  function reconnectCopies(ids, copies) {
    const map = new Map(ids.map((id, i) => [id, copies[i].id]));
    if (map.size !== copies.length || ids.some((id) => typeof id !== "string" || !id))
      throw new Error("Identificadores inválidos no backup");
    for (const p of copies) {
      for (const version of [p, ...p.history]) {
        if (!version.data.includes('"portal"')) continue;
        const state = JSON.parse(version.data);
        for (const card of Object.values(state.nodes)) {
          if (card.portal) card.portal = map.get(card.portal) ?? card.portal;
        }
        version.data = JSON.stringify(state);
      }
    }
  }
  function turn(p, pose, inverse = false) {
    const rad = (pose.angle || 0) * Math.PI / 180 * (inverse ? -1 : 1);
    const c = Math.cos(rad), s = Math.sin(rad);
    const h = pose.flipX ? -1 : 1, v = pose.flipY ? -1 : 1;
    const x = inverse ? p.x : p.x * h, y = inverse ? p.y : p.y * v;
    return { x: (x * c - y * s) * (inverse ? h : 1), y: (x * s + y * c) * (inverse ? v : 1) };
  }
  function rotatedRect(r, angle = 0) {
    if (!angle) return r;
    const rad = angle * Math.PI / 180, c = Math.abs(Math.cos(rad)), s = Math.abs(Math.sin(rad));
    const w = c * r.w + s * r.h, h = s * r.w + c * r.h;
    return { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h };
  }
  function unionRects(boxes) {
    let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity;
    for (const r of boxes) {
      x = Math.min(x, r.x);
      y = Math.min(y, r.y);
      right = Math.max(right, r.x + r.w);
      bottom = Math.max(bottom, r.y + r.h);
    }
    return { x, y, w: right - x, h: bottom - y };
  }
  const layoutGap = 16;
  function ordered(boxes, axis) {
    const cross = axis === "x" ? "y" : "x";
    return boxes.map((r, i) => ({ r, i })).sort((a, b) => a.r[axis] - b.r[axis] || a.r[cross] - b.r[cross]);
  }
  function layoutOffsets(boxes, axis, edge) {
    const dim = axis === "x" ? "w" : "h";
    const bounds = unionRects(boxes);
    if (edge !== "space") return boxes.map((r) => bounds[axis] - r[axis] + edge * (bounds[dim] - r[dim]));
    const offsets = boxes.map(() => 0);
    if (boxes.length < 2) return offsets;
    const sorted = ordered(boxes, axis);
    const available = bounds[dim] - boxes.reduce((sum, r) => sum + r[dim], 0);
    const gap = Math.max(layoutGap, available / (boxes.length - 1));
    let next = bounds[axis];
    for (const { r, i } of sorted) {
      offsets[i] = next - r[axis];
      next += r[dim] + gap;
    }
    return offsets;
  }
  function layoutMoves(boxes, axis, edge) {
    const offsets = layoutOffsets(boxes, axis, edge);
    const moves = offsets.map((d) => axis === "x" ? { x: d, y: 0 } : { x: 0, y: d });
    if (edge === "space") return moves;
    const cross = axis === "x" ? "y" : "x", dim = cross === "x" ? "w" : "h";
    let next = -Infinity;
    for (const { r, i } of ordered(boxes, cross)) {
      const start = Math.max(r[cross], next);
      moves[i][cross] = start - r[cross];
      next = start + r[dim] + layoutGap;
    }
    return moves;
  }
  function guideMatch(box, others, axis, custom, limit) {
    const dim = axis === "x" ? "w" : "h", cross = axis === "x" ? "y" : "x", span = axis === "x" ? "h" : "w";
    const start = box[axis], size = box[dim], end = start + size;
    let best;
    function offer(delta, line, gap) {
      if (Math.abs(delta) <= limit && (!best || Math.abs(delta) < Math.abs(best.delta))) best = { delta, line, gap };
    }
    function align(line) {
      offer(line - start, line);
      offer(line - end, line);
      offer(line - start - size / 2, line);
    }
    for (const pos of custom) align(pos);
    const row = [];
    for (const r of others) {
      align(r[axis]);
      align(r[axis] + r[dim] / 2);
      align(r[axis] + r[dim]);
      if (r[cross] <= box[cross] + box[span] && r[cross] + r[span] >= box[cross]) row.push(r);
    }
    row.sort((a, b) => a[axis] - b[axis]);
    for (let i = 1; i < row.length; i++) {
      const a = row[i - 1], b = row[i], left = a[axis] + a[dim], right = b[axis], gap = right - left;
      if (gap < 0) continue;
      if (gap >= size) {
        const space = (gap - size) / 2;
        offer(left + space - start, left + space, space);
      }
      const after = right + b[dim] + gap, before = a[axis] - gap;
      offer(after - start, after, gap);
      offer(before - end, before, gap);
    }
    return best;
  }
  exports.EditorHistory = EditorHistory;
  exports.assetKey = assetKey;
  exports.beautifyStroke = beautifyStroke;
  exports.captureDraft = captureDraft;
  exports.chooseSides = chooseSides;
  exports.commitProject = commitProject;
  exports.cubicPath = cubicPath;
  exports.distPtSeg = distPtSeg;
  exports.guideMatch = guideMatch;
  exports.historyLimit = historyLimit;
  exports.incomingTrees = incomingTrees;
  exports.layoutMoves = layoutMoves;
  exports.layoutOffsets = layoutOffsets;
  exports.normPts = normPts;
  exports.packDraft = packDraft;
  exports.parentOf = parentOf;
  exports.port = port;
  exports.project = project;
  exports.projectKey = projectKey;
  exports.projectSummary = projectSummary;
  exports.promoteFolders = promoteFolders;
  exports.reconnectCopies = reconnectCopies;
  exports.remember = remember;
  exports.retainBank = retainBank;
  exports.rotatedRect = rotatedRect;
  exports.serializeTree = serializeTree;
  exports.snapToGrid = snapToGrid;
  exports.snapshotOf = snapshotOf;
  exports.strokeBBox = strokeBBox;
  exports.strokeHitsPoint = strokeHitsPoint;
  exports.summaryKey = summaryKey;
  exports.transact = transact;
  exports.turn = turn;
  exports.unionRects = unionRects;
  exports.unpackProject = unpackProject;
  exports.unproject = unproject;
  exports.validateTree = validateTree;
  exports.writeSummary = writeSummary;
  Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
  return exports;
})({});
