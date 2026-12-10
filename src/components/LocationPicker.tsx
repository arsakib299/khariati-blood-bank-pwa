"use client";

import { useGeo, type Place } from "@/lib/geo";
import { SITE } from "@/config/site";
import { useI18n } from "@/lib/i18n";

export type Loc = { district: number; upazila: number; union: number };

/** Options with nearby places in their own group at the top */
function Options({ list, near, lang, nearLabel, otherLabel }: { list: Place[]; near: readonly number[]; lang: "bn" | "en"; nearLabel: string; otherLabel: string }) {
  const top = list.filter((p) => near.includes(p.id));
  const rest = list.filter((p) => !near.includes(p.id));
  const opt = (p: Place) => (
    <option key={p.id} value={p.id}>
      {p[lang]}
    </option>
  );
  if (top.length === 0 || rest.length === 0) return <>{list.map(opt)}</>;
  return (
    <>
      <optgroup label={nearLabel}>{top.map(opt)}</optgroup>
      <optgroup label={otherLabel}>{rest.map(opt)}</optgroup>
    </>
  );
}

/** 0 = not selected */
export function LocationPicker({
  value,
  onChange,
  mode,
  showUnion = true,
}: {
  value: Loc;
  onChange: (v: Loc) => void;
  mode: "filter" | "form";
  showUnion?: boolean;
}) {
  const geo = useGeo();
  const { t, lang } = useI18n();

  if (!geo) return <div className="h-[46px] animate-pulse rounded-xl bg-line/60" />;

  const districts = geo.sortedDistricts(lang);
  const upazilas = value.district ? geo.upazilasOf(value.district, lang) : [];
  const unions = value.upazila ? geo.unionsOf(value.upazila, lang) : [];
  const any = mode === "filter";

  return (
    <div className="grid grid-cols-1 gap-3">
      <label className="block">
        <span className="label">{t("district")}{!any && " *"}</span>
        <select
          className="input appearance-none"
          value={value.district || ""}
          onChange={(e) => onChange({ district: Number(e.target.value) || 0, upazila: 0, union: 0 })}
          required={!any}
        >
          <option value="">{any ? t("anyDistrict") : t("select")}</option>
          <Options
            list={districts}
            near={SITE.priorityDistricts}
            lang={lang}
            nearLabel={lang === "bn" ? "কাছের জেলা" : "Nearby districts"}
            otherLabel={lang === "bn" ? "অন্য সব জেলা" : "All other districts"}
          />
        </select>
      </label>
      <div className={`grid gap-3 ${showUnion ? "grid-cols-2" : ""}`}>
        <label className="block min-w-0">
          <span className="label">{t("upazila")}{!any && " *"}</span>
          <select
            className="input appearance-none"
            value={value.upazila || ""}
            disabled={!value.district}
            onChange={(e) => onChange({ ...value, upazila: Number(e.target.value) || 0, union: 0 })}
            required={!any}
          >
            <option value="">{any ? t("anyUpazila") : t("select")}</option>
            <Options
              list={upazilas}
              near={SITE.priorityUpazilas}
              lang={lang}
              nearLabel={lang === "bn" ? "কাছের উপজেলা" : "Nearby upazilas"}
              otherLabel={lang === "bn" ? "অন্যান্য উপজেলা" : "Other upazilas"}
            />
          </select>
        </label>
        {showUnion && (
          <label className="block min-w-0">
            <span className="label">{t("union")}{!any && unions.length > 0 && " *"}</span>
            <select
              className="input appearance-none"
              value={value.union || ""}
              disabled={!value.upazila || unions.length === 0}
              onChange={(e) => onChange({ ...value, union: Number(e.target.value) || 0 })}
            >
              <option value="">{any ? t("anyUnion") : t("select")}</option>
              <Options
                list={unions}
                near={[SITE.home.union]}
                lang={lang}
                nearLabel={lang === "bn" ? "আমাদের ইউনিয়ন" : "Our union"}
                otherLabel={lang === "bn" ? "অন্যান্য ইউনিয়ন" : "Other unions"}
              />
            </select>
          </label>
        )}
      </div>
    </div>
  );
}

export function useLocationLabel() {
  const geo = useGeo();
  const { lang } = useI18n();
  return (l: { district?: number | null; upazila?: number | null; union?: number | null; village?: string }) => {
    if (!geo) return l.village || "";
    const parts = [
      l.village,
      geo.union(l.union)?.[lang],
      geo.upazila(l.upazila)?.[lang],
      geo.district(l.district)?.[lang],
    ].filter(Boolean);
    return parts.join(", ");
  };
}
