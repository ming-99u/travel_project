/**
 * 장소 검색·역지오코딩 어댑터 (무료 우선)
 * - 기본: OpenStreetMap Nominatim (무료, API 키 없음). 사용 정책상 초당 1회 이하·캐시·User-Agent 필수 →
 *   서버 프록시(/api/geo/*)에서 D1 캐시(tp_geo_cache)와 간단한 레이트리밋을 건다.
 * - 추후 유료 Google Maps 키를 넣으면 GOOGLE_MAPS_API_KEY env 만으로 Google 어댑터로 전환된다.
 *   (화면·API 는 GeoProvider 인터페이스만 쓴다)
 */

export interface GeoPlace {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: "osm" | "google";
  category?: string;
}

export interface GeoSearchOptions {
  near?: { lat: number; lng: number };
  limit?: number;
}

export interface GeoProvider {
  readonly name: "osm" | "google";
  search(q: string, opts?: GeoSearchOptions): Promise<GeoPlace[]>;
  reverse(lat: number, lng: number): Promise<GeoPlace | null>;
}

export const NOMINATIM_ENDPOINT = "https://nominatim.openstreetmap.org";
export const GEO_USER_AGENT = "TripMoa/2.0 (+https://travel.mmiinngg.com)";

export function normalizeQuery(q: string): string {
  return (q || "").normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

interface NominatimItem {
  place_id?: number | string;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  type?: string;
}

function fromNominatim(item: NominatimItem): GeoPlace | null {
  const lat = Number(item.lat);
  const lng = Number(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const display = item.display_name || "";
  const name = (item.name || display.split(",")[0] || "").trim();
  if (!name) return null;
  return {
    id: `osm:${item.place_id ?? `${lat.toFixed(5)},${lng.toFixed(5)}`}`,
    name: name.slice(0, 120),
    address: display.slice(0, 240),
    lat,
    lng,
    source: "osm",
    category: item.type,
  };
}

export function createNominatimProvider(fetchImpl: typeof fetch = fetch): GeoProvider {
  const headers = { Accept: "application/json", "Accept-Language": "ko,en;q=0.8", "User-Agent": GEO_USER_AGENT };
  return {
    name: "osm",
    async search(q, opts) {
      const params = new URLSearchParams({
        format: "jsonv2",
        addressdetails: "1",
        limit: String(Math.min(8, Math.max(1, opts?.limit ?? 6))),
        q,
      });
      if (opts?.near) {
        const { lat, lng } = opts.near;
        const d = 1.5;
        params.set("viewbox", `${lng - d},${lat + d},${lng + d},${lat - d}`);
        params.set("bounded", "0");
      }
      const res = await fetchImpl(`${NOMINATIM_ENDPOINT}/search?${params.toString()}`, { headers });
      if (!res.ok) throw new Error(`nominatim_search_${res.status}`);
      const data = (await res.json()) as NominatimItem[];
      if (!Array.isArray(data)) return [];
      return data.map(fromNominatim).filter((p): p is GeoPlace => Boolean(p));
    },
    async reverse(lat, lng) {
      const params = new URLSearchParams({ format: "jsonv2", addressdetails: "1", lat: String(lat), lon: String(lng), zoom: "16" });
      const res = await fetchImpl(`${NOMINATIM_ENDPOINT}/reverse?${params.toString()}`, { headers });
      if (!res.ok) throw new Error(`nominatim_reverse_${res.status}`);
      const data = (await res.json()) as NominatimItem;
      if (!data || typeof data !== "object") return null;
      return fromNominatim(data);
    },
  };
}

/** Google Maps 어댑터 — GOOGLE_MAPS_API_KEY 가 있을 때만 선택된다(현재는 키 없이 무료 OSM 사용) */
export function createGoogleProvider(apiKey: string, fetchImpl: typeof fetch = fetch): GeoProvider {
  return {
    name: "google",
    async search(q, opts) {
      const body: Record<string, unknown> = { textQuery: q, maxResultCount: Math.min(8, Math.max(1, opts?.limit ?? 6)), languageCode: "ko" };
      if (opts?.near) {
        body.locationBias = { circle: { center: { latitude: opts.near.lat, longitude: opts.near.lng }, radius: 50000 } };
      }
      const res = await fetchImpl("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location,places.primaryType",
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`google_places_${res.status}`);
      const data = (await res.json()) as { places?: { id: string; displayName?: { text?: string }; formattedAddress?: string; location?: { latitude: number; longitude: number }; primaryType?: string }[] };
      return (data.places ?? [])
        .filter((p) => p.location)
        .map((p) => ({
          id: `google:${p.id}`,
          name: (p.displayName?.text || p.formattedAddress || "장소").slice(0, 120),
          address: (p.formattedAddress || "").slice(0, 240),
          lat: p.location!.latitude,
          lng: p.location!.longitude,
          source: "google" as const,
          category: p.primaryType,
        }));
    },
    async reverse(lat, lng) {
      const res = await fetchImpl(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&language=ko&key=${encodeURIComponent(apiKey)}`);
      if (!res.ok) throw new Error(`google_geocode_${res.status}`);
      const data = (await res.json()) as { results?: { place_id: string; formatted_address?: string; address_components?: { long_name: string; types: string[] }[]; geometry?: { location?: { lat: number; lng: number } } }[] };
      const first = data.results?.[0];
      if (!first) return null;
      const namePart = first.address_components?.find((c) => c.types.includes("point_of_interest") || c.types.includes("establishment"))?.long_name || first.formatted_address?.split(",")[0] || "장소";
      return {
        id: `google:${first.place_id}`,
        name: namePart.slice(0, 120),
        address: (first.formatted_address || "").slice(0, 240),
        lat: first.geometry?.location?.lat ?? lat,
        lng: first.geometry?.location?.lng ?? lng,
        source: "google",
      };
    },
  };
}

/** env 에 Google 키가 있으면 Google, 없으면 무료 OSM(Nominatim) */
export function pickProvider(env: Record<string, unknown> | undefined, fetchImpl: typeof fetch = fetch): GeoProvider {
  const key = typeof env?.GOOGLE_MAPS_API_KEY === "string" ? (env.GOOGLE_MAPS_API_KEY as string).trim() : "";
  if (key) return createGoogleProvider(key, fetchImpl);
  return createNominatimProvider(fetchImpl);
}
