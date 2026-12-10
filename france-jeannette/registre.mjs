import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
const lire=f=>JSON.parse(readFileSync(new URL("./donnees/"+f,import.meta.url),"utf8"));
export const finances=lire("finances-publiques.json"), entreprises=lire("entreprises.json"), citoyens=lire("citoyens.json");
const entier=x=>Number.isSafeInteger(x);
const anneeMois=x=>typeof x==="string"&&/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(x);
export function budgetObserve(snapshot=finances) {
 let precedent=[0,0,0];
 return snapshot.budget_etat_2026.cumul.map(([mois,recettes,depenses,solde,source],i)=>{
  if(!anneeMois(mois)||Number(mois.slice(-2))!==i+1||![recettes,depenses,solde].every(entier))throw Error("Série mensuelle non conforme");
  const [recettes_mois,depenses_mois,solde_mois]=[recettes,depenses,solde].map((n,j)=>n-precedent[j]);
  precedent=[recettes,depenses,solde];
  return {mois,statut:"observé",recettes_mois,depenses_mois,solde_mois,recettes_cumul:recettes,depenses_cumul:depenses,solde_cumul:solde,source};
 });
}
export function massePetitesEntreprises(snapshot=entreprises){
 const {tpe,pme_hors_tpe:pme}=snapshot.masse_france_2024.categories;
 return Object.fromEntries(Object.keys(tpe).map(k=>[k,tpe[k]+pme[k]]));
}
export function projectionMensuelle(ouverture,flux){
 const open={...ouverture};
 const seq=({mois})=>Number(mois.slice(0,4))*12+Number(mois.slice(-2));
 if(!anneeMois(open.mois)||!entier(open.dette)||open.dette<0||open.perimetre!=="APU_MAASTRICHT")throw Error("Ancre consolidée et datée requise");
 let dette=open.dette,precedent=seq(open);
 return flux.map(f=>{
  const {mois,recettes,depenses_primaires,interets,ajustement_stock_flux}=f;
  if(!anneeMois(mois)||seq(f)!==precedent+1||![recettes,depenses_primaires,interets].every(x=>entier(x)&&x>=0)||!entier(ajustement_stock_flux))
   throw Error("Chaque mois consécutif doit renseigner recettes, dépenses, intérêts et ajustement stock-flux, même nul");
  const solde=recettes-depenses_primaires-interets;
  const ouverture=dette;dette=dette-solde+ajustement_stock_flux;precedent=seq(f);
  if(!entier(dette)||dette<0)throw Error("Stock de dette projeté non valide");
  return {mois,statut:"simulé",perimetre:open.perimetre,recettes,depenses_primaires,interets,solde,ajustement_stock_flux,dette_ouverture:ouverture,dette_cloture:dette};
 });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) {
 console.log(JSON.stringify({reference:finances.date_veille,dette_publique:finances.maastricht,
  dette_negociable_etat:finances.dette_negociable_etat,budget_etat_observe:budgetObserve(),
  petites_entreprises:massePetitesEntreprises(),groupes:entreprises.fiches_groupes_mondiaux_2025,citoyens},null,2));
}
