const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizedSeries, rankedAssets } = require('../workspace');
const { bindSegmentKeys } = require('../ui-utils');

test('观察窗口先按交易日截取，再排除缺失值，切换周期不改写历史', () => {
  const series = Object.freeze({
    dates: Object.freeze(['a', 'b', null, 'd', 'e', 'f']),
    market: Object.freeze([10, NaN, 25, null, 40, 50])
  });
  assert.deepEqual(normalizedSeries(series, 4), [{date:'e', value:100}, {date:'f', value:125}]);
  assert.deepEqual(normalizedSeries(series, 1), [{date:'f', value:100}]);
  assert.deepEqual(normalizedSeries(series, 99), [
    {date:'a', value:100}, {date:'e', value:400}, {date:'f', value:500}
  ]);
  assert.deepEqual(normalizedSeries({ dates:['a','b','c'], market:[-1, 0, Infinity] }, 3), []);
});

test('排行榜按所选列过滤缺失值，保留零值和同分顺序，不改写原数组', () => {
  const rows = Object.freeze([
    {code:'a', amount:null, pct:1}, {code:'b', amount:0, pct:-2},
    {code:'c', amount:5, pct:NaN}, {code:'d', amount:7, pct:0}, {code:'e', amount:2, pct:1}
  ]);
  const order = key => rankedAssets(rows, key).map(row => row.code);
  assert.deepEqual(order('amount'), ['d','c','e','b']);
  assert.deepEqual(order('rise'), ['a','e','d','b']);
  assert.deepEqual(order('fall'), ['b','d','a','e']);
  assert.deepEqual(rankedAssets([], 'fall'), []);
  assert.equal(rankedAssets(Array(9).fill(rows[0]), 'rise').length, 7);
});

test('分段按钮键盘操作不干扰浏览器快捷键和其他控件', () => {
  const events = [], buttons = [0,1,2,3].map(i => ({
    hidden:i === 1, disabled:i === 2, getAttribute:() => null,
    click:() => events.push('click' + i), focus:() => events.push('focus' + i)
  }));
  const listeners = [];
  const group = { querySelectorAll:() => buttons, addEventListener:(key, handler) => listeners.push(handler) };
  bindSegmentKeys(group);
  bindSegmentKeys(group);
  assert.equal(listeners.length, 1);
  const press = (key, opts = {}) => listeners[0]({key, target:buttons[0], preventDefault:() => events.push(key), ...opts});
  press('ArrowLeft', {shiftKey:true});
  press('ArrowRight', {target:buttons[1]});
  press('Home', {target:{}});
  press('Tab');
  press('Enter');
  assert.deepEqual(events, []);
  press('ArrowLeft');
  press('ArrowRight', {target:buttons[3]});
  assert.deepEqual(events, ['ArrowLeft','focus3','click3','ArrowRight','focus0','click0']);
});
