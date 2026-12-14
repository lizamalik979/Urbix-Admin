// Lets Node's test runner load the app's TypeScript the way the bundler does: extensionless relative
// imports ("./model") resolve to "./model.ts". Node strips the types itself (Node 22.18+).
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (err) {
    if (err?.code !== "ERR_MODULE_NOT_FOUND" || !/^\.{1,2}\//.test(specifier)) throw err;
    for (const suffix of [".ts", ".tsx", "/index.ts"]) {
      try {
        return await next(specifier + suffix, context);
      } catch {
        // try the next suffix
      }
    }
    throw err;
  }
}
