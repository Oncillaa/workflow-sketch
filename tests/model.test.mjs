import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LIMIT, BOARD, History, addNode, changeNode, removeNode, addEdge, changeEdge, removeEdge, rename, bounded, blank, fromJSON, toJSON, validate } from '../src/model.js';
import { example } from '../src/demo.js';
import { route, wrapMeasured, bounds, zoomBox } from '../src/layout.js';
import { translate, errorMessage } from '../src/copy.js';
const sample = example(),
  fresh = () => structuredClone(sample);
const codeIs = code => error => error.code === code;
test('English synthetic example parses exactly as the downloadable exhibit', async () => {
  const raw = await readFile(new URL('../examples/editorial.workflow.json', import.meta.url), 'utf8');
  assert.deepEqual(fromJSON(raw), sample);
  assert.deepEqual([sample.nodes.length, sample.edges.length], [6, 6]);
});
test('Russian sample uses its own text with the same relationships', () => {
  const ru = example('ru');
  assert.equal(ru.title, 'Редакционный цикл');
  assert.equal(ru.nodes[2].label, 'Всё готово?');
  assert.deepEqual(ru.edges.map(e => [e.from, e.to]), sample.edges.map(e => [e.from, e.to]));
});
test('JSON import/export retains explicitly authored Unicode text, even when it resembles markup', () => {
  const doc = changeNode(sample, 'n3', {
    label: '<условие> & 💡',
    note: 'Вопрос “как?”'
  });
  assert.deepEqual(fromJSON('\uFEFF' + toJSON(doc)), doc);
});
test('unknown content is dropped, rather than promoted into SVG attributes', () => {
  const d = fresh();
  d.unrelated = 'ignored';
  d.nodes[0].customAttribute = 'not used';
  const c = validate(d);
  assert(!('unrelated' in c));
  assert(!('customAttribute' in c.nodes[0]));
});
test('each node type gets a stable unique ID and a bounded position', () => {
  let doc = blank();
  const seen = new Set();
  for (const kind of ['start', 'action', 'decision', 'end']) {
    const r = addNode(doc, kind, kind, {
      x: -25.5,
      y: 88888
    });
    assert(!seen.has(r.id));
    seen.add(r.id);
    doc = r.doc;
    assert.equal(doc.nodes.at(-1).x, 0);
    assert.equal(doc.nodes.at(-1).y, BOARD.height - BOARD.nodeHeight);
  }
  assert.equal(doc.nodes.length, 4);
});
test('node editing does not mutate prior snapshots or change IDs', () => {
  const s = changeNode(sample, 'n2', {
    kind: 'decision',
    id: 'n9',
    label: 'Ready?',
    x: 517.6
  });
  assert.equal(s.nodes[1].x, 518);
  assert.equal(s.nodes[1].id, 'n2');
  assert.equal(s.nodes[1].kind, 'decision');
  assert.equal(sample.nodes[1].kind, 'action');
});
test('deleting a node removes all and only attached directed links', () => {
  const next = removeNode(sample, 'n3');
  assert.equal(next.nodes.length, 5);
  assert.equal(next.edges.length, 3);
  assert(next.edges.every(e => e.from !== 'n3' && e.to !== 'n3'));
  assert.deepEqual(sample.edges.length, 6);
});
test('ordinary cycles and the opposite direction are allowed; exact duplicate and self-links are not', () => {
  const next = addEdge(sample, 'n2', 'n1', 'back');
  assert.equal(next.doc.edges.at(-1).to, 'n1');
  assert.throws(() => addEdge(sample, 'n1', 'n2'), codeIs('duplicateEdge'));
  assert.throws(() => addEdge(sample, 'n3', 'n3'), codeIs('selfEdge'));
});
test('retargeting an edge checks target existence, self-links and duplicates', () => {
  assert.throws(() => changeEdge(sample, 'e1', {
    to: 'n999'
  }), codeIs('danglingEdge'));
  assert.throws(() => changeEdge(sample, 'e1', {
    to: 'n1'
  }), codeIs('selfEdge'));
  assert.throws(() => changeEdge(sample, 'e1', {
    from: 'n2',
    to: 'n3'
  }), codeIs('duplicateEdge'));
  const d = changeEdge(sample, 'e1', {
    label: 'gate'
  });
  assert.equal(d.edges[0].label, 'gate');
  assert.equal(removeEdge(d, 'e1').edges.length, 5);
});
test('malformed or unsupported documents are rejected with readable error kinds', () => {
  for (const s of ['{', '[', '']) assert.throws(() => fromJSON(s), codeIs('invalidJson'));
  for (const d of [null, [], {}, {
    format: 'other'
  }]) assert.throws(() => validate(d), codeIs('invalidFormat'));
  assert.throws(() => fromJSON('я'.repeat(LIMIT.bytes / 2 + 1)), codeIs('fileSize'));
});
test('IDs cannot collide or inject attribute syntax', () => {
  for (const f of [d => d.nodes[0].id = d.nodes[1].id, d => d.nodes[0].id = 'n1<demo>', d => d.nodes[0].id = '__proto__']) {
    const d = fresh();
    f(d);
    assert.throws(() => validate(d), codeIs('invalidNodeId'));
  }
  const d = fresh();
  d.edges[0].id = d.edges[1].id;
  assert.throws(() => validate(d), codeIs('invalidEdgeId'));
});
test('wrong types, out-of-range numbers, hidden controls and length are rejected', () => {
  for (const [fn, code] of [[d => d.title = ' ', 'invalidTitle'], [d => d.nodes[0].kind = 'script', 'invalidKind'], [d => d.nodes[0].x = 0.1, 'invalidPosition'], [d => d.nodes[0].y = Infinity, 'invalidPosition'], [d => d.nodes[0].x = BOARD.width, 'invalidPosition'], [d => d.nodes[0].label = 'a\u202eb', 'invalidNodeText'], [d => d.nodes[0].label = '😀'.repeat(65), 'invalidNodeText'], [d => d.edges[0].label = 'a\nb', 'invalidEdgeText'], [d => d.edges[0].to = 'n999', 'danglingEdge']]) {
    const d = fresh();
    fn(d);
    assert.throws(() => validate(d), codeIs(code));
  }
});
test('hard node and link limit are checked before iterating oversized arrays', () => {
  const d = fresh();
  d.nodes = Array(LIMIT.nodes + 1).fill({});
  assert.throws(() => validate(d), codeIs('nodeLimit'));
  const g = fresh();
  g.edges = Array(LIMIT.edges + 1).fill({});
  assert.throws(() => validate(g), codeIs('edgeLimit'));
});
test('editing history supports undo, redo, branch reset and no-op suppression', () => {
  const h = new History(sample);
  assert(!h.canUndo);
  assert(!h.commit(sample));
  h.commit(rename(h.doc, 'Second'));
  h.commit(rename(h.doc, 'Third'));
  assert(h.undo());
  assert.equal(h.doc.title, 'Second');
  assert(h.redo());
  assert.equal(h.doc.title, 'Third');
  h.undo();
  h.commit(rename(h.doc, 'Alternative'));
  assert(!h.canRedo);
});
test('history has a finite capacity and does not change document after failed validation', () => {
  const h = new History(sample);
  for (let n = 0; n < LIMIT.history + 10; n++) h.commit(rename(h.doc, 'Version ' + n));
  let count = 0;
  while (h.undo()) count++;
  assert.equal(count, LIMIT.history);
  const old = h.doc;
  assert.throws(() => h.commit(null));
  assert.deepEqual(h.doc, old);
});
test('different orientations produce finite orthogonal routes and labels', () => {
  for (const [dx, dy] of [[300, 0], [-300, 0], [0, 200], [0, -200], [-290, -160], [280, 180], [0, 0], [188, 0]]) {
    const a = {
        x: 400,
        y: 400
      },
      b = {
        x: 400 + dx,
        y: 400 + dy
      },
      r = route(a, b);
    assert(r.d.startsWith('M'));
    assert(!r.d.includes('NaN'));
    assert(r.points.length >= 2);
    assert(r.points.every(p => p.every(Number.isFinite)));
  }
});
test('view bounds include nodes and routed labels; zoom is bounded and anchored', () => {
  const box = bounds(sample);
  for (const n of sample.nodes) {
    assert(box.x <= n.x && box.y <= n.y);
    assert(box.x + box.w >= n.x + BOARD.nodeWidth);
  }
  const center = {
    x: box.x + box.w * .33,
    y: box.y + box.h * .4
  };
  const z = zoomBox(box, .75, center);
  assert(Math.abs((center.x - z.x) / z.w - .33) < 1e-8);
  assert.equal(zoomBox(box, .0000001).w, 270);
  assert.equal(zoomBox(box, 500).w, 2700);
  assert.equal(bounds(blank()).w, 1100);
});
test('long labels wrap with Unicode-safe truncation and meaningful ellipsis', () => {
  const measure = s => Array.from(s).length;
  assert.deepEqual(wrapMeasured('Short', 15, measure), ['Short']);
  const lines = wrapMeasured('One long label which is longer than two lines and should visually shorten', 15, measure);
  assert.equal(lines.length, 2);
  assert(lines[1].endsWith('…'));
  assert(wrapMeasured('😀'.repeat(40), 10, measure)[1].endsWith('…'));
});
test('bounded input positioning and localized errors are deterministic', () => {
  assert.deepEqual(bounded({
    x: 3.4,
    y: 3.8
  }), {
    x: 3,
    y: 4
  });
  assert.equal(translate('Add node', 'ru'), 'Добавить узел');
  assert.match(errorMessage({
    code: 'duplicateEdge'
  }, 'ru'), /уже есть/);
});
test('XML-incompatible lone surrogate / noncharacter labels rejected; emoji allowed', () => {
  for (const bad of ['a\ud800', 'a\udc01', 'a\uffff', 'a\ufffe']) assert.throws(() => changeNode(sample, 'n3', {
    label: bad
  }), codeIs('invalidNodeText'));
  assert.equal(changeNode(sample, 'n3', {
    label: '😀'
  }).nodes[2].label, '😀');
});
test('explicit null note and edge label are rejected instead of silently rewritten', () => {
  const d = fresh();
  d.nodes[0].note = null;
  assert.throws(() => validate(d), codeIs('invalidNodeText'));
  const e = fresh();
  e.edges[0].label = null;
  assert.throws(() => validate(e), codeIs('invalidEdgeText'));
});
test('physically touching or overlapping boxes still get orthogonal paths', () => {
  for (const [x, y] of [[188, 0], [0, 0], [187, 0], [0, 76]]) {
    const r = route({
      x: 0,
      y: 0
    }, {
      x,
      y
    });
    assert(r.points.every((p, i) => !i || p[0] === r.points[i - 1][0] || p[1] === r.points[i - 1][1]));
  }
});
