const BACKEND_ORIGIN = "https://svet-dlya-tebya-checker.kolaprokopenko8.workers.dev";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Forward API calls to the existing backend Worker without changing it.
    if (url.pathname.startsWith("/api/")) {
      const backendUrl = new URL(url.pathname + url.search, BACKEND_ORIGIN);
      return fetch(new Request(backendUrl, request));
    }

    // Serve the static website files from this Worker version.
    return env.ASSETS.fetch(request);
  }
};
