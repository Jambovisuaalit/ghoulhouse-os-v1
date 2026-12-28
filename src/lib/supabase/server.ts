import "server-only";

import { cookies } from "next/headers";

import { requestClient } from "./core";

// Read-only Server Component client. Proxy is responsible for refresh cookie propagation.
// If refresh is unexpectedly needed here, fail closed instead of silently losing writes.
export async function createClient() {
  const store = await cookies();
  return requestClient({
    getAll: () => store.getAll(),
    setAll: () => {
      throw new Error("Session refresh required");
    },
  });
}
