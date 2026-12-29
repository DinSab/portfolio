export type Meal = { id: string; name: string; kcal: number; protein: number | null; estimated: boolean };
export type Exercise = { id: string; name: string; detail: string };
export type Day = { meals: Meal[]; exercises: Exercise[]; weight: number | null; weightType: "morning" | "other" };
export type Journal = { schema: 1; days: Record<string, Day> };
export const emptyDay = (): Day => ({ meals: [], exercises: [], weight: null, weightType: "morning" });
export const emptyJournal = (): Journal => ({ schema: 1, days: {} });
export function localDate(date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {timeZone: "Europe/Zurich", year:"numeric", month:"2-digit",day:"2-digit"}).format(date);
}
export function totals(day: Day) { return day.meals.reduce((a,m)=>({ kcal:a.kcal+m.kcal, protein:a.protein+(m.protein??0), missingProtein:a.missingProtein+(m.protein===null?1:0) }),{kcal:0,protein:0,missingProtein:0}); }
const validText = (x: unknown, max: number) => typeof x === "string" && x.trim().length > 0 && x.length <= max;
const validNumber = (x: unknown, max: number) => typeof x === "number" && Number.isFinite(x) && x>=0 && x<=max;
export function validateJournal(value: unknown): Journal {
  if (!value || typeof value!=="object") throw Error("Ungültiges Journal.");
  const j=value as Journal;
  if (j.schema!==1 || !j.days || typeof j.days!=="object" || Array.isArray(j.days) || Object.keys(j.days).length>4000) throw Error("Ungültiges Journal.");
  for(const [date,d] of Object.entries(j.days)){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!d||!Array.isArray(d.meals)||!Array.isArray(d.exercises)||d.meals.length>200||d.exercises.length>200||!(d.weight===null||(validNumber(d.weight,500)&&d.weight>0))||!["morning","other"].includes(d.weightType)) throw Error("Ungültiger Tag.");
    for(const m of d.meals) if(!m||!validText(m.id,100)||!validText(m.name,200)||!validNumber(m.kcal,10000)||!(m.protein===null||validNumber(m.protein,1000))||typeof m.estimated!=="boolean") throw Error("Ungültige Mahlzeit.");
    for(const e of d.exercises) if(!e||!validText(e.id,100)||!validText(e.name,200)||!validText(e.detail,500)) throw Error("Ungültiges Training.");
    if (new Set(d.meals.map(m=>m.id)).size!==d.meals.length || new Set(d.exercises.map(e=>e.id)).size!==d.exercises.length) throw Error("Doppelte Einträge.");
  }
  return j;
}
