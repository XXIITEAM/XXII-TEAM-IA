import test from "node:test";
import assert from "node:assert/strict";
import {budgetObserve,entreprises,finances,massePetitesEntreprises,projectionMensuelle} from "./registre.mjs";
test("la ventilation par secteur se réconcilie sans écraser l’arrondi de source",()=>{
 const m=finances.maastricht;
 assert.equal(Object.values(m.secteurs).reduce((a,b)=>a+b,0)+m.ajustement_arrondi_secteurs,m.dette_totale);
 assert.equal(Object.values(m.instruments).reduce((a,b)=>a+b,0),m.dette_totale);
});
test("décumule les dix clôtures officielles sans inventer novembre",()=>{
 const b=budgetObserve();assert.equal(b.length,10);
 assert.deepEqual([b[9].mois,b[9].recettes_mois,b[9].depenses_mois,b[9].solde_mois],["2026-10",41477,35659,25001]);
 assert.equal(b.reduce((a,x)=>a+x.solde_mois,0),-134172);
 assert.notEqual(b[9].recettes_cumul-b[9].depenses_cumul,b[9].solde_cumul);
});
test("la masse domestique TPE et PME est séparée des comptes mondiaux et de leurs devises",()=>{
 const a=massePetitesEntreprises();assert.equal(a.entreprises,4416185);assert.equal(a.ca_m_eur,1656000);
 assert.equal(entreprises.fiches_groupes_mondiaux_2025.length,7);
 assert.deepEqual(new Set(entreprises.fiches_groupes_mondiaux_2025.map(x=>x.devise)),new Set(["EUR","USD"]));
});
test("une projection explique le déficit, les intérêts et les ajustements, refuse les mois absents",()=>{
 const opening={mois:"2026-06",dette:finances.maastricht.dette_totale,perimetre:"APU_MAASTRICHT"};
 const f={mois:"2026-07",recettes:125000,depenses_primaires:130000,interets:2500,ajustement_stock_flux:-500};
 assert.equal(projectionMensuelle(opening,[f])[0].dette_cloture,3602500);
 assert.equal(projectionMensuelle(opening,[f])[0].statut,"simulé");
 assert.throws(()=>projectionMensuelle(opening,[{...f,mois:"2026-09"}]),/consécutif/);
 assert.throws(()=>projectionMensuelle(opening,[{...f,ajustement_stock_flux:undefined}]),/stock-flux/);
});
