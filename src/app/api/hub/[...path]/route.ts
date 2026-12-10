import { POST as postAudioTriage } from "@/app/api/audio-triage/route";
import { GET as getCoordinator, POST as postCoordinator } from "@/app/api/coordinator/route";
import {
  DELETE as deleteSession,
  GET as getSession,
  POST as postSession,
} from "@/app/api/coordinator/session/route";
import { POST as postIncidents } from "@/app/api/incidents/route";
import { POST as postSwarmBatch } from "@/app/api/swarm/batch/route";
import { POST as postSwarm } from "@/app/api/swarm/route";
import { GET as getTracking } from "@/app/api/tracking/[token]/route";
import { GET as getWarehouse } from "@/app/api/warehouse/route";
import { GET as getWeather } from "@/app/api/weather/route";
import { privateJson } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface HubContext {
  params: Promise<{ path?: string[] }>;
}

export async function GET(request: Request, context: HubContext): Promise<Response> {
  const path = (await context.params).path ?? [];
  const key = path.join("/");
  if (key === "coordinator") return getCoordinator(request);
  if (key === "coordinator/session") return getSession(request);
  if (key === "warehouse") return getWarehouse(request);
  if (key === "weather") return getWeather(request);
  if (path[0] === "tracking" && path[1] && path.length === 2) {
    return getTracking(request, { params: Promise.resolve({ token: path[1] }) });
  }
  return privateJson({ error: "Not found." }, 404);
}

export async function POST(request: Request, context: HubContext): Promise<Response> {
  const path = (await context.params).path ?? [];
  const key = path.join("/");
  if (key === "incidents") return postIncidents(request);
  if (key === "coordinator") return postCoordinator(request);
  if (key === "coordinator/session") return postSession(request);
  if (key === "swarm") return postSwarm(request);
  if (key === "swarm/batch") return postSwarmBatch(request);
  if (key === "audio-triage") return postAudioTriage(request);
  return privateJson({ error: "Not found." }, 404);
}

export async function DELETE(request: Request, context: HubContext): Promise<Response> {
  const path = (await context.params).path ?? [];
  if (path.join("/") === "coordinator/session") return deleteSession(request);
  return privateJson({ error: "Not found." }, 404);
}
