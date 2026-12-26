'use strict';
// Le catalogue reçu de l’API est aussi utilisé pour valider les enregistrements côté serveur.
let catalogueMateriel = {};
const estSwitch = type => ['switch','switch_l3'].includes(type);
const unite = n => Number(n).toLocaleString('fr-FR',{maximumFractionDigits:1});
const normePoe = max => ({0:'Sans PoE',15.4:'PoE',30:'PoE+',60:'PoE++ 60 W',90:'PoE++ 90 W'})[max];
const etatsPort = {libre:'Libre',occupe:'Connecté',desactive:'Hors service'};
const numeros = n => Array.from({length:n},(_,i)=>i+1);
const listeValeurs = valeurs => Object.fromEntries(valeurs.map(v=>[v,v]));
const menuMateriel = (nom,texte,choix,v='') =>
  `<label>${texte}<select name="${nom}">${opts(choix,v)}</select></label>`;
const nombreMateriel = (nom,texte,v,min,max,requis=false) =>
  `<label>${texte}<input name="${nom}" type="number" autocomplete="off" min="${min}" max="${max}" value="${esc(v)}" ${requis?'required':''}></label>`;
function caracteristiques(s) {
  const montants=[...new Set(s.liaisons)].map(l=>`${s.liaisons.filter(x=>x===l).length} × ${l}`);
  const poe=s.poe ? `${s.poe} ports ${normePoe(s.max)} · ${s.budget} W` : 'Sans PoE';
  return `<div class="resumeModele">
    <strong>${s.ports} × RJ45 · ${s.debit}</strong>
    <span>${esc(poe)}</span>
    ${montants.length?`<small>Montée · ${esc(montants.join(' et '))}</small>`:''}
  </div>`;
}
function saisieLibre(e,reference) {
  const s=e.capacites||{};
  const norme=({15.4:'poe',30:'plus',60:'bt60',90:'bt90'})[s.max]||'aucune';
  const medias=['SFP · 1 Gb/s','SFP+ · 10 Gb/s','RJ45 · 1 Gb/s','Combo RJ45 / SFP · 1 Gb/s'];
  return `<div class="pair">${field('marque','Marque',e.marque,60)}${field('modele','Modèle',reference||e.modele,80)}</div>
    <div class="pair">
      ${nombreMateriel('ports','Ports RJ45',s.ports||'',1,96,!!reference)}
      ${menuMateriel('debit','Débit maximal',listeValeurs(['100 Mb/s','1 Gb/s','2,5 Gb/s','10 Gb/s']),s.debit||'1 Gb/s')}
    </div>
    <div class="pair">
      ${nombreMateriel('montants','Liaisons montantes',s.liaisons?.length||0,0,16)}
      ${menuMateriel('media','Connecteur de montée',listeValeurs(medias),s.liaisons?.[0])}
    </div>
    ${menuMateriel('norme','Alimentation électrique',{aucune:'Sans PoE',poe:'PoE · 15,4 W',plus:'PoE+ · 30 W',bt60:'PoE++ · 60 W',bt90:'PoE++ · 90 W'},norme)}
    <div id="poeLibre" class="pair">
      ${nombreMateriel('poe','Ports PoE à partir du n° 1',s.poe||'',1,s.ports||96,true)}
      ${nombreMateriel('budget','Budget PoE total (W)',s.budget||'',1,9000,true)}
    </div>
    <small>${reference?'Référence à vérifier. ':''}Saisissez les valeurs indiquées sur la fiche du fabricant.</small>`;
}
function adapterPoE() {
  const zone=$('poeLibre');
  if(!zone)return;
  const f=zone.closest('form').elements;
  zone.hidden=f.norme.value==='aucune';
  for(const champ of zone.querySelectorAll('input'))champ.disabled=zone.hidden;
  f.poe.max=f.ports.value||96;
  f.ports.required=!zone.hidden||Number(f.montants.value)>0||f.reference.value==='2990';
}
function champsEquipement(e={}) {
  const f=modal.querySelector('form').elements;
  const type=f.type.value;
  const zone=$('identification');
  if(type==='serveur'||type==='routeur')return champsMachine(zone,type,e);
  if(!estSwitch(type)){
    zone.innerHTML=`<div class="pair">${field('marque','Marque',e.marque,60)}${field('modele','Modèle',e.modele)}</div>`;
    return;
  }
  const choix=Object.fromEntries(Object.entries(catalogueMateriel)
    .filter(([,s])=>s.type===type).map(([k,s])=>[k,`${s.fabricant} ${k} · ${s.ports} ports · ${normePoe(s.max)}`]));
  const actuel=e.profil||(!e.id?'':e.modele==='2990'?'2990':'libre');
  zone.innerHTML=`<label>Modèle de commutateur *
    <select name="reference" required>
      <option value="">Choisir une référence</option>${opts(choix,actuel)}
      <optgroup label="Configuration personnalisée">
        ${opts({'2990':'2990 · caractéristiques à préciser',libre:'Autre modèle · saisie manuelle'},actuel||'aucun')}
      </optgroup>
    </select>
  </label><div id="ficheModele" class="blocMateriel"></div>`;
  function choisir(){
    const id=f.reference.value;
    const s=catalogueMateriel[id];
    const precedent=id===actuel?e:{};
    $('ficheModele').innerHTML=`<input type="hidden" name="profil" value="${esc(s?id:'')}">`+
      (s?caracteristiques(s):id?saisieLibre(precedent,id==='2990'?'2990':''):'');
    adapterPoE();
  }
  choisir();
  f.reference.onchange=choisir;
}
function editPanel(e={}) {
  openPanel(e.id?'Modifier la fiche':'Ajouter un équipement',
   `<div class="pair">${field('code','Code d’inventaire',e.code,40,true)}
   ${menuMateriel('type','Type *',types,e.type||'switch')}</div>
   <div class="pair">${field('salle','Salle',e.salle,80,true)}${field('serie','Numéro de série',e.serie)}</div>
   <div class="pair">
     ${field('ip','Adresse IP',e.ip,45,false,'text','192.168.1.10')}
     ${field('masque','Masque de sous-réseau',e.masque,15,false,'text','255.255.255.0 ou /24')}
   </div>
   <div id="identification" class="blocMateriel"></div>
   <small>L’adresse IP et le masque sont facultatifs. Pour IPv6, indiquez un préfixe comme /64.</small>`,'equipements',e.id);
  const f=modal.querySelector('form');
  const ip=f.querySelector('[data-champ="ip"]'),masque=f.querySelector('[data-champ="masque"]');
  function adapterAdresse(){
    masque.placeholder=ip.value.includes(':')?'/64':'255.255.255.0 ou /24';
    ip.required=masque.value.trim()!=='';
  }
  ip.addEventListener('input',adapterAdresse);
  masque.addEventListener('input',adapterAdresse);
  adapterAdresse();
  champsEquipement(e);
  f.elements.type.onchange=()=>champsEquipement(f.elements.type.value===e.type?e:{});
  f.addEventListener('input',ev=>{if(['ports','norme','montants'].includes(ev.target.name))adapterPoE()});
}
function planPorts(e){
  const s=e.capacites;
  const saisies=Object.fromEntries(e.ports.map(p=>[p.position_port,p]));
  function definir(n,montee){
    const id=(montee?'U':'P')+n;
    const max=(!montee && n<=s.poe)?s.max:0;
    return {id,n,montee,max,etat:'libre',puissance:0,destination:'',vlan:'',
      media:montee?s.liaisons[n-1]:'RJ45 · '+s.debit,...saisies[id]};
  }
  return [...numeros(s.ports).map(n=>definir(n,false)),...numeros(s.liaisons.length).map(n=>definir(n,true))];
}
function panneauxPorts(e) {
  if(!estSwitch(e.type))return '';
  if(!e.capacites)return `<section><div class="bar"><h2>Ports du commutateur</h2>${e.archive_le?'':btn('edit:'+e.id,'Choisir un modèle','edit')}</div>
      <p class="pad">Sélectionnez une référence ou indiquez le nombre de ports dans la fiche.</p></section>`;
  const s=e.capacites, ports=planPorts(e);
  const total=ports.reduce((n,p)=>n+Number(p.puissance),0);
  const resumes=Object.entries(etatsPort).map(([k,v])=>{
    const n=ports.filter(p=>p.etat===k).length;
    return `<span class="etatPort ${k}"><i></i>${n} ${v.toLowerCase()}${n>1&&k!=='desactive'?'s':''}</span>`;
  }).join('');
  const dessiner=p=>{
    const titre=[p.id,p.media,etatsPort[p.etat],p.max?normePoe(p.max):'Sans PoE',p.destination,p.vlan?'VLAN '+p.vlan:'',Number(p.puissance)?unite(p.puissance)+' W':''].filter(Boolean).join(' · ');
    return `<button type="button" data-act="port:${p.id}" class="prise ${p.etat} ${p.montee?'montee':''}" aria-label="${esc(titre)}" title="${esc(titre)}">
      <span>${p.montee?p.id:p.n}</span><i></i>${p.max?'<b aria-hidden="true">ϟ</b>':''}<small>${etatsPort[p.etat]}</small></button>`;
  };
  const affectes=ports.filter(p=>p.etat!=='libre');
  return `<section class="panneauPorts">
    <div class="bar"><h2>Ports du commutateur</h2><div class="legendePorts">${resumes}</div></div>
    <div class="interieurPorts">
      <div class="specsPorts"><div><strong>${s.ports} ports RJ45 · ${esc(s.debit)}</strong>
      <small>${s.poe?`${s.poe} ports ${normePoe(s.max)} · ${unite(s.max)} W max. par port`:'Sans alimentation PoE'}</small></div>
      ${s.poe?`<div class="jauge"><strong>${unite(total)} / ${s.budget} W</strong>
      <progress max="${s.budget}" value="${total}" aria-label="Budget PoE attribué"></progress>
      <small>${unite(s.budget-total)} W disponibles</small></div>`:''}</div>
      <div class="chassis">
        <div class="seriePorts">${ports.filter(p=>!p.montee).map(dessiner).join('')}</div>
        ${s.liaisons.length?`<div class="etage"><strong>Liaisons montantes</strong>
        <div class="seriePorts">${ports.filter(p=>p.montee).map(dessiner).join('')}</div>
        <small>${esc([...new Set(s.liaisons)].join(' · '))}</small></div>`:''}
      </div>
      <div class="consigne"><small>${e.archive_le?'Consultation seule':'Cliquez sur un port pour renseigner son affectation.'} Données déclarées manuellement.</small>
      ${s.poe?'<span>ϟ &nbsp;Compatible PoE</span>':''}</div>
    </div>
    ${affectes.length?table(['Port','État','Destination','VLAN','PoE'],affectes.map(p=>`<tr><td>${btn('port:'+p.id,p.id,'','small')}</td><td>${etatsPort[p.etat]}</td><td>${safe(p.destination||'—')}</td><td>${p.vlan||'—'}</td><td>${p.max?unite(p.puissance)+' W':'—'}</td></tr>`).join('')):''}
  </section>`;
}
function editerPort(id) {
  const ports=planPorts(extra),p=ports.find(p=>p.id===id);
  if(!p)return;
  const alloue=ports.reduce((n,x)=>n+(x===p?0:Number(x.puissance)),0);
  const limite=Math.max(0,Math.min(p.max,Math.round((extra.capacites.budget-alloue)*10)/10));
  openPanel('Port '+id,`<div class="resumeModele"><strong>${esc(p.media)}</strong><span>${p.max?normePoe(p.max)+' · '+unite(p.max)+' W max.':'Sans PoE'}</span></div>
    ${p.relie?'<small>Port relié. Déconnectez la liaison depuis la fiche pour libérer ce port.</small>':''}
    ${p.etat==='libre'&&!extra.archive_le?btn('relierPort:'+id,'Relier à une machine','liaisons'):''}
    ${menuMateriel('etat','État du port',etatsPort,p.etat)}
    <div id="attribution" class="blocMateriel">
      ${field('destination','Équipement ou prise raccordée',p.destination,90)}
      ${nombreMateriel('vlan','VLAN',p.vlan||'',1,4094)}
      ${p.max?`<label>Puissance PoE attribuée (W)<input name="puissance" type="number" autocomplete="off" min="0" max="${limite}" step="0.1" value="${Number(p.puissance)}"><small>Jusqu’à ${unite(limite)} W sur ce port, selon le budget restant.</small></label>`:''}
    </div><small id="portLibre">L’enregistrement d’un port libre efface son affectation.</small>`,'port',id);
  const f=modal.querySelector('form'),champs=f.elements;
  const etat=f.querySelector('select[name=etat]');
  const maj=()=>{
    const libre=!p.relie && etat.value==='libre';
    $('attribution').hidden=libre;
    $('portLibre').hidden=!libre;
    const destination=f.querySelector('[data-champ="destination"]');
    destination.disabled=libre||extra.archive_le!=null||!!p.relie;
    if(p.relie){
      etat.disabled=true;
      etat.removeAttribute('name');
      if(!f.querySelector('input[name=etat]'))f.insertAdjacentHTML('beforeend','<input type="hidden" name="etat" value="occupe">');
    }
    for(const n of ['vlan','puissance']) if(champs[n]){
      champs[n].disabled=libre||extra.archive_le!=null||(n==='puissance'&&etat.value!=='occupe');
    }
    if(champs.puissance)champs.puissance.closest('label').hidden=etat.value!=='occupe';
  };
  etat.onchange=maj;maj();
  if(extra.archive_le){etat.disabled=true;f.querySelector('.primary').remove();$('portLibre').hidden=true}
}
