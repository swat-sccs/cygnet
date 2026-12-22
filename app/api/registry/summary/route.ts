import { registryRoute } from "@/lib/registry/handler";
import { registrySummary } from "@/lib/registry/students";

export const dynamic = "force-dynamic";

export const GET = registryRoute("summary", () => registrySummary());
