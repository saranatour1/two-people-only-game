// Runs only for files that don't exist, such as one from the version before
// while a new one goes live. Without it, Cloudflare answers with the page, and
// the browser keeps that for a year as if it were the file.
export default {
  fetch: () =>
    new Response(null, {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    }),
}
