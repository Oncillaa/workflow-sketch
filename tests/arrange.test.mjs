import test from 'node:test';
import assert from 'node:assert/strict';
import { arrange } from '../src/arrange.js';
import { example } from '../src/demo.js';
import { blank, BOARD, validate } from '../src/model.js';
function noOverlap(doc) {
  for (let i = 0; i < doc.nodes.length; i++) for (let j = i + 1; j < doc.nodes.length; j++) {
    const a = doc.nodes[i],
      b = doc.nodes[j];
    assert(Math.abs(a.x - b.x) >= BOARD.nodeWidth || Math.abs(a.y - b.y) >= BOARD.nodeHeight, 'overlapping ' + a.id + ' / ' + b.id);
  }
}
test('arrangement is deterministic, nonmutating and retains link and text data', () => {
  const d = example(),
    out = arrange(d);
  assert.deepEqual(arrange(d), out);
  assert.deepEqual(out.edges, d.edges);
  assert.equal(out.nodes[0].note, d.nodes[0].note);
  assert.equal(d.nodes[0].x, 96);
  noOverlap(out);
});
test('empty, isolated and cyclic components can be arranged', () => {
  assert.deepEqual(arrange(blank()), blank());
  const d = example();
  d.edges = [{
    id: 'e1',
    from: 'n1',
    to: 'n2',
    label: ''
  }, {
    id: 'e2',
    from: 'n2',
    to: 'n1',
    label: ''
  }];
  noOverlap(arrange(d));
});
test('a 100-node chain and a 100-node star both fit the bounded canvas without overlap', () => {
  const nodes = Array.from({
    length: 100
  }, (_, i) => ({
    id: 'n' + (i + 1),
    kind: 'action',
    label: 'Step ' + i,
    note: '',
    x: 0,
    y: 0
  }));
  for (const star of [false, true]) {
    const edges = nodes.slice(1).map((n, i) => ({
      id: 'e' + (i + 1),
      from: star ? 'n1' : nodes[i].id,
      to: n.id,
      label: ''
    }));
    const arranged = arrange({
      ...blank(),
      nodes,
      edges
    });
    noOverlap(arranged);
    assert.deepEqual(validate(arranged), arranged);
  }
});
