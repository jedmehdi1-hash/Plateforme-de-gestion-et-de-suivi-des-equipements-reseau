'use strict';
let catalogueMachines={routeurs:{},roles:[]};
const nomInterface=id=>id.replace(/^GI(?=\d)/,'Gi').replace(/^SE(?=\d)/,'Se').replace(/^ETH(?=\d)/,'Eth');
const liaisonInterface=(id,port)=>dash.liaisons.find(l=>(l.source_id===id&&l.port_source===port)||(l.cible_id===id&&l.port_cible===port));

function champsMachine(zone,type,e){
  const m=e.machine||{};
  const libre=()=>`<div class="pair">${field('marque','Marque',e.marque,60)}${field('modele','Modèle',e.modele)}</div>`;
  if(type==='serveur'){
    const roles={'':'Non précisé',...listeValeurs(catalogueMachines.roles)};
    zone.innerHTML=`<div class="pair">${menuMateriel('role_serveur','Rôle principal',roles,m.role_serveur)}
      ${field('systeme','Système d’exploitation',m.systeme,64,false,'text','Ex. Debian 12')}</div>
      ${libre()}<div class="pair">
      ${nombreMateriel('cartes','Interfaces Ethernet',m.cartes??(e.id?0:2),0,32,true)}
      <small class="aideCartes">La numérotation commence à Eth0. Indiquez 0 pour saisir les noms à la main lors du câblage.</small></div>`;
    return;
  }
  const choix=Object.fromEntries(Object.entries(catalogueMachines.routeurs).map(([k,s])=>[k,
    `Cisco ${k} · ${s.ports.length} GE · ${s.emplacements.length} ${s.format}`]));
  zone.innerHTML=menuMateriel('routeur','Modèle de routeur',{'':'Autre modèle · saisie manuelle',...choix},m.reference||'')+
    '<div id="extensions" class="blocMateriel"></div>';
  const menu=zone.querySelector('[name=routeur]');
  function configurer(){
    const ref=menu.value,s=catalogueMachines.routeurs[ref];
    const ext=$('extensions');
    if(!s){ext.innerHTML=libre();return}
    const memo=ref===m.reference?m.modules||{}:{};
    const cartes=Object.fromEntries(Object.entries(s.cartes).map(([k,n])=>[k,k+' · '+n+' port'+(n>1?'s':'')+' série']));
    ext.innerHTML=`<div class="resumeModele"><strong>${s.ports.length} × Gigabit Ethernet</strong>
      <span>${s.ports.map(nomInterface).join(' · ')}</span><small id="nombreSerie"></small></div>
      <div class="grilleModules">${s.emplacements.map(i=>menuMateriel('module_'+i,s.format+' 0/'+i,{'':'Emplacement libre',...cartes},memo[i]||'')).join('')}</div>`;
    function compter(){
      const nb=[...ext.querySelectorAll('select')].reduce((n,x)=>n+(s.cartes[x.value]||0),0);
      $('nombreSerie').textContent=nb?nb+' interface'+(nb>1?'s':'')+' série en plus':'Ajoutez une carte série si elle est installée.';
    }
    ext.onchange=compter;compter();
  }
  menu.onchange=configurer;configurer();
}
function descriptionMachine(e){
  const libelle=e.machine?.role_serveur||e.machine?.reference;
  return libelle?'<small class="typeMachine">'+esc(libelle)+'</small>':'';
}
function informationsMachine(e){
  const m=e.machine;
  if(e.type==='serveur')return [['Rôle principal',m?.role_serveur],['Système',m?.systeme]];
  if(!m?.reference)return [];
  const cartes=Object.entries(m.modules).map(([i,v])=>v+' (0/'+i+')');
  return [['Modules série',cartes.join(' · ')||'Aucun']];
}
