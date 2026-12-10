"use client";

import { useEffect, useState } from "react";
import { SITE } from "@/config/site";

// Compact format from public/geo.json
// v: [id, en, bn]   d: [id, divisionId, en, bn]   u: [id, districtId, en, bn]   n: [id, upazilaId, en, bn]
type Raw = {
  v: [number, string, string][];
  d: [number, number, string, string][];
  u: [number, number, string, string][];
  n: [number, number, string, string][];
};

export type Place = { id: number; parent: number; en: string; bn: string };

export class Geo {
  districts: Place[];
  upazilas: Place[];
  unions: Place[];
  private dMap = new Map<number, Place>();
  private uMap = new Map<number, Place>();
  private nMap = new Map<number, Place>();

  constructor(raw: Raw) {
    const conv = (r: [number, number, string, string]): Place => ({ id: r[0], parent: r[1], en: r[2], bn: r[3] });
    this.districts = raw.d.map(conv);
    this.upazilas = raw.u.map(conv);
    this.unions = raw.n.map(conv);
    this.districts.forEach((p) => this.dMap.set(p.id, p));
    this.upazilas.forEach((p) => this.uMap.set(p.id, p));
    this.unions.forEach((p) => this.nMap.set(p.id, p));
  }

  district(id?: number | null) {
    return id ? this.dMap.get(id) : undefined;
  }
  upazila(id?: number | null) {
    return id ? this.uMap.get(id) : undefined;
  }
  union(id?: number | null) {
    return id ? this.nMap.get(id) : undefined;
  }

  sortedDistricts(lang: "bn" | "en") {
    return sortWithPriority(this.districts, SITE.priorityDistricts as readonly number[], lang);
  }
  upazilasOf(districtId: number, lang: "bn" | "en") {
    return sortWithPriority(
      this.upazilas.filter((u) => u.parent === districtId),
      SITE.priorityUpazilas as readonly number[],
      lang,
    );
  }
  unionsOf(upazilaId: number, lang: "bn" | "en") {
    const homeUnion = [SITE.home.union];
    return sortWithPriority(
      this.unions.filter((u) => u.parent === upazilaId),
      homeUnion,
      lang,
    );
  }
}

function sortWithPriority(list: Place[], priority: readonly number[], lang: "bn" | "en") {
  const rank = (p: Place) => {
    const i = priority.indexOf(p.id);
    return i === -1 ? 9999 : i;
  };
  return [...list].sort((a, b) => rank(a) - rank(b) || a[lang].localeCompare(b[lang], lang === "bn" ? "bn" : "en"));
}

let cache: Geo | null = null;
let loading: Promise<Geo> | null = null;

export function loadGeo(): Promise<Geo> {
  if (cache) return Promise.resolve(cache);
  if (!loading) {
    loading = fetch("/geo.json")
      .then((r) => r.json())
      .then((raw: Raw) => (cache = new Geo(raw)))
      .catch((e) => {
        loading = null;
        throw e;
      });
  }
  return loading;
}

export function useGeo(): Geo | null {
  const [geo, setGeo] = useState<Geo | null>(cache);
  useEffect(() => {
    if (geo) return;
    let alive = true;
    loadGeo().then((g) => alive && setGeo(g));
    return () => {
      alive = false;
    };
  }, [geo]);
  return geo;
}
