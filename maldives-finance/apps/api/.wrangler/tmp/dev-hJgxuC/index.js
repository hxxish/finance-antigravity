var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// .wrangler/tmp/bundle-n5udc0/strip-cf-connecting-ip-header.js
function stripCfConnectingIPHeader(input, init) {
  const request = new Request(input, init);
  request.headers.delete("CF-Connecting-IP");
  return request;
}
__name(stripCfConnectingIPHeader, "stripCfConnectingIPHeader");
globalThis.fetch = new Proxy(globalThis.fetch, {
  apply(target, thisArg, argArray) {
    return Reflect.apply(target, thisArg, [
      stripCfConnectingIPHeader.apply(null, argArray)
    ]);
  }
});

// ../../node_modules/hono/dist/http-exception.js
var HTTPException = /* @__PURE__ */ __name(class extends Error {
  res;
  status;
  /**
  * Creates an instance of `HTTPException`.
  * @param status - HTTP status code for the exception. Defaults to 500.
  * @param options - Additional options for the exception.
  */
  constructor(status = 500, options) {
    super(options?.message, { cause: options?.cause });
    this.res = options?.res;
    this.status = status;
  }
  /**
  * Returns the response object associated with the exception.
  * If a response object is not provided, a new response is created with the error message and status code.
  * @returns The response object.
  */
  getResponse() {
    if (this.res)
      return new Response(this.res.body, {
        status: this.status,
        headers: this.res.headers
      });
    return new Response(this.message, { status: this.status });
  }
}, "HTTPException");

// ../../node_modules/hono/dist/request/constants.js
var GET_MATCH_RESULT = Symbol();

// ../../node_modules/hono/dist/utils/buffer.js
var bufferToFormData = /* @__PURE__ */ __name((arrayBuffer, contentType) => {
  return new Response(arrayBuffer, { headers: { "Content-Type": contentType.replace(/^[^;]+/, (mediaType) => mediaType.toLowerCase()) } }).formData();
}, "bufferToFormData");

// ../../node_modules/hono/dist/utils/body.js
var MAX_NESTED_OBJECTS = 1e4;
var isRawRequest = /* @__PURE__ */ __name((request) => "headers" in request, "isRawRequest");
var parseBody = /* @__PURE__ */ __name(async (request, options = /* @__PURE__ */ Object.create(null)) => {
  const { all = false, dot = false } = options;
  const mediaType = (isRawRequest(request) ? request.headers : request.raw.headers).get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (mediaType === "multipart/form-data" || mediaType === "application/x-www-form-urlencoded")
    return parseFormData(request, {
      all,
      dot
    });
  return {};
}, "parseBody");
async function parseFormData(request, options) {
  if (!isRawRequest(request) && request.bodyCache.formData)
    return convertFormDataToBodyData(await request.bodyCache.formData, options);
  const headers = isRawRequest(request) ? request.headers : request.raw.headers;
  const arrayBuffer = await request.arrayBuffer();
  const formDataPromise = bufferToFormData(arrayBuffer, headers.get("Content-Type") || "");
  if (!isRawRequest(request))
    request.bodyCache.formData = formDataPromise;
  const formData = await formDataPromise;
  if (formData)
    return convertFormDataToBodyData(formData, options);
  return {};
}
__name(parseFormData, "parseFormData");
function convertFormDataToBodyData(formData, options) {
  const form = /* @__PURE__ */ Object.create(null);
  const nestingState = { count: 0 };
  formData.forEach((value, key) => {
    if (!(options.all || key.endsWith("[]")))
      form[key] = value;
    else
      handleParsingAllValues(form, key, value);
  });
  if (options.dot)
    Object.entries(form).forEach(([key, value]) => {
      if (key.includes(".")) {
        handleParsingNestedValues(form, key, value, nestingState);
        delete form[key];
      }
    });
  return form;
}
__name(convertFormDataToBodyData, "convertFormDataToBodyData");
var handleParsingAllValues = /* @__PURE__ */ __name((form, key, value) => {
  if (form[key] !== void 0) {
    if (Array.isArray(form[key]))
      form[key].push(value);
    else
      form[key] = [form[key], value];
  } else if (!key.endsWith("[]"))
    form[key] = value;
  else
    form[key] = [value];
}, "handleParsingAllValues");
var handleParsingNestedValues = /* @__PURE__ */ __name((form, key, value, state) => {
  if (/(?:^|\.)(?:__proto__|constructor\.prototype)\./.test(key))
    return;
  let nestedForm = form;
  const keys = key.split(".", 34);
  if (keys.length > 33)
    throwNestingLimitExceeded();
  keys.forEach((key2, index) => {
    if (index === keys.length - 1)
      nestedForm[key2] = value;
    else {
      if (!nestedForm[key2] || typeof nestedForm[key2] !== "object" || Array.isArray(nestedForm[key2]) || nestedForm[key2] instanceof File) {
        if (state.count++ >= MAX_NESTED_OBJECTS)
          throwNestingLimitExceeded();
        nestedForm[key2] = /* @__PURE__ */ Object.create(null);
      }
      nestedForm = nestedForm[key2];
    }
  });
}, "handleParsingNestedValues");
var throwNestingLimitExceeded = /* @__PURE__ */ __name(() => {
  throw new Error("Nesting limit exceeded");
}, "throwNestingLimitExceeded");

// ../../node_modules/hono/dist/utils/url.js
var splitPath = /* @__PURE__ */ __name((path) => {
  const paths = path.split("/");
  if (paths[0] === "")
    paths.shift();
  return paths;
}, "splitPath");
var splitRoutingPath = /* @__PURE__ */ __name((routePath2) => {
  const { groups, path } = extractGroupsFromPath(routePath2);
  const paths = splitPath(path);
  return replaceGroupMarks(paths, groups);
}, "splitRoutingPath");
var extractGroupsFromPath = /* @__PURE__ */ __name((path) => {
  const groups = [];
  path = path.replace(/\{[^}]+\}/g, (match2, index) => {
    const mark = `@${index}`;
    groups.push([mark, match2]);
    return mark;
  });
  return {
    groups,
    path
  };
}, "extractGroupsFromPath");
var replaceGroupMarks = /* @__PURE__ */ __name((paths, groups) => {
  for (let i = groups.length - 1; i >= 0; i--) {
    const [mark] = groups[i];
    for (let j = paths.length - 1; j >= 0; j--)
      if (paths[j].includes(mark)) {
        paths[j] = paths[j].replace(mark, groups[i][1]);
        break;
      }
  }
  return paths;
}, "replaceGroupMarks");
var patternCache = {};
var getPattern = /* @__PURE__ */ __name((label, next) => {
  if (label === "*")
    return "*";
  const match2 = label.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
  if (match2) {
    const cacheKey = `${label}#${next}`;
    if (!patternCache[cacheKey]) {
      if (match2[2])
        patternCache[cacheKey] = next === "" ? [
          cacheKey,
          match2[1],
          new RegExp(`^(?:${match2[2]})(?=/$)`)
        ] : next && next[0] !== ":" && next[0] !== "*" ? [
          cacheKey,
          match2[1],
          new RegExp(`^(?:${match2[2]})(?=/${next})`)
        ] : [
          label,
          match2[1],
          new RegExp(`^(?:${match2[2]})$`)
        ];
      else
        patternCache[cacheKey] = [
          label,
          match2[1],
          true
        ];
    }
    return patternCache[cacheKey];
  }
  return null;
}, "getPattern");
var tryDecode = /* @__PURE__ */ __name((str, decoder) => {
  try {
    return decoder(str);
  } catch {
    return str.replace(/(?:%[0-9A-Fa-f]{2})+/g, (match2) => {
      try {
        return decoder(match2);
      } catch {
        return match2;
      }
    });
  }
}, "tryDecode");
var decodeURIWithPreservedPercent = /* @__PURE__ */ __name((value) => decodeURI(value.includes("%25") ? value.replace(/%25/g, "%2525") : value), "decodeURIWithPreservedPercent");
var getPath = /* @__PURE__ */ __name((request) => {
  const url = request.url;
  const start = url.charCodeAt(0) === 47 ? 0 : url.indexOf("/", url.indexOf(":") + 4);
  let i = start;
  for (; i < url.length; i++) {
    const charCode = url.charCodeAt(i);
    if (charCode === 37) {
      const queryIndex = url.indexOf("?", i);
      const hashIndex = url.indexOf("#", i);
      const end = queryIndex === -1 ? hashIndex === -1 ? void 0 : hashIndex : hashIndex === -1 ? queryIndex : Math.min(queryIndex, hashIndex);
      const path = url.slice(start, end);
      const decoded = tryDecode(path, decodeURIWithPreservedPercent);
      if (/%(?![0-9A-Fa-f]{2})/.test(path)) {
        const rewritten = new URL("http://localhost");
        rewritten.pathname = decoded.replace(/[\\\t\n\r]/g, encodeURIComponent);
        if (tryDecode(rewritten.pathname, decodeURIWithPreservedPercent) !== decoded)
          return tryDecode(path.replace(/%(?![0-9A-Fa-f]{2})/g, "%25"), decodeURIWithPreservedPercent);
      }
      return decoded;
    } else if (charCode === 63 || charCode === 35)
      break;
  }
  return url.slice(start, i);
}, "getPath");
var getPathNoStrict = /* @__PURE__ */ __name((request) => {
  const result = getPath(request);
  return result.length > 1 && result.at(-1) === "/" ? result.slice(0, -1) : result;
}, "getPathNoStrict");
var mergePath = /* @__PURE__ */ __name((base, sub, ...rest) => {
  if (rest.length)
    sub = mergePath(sub, ...rest);
  return `${base?.[0] === "/" ? "" : "/"}${base}${sub === "/" ? "" : `${base?.at(-1) === "/" ? "" : "/"}${sub?.[0] === "/" ? sub.slice(1) : sub}`}`;
}, "mergePath");
var checkOptionalParameter = /* @__PURE__ */ __name((path) => {
  if (path.charCodeAt(path.length - 1) !== 63 || !path.includes(":"))
    return null;
  const segments = path.split("/");
  const results = [];
  let basePath = "";
  segments.forEach((segment) => {
    if (segment !== "" && !/\:/.test(segment))
      basePath += "/" + segment;
    else if (/\:/.test(segment)) {
      if (segment.charCodeAt(segment.length - 1) === 63) {
        if (results.length === 0 && basePath === "")
          results.push("/");
        else
          results.push(basePath);
        const optionalSegment = segment.slice(0, -1);
        basePath += "/" + optionalSegment;
        results.push(basePath);
      } else
        basePath += "/" + segment;
    }
  });
  return results.filter((v, i, a) => a.indexOf(v) === i);
}, "checkOptionalParameter");
var tryDecodeURIComponent = /* @__PURE__ */ __name((str) => str.indexOf("%") !== -1 ? tryDecode(str, decodeURIComponent_) : str, "tryDecodeURIComponent");
var _decodeURI = /* @__PURE__ */ __name((value) => {
  if (value.indexOf("+") !== -1)
    value = value.replace(/\+/g, " ");
  return tryDecodeURIComponent(value);
}, "_decodeURI");
var _getQueryParam = /* @__PURE__ */ __name((url, key, multiple) => {
  const hashIndex = url.indexOf("#", 8);
  if (hashIndex !== -1)
    url = url.slice(0, hashIndex);
  let encoded;
  if (!multiple && key && !/[%+&=]/.test(key)) {
    const queryIndex = url.indexOf("?", 8);
    let keyIndex2 = queryIndex;
    if (keyIndex2 === -1)
      return;
    if (!url.startsWith(key, keyIndex2 + 1))
      keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
    while (keyIndex2 !== -1) {
      const trailingKeyCode = url.charCodeAt(keyIndex2 + key.length + 1);
      if (trailingKeyCode === 61 || trailingKeyCode === 38 || isNaN(trailingKeyCode)) {
        if (keyIndex2 > queryIndex && /(?:^|&)[^=&]*[%+]/.test(url.slice(queryIndex + 1, keyIndex2)))
          break;
        if (trailingKeyCode === 61) {
          const valueIndex = keyIndex2 + key.length + 2;
          const endIndex = url.indexOf("&", valueIndex);
          return _decodeURI(url.slice(valueIndex, endIndex === -1 ? void 0 : endIndex));
        }
        return "";
      }
      keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
    }
    encoded = /[%+]/.test(url);
    if (!encoded)
      return;
  }
  const results = /* @__PURE__ */ Object.create(null);
  encoded ??= /[%+]/.test(url);
  let keyIndex = url.indexOf("?", 8);
  while (keyIndex !== -1) {
    const nextKeyIndex = url.indexOf("&", keyIndex + 1);
    let valueIndex = url.indexOf("=", keyIndex);
    if (valueIndex > nextKeyIndex && nextKeyIndex !== -1)
      valueIndex = -1;
    let name = url.slice(keyIndex + 1, valueIndex === -1 ? nextKeyIndex === -1 ? void 0 : nextKeyIndex : valueIndex);
    if (encoded)
      name = _decodeURI(name);
    keyIndex = nextKeyIndex;
    if (name === "")
      continue;
    let value;
    if (valueIndex === -1)
      value = "";
    else {
      value = url.slice(valueIndex + 1, nextKeyIndex === -1 ? void 0 : nextKeyIndex);
      if (encoded)
        value = _decodeURI(value);
    }
    if (multiple) {
      if (!(results[name] && Array.isArray(results[name])))
        results[name] = [];
      results[name].push(value);
    } else
      results[name] ??= value;
  }
  return key ? results[key] : results;
}, "_getQueryParam");
var getQueryParam = _getQueryParam;
var getQueryParams = /* @__PURE__ */ __name((url, key) => {
  return _getQueryParam(url, key, true);
}, "getQueryParams");
var decodeURIComponent_ = decodeURIComponent;

// ../../node_modules/hono/dist/request.js
var HonoRequest = /* @__PURE__ */ __name(class {
  /**
  * `.raw` can get the raw Request object.
  *
  * @see {@link https://hono.dev/docs/api/request#raw}
  *
  * @example
  * ```ts
  * // For Cloudflare Workers
  * app.post('/', async (c) => {
  *   const metadata = c.req.raw.cf?.hostMetadata?
  *   ...
  * })
  * ```
  */
  raw;
  #validatedData;
  #matchResult;
  routeIndex = 0;
  /**
  * `.path` can get the pathname of the request.
  *
  * @see {@link https://hono.dev/docs/api/request#path}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const pathname = c.req.path // `/about/me`
  * })
  * ```
  */
  path;
  bodyCache = {};
  constructor(request, path = "/", matchResult = [[]]) {
    this.raw = request;
    this.path = path;
    this.#matchResult = matchResult;
  }
  param(key) {
    return key ? this.#getDecodedParam(key) : this.#getAllDecodedParams();
  }
  #getDecodedParam(key) {
    const paramKey = this.#matchResult[0][this.routeIndex]?.[1][key];
    const param = this.#getParamValue(paramKey);
    return param && tryDecodeURIComponent(param);
  }
  #getAllDecodedParams() {
    const decoded = {};
    const keys = Object.keys(this.#matchResult[0][this.routeIndex]?.[1] ?? {});
    for (const key of keys) {
      const value = this.#getParamValue(this.#matchResult[0][this.routeIndex][1][key]);
      if (value !== void 0)
        decoded[key] = tryDecodeURIComponent(value);
    }
    return decoded;
  }
  #getParamValue(paramKey) {
    return this.#matchResult[1] ? this.#matchResult[1][paramKey] : paramKey;
  }
  query(key) {
    return getQueryParam(this.url, key);
  }
  queries(key) {
    return getQueryParams(this.url, key);
  }
  header(name) {
    if (name)
      return this.raw.headers.get(name) ?? void 0;
    const headerData = /* @__PURE__ */ Object.create(null);
    this.raw.headers.forEach((value, key) => {
      headerData[key] = value;
    });
    return headerData;
  }
  async parseBody(options) {
    return parseBody(this, options);
  }
  #cachedBody = (key) => {
    const { bodyCache, raw: raw2 } = this;
    const cachedBody = bodyCache[key];
    if (cachedBody)
      return cachedBody;
    for (const anyCachedKey in bodyCache)
      return bodyCache[anyCachedKey].then((body) => {
        if (anyCachedKey === "json")
          body = JSON.stringify(body);
        const contentType = anyCachedKey === "formData" ? void 0 : raw2.headers.get("content-type");
        return new Response(body, { headers: contentType ? { "Content-Type": contentType } : void 0 })[key]();
      });
    return bodyCache[key] = raw2[key]();
  };
  /**
  * `.json()` can parse Request body of type `application/json`
  *
  * @see {@link https://hono.dev/docs/api/request#json}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.json()
  * })
  * ```
  */
  json() {
    return this.#cachedBody("text").then((text) => JSON.parse(text));
  }
  /**
  * `.text()` can parse Request body of type `text/plain`
  *
  * @see {@link https://hono.dev/docs/api/request#text}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.text()
  * })
  * ```
  */
  text() {
    return this.#cachedBody("text");
  }
  /**
  * `.arrayBuffer()` parse Request body as an `ArrayBuffer`
  *
  * @see {@link https://hono.dev/docs/api/request#arraybuffer}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.arrayBuffer()
  * })
  * ```
  */
  arrayBuffer() {
    return this.#cachedBody("arrayBuffer");
  }
  /**
  * `.bytes()` parses the request body as a `Uint8Array`.
  *
  * @see {@link https://hono.dev/docs/api/request#bytes}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.bytes()
  * })
  * ```
  */
  bytes() {
    return this.#cachedBody("arrayBuffer").then((buffer) => new Uint8Array(buffer));
  }
  /**
  * Parses the request body as a `Blob`.
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.blob();
  * });
  * ```
  * @see https://hono.dev/docs/api/request#blob
  */
  blob() {
    return this.#cachedBody("blob");
  }
  /**
  * Parses the request body as `FormData`.
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.formData();
  * });
  * ```
  * @see https://hono.dev/docs/api/request#formdata
  */
  formData() {
    return this.#cachedBody("formData");
  }
  /**
  * Adds validated data to the request.
  *
  * @param target - The target of the validation.
  * @param data - The validated data to add.
  */
  addValidatedData(target, data) {
    (this.#validatedData ??= {})[target] = data;
  }
  valid(target) {
    return this.#validatedData?.[target];
  }
  /**
  * `.url` can get the request url strings.
  *
  * @see {@link https://hono.dev/docs/api/request#url}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const url = c.req.url // `http://localhost:8787/about/me`
  *   ...
  * })
  * ```
  */
  get url() {
    return this.raw.url;
  }
  /**
  * `.method` can get the method name of the request.
  *
  * @see {@link https://hono.dev/docs/api/request#method}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const method = c.req.method // `GET`
  * })
  * ```
  */
  get method() {
    return this.raw.method;
  }
  get [GET_MATCH_RESULT]() {
    return this.#matchResult;
  }
  /**
  * `.matchedRoutes` can return a matched route in the handler
  *
  * @deprecated
  *
  * Use matchedRoutes helper defined in "hono/route" instead.
  *
  * @see {@link https://hono.dev/docs/api/request#matchedroutes}
  *
  * @example
  * ```ts
  * app.use('*', async function logger(c, next) {
  *   await next()
  *   c.req.matchedRoutes.forEach(({ handler, method, path }, i) => {
  *     const name = handler.name || (handler.length < 2 ? '[handler]' : '[middleware]')
  *     console.log(
  *       method,
  *       ' ',
  *       path,
  *       ' '.repeat(Math.max(10 - path.length, 0)),
  *       name,
  *       i === c.req.routeIndex ? '<- respond from here' : ''
  *     )
  *   })
  * })
  * ```
  */
  get matchedRoutes() {
    return this.#matchResult[0].map(([[, route]]) => route);
  }
  /**
  * `.routePath` can retrieve the path registered within the handler
  *
  * @deprecated
  *
  * Use routePath helper defined in "hono/route" instead.
  *
  * @see {@link https://hono.dev/docs/api/request#routepath}
  *
  * @example
  * ```ts
  * app.get('/posts/:id', (c) => {
  *   return c.json({ path: c.req.routePath })
  * })
  * ```
  */
  get routePath() {
    return this.#matchResult[0].map(([[, route]]) => route)[this.routeIndex].path;
  }
}, "HonoRequest");

// ../../node_modules/hono/dist/utils/html.js
var HtmlEscapedCallbackPhase = {
  Stringify: 1,
  BeforeStream: 2,
  Stream: 3
};
var raw = /* @__PURE__ */ __name((value, callbacks) => {
  const escapedString = new String(value);
  escapedString.isEscaped = true;
  escapedString.callbacks = callbacks;
  return escapedString;
}, "raw");
var resolveCallback = /* @__PURE__ */ __name(async (str, phase, preserveCallbacks, context, buffer) => {
  if (typeof str === "object" && !(str instanceof String)) {
    if (!(str instanceof Promise))
      str = str.toString();
    if (str instanceof Promise)
      str = await str;
  }
  const callbacks = str.callbacks;
  if (!callbacks?.length)
    return Promise.resolve(str);
  if (buffer)
    buffer[0] += str;
  else
    buffer = [str];
  const resStr = Promise.all(callbacks.map((c) => c({
    phase,
    buffer,
    context
  }))).then((res) => Promise.all(res.filter(Boolean).map((str2) => resolveCallback(str2, phase, false, context, buffer))).then(() => buffer[0]));
  if (preserveCallbacks)
    return raw(await resStr, callbacks);
  else
    return resStr;
}, "resolveCallback");

// ../../node_modules/hono/dist/context.js
var TEXT_PLAIN = "text/plain; charset=UTF-8";
var setDefaultContentType = /* @__PURE__ */ __name((contentType, headers) => {
  return {
    "Content-Type": contentType,
    ...headers
  };
}, "setDefaultContentType");
var createResponseInstance = /* @__PURE__ */ __name((body, init) => new Response(body, init), "createResponseInstance");
var Context = /* @__PURE__ */ __name(class {
  #rawRequest;
  #req;
  /**
  * `.env` can get bindings (environment variables, secrets, KV namespaces, D1 database, R2 bucket etc.) in Cloudflare Workers.
  *
  * @see {@link https://hono.dev/docs/api/context#env}
  *
  * @example
  * ```ts
  * // Environment object for Cloudflare Workers
  * app.get('*', async c => {
  *   const counter = c.env.COUNTER
  * })
  * ```
  */
  env = {};
  #var;
  finalized = false;
  /**
  * `.error` can get the error object from the middleware if the Handler throws an error.
  *
  * @see {@link https://hono.dev/docs/api/context#error}
  *
  * @example
  * ```ts
  * app.use('*', async (c, next) => {
  *   await next()
  *   if (c.error) {
  *     // do something...
  *   }
  * })
  * ```
  */
  error;
  #status;
  #executionCtx;
  #res;
  #layout;
  #renderer;
  #notFoundHandler;
  #preparedHeaders;
  #matchResult;
  #path;
  /**
  * Creates an instance of the Context class.
  *
  * @param req - The Request object.
  * @param options - Optional configuration options for the context.
  */
  constructor(req, options) {
    this.#rawRequest = req;
    if (options) {
      this.#executionCtx = options.executionCtx;
      this.env = options.env;
      this.#notFoundHandler = options.notFoundHandler;
      this.#path = options.path;
      this.#matchResult = options.matchResult;
    }
  }
  /**
  * `.req` is the instance of {@link HonoRequest}.
  */
  get req() {
    this.#req ??= new HonoRequest(this.#rawRequest, this.#path, this.#matchResult);
    return this.#req;
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#event}
  * The FetchEvent associated with the current request.
  *
  * @throws Will throw an error if the context does not have a FetchEvent.
  */
  get event() {
    if (this.#executionCtx && "respondWith" in this.#executionCtx)
      return this.#executionCtx;
    else
      throw Error("This context has no FetchEvent");
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#executionctx}
  * The ExecutionContext associated with the current request.
  *
  * @throws Will throw an error if the context does not have an ExecutionContext.
  */
  get executionCtx() {
    if (this.#executionCtx)
      return this.#executionCtx;
    else
      throw Error("This context has no ExecutionContext");
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#res}
  * The Response object for the current request.
  */
  get res() {
    return this.#res ||= createResponseInstance(null, { headers: this.#preparedHeaders ??= new Headers() });
  }
  /**
  * Sets the Response object for the current request.
  *
  * @param _res - The Response object to set.
  */
  set res(_res) {
    if (this.#res && _res) {
      _res = createResponseInstance(_res.body, _res);
      for (const [k, v] of this.#res.headers.entries()) {
        if (k === "content-type")
          continue;
        if (k === "set-cookie") {
          const cookies = this.#res.headers.getSetCookie();
          _res.headers.delete("set-cookie");
          for (const cookie of cookies)
            _res.headers.append("set-cookie", cookie);
        } else
          _res.headers.set(k, v);
      }
    }
    this.#res = _res;
    this.finalized = true;
  }
  /**
  * `.render()` can create a response within a layout.
  *
  * @see {@link https://hono.dev/docs/api/context#render-setrenderer}
  *
  * @example
  * ```ts
  * app.get('/', (c) => {
  *   return c.render('Hello!')
  * })
  * ```
  */
  render = (...args) => {
    this.#renderer ??= (content) => this.html(content);
    return this.#renderer(...args);
  };
  /**
  * Sets the layout for the response.
  *
  * @param layout - The layout to set.
  * @returns The layout function.
  */
  setLayout = (layout) => this.#layout = layout;
  /**
  * Gets the current layout for the response.
  *
  * @returns The current layout function.
  */
  getLayout = () => this.#layout;
  /**
  * `.setRenderer()` can set the layout in the custom middleware.
  *
  * @see {@link https://hono.dev/docs/api/context#render-setrenderer}
  *
  * @example
  * ```tsx
  * app.use('*', async (c, next) => {
  *   c.setRenderer((content) => {
  *     return c.html(
  *       <html>
  *         <body>
  *           <p>{content}</p>
  *         </body>
  *       </html>
  *     )
  *   })
  *   await next()
  * })
  * ```
  */
  setRenderer = (renderer) => {
    this.#renderer = renderer;
  };
  /**
  * `.header()` can set headers.
  *
  * @see {@link https://hono.dev/docs/api/context#header}
  *
  * @example
  * ```ts
  * app.get('/welcome', (c) => {
  *   // Set headers
  *   c.header('X-Message', 'Hello!')
  *   c.header('Content-Type', 'text/plain')
  *
  *   // Append multiple headers using the append option (e.g. Vary)
  *   c.header('Vary', 'Accept-Encoding', { append: true })
  *   c.header('Vary', 'User-Agent', { append: true })
  *
  *   return c.body('Thank you for coming')
  * })
  * ```
  */
  header = (name, value, options) => {
    if (this.finalized && !this.#res.bodyUsed)
      this.#res = createResponseInstance(this.#res.body, this.#res);
    const headers = this.#res ? this.#res.headers : this.#preparedHeaders ??= new Headers();
    if (value === void 0)
      headers.delete(name);
    else if (options?.append)
      headers.append(name, value);
    else
      headers.set(name, value);
  };
  status = (status) => {
    this.#status = status;
  };
  /**
  * `.set()` can set the value specified by the key.
  *
  * @see {@link https://hono.dev/docs/api/context#set-get}
  *
  * @example
  * ```ts
  * app.use('*', async (c, next) => {
  *   c.set('message', 'Hono is hot!!')
  *   await next()
  * })
  * ```
  */
  set = (key, value) => {
    this.#var ??= /* @__PURE__ */ new Map();
    this.#var.set(key, value);
  };
  /**
  * `.get()` can use the value specified by the key.
  *
  * @see {@link https://hono.dev/docs/api/context#set-get}
  *
  * @example
  * ```ts
  * app.get('/', (c) => {
  *   const message = c.get('message')
  *   return c.text(`The message is "${message}"`)
  * })
  * ```
  */
  get = (key) => {
    return this.#var ? this.#var.get(key) : void 0;
  };
  /**
  * `.var` can access the value of a variable.
  *
  * @see {@link https://hono.dev/docs/api/context#var}
  *
  * @example
  * ```ts
  * const result = c.var.client.oneMethod()
  * ```
  */
  get var() {
    if (!this.#var)
      return {};
    return Object.fromEntries(this.#var);
  }
  #newResponse(data, arg, headers) {
    let responseHeaders = this.#res ? new Headers(this.#res.headers) : this.#preparedHeaders;
    if (typeof arg === "object" && arg.headers) {
      responseHeaders ??= new Headers();
      for (const [key, value] of new Headers(arg.headers))
        if (key === "set-cookie")
          responseHeaders.append(key, value);
        else
          responseHeaders.set(key, value);
    }
    if (headers) {
      if (!responseHeaders) {
        let count = 0;
        for (const k in headers)
          if (++count > 1 || typeof headers[k] !== "string") {
            responseHeaders = new Headers();
            break;
          }
      }
      if (responseHeaders)
        for (const k in headers) {
          const v = headers[k];
          if (typeof v === "string")
            responseHeaders.set(k, v);
          else {
            responseHeaders.delete(k);
            for (const v2 of v)
              responseHeaders.append(k, v2);
          }
        }
    }
    const status = typeof arg === "number" ? arg : arg?.status ?? this.#status;
    return createResponseInstance(data, {
      status,
      headers: responseHeaders ?? headers
    });
  }
  newResponse = (...args) => this.#newResponse(...args);
  /**
  * `.body()` can return the HTTP response.
  * You can set headers with `.header()` and set HTTP status code with `.status`.
  * This can also be set in `.text()`, `.json()` and so on.
  *
  * @see {@link https://hono.dev/docs/api/context#body}
  *
  * @example
  * ```ts
  * app.get('/welcome', (c) => {
  *   // Set headers
  *   c.header('X-Message', 'Hello!')
  *   c.header('Content-Type', 'text/plain')
  *   // Set HTTP status code
  *   c.status(201)
  *
  *   // Return the response body
  *   return c.body('Thank you for coming')
  * })
  * ```
  */
  body = (data, arg, headers) => this.#newResponse(data, arg, headers);
  /**
  * `.text()` can render text as `Content-Type:text/plain`.
  *
  * @see {@link https://hono.dev/docs/api/context#text}
  *
  * @example
  * ```ts
  * app.get('/say', (c) => {
  *   return c.text('Hello!')
  * })
  * ```
  */
  text = (text, arg, headers) => {
    return !this.#preparedHeaders && !this.#status && !arg && !headers && !this.finalized ? new Response(text) : this.#newResponse(text, arg, setDefaultContentType(TEXT_PLAIN, headers));
  };
  /**
  * `.json()` can render JSON as `Content-Type:application/json`.
  *
  * @see {@link https://hono.dev/docs/api/context#json}
  *
  * @example
  * ```ts
  * app.get('/api', (c) => {
  *   return c.json({ message: 'Hello!' })
  * })
  * ```
  */
  json = (object, arg, headers) => {
    return this.#newResponse(JSON.stringify(object), arg, setDefaultContentType("application/json", headers));
  };
  html = (html, arg, headers) => {
    const res = /* @__PURE__ */ __name((html2) => this.#newResponse(html2, arg, setDefaultContentType("text/html; charset=UTF-8", headers)), "res");
    return typeof html === "object" ? resolveCallback(html, HtmlEscapedCallbackPhase.Stringify, false, {}).then(res) : res(html);
  };
  /**
  * `.redirect()` can Redirect, default status code is 302.
  *
  * @see {@link https://hono.dev/docs/api/context#redirect}
  *
  * @example
  * ```ts
  * app.get('/redirect', (c) => {
  *   return c.redirect('/')
  * })
  * app.get('/redirect-permanently', (c) => {
  *   return c.redirect('/', 301)
  * })
  * ```
  */
  redirect = (location, status) => {
    const locationString = String(location);
    this.header("Location", !/[^\x00-\xFF]/.test(locationString) ? locationString : encodeURI(locationString));
    return this.newResponse(null, status ?? 302);
  };
  /**
  * `.notFound()` can return the Not Found Response.
  *
  * @see {@link https://hono.dev/docs/api/context#notfound}
  *
  * @example
  * ```ts
  * app.get('/notfound', (c) => {
  *   return c.notFound()
  * })
  * ```
  */
  notFound = () => {
    this.#notFoundHandler ??= () => createResponseInstance();
    return this.#notFoundHandler(this);
  };
}, "Context");

// ../../node_modules/hono/dist/compose.js
var compose = /* @__PURE__ */ __name((middleware, onError, onNotFound) => {
  return (context, next) => {
    let index = -1;
    return dispatch(0);
    async function dispatch(i) {
      if (i <= index)
        throw new Error("next() called multiple times");
      index = i;
      let res;
      let isError = false;
      let handler;
      if (middleware[i]) {
        handler = middleware[i][0][0];
        context.req.routeIndex = i;
      } else
        handler = i === middleware.length && next || void 0;
      if (handler)
        try {
          res = await handler(context, () => dispatch(i + 1));
        } catch (err) {
          if (err instanceof Error && onError) {
            context.error = err;
            res = await onError(err, context);
            isError = true;
          } else
            throw err;
        }
      else if (context.finalized === false && onNotFound)
        res = await onNotFound(context);
      if (res && (context.finalized === false || isError))
        context.res = res;
      return context;
    }
    __name(dispatch, "dispatch");
  };
}, "compose");

// ../../node_modules/hono/dist/helper/route/index.js
var matchedRoutes = /* @__PURE__ */ __name((c) => c.req[GET_MATCH_RESULT][0].map(([[, route]]) => route), "matchedRoutes");
var routePath = /* @__PURE__ */ __name((c, index) => matchedRoutes(c).at(index ?? c.req.routeIndex)?.path ?? "", "routePath");

// ../../node_modules/hono/dist/router.js
var METHODS = [
  "get",
  "post",
  "put",
  "delete",
  "options",
  "patch",
  "query"
];
var MESSAGE_MATCHER_IS_ALREADY_BUILT = "Can not add a route since the matcher is already built.";
var UnsupportedPathError = /* @__PURE__ */ __name(class extends Error {
}, "UnsupportedPathError");

// ../../node_modules/hono/dist/utils/constants.js
var COMPOSED_HANDLER = "__COMPOSED_HANDLER";

// ../../node_modules/hono/dist/utils/mount.js
var countTrailingSlashes = /* @__PURE__ */ __name((path) => {
  let index = path.length;
  while (index > 0 && path.charCodeAt(index - 1) === 47)
    index--;
  return path.length - index;
}, "countTrailingSlashes");
var getPathPrefixLength = /* @__PURE__ */ __name((c, pathPrefix, routePath2) => {
  if (!/[:*]/.test(pathPrefix))
    return pathPrefix.length;
  const path = c.req.path;
  const matchResult = c.req[GET_MATCH_RESULT];
  const paramNames = /* @__PURE__ */ new Set();
  let length = 0;
  for (const part of splitRoutingPath(pathPrefix)) {
    if (part[0] === ":" && part.endsWith("}?"))
      throw new Error(`mount(): Optional regular expression parameters are not supported in "${routePath2}".`);
    const pattern = getPattern(part);
    if (pattern && pattern !== "*") {
      const name = pattern[1];
      if (paramNames.has(name))
        throw new Error(`mount(): Duplicate path parameter "${name}" in "${routePath2}".`);
      paramNames.add(name);
    }
    if (pattern && pattern !== "*" && pattern[2] !== true) {
      const value = matchResult.length === 2 ? matchResult[1][matchResult[0][c.req.routeIndex][1][pattern[1]]] : matchResult[0][c.req.routeIndex][1][pattern[1]];
      length += value.length + 1;
    } else if (pattern || part.endsWith("*")) {
      const end = path.indexOf("/", length + 1);
      length = end === -1 ? path.length : end;
    } else
      length += part.length + 1;
  }
  return length;
}, "getPathPrefixLength");
var createMountedRequest = /* @__PURE__ */ __name((c, pathPrefix, routePath2) => {
  if (/[^/]\*$/.test(routePath2))
    throw new Error(`mount(): Wildcard must follow "/" in "${routePath2}".`);
  const prefixLength = getPathPrefixLength(c, pathPrefix, routePath2);
  const path = c.req.path.slice(prefixLength) || "/";
  if (prefixLength > c.req.path.length || path[0] !== "/" || /\/(?:\.|%2e){1,2}(?:\/|$)/i.test(path))
    throw new HTTPException(400, { message: "Invalid mounted path" });
  const rawUrl = c.req.raw.url;
  if (/^[^/?#]*\/\/[^/?#\\]*[?#\\]/.test(rawUrl))
    throw new HTTPException(400, { message: "Invalid mounted path" });
  const rawPathEnd = rawUrl.search(/[?#]/);
  const rawTrailingSlashes = countTrailingSlashes(rawPathEnd === -1 ? rawUrl : rawUrl.slice(0, rawPathEnd));
  if (rawTrailingSlashes > 1 && countTrailingSlashes(c.req.path) === rawTrailingSlashes - 1)
    throw new HTTPException(400, { message: "Invalid mounted path" });
  const url = new URL(rawUrl);
  url.pathname = path.replace(/[\\\t\n\r]/g, encodeURIComponent);
  if (path.includes("%")) {
    let decoded;
    try {
      decoded = decodeURI(path);
    } catch {
    }
    if (decoded === void 0) {
      if (tryDecode(url.pathname, (value) => decodeURI(value.replace(/%25/g, "%2525"))) !== path)
        throw new HTTPException(400, { message: "Invalid mounted path" });
    }
  }
  return new Request(url, c.req.raw);
}, "createMountedRequest");

// ../../node_modules/hono/dist/hono-base.js
var notFoundHandler = /* @__PURE__ */ __name((c) => {
  return c.text("404 Not Found", 404);
}, "notFoundHandler");
var errorHandler = /* @__PURE__ */ __name((err, c) => {
  if ("getResponse" in err) {
    const res = err.getResponse();
    return c.newResponse(res.body, res);
  }
  console.error(err);
  return c.text("Internal Server Error", 500);
}, "errorHandler");
var Hono = /* @__PURE__ */ __name(class Hono2 {
  get;
  post;
  put;
  delete;
  options;
  patch;
  query;
  all;
  on;
  use;
  router;
  getPath;
  _basePath = "/";
  #path = "/";
  routes = [];
  constructor(options = {}) {
    [...METHODS, "all"].forEach((method) => {
      this[method] = (args1, ...args) => {
        const methodName = method.toUpperCase();
        if (typeof args1 === "string")
          this.#path = args1;
        else
          this.#addRoute(methodName, this.#path, args1);
        args.forEach((handler) => {
          this.#addRoute(methodName, this.#path, handler);
        });
        return this;
      };
    });
    this.on = (method, path, ...handlers) => {
      for (const p of [path].flat()) {
        this.#path = p;
        for (const m of [method].flat()) {
          const methodName = m.toUpperCase();
          for (const handler of handlers)
            this.#addRoute(methodName, this.#path, handler);
        }
      }
      return this;
    };
    this.use = (arg1, ...handlers) => {
      if (typeof arg1 === "string")
        this.#path = arg1;
      else {
        this.#path = "*";
        handlers.unshift(arg1);
      }
      handlers.forEach((handler) => {
        this.#addRoute("ALL", this.#path, handler);
      });
      return this;
    };
    const { strict, ...optionsWithoutStrict } = options;
    Object.assign(this, optionsWithoutStrict);
    this.getPath = strict ?? true ? options.getPath ?? getPath : getPathNoStrict;
  }
  #clone() {
    const clone = new Hono2({
      router: this.router,
      getPath: this.getPath
    });
    clone.errorHandler = this.errorHandler;
    clone.#notFoundHandler = this.#notFoundHandler;
    clone.routes = this.routes;
    return clone;
  }
  #notFoundHandler = notFoundHandler;
  errorHandler = errorHandler;
  /**
  * `.route()` allows grouping other Hono instance in routes.
  *
  * @see {@link https://hono.dev/docs/api/routing#grouping}
  *
  * @param {string} path - base Path
  * @param {Hono} app - other Hono instance
  * @returns {Hono} routed Hono instance
  *
  * @example
  * ```ts
  * const app = new Hono()
  * const app2 = new Hono()
  *
  * app2.get("/user", (c) => c.text("user"))
  * app.route("/api", app2) // GET /api/user
  * ```
  */
  route(path, app2) {
    const subApp = this.basePath(path);
    app2.routes.map((r) => {
      let handler;
      if (app2.errorHandler === errorHandler)
        handler = r.handler;
      else {
        handler = /* @__PURE__ */ __name(async (c, next) => (await compose([], app2.errorHandler)(c, () => r.handler(c, next))).res, "handler");
        handler[COMPOSED_HANDLER] = r.handler;
      }
      subApp.#addRoute(r.method, r.path, handler, r.basePath);
    });
    return this;
  }
  /**
  * `.basePath()` allows base paths to be specified.
  *
  * @see {@link https://hono.dev/docs/api/routing#base-path}
  *
  * @param {string} path - base Path
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * const api = new Hono().basePath('/api')
  * ```
  */
  basePath(path) {
    const subApp = this.#clone();
    subApp._basePath = mergePath(this._basePath, path);
    return subApp;
  }
  /**
  * `.onError()` handles an error and returns a customized Response.
  *
  * @see {@link https://hono.dev/docs/api/hono#error-handling}
  *
  * @param {ErrorHandler} handler - request Handler for error
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * app.onError((err, c) => {
  *   console.error(`${err}`)
  *   return c.text('Custom Error Message', 500)
  * })
  * ```
  */
  onError = (handler) => {
    this.errorHandler = handler;
    return this;
  };
  /**
  * `.notFound()` allows you to customize a Not Found Response.
  *
  * @see {@link https://hono.dev/docs/api/hono#not-found}
  *
  * @param {NotFoundHandler} handler - request handler for not-found
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * app.notFound((c) => {
  *   return c.text('Custom 404 Message', 404)
  * })
  * ```
  */
  notFound = (handler) => {
    this.#notFoundHandler = handler;
    return this;
  };
  /**
  * `.mount()` allows you to mount applications built with other frameworks into your Hono application.
  *
  * @deprecated Use `mount()` from `hono/mount` instead. `.mount()` will be removed in v5.
  *
  * @see {@link https://hono.dev/docs/api/hono#mount}
  *
  * @param {string} path - base Path
  * @param {Function} applicationHandler - other Request Handler
  * @param {MountOptions} [options] - options of `.mount()`
  * @returns {Hono} mounted Hono instance
  * @throws {Error} If automatic request rewriting encounters duplicate path parameter names or an optional regular expression parameter.
  * @throws {HTTPException} With status 400 if automatic request rewriting cannot safely preserve the routed path.
  *
  * @example
  * ```ts
  * import { Router as IttyRouter } from 'itty-router'
  * import { Hono } from 'hono'
  * // Create itty-router application
  * const ittyRouter = IttyRouter()
  * // GET /itty-router/hello
  * ittyRouter.get('/hello', () => new Response('Hello from itty-router'))
  *
  * const app = new Hono()
  * app.mount('/itty-router', ittyRouter.handle)
  * ```
  *
  * @example
  * ```ts
  * const app = new Hono()
  * // Send the request to another application without modification.
  * app.mount('/app', anotherApp, {
  *   replaceRequest: (req) => req,
  * })
  * ```
  */
  mount(path, applicationHandler, options) {
    let replaceRequest;
    let optionHandler;
    if (options) {
      if (typeof options === "function")
        optionHandler = options;
      else {
        optionHandler = options.optionHandler;
        if (options.replaceRequest === false)
          replaceRequest = /* @__PURE__ */ __name((request) => request, "replaceRequest");
        else
          replaceRequest = options.replaceRequest;
      }
    }
    const getOptions = optionHandler ? (c) => {
      const options2 = optionHandler(c);
      return Array.isArray(options2) ? options2 : [options2];
    } : (c) => {
      let executionContext = void 0;
      try {
        executionContext = c.executionCtx;
      } catch {
      }
      return [c.env, executionContext];
    };
    const defaultReplaceRequest = /* @__PURE__ */ __name((c) => {
      const mountedRoutePath = routePath(c);
      return createMountedRequest(c, mountedRoutePath.replace(/\/?\*$/, ""), mountedRoutePath);
    }, "defaultReplaceRequest");
    const handler = /* @__PURE__ */ __name(async (c, next) => {
      const res = await applicationHandler(replaceRequest ? replaceRequest(c.req.raw) : defaultReplaceRequest(c), ...getOptions(c));
      if (res)
        return res;
      await next();
    }, "handler");
    this.#addRoute("ALL", /(?:^|\/)\*$/.test(path) ? path : mergePath(path, "*"), handler);
    return this;
  }
  #addRoute(method, path, handler, baseRoutePath) {
    path = mergePath(this._basePath, path);
    const r = {
      basePath: baseRoutePath !== void 0 ? mergePath(this._basePath, baseRoutePath) : this._basePath,
      path,
      method,
      handler
    };
    this.router.add(method, path, [handler, r]);
    this.routes.push(r);
  }
  #handleError(err, c) {
    if (err instanceof Error)
      return this.errorHandler(err, c);
    throw err;
  }
  #dispatch(request, executionCtx, env, method) {
    if (method === "HEAD")
      return (async () => {
        const res = await this.#dispatch(request, executionCtx, env, "GET");
        const headRes = new Response(null, res);
        res.body?.cancel().catch(() => {
        });
        return headRes;
      })();
    const path = this.getPath(request, { env });
    const matchResult = this.router.match(method, path);
    const c = new Context(request, {
      path,
      matchResult,
      env,
      executionCtx,
      notFoundHandler: this.#notFoundHandler
    });
    if (matchResult[0].length === 1) {
      let res;
      try {
        res = matchResult[0][0][0][0](c, async () => {
          c.res = await this.#notFoundHandler(c);
        });
      } catch (err) {
        return this.#handleError(err, c);
      }
      return res instanceof Promise ? res.then((resolved) => resolved || (c.finalized ? c.res : this.#notFoundHandler(c))).catch((err) => this.#handleError(err, c)) : res ?? this.#notFoundHandler(c);
    }
    const composed = compose(matchResult[0], this.errorHandler, this.#notFoundHandler);
    return (async () => {
      try {
        const context = await composed(c);
        if (!context.finalized)
          throw new Error("Context is not finalized. Did you forget to return a Response object or `await next()`?");
        return context.res;
      } catch (err) {
        return this.#handleError(err, c);
      }
    })();
  }
  /**
  * `.fetch()` will be entry point of your app.
  *
  * @see {@link https://hono.dev/docs/api/hono#fetch}
  *
  * @param {Request} request - request Object of request
  * @param {Env} env - env Object
  * @param {ExecutionContext} executionCtx - context of execution
  * @returns {Response | Promise<Response>} response of request
  *
  */
  fetch = (request, ...rest) => {
    return this.#dispatch(request, rest[1], rest[0], request.method);
  };
  /**
  * `.request()` is a useful method for testing.
  * You can pass a URL or pathname to send a GET request.
  * app will return a Response object.
  * ```ts
  * test('GET /hello is ok', async () => {
  *   const res = await app.request('/hello')
  *   expect(res.status).toBe(200)
  * })
  * ```
  * @see https://hono.dev/docs/api/hono#request
  */
  request = (input, requestInit, Env, executionCtx) => {
    if (input instanceof Request)
      return this.fetch(requestInit ? new Request(input, requestInit) : input, Env, executionCtx);
    input = input.toString();
    return this.fetch(new Request(/^https?:\/\//.test(input) ? input : `http://localhost${mergePath("/", input)}`, requestInit), Env, executionCtx);
  };
  /**
  * `.fire()` automatically adds a global fetch event listener.
  * This can be useful for environments that adhere to the Service Worker API, such as non-ES module Cloudflare Workers.
  * @deprecated
  * Use `fire` from `hono/service-worker` instead.
  * ```ts
  * import { Hono } from 'hono'
  * import { fire } from 'hono/service-worker'
  *
  * const app = new Hono()
  * // ...
  * fire(app)
  * ```
  * @see https://hono.dev/docs/api/hono#fire
  * @see https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API
  * @see https://developers.cloudflare.com/workers/reference/migrate-to-module-workers/
  */
  fire = () => {
    addEventListener("fetch", (event) => {
      event.respondWith(this.#dispatch(event.request, event, void 0, event.request.method));
    });
  };
}, "Hono");

// ../../node_modules/hono/dist/router/utils.js
var createNullObject = /* @__PURE__ */ __name(() => /* @__PURE__ */ Object.create(null), "createNullObject");

// ../../node_modules/hono/dist/router/reg-exp-router/matcher.js
var emptyParam = [];
function match(method, path) {
  const matchers = this.buildAllMatchers();
  const match2 = /* @__PURE__ */ __name((method2, path2) => {
    const matcher = matchers[method2] || matchers["ALL"];
    const staticMatch = matcher[2][path2];
    if (staticMatch)
      return staticMatch;
    const match3 = path2.match(matcher[0]);
    if (!match3)
      return [[], emptyParam];
    const index = match3.indexOf("", 1);
    return [matcher[1][index], match3];
  }, "match");
  this.match = match2;
  return match2(method, path);
}
__name(match, "match");

// ../../node_modules/hono/dist/router/reg-exp-router/node.js
var LABEL_REG_EXP_STR = "[^/]+";
var ONLY_WILDCARD_REG_EXP_STR = "[^]*";
var TAIL_WILDCARD_REG_EXP_STR = "(?:|/[^]*)";
var PATH_ERROR = Symbol();
var regExpMetaChars = /* @__PURE__ */ new Set(".\\+*[^]$()");
function compareKey(a, b) {
  if (a.length === 1)
    return b.length === 1 ? a < b ? -1 : 1 : -1;
  if (b.length === 1)
    return 1;
  if (a === "[^]*" || a === "(?:|/[^]*)")
    return b === "[^]*" ? -1 : 1;
  else if (b === "[^]*" || b === "(?:|/[^]*)")
    return -1;
  if (a === "[^/]+")
    return 1;
  else if (b === "[^/]+")
    return -1;
  return a.length === b.length ? a < b ? -1 : 1 : b.length - a.length;
}
__name(compareKey, "compareKey");
var Node = /* @__PURE__ */ __name(class Node2 {
  #index;
  #varIndex;
  #children = createNullObject();
  insert(tokens, index, paramMap, context, keys) {
    let node = this;
    for (let i = 0, len = tokens.length; i < len; i++) {
      const token = tokens[i];
      const pattern = token.length === 1 ? token === "*" ? i === len - 1 ? [
        "",
        "",
        ONLY_WILDCARD_REG_EXP_STR
      ] : [
        "",
        "",
        LABEL_REG_EXP_STR
      ] : null : token === "/*" ? [
        "",
        "",
        TAIL_WILDCARD_REG_EXP_STR
      ] : token.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
      let nextNode;
      if (pattern) {
        const name = pattern[1];
        let regexpStr = pattern[2] || "[^/]+";
        if (name && pattern[2]) {
          if (new RegExp(regexpStr).test(""))
            throw PATH_ERROR;
          regexpStr = regexpStr.replace(/^\((?!\?:)(?=[^)]+\)$)/, "(?:");
          if (/\((?!\?:)/.test(regexpStr))
            throw PATH_ERROR;
          if (regexpStr.length === 1 && regExpMetaChars.has(regexpStr))
            throw PATH_ERROR;
        }
        keys.push(regexpStr);
        nextNode = node.#children[regexpStr];
        if (!nextNode) {
          if (regexpStr !== "[^]*" && regexpStr !== "(?:|/[^]*)") {
            for (const k in node.#children)
              if ((regexpStr.length > 1 || k.length > 1) && k !== "[^]*" && k !== "(?:|/[^]*)")
                throw PATH_ERROR;
          }
          nextNode = node.#children[regexpStr] = new Node2();
        }
        if (name !== "") {
          nextNode.#varIndex ??= context.varIndex++;
          paramMap.push([name, nextNode.#varIndex]);
        }
      } else {
        keys.push(token);
        nextNode = node.#children[token];
        if (!nextNode) {
          for (const k in node.#children)
            if (k.length > 1 && k !== "[^]*" && k !== "(?:|/[^]*)")
              throw PATH_ERROR;
          nextNode = node.#children[token] = new Node2();
        }
      }
      node = nextNode;
    }
    if (node.#index !== void 0)
      throw PATH_ERROR;
    node.#index = index;
  }
  buildRegExpStr() {
    const strList = Object.keys(this.#children).sort(compareKey).map((k) => {
      const c = this.#children[k];
      const childStr = c.buildRegExpStr();
      return childStr === "" ? "" : (typeof c.#varIndex === "number" ? `(${k})@${c.#varIndex}` : regExpMetaChars.has(k) ? `\\${k}` : k) + childStr;
    }).filter(Boolean);
    if (typeof this.#index === "number" && this.#index !== -1)
      strList.unshift(`#${this.#index}`);
    if (strList.length === 0)
      return "";
    if (strList.length === 1)
      return strList[0];
    return "(?:" + strList.join("|") + ")";
  }
}, "Node");

// ../../node_modules/hono/dist/router/reg-exp-router/trie.js
var Trie = /* @__PURE__ */ __name(class {
  #context = { varIndex: 0 };
  #root = new Node();
  #index = 0;
  paths = createNullObject();
  insert(path, isStatic) {
    const keys = [];
    if (isStatic) {
      this.#root.insert(path.split(""), -1, [], this.#context, keys);
      this.paths[path] = [
        -1,
        [],
        keys
      ];
      return;
    }
    const paramAssoc = [];
    const groups = [];
    let markedPath = path;
    for (let i = 0; ; ) {
      let replaced = false;
      markedPath = markedPath.replace(/\{(?:\{[\d,]+\}|[^}])+\}/g, (m) => {
        const mark = `@\\${i}`;
        groups[i] = [mark, m];
        i++;
        replaced = true;
        return mark;
      });
      if (!replaced)
        break;
    }
    const tokens = markedPath.match(/(?::[^\/]+)|(?:\/\*$)|./gs) || [];
    for (let i = groups.length - 1; i >= 0; i--) {
      const [mark] = groups[i];
      for (let j = tokens.length - 1; j >= 0; j--)
        if (tokens[j].indexOf(mark) !== -1) {
          tokens[j] = tokens[j].replace(mark, groups[i][1]);
          break;
        }
    }
    this.#root.insert(tokens, this.#index, paramAssoc, this.#context, keys);
    this.paths[path] = [
      this.#index++,
      paramAssoc,
      keys
    ];
  }
  buildRegExp() {
    let regexp = this.#root.buildRegExpStr();
    if (regexp === "")
      return [
        /^$/,
        [],
        []
      ];
    let captureIndex = 0;
    const indexReplacementMap = [];
    const paramReplacementMap = [];
    regexp = regexp.replace(/#(\d+)|@(\d+)|\.\*\$/g, (_, handlerIndex, paramIndex) => {
      if (handlerIndex !== void 0) {
        indexReplacementMap[++captureIndex] = Number(handlerIndex);
        return "$()";
      }
      if (paramIndex !== void 0) {
        paramReplacementMap[Number(paramIndex)] = ++captureIndex;
        return "";
      }
      return "";
    });
    return [
      new RegExp(`^${regexp}`),
      indexReplacementMap,
      paramReplacementMap
    ];
  }
}, "Trie");

// ../../node_modules/hono/dist/router/reg-exp-router/router.js
function endsWithWildcard(keys) {
  const tail = keys[keys.length - 1];
  return tail === "[^]*" || tail === "(?:|/[^]*)";
}
__name(endsWithWildcard, "endsWithWildcard");
function covers(wildcard, target) {
  const last = wildcard.length - 1;
  for (let i = 0; i < last; i++)
    if (wildcard[i] !== target[i])
      return false;
  return wildcard[last] === "[^]*" || target.length === last || target[last] === "/";
}
__name(covers, "covers");
var RegExpRouter = /* @__PURE__ */ __name(class {
  name = "RegExpRouter";
  #handlers;
  #tries;
  constructor() {
    this.#handlers = { ["ALL"]: [] };
    this.#tries = { ["ALL"]: new Trie() };
  }
  #insertPath(method, path) {
    try {
      this.#tries[method].insert(path, !/\*|\/:/.test(path));
    } catch (e) {
      throw e === PATH_ERROR ? new UnsupportedPathError(path) : e;
    }
  }
  add(method, path, handler) {
    const handlers = this.#handlers;
    if (!handlers)
      throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
    const tries = this.#tries;
    if (!handlers[method]) {
      tries[method] = new Trie();
      handlers[method] = [...handlers["ALL"]];
      for (const p in tries["ALL"].paths)
        this.#insertPath(method, p);
    }
    if (path === "/*")
      path = "*";
    const methods = method === "ALL" ? Object.keys(handlers) : [method];
    const paths = checkOptionalParameter(path) || [path];
    for (const path2 of paths)
      for (const m of methods) {
        if (!tries[m].paths[path2])
          this.#insertPath(m, path2);
        handlers[m].push([handler, path2]);
      }
  }
  match = match;
  buildAllMatchers() {
    const matchers = createNullObject();
    for (const method of Object.keys(this.#handlers))
      matchers[method] = this.#buildMatcher(method);
    this.#handlers = this.#tries = void 0;
    return matchers;
  }
  #buildMatcher(method) {
    const handlers = this.#handlers[method];
    const trie = this.#tries[method];
    const staticMap = createNullObject();
    const handlerData = [];
    const [regexp, indexReplacementMap, paramReplacementMap] = trie.buildRegExp();
    const own = createNullObject();
    const entries = handlers.map(([h, p], i) => {
      (own[p] ??= []).push(i);
      return [h, trie.paths[p][1].reduceRight((map, [key, varIndex]) => {
        map[key] = paramReplacementMap[varIndex];
        return map;
      }, createNullObject())];
    });
    const wildcards = Object.keys(own).filter((p) => endsWithWildcard(trie.paths[p][2]));
    for (const path in trie.paths) {
      const [index, , keys] = trie.paths[path];
      const indexes = [...own[path]];
      for (const p of wildcards)
        if (p !== path && covers(trie.paths[p][2], keys))
          indexes.push(...own[p]);
      const data = indexes.sort((a, b) => a - b).map((i) => entries[i]);
      if (index === -1) {
        const last = Math.max(-1, ...data.flatMap(([, map]) => Object.values(map)));
        staticMap[path] = [data, last === -1 ? emptyParam : path.match(regexp).slice(0, last + 1)];
      } else
        handlerData[index] = data;
    }
    return [
      regexp,
      indexReplacementMap.map((i) => handlerData[i]),
      staticMap
    ];
  }
}, "RegExpRouter");

// ../../node_modules/hono/dist/router/smart-router/router.js
var SmartRouter = /* @__PURE__ */ __name(class {
  name = "SmartRouter";
  #routers = [];
  #routes = [];
  constructor(init) {
    this.#routers = init.routers;
  }
  add(method, path, handler) {
    if (!this.#routes)
      throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
    this.#routes.push([
      method,
      path,
      handler
    ]);
  }
  match(method, path) {
    if (!this.#routes)
      throw new Error("Fatal error");
    const routers = this.#routers;
    const routes = this.#routes;
    const len = routers.length;
    let i = 0;
    let res;
    for (; i < len; i++) {
      const router = routers[i];
      try {
        for (let i2 = 0, len2 = routes.length; i2 < len2; i2++)
          router.add(...routes[i2]);
        res = router.match(method, path);
      } catch (e) {
        if (e instanceof UnsupportedPathError)
          continue;
        throw e;
      }
      this.match = router.match.bind(router);
      this.#routers = [router];
      this.#routes = void 0;
      break;
    }
    if (i === len)
      throw new Error("Fatal error");
    this.name = `SmartRouter + ${this.activeRouter.name}`;
    return res;
  }
  get activeRouter() {
    if (this.#routes || this.#routers.length !== 1)
      throw new Error("No active router has been determined yet.");
    return this.#routers[0];
  }
}, "SmartRouter");

// ../../node_modules/hono/dist/router/trie-router/node.js
var emptyParams = createNullObject();
var order = 0;
var Node3 = /* @__PURE__ */ __name(class Node4 {
  #methods = [];
  #children = createNullObject();
  #patterns = [];
  #pattern;
  #params = emptyParams;
  insert(method, path, handler) {
    let curNode = this;
    const parts = splitRoutingPath(path);
    const possibleKeys = /* @__PURE__ */ new Set();
    let i = 0;
    for (const p of parts) {
      const nextP = parts[++i];
      const pattern = getPattern(p, nextP) || (nextP === void 0 && p && p.indexOf("*") === p.length - 1 ? p : null);
      const isParam = Array.isArray(pattern);
      const key = isParam ? pattern[0] : pattern || p;
      const child = curNode.#children[key] ||= new Node4();
      if (pattern && !child.#pattern) {
        child.#pattern = pattern;
        curNode.#patterns.push(child);
      }
      curNode = child;
      if (isParam)
        possibleKeys.add(pattern[1]);
    }
    const methodMap = createNullObject();
    methodMap[method] = {
      handler,
      possibleKeys: [...possibleKeys],
      score: ++order
    };
    curNode.#methods.push(methodMap);
  }
  #pushHandlerSets(handlerSets, node, method, nodeParams, params) {
    for (let i = 0, len = node.#methods.length; i < len; i++) {
      const m = node.#methods[i];
      const handlerSet = m[method] || m["ALL"];
      if (handlerSet) {
        handlerSet.params = createNullObject();
        handlerSets.push(handlerSet);
        for (let i2 = 0, len2 = handlerSet.possibleKeys.length; i2 < len2; i2++) {
          const key = handlerSet.possibleKeys[i2];
          handlerSet.params[key] = params?.[key] && !i2 ? params[key] : nodeParams[key] ?? params?.[key];
        }
      }
    }
  }
  search(method, path) {
    const handlerSets = [];
    this.#params = emptyParams;
    let curNodes = [this];
    const parts = splitPath(path);
    const curNodesQueue = [];
    const len = parts.length;
    let partOffsets = null;
    for (let i = 0; i < len; i++) {
      const part = parts[i];
      const isLast = i === len - 1;
      const tempNodes = [];
      for (let j = 0, len2 = curNodes.length; j < len2; j++) {
        const node = curNodes[j];
        const nextNode = node.#children[part];
        if (nextNode) {
          nextNode.#params = node.#params;
          if (isLast) {
            if (nextNode.#children["*"])
              this.#pushHandlerSets(handlerSets, nextNode.#children["*"], method, node.#params);
            this.#pushHandlerSets(handlerSets, nextNode, method, node.#params);
          } else
            tempNodes.push(nextNode);
        }
        for (const child of node.#patterns) {
          const pattern = child.#pattern;
          const params = node.#params === emptyParams ? {} : { ...node.#params };
          if (typeof pattern === "string") {
            if (pattern === "*" || part.startsWith(pattern.slice(0, -1))) {
              this.#pushHandlerSets(handlerSets, child, method, node.#params);
              if (pattern === "*" && part !== "") {
                child.#params = params;
                tempNodes.push(child);
              }
            }
            continue;
          }
          const [, name, matcher] = pattern;
          if (!part && matcher === true)
            continue;
          if (matcher !== true) {
            if (!partOffsets) {
              partOffsets = [];
              let offset = path[0] === "/" ? 1 : 0;
              for (let p = 0; p < len; p++) {
                partOffsets[p] = offset;
                offset += parts[p].length + 1;
              }
            }
            const restPathString = path.slice(partOffsets[i]);
            const m = matcher.exec(restPathString);
            if (m) {
              if (!Object.hasOwn(params, name))
                params[name] = m[0];
              this.#pushHandlerSets(handlerSets, child, method, node.#params, params);
              if (m[0].length === restPathString.length && child.#children["*"])
                this.#pushHandlerSets(handlerSets, child.#children["*"], method, node.#params, params);
              for (const _ in child.#children) {
                child.#params = params;
                const componentCount = m[0].match(/\//g)?.length ?? 0;
                (curNodesQueue[componentCount] ||= []).push(child);
                break;
              }
              continue;
            }
          }
          if (matcher === true || matcher.test(part)) {
            if (!Object.hasOwn(params, name))
              params[name] = part;
            if (isLast) {
              this.#pushHandlerSets(handlerSets, child, method, params, node.#params);
              if (child.#children["*"])
                this.#pushHandlerSets(handlerSets, child.#children["*"], method, params, node.#params);
            } else {
              child.#params = params;
              tempNodes.push(child);
            }
          }
        }
      }
      const shifted = curNodesQueue.shift();
      curNodes = shifted ? tempNodes.concat(shifted) : tempNodes;
    }
    if (handlerSets[1])
      handlerSets.sort((a, b) => {
        return a.score - b.score;
      });
    return [handlerSets.map(({ handler, params }) => [handler, params])];
  }
}, "Node");

// ../../node_modules/hono/dist/router/trie-router/router.js
var TrieRouter = /* @__PURE__ */ __name(class {
  name = "TrieRouter";
  #node = new Node3();
  add(method, path, handler) {
    for (const result of checkOptionalParameter(path) || [path])
      this.#node.insert(method, result, handler);
  }
  match(method, path) {
    return this.#node.search(method, path);
  }
}, "TrieRouter");

// ../../node_modules/hono/dist/hono.js
var Hono3 = /* @__PURE__ */ __name(class extends Hono {
  /**
  * Creates an instance of the Hono class.
  *
  * @param options - Optional configuration options for the Hono instance.
  */
  constructor(options = {}) {
    super(options);
    this.router = options.router ?? new SmartRouter({ routers: [new RegExpRouter(), new TrieRouter()] });
  }
}, "Hono");

// ../../node_modules/hono/dist/middleware/cors/index.js
var cors = /* @__PURE__ */ __name((options) => {
  const opts = {
    origin: "*",
    allowMethods: [
      "GET",
      "HEAD",
      "PUT",
      "POST",
      "DELETE",
      "PATCH",
      "QUERY"
    ],
    allowHeaders: [],
    exposeHeaders: [],
    ...options
  };
  const exposeHeadersStr = opts.exposeHeaders?.length ? opts.exposeHeaders.join(",") : void 0;
  const allowHeadersStr = opts.allowHeaders?.length ? opts.allowHeaders.join(",") : void 0;
  const findAllowOrigin = ((optsOrigin) => {
    if (typeof optsOrigin === "string") {
      if (optsOrigin === "*")
        return () => optsOrigin;
      else
        return (origin) => optsOrigin === origin ? origin : null;
    } else if (typeof optsOrigin === "function")
      return optsOrigin;
    else
      return (origin) => optsOrigin.includes(origin) ? origin : null;
  })(opts.origin);
  const findAllowMethods = ((optsAllowMethods) => {
    if (typeof optsAllowMethods === "function")
      return async (origin, c) => (await optsAllowMethods(origin, c)).join(",");
    else if (Array.isArray(optsAllowMethods)) {
      const methodsStr = optsAllowMethods.join(",");
      return () => methodsStr;
    } else
      return () => "";
  })(opts.allowMethods);
  return /* @__PURE__ */ __name(async function cors2(c, next) {
    function set(key, value) {
      c.res.headers.set(key, value);
    }
    __name(set, "set");
    const allowOrigin = await findAllowOrigin(c.req.header("origin") || "", c);
    if (allowOrigin)
      set("Access-Control-Allow-Origin", allowOrigin);
    if (opts.credentials)
      set("Access-Control-Allow-Credentials", "true");
    if (exposeHeadersStr)
      set("Access-Control-Expose-Headers", exposeHeadersStr);
    if (c.req.method === "OPTIONS") {
      if (opts.origin !== "*")
        c.res.headers.append("Vary", "Origin");
      if (opts.maxAge != null)
        set("Access-Control-Max-Age", opts.maxAge.toString());
      const allowMethods = await findAllowMethods(c.req.header("origin") || "", c);
      if (allowMethods)
        set("Access-Control-Allow-Methods", allowMethods);
      let headersStr = allowHeadersStr;
      if (!headersStr) {
        const requestHeaders = c.req.header("Access-Control-Request-Headers");
        if (requestHeaders)
          headersStr = requestHeaders.split(",").map((h) => h.trim()).join(",");
      }
      if (headersStr) {
        set("Access-Control-Allow-Headers", headersStr);
        c.res.headers.append("Vary", "Access-Control-Request-Headers");
      }
      c.res.headers.delete("Content-Length");
      c.res.headers.delete("Content-Type");
      return new Response(null, {
        headers: c.res.headers,
        status: 204,
        statusText: "No Content"
      });
    }
    await next();
    if (opts.origin !== "*")
      c.header("Vary", "Origin", { append: true });
  }, "cors");
}, "cors");

// ../../node_modules/hono/dist/utils/cookie.js
var validCookieNameRegEx = /^[\w!#$%&'*.^`|~+-]+$/;
var relaxedCookieNameRegEx = /^[!#-:<>-[\]-~]+$/;
var validCookieValueRegEx = /^[ !#-:<-[\]-~]*$/;
var trimCookieWhitespace = /* @__PURE__ */ __name((value) => {
  let start = 0;
  let end = value.length;
  while (start < end) {
    const charCode = value.charCodeAt(start);
    if (charCode !== 32 && charCode !== 9)
      break;
    start++;
  }
  while (end > start) {
    const charCode = value.charCodeAt(end - 1);
    if (charCode !== 32 && charCode !== 9)
      break;
    end--;
  }
  return start === 0 && end === value.length ? value : value.slice(start, end);
}, "trimCookieWhitespace");
var parse = /* @__PURE__ */ __name((cookie, name) => {
  if (name && cookie.indexOf(name) === -1)
    return {};
  const pairs = cookie.split(";");
  const parsedCookie = /* @__PURE__ */ Object.create(null);
  for (const pairStr of pairs) {
    const valueStartPos = pairStr.indexOf("=");
    if (valueStartPos === -1)
      continue;
    const cookieName = trimCookieWhitespace(pairStr.substring(0, valueStartPos));
    if (name && name !== cookieName || !relaxedCookieNameRegEx.test(cookieName) || cookieName in parsedCookie)
      continue;
    let cookieValue = trimCookieWhitespace(pairStr.substring(valueStartPos + 1));
    if (cookieValue.length >= 2 && cookieValue.startsWith('"') && cookieValue.endsWith('"'))
      cookieValue = cookieValue.slice(1, -1);
    if (validCookieValueRegEx.test(cookieValue)) {
      parsedCookie[cookieName] = tryDecodeURIComponent(cookieValue);
      if (name)
        break;
    }
  }
  return parsedCookie;
}, "parse");
var _serialize = /* @__PURE__ */ __name((name, value, opt = {}) => {
  if (!validCookieNameRegEx.test(name))
    throw new Error("Invalid cookie name");
  let cookie = `${name}=${value}`;
  if (/^__secure-/i.test(name) && !opt.secure)
    throw new Error("__Secure- Cookie must have Secure attributes");
  if (/^__host-/i.test(name)) {
    if (!opt.secure)
      throw new Error("__Host- Cookie must have Secure attributes");
    if (opt.path !== "/")
      throw new Error('__Host- Cookie must have Path attributes with "/"');
    if (opt.domain)
      throw new Error("__Host- Cookie must not have Domain attributes");
  }
  for (const key of [
    "domain",
    "path",
    "sameSite",
    "priority"
  ])
    if (opt[key] && /[;\r\n]/.test(opt[key]))
      throw new Error(`${key} must not contain ";", "\\r", or "\\n"`);
  if (opt && typeof opt.maxAge === "number" && opt.maxAge >= 0) {
    if (opt.maxAge > 3456e4)
      throw new Error("Cookies Max-Age SHOULD NOT be greater than 400 days (34560000 seconds) in duration.");
    cookie += `; Max-Age=${opt.maxAge | 0}`;
  }
  if (opt.domain && opt.prefix !== "host")
    cookie += `; Domain=${opt.domain}`;
  if (opt.path)
    cookie += `; Path=${opt.path}`;
  if (opt.expires) {
    if (opt.expires.getTime() - Date.now() > 3456e7)
      throw new Error("Cookies Expires SHOULD NOT be greater than 400 days (34560000 seconds) in the future.");
    cookie += `; Expires=${opt.expires.toUTCString()}`;
  }
  if (opt.httpOnly)
    cookie += "; HttpOnly";
  if (opt.secure)
    cookie += "; Secure";
  if (opt.sameSite)
    cookie += `; SameSite=${opt.sameSite.charAt(0).toUpperCase() + opt.sameSite.slice(1)}`;
  if (opt.priority)
    cookie += `; Priority=${opt.priority.charAt(0).toUpperCase() + opt.priority.slice(1)}`;
  if (opt.partitioned) {
    if (!opt.secure)
      throw new Error("Partitioned Cookie must have Secure attributes");
    cookie += "; Partitioned";
  }
  return cookie;
}, "_serialize");
var serialize = /* @__PURE__ */ __name((name, value, opt) => {
  value = encodeURIComponent(value);
  return _serialize(name, value, opt);
}, "serialize");

// ../../node_modules/hono/dist/helper/cookie/index.js
var getCookie = /* @__PURE__ */ __name((c, key, prefix) => {
  const cookie = c.req.raw.headers.get("Cookie");
  if (typeof key === "string") {
    if (!cookie)
      return;
    let finalKey = key;
    if (prefix === "secure")
      finalKey = "__Secure-" + key;
    else if (prefix === "host")
      finalKey = "__Host-" + key;
    return parse(cookie, finalKey)[finalKey];
  }
  if (!cookie)
    return {};
  return parse(cookie);
}, "getCookie");
var generateCookie = /* @__PURE__ */ __name((name, value, opt) => {
  let cookie;
  if (opt?.prefix === "secure")
    cookie = serialize("__Secure-" + name, value, {
      path: "/",
      ...opt,
      secure: true
    });
  else if (opt?.prefix === "host")
    cookie = serialize("__Host-" + name, value, {
      ...opt,
      path: "/",
      secure: true,
      domain: void 0
    });
  else
    cookie = serialize(name, value, {
      path: "/",
      ...opt
    });
  return cookie;
}, "generateCookie");
var setCookie = /* @__PURE__ */ __name((c, name, value, opt) => {
  const cookie = generateCookie(name, value, opt);
  c.header("Set-Cookie", cookie, { append: true });
}, "setCookie");
var deleteCookie = /* @__PURE__ */ __name((c, name, opt) => {
  const deletedCookie = getCookie(c, name, opt?.prefix);
  setCookie(c, name, "", {
    ...opt,
    maxAge: 0
  });
  return deletedCookie;
}, "deleteCookie");

// ../../packages/engine/src/money.ts
function mvrToLaari(mvr) {
  if (!Number.isFinite(mvr)) {
    throw new Error("Invalid MVR amount");
  }
  return Math.round(mvr * 100);
}
__name(mvrToLaari, "mvrToLaari");

// ../../packages/engine/src/dates.ts
var MALDIVES_OFFSET_MS = 5 * 60 * 60 * 1e3;
function toMaldivesDateString(isoOrDate = /* @__PURE__ */ new Date()) {
  if (typeof isoOrDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) {
    return isoOrDate;
  }
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  const shifted = new Date(d.getTime() + MALDIVES_OFFSET_MS);
  return shifted.toISOString().slice(0, 10);
}
__name(toMaldivesDateString, "toMaldivesDateString");
function daysBetween(dateA, dateB) {
  const a = Date.parse(toMaldivesDateString(dateA) + "T00:00:00Z");
  const b = Date.parse(toMaldivesDateString(dateB) + "T00:00:00Z");
  return Math.round((b - a) / (24 * 60 * 60 * 1e3));
}
__name(daysBetween, "daysBetween");
function getMonthlyBudgetCycle(referenceDate, anchorDay) {
  const dayClamp = Math.max(1, Math.min(28, Math.floor(anchorDay)));
  const ref = toMaldivesDateString(referenceDate);
  const [year, month, day] = ref.split("-").map(Number);
  let startYear = year;
  let startMonth = month;
  if (day < dayClamp) {
    startMonth -= 1;
    if (startMonth === 0) {
      startMonth = 12;
      startYear -= 1;
    }
  }
  let endYear = startYear;
  let endMonth = startMonth + 1;
  if (endMonth === 13) {
    endMonth = 1;
    endYear += 1;
  }
  const startStr = `${startYear}-${String(startMonth).padStart(2, "0")}-${String(dayClamp).padStart(2, "0")}`;
  const nextStart = new Date(Date.UTC(endYear, endMonth - 1, dayClamp));
  nextStart.setUTCDate(nextStart.getUTCDate() - 1);
  const endStr = nextStart.toISOString().slice(0, 10);
  return { startDate: startStr, endDate: endStr };
}
__name(getMonthlyBudgetCycle, "getMonthlyBudgetCycle");
function getSundayToSaturdayWeek(referenceDate) {
  const ref = toMaldivesDateString(referenceDate);
  const d = /* @__PURE__ */ new Date(ref + "T00:00:00Z");
  const dow = d.getUTCDay();
  const start = new Date(d);
  start.setUTCDate(d.getUTCDate() - dow);
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10)
  };
}
__name(getSundayToSaturdayWeek, "getSundayToSaturdayWeek");

// ../../packages/engine/src/engine.ts
var STALE_ACCOUNT_DAYS = 7;
function calculateActualLiquidBalance(accounts, referenceDate = toMaldivesDateString()) {
  let totalLaari = 0;
  let confirmedLaari = 0;
  let estimatedLaari = 0;
  const staleAccountIds = [];
  for (const acc of accounts) {
    totalLaari += acc.balanceLaari;
    if (acc.isConfirmed) {
      confirmedLaari += acc.balanceLaari;
    } else {
      estimatedLaari += acc.balanceLaari;
    }
    if (!acc.lastVerifiedAt || daysBetween(acc.lastVerifiedAt, referenceDate) > STALE_ACCOUNT_DAYS) {
      staleAccountIds.push(acc.id);
    }
  }
  let confidence = "confirmed";
  if (accounts.length === 0) {
    confidence = "unknown";
  } else if (staleAccountIds.length > 0 && estimatedLaari > 0) {
    confidence = "outdated";
  } else if (estimatedLaari > 0) {
    confidence = "estimated";
  } else if (staleAccountIds.length > 0) {
    confidence = "outdated";
  }
  return {
    totalLaari,
    confirmedLaari,
    estimatedLaari,
    confidence,
    staleAccountIds
  };
}
__name(calculateActualLiquidBalance, "calculateActualLiquidBalance");
function calculatePendingIncome(trips) {
  let totalPendingLaari = 0;
  let pendingCount = 0;
  for (const trip of trips) {
    if (trip.status === "earned_pending" || trip.status === "partial") {
      const remaining = Math.max(0, trip.fareLaari - trip.paidLaari);
      if (remaining > 0) {
        totalPendingLaari += remaining;
        pendingCount += 1;
      }
    }
  }
  return { totalPendingLaari, pendingCount };
}
__name(calculatePendingIncome, "calculatePendingIncome");
function calculateSafeToSpend(params) {
  const referenceDate = params.referenceDate ?? toMaldivesDateString();
  const liquid = calculateActualLiquidBalance(params.accounts, referenceDate);
  let totalReservedEssentialLaari = 0;
  const underfundedReserves = [];
  for (const res of params.reserves) {
    if (res.isEssential) {
      totalReservedEssentialLaari += res.allocatedLaari;
      if (res.targetLaari > res.allocatedLaari) {
        underfundedReserves.push({
          reserveId: res.id,
          name: res.name,
          shortfallLaari: res.targetLaari - res.allocatedLaari,
          dueDay: res.dueDay ?? null
        });
      }
    }
  }
  const totalPlannedDebt = params.debts.filter((d) => !d.isSettled).reduce((sum, d) => sum + Math.min(d.plannedMonthlyLaari, d.outstandingLaari), 0);
  const alreadyPaidDebtInCycle = params.debtPaymentsInCycle.reduce((sum, p) => sum + p.amountLaari, 0);
  const remainingPlannedDebtLaari = Math.max(0, totalPlannedDebt - alreadyPaidDebtInCycle);
  const totalPlannedSavings = params.savingsGoals.reduce(
    (sum, g) => sum + Math.max(0, Math.min(g.plannedMonthlyLaari, g.targetLaari - g.currentLaari)),
    0
  );
  const remainingPlannedSavingsLaari = Math.max(
    0,
    totalPlannedSavings - Math.max(0, params.savingsContributedInCycleLaari)
  );
  const safeToSpendLaari = liquid.totalLaari - totalReservedEssentialLaari - remainingPlannedDebtLaari - remainingPlannedSavingsLaari;
  const isNegative = safeToSpendLaari < 0;
  const shortfallLaari = isNegative ? Math.abs(safeToSpendLaari) : 0;
  const atRiskObligations = [];
  for (const rule of params.recurringRules) {
    if (!rule.isActive || !rule.isEssential)
      continue;
    const daysUntil = daysBetween(referenceDate, rule.nextDueAt);
    if (daysUntil >= -7 && daysUntil <= 14) {
      if (isNegative || liquid.totalLaari < rule.amountLaari) {
        atRiskObligations.push({
          id: rule.id,
          name: rule.name,
          amountLaari: rule.amountLaari,
          nextDueAt: rule.nextDueAt
        });
      }
    }
  }
  const recoverySuggestions = [];
  if (isNegative) {
    recoverySuggestions.push("Pause discretionary spending until Safe-to-Spend returns above MVR 0.");
    if (remainingPlannedDebtLaari > 0 || remainingPlannedSavingsLaari > 0) {
      recoverySuggestions.push(
        "Temporarily reduce this cycle\u2019s planned debt/savings contributions (requires your approval)."
      );
    }
    if (atRiskObligations.length > 0) {
      recoverySuggestions.push(
        `Prioritise upcoming essential bills: ${atRiskObligations.map((o) => o.name).join(", ")}.`
      );
    }
  }
  return {
    actualLiquidLaari: liquid.totalLaari,
    totalReservedEssentialLaari,
    remainingPlannedDebtLaari,
    remainingPlannedSavingsLaari,
    safeToSpendLaari,
    isNegative,
    shortfallLaari,
    underfundedReserves,
    atRiskObligations,
    recoverySuggestions
  };
}
__name(calculateSafeToSpend, "calculateSafeToSpend");
function recommendIncomeAllocation(params) {
  let remaining = Math.max(0, Math.round(params.incomeLaari));
  const items = [];
  if (params.safeToSpendResult.isNegative && remaining > 0) {
    const cover = Math.min(remaining, params.safeToSpendResult.shortfallLaari);
    items.push({
      targetType: "safe_to_spend",
      targetId: null,
      label: "Cover Current Shortfall",
      recommendedLaari: cover,
      reason: "Restores Safe-to-Spend back toward MVR 0.00 before new allocations."
    });
    remaining -= cover;
  }
  const essentialUnderfunded = params.reserves.filter((r) => r.isEssential && r.targetLaari > r.allocatedLaari).sort((a, b) => (a.dueDay ?? 31) - (b.dueDay ?? 31) || a.priority - b.priority);
  for (const res of essentialUnderfunded) {
    if (remaining <= 0)
      break;
    const needed = res.targetLaari - res.allocatedLaari;
    const alloc = Math.min(remaining, needed);
    if (alloc > 0) {
      items.push({
        targetType: "reserve",
        targetId: res.id,
        label: res.name,
        recommendedLaari: alloc,
        reason: res.dueDay ? `Essential reserve (due day ${res.dueDay})` : "Essential monthly reserve"
      });
      remaining -= alloc;
    }
  }
  const activeDebts = params.debts.filter((d) => !d.isSettled && d.outstandingLaari > 0);
  const activeGoals = params.savingsGoals.filter((g) => g.currentLaari < g.targetLaari);
  if (remaining > 0 && (activeDebts.length > 0 || activeGoals.length > 0)) {
    const debtWeight = params.debtWeightPct ?? 60;
    const savingsWeight = params.savingsWeightPct ?? 40;
    const totalWeight = Math.max(1, debtWeight + savingsWeight);
    const investable = params.isUnexpected ? Math.round(remaining * 0.85) : Math.round(remaining * 0.5);
    if (investable > 0) {
      let debtShare = activeDebts.length > 0 ? Math.round(investable * debtWeight / totalWeight) : 0;
      let savingsShare = activeGoals.length > 0 ? investable - debtShare : 0;
      if (activeDebts.length > 0 && debtShare > 0) {
        const topDebt = [...activeDebts].sort((a, b) => {
          const rank = { urgent: 0, moderate: 1, flexible: 2 };
          return rank[a.urgency] - rank[b.urgency];
        })[0];
        const actualDebtAlloc = Math.min(debtShare, topDebt.outstandingLaari);
        if (actualDebtAlloc > 0) {
          items.push({
            targetType: "debt",
            targetId: topDebt.id,
            label: `Debt: ${topDebt.creditorNickname || topDebt.creditorName}`,
            recommendedLaari: actualDebtAlloc,
            reason: `Progressing ${topDebt.urgency} debt repayment`
          });
          remaining -= actualDebtAlloc;
        }
      }
      if (activeGoals.length > 0 && savingsShare > 0) {
        const topGoal = [...activeGoals].sort(
          (a, b) => Number(b.isEmergencyFund) - Number(a.isEmergencyFund) || a.priority - b.priority
        )[0];
        const gap = topGoal.targetLaari - topGoal.currentLaari;
        const actualSavingsAlloc = Math.min(savingsShare, gap, remaining);
        if (actualSavingsAlloc > 0) {
          items.push({
            targetType: "savings",
            targetId: topGoal.id,
            label: `Savings: ${topGoal.name}`,
            recommendedLaari: actualSavingsAlloc,
            reason: topGoal.isEmergencyFund ? "Building emergency buffer" : "Savings goal contribution"
          });
          remaining -= actualSavingsAlloc;
        }
      }
    }
  }
  if (remaining > 0) {
    items.push({
      targetType: "safe_to_spend",
      targetId: null,
      label: "Safe-to-Spend",
      recommendedLaari: remaining,
      reason: "Uncommitted liquid cash available for flexible spending"
    });
  }
  return {
    totalIncomeLaari: params.incomeLaari,
    isUnexpected: Boolean(params.isUnexpected),
    items
  };
}
__name(recommendIncomeAllocation, "recommendIncomeAllocation");
function reconcileTripPayments(params) {
  let remaining = Math.max(0, Math.round(params.paymentAmountLaari));
  const pending = [...params.trips].filter((t) => t.status === "earned_pending" || t.status === "partial").sort((a, b) => a.earnedAt.localeCompare(b.earnedAt));
  const allocations = [];
  for (const trip of pending) {
    if (remaining <= 0)
      break;
    const due = Math.max(0, trip.fareLaari - trip.paidLaari);
    if (due === 0)
      continue;
    const applied = Math.min(remaining, due);
    const totalPaid = trip.paidLaari + applied;
    const newStatus = totalPaid >= trip.fareLaari ? "received" : "partial";
    allocations.push({
      tripId: trip.id,
      appliedLaari: applied,
      newStatus
    });
    remaining -= applied;
  }
  return {
    allocations,
    unallocatedRemainderLaari: remaining
  };
}
__name(reconcileTripPayments, "reconcileTripPayments");
function detectDuplicateTransaction(candidate, existing) {
  const candidateDate = toMaldivesDateString(candidate.occurredAt);
  for (const tx of existing) {
    if (tx.isDeleted)
      continue;
    if (tx.accountId === candidate.accountId && tx.type === candidate.type && tx.amountLaari === candidate.amountLaari && toMaldivesDateString(tx.occurredAt) === candidateDate) {
      return tx;
    }
  }
  return null;
}
__name(detectDuplicateTransaction, "detectDuplicateTransaction");
function calculateDebtMetrics(debts, payments, referenceDate = toMaldivesDateString()) {
  const totalOriginalLaari = debts.reduce((s, d) => s + d.originalLaari, 0);
  const totalOutstandingLaari = debts.reduce((s, d) => s + (d.isSettled ? 0 : d.outstandingLaari), 0);
  const totalRepaidLaari = Math.max(0, totalOriginalLaari - totalOutstandingLaari);
  const progressPct = totalOriginalLaari > 0 ? Math.min(100, Math.round(totalRepaidLaari / totalOriginalLaari * 1e3) / 10) : 100;
  const recentPayments = payments.filter((p) => {
    const age = daysBetween(p.paidAt, referenceDate);
    return age >= 0 && age <= 90;
  });
  const recentSum = recentPayments.reduce((s, p) => s + p.amountLaari, 0);
  const monthlyRate = recentSum > 0 ? recentSum / 3 : debts.reduce((s, d) => s + d.plannedMonthlyLaari, 0);
  const estimatedDebtFreeMonths = totalOutstandingLaari === 0 ? 0 : monthlyRate > 0 ? Math.ceil(totalOutstandingLaari / monthlyRate) : null;
  return {
    totalOriginalLaari,
    totalOutstandingLaari,
    totalRepaidLaari,
    progressPct,
    estimatedDebtFreeMonths
  };
}
__name(calculateDebtMetrics, "calculateDebtMetrics");
function calculateNetWorth(params) {
  const actualLiquidLaari = params.accounts.reduce((s, a) => s + a.balanceLaari, 0);
  const nonLiquidAssetsLaari = params.nonLiquidAssetsLaari ?? 0;
  const totalDebtLaari = params.debts.reduce((s, d) => s + (d.isSettled ? 0 : d.outstandingLaari), 0);
  const netWorthLaari = actualLiquidLaari + nonLiquidAssetsLaari - totalDebtLaari;
  return {
    actualLiquidLaari,
    nonLiquidAssetsLaari,
    totalDebtLaari,
    netWorthLaari
  };
}
__name(calculateNetWorth, "calculateNetWorth");
function generatePeriodReport(params) {
  const catMap = new Map(params.categories.map((c) => [c.id, c]));
  let receivedIncomeLaari = 0;
  let workExpensesLaari = 0;
  let personalExpensesLaari = 0;
  let debtRepaymentsLaari = 0;
  let charityLaari = 0;
  const dailyEarnings = /* @__PURE__ */ new Map();
  for (const tx of params.transactions) {
    if (tx.isDeleted)
      continue;
    const d = toMaldivesDateString(tx.occurredAt);
    if (d < params.startDate || d > params.endDate)
      continue;
    if (tx.type === "transfer_in" || tx.type === "transfer_out" || tx.type === "adjustment") {
      continue;
    }
    if (tx.type === "income") {
      receivedIncomeLaari += tx.amountLaari;
      dailyEarnings.set(d, (dailyEarnings.get(d) ?? 0) + tx.amountLaari);
    } else if (tx.type === "debt_repayment") {
      debtRepaymentsLaari += tx.amountLaari;
    } else if (tx.type === "expense") {
      const cat = tx.categoryId ? catMap.get(tx.categoryId) : void 0;
      if (cat?.kind === "work_expense") {
        workExpensesLaari += tx.amountLaari;
      } else if (cat?.kind === "charity") {
        charityLaari += tx.amountLaari;
      } else {
        personalExpensesLaari += tx.amountLaari;
      }
    }
  }
  let earnedIncomeLaari = 0;
  let pendingIncomeLaari = 0;
  for (const trip of params.trips) {
    if (trip.status === "cancelled")
      continue;
    const d = toMaldivesDateString(trip.earnedAt);
    if (d < params.startDate || d > params.endDate)
      continue;
    earnedIncomeLaari += trip.fareLaari;
    if (trip.status === "earned_pending" || trip.status === "partial") {
      pendingIncomeLaari += Math.max(0, trip.fareLaari - trip.paidLaari);
    }
  }
  let bestEarningDay = null;
  let worstEarningDay = null;
  for (const [date, amountLaari] of dailyEarnings.entries()) {
    if (!bestEarningDay || amountLaari > bestEarningDay.amountLaari) {
      bestEarningDay = { date, amountLaari };
    }
    if (!worstEarningDay || amountLaari < worstEarningDay.amountLaari) {
      worstEarningDay = { date, amountLaari };
    }
  }
  const totalOutflow = workExpensesLaari + personalExpensesLaari + debtRepaymentsLaari + charityLaari;
  return {
    startDate: params.startDate,
    endDate: params.endDate,
    receivedIncomeLaari,
    earnedIncomeLaari,
    pendingIncomeLaari,
    workExpensesLaari,
    personalExpensesLaari,
    debtRepaymentsLaari,
    charityLaari,
    netCashFlowLaari: receivedIncomeLaari - totalOutflow,
    netWorkProfitLaari: receivedIncomeLaari - workExpensesLaari,
    bestEarningDay,
    worstEarningDay
  };
}
__name(generatePeriodReport, "generatePeriodReport");
function generateInsights(params) {
  const insights = [];
  if (params.safeToSpend.isNegative) {
    insights.push({
      id: "negative-safe-to-spend",
      severity: "critical",
      title: "Safe-to-Spend is negative",
      summary: `Shortfall of MVR ${(params.safeToSpend.shortfallLaari / 100).toLocaleString()} against committed reserves and plans.`,
      detail: params.safeToSpend.recoverySuggestions.join(" ")
    });
  }
  if (params.safeToSpend.underfundedReserves.length > 0) {
    insights.push({
      id: "underfunded-reserves",
      severity: "warning",
      title: `${params.safeToSpend.underfundedReserves.length} essential reserve(s) underfunded`,
      summary: `Upcoming commitments like ${params.safeToSpend.underfundedReserves[0].name} need allocation.`,
      detail: "Allocating part of your next trip payment will protect essential bills before discretionary spending."
    });
  }
  if (params.liquid.staleAccountIds.length > 0) {
    insights.push({
      id: "stale-balances",
      severity: "warning",
      title: "Account balances need verification",
      summary: `${params.liquid.staleAccountIds.length} account(s) have not been verified in over 7 days.`,
      detail: "Verify your BML, MIB, and Cash balances so Safe-to-Spend remains reliable."
    });
  }
  if (params.pendingIncomeLaari > 0) {
    insights.push({
      id: "pending-income",
      severity: "info",
      title: "Pending trip payments awaiting receipt",
      summary: `MVR ${(params.pendingIncomeLaari / 100).toLocaleString()} earned but not yet received.`,
      detail: "Pending fares are excluded from Safe-to-Spend until payment actually arrives."
    });
  }
  if (params.estimatedMonthlyWorkExpenseLaari > 0 && params.report.workExpensesLaari > params.estimatedMonthlyWorkExpenseLaari) {
    insights.push({
      id: "work-expense-overrun",
      severity: "warning",
      title: "Work expenses above monthly estimate",
      summary: "Actual pickup & work costs have exceeded your baseline estimate this period.",
      detail: "Review fuel, maintenance, and trip-day food costs to keep net trip profit healthy."
    });
  }
  if (params.debtProgressPct > 0) {
    insights.push({
      id: "debt-progress",
      severity: "positive",
      title: `Debt repayment at ${params.debtProgressPct}%`,
      summary: "Your informal loan balance is trending down.",
      detail: "Consistent repayments alongside small emergency savings keep you resilient."
    });
  }
  return insights;
}
__name(generateInsights, "generateInsights");

// src/auth.ts
var ITERATIONS = 1e4;
function toHex(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(toHex, "toHex");
function fromHex(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}
__name(fromHex, "fromHex");
function generateId() {
  return crypto.randomUUID();
}
__name(generateId, "generateId");
function generateToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}
__name(generateToken, "generateToken");
async function sha256Hex(input) {
  const enc = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", enc);
  return toHex(digest);
}
__name(sha256Hex, "sha256Hex");
async function hashPassword(password, existingSalt) {
  const saltBytes = existingSalt ? fromHex(existingSalt) : crypto.getRandomValues(new Uint8Array(16));
  const saltHex = existingSalt ?? toHex(saltBytes);
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations: ITERATIONS,
      hash: "SHA-256"
    },
    keyMaterial,
    256
  );
  return { hash: toHex(bits), salt: saltHex };
}
__name(hashPassword, "hashPassword");
async function verifyPassword(password, storedHash, storedSalt) {
  const { hash } = await hashPassword(password, storedSalt);
  if (hash.length !== storedHash.length)
    return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) {
    diff |= hash.charCodeAt(i) ^ storedHash.charCodeAt(i);
  }
  return diff === 0;
}
__name(verifyPassword, "verifyPassword");

// src/audit.ts
function buildAuditStatement(db, params) {
  return db.prepare(
    `INSERT INTO audit_logs (id, user_id, workspace_mode, entity_type, entity_id, action, previous_json, next_json, reason)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    generateId(),
    params.userId,
    params.workspaceMode,
    params.entityType,
    params.entityId,
    params.action,
    params.previous !== void 0 ? JSON.stringify(params.previous) : null,
    params.next !== void 0 ? JSON.stringify(params.next) : null,
    params.reason ?? null
  );
}
__name(buildAuditStatement, "buildAuditStatement");

// src/data.ts
async function getWorkspaceSnapshot(db, userId, workspaceMode) {
  const today = toMaldivesDateString();
  const [
    settingsRow,
    accountsRes,
    categoriesRes,
    txRes,
    tripsRes,
    reservesRes,
    debtsRes,
    debtPaymentsRes,
    savingsRes,
    recurringRes,
    subsRes
  ] = await Promise.all([
    db.prepare(`SELECT * FROM user_settings WHERE user_id = ?`).bind(userId).first(),
    db.prepare(`SELECT * FROM accounts WHERE user_id = ? AND workspace_mode = ? ORDER BY sort_order, created_at`).bind(userId, workspaceMode).all(),
    db.prepare(`SELECT * FROM categories WHERE user_id = ? AND workspace_mode = ? ORDER BY kind, name`).bind(userId, workspaceMode).all(),
    db.prepare(`SELECT * FROM transactions WHERE user_id = ? AND workspace_mode = ? AND is_deleted = 0 ORDER BY occurred_at DESC, created_at DESC LIMIT 500`).bind(userId, workspaceMode).all(),
    db.prepare(`SELECT * FROM trips WHERE user_id = ? AND workspace_mode = ? AND is_deleted = 0 ORDER BY earned_at DESC, created_at DESC LIMIT 300`).bind(userId, workspaceMode).all(),
    db.prepare(`SELECT * FROM reserves WHERE user_id = ? AND workspace_mode = ? ORDER BY priority, created_at`).bind(userId, workspaceMode).all(),
    db.prepare(`SELECT * FROM debts WHERE user_id = ? AND workspace_mode = ? ORDER BY is_settled, created_at`).bind(userId, workspaceMode).all(),
    db.prepare(`SELECT * FROM debt_payments WHERE user_id = ? AND workspace_mode = ? ORDER BY paid_at DESC`).bind(userId, workspaceMode).all(),
    db.prepare(`SELECT * FROM savings_goals WHERE user_id = ? AND workspace_mode = ? ORDER BY priority, created_at`).bind(userId, workspaceMode).all(),
    db.prepare(`SELECT * FROM recurring_rules WHERE user_id = ? AND workspace_mode = ? ORDER BY next_due_at`).bind(userId, workspaceMode).all(),
    db.prepare(`SELECT * FROM subscriptions WHERE user_id = ? AND workspace_mode = ? ORDER BY next_renewal_at`).bind(userId, workspaceMode).all()
  ]);
  const anchorDay = settingsRow?.budget_anchor_day ?? 1;
  const cycle = getMonthlyBudgetCycle(today, anchorDay);
  const savingsContribRow = await db.prepare(
    `SELECT COALESCE(SUM(delta_laari), 0) AS total FROM savings_contributions
       WHERE user_id = ? AND workspace_mode = ? AND contributed_at >= ? AND contributed_at <= ?`
  ).bind(userId, workspaceMode, cycle.startDate, cycle.endDate).first();
  const accounts = accountsRes.results.map((r) => ({
    id: r.id,
    name: r.name,
    accountType: r.account_type,
    purpose: r.purpose ?? null,
    balanceLaari: r.balance_laari,
    isConfirmed: Boolean(r.is_confirmed),
    lastVerifiedAt: r.last_verified_at
  }));
  const categories = categoriesRes.results.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    isEssential: Boolean(r.is_essential),
    estimatedMonthlyLaari: r.estimated_monthly_laari
  }));
  const transactions = txRes.results.map((r) => ({
    id: r.id,
    accountId: r.account_id,
    type: r.type,
    amountLaari: r.amount_laari,
    categoryId: r.category_id,
    transferGroupId: r.transfer_group_id,
    occurredAt: r.occurred_at,
    isConfirmed: Boolean(r.is_confirmed),
    notes: r.notes,
    isDeleted: Boolean(r.is_deleted)
  }));
  const trips = tripsRes.results.map((r) => ({
    id: r.id,
    fareLaari: r.fare_laari,
    paidLaari: r.paid_laari,
    status: r.status,
    sourceName: r.source_name,
    destination: r.destination,
    distanceKm: r.distance_km,
    durationMins: r.duration_mins,
    earnedAt: r.earned_at,
    paidAt: r.paid_at
  }));
  const reserves = reservesRes.results.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    targetLaari: r.target_laari,
    allocatedLaari: r.allocated_laari,
    isEssential: Boolean(r.is_essential),
    dueDay: r.due_day,
    linkedAccountId: r.linked_account_id ?? null,
    priority: r.priority,
    carryForward: Boolean(r.carry_forward)
  }));
  const debts = debtsRes.results.map((r) => ({
    id: r.id,
    creditorName: r.creditor_name,
    creditorNickname: r.creditor_nickname,
    originalLaari: r.original_laari,
    outstandingLaari: r.outstanding_laari,
    urgency: r.urgency,
    plannedMonthlyLaari: r.planned_monthly_laari,
    isSettled: Boolean(r.is_settled)
  }));
  const debtPayments = debtPaymentsRes.results.map((r) => ({
    id: r.id,
    debtId: r.debt_id,
    amountLaari: r.amount_laari,
    paidAt: r.paid_at
  }));
  const savingsGoals = savingsRes.results.map((r) => ({
    id: r.id,
    name: r.name,
    targetLaari: r.target_laari,
    currentLaari: r.current_laari,
    plannedMonthlyLaari: r.planned_monthly_laari,
    linkedAccountId: r.linked_account_id ?? null,
    priority: r.priority,
    isEmergencyFund: Boolean(r.is_emergency_fund)
  }));
  const recurringRules = recurringRes.results.map((r) => ({
    id: r.id,
    name: r.name,
    amountLaari: r.amount_laari,
    frequency: r.frequency,
    dueDay: r.due_day,
    isEssential: Boolean(r.is_essential),
    isConfirmed: Boolean(r.is_confirmed),
    lastPaidAt: r.last_paid_at,
    nextDueAt: r.next_due_at,
    isActive: Boolean(r.is_active)
  }));
  const debtPaymentsInCycle = debtPayments.filter(
    (p) => p.paidAt >= cycle.startDate && p.paidAt <= cycle.endDate
  );
  const liquid = calculateActualLiquidBalance(accounts, today);
  const pending = calculatePendingIncome(trips);
  const safeToSpend = calculateSafeToSpend({
    accounts,
    reserves,
    debts,
    debtPaymentsInCycle,
    savingsGoals,
    savingsContributedInCycleLaari: savingsContribRow?.total ?? 0,
    recurringRules,
    referenceDate: today
  });
  const debtMetrics = calculateDebtMetrics(debts, debtPayments, today);
  const netWorth = calculateNetWorth({ accounts, debts });
  const monthlyReport = generatePeriodReport({
    transactions,
    trips,
    categories,
    startDate: cycle.startDate,
    endDate: cycle.endDate
  });
  const todayReport = generatePeriodReport({
    transactions,
    trips,
    categories,
    startDate: today,
    endDate: today
  });
  const estimatedWorkMonthly = categories.filter((c) => c.kind === "work_expense").reduce((s, c) => s + c.estimatedMonthlyLaari, 0);
  const insights = generateInsights({
    liquid,
    safeToSpend,
    pendingIncomeLaari: pending.totalPendingLaari,
    debtProgressPct: debtMetrics.progressPct,
    report: monthlyReport,
    estimatedMonthlyWorkExpenseLaari: estimatedWorkMonthly
  });
  return {
    today,
    cycle,
    settings: {
      budgetAnchorDay: anchorDay,
      theme: settingsRow?.theme ?? "system",
      maskBalances: Boolean(settingsRow?.mask_balances),
      hasPin: Boolean(settingsRow?.pin_hash),
      inactivityLockMinutes: settingsRow?.inactivity_lock_minutes ?? 10,
      debtAllocationPct: settingsRow?.debt_allocation_pct ?? 60,
      savingsAllocationPct: settingsRow?.savings_allocation_pct ?? 40,
      onboardingCompleted: Boolean(settingsRow?.onboarding_completed)
    },
    accounts,
    categories,
    transactions,
    trips,
    reserves,
    debts,
    debtPayments,
    savingsGoals,
    recurringRules,
    subscriptions: subsRes.results,
    summary: {
      liquid,
      pending,
      safeToSpend,
      debtMetrics,
      netWorth,
      monthlyReport,
      todayReport,
      insights
    }
  };
}
__name(getWorkspaceSnapshot, "getWorkspaceSnapshot");

// src/seed.ts
async function seedDefaultCategories(db, userId, workspaceMode) {
  const cats = [
    { name: "Trip Income", kind: "income", isEssential: 0, est: 0 },
    { name: "Other Income / Gift", kind: "income", isEssential: 0, est: 0 },
    { name: "Pickup Rental", kind: "work_expense", isEssential: 1, est: mvrToLaari(1e4) },
    { name: "Pickup Fuel", kind: "work_expense", isEssential: 1, est: mvrToLaari(1800) },
    { name: "Maintenance & Repairs", kind: "work_expense", isEssential: 1, est: 0 },
    { name: "Parking & Trip Fees", kind: "work_expense", isEssential: 0, est: 0 },
    { name: "Food & Drinks (Work)", kind: "work_expense", isEssential: 0, est: 0 },
    { name: "Vehicle Washing", kind: "work_expense", isEssential: 0, est: 0 },
    { name: "Apartment Rent", kind: "personal_expense", isEssential: 1, est: mvrToLaari(1e4) },
    { name: "Food & Groceries", kind: "personal_expense", isEssential: 1, est: mvrToLaari(4e3) },
    { name: "Phone & Internet", kind: "personal_expense", isEssential: 1, est: mvrToLaari(1400) },
    { name: "Motorcycle Fuel", kind: "personal_expense", isEssential: 1, est: mvrToLaari(520) },
    { name: "Shopping", kind: "personal_expense", isEssential: 0, est: 0 },
    { name: "Charity / Sadaqah", kind: "charity", isEssential: 0, est: 0 },
    { name: "Debt Repayment", kind: "debt", isEssential: 0, est: 0 }
  ];
  const stmts = cats.map(
    (c) => db.prepare(
      `INSERT INTO categories (id, user_id, workspace_mode, name, kind, is_essential, estimated_monthly_laari, is_system)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
    ).bind(generateId(), userId, workspaceMode, c.name, c.kind, c.isEssential, c.est)
  );
  await db.batch(stmts);
}
__name(seedDefaultCategories, "seedDefaultCategories");
async function seedRealWorkspaceSkeleton(db, userId) {
  await seedDefaultCategories(db, userId, "real");
  const accounts = [
    { name: "BML Main", type: "bank_bml", purpose: "Trips & Daily Spending", order: 1 },
    { name: "MIB Account 1", type: "bank_mib", purpose: "Rent & Essential Bills", order: 2 },
    { name: "MIB Account 2", type: "bank_mib", purpose: "Savings & Emergency", order: 3 },
    { name: "Cash in Hand", type: "cash", purpose: "Petty Cash", order: 4 }
  ];
  const stmts = accounts.map(
    (a) => db.prepare(
      `INSERT INTO accounts (id, user_id, workspace_mode, name, account_type, purpose, balance_laari, is_confirmed, sort_order)
         VALUES (?, ?, 'real', ?, ?, ?, 0, 0, ?)`
    ).bind(generateId(), userId, a.name, a.type, a.purpose, a.order)
  );
  await db.batch(stmts);
}
__name(seedRealWorkspaceSkeleton, "seedRealWorkspaceSkeleton");
async function resetAndSeedDemoWorkspace(db, userId) {
  const tables = [
    "audit_logs",
    "subscription_price_history",
    "subscriptions",
    "recurring_rules",
    "savings_contributions",
    "savings_goals",
    "debt_payments",
    "debts",
    "reserve_movements",
    "reserves",
    "trip_payments",
    "trips",
    "transactions",
    "categories",
    "accounts"
  ];
  await db.batch(
    tables.map(
      (t) => db.prepare(`DELETE FROM ${t} WHERE user_id = ? AND workspace_mode = 'demo'`).bind(userId)
    )
  );
  await seedDefaultCategories(db, userId, "demo");
  const catsRes = await db.prepare(`SELECT id, name FROM categories WHERE user_id = ? AND workspace_mode = 'demo'`).bind(userId).all();
  const catByName = new Map(catsRes.results.map((c) => [c.name, c.id]));
  const today = toMaldivesDateString();
  const dMinus1 = toMaldivesDateString(new Date(Date.now() - 1 * 864e5));
  const dMinus2 = toMaldivesDateString(new Date(Date.now() - 2 * 864e5));
  const dMinus5 = toMaldivesDateString(new Date(Date.now() - 5 * 864e5));
  const bmlId = generateId();
  const mib1Id = generateId();
  const mib2Id = generateId();
  const cashId = generateId();
  const stmts = [
    db.prepare(`INSERT INTO accounts (id, user_id, workspace_mode, name, account_type, purpose, balance_laari, is_confirmed, last_verified_at, sort_order) VALUES (?, ?, 'demo', 'BML Main', 'bank_bml', 'Trips & Daily Spending', ?, 1, ?, 1)`).bind(bmlId, userId, mvrToLaari(14850), today),
    db.prepare(`INSERT INTO accounts (id, user_id, workspace_mode, name, account_type, purpose, balance_laari, is_confirmed, last_verified_at, sort_order) VALUES (?, ?, 'demo', 'MIB Account 1', 'bank_mib', 'Rent & Essential Bills', ?, 1, ?, 2)`).bind(mib1Id, userId, mvrToLaari(6200), today),
    db.prepare(`INSERT INTO accounts (id, user_id, workspace_mode, name, account_type, purpose, balance_laari, is_confirmed, last_verified_at, sort_order) VALUES (?, ?, 'demo', 'MIB Account 2', 'bank_mib', 'Savings & Emergency', ?, 1, ?, 3)`).bind(mib2Id, userId, mvrToLaari(1500), dMinus2),
    db.prepare(`INSERT INTO accounts (id, user_id, workspace_mode, name, account_type, purpose, balance_laari, is_confirmed, last_verified_at, sort_order) VALUES (?, ?, 'demo', 'Cash in Hand', 'cash', 'Petty Cash', ?, 0, ?, 4)`).bind(cashId, userId, mvrToLaari(680), dMinus1)
  ];
  const trip1Id = generateId();
  const trip2Id = generateId();
  const trip3Id = generateId();
  const txTrip1Id = generateId();
  const txTrip2Id = generateId();
  stmts.push(
    db.prepare(`INSERT INTO trips (id, user_id, workspace_mode, fare_laari, paid_laari, status, source_name, destination, distance_km, duration_mins, earned_at, paid_at) VALUES (?, ?, 'demo', ?, ?, 'received', 'Pickup Trip', 'Hulhumal\xE9 Phase 2', 14.5, 45, ?, ?)`).bind(trip1Id, userId, mvrToLaari(950), mvrToLaari(950), today, today),
    db.prepare(`INSERT INTO trips (id, user_id, workspace_mode, fare_laari, paid_laari, status, source_name, destination, distance_km, duration_mins, earned_at, paid_at) VALUES (?, ?, 'demo', ?, ?, 'received', 'Pickup Trip', 'Mal\xE9 Port \u2192 Vilimal\xE9 Ferry', 6.2, 30, ?, ?)`).bind(trip2Id, userId, mvrToLaari(800), mvrToLaari(800), dMinus1, dMinus1),
    db.prepare(`INSERT INTO trips (id, user_id, workspace_mode, fare_laari, paid_laari, status, source_name, destination, distance_km, duration_mins, earned_at) VALUES (?, ?, 'demo', ?, 0, 'earned_pending', 'Corporate Delivery', 'Airport Cargo', 11.0, 50, ?)`).bind(trip3Id, userId, mvrToLaari(1400), today),
    db.prepare(`INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes) VALUES (?, ?, 'demo', ?, 'income', ?, ?, ?, 'Hulhumal\xE9 Phase 2 cargo')`).bind(txTrip1Id, userId, bmlId, mvrToLaari(950), catByName.get("Trip Income") ?? null, today),
    db.prepare(`INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes) VALUES (?, ?, 'demo', ?, 'income', ?, ?, ?, 'Mal\xE9 Port delivery')`).bind(txTrip2Id, userId, mib1Id, mvrToLaari(800), catByName.get("Trip Income") ?? null, dMinus1),
    db.prepare(`INSERT INTO trip_payments (id, user_id, workspace_mode, trip_id, transaction_id, amount_laari) VALUES (?, ?, 'demo', ?, ?, ?)`).bind(generateId(), userId, trip1Id, txTrip1Id, mvrToLaari(950)),
    db.prepare(`INSERT INTO trip_payments (id, user_id, workspace_mode, trip_id, transaction_id, amount_laari) VALUES (?, ?, 'demo', ?, ?, ?)`).bind(generateId(), userId, trip2Id, txTrip2Id, mvrToLaari(800))
  );
  const tgId = generateId();
  stmts.push(
    db.prepare(`INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes) VALUES (?, ?, 'demo', ?, 'expense', ?, ?, ?, 'Diesel refill')`).bind(generateId(), userId, bmlId, mvrToLaari(450), catByName.get("Pickup Fuel") ?? null, today),
    db.prepare(`INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes) VALUES (?, ?, 'demo', ?, 'expense', ?, ?, ?, 'Groceries at STO')`).bind(generateId(), userId, mib1Id, mvrToLaari(1250), catByName.get("Food & Groceries") ?? null, dMinus2),
    db.prepare(`INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes) VALUES (?, ?, 'demo', ?, 'expense', ?, ?, ?, 'Lunch & coffee during shift')`).bind(generateId(), userId, cashId, mvrToLaari(95), catByName.get("Food & Drinks (Work)") ?? null, today),
    db.prepare(`INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, transfer_group_id, occurred_at, notes) VALUES (?, ?, 'demo', ?, 'transfer_out', ?, ?, ?, 'ATM cash withdrawal')`).bind(generateId(), userId, bmlId, mvrToLaari(500), tgId, dMinus5),
    db.prepare(`INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, transfer_group_id, occurred_at, notes) VALUES (?, ?, 'demo', ?, 'transfer_in', ?, ?, ?, 'ATM cash withdrawal')`).bind(generateId(), userId, cashId, mvrToLaari(500), tgId, dMinus5)
  );
  const resRentId = generateId();
  const resPickupId = generateId();
  stmts.push(
    db.prepare(`INSERT INTO reserves (id, user_id, workspace_mode, name, kind, target_laari, allocated_laari, is_essential, due_day, linked_account_id, priority) VALUES (?, ?, 'demo', 'Apartment Rent', 'essential_bill', ?, ?, 1, 10, ?, 1)`).bind(resRentId, userId, mvrToLaari(1e4), mvrToLaari(7500), mib1Id),
    db.prepare(`INSERT INTO reserves (id, user_id, workspace_mode, name, kind, target_laari, allocated_laari, is_essential, due_day, linked_account_id, priority) VALUES (?, ?, 'demo', 'Pickup Rental', 'essential_bill', ?, ?, 1, 31, ?, 2)`).bind(resPickupId, userId, mvrToLaari(1e4), mvrToLaari(8e3), mib1Id),
    db.prepare(`INSERT INTO reserves (id, user_id, workspace_mode, name, kind, target_laari, allocated_laari, is_essential, due_day, linked_account_id, priority) VALUES (?, ?, 'demo', 'Pickup Fuel & Maintenance', 'work_cost', ?, ?, 1, 15, ?, 3)`).bind(generateId(), userId, mvrToLaari(1800), mvrToLaari(1200), bmlId),
    db.prepare(`INSERT INTO reserves (id, user_id, workspace_mode, name, kind, target_laari, allocated_laari, is_essential, due_day, linked_account_id, priority) VALUES (?, ?, 'demo', 'Groceries & Phone', 'groceries', ?, ?, 1, 10, ?, 4)`).bind(generateId(), userId, mvrToLaari(5400), mvrToLaari(2500), bmlId)
  );
  const debt1Id = generateId();
  stmts.push(
    db.prepare(`INSERT INTO debts (id, user_id, workspace_mode, creditor_name, creditor_nickname, original_laari, outstanding_laari, urgency, planned_monthly_laari, notes) VALUES (?, ?, 'demo', 'Hassan', 'Brother Hassan', ?, ?, 'moderate', ?, 'Pickup deposit help')`).bind(debt1Id, userId, mvrToLaari(12e3), mvrToLaari(10200), mvrToLaari(1500)),
    db.prepare(`INSERT INTO debts (id, user_id, workspace_mode, creditor_name, creditor_nickname, original_laari, outstanding_laari, urgency, planned_monthly_laari, notes) VALUES (?, ?, 'demo', 'Ibrahim', 'Friend Ibbe', ?, ?, 'flexible', ?, 'Personal bridge loan')`).bind(generateId(), userId, mvrToLaari(7800), mvrToLaari(7800), mvrToLaari(1e3)),
    db.prepare(`INSERT INTO debt_payments (id, user_id, workspace_mode, debt_id, amount_laari, paid_at, notes) VALUES (?, ?, 'demo', ?, ?, ?, 'First partial repayment')`).bind(generateId(), userId, debt1Id, mvrToLaari(1800), dMinus5)
  );
  stmts.push(
    db.prepare(`INSERT INTO savings_goals (id, user_id, workspace_mode, name, target_laari, current_laari, planned_monthly_laari, linked_account_id, priority, is_emergency_fund) VALUES (?, ?, 'demo', 'Initial Emergency Buffer', ?, ?, ?, ?, 1, 1)`).bind(generateId(), userId, mvrToLaari(5e3), mvrToLaari(1500), mvrToLaari(800), mib2Id),
    db.prepare(`INSERT INTO savings_goals (id, user_id, workspace_mode, name, target_laari, current_laari, planned_monthly_laari, linked_account_id, priority, is_emergency_fund) VALUES (?, ?, 'demo', 'Full Emergency Fund', ?, 0, ?, ?, 2, 1)`).bind(generateId(), userId, mvrToLaari(15e3), mvrToLaari(400), mib2Id)
  );
  stmts.push(
    db.prepare(`INSERT INTO recurring_rules (id, user_id, workspace_mode, name, amount_laari, frequency, due_day, reserve_id, is_essential, next_due_at) VALUES (?, ?, 'demo', 'Apartment Rent', ?, 'monthly', 10, ?, 1, '2027-01-10')`).bind(generateId(), userId, mvrToLaari(1e4), resRentId),
    db.prepare(`INSERT INTO recurring_rules (id, user_id, workspace_mode, name, amount_laari, frequency, due_day, reserve_id, is_essential, next_due_at) VALUES (?, ?, 'demo', 'Pickup Rental', ?, 'monthly', 31, ?, 1, '2026-12-31')`).bind(generateId(), userId, mvrToLaari(1e4), resPickupId),
    db.prepare(`INSERT INTO subscriptions (id, user_id, workspace_mode, name, amount_laari, frequency, next_renewal_at, notes) VALUES (?, ?, 'demo', 'Dhiraagu Fibre & Mobile', ?, 'monthly', '2027-01-03', 'Home + Work mobile data')`).bind(generateId(), userId, mvrToLaari(1400))
  );
  await db.batch(stmts);
}
__name(resetAndSeedDemoWorkspace, "resetAndSeedDemoWorkspace");

// src/index.ts
var app = new Hono3();
app.use(
  "/api/*",
  cors({
    origin: (origin) => origin || "http://localhost:5173",
    credentials: true,
    allowHeaders: ["Content-Type", "X-Workspace-Mode"],
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"]
  })
);
app.get("/api/health", (c) => c.json({ ok: true, service: "maldives-finance-api" }));
app.post("/api/auth/register", async (c) => {
  const body = await c.req.json();
  const username = body.username?.trim();
  const email = body.email?.trim().toLowerCase();
  const password = body.password ?? "";
  if (!username || !email || password.length < 8) {
    return c.json({ error: "Username, valid email, and password (8+ chars) are required." }, 400);
  }
  const existingCount = await c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM users`).first();
  if ((existingCount?.cnt ?? 0) > 0) {
    return c.json({ error: "An account already exists on this instance. Please sign in." }, 403);
  }
  const userId = generateId();
  const { hash, salt } = await hashPassword(password);
  const rawToken = generateToken();
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 864e5).toISOString();
  await c.env.DB.batch([
    c.env.DB.prepare(`INSERT INTO users (id, username, email, password_hash, password_salt) VALUES (?, ?, ?, ?, ?)`).bind(userId, username, email, hash, salt),
    c.env.DB.prepare(`INSERT INTO user_settings (user_id) VALUES (?)`).bind(userId),
    c.env.DB.prepare(`INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)`).bind(generateId(), userId, tokenHash, expiresAt)
  ]);
  await seedRealWorkspaceSkeleton(c.env.DB, userId);
  await resetAndSeedDemoWorkspace(c.env.DB, userId);
  setCookie(c, "mf_session", rawToken, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    maxAge: 30 * 86400,
    secure: c.env.APP_ENV === "production"
  });
  return c.json({ user: { id: userId, username, email } }, 201);
});
app.post("/api/auth/login", async (c) => {
  const body = await c.req.json();
  const identifier = body.identifier?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";
  if (!identifier || !password) {
    return c.json({ error: "Username/email and password are required." }, 400);
  }
  const user = await c.env.DB.prepare(
    `SELECT id, username, email, password_hash, password_salt FROM users WHERE lower(email) = ? OR lower(username) = ?`
  ).bind(identifier, identifier).first();
  if (!user || !await verifyPassword(password, user.password_hash, user.password_salt)) {
    return c.json({ error: "Invalid credentials." }, 401);
  }
  const rawToken = generateToken();
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 864e5).toISOString();
  await c.env.DB.prepare(`INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)`).bind(generateId(), user.id, tokenHash, expiresAt).run();
  setCookie(c, "mf_session", rawToken, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    maxAge: 30 * 86400,
    secure: c.env.APP_ENV === "production"
  });
  return c.json({ user: { id: user.id, username: user.username, email: user.email } });
});
app.post("/api/auth/logout", async (c) => {
  const token = getCookie(c, "mf_session");
  if (token) {
    const tokenHash = await sha256Hex(token);
    await c.env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(tokenHash).run();
  }
  deleteCookie(c, "mf_session", { path: "/" });
  return c.json({ ok: true });
});
app.get("/api/auth/status", async (c) => {
  const countRow = await c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM users`).first();
  const token = getCookie(c, "mf_session");
  let user = null;
  if (token) {
    const tokenHash = await sha256Hex(token);
    user = await c.env.DB.prepare(
      `SELECT u.id, u.username, u.email FROM sessions s JOIN users u ON s.user_id = u.id
       WHERE s.token_hash = ? AND s.expires_at > datetime('now')`
    ).bind(tokenHash).first();
  }
  return c.json({ hasUser: (countRow?.cnt ?? 0) > 0, user });
});
app.use("/api/*", async (c, next) => {
  if (c.req.path.startsWith("/api/auth/") || c.req.path === "/api/health") {
    return next();
  }
  const token = getCookie(c, "mf_session");
  if (!token) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const tokenHash = await sha256Hex(token);
  const user = await c.env.DB.prepare(
    `SELECT u.id, u.username, u.email FROM sessions s JOIN users u ON s.user_id = u.id
     WHERE s.token_hash = ? AND s.expires_at > datetime('now')`
  ).bind(tokenHash).first();
  if (!user) {
    return c.json({ error: "Session expired" }, 401);
  }
  const modeHeader = c.req.header("X-Workspace-Mode");
  const workspaceMode = modeHeader === "demo" ? "demo" : "real";
  c.set("user", user);
  c.set("workspaceMode", workspaceMode);
  return next();
});
app.get("/api/snapshot", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const snapshot = await getWorkspaceSnapshot(c.env.DB, user.id, mode);
  return c.json({ workspaceMode: mode, ...snapshot });
});
app.patch("/api/settings", async (c) => {
  const user = c.get("user");
  const body = await c.req.json();
  const updates = [];
  const binds = [];
  if (body.budgetAnchorDay !== void 0) {
    updates.push("budget_anchor_day = ?");
    binds.push(Math.max(1, Math.min(28, Math.floor(body.budgetAnchorDay))));
  }
  if (body.theme) {
    updates.push("theme = ?");
    binds.push(body.theme);
  }
  if (body.maskBalances !== void 0) {
    updates.push("mask_balances = ?");
    binds.push(body.maskBalances ? 1 : 0);
  }
  if (body.inactivityLockMinutes !== void 0) {
    updates.push("inactivity_lock_minutes = ?");
    binds.push(Math.max(1, Math.min(120, Math.floor(body.inactivityLockMinutes))));
  }
  if (body.debtAllocationPct !== void 0 && body.savingsAllocationPct !== void 0) {
    updates.push("debt_allocation_pct = ?", "savings_allocation_pct = ?");
    binds.push(body.debtAllocationPct, body.savingsAllocationPct);
  }
  if (body.onboardingCompleted !== void 0) {
    updates.push("onboarding_completed = ?");
    binds.push(body.onboardingCompleted ? 1 : 0);
  }
  if (body.pin !== void 0) {
    updates.push("pin_hash = ?");
    binds.push(body.pin ? await sha256Hex(body.pin) : null);
  }
  if (updates.length > 0) {
    updates.push(`updated_at = datetime('now')`);
    binds.push(user.id);
    await c.env.DB.prepare(`UPDATE user_settings SET ${updates.join(", ")} WHERE user_id = ?`).bind(...binds).run();
  }
  return c.json({ ok: true });
});
app.post("/api/settings/verify-pin", async (c) => {
  const user = c.get("user");
  const { pin } = await c.req.json();
  const row = await c.env.DB.prepare(`SELECT pin_hash FROM user_settings WHERE user_id = ?`).bind(user.id).first();
  if (!row?.pin_hash)
    return c.json({ valid: true });
  return c.json({ valid: await sha256Hex(pin ?? "") === row.pin_hash });
});
app.post("/api/accounts", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const body = await c.req.json();
  const id = generateId();
  await c.env.DB.prepare(
    `INSERT INTO accounts (id, user_id, workspace_mode, name, account_type, purpose, balance_laari, is_confirmed, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, 99)`
  ).bind(id, user.id, mode, body.name.trim(), body.accountType, body.purpose?.trim() ?? null, body.balanceLaari ?? 0).run();
  return c.json({ ok: true, id }, 201);
});
app.patch("/api/accounts/:id", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const accountId = c.req.param("id");
  const body = await c.req.json();
  const existing = await c.env.DB.prepare(
    `SELECT * FROM accounts WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(accountId, user.id, mode).first();
  if (!existing)
    return c.json({ error: "Account not found" }, 404);
  await c.env.DB.prepare(
    `UPDATE accounts SET name = ?, purpose = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(
    body.name !== void 0 ? body.name.trim() : existing.name,
    body.purpose !== void 0 ? body.purpose?.trim() || null : existing.purpose,
    accountId,
    user.id,
    mode
  ).run();
  return c.json({ ok: true });
});
app.post("/api/accounts/:id/reconcile", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const accountId = c.req.param("id");
  const body = await c.req.json();
  const existing = await c.env.DB.prepare(
    `SELECT * FROM accounts WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(accountId, user.id, mode).first();
  if (!existing)
    return c.json({ error: "Account not found" }, 404);
  const today = toMaldivesDateString();
  const delta = body.balanceLaari - existing.balance_laari;
  const stmts = [
    c.env.DB.prepare(
      `UPDATE accounts SET balance_laari = ?, is_confirmed = ?, last_verified_at = ?, notes = COALESCE(?, notes), updated_at = datetime('now')
       WHERE id = ? AND user_id = ? AND workspace_mode = ?`
    ).bind(body.balanceLaari, body.isConfirmed ? 1 : 0, today, body.notes ?? null, accountId, user.id, mode),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: "account",
      entityId: accountId,
      action: "reconcile",
      previous: { balance_laari: existing.balance_laari, is_confirmed: existing.is_confirmed },
      next: { balance_laari: body.balanceLaari, is_confirmed: body.isConfirmed ? 1 : 0 },
      reason: body.notes ?? "Manual balance reconciliation"
    })
  ];
  if (delta !== 0) {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, occurred_at, is_confirmed, notes)
         VALUES (?, ?, ?, ?, 'adjustment', ?, ?, ?, ?)`
      ).bind(generateId(), user.id, mode, accountId, Math.abs(delta), today, body.isConfirmed ? 1 : 0, `Reconciliation (${delta > 0 ? "+" : ""}${(delta / 100).toFixed(2)} MVR)`)
    );
  }
  await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});
app.post("/api/transfers", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const body = await c.req.json();
  if (body.fromAccountId === body.toAccountId || body.amountLaari <= 0) {
    return c.json({ error: "Select two different accounts and a positive amount." }, 400);
  }
  const fromAcc = await c.env.DB.prepare(
    `SELECT * FROM accounts WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(body.fromAccountId, user.id, mode).first();
  const toAcc = await c.env.DB.prepare(
    `SELECT * FROM accounts WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(body.toAccountId, user.id, mode).first();
  if (!fromAcc || !toAcc)
    return c.json({ error: "Account not found" }, 404);
  const occurredAt = body.occurredAt ?? toMaldivesDateString();
  const groupId = generateId();
  const outId = generateId();
  const inId = generateId();
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari - ?, updated_at = datetime('now') WHERE id = ?`).bind(body.amountLaari, fromAcc.id),
    c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari + ?, updated_at = datetime('now') WHERE id = ?`).bind(body.amountLaari, toAcc.id),
    c.env.DB.prepare(
      `INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, transfer_group_id, occurred_at, notes)
       VALUES (?, ?, ?, ?, 'transfer_out', ?, ?, ?, ?)`
    ).bind(outId, user.id, mode, fromAcc.id, body.amountLaari, groupId, occurredAt, body.notes ?? `Transfer to ${toAcc.name}`),
    c.env.DB.prepare(
      `INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, transfer_group_id, occurred_at, notes)
       VALUES (?, ?, ?, ?, 'transfer_in', ?, ?, ?, ?)`
    ).bind(inId, user.id, mode, toAcc.id, body.amountLaari, groupId, occurredAt, body.notes ?? `Transfer from ${fromAcc.name}`),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: "transfer",
      entityId: groupId,
      action: "create",
      next: { from: fromAcc.name, to: toAcc.name, amountLaari: body.amountLaari, occurredAt }
    })
  ]);
  return c.json({ ok: true, transferGroupId: groupId }, 201);
});
app.post("/api/trips", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const body = await c.req.json();
  if (body.fareLaari <= 0)
    return c.json({ error: "Fare must be positive." }, 400);
  const earnedAt = body.earnedAt ?? toMaldivesDateString();
  const tripId = generateId();
  const stmts = [];
  let recommendation = null;
  if (body.receivedNow) {
    if (!body.accountId)
      return c.json({ error: "Select receiving account." }, 400);
    const txId = generateId();
    const cat = await c.env.DB.prepare(
      `SELECT id FROM categories WHERE user_id = ? AND workspace_mode = ? AND kind = 'income' LIMIT 1`
    ).bind(user.id, mode).first();
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO trips (id, user_id, workspace_mode, fare_laari, paid_laari, status, source_name, destination, distance_km, duration_mins, earned_at, paid_at, notes)
         VALUES (?, ?, ?, ?, ?, 'received', ?, ?, ?, ?, ?, ?, ?)`
      ).bind(tripId, user.id, mode, body.fareLaari, body.fareLaari, body.sourceName ?? "Pickup Trip", body.destination ?? null, body.distanceKm ?? null, body.durationMins ?? null, earnedAt, earnedAt, body.notes ?? null),
      c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari + ?, updated_at = datetime('now') WHERE id = ? AND user_id = ? AND workspace_mode = ?`).bind(body.fareLaari, body.accountId, user.id, mode),
      c.env.DB.prepare(
        `INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes)
         VALUES (?, ?, ?, ?, 'income', ?, ?, ?, ?)`
      ).bind(txId, user.id, mode, body.accountId, body.fareLaari, cat?.id ?? null, earnedAt, body.destination ? `Trip: ${body.destination}` : "Trip fare"),
      c.env.DB.prepare(
        `INSERT INTO trip_payments (id, user_id, workspace_mode, trip_id, transaction_id, amount_laari) VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(generateId(), user.id, mode, tripId, txId, body.fareLaari),
      buildAuditStatement(c.env.DB, {
        userId: user.id,
        workspaceMode: mode,
        entityType: "trip",
        entityId: tripId,
        action: "create",
        next: { fareLaari: body.fareLaari, status: "received", destination: body.destination }
      })
    );
    await c.env.DB.batch(stmts);
    const snap = await getWorkspaceSnapshot(c.env.DB, user.id, mode);
    recommendation = recommendIncomeAllocation({
      incomeLaari: body.fareLaari,
      safeToSpendResult: snap.summary.safeToSpend,
      reserves: snap.reserves,
      debts: snap.debts,
      savingsGoals: snap.savingsGoals,
      debtWeightPct: snap.settings.debtAllocationPct,
      savingsWeightPct: snap.settings.savingsAllocationPct
    });
  } else {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO trips (id, user_id, workspace_mode, fare_laari, paid_laari, status, source_name, destination, distance_km, duration_mins, earned_at, notes)
         VALUES (?, ?, ?, ?, 0, 'earned_pending', ?, ?, ?, ?, ?, ?)`
      ).bind(tripId, user.id, mode, body.fareLaari, body.sourceName ?? "Pickup Trip", body.destination ?? null, body.distanceKm ?? null, body.durationMins ?? null, earnedAt, body.notes ?? null),
      buildAuditStatement(c.env.DB, {
        userId: user.id,
        workspaceMode: mode,
        entityType: "trip",
        entityId: tripId,
        action: "create",
        next: { fareLaari: body.fareLaari, status: "earned_pending", destination: body.destination }
      })
    );
    await c.env.DB.batch(stmts);
  }
  return c.json({ ok: true, tripId, recommendation }, 201);
});
app.post("/api/trips/receive-payment", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const body = await c.req.json();
  if (body.amountLaari <= 0)
    return c.json({ error: "Amount must be positive." }, 400);
  const paidAt = body.paidAt ?? toMaldivesDateString();
  const tripsRes = await c.env.DB.prepare(
    `SELECT * FROM trips WHERE user_id = ? AND workspace_mode = ? AND is_deleted = 0 AND status IN ('earned_pending', 'partial')`
  ).bind(user.id, mode).all();
  let candidates = tripsRes.results.map((r) => ({
    id: r.id,
    fareLaari: r.fare_laari,
    paidLaari: r.paid_laari,
    status: r.status,
    sourceName: r.source_name,
    earnedAt: r.earned_at
  }));
  if (body.tripIds?.length) {
    const idSet = new Set(body.tripIds);
    candidates = candidates.filter((t) => idSet.has(t.id));
  }
  const { allocations } = reconcileTripPayments({
    trips: candidates,
    paymentAmountLaari: body.amountLaari,
    paidAt
  });
  const txId = generateId();
  const cat = await c.env.DB.prepare(
    `SELECT id FROM categories WHERE user_id = ? AND workspace_mode = ? AND kind = 'income' LIMIT 1`
  ).bind(user.id, mode).first();
  const stmts = [
    c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari + ?, updated_at = datetime('now') WHERE id = ? AND user_id = ? AND workspace_mode = ?`).bind(body.amountLaari, body.accountId, user.id, mode),
    c.env.DB.prepare(
      `INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes)
       VALUES (?, ?, ?, ?, 'income', ?, ?, ?, ?)`
    ).bind(txId, user.id, mode, body.accountId, body.amountLaari, cat?.id ?? null, paidAt, body.notes ?? `Payment for ${allocations.length} trip(s)`)
  ];
  for (const alloc of allocations) {
    stmts.push(
      c.env.DB.prepare(
        `UPDATE trips SET paid_laari = paid_laari + ?, status = ?, paid_at = ?, updated_at = datetime('now') WHERE id = ?`
      ).bind(alloc.appliedLaari, alloc.newStatus, paidAt, alloc.tripId),
      c.env.DB.prepare(
        `INSERT INTO trip_payments (id, user_id, workspace_mode, trip_id, transaction_id, amount_laari) VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(generateId(), user.id, mode, alloc.tripId, txId, alloc.appliedLaari)
    );
  }
  stmts.push(
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: "trip_payment",
      entityId: txId,
      action: "create",
      next: { amountLaari: body.amountLaari, allocations }
    })
  );
  await c.env.DB.batch(stmts);
  const snap = await getWorkspaceSnapshot(c.env.DB, user.id, mode);
  const recommendation = recommendIncomeAllocation({
    incomeLaari: body.amountLaari,
    safeToSpendResult: snap.summary.safeToSpend,
    reserves: snap.reserves,
    debts: snap.debts,
    savingsGoals: snap.savingsGoals,
    debtWeightPct: snap.settings.debtAllocationPct,
    savingsWeightPct: snap.settings.savingsAllocationPct
  });
  return c.json({ ok: true, allocations, recommendation }, 201);
});
app.post("/api/transactions", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const body = await c.req.json();
  if (body.amountLaari <= 0)
    return c.json({ error: "Amount must be positive." }, 400);
  const occurredAt = body.occurredAt ?? toMaldivesDateString();
  if (!body.forceDuplicate) {
    const recent = await c.env.DB.prepare(
      `SELECT id, account_id, type, amount_laari, category_id, occurred_at, is_confirmed FROM transactions
       WHERE user_id = ? AND workspace_mode = ? AND is_deleted = 0 AND occurred_at = ?`
    ).bind(user.id, mode, occurredAt).all();
    const dup = detectDuplicateTransaction(
      { accountId: body.accountId, type: body.type, amountLaari: body.amountLaari, occurredAt },
      recent.results.map((r) => ({
        id: r.id,
        accountId: r.account_id,
        type: r.type,
        amountLaari: r.amount_laari,
        categoryId: r.category_id,
        occurredAt: r.occurred_at,
        isConfirmed: Boolean(r.is_confirmed)
      }))
    );
    if (dup) {
      return c.json({ duplicateWarning: true, existingTransactionId: dup.id, message: "A matching transaction on this date and account already exists." }, 409);
    }
  }
  const txId = generateId();
  const delta = body.type === "income" ? body.amountLaari : -body.amountLaari;
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari + ?, updated_at = datetime('now') WHERE id = ? AND user_id = ? AND workspace_mode = ?`).bind(delta, body.accountId, user.id, mode),
    c.env.DB.prepare(
      `INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, category_id, occurred_at, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(txId, user.id, mode, body.accountId, body.type, body.amountLaari, body.categoryId ?? null, occurredAt, body.notes ?? null),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: "transaction",
      entityId: txId,
      action: "create",
      next: { type: body.type, amountLaari: body.amountLaari, accountId: body.accountId, occurredAt, notes: body.notes }
    })
  ]);
  let recommendation = null;
  if (body.type === "income") {
    const snap = await getWorkspaceSnapshot(c.env.DB, user.id, mode);
    recommendation = recommendIncomeAllocation({
      incomeLaari: body.amountLaari,
      isUnexpected: body.isUnexpected,
      safeToSpendResult: snap.summary.safeToSpend,
      reserves: snap.reserves,
      debts: snap.debts,
      savingsGoals: snap.savingsGoals,
      debtWeightPct: snap.settings.debtAllocationPct,
      savingsWeightPct: snap.settings.savingsAllocationPct
    });
  }
  return c.json({ ok: true, id: txId, recommendation }, 201);
});
app.patch("/api/transactions/:id", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const txId = c.req.param("id");
  const body = await c.req.json();
  const existing = await c.env.DB.prepare(
    `SELECT * FROM transactions WHERE id = ? AND user_id = ? AND workspace_mode = ? AND is_deleted = 0`
  ).bind(txId, user.id, mode).first();
  if (!existing)
    return c.json({ error: "Transaction not found" }, 404);
  const newAmount = body.amountLaari ?? existing.amount_laari;
  const oldSigned = existing.type === "income" ? existing.amount_laari : existing.type === "expense" ? -existing.amount_laari : 0;
  const newSigned = existing.type === "income" ? newAmount : existing.type === "expense" ? -newAmount : 0;
  const balanceDelta = newSigned - oldSigned;
  const stmts = [
    c.env.DB.prepare(
      `UPDATE transactions SET amount_laari = ?, category_id = ?, occurred_at = ?, notes = ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ? AND workspace_mode = ?`
    ).bind(
      newAmount,
      body.categoryId !== void 0 ? body.categoryId : existing.category_id,
      body.occurredAt ?? existing.occurred_at,
      body.notes !== void 0 ? body.notes : existing.notes,
      txId,
      user.id,
      mode
    ),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: "transaction",
      entityId: txId,
      action: "update",
      previous: existing,
      next: { ...existing, ...body, amount_laari: newAmount }
    })
  ];
  if (balanceDelta !== 0) {
    stmts.push(
      c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari + ?, updated_at = datetime('now') WHERE id = ?`).bind(balanceDelta, existing.account_id)
    );
  }
  await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});
app.delete("/api/transactions/:id", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const txId = c.req.param("id");
  const existing = await c.env.DB.prepare(
    `SELECT * FROM transactions WHERE id = ? AND user_id = ? AND workspace_mode = ? AND is_deleted = 0`
  ).bind(txId, user.id, mode).first();
  if (!existing)
    return c.json({ error: "Transaction not found" }, 404);
  const reverseDelta = existing.type === "income" ? -existing.amount_laari : existing.type === "expense" ? existing.amount_laari : 0;
  const stmts = [
    c.env.DB.prepare(`UPDATE transactions SET is_deleted = 1, updated_at = datetime('now') WHERE id = ?`).bind(txId),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: "transaction",
      entityId: txId,
      action: "delete",
      previous: existing
    })
  ];
  if (reverseDelta !== 0) {
    stmts.push(
      c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari + ?, updated_at = datetime('now') WHERE id = ?`).bind(reverseDelta, existing.account_id)
    );
  }
  await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});
app.post("/api/reserves", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const body = await c.req.json();
  const id = generateId();
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO reserves (id, user_id, workspace_mode, name, kind, target_laari, allocated_laari, is_essential, due_day, linked_account_id)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
    ).bind(id, user.id, mode, body.name, body.kind, body.targetLaari, body.isEssential !== false ? 1 : 0, body.dueDay ?? null, body.linkedAccountId ?? null),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: "reserve",
      entityId: id,
      action: "create",
      next: body
    })
  ]);
  return c.json({ ok: true, id }, 201);
});
app.patch("/api/reserves/:id", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const reserveId = c.req.param("id");
  const body = await c.req.json();
  const existing = await c.env.DB.prepare(
    `SELECT * FROM reserves WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(reserveId, user.id, mode).first();
  if (!existing)
    return c.json({ error: "Reserve not found" }, 404);
  await c.env.DB.prepare(
    `UPDATE reserves SET name = ?, target_laari = ?, due_day = ?, linked_account_id = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(
    body.name ?? existing.name,
    body.targetLaari ?? existing.target_laari,
    body.dueDay !== void 0 ? body.dueDay : existing.due_day,
    body.linkedAccountId !== void 0 ? body.linkedAccountId : existing.linked_account_id,
    reserveId,
    user.id,
    mode
  ).run();
  return c.json({ ok: true });
});
app.post("/api/reserves/allocate", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const body = await c.req.json();
  const stmts = [];
  for (const item of body.allocations) {
    if (item.deltaLaari === 0)
      continue;
    stmts.push(
      c.env.DB.prepare(
        `UPDATE reserves SET allocated_laari = MAX(0, allocated_laari + ?), updated_at = datetime('now')
         WHERE id = ? AND user_id = ? AND workspace_mode = ?`
      ).bind(item.deltaLaari, item.reserveId, user.id, mode),
      c.env.DB.prepare(
        `INSERT INTO reserve_movements (id, user_id, workspace_mode, reserve_id, delta_laari, reason) VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(generateId(), user.id, mode, item.reserveId, item.deltaLaari, item.reason ?? "User-approved allocation")
    );
  }
  if (stmts.length > 0) {
    await c.env.DB.batch(stmts);
  }
  return c.json({ ok: true });
});
app.post("/api/debts", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const body = await c.req.json();
  const id = generateId();
  const outstanding = body.outstandingLaari ?? body.originalLaari;
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO debts (id, user_id, workspace_mode, creditor_name, creditor_nickname, original_laari, outstanding_laari, urgency, planned_monthly_laari, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, user.id, mode, body.creditorName, body.creditorNickname ?? null, body.originalLaari, outstanding, body.urgency ?? "flexible", body.plannedMonthlyLaari ?? 0, body.notes ?? null),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: "debt",
      entityId: id,
      action: "create",
      next: body
    })
  ]);
  return c.json({ ok: true, id }, 201);
});
app.post("/api/debts/:id/repay", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const debtId = c.req.param("id");
  const body = await c.req.json();
  const debt = await c.env.DB.prepare(
    `SELECT * FROM debts WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(debtId, user.id, mode).first();
  if (!debt)
    return c.json({ error: "Debt not found" }, 404);
  const paidAt = body.paidAt ?? toMaldivesDateString();
  const applied = Math.min(body.amountLaari, debt.outstanding_laari);
  if (applied <= 0)
    return c.json({ error: "Debt is already settled." }, 400);
  const newOutstanding = debt.outstanding_laari - applied;
  const txId = generateId();
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari - ?, updated_at = datetime('now') WHERE id = ? AND user_id = ? AND workspace_mode = ?`).bind(applied, body.accountId, user.id, mode),
    c.env.DB.prepare(
      `INSERT INTO transactions (id, user_id, workspace_mode, account_id, type, amount_laari, occurred_at, notes)
       VALUES (?, ?, ?, ?, 'debt_repayment', ?, ?, ?)`
    ).bind(txId, user.id, mode, body.accountId, applied, paidAt, body.notes ?? `Debt repayment: ${debt.creditor_nickname || debt.creditor_name}`),
    c.env.DB.prepare(
      `UPDATE debts SET outstanding_laari = ?, is_settled = ?, updated_at = datetime('now') WHERE id = ?`
    ).bind(newOutstanding, newOutstanding === 0 ? 1 : 0, debtId),
    c.env.DB.prepare(
      `INSERT INTO debt_payments (id, user_id, workspace_mode, debt_id, transaction_id, amount_laari, paid_at, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(generateId(), user.id, mode, debtId, txId, applied, paidAt, body.notes ?? null),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: "debt",
      entityId: debtId,
      action: "update",
      previous: { outstanding_laari: debt.outstanding_laari },
      next: { outstanding_laari: newOutstanding, repaidLaari: applied }
    })
  ]);
  return c.json({ ok: true, newOutstandingLaari: newOutstanding });
});
app.post("/api/savings", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const body = await c.req.json();
  const id = generateId();
  await c.env.DB.prepare(
    `INSERT INTO savings_goals (id, user_id, workspace_mode, name, target_laari, current_laari, planned_monthly_laari, linked_account_id, is_emergency_fund)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
  ).bind(id, user.id, mode, body.name, body.targetLaari, body.plannedMonthlyLaari ?? 0, body.linkedAccountId ?? null, body.isEmergencyFund ? 1 : 0).run();
  return c.json({ ok: true, id }, 201);
});
app.patch("/api/savings/:id", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const goalId = c.req.param("id");
  const body = await c.req.json();
  const existing = await c.env.DB.prepare(
    `SELECT * FROM savings_goals WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(goalId, user.id, mode).first();
  if (!existing)
    return c.json({ error: "Savings goal not found" }, 404);
  await c.env.DB.prepare(
    `UPDATE savings_goals SET name = ?, target_laari = ?, linked_account_id = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(
    body.name ?? existing.name,
    body.targetLaari ?? existing.target_laari,
    body.linkedAccountId !== void 0 ? body.linkedAccountId : existing.linked_account_id,
    goalId,
    user.id,
    mode
  ).run();
  return c.json({ ok: true });
});
app.post("/api/savings/:id/contribute", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const goalId = c.req.param("id");
  const body = await c.req.json();
  const today = toMaldivesDateString();
  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE savings_goals SET current_laari = MAX(0, current_laari + ?), updated_at = datetime('now')
       WHERE id = ? AND user_id = ? AND workspace_mode = ?`
    ).bind(body.deltaLaari, goalId, user.id, mode),
    c.env.DB.prepare(
      `INSERT INTO savings_contributions (id, user_id, workspace_mode, goal_id, delta_laari, contributed_at, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(generateId(), user.id, mode, goalId, body.deltaLaari, today, body.notes ?? null)
  ]);
  return c.json({ ok: true });
});
app.post("/api/recurring", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const body = await c.req.json();
  const id = generateId();
  await c.env.DB.prepare(
    `INSERT INTO recurring_rules (id, user_id, workspace_mode, name, amount_laari, frequency, due_day, is_essential, next_due_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, user.id, mode, body.name, body.amountLaari, body.frequency, body.dueDay, body.isEssential !== false ? 1 : 0, body.nextDueAt).run();
  return c.json({ ok: true, id }, 201);
});
app.post("/api/subscriptions", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const body = await c.req.json();
  const id = generateId();
  await c.env.DB.prepare(
    `INSERT INTO subscriptions (id, user_id, workspace_mode, name, amount_laari, frequency, next_renewal_at, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, user.id, mode, body.name, body.amountLaari, body.frequency, body.nextRenewalAt, body.notes ?? null).run();
  return c.json({ ok: true, id }, 201);
});
app.patch("/api/subscriptions/:id", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const subId = c.req.param("id");
  const body = await c.req.json();
  const existing = await c.env.DB.prepare(
    `SELECT * FROM subscriptions WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(subId, user.id, mode).first();
  if (!existing)
    return c.json({ error: "Subscription not found" }, 404);
  const stmts = [
    c.env.DB.prepare(
      `UPDATE subscriptions SET amount_laari = ?, is_active = ?, next_renewal_at = ?, updated_at = datetime('now') WHERE id = ?`
    ).bind(
      body.amountLaari ?? existing.amount_laari,
      body.isActive !== void 0 ? body.isActive ? 1 : 0 : existing.is_active,
      body.nextRenewalAt ?? existing.next_renewal_at,
      subId
    )
  ];
  if (body.amountLaari !== void 0 && body.amountLaari !== existing.amount_laari) {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO subscription_price_history (id, user_id, workspace_mode, subscription_id, old_laari, new_laari)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(generateId(), user.id, mode, subId, existing.amount_laari, body.amountLaari)
    );
  }
  await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});
app.get("/api/reports", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const period = c.req.query("period") ?? "monthly";
  const ref = c.req.query("date") ?? toMaldivesDateString();
  const snap = await getWorkspaceSnapshot(c.env.DB, user.id, mode);
  let range = { startDate: ref, endDate: ref };
  if (period === "weekly") {
    range = getSundayToSaturdayWeek(ref);
  } else if (period === "monthly") {
    range = getMonthlyBudgetCycle(ref, snap.settings.budgetAnchorDay);
  } else if (period === "yearly") {
    const yr = ref.slice(0, 4);
    range = { startDate: `${yr}-01-01`, endDate: `${yr}-12-31` };
  }
  const report = generatePeriodReport({
    transactions: snap.transactions,
    trips: snap.trips,
    categories: snap.categories,
    startDate: range.startDate,
    endDate: range.endDate
  });
  return c.json({ period, ...report });
});
app.get("/api/audit", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const res = await c.env.DB.prepare(
    `SELECT * FROM audit_logs WHERE user_id = ? AND workspace_mode = ? ORDER BY created_at DESC LIMIT 100`
  ).bind(user.id, mode).all();
  return c.json({ logs: res.results });
});
app.post("/api/audit/:id/undo", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const logId = c.req.param("id");
  const log = await c.env.DB.prepare(
    `SELECT * FROM audit_logs WHERE id = ? AND user_id = ? AND workspace_mode = ?`
  ).bind(logId, user.id, mode).first();
  if (!log || log.entity_type !== "transaction" || log.action !== "delete" || !log.previous_json) {
    return c.json({ error: "Only deleted transactions can be safely restored via one-click undo." }, 400);
  }
  const prev = JSON.parse(log.previous_json);
  const restoreDelta = prev.type === "income" ? prev.amount_laari : prev.type === "expense" ? -prev.amount_laari : 0;
  const stmts = [
    c.env.DB.prepare(`UPDATE transactions SET is_deleted = 0, updated_at = datetime('now') WHERE id = ? AND user_id = ?`).bind(prev.id, user.id),
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: "transaction",
      entityId: prev.id,
      action: "restore",
      next: prev,
      reason: `Restored from audit log ${logId}`
    })
  ];
  if (restoreDelta !== 0) {
    stmts.push(
      c.env.DB.prepare(`UPDATE accounts SET balance_laari = balance_laari + ? WHERE id = ?`).bind(restoreDelta, prev.account_id)
    );
  }
  await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});
app.post("/api/demo/reset", async (c) => {
  const user = c.get("user");
  await resetAndSeedDemoWorkspace(c.env.DB, user.id);
  return c.json({ ok: true });
});
app.get("/api/backup/export", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const snap = await getWorkspaceSnapshot(c.env.DB, user.id, mode);
  return c.json({
    exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
    version: "1.0.0",
    workspaceMode: mode,
    data: snap
  });
});
app.post("/api/backup/restore", async (c) => {
  const user = c.get("user");
  const mode = c.get("workspaceMode");
  const body = await c.req.json();
  if (!body.confirmOverwrite) {
    return c.json({
      requiresConfirmation: true,
      message: "Restore will not silently overwrite newer data. Confirm to apply non-destructive account sync."
    }, 409);
  }
  const accounts = body.data?.accounts ?? [];
  for (const acc of accounts) {
    const exists = await c.env.DB.prepare(
      `SELECT id FROM accounts WHERE id = ? AND user_id = ? AND workspace_mode = ?`
    ).bind(acc.id, user.id, mode).first();
    if (exists) {
      await c.env.DB.prepare(
        `UPDATE accounts SET balance_laari = ?, is_confirmed = ?, last_verified_at = ? WHERE id = ?`
      ).bind(acc.balanceLaari, acc.isConfirmed ? 1 : 0, acc.lastVerifiedAt, acc.id).run();
    }
  }
  await c.env.DB.batch([
    buildAuditStatement(c.env.DB, {
      userId: user.id,
      workspaceMode: mode,
      entityType: "backup",
      entityId: user.id,
      action: "restore",
      reason: "User-confirmed backup restore"
    })
  ]);
  return c.json({ ok: true });
});
var src_default = app;

// ../../node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    return Response.json(error, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-n5udc0/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = src_default;

// ../../node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-n5udc0/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof __Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
__name(__Facade_ScheduledController__, "__Facade_ScheduledController__");
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = (request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    };
    #dispatcher = (type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    };
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
