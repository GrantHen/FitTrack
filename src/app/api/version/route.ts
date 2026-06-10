// Returns a version token that changes whenever the server restarts (i.e. on
// every deploy). The client polls this every few minutes; if the token changes,
// it shows an "Update available" banner even if the service worker didn't
// detect a sw.js change (e.g. JS bundle changed but sw.js was the same).
const STARTED_AT = Date.now().toString();

export async function GET() {
  return Response.json({ version: STARTED_AT });
}
