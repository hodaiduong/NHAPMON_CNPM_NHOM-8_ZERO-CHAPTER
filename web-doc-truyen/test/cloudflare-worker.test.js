const assert = require('node:assert/strict');
const { test } = require('node:test');

async function loadWorker() {
  return import('../../worker.mjs');
}

test('Worker serves the root page from the static asset binding', async () => {
  const { handleRequest } = await loadWorker();
  const request = new Request('https://preview.example.com/');
  let assetRequest;
  const response = new Response('admin page');

  const result = await handleRequest(request, {
    ASSETS: {
      fetch: incomingRequest => {
        assetRequest = incomingRequest;
        return response;
      }
    }
  });

  assert.equal(result, response);
  assert.equal(assetRequest, request);
});

test('Worker reports an unconfigured API instead of returning the admin HTML', async () => {
  const { handleRequest } = await loadWorker();
  const result = await handleRequest(
    new Request('https://preview.example.com/api/stories'),
    { ASSETS: { fetch: () => new Response('unexpected asset') } }
  );

  assert.equal(result.status, 503);
  assert.deepEqual(await result.json(), {
    success: false,
    message: 'The API service is not configured for this preview.'
  });
});

test('Worker proxies API requests to the configured server origin', async () => {
  const { handleRequest } = await loadWorker();
  let proxiedRequest;
  const response = Response.json([{ id: 1 }]);

  const result = await handleRequest(
    new Request('https://preview.example.com/api/stories?search=zero'),
    { API_ORIGIN: 'https://api.example.com', ASSETS: { fetch() {} } },
    async request => {
      proxiedRequest = request;
      return response;
    }
  );

  assert.equal(result, response);
  assert.equal(proxiedRequest.url, 'https://api.example.com/api/stories?search=zero');
});
