import { NextResponse } from "next/server";
import { Unauthorized } from "./auth";
import { Forbidden } from "./admin";

// Wraps an API handler so thrown errors map to correct HTTP status codes.
export function handler<T>(fn: () => Promise<T>) {
  return fn()
    .then((data) => NextResponse.json(data ?? { ok: true }))
    .catch((err) => {
      if (err instanceof Unauthorized) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      if (err instanceof Forbidden) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      console.error(err);
      const message = err instanceof Error ? err.message : "Server error";
      return NextResponse.json({ error: message }, { status: 500 });
    });
}

export function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}
