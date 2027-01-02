import {
  trustedPreviewApiHeaders,
  trustedPreviewApiOrigin,
  usesTrustedPreviewApi,
} from "@/lib/trustedPreview.server";

export const dynamic = "force-dynamic";

async function proxy(
  request: Request,
  context: { params: Promise<{ resource: string[] }> },
) {
  if (!usesTrustedPreviewApi()) {
    return new Response(null, { status: 404 });
  }
  const { resource } = await context.params;
  const healthPath =
    resource.length === 1 &&
    ["health", "ready", "metrics"].includes(resource[0] ?? "");
  const apiPath =
    resource.length >= 3 && resource[0] === "api" && resource[1] === "v1";
  if (
    (!healthPath && !apiPath) ||
    resource.some((part) => part === "." || part === ".." || /[\\/]/.test(part))
  ) {
    return new Response(null, { status: 404 });
  }
  const origin = process.env.INDISCREENER_API_ORIGIN;
  if (!origin)
    return Response.json(
      { error: "Preview API origin is unavailable." },
      { status: 503 },
    );

  try {
    const base = trustedPreviewApiOrigin(origin);
    if (!base) {
      return Response.json(
        { error: "Invalid Preview API origin." },
        { status: 503 },
      );
    }
    const upstream = new URL(
      "/" + resource.map(encodeURIComponent).join("/"),
      base,
    );
    upstream.search = new URL(request.url).search;
    const headers = await trustedPreviewApiHeaders();
    for (const name of [
      "authorization",
      "x-api-key",
      "content-type",
      "accept",
    ]) {
      const value = request.headers.get(name);
      if (value !== null) headers.set(name, value);
    }
    const result = await fetch(upstream, {
      method: request.method,
      headers,
      cache: "no-store",
      redirect: "manual",
      signal: request.signal,
      ...(request.method === "GET" || request.method === "HEAD"
        ? {}
        : { body: await request.arrayBuffer() }),
    });
    if (result.status >= 300 && result.status < 400) {
      return Response.json(
        { error: "Protected Preview API authentication failed." },
        { status: 502 },
      );
    }
    const resultHeaders = new Headers({ "Cache-Control": "no-store" });
    for (const name of [
      "content-type",
      "retry-after",
      "x-request-id",
      "x-sebi-disclaimer",
    ]) {
      const value = result.headers.get(name);
      if (value !== null) resultHeaders.set(name, value);
    }
    return new Response(
      request.method === "HEAD" || result.status === 204 ? null : result.body,
      { status: result.status, headers: resultHeaders },
    );
  } catch {
    return Response.json(
      { error: "Protected Preview API unavailable." },
      { status: 502 },
    );
  }
}

export {
  proxy as GET,
  proxy as HEAD,
  proxy as POST,
  proxy as PUT,
  proxy as PATCH,
  proxy as DELETE,
};
