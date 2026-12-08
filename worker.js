const BACKEND_ORIGIN = "https://svet-dlya-tebya-checker.kolaprokopenko8.workers.dev";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Проверка работоспособности Worker
    if (url.pathname === "/api/health") {
      return Response.json({
        ok: true,
        worker: "svet-dlya-tebya",
        message: "Worker is running"
      });
    }

    // Перенаправление API на основной чекер
    if (url.pathname.startsWith("/api/")) {
      const backendUrl = new URL(url.pathname + url.search, BACKEND_ORIGIN);
      return fetch(new Request(backendUrl, request));
    }

    // Отображение сайта
    return env.ASSETS.fetch(request);
  }
};
