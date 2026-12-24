const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync(require.resolve('../app.js'), 'utf8');

function loaderHarness(hostname, fetchImpl) {
  const start = app.indexOf('  function withScript(src, key, cb) {');
  const end = app.indexOf('\n  var $ = function', start);
  assert.ok(start >= 0 && end > start, '应能提取真实 withScript 加载器');
  const context = vm.createContext({
    window: {location: {hostname}},
    fetch: fetchImpl,
    console: {warn() {}, error() {}},
  });
  vm.runInContext(`var _srcLoads = {};\n${app.slice(start, end)}`, context);
  return context;
}

test('新闻主源失败后明确通知调用方，并尝试另一站点镜像', async () => {
  const requested = [];
  const context = loaderHarness('xianhuixu.github.io', async url => {
    requested.push(url);
    throw new Error('simulated network failure');
  });
  const error = await new Promise(resolve => context.withScript('news.js', 'REITS_NEWS', resolve));
  assert.ok(error && error.name === 'Error', '失败必须传递错误，不能伪装成空数据');
  assert.deepEqual(requested, [
    'news.json',
    'https://reits-dashboard.pages.dev/news.json',
  ]);
});

test('临时故障后再次进入新闻栏目可重新加载并渲染所需数据', async () => {
  let fail = true;
  const context = loaderHarness('reits-dashboard.pages.dev', async url => {
    if (fail) throw new Error('temporary failure');
    return {
      ok: true,
      headers: {get: () => 'application/json'},
      text: async () => JSON.stringify({items: [{title: '恢复的新闻'}], tags: ['全部']}),
    };
  });
  const first = await new Promise(resolve => context.withScript('news.js', 'REITS_NEWS', resolve));
  assert.ok(first && first.name === 'Error');
  fail = false;
  const second = await new Promise(resolve => context.withScript('news.js', 'REITS_NEWS', resolve));
  assert.equal(second, null);
  assert.equal(context.window.REITS_NEWS.items[0].title, '恢复的新闻');
});

test('新闻加载失败时不永久标记栏目已初始化', () => {
  assert.match(app, /withScript\("news\.js", "REITS_NEWS", function \(err\) \{\s*if \(err\)/);
});
