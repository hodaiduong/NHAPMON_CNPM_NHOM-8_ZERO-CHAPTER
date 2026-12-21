const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const app = require('../server');

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

async function get(path) {
  const response = await fetch(`${baseUrl}${path}`);
  assert.equal(response.status, 200);
  return response.json();
}

test('seeded stories expose covers and approximately one hundred readable chapters', async () => {
  const stories = await get('/api/stories');
  assert.equal(stories.length, 10);
  const genres = await get('/api/genres');
  assert.deepEqual(await get('/api/stories/genres'), genres);
  const genre = genres.find(g => stories[0].genres.includes(g.name));
  const filtered = await get('/api/stories/genre/' + genre.id);
  assert.deepEqual(filtered.map(b => b.id), stories.filter(b => b.genres.includes(genre.name)).map(b => b.id));
  assert.ok(stories.filter(story => story.id > 4).length >= 6);
  assert.ok(stories.filter(story => story.id > 4).every(story =>
    /^https:\/\/www\.gstatic\.com\/webp\/gallery\/[1-5]\.jpg$/.test(story.cover)
  ));

  const chapterCounts = await Promise.all(stories.map(async story => {
    const listedChapters = await get(`/api/stories/${story.id}/chapters`);
    assert.ok(listedChapters.length >= 1);
    const chapter = await get(`/api/chapters/${listedChapters[0].id}`);
    assert.equal(chapter.title, listedChapters[0].title);
    assert.ok(chapter.text.length > 0);
    assert.equal(chapter.items[0].content, chapter.text);
    assert.equal(chapter.items.length, 1 + chapter.pages.length);
    if (story.id > 4) assert.ok(chapter.pages.length > 0);
    assert.ok(chapter.pages.every(url =>
      /^https:\/\/www\.gstatic\.com\/webp\/gallery\/[1-5]\.jpg$/.test(url)
    ));
    return listedChapters.length;
  }));
  assert.equal(chapterCounts.reduce((sum, count) => sum + count, 0), 100);
});
