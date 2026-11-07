import { queryOptions } from "@tanstack/react-query";
import { getCryptoNews } from "./news.functions";

export const newsQuery = queryOptions({ queryKey: ["news"], queryFn: () => getCryptoNews(), staleTime: 60_000, refetchInterval: 90_000, gcTime: 30 * 60_000 });
