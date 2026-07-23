import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({
  nodejs_compat: true,
  enableCacheInterception: true,
  cloudflare: {
    useWorkerdCondition: false,
  },
});
