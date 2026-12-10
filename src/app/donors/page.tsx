"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { SITE } from "@/config/site";
import {
  countDonors,
  fetchDonorPage,
  normalizePhone,
  searchDonors,
  type Cursor,
  type Donor,
  type DonorQuery,
} from "@/lib/data";
import { firebaseReady } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { loadGeo, useGeo } from "@/lib/geo";
import { num, useI18n } from "@/lib/i18n";
import { DonorCard } from "@/components/DonorCard";
import { LocationPicker, type Loc } from "@/components/LocationPicker";
import { Busy, BloodGroupPicker, Empty, Spinner } from "@/components/ui";
import { IconSearch } from "@/components/Icons";

const PAGE = 30;

/** Area "rings" around a place: own union → own upazila → own district → everywhere */
type Tier = { key: string; q: Partial<DonorQuery>; labelBn: string; labelEn: string };

type Row = { donor: Donor; tier: number };
type State = {
  rows: Row[];
  tier: number; // tier now being read
  cursor: Cursor;
  done: boolean;
};

// Results stay in memory for a few minutes (going back does not read the database again)
const cache = new Map<string, { at: number; state: State; counts: { total: number; available: number } | null }>();
const CACHE_MS = 5 * 60 * 1000;

export default function DonorsPage() {
  const { t, lang } = useI18n();
  const bn = lang === "bn";
  const geo = useGeo();
  const { donor: me, ready } = useAuth();
  const [group, setGroup] = useState("");
  const [loc, setLoc] = useState<Loc>({ district: 0, upazila: 0, union: 0 });
  const [onlyAvail, setOnlyAvail] = useState(false);
  const [phoneQ, setPhoneQ] = useState("");
  const [inited, setInited] = useState(false);
  const [state, setState] = useState<State | null>(null);
  const [counts, setCounts] = useState<{ total: number; available: number } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [phoneResults, setPhoneResults] = useState<Donor[] | null>(null);
  const runId = useRef(0);

  // Start: area from the link (e.g. /donors?g=A%2B&u=179); otherwise all areas
  useEffect(() => {
    if (!ready || inited) return;
    const p = new URLSearchParams(location.search);
    const g = p.get("g") || "";
    const u = Number(p.get("u")) || 0;
    const d = Number(p.get("d")) || 0;
    if (u) {
      loadGeo().then((geo) => {
        const up = geo.upazila(u);
        setGroup(g);
        setLoc({ district: up?.parent ?? 0, upazila: up ? u : 0, union: 0 });
        setInited(true);
      });
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initialise filters once (no area = all areas)
    setGroup(g);
    if (d) setLoc({ district: d, upazila: 0, union: 0 });
    setInited(true);
  }, [ready, inited]);

  // Order: an area first, then spreading outward (union → upazila → district → everywhere).
  // No area chosen = all areas, with those near the person (or near Khariati) first.
  const name = (p?: { bn: string; en: string }) => (p ? (bn ? p.bn : p.en) : "");
  const areaChosen = Boolean(loc.district || loc.upazila || loc.union);
  const center = areaChosen
    ? loc
    : me
      ? { district: me.district, upazila: me.upazila, union: me.union ?? 0 }
      : { district: SITE.home.district, upazila: SITE.home.upazila, union: SITE.home.union };
  const tiers: Tier[] = [
    ...(center.union
      ? [{ key: "u" + center.union, q: { union: center.union }, labelBn: `${name(geo?.union(center.union))} ইউনিয়ন`, labelEn: `${name(geo?.union(center.union))} union` }]
      : []),
    ...(center.upazila
      ? [{ key: "z" + center.upazila, q: { upazila: center.upazila }, labelBn: `${name(geo?.upazila(center.upazila))} উপজেলা`, labelEn: `${name(geo?.upazila(center.upazila))} upazila` }]
      : []),
    ...(center.district
      ? [{ key: "d" + center.district, q: { district: center.district }, labelBn: `${name(geo?.district(center.district))} জেলা`, labelEn: `${name(geo?.district(center.district))} district` }]
      : []),
    { key: "all", q: {}, labelBn: center.district ? "অন্যান্য এলাকা" : "সব এলাকা", labelEn: center.district ? "Other areas" : "All areas" },
  ];

  const base: DonorQuery = { bloodGroup: group || undefined, onlyAvailable: onlyAvail };
  const cacheKey = JSON.stringify([base, tiers.map((x) => x.key)]);

  /** Read until PAGE new donors are collected (moving outward ring by ring) */
  const loadMore = useCallback(
    async (from: State, id: number) => {
      const seen = new Set(from.rows.map((r) => r.donor.id));
      const rows = [...from.rows];
      let { tier, cursor, done } = from;
      let added = 0;
      while (!done && added < PAGE) {
        const page = await fetchDonorPage({ ...base, ...tiers[tier].q }, cursor, PAGE - added);
        if (id !== runId.current) return null;
        for (const d of page.donors) {
          if (seen.has(d.id)) continue;
          seen.add(d.id);
          rows.push({ donor: d, tier });
          added++;
        }
        if (page.done) {
          if (tier + 1 < tiers.length) {
            tier++;
            cursor = null;
          } else done = true;
        } else cursor = page.cursor;
      }
      return { rows, tier, cursor, done };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- base/tiers are captured through cacheKey
    [cacheKey],
  );

  const phone = normalizePhone(phoneQ);

  // New search whenever filters change
  useEffect(() => {
    if (!inited || !ready || !firebaseReady || phone) return;
    const id = ++runId.current;
    const hit = cache.get(cacheKey);
    if (hit && Date.now() - hit.at < CACHE_MS) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- show remembered results
      setState(hit.state);
      setCounts(hit.counts);
      return;
    }
    setState(null);
    setCounts(null);
    setError(false);
    loadMore({ rows: [], tier: 0, cursor: null, done: false }, id)
      .then((st) => {
        if (!st) return;
        setState(st);
        cache.set(cacheKey, { at: Date.now(), state: st, counts: cache.get(cacheKey)?.counts ?? null });
      })
      .catch((e) => {
        console.error(e);
        if (id === runId.current) {
          setError(true);
          setState({ rows: [], tier: 0, cursor: null, done: true });
        }
      });
    countDonors(base)
      .then((c) => {
        if (id !== runId.current) return;
        setCounts(c);
        const h = cache.get(cacheKey);
        if (h) h.counts = c;
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cacheKey covers the filters
  }, [inited, ready, cacheKey, phone, loadMore]);

  // Search by phone number
  useEffect(() => {
    if (!phone) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear old phone results
      setPhoneResults(null);
      return;
    }
    let alive = true;
    searchDonors({ phone }, 10)
      .then((d) => alive && setPhoneResults(d))
      .catch(() => alive && setPhoneResults([]));
    return () => {
      alive = false;
    };
  }, [phone]);

  async function more() {
    if (!state || state.done) return;
    setLoadingMore(true);
    try {
      const st = await loadMore(state, runId.current);
      if (st) {
        setState(st);
        cache.set(cacheKey, { at: Date.now(), state: st, counts });
      }
    } finally {
      setLoadingMore(false);
    }
  }

  const rows = phone ? (phoneResults ?? null)?.map((d) => ({ donor: d, tier: 0 })) ?? null : state?.rows ?? null;

  return (
    <div className="grid grid-cols-1 gap-4">
      <h1 className="text-2xl font-bold">{t("searchDonors")}</h1>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr] lg:items-start lg:gap-6">
        <section className="card grid gap-4 p-4 lg:sticky lg:top-24">
          <div>
            <span className="label">{t("bloodGroup")}</span>
            <BloodGroupPicker value={group} onChange={setGroup} allowAll />
          </div>
          <div>
            <LocationPicker mode="filter" value={loc} onChange={setLoc} />
            <p className="mt-1.5 text-xs text-muted">
              {areaChosen
                ? bn
                  ? "বাছাই করা এলাকার রক্তদাতা আগে দেখাবে, তারপর আশেপাশের এলাকার।"
                  : "Donors of the chosen area come first, then nearby areas."
                : bn
                  ? "সব এলাকার রক্তদাতা দেখানো হচ্ছে। চাইলে এলাকা বেছে নিন।"
                  : "Showing donors from all areas. Choose an area if you like."}
            </p>
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-ok-soft px-3.5 py-3">
            <span className="text-[15px] font-semibold text-ok">{t("onlyAvailable")}</span>
            <input type="checkbox" checked={onlyAvail} onChange={(e) => setOnlyAvail(e.target.checked)} className="peer sr-only" />
            <span className="relative h-6 w-11 rounded-full bg-line transition peer-checked:bg-ok after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
          </label>
          <div className="relative">
            <IconSearch size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              className="input pl-10 tabular-nums"
              placeholder={t("phoneSearch") + " (01XXXXXXXXX)"}
              inputMode="tel"
              value={phoneQ}
              onChange={(e) => setPhoneQ(e.target.value)}
            />
          </div>
        </section>

        <div className="grid grid-cols-1 gap-4">
          {!phone && counts && (
            <div className="flex items-baseline justify-between px-1">
              <p className="text-sm text-muted">
                {bn ? "মোট" : "Total"} <span className="text-lg font-bold text-ink">{num(counts.total, lang)}</span> {t("results")}
              </p>
              <p className="text-sm font-semibold text-ok">
                {num(counts.available, lang)} {t("available")}
              </p>
            </div>
          )}

          <section className="grid grid-cols-1 gap-2.5 xl:grid-cols-2">
            {!firebaseReady ? null : rows === null ? (
              <div className="xl:col-span-2">
                <Spinner label={t("loading")} />
              </div>
            ) : error ? (
              <div className="xl:col-span-2">
                <Empty>{t("somethingWrong")}</Empty>
              </div>
            ) : rows.length === 0 ? (
              <div className="xl:col-span-2">
                <Empty>{t("noDonors")}</Empty>
              </div>
            ) : (
              rows.map((r, i) => (
                <Fragment key={r.donor.id}>
                  {!phone && (i === 0 || rows[i - 1].tier !== r.tier) && (
                    <div className="mt-1 flex items-center gap-2 px-1 text-[13px] font-semibold text-muted xl:col-span-2">
                      📍 {bn ? tiers[r.tier]?.labelBn : tiers[r.tier]?.labelEn}
                      <span className="h-px flex-1 bg-line" />
                    </div>
                  )}
                  <DonorCard donor={r.donor} />
                </Fragment>
              ))
            )}
          </section>

          {!phone && state && !state.done && rows && rows.length > 0 && (
            <button onClick={more} disabled={loadingMore} className="btn btn-outline mx-auto w-full max-w-sm py-3">
              <Busy on={loadingMore}>{bn ? "আরও দেখুন ▼" : "Show more ▼"}</Busy>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
