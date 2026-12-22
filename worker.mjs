export async function handleRequest(request, env, fetchImpl = fetch) {
  const url = new URL(request.url);

  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    if (!env.API_ORIGIN) {
      return Response.json(
        { success: false, message: 'The API service is not configured for this preview.' },
        { status: 503 }
      );
    }

    const apiOrigin = new URL(env.API_ORIGIN);
    const apiUrl = new URL(`${url.pathname}${url.search}`, apiOrigin);
    return fetchImpl(new Request(apiUrl, request));
  }

  return env.ASSETS.fetch(request);
}

export default {
  fetch(request, env) {
    return handleRequest(request, env);
  }
};
