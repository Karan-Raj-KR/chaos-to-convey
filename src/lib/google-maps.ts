import { CHENNAI_LOCALITIES, reliefHub } from "./chennai";

export function buildGoogleMapsDirectionsUrl(options: {
  origin?: [number, number];
  destinationCoords?: [number, number] | null;
  destinationQuery?: string | null;
}): string {
  const origin = options.origin ?? reliefHub.point;
  const params = new URLSearchParams({
    api: "1",
    origin: `${origin[0]},${origin[1]}`,
    travelmode: "driving",
  });

  if (options.destinationCoords) {
    params.set(
      "destination",
      `${options.destinationCoords[0]},${options.destinationCoords[1]}`,
    );
  } else {
    const query = options.destinationQuery?.trim();
    const matched = query
      ? Object.values(CHENNAI_LOCALITIES).find((loc) =>
          query.toLowerCase().includes(loc.name.toLowerCase()),
        )
      : undefined;
    params.set(
      "destination",
      matched
        ? `${matched.point[0]},${matched.point[1]}`
        : query
          ? `${query}, Chennai, India`
          : `${reliefHub.point[0]},${reliefHub.point[1]}`,
    );
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
