'use strict';
const $=id=>document.getElementById(id), app=$('app'), modal=$('panel');
const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const safe=v=>`<bdi>${esc(v)}</bdi>`, code=v=>`<bdi class="code" dir="ltr">${esc(v)}</bdi>`;
const paths={
rapport:'M14 2H5a1 1 0 0 0-1 1v18a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V8zM14 2v6h6M12 11v7m-3-3 3 3 3-3',
paquets:'M2 6h13m-3-3 3 3-3 3M22 18H9m3 3-3-3 3-3M2 11h5v7H2zM17 6h5v7h-5z',
liaisons:'M3 3h6v6H3zM15 15h6v6h-6zM6 9v6q0 3 3 3h6M18 15V9q0-3-3-3H9',
calcul:'M5 2h14q1 0 1 1v18q0 1-1 1H5q-1 0-1-1V3q0-1 1-1ZM8 6h8v3H8zM8 13h.2m3.8 0h.2m3.8 0h.2M8 17h.2m3.8 0h.2m3.8 0h.2',
cli:'M3 4h18v16H3zM7 9l3 3-3 3m6 0h4',
alerte:'M12 3L2 21h20L12 3zM12 9v5m0 3v.2',
supprimer:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
pc:'M2 4h20v13H2zM12 17v4m-5 0h10',
serveur:'M3 3h18v7H3zM3 14h18v7H3zM6 6.5h.1M6 17.5h.1',
copier:'M8 8h13v13H8zM16 5V3H3v13h2',
oeil:'M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
masque:'M3 3l18 18M9 5.5A9 9 0 0 1 12 5c6.3 0 10 7 10 7a21 21 0 0 1-3 4m-3 2a9 9 0 0 1-4 1C5.7 19 2 12 2 12a19 19 0 0 1 4-5M9 9a4 4 0 0 0 6 6',
home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
rack:'M3 4h18v6H3zM3 14h18v6H3zM6 7h1m3 0h1m-5 10h1m3 0h1',
bell:'M4 18h16l-2-4V9a6 6 0 0 0-12 0v5zM10 21h4M12 2v1',
tool:'M13 7a5 5 0 0 1 6-5l-3 4 2 2 4-3a6 6 0 0 1-7.7 7.5L6 21a2.2 2.2 0 0 1-3-3l8.5-8.3A5 5 0 0 1 13 7Z',
people:'M3 20v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2M13 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M17 4a3 3 0 0 1 0 6m1 4a4 4 0 0 1 3 4v2',
pulse:'M2 12h5l3-8 4 16 3-8h5',plus:'M12 5v14M5 12h14',close:'M6 6l12 12M6 18 18 6',
out:'M10 3H4v18h6M10 12h12m-5-5 5 5-5 5',right:'M9 6l6 6-6 6',arrow:'M4 12h16m-6-6 6 6-6 6',
clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l4 2',menu:'M3 6h18M3 12h18M3 18h18',
search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',lab:'M8 3h8m-6 0v7L4 20h16l-6-10V3M8 14h8',
edit:'M14 5l5 5M4 20l5-1L21 7l-4-4L5 15z',wifi:'M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0M12 20h.1',
route:'M3 14h18v6H3zM6 14V4m12 10V4M6 17h1m3 0h1',archive:'M3 4h18v4H3zM5 8v12h14V8m-9 4h4',
check:'M5 12l4 4L20 5',pause:'M8 5v14m8-14v14',play:'M6 4l13 8-13 8z',back:'M20 12H4m6-6-6 6 6 6',
refresh:'M20 5v6h-6M4 19v-6h6M20 11a8 8 0 0 0-15-3m-1 5a8 8 0 0 0 15 3'};
const icon=n=>`<svg class="ico ${n}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n]}"/></svg>`;
const btn=(action,label,ico='',kind='')=>`<button type="button" class="btn ${kind}" data-act="${action}" aria-label="${esc(label)}">${ico?icon(ico):''}${kind.includes('square')?'':label}</button>`;
const brand=`<div class="brand" dir="ltr"><img src="/logo_parcnet.svg" alt="">ParcNet</div>`;
const pages={
  home:'Tableau de bord',
  rack:'Équipements',
  liaisons:'Liaisons',
  paquets:'Paquets et ARP',
  bell:'Incidents',
  tool:'Interventions',
  people:'Utilisateurs',
  lab:'Laboratoire',
  calcul:'Calcul IP et VLSM',
  cli:'Assistant CLI'
};
const statuses={
  disponible:'Disponible',
  indisponible:'Indisponible',
  non_suivi:'Non surveillé',
  inconnu:'État inconnu',
  a_verifier:'À vérifier',
  archive:'Archivé',
  open:'Ouvert',
  closed:'Résolu',
  active:'Actif',
  inactive:'Désactivé'
};
const types={
  switch:'Commutateur L2',
  switch_l3:'Commutateur L3',
  routeur:'Routeur',
  wifi:'Point d’accès',
  'pare-feu':'Pare-feu',
  pc:'PC',serveur:'Serveur',imprimante:'Imprimante',
  autre:'Autre'
};
const roles={
  admin:'Administrateur',
  technicien:'Technicien'
};
const messages={
  type_dhcp:'Retirez les pools DHCP de cette fiche avant de choisir un type incompatible.',
  nom_dhcp:'Utilisez un nom de pool simple commençant par une lettre.',
  adresse_dhcp:'Vérifiez les adresses IPv4 du pool.',
  bail_dhcp:'Choisissez un bail de 1 à 365 jours.',
  plage_dhcp:'La plage et la passerelle doivent appartenir au même réseau et utiliser des adresses d’hôte.',
  reserve_dhcp:'Réservez les adresses de la passerelle et des serveurs DNS en dehors des plages distribuées.',
  doublon_dhcp:'Ce nom de pool existe déjà dans ce plan. Modifiez le pool existant ou choisissez un autre nom.',
  conflit_dhcp:'Ce réseau recouvre un autre pool du même plan. Utilisez un autre sous-réseau.',
  revision_dhcp:'Le plan a changé dans une autre fenêtre. Rechargez la liste avec le bouton DHCP avant de recommencer.',
  materiel_dhcp:'Choisissez la saisie manuelle, un routeur ou un commutateur L3.',

  indisponible:'Interface hors service. Rétablissez-la depuis la fiche avant de la relier.',
  retablir_interface:'Rétablissez les interfaces hors service avant de les retirer.',
  limite_interfaces:'Cette fiche contient déjà 128 interfaces hors service.',
  module:'Vérifiez le modèle du routeur, le module et son emplacement.',
  support:'Une liaison série exige une interface série sur les deux routeurs.',
  interface_utilisee:'Déconnectez l’interface concernée avant de la retirer ou de changer sa carte.',
  serveur_invalide:'Choisissez un rôle de serveur dans la liste.',
  ip_dupliquee:'Cette adresse IP est déjà utilisée par un autre équipement actif de votre parc.',
  serie_dupliquee:'Ce numéro de série est déjà attribué dans votre parc.',
  interface:'Indiquez une interface valide, par exemple Gi0/1 ou Eth0.',
  extremites:'Sélectionnez deux machines différentes.',
  occupe:'Port indisponible. Déconnectez la liaison ou choisissez une autre interface.',
  deconnecter:'Déconnectez les liaisons de cette machine avant de poursuivre.',
  confirmer_code:'Recopiez le code exact de la machine à supprimer.',
  profil:'Choisissez un modèle compatible avec la couche sélectionnée.',
  ports:'Vérifiez le nombre de ports, le VLAN et les caractéristiques du modèle.',
  puissance:'Ce port ne permet pas la puissance PoE demandée.',
  budget:'La somme des puissances dépasse le budget PoE de ce modèle.',
  incompatible:'Libérez les ports incompatibles avant de changer de modèle ou de type.',
  laboratoire:'Un laboratoire existe déjà dans votre parc.',
  invalid:'Vérifiez les champs du formulaire.',
  duplicate:'Ce code ou cette adresse électronique existe déjà.',
  open:'Attendez la clôture de l’incident avant d’archiver.',
  login:'Identifiants incorrects ou compte désactivé.',
  session:'Reconnectez-vous.',
  ip:'Adresse IP invalide.',
  ip_requise:'Saisissez une adresse IP ou laissez le masque vide.',
  masque:'Masque IPv4 invalide. Utilisez un masque continu comme 255.255.255.0 ou un préfixe de /0 à /32.',
  prefixe:'Pour une adresse IPv6, indiquez un préfixe de /0 à /128, par exemple /64.',
  password:'Utilisez au moins 10 caractères, dans la limite de 72 octets.',
  email:'Utilisez une adresse électronique personnelle valide.',
  emailPris:'Cette adresse est déjà utilisée. Connectez-vous ou utilisez une autre adresse.',
  confirmation:'Les deux mots de passe ne correspondent pas.',
  denied:'Accès refusé.',
  archived:'Cet équipement est archivé ou introuvable.',
  code:'Utilisez des lettres latines, des chiffres, des tirets, des points ou des traits de soulignement.',
  server:'Connexion au serveur interrompue. Vérifiez ParcNet.',
  csrf:'Actualisez cette page puis réessayez.',
  missing:'Élément introuvable.'
};
const status=k=>`<span class="status ${k}"><i></i>${statuses[k]}</span>`;
const opts=(data,current='')=>Object.entries(data).map(([v,s])=>`<option value="${esc(v)}" ${v==current?'selected':''}>${esc(s)}</option>`).join('');
const date=v=>new Date(v.replace(' ','T')+'Z');
const time=(v,full=false)=>v?`<bdi dir="ltr">${date(v).toLocaleString('fr-FR',{...(full?{day:'2-digit',month:'2-digit',year:'numeric'}:{}),hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})}</bdi>`:'—';
const duration=s=>`<bdi dir="ltr">${Math.floor(s/3600)?Math.floor(s/3600)+' h ':''}${Math.floor(s/60)%60?Math.floor(s/60)%60+' min ':''}${s%60} s</bdi>`;
let me,csrf,dash,extra,screen,detailId,refreshing=false,epoch=0,toastTimer;
let filter={q:'',type:'',archive:false,open:false};
const admin=()=>me?.role==='admin', fleet=()=>dash.equipements, focusDevice=()=>fleet().find(e=>e.sonde&&!e.archive_le);
function toast(msg){clearTimeout(toastTimer);$('toast').textContent=msg;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,4000)}
async function api(path,method='GET',body){
  let res,data;
  try {
    res=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json','X-CSRF-Token':csrf||'',...(me?{'X-ParcNet-Compte':String(me.id)}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(8000)});
    data=await res.json();
    if(res.ok && method==='GET' && res.headers.has('X-CSRF-Token'))csrf=res.headers.get('X-CSRF-Token');
  } catch {throw new Error(messages.server)}
  if(!res.ok){if(data.error==='session') quitterEspace();
    if(path==='inscription'&&data.error==='duplicate') throw new Error(messages.emailPris);
    throw new Error(messages[data.error]||messages.server)}
  return data;
}
// La création de compte est accessible directement depuis la page de connexion.
let premierCompte = false;
function login(){
  const inscription = location.hash === '#inscription';
  const titre = inscription ? 'Créer un compte' : 'Connexion';
  const description = !inscription ? 'Accédez à votre espace de gestion.'
    : premierCompte ? 'Le premier compte sera administrateur du parc.'
    : 'Créez votre espace technicien.';
  const champMotDePasse = (nom, libelle) => `
    <label for="secret-${nom}">${libelle}</label>
      <span class="secret">
        <input id="secret-${nom}" name="${nom}" type="password" required
          autocomplete="${inscription ? 'new-password' : 'current-password'}"
          ${inscription ? 'minlength="10" maxlength="72"' : ''}>
        <button type="button" data-act="visibilite" aria-label="Afficher le mot de passe"
          aria-pressed="false" title="Afficher le mot de passe">${icon('oeil')}</button>
      </span>`;
  document.title = titre + ' · ParcNet';
  app.innerHTML = `
    <div class="login">
      <div class="cover">
        ${brand}
        <div>
          <p class="eyebrow">Administration du parc</p>
          <h1>Gestion et suivi des<br>équipements réseau</h1>
          <img class="switch" src="/commutateur.svg" alt="">
        </div>
        <p class="subline">${icon('lab')}Supervision locale du service HTTP</p>
      </div>
      <main class="signin">
        <div class="loginTop">${brand}</div>
        <form id="${inscription ? 'inscription' : 'login'}">
          <h1>${titre}</h1>
          <p>${description}</p>
          ${inscription ? '<label>Nom complet<input name="nom" autocomplete="name" maxlength="90" required></label>' : ''}
          <label>Adresse électronique
            <input name="email" type="email" autocomplete="username" maxlength="160" autocapitalize="none" required>
          </label>
          ${champMotDePasse('password',inscription ? 'Mot de passe <small>10 caractères minimum</small>' : 'Mot de passe')}
          ${inscription ? champMotDePasse('confirmation','Confirmer le mot de passe') : ''}
          <label class="memoire"><input type="checkbox" name="rester_connecte">Rester connecté pendant 30 jours</label>
          <small class="error" role="alert"></small>
          <button class="btn primary">${inscription ? 'Créer mon compte' : 'Se connecter'}${icon('arrow')}</button>
          ${inscription
            ? '<a class="retourConnexion link" href="#connexion">Retour à la connexion</a>'
            : '<a class="btn nouvelleInscription" href="#inscription">Créer un compte</a>'}
        </form>
      </main>
    </div>`;
}
function shell(){
  app.innerHTML=`<div class="layout"><div data-act="menu" class="shade"></div><aside>${brand}
  <nav aria-label="Navigation principale">${Object.entries(pages).filter(([k])=>k!=='people'||admin()).map(([k,s])=>`<a href="#${k}" data-page="${k}">${icon(k)}${s}${k==='bell'?'<b id="count"></b>':''}</a>`).join('')}</nav>
  <div class="user"><span class="avatar">${esc(me.nom.slice(0,1).toUpperCase())}</span><div><strong>${safe(me.nom)}</strong><small>${roles[me.role]}</small></div>${btn('logout','Déconnexion','out','square quiet')}</div></aside>
  <main class="main"><header>${btn('menu','Menu','menu','square quiet menu')}<span class="crumb">ParcNet${icon('right')}<strong id="section"></strong></span><div class="toolbar"><span id="sync"></span></div></header><div id="view" tabindex="-1"></div></main></div>`;
}
const linkTo=(k,label)=>`<a class="link" href="#${k}">${label}${icon('arrow')}</a>`;
const empty=(msg,ic='rack')=>`<div class="empty">${icon(ic)}<span>${msg}</span></div>`;
const addButton=()=>btn('add','Ajouter un équipement','plus','primary');
const actButton=(id='')=>btn('action:'+id,'Nouvelle intervention','plus','primary');
const title=(s,buttons='',lead='')=>`<div class="title"><div>${lead}<h1>${s}</h1></div><div class="buttons">${buttons}</div></div>`;
function table(headers,body){
  return `<div class="scroll"><table><thead><tr>${headers.map(s=>`<th>${s}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
}
const devName=e=>`<a class="device" href="#device/${e.id}"><span>${icon(({wifi:'wifi',routeur:'route',pc:'pc',serveur:'serveur'})[e.type]||'rack')}</span>${code(e.code)}</a>`;
// Inventaire et historique des équipements
function devices(list){
  if(!list.length)return empty('Aucun équipement trouvé.');
  return table(['Équipement','Type','Salle','Adresse IP','Suivi',''],list.map(e=>`<tr class="click" data-act="device:${e.id}"><td>${devName(e)}</td><td>${types[e.type]}${descriptionMachine(e)}</td><td>${safe(e.salle)}</td><td>${code(e.ip||'—')}${conflitsFiche(e)?'<small class="doublon">'+conflitsFiche(e)+'</small>':''}</td><td>${status(e.etat)}</td><td><div class="ligneActions">${btn('supprimer:'+e.id,'Supprimer '+e.code,'supprimer','quiet square retirer')}${icon('right')}</div></td></tr>`).join(''));
}
function incidentTable(list){
 if(!list.length)return empty('Aucun incident à afficher.','check');
 return table(['Équipement','Début','Fin','Durée','État'],list.map(e=>{
    let s=Math.max(0,Math.floor((e.resolu_le?date(e.resolu_le).getTime()/1000:dash.serveur)-date(e.ouvert_le)/1000));
    return `<tr><td><a href="#device/${e.equipement_id}">${code(e.code)}</a></td><td>${time(e.ouvert_le,true)}</td><td>${time(e.resolu_le,true)}</td><td>${duration(s)}</td><td>${status(e.resolu_le?'closed':'open')}</td></tr>`;
 }).join(''));
}
function historiqueInterventions(list){
 return list.length?list.map(a=>`<article><div><a href="#device/${a.equipement_id}">${code(a.code)}</a> · ${safe(a.auteur)}<small>${time(a.effectuee_le,true)}</small></div><p>${safe(a.diagnostic)}</p><div class="solution">${icon('tool')} ${safe(a.action_realisee)}</div></article>`).join(''):empty('Aucune intervention enregistrée.','tool');
}
function focusCard(e){
 if(!e){
   const archive=fleet().find(d=>d.sonde&&d.archive_le);
   if(archive)return `<section class="labVide"><h2>Laboratoire archivé</h2><p>Restaurez le commutateur pour reprendre les contrôles.</p>${linkTo('device/'+archive.id,'Ouvrir la fiche archivée')}</section>`;
   if(screen==='lab')return `<section class="labVide"><h2>Votre laboratoire personnel</h2><p>Ajoutez un commutateur de démonstration à votre parc pour tester les incidents. La simulation utilise un service HTTP local et concerne uniquement votre espace.</p>${btn('creerLab','Créer mon laboratoire','lab','primary')}</section>`;
   if(fleet().length)return '';
   return `<div class="depart"><div><h2>Votre parc est prêt</h2><p>Ajoutez votre premier équipement pour renseigner ses caractéristiques et organiser ses ports.</p>${linkTo('lab','Découvrir le laboratoire')}</div><img src="/commutateur.svg" alt=""></div>`;
 }
 const last=e.controles[0];
 return `<div class="monitor"><div class="monitorText"><div class="subline"><i></i>Service local de test</div>
 <div class="focusName"><a href="#device/${e.id}">${code(e.code)}</a>${status(e.etat)}</div>
 <div class="facts"><span>Dernier contrôle<strong>${time(last?.verifie_le)}</strong></span><span>Temps de réponse<strong dir="ltr">${last?.resultat?last.duree_ms+' ms':'—'}</strong></span></div>
 ${linkTo('device/'+e.id,'Voir la fiche')}</div><img class="switch" src="/commutateur.svg" alt=""></div>`;
}
function checks(e){
 if (!e) return '';
 const rows=[...e.controles].reverse(),first=rows[0],last=rows.at(-1);
 const reussites=rows.filter(r=>r.resultat).length, echecs=rows.length-reussites;
 return `<section class="checks"><div class="row"><strong>Historique des contrôles</strong><small>Toutes les 10 secondes</small></div>
 <div class="bars" dir="ltr">${'<i></i>'.repeat(30-rows.length)}${rows.map(r=>`<i class="${r.resultat?'ok':'bad'}" title="${date(r.verifie_le).toLocaleTimeString('fr-FR')} · ${r.resultat?'HTTP 200':'Échec'}"></i>`).join('')}</div>
 <div class="row legend"><span>${time(first?.verifie_le)} – ${time(last?.verifie_le)}</span><span>${reussites} réussite${reussites>1?'s':''} · ${echecs} échec${echecs>1?'s':''}</span></div></section>`;
}
const boutonRapport=()=>btn('rapport','Rapport PDF','rapport');
let exportEnCours=false;
async function exporterRapport(){
  if(exportEnCours)return;
  exportEnCours=true;
  const compte=me.id;
  try{
    const res=await fetch('/api/rapport-reseau.pdf',{headers:{'X-ParcNet-Compte':String(compte)},cache:'no-store'});
    if(!res.ok||res.headers.get('Content-Type')!=='application/pdf'){
      if(res.status===401&&me?.id===compte)quitterEspace();
      throw Error('Rapport indisponible. Vérifiez votre session et réessayez.');
    }
    const blob=await res.blob();
    if(me?.id!==compte)return;
    const fichier=res.headers.get('Content-Disposition')?.match(/ParcNet_Rapport_reseau_[0-9_-]+\.pdf/);
    const lien=document.createElement('a');
    lien.href=URL.createObjectURL(blob);
    lien.download=fichier?.[0]||'ParcNet_Rapport_reseau.pdf';
    document.body.append(lien);lien.click();lien.remove();
    setTimeout(()=>URL.revokeObjectURL(lien.href),30000);
    toast('Rapport PDF généré. Téléchargement lancé.');
  }catch(e){
    if(me?.id===compte)toast('Impossible de générer le rapport. Vérifiez la connexion à ParcNet.');
  }finally{exportEnCours=false}
}
function home(){
 const e=focusDevice();
 return title(pages.home,boutonRapport()+addButton())+`<div class="stats">${[['rack','Équipements en service',dash.equipements_non_archives],['lab','Services surveillés',dash.services_surveilles],['bell','Incidents ouverts',dash.incidents_ouverts]].map(([k,s,n])=>`<a href="#${k}" class="stat ${k==='bell'&&n?'warning':''}"><span>${icon(k)}</span><div>${s}<b>${n}</b></div>${icon('right')}</a>`).join('')}</div>
 ${signalerDoublons()}${focusCard(e)}${checks(e)}
 <section><div class="bar"><h2>Parc réseau</h2>${linkTo('rack','Tout voir')}</div>${devices(fleet().filter(e=>!e.archive_le).slice(0,5))}</section>`;
}
function filtered(){
 const q=filter.q.trim().toLowerCase();
 return fleet().filter(e=>!!e.archive_le===filter.archive&&(!filter.type||e.type===filter.type)&&[e.code,e.salle,e.marque,e.ip,e.masque,e.serie,e.modele,e.machine?.role_serveur,e.machine?.systeme,...Object.values(e.machine?.modules||{})].some(x=>String(x||'').toLowerCase().includes(q)));
}
function render(){
 const view=$('view');
 const section=screen==='device'?'rack':screen;
 $('section').textContent=pages[section];
 document.title=pages[section]+' · ParcNet';
 $('count').textContent=dash.incidents_ouverts||'';
 document.querySelectorAll('[data-page]').forEach(el=>el.classList.toggle('on',el.dataset.page===section));
 if(screen==='paquets')afficherPaquets(view);
 if(screen==='liaisons')view.innerHTML=panneauLiaisons();
 if(screen==='calcul' && !$('outilIP'))afficherCalculateur(view);
 if(screen==='cli' && !$('outilCLI'))afficherCommandes(view);
 if(screen==='home')view.innerHTML=home();
 if(screen==='rack'){
   if(view.querySelector('#inventory')){$('inventory').innerHTML=devices(filtered());return}
   view.innerHTML=title(pages.rack,boutonRapport()+btn('ajouterServeur','Ajouter un serveur','serveur')+addButton())+`<section><div class="filters"><label class="find">${icon('search')}<input id="search" autocomplete="off" type="search" aria-label="Rechercher" placeholder="Code, salle, adresse IP ou modèle" value="${esc(filter.q)}"></label><select aria-label="Type" id="type">${opts({'':'Tous les types',...types},filter.type)}</select><select id="archive" aria-label="Archives">${opts({'0':'En service','1':'Archives'},Number(filter.archive))}</select></div><div id="inventory">${devices(filtered())}</div></section>`;
 }
 if(screen==='device'){
    const e=extra, change=btn('supprimer:'+e.id,'Supprimer','supprimer','danger')+btn('archive:'+e.id,e.archive_le?'Restaurer':'Archiver','archive')+(e.archive_le?'':btn('edit:'+e.id,'Modifier','edit'));
    view.innerHTML=title(code(e.code),change+(!e.archive_le?actButton(e.id):''),`<a class="link backLink" href="#rack">${icon('back')}${pages.rack}</a>`)
    +signalerDoublons(e.id)+`<section class="details"><div class="bar"><h2>${types[e.type]}</h2>${status(e.etat)}</div><dl>${[['Salle',e.salle],['Adresse IP',e.ip],[e.ip?.includes(':')?'Préfixe IPv6':'Masque de sous-réseau',e.masque],...informationsMachine(e),['Marque',e.marque],['Modèle',e.modele],['Numéro de série',e.serie],['Source',e.sonde?'Service local':'Inventaire seul']].map(([x,y])=>`<div><dt>${x}</dt><dd>${safe(y||'—')}</dd></div>`).join('')}</dl></section>
    ${raccourcisProtocoles(e)}
    ${panneauInterfaces(e)}
    ${e.archive_le?'':panneauLiaisons(e)}
    ${panneauxPorts(e)}
    ${e.sonde&&!e.archive_le?checks(e):''}
    <section><div class="bar"><h2>${pages.bell}</h2></div>${incidentTable(e.incidents)}</section>
    <section><div class="bar"><h2>${pages.tool}</h2></div>${historiqueInterventions(e.interventions)}</section>`;
 }
 if(screen==='bell')view.innerHTML=title(pages.bell,btn('toggle',filter.open?'Tous les incidents':'Ouverts uniquement','bell'))+`<section>${incidentTable(extra.filter(e=>!filter.open||!e.resolu_le))}</section>`;
 if(screen==='tool')view.innerHTML=title(pages.tool,actButton())+`<section>${historiqueInterventions(extra)}</section>`;
 if(screen==='people')view.innerHTML=title(pages.people,btn('user','Ajouter un compte','plus','primary'))+`<section>${table(['Nom','Adresse électronique','Rôle','État',''],extra.map(u=>`<tr><td>${safe(u.nom)}</td><td>${safe(u.email)}</td><td>${roles[u.role]}</td><td>${status(u.actif?'active':'inactive')}</td><td>${me.id===u.id?'Vous':btn('access:'+u.id,u.actif?'Désactiver':'Activer','','small')}</td></tr>`).join(''))}</section>`;
 if(screen==='lab'){
    const e=focusDevice();
    if(!e){view.innerHTML=title(pages.lab)+focusCard(e);return}
    view.innerHTML=title(pages.lab)+focusCard(e)+`<section class="lab"><div class="bar"><h2>Simuler une interruption</h2>
    ${e?btn('pause',dash.pause?'Rétablir le service':'Simuler une panne',dash.pause?'play':'pause',dash.pause?'primary':'danger'):''}</div>
    <div class="pad"><p>La sonde vérifie la disponibilité du service HTTP local associé à la fiche du commutateur. Les adresses IP de l’inventaire servent uniquement à identifier les équipements.</p>
    <p>${code('127.0.0.1:8081/health')} · ${dash.pause?'Panne simulée':'Service activé'}</p>
    <ol><li>Simulez une panne dans votre laboratoire. Le premier échec déclenche l’état « À vérifier ».</li>
    <li>Deux échecs consécutifs ouvrent un seul incident. La sonde effectue un contrôle toutes les 10 secondes.</li>
    <li>Rétablissez le service. La prochaine réponse HTTP 200 clôt l’incident. Notez votre intervention dans la fiche.</li></ol>
    <p>Pendant la simulation, le service renvoie HTTP 503 à votre sonde. Les autres comptes ne sont pas affectés.</p>
    ${linkTo('bell','Consulter les incidents')}</div></section>`+checks(e)+
    `<section><div class="bar"><h2>Journal des contrôles</h2><a class="link" target="_blank" rel="noopener" href="/api/tableau-de-bord">Données JSON ${icon('arrow')}</a></div>${e?.controles.length?table(['Horodatage','Résultat','Durée'],e.controles.map(r=>`<tr><td>${time(r.verifie_le,true)}</td><td>${r.resultat?'HTTP 200':'Échec'}</td><td>${code(r.duree_ms+' ms')}</td></tr>`).join('')):empty('En attente de mesure')}</section>`;
 }
}
// Une réponse ancienne ne doit pas remplacer la page courante.
async function reload(force=false){
 if(!me||(!force&&(refreshing||modal.open||document.hidden)))return;
 const seq=++epoch;
 refreshing=true;
 const path={device:'equipements/'+detailId,tool:'interventions',bell:'incidents',people:'utilisateurs'}[screen];
 try{
   const [d,x]=await Promise.all([api('tableau-de-bord'),path?api(path):null]);
   if(seq!==epoch||!me)return;
   dash=d;extra=x;
   $('sync').innerHTML=`<i></i>Actualisé à ${time(new Date(d.serveur*1000).toISOString().slice(0,19))}`;
   const offsets=[...document.querySelectorAll('#view .scroll')].map(a=>a.scrollLeft);
   const active=document.activeElement?.dataset?.act;
   render();
   if(!force){
     document.querySelectorAll('#view .scroll').forEach((el,i)=>el.scrollLeft=offsets[i]||0);
     if(active)document.querySelector('#view [data-act="'+active+'"]')?.focus({preventScroll:true});
   }
 }catch(e){
   if(seq!==epoch||!me)return;
   $('sync').textContent='Hors connexion';
   if(force)$('view').innerHTML=empty(esc(e.message),'bell')+btn('retry','Réessayer','refresh');
 }finally{if(seq===epoch)refreshing=false}
}
function navigate(){
 if(!me){if(csrf) login();return}
 closePanel();
 arreterLecture();
 [screen,detailId]=location.hash.slice(1).split('/');
 if(!(Object.hasOwn(pages,screen)||(screen==='device'&&/^\d+$/.test(detailId)))||(screen==='people'&&!admin()))screen='home';
 app.classList.remove('menuOpen');
 $('view').innerHTML='<div class="loading">ParcNet</div>';window.scrollTo(0,0);
 reload(true);
}
// Formulaires de gestion du parc et des comptes
// Les noms de saisie restent propres à chaque ouverture. Seule la clé métier est envoyée à l’API.
function saisiePrivee(cle){
 return `data-champ="${cle}" name="pn_${crypto.randomUUID()}" autocomplete="off" autocorrect="off" spellcheck="false"`;
}
function donneesFormulaire(form){
 const valeurs=new FormData(form);
 for(const champ of form.querySelectorAll('[data-champ]')){
   if(!valeurs.has(champ.name)) continue;
   valeurs.set(champ.dataset.champ,valeurs.get(champ.name));
   valeurs.delete(champ.name);
 }
 return Object.fromEntries(valeurs);
}
function field(k,s,v='',limit=80,required=false,kind='text',exemple=''){
 const attributs=kind==='password'?'name="password" minlength="10" autocomplete="new-password"':saisiePrivee(k);
 return `<label>${s}${required?' *':''}<input ${attributs} type="${kind}" ${required?'required':''} value="${esc(v)}" maxlength="${limit}" placeholder="${esc(exemple)}" ${['code','ip','masque','email'].includes(k)?'dir="ltr"':'dir="auto"'}></label>`;
}
function openPanel(title,content,action,id='',confirmText='Enregistrer'){
 modal.innerHTML=`<form autocomplete="off" data-job="${action}" data-id="${id}"><div class="bar"><h2>${title}</h2>${btn('close','Fermer','close','quiet square')}</div><div class="fields">${content}<small role="alert" class="error"></small></div><div class="footer">${btn('close','Annuler')}<button class="btn primary">${confirmText}</button></div></form>`;
 modal.showModal();modal.querySelector('input,textarea,select')?.focus();
}
function closePanel(){
 if(modal.open)modal.close();
 modal.replaceChildren();
}
modal.addEventListener('close',()=>{if(!modal.open)modal.replaceChildren()});
// Si un autre onglet change de compte, vider également les champs d’une fiche en cours.
const canalSession=typeof BroadcastChannel==='function'?new BroadcastChannel('parcnet-session'):null;
function quitterEspace(){
 arreterLecture();
 me=null;epoch++;
 closePanel();
 app.replaceChildren();
 location.replace(location.pathname);
}
if(canalSession)canalSession.onmessage=()=>quitterEspace();
function actionPanel(id){
 const items=Object.fromEntries(fleet().filter(e=>!e.archive_le).map(e=>[e.id,e.code]));
 if(!Object.keys(items).length)return toast('Ajoutez un équipement actif.');
 openPanel('Nouvelle intervention',`<label>Équipement<select name="equipement_id" required>${opts(items,id)}</select></label>
 <label>Diagnostic<textarea ${saisiePrivee('diagnostic')} required maxlength="500"></textarea></label>
 <label>Action réalisée<textarea ${saisiePrivee('action_realisee')} required maxlength="500"></textarea></label>
 <small>Auteur · ${safe(me.nom)}</small>`,'interventions');
}
document.addEventListener('click',async ev=>{
 const el=ev.target.closest('[data-act]');
 if(!el||el.disabled)return;
 const [action,id]=el.dataset.act.split(':');
 if(action==='visibilite'){
   const champ=el.previousElementSibling;
   const afficher=champ.type==='password';
   champ.type=afficher?'text':'password';
   el.innerHTML=icon(afficher?'masque':'oeil');
   el.title=afficher?'Masquer le mot de passe':'Afficher le mot de passe';
   el.setAttribute('aria-label',el.title);
   el.setAttribute('aria-pressed',String(afficher));
   return;
 }
 if(action==='menu'){app.classList.toggle('menuOpen');return}
 if(action==='close')return closePanel();
 if(action==='device'){location.hash='device/'+id;return}
 if(action==='retry')return reload(true);
 if(action==='toggle'){filter.open=!filter.open;return render()}
 if(action==='etatInterface')return ouvrirEtatInterface(extra,decodeURIComponent(id||''));
 if(action==='relier')return ouvrirLiaison(id);
 if(action==='relierPort')return ouvrirLiaison(extra.id,decodeURIComponent(id));
 if(action==='separer')return demanderDeconnexion(id);
 if(action==='supprimer')return demanderSuppression(id);
 if(action==='ajouterServeur')return editPanel({type:'serveur'});
 if(action==='add')return editPanel();
 if(action==='edit')return editPanel(extra);
 if(action==='port')return editerPort(id);
 if(action==='action')return actionPanel(id);
 if(action==='archive'){
    const label=extra.archive_le?'Restaurer':'Archiver';
    return openPanel(label,`<p>${code(extra.code)} · L’historique sera conservé.</p>`,'archive',id,label);
 }
 if(action==='user')return openPanel('Ajouter un compte',field('nom','Nom','',90,true)+field('email','Adresse électronique','',160,true,'email')+
 `<label>Rôle<select name="role">${opts(roles,'technicien')}</select></label>`+field('password','Mot de passe (10 caractères min.)','',72,true,'password'),'utilisateurs');
 if(action==='access'){
   const u=extra.find(x=>x.id==id),label=u.actif?'Désactiver':'Activer';
   return openPanel(label,`<p>${safe(u.nom)} · ${safe(u.email)}</p>`,'access',id,label);
 }
 el.disabled=true;
 try{
    if(action==='rapport'){await exporterRapport();return}
    if(action==='logout'){
      await api('logout','POST',{});
      canalSession?.postMessage('deconnexion');
      quitterEspace();return;
    }
    if(action==='creerLab'){
      await api('laboratoire','POST',{creer:true});
      toast('Votre commutateur de test a été ajouté.');
      await reload(true);return;
    }
    if(action==='pause'){await api('laboratoire','POST',{pause:!dash.pause});toast('Commande envoyée. Le prochain contrôle aura lieu dans les 10 secondes.');await reload(true)}
 }catch(e){toast(e.message)}finally{el.disabled=false}
});
document.addEventListener('submit',async ev=>{
 ev.preventDefault();
 const form=ev.target,{job,id}=form.dataset,data=donneesFormulaire(form),save=form.querySelector('button:not([type])');
 if(!save||save.disabled)return;
 save.disabled=true;
 try{
    if(form.id==='login'||form.id==='inscription'){
      const inscription=form.id==='inscription';
      form.querySelector('.error').textContent='';
      if(inscription){
        if(!data.nom.trim()) throw new Error('Saisissez votre nom complet.');
        if([...data.password].length<10 || new TextEncoder().encode(data.password).length>72 || !data.password.trim())
          throw new Error(messages.password);
        if(data.password!==data.confirmation) throw new Error(messages.confirmation);
      }
      data.rester_connecte=form.elements.rester_connecte.checked;
      const session=await api(form.id,'POST',data);
      canalSession?.postMessage('connexion');
      me=session.user;
      csrf=session.csrf;
      window.history.replaceState(null,'',location.pathname);
      [catalogueMateriel,catalogueMachines]=await Promise.all([api('catalogue'),api('catalogue?machines=1')]);
      shell();
      navigate();
      if(inscription) toast('Compte créé. Vous êtes connecté en tant que '+roles[me.role].toLowerCase()+'.');
      return;
    }
    if(job==='suppression'){
      await api('equipements/'+id,'DELETE',data);
      closePanel();toast('Équipement supprimé.');
      if(screen==='device')location.hash='rack';
      else await reload(true);
      return;
    }
    if(job==='etatInterface'){
      await api('equipements/'+id+'/interfaces','PATCH',{interface:data.interface,hors_service:data.etat==='desactive'});
    }else if(job==='deconnexionLien')await api('liaisons/'+id,'DELETE',{});
    else if(job==='port')await api('equipements/'+detailId+'/ports/'+id,'PATCH',data);
    else if(job==='archive')await api('equipements/'+id,'PATCH',{archive:!extra.archive_le});
    else if(job==='access')await api('utilisateurs/'+id,'PATCH',{actif:!extra.find(u=>u.id==id).actif});
    else {const resultat=await api(job+(id?'/'+id:''),id?'PATCH':'POST',data); if(job==='equipements'&&!id)data.id=resultat.id}
    closePanel();
    toast(job==='liaisons'?'Liaison enregistrée.':job==='deconnexionLien'?'Interfaces libérées.':'Modifications enregistrées.');
    if(job==='equipements'&&!id){
      filter={q:'',type:'',archive:false,open:false};
      location.hash='device/'+data.id;return;
    }
    await reload(true);
 }catch(err){if(!form.isConnected)return;
    const erreur=form.querySelector('.error');erreur.textContent=err.message;erreur.scrollIntoView({block:'nearest'})}finally{save.disabled=false}
});
document.addEventListener('input',ev=>{
 const s=ev.target;
 if(s.form?.id==='inscription'||s.form?.id==='login') s.form.querySelector('.error').textContent='';
 if(!['search','type','archive'].includes(s.id))return;
 if(s.id==='search')filter.q=s.value;
 if(s.id==='type')filter.type=s.value;
 if(s.id==='archive')filter.archive=s.value==='1';
 $('inventory').innerHTML=devices(filtered());
});
window.addEventListener('hashchange',navigate);
document.addEventListener('keydown',ev=>{if(ev.key==='Escape')app.classList.remove('menuOpen')});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)return;
 if(me && modal.open)api('session').catch(e=>toast(e.message));
 else reload();
});
async function init(){
 try{const session=await api('session');csrf=session.csrf;me=session.user;premierCompte=session.premier_compte;
 if(!me)login();else{[catalogueMateriel,catalogueMachines]=await Promise.all([api('catalogue'),api('catalogue?machines=1')]);shell();navigate()}
 setInterval(()=>reload(),5000);
 }catch(e){app.innerHTML=empty(esc(e.message),'bell')+btn('reboot','Réessayer','refresh');app.querySelector('button').onclick=()=>location.reload()}
}
window.addEventListener('pageshow',ev=>{if(ev.persisted)location.reload()});
init();
