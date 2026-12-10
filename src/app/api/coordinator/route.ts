import { z } from "zod";
import { isCoordinator } from "@/lib/coordinator-auth";
import { BadRequest, privateJson, readJson } from "@/lib/http";
import { IncidentConflict, incidentStore } from "@/lib/incident-store";
import { operatorActionSchema, referenceFor, tokenSchema, type Incident } from "@/lib/incidents";
import { sosIntakeSchema } from "@/lib/schemas";
import { runSwarm } from "@/lib/swarm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorize(request: Request): Incident | null {
  const exercise = request.headers.get("x-convoy-exercise");
  if (exercise !== null) {
    const capability = tokenSchema.safeParse(exercise);
    const incident = capability.success ? incidentStore().exercise(capability.data) : null;
    if (!incident) throw new BadRequest("Exercise link was not found.", 404);
    return incident;
  }
  if (!isCoordinator(request)) throw new BadRequest("Sign in to the coordinator console.", 401);
  return null;
}

function findAccessibleIncident(id: string, exercise: Incident | null): Incident {
  const incident = exercise?.id === id ? exercise
    : exercise ? null : incidentStore().get(id);
  if (!incident || (!exercise && incident.demo)) throw new BadRequest("Request not found.", 404);
  return incident;
}

function details(incident: Incident) {
  return {
    incident,
    warehouse: incidentStore().warehouse(incident.demo ? incident.id : "live"),
  };
}

const actionBody = z.strictObject({
  id: z.uuid(),
  operation: operatorActionSchema,
});

function failure(error: unknown) {
  if (error instanceof BadRequest) return privateJson({ error: error.message }, error.status);
  if (error instanceof IncidentConflict) return privateJson({ error: error.message }, 409);
  console.error("Coordinator request failed", error instanceof Error ? error.name : "UnknownError");
  return privateJson(
    { error: "The console could not complete this action. Refresh and try again." },
    503,
  );
}

export async function GET(request: Request) {
  try {
    const exercise = authorize(request);
    const id = new URL(request.url).searchParams.get("id");
    if (id) return privateJson(details(findAccessibleIncident(id, exercise)));

    const queue = exercise
      ? [
          {
            id: exercise.id,
            status: exercise.status,
            created: exercise.created,
            reference: referenceFor(exercise.id),
            location:
              exercise.assessment?.triage.locality ||
              exercise.report.landmark ||
              "Pinned location",
            priority: exercise.assessment?.triage.priority ?? null,
          },
        ]
      : incidentStore().queueSummaries();
    return privateJson({
      queue,
      warehouse: incidentStore().warehouse(exercise?.id),
    });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    const exercise = authorize(request);
    const parsed = actionBody.safeParse(await readJson(request, 3 * 1024 * 1024));
    if (!parsed.success) {
      return privateJson(
        { error: parsed.error.issues[0]?.message ?? "Invalid coordinator action." },
        400,
      );
    }
    const { id, operation } = parsed.data;
    const incident = findAccessibleIncident(id, exercise);
    const store = incidentStore();
    if (operation.action !== "assess") {
      return privateJson(details(store.act(id, operation)));
    }

    const { sosText, languageHint, landmark, pin } = incident.report;
    const evidence = sosIntakeSchema.safeParse({
      sosText,
      languageHint,
      routes: operation.roads.length ? operation.roads : incident.roads,
      photoDataUrl: operation.photoDataUrl,
      photoRouteId: operation.photoRouteId,
    });
    if (!evidence.success) {
      throw new BadRequest(evidence.error.issues[0]?.message ?? "Invalid road evidence.");
    }

    const reviewing = store.beginReview(id, { ...operation, roads: evidence.data.routes });
    const assessment = await runSwarm(evidence.data, {
      demo: reviewing.demo,
      preview: true,
      city: "Chennai",
      warehouse: store.warehouse(reviewing.demo ? id : "live"),
      triage: operation.correction,
      location: landmark || (pin ? "Citizen-reported pin" : undefined),
    });
    return privateJson(details(store.finishReview(id, reviewing.revision, assessment)));
  } catch (error) {
    return failure(error);
  }
}
