const BACKEND_ORIGIN = "https://svet-dlya-tebya-checker.kolaprokopenko8.workers.dev";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Проверка самого Worker
    if (url.pathname === "/api/health") {
      return Response.json({
        ok: true,
        worker: "svet-dlya-tebya"
      });
    }

    // Диагностика соединения с основным чекером
    if (url.pathname === "/api/proxy-check") {
      try {
        const response = await fetch(
          BACKEND_ORIGIN + "/api/schedule",
          { headers: { "Accept": "application/json" } }
        );

        const body = await response.text();

        return Response.json({
          ok: response.ok,
          backendStatus: response.status,
          contentType: response.headers.get("content-type"),
          bodyPreview: body.slice(0, 1500)
        });
      } catch (error) {
        return Response.json({
          ok: false,
          error: String(error)
        }, { status: 502 });
      }
    }

    // Проксирование остальных API-запросов
    if (url.pathname.startsWith("/api/")) {
      const backendUrl = new URL(
        url.pathname + url.search,
        BACKEND_ORIGIN
      );

      try {
        return await fetch(new Request(backendUrl, request));
      } catch (error) {
        return Response.json({
          ok: false,
          error: String(error)
        }, { status: 502 });
      }
    }

    // Статические файлы сайта
    return env.ASSETS.fetch(request);
  }
};
