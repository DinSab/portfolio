import { emptyJournal, validateJournal, type Journal } from "./model";
import { type Keys } from "./vault";
const endpoint="/api/fitness", header="X-Fitness-Version";
export async function loadJournal(keys:Keys) {
 const res=await fetch(endpoint,{headers:{Authorization:"Bearer "+keys.token},cache:"no-store"});
 if(res.status===401)throw Error("Schlüssel falsch.");
 if(res.status===404&&res.headers.get(header)==="new")return{journal:emptyJournal(),version:"new"};
 if(!res.ok)throw Error("Synchronisierung nicht verfügbar. Bitte später erneut versuchen.");
 const version=res.headers.get(header);
 if(!version)throw Error("Keine sichere Versionsangabe.");
 return {journal:validateJournal(await keys.decode("journal",await res.arrayBuffer())),version};
}
export async function saveJournal(keys:Keys,journal:Journal,version:string) {
 const body=await keys.encode("journal",validateJournal(journal));
 const res=await fetch(endpoint,{method:"PUT",headers:{Authorization:"Bearer "+keys.token,[header]:version,"Content-Type":"application/octet-stream"},body,cache:"no-store"});
 if(res.status===409)throw Error("Ein anderes Gerät hat gespeichert. Änderungen bleiben hier sichtbar. Kopiere sie gegebenenfalls und lade das Journal neu.");
 if(!res.ok)throw Error("Nicht gespeichert. Bitte erneut versuchen.");
 const next=res.headers.get(header);
 if(!next)throw Error("Speicherbestätigung fehlt.");
 return next;
}
