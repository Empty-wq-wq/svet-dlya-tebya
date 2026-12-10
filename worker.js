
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

    // Диагностика опубликованного HTML
    if (url.pathname === "/api/debug-html") {
      try {
        const response = await env.ASSETS.fetch(
          new Request(new URL("/index.html", request.url))
        );

        const html = await response.text();

        return Response.json({
          diagnostic: "frontend-assets",
          status: response.status,
          contentType: response.headers.get("content-type"),
          hasNewHomeIntro: html.includes('class="home-intro"'),
          hasNewComplimentCard: html.includes('class="compliment-card"'),
          hasNewScheduleOverview: html.includes('class="schedule-overview'),
          hasCssV5: html.includes("style.css?v=5"),
          htmlLength: html.length
        });
      } catch (error) {
        return Response.json({
          diagnostic: "frontend-assets",
          ok: false,
          error: String(error)
        }, { status: 500 });
      }
    }

    // Диагностика CSS — новая проверка
    if (url.pathname === "/api/debug-css") {
      try {
        const cssUrl = new URL("/style.css?v=5", request.url);
        const response = await env.ASSETS.fetch(
          new Request(cssUrl)
        );

        const body = await response.text();

        return Response.json({
          diagnostic: "css-assets",
          status: response.status,
          contentType: response.headers.get("content-type"),
          bodyLength: body.length,
          looksLikeCss: body.includes(":root") || body.includes("body {"),
          looksLikeHtml: body.trimStart().startsWith("<!DOCTYPE html>") ||
                         body.trimStart().startsWith("<html"),
          bodyPreview: body.slice(0, 500)
        });
      } catch (error) {
        return Response.json({
          diagnostic: "css-assets",
          ok: false,
          error: String(error)
        }, { status: 500 });
      }
    }

    // Диагностика соединения с backend
    if (url.pathname === "/api/proxy-check") {
      try {
        const response = await fetch(
          BACKEND_ORIGIN + "/api/schedule",
          {
            headers: {
              "Accept": "application/json"
            }
          }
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
        return await fetch(
          new Request(backendUrl, request)
        );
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
