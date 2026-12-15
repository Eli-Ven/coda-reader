// All URLs come from the saved connection. No cookies, redirects, page fetch,
// arbitrary request bridge or automatic retry. A manager denial is terminal.
export function gmFetch(gm, url, opts, c) {
  const model = url === `${c.base}/chat/completions`;
  if (
    (!model && !(c.search === "searxng" && url === c.searchUrl)) ||
    opts.method !== "POST" ||
    opts.credentials !== "omit" ||
    opts.redirect !== "error" ||
    (!model && opts.headers.Authorization)
  )
    throw Error(
      "Unexpected service destination or credentials. No request sent.",
    );
  return new Promise((resolve, reject) => {
    const { signal } = opts;
    signal.throwIfAborted();
    let req,
      ended = false;
    function finish(fn, value) {
      if (ended) return;
      ended = true;
      signal.removeEventListener("abort", abort);
      fn(value);
    }
    function abort() {
      finish(
        reject,
        Error(
          "Request interrupted. Upstream outcome unknown; no automatic retry.",
        ),
      );
      req?.abort();
    }
    signal.addEventListener("abort", abort, { once: true });
    req = gm({
      method: "POST",
      url,
      data: opts.body,
      headers: opts.headers,
      anonymous: true,
      redirect: "error",
      nocache: true,
      responseType: "text",
      onerror: () =>
        finish(
          reject,
          Error(
            "Service request failed or Tampermonkey denied access. No automatic retry.",
          ),
        ),
      ontimeout: abort,
      onabort: () =>
        finish(reject, Error("Service request cancelled. No automatic retry.")),
      onload: (r) => {
        if (r.finalUrl && r.finalUrl !== url)
          return finish(reject, Error("Unexpected service redirect."));
        const type =
          /^content-type:\s*([^\r\n]+)/im.exec(r.responseHeaders ?? "")?.[1] ??
          "";
        finish(resolve, {
          ok: r.status >= 200 && r.status < 300,
          status: r.status,
          headers: new Headers({ "content-type": type }),
          json: () => Promise.resolve(JSON.parse(r.responseText)),
        });
      },
    });
  });
}
