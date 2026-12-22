process.env.NODE_ENV = 'test';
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

async function request(path, { identity, cookie: sessionCookie, method = 'GET', body } = {}) {
  let cookie = sessionCookie;
  if (identity) {
    const login = await fetch(`${baseUrl}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identity })
    });
    assert.equal(login.status, 200);
    cookie = login.headers.get('set-cookie').split(';')[0];
  }
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  return {
    status: response.status,
    data: response.status === 204 ? null : await response.json(),
    cookie: response.headers.get('set-cookie')?.split(';')[0] || cookie
  };
}

test('role permissions protect stories, chapters, comments, members, and role assignment', async () => {
  assert.equal((await request('/api/auth/demo-login', {
    method: 'POST',
    body: {}
  })).status, 400);
  assert.equal((await request('/api/auth/demo-login', {
    method: 'POST'
  })).status, 400);
  assert.equal((await request('/api/auth/demo-login', {
    method: 'POST',
    body: { identity: 'unknown' }
  })).status, 400);

  assert.equal((await request('/api/stories', {
    method: 'POST',
    body: { title: 'No session', author: 'Guest', genres: [1] }
  })).status, 401);

  const ownerUpdate = await request('/api/stories/1', {
    identity: 'uploader',
    method: 'PUT',
    body: { title: 'Updated by owner', author: 'Vong Ngữ', genres: [1] }
  });
  assert.equal(ownerUpdate.status, 200);

  const otherStoryUpdate = await request('/api/stories/2', {
    identity: 'uploader',
    method: 'PUT',
    body: { title: 'Unauthorized edit', author: 'Author', genres: [1] }
  });
  assert.equal(otherStoryUpdate.status, 403);

  const createdStory = await request('/api/stories', {
    identity: 'uploader',
    method: 'POST',
    body: { title: 'Uploader story', author: 'Uploader', genres: [1] }
  });
  assert.equal(createdStory.status, 201);
  const storyId = createdStory.data.data.id;

  const secondOwnedStory = await request('/api/stories', {
    identity: 'uploader',
    method: 'POST',
    body: { title: 'Second owned story', author: 'Uploader', genres: [1] }
  });
  assert.equal((await request(`/api/stories/${secondOwnedStory.data.data.id}`, {
    identity: 'uploader',
    method: 'DELETE'
  })).status, 200);

  const ownChapter = await request(`/api/stories/${storyId}/chapters`, {
    identity: 'uploader',
    method: 'POST',
    body: { chapterNumber: 1, title: 'Chapter', content: 'Text' }
  });
  assert.equal(ownChapter.status, 201);
  assert.equal((await request(`/api/stories/${storyId}/chapters`, {
    identity: 'uploader',
    method: 'POST',
    body: { chapterNumber: 1, title: 'Duplicate chapter', content: 'Duplicate' }
  })).status, 409);
  assert.equal((await request(`/api/stories/${storyId}/chapters`, {
    identity: 'uploader',
    method: 'POST',
    body: { chapterNumber: 1.5, title: 'Fractional chapter', content: 'Invalid' }
  })).status, 400);
  const beforeBulkCount = (await request(`/api/stories/${storyId}/chapters`)).data.length;
  assert.equal((await request(`/api/stories/${storyId}/chapters/bulk`, {
    identity: 'uploader',
    method: 'POST',
    body: { items: [
      { chapterNumber: 2, title: 'Valid chapter', content: 'Valid' },
      { chapterNumber: 2, title: 'Duplicate chapter', content: 'Invalid batch' }
    ] }
  })).status, 409);
  assert.equal((await request(`/api/stories/${storyId}/chapters`)).data.length, beforeBulkCount);
  assert.equal((await request(`/api/stories/${storyId}/chapters/reorder`, {
    identity: 'uploader',
    method: 'POST',
    body: { order: [ownChapter.data.data.id, ownChapter.data.data.id] }
  })).status, 400);

  const otherChapter = await request('/api/stories/2/chapters', {
    identity: 'uploader',
    method: 'POST',
    body: { chapterNumber: 2, title: 'Chapter', content: 'Text' }
  });
  assert.equal(otherChapter.status, 403);

  assert.equal((await request('/api/members', { identity: 'uploader' })).status, 403);
  assert.equal((await request('/api/auth/demo-identities/author/role', {
    identity: 'moderator',
    method: 'PUT',
    body: { role: 'superadmin' }
  })).status, 403);

  const modMembers = await request('/api/members', { identity: 'moderator' });
  assert.equal(modMembers.status, 200);
  assert.equal((await request('/api/stories/2', {
    identity: 'moderator',
    method: 'PUT',
    body: { title: 'Mod edit', author: 'Author', genres: [1] }
  })).status, 403);
  assert.equal((await request('/api/comments', {
    identity: 'uploader',
    method: 'POST',
    body: { storyId, chapterId: ownChapter.data.data.id, content: 'Owned story comment' }
  })).status, 201);
  assert.equal((await request('/api/reports', {
    identity: 'uploader',
    method: 'POST',
    body: { storyId, chapterId: ownChapter.data.data.id, type: 'typo', detail: 'Owned story report' }
  })).status, 201);
  assert.equal((await request(`/api/chapters/${ownChapter.data.data.id}`, {
    identity: 'moderator',
    method: 'DELETE'
  })).status, 200);
  assert.equal((await request(`/api/comments?storyId=${storyId}`)).data.length, 0);
  assert.equal((await request('/api/reports', { identity: 'moderator' })).data.data.some(item => item.storyId === storyId && item.chapterId === ownChapter.data.data.id), false);
  assert.equal((await request('/api/members/1/status', {
    identity: 'moderator',
    method: 'PATCH',
    body: { status: 'banned' }
  })).status, 200);
  assert.equal((await request(`/api/stories/${storyId}`, {
    identity: 'moderator',
    method: 'DELETE'
  })).status, 200);
  assert.equal((await request(`/api/comments?storyId=${storyId}`)).data.length, 0);
  assert.equal((await request('/api/reports', { identity: 'moderator' })).data.data.some(item => item.storyId === storyId), false);

  const comment = await request('/api/comments', {
    identity: 'moderator',
    method: 'POST',
    body: { storyId: 1, chapterId: 101, content: 'Violation candidate' }
  });
  assert.equal(comment.status, 201);
  assert.equal((await request('/api/comments', {
    identity: 'moderator',
    method: 'POST',
    body: { storyId: 1, chapterId: 101, content: 'x'.repeat(2001) }
  })).status, 400);
  assert.equal((await request(`/api/comments/${comment.data.data.id}`, {
    identity: 'uploader',
    method: 'DELETE'
  })).status, 403);
  assert.equal((await request(`/api/comments/${comment.data.data.id}`, {
    identity: 'moderator',
    method: 'DELETE'
  })).status, 200);

  const spamComment = await request('/api/comments', {
    identity: 'moderator',
    method: 'POST',
    body: { storyId: 1, chapterId: 101, content: 'Xem spoiler tại https://spam.example để mua acc' }
  });
  assert.equal(spamComment.status, 201);
  assert.deepEqual(spamComment.data.data.categories.sort(), ['spam', 'spoil']);

  const spamList = await request('/api/comments?category=spam');
  assert.equal(spamList.status, 200);
  assert.equal(spamList.data.some(item => item.categories.includes('spam')), true);
  assert.equal((await request('/api/comments?category=unknown')).status, 400);
  assert.equal((await request('/api/comments/bulk', {
    identity: 'moderator',
    method: 'DELETE',
    body: { ids: [spamComment.data.data.id, spamComment.data.data.id] }
  })).status, 400);
  assert.equal((await request('/api/comments/bulk', {
    identity: 'moderator',
    method: 'DELETE',
    body: { ids: [spamComment.data.data.id] }
  })).status, 200);

  const reports = await request('/api/reports', { identity: 'moderator' });
  assert.equal(reports.status, 200);
  assert.equal(reports.data.stats.total >= 1, true);
  assert.equal((await request('/api/reports/1', {
    identity: 'moderator',
    method: 'PATCH',
    body: { status: 'resolved', note: 'Test đã xử lý' }
  })).status, 200);

  const notification = await request('/api/notifications', {
    identity: 'superadmin',
    method: 'POST',
    body: { title: 'Thông báo test', message: 'Nội dung test', scope: 'all', priority: 'info' }
  });
  assert.equal(notification.status, 201);

  assert.equal((await request('/api/analytics?period=week', { identity: 'moderator' })).status, 200);
  assert.equal((await request('/api/finance', { identity: 'superadmin' })).status, 200);
  assert.equal((await request('/api/system', { identity: 'superadmin' })).status, 200);
  assert.equal((await request('/api/public/config')).status, 200);
  assert.equal((await request('/api/reports', {
    identity: 'uploader',
    method: 'POST',
    body: { storyId: 1, chapterId: 101, type: 'typo', detail: 'Có lỗi chính tả tại tên chương.' }
  })).status, 201);
  assert.equal((await request('/api/notifications', {
    identity: 'moderator',
    method: 'POST',
    body: { title: 'Thông báo Mod', message: 'Nội dung kiểm thử', scope: 'all' }
  })).status, 201);

  const registered = await request('/api/auth/register', {
    method: 'POST',
    body: { username: 'reader_test', name: 'Reader Test', email: 'reader.test@example.com', password: 'secret123' }
  });
  assert.equal(registered.status, 201);
  assert.equal(registered.data.authenticated, true);
  const memberCookie = registered.cookie;
  assert.equal((await request('/api/favorites', { cookie: memberCookie })).data.data.length, 0);
  assert.equal((await request('/api/favorites', {
    cookie: memberCookie,
    method: 'POST',
    body: { storyId: 1 }
  })).status, 200);
  assert.deepEqual((await request('/api/favorites', { cookie: memberCookie })).data.data, [1]);
  assert.equal((await request('/api/history', {
    cookie: memberCookie,
    method: 'PUT',
    body: { storyId: 1, chapterId: 101 }
  })).status, 200);
  const history = await request('/api/history', { cookie: memberCookie });
  assert.equal(history.data.data[0].storyTitle, 'Updated by owner');
  assert.equal(history.data.data[0].chapterId, 101);
  assert.equal((await request('/api/history', {
    cookie: memberCookie,
    method: 'PUT',
    body: { storyId: 1, chapterId: 999999 }
  })).status, 400);

  const roleChange = await request('/api/auth/demo-identities/author/role', {
    identity: 'superadmin',
    method: 'PUT',
    body: { role: 'moderator' }
  });
  assert.equal(roleChange.status, 200);
  assert.equal(roleChange.data.data.role, 'moderator');
  assert.equal((await request('/api/catalog/teams', {
    identity: 'superadmin',
    method: 'POST',
    body: { name: 'Test team' }
  })).status, 201);
});
