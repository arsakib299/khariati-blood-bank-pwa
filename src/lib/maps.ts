export type LatLng = { lat: number; lng: number };

/** Opens Google Maps with directions to this point */
export function directionsUrl(p: LatLng) {
  return `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
}
