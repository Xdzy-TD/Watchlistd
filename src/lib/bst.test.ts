import test from 'node:test';
import assert from 'node:assert/strict';
import { BST } from './bst';

test('empty BST invariants', () => {
  const tree = new BST<string>();
  assert.equal(tree.size(), 0);
  assert.equal(tree.height(), 0);
  assert.equal(tree.min(), null);
  assert.equal(tree.max(), null);
  assert.deepEqual(tree.inOrder(), []);
  assert.deepEqual(tree.reverseInOrder(10), []);
  assert.deepEqual(tree.rangeSearch(0, 100), []);
});

test('insert order, inOrder, reverseInOrder with limit, min, max, and height', () => {
  const tree = new BST<string>();
  const entries: Array<[number, string]> = [
    [50, 'fifty'],
    [25, 'twenty-five'],
    [75, 'seventy-five'],
    [10, 'ten'],
    [35, 'thirty-five'],
    [60, 'sixty'],
    [90, 'ninety'],
  ];
  for (const [k, v] of entries) {
    assert.equal(tree.insert(k, v), true);
  }

  assert.equal(tree.size(), 7);
  assert.equal(tree.height(), 3);
  assert.equal(tree.min()?.key, 10);
  assert.equal(tree.max()?.key, 90);
  assert.deepEqual(tree.inOrder(), [
    'ten',
    'twenty-five',
    'thirty-five',
    'fifty',
    'sixty',
    'seventy-five',
    'ninety',
  ]);
  assert.deepEqual(tree.reverseInOrder(3), ['ninety', 'seventy-five', 'sixty']);
  assert.deepEqual(tree.reverseInOrder(0), []);
});

test('ignores duplicate keys without altering size or stored value', () => {
  const tree = new BST<string>();
  assert.equal(tree.insert(42, 'original'), true);
  assert.equal(tree.insert(42, 'duplicate'), false);
  assert.equal(tree.size(), 1);
  assert.deepEqual(tree.inOrder(), ['original']);
});

test('handles composite tie-breaking keys accurately', () => {
  const tree = new BST<{ id: number; score: number }>();
  const score = 0.85;
  const k1 = Math.round(score * 1_000_000) * 1_000_000 + 101;
  const k2 = Math.round(score * 1_000_000) * 1_000_000 + 204;
  const k3 = Math.round(score * 1_000_000) * 1_000_000 + 55;

  tree.insert(k1, { id: 101, score });
  tree.insert(k2, { id: 204, score });
  tree.insert(k3, { id: 55, score });

  assert.equal(tree.size(), 3);
  assert.deepEqual(
    tree.reverseInOrder().map((v) => v.id),
    [204, 101, 55]
  );
});

test('rangeSearch returns exact inclusive bounds in ascending key order', () => {
  const tree = new BST<number>();
  for (const n of [50, 20, 80, 10, 30, 70, 90, 25, 35, 65, 75]) {
    tree.insert(n, n);
  }
  assert.deepEqual(tree.rangeSearch(25, 70), [25, 30, 35, 50, 65, 70]);
  assert.deepEqual(tree.rangeSearch(95, 120), []);
  assert.deepEqual(tree.rangeSearch(70, 25), []);
});

test('handles 10,000 random nodes iteratively without stack overflow', () => {
  const tree = new BST<number>();
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  const keys = Array.from({ length: 10_000 }, (_, i) => i + 1);
  for (let i = keys.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = keys[i];
    keys[i] = keys[j];
    keys[j] = tmp;
  }

  for (const key of keys) {
    tree.insert(key, key);
  }

  assert.equal(tree.size(), 10_000);
  assert.equal(tree.min()?.key, 1);
  assert.equal(tree.max()?.key, 10_000);
  assert.ok(
    tree.height() < 50,
    `Expected shuffled 10,000-node BST height < 50, got ${tree.height()}`
  );

  const topFive = tree.reverseInOrder(5);
  assert.deepEqual(topFive, [10_000, 9999, 9998, 9997, 9996]);

  const slice = tree.rangeSearch(4500, 4505);
  assert.deepEqual(slice, [4500, 4501, 4502, 4503, 4504, 4505]);
});
