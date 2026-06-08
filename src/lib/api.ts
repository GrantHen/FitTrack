import { NextResponse } from "next/server";
import { Unauthorized } from "./auth";

// Wraps an API handler so thrown Unauthorized -> 401, other errors -> 500,
// and the return value is JSON-serialized. Keeps every route tidy.
export function handler<T>(fn: () => Promise<T>) {
  return fn()
    .then((data) => NextResponse.json(data ?? { ok: true }))
    .catch((err) => {
      if (err instanceof Unauthorized) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      console.error(err);
      const message = err instanceof Error ? err.message : "Server error";
      return NextResponse.json({ error: message }, { status: 500 });
    });
}

export function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}
