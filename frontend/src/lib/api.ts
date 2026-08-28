import { api } from "@/lib/api/client";
import { mockApi } from "@/lib/api/mock";

const USE_MOCK = process.env.NEXT_PUBLIC_MOCK_MODE === "true";

/**
 * When the live backend is unreachable (e.g. demo laptop without the API
 * running), silently serve mock data instead of empty panels.
 */
function withLiveFallback(live: typeof api, mock: typeof mockApi): typeof api {
  return new Proxy(live, {
    get(target, group: string) {
      const liveGroup = target[group as keyof typeof api];
      const mockGroup = mock[group as keyof typeof mockApi];
      if (typeof liveGroup !== "object" || liveGroup === null) {
        return liveGroup;
      }
      return new Proxy(liveGroup, {
        get(_, method: string) {
          return async (...args: unknown[]) => {
            try {
              return await (
                liveGroup as Record<string, Function>
              )[method](...args);
            } catch (error) {
              console.warn(
                `[api] live endpoint "${String(group)}.${method}" unavailable — falling back to mock data`,
                error
              );
              return (
                mockGroup as Record<string, Function>
              )[method](...args);
            }
          };
        },
      });
    },
  });
}

export const apiClient = USE_MOCK ? mockApi : withLiveFallback(api, mockApi);
