/* global afterEach */
// react-test-renderer không tự gỡ cây như Testing Library: timer của FlatList chạy tiếp sau khi test
// xong, ghi log muộn và Jest thoát mã 1 dù mọi test đạt.
const renderer = require('react-test-renderer');

const create = renderer.create;
const mounted = new Set();
renderer.create = (...args) => {
  const tree = create(...args);
  mounted.add(tree);
  return tree;
};

afterEach(() => {
  renderer.act(() => mounted.forEach((tree) => tree.unmount()));
  mounted.clear();
});
