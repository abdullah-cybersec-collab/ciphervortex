import { createFileRoute } from "@tanstack/react-router";

import { HunterApp } from "@/components/hunter/HunterApp";

const TITLE = "Endpoint Threat Hunter & MITRE ATT&CK Mapper";
const DESCRIPTION =
  "A console-style simulation that loads invented endpoint events, runs detection rules and maps alerts to MITRE ATT&CK tactics.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <HunterApp />;
}
