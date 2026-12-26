'use strict';
const indicateur=(etat,texte=etatsPort[etat])=>`<span class="etatPrise ${etat}">${esc(texte)}</span>`;
const legendePrises=()=>`<div class="legendePrises">${Object.keys(etatsPort).map(k=>indicateur(k)).join('')}</div>`;
const selectionLibre=e=>!e.capacites&&!Object.keys(e.machine?.interfaces||{}).length;
function interfacesConnues(e){
  const liste=new Map();
  const ajouter=(id,media='',etat='libre',destination='')=>liste.set(id,{id,media,etat,destination});
  if(e.capacites){
    const ports=e.ports||dash.etats_ports?.[e.id]||[];
    for(const p of planPorts({...e,ports}))ajouter(p.id,p.media,p.etat,p.destination);
  }else if(selectionLibre(e)){
    const exemples=({routeur:['GI0/0','GI0/1'],switch:['P1','P2'],switch_l3:['P1','P2'],'pare-feu':['GI0/0','GI0/1']})[e.type]||['ETH0'];
    for(const p of exemples)ajouter(p,'Nom suggéré');
  }else for(const [id,media] of Object.entries(e.machine.interfaces))ajouter(id,media);
  for(const id of e.hors_service||[])ajouter(id,liste.get(id)?.media||'Saisie manuelle','desactive');
  for(const l of dash.liaisons){
    const cote=e.id===l.source_id?'source':e.id===l.cible_id?'cible':null;
    if(!cote)continue;
    const id=l['port_'+cote],autre=cote==='source'?'cible':'source';
    ajouter(id,liste.get(id)?.media||'Saisie manuelle','occupe',l[autre]+' · '+nomInterface(l['port_'+autre]));
    liste.get(id).voisin=l[autre+'_id'];
  }
  return [...liste.values()];
}
function panneauInterfaces(e){
  if(e.capacites)return '';
  const ports=interfacesConnues(e);
  const items=ports.map(({id,media,etat,destination,voisin})=>{
    const etiquette=`<b>${esc(nomInterface(id))}</b><small>${esc(media)}</small>${indicateur(etat)}${destination?'<small>'+esc(destination)+'</small>':''}`;
    if(voisin)return `<a class="connecteur cableActif occupe" href="#device/${voisin}">${etiquette}</a>`;
    const action=etat==='libre'?'relierPort':'etatInterface';
    return `<button class="connecteur ${etat}" type="button" data-act="${action}:${encodeURIComponent(id)}" ${e.archive_le?'disabled':''}>${etiquette}</button>`;
  });
  return `<section><div class="bar"><h2>Interfaces réseau</h2>${e.archive_le?'':btn('etatInterface','Modifier un état','edit','small')}</div>
    <div class="planInterfaces">${items.join('')}</div>
    <small class="aidePorts">${selectionLibre(e)?'Les noms suggérés sont modifiables lors du câblage. ':''}Les états sont déclarés dans le parc. Une prise connectée ouvre la fiche distante.</small></section>`;
}
function ouvrirEtatInterface(e,initial=''){
  const ports=interfacesConnues(e),disponibles=ports.filter(p=>p.etat!=='occupe');
  const libre=selectionLibre(e);
  if(!disponibles.length&&!libre)return toast('Déconnectez la liaison avant de modifier l’état.');
  const choix=Object.fromEntries(disponibles.map(p=>[p.id,nomInterface(p.id)+' · '+etatsPort[p.etat]]));
  if(libre)choix['']='Autre interface…';
  openPanel('État de l’interface',menuMateriel('choix','Interface',choix,initial||disponibles[0]?.id||'')+
    '<div id="autrePort"></div>'+menuMateriel('etat','État déclaré',{libre:'Libre',desactive:'Hors service'})+
    '<small>Déconnectez une prise occupée avant de la déclarer hors service. Cette déclaration est conservée dans la fiche.</small>','etatInterface',e.id);
  const f=modal.querySelector('form').elements;
  function adapter(){
    const id=f.choix.value;
    $('autrePort').innerHTML=id?`<input type="hidden" name="interface" value="${esc(id)}">`:field('interface','Nom de l’interface','',32,true,'text','Eth1');
    f.etat.value=ports.find(p=>p.id===id)?.etat||'desactive';
  }
  f.choix.onchange=adapter;adapter();
}

function ouvrirLiaison(id,position=''){
  const machines=actifs();
  if(machines.length<2)return toast('Ajoutez au moins deux équipements actifs.');
  if(modal.open)closePanel();
  const premier=machines.find(e=>e.id==id)||machines[0],second=machines.find(e=>e.id!==premier.id);
  const choix=Object.fromEntries(machines.map(e=>[e.id,e.code+' · '+types[e.type]]));
  const extremite=(cote,nom,e)=>`<div class="extremite">
    <label>${nom}<select name="${cote}_id" required>${opts(choix,e.id)}</select></label>
    <div id="interface_${cote}"></div>
    <div id="liste_${cote}" class="listePrises" hidden></div></div>`;
  openPanel('Relier deux machines',legendePrises()+extremite('source','Équipement A',premier)+extremite('cible','Équipement B',second)+
    '<small>Seules les prises libres peuvent être sélectionnées. Les états reflètent le câblage et les pannes déclarées dans le parc.</small>','liaisons','','Relier');
  const form=modal.querySelector('form'),a=form.elements.source_id,b=form.elements.cible_id;
  const valider=form.querySelector('.footer .primary');
  function actualiser(cote,port=''){
    const e=machines.find(x=>x.id==form.elements[cote+'_id'].value);
    const zone=$('interface_'+cote),liste=$('liste_'+cote);
    const prises=interfacesConnues(e),nom='port_'+cote,libre=selectionLibre(e);
    const autre=cote==='source'?'cible':'source';
    const valide=prises.find(p=>p.id===port&&p.etat==='libre');
    const valeur=valide?.id||'';
    liste.hidden=true;
    const bouton=`<button type="button" class="btn boutonPrises" aria-controls="liste_${cote}" aria-expanded="false">
       ${icon('rack')}<span>Choisir une interface</span>${icon('right')}</button>`;
    zone.innerHTML=`<div class="libellePrise">Interface *</div>${bouton}<input type="hidden" name="${nom}" value="${esc(valeur)}">`;
    const ouvrir=zone.querySelector('button'),champ=zone.querySelector('input');
    const n=prises.filter(p=>p.etat==='libre').length;
    liste.innerHTML=`<div class="titrePrises"><strong>${esc(e.code)}</strong><small>${n} libre${n>1?'s':''} sur ${prises.length}</small></div>
      ${prises.length>8?'<input class="filtrePrises" type="search" placeholder="Rechercher un port ou une machine" aria-label="Rechercher une interface" autocomplete="off">':''}
      <div class="grillePrises">${prises.map(p=>`<button type="button" class="lignePrise ${p.etat}" data-port="${esc(p.id)}" ${p.etat!=='libre'?'disabled':''}>
        <strong>${esc(nomInterface(p.id))}</strong>${indicateur(p.etat)}
        <small>${esc(p.destination||p.media||'Interface')}</small></button>`).join('')}</div>
      <small class="sansResultat" hidden>Aucune interface correspondante.</small>
      ${libre?`<label class="autrePrise">Autre interface<input maxlength="32" autocomplete="off" type="text" placeholder="Nom personnalisé" aria-label="Autre interface"></label>`:''}
      <small class="erreurPrise" role="alert"></small>`;
    const autreNom=liste.querySelector('.autrePrise input');
    const options=[...liste.querySelectorAll('.lignePrise')];
    function derouler(ouvert){
      liste.hidden=!ouvert;ouvrir.setAttribute('aria-expanded',String(ouvert));
      if(ouvert){
        $('liste_'+autre).hidden=true;
        $('interface_'+autre).querySelector('button')?.setAttribute('aria-expanded','false');
        liste.scrollIntoView({block:'nearest'});
      }
    }
    function choisir(v){
      const p=prises.find(o=>o.id===v);
      const erreur=v&&!/^[A-Z0-9][A-Z0-9./:_-]{0,31}$/.test(v)?messages.interface:
        p&&p.etat!=='libre'?'Cette interface est déjà connectée ou hors service.':'';
      liste.querySelector('.erreurPrise').textContent=erreur;
      champ.value=erreur?'':v;
      ouvrir.querySelector('span').innerHTML=champ.value?esc(nomInterface(v))+' '+indicateur('libre'):'Choisir une interface';
      for(const o of options)o.setAttribute('aria-pressed',String(o.dataset.port===champ.value));
      form.querySelector('.error').textContent='';
      valider.disabled=!form.elements.port_source?.value||!form.elements.port_cible?.value;
    }
    ouvrir.onclick=()=>derouler(liste.hidden);
    for(const o of options)o.onclick=()=>{
      if(autreNom)autreNom.value='';
      choisir(o.dataset.port);derouler(false);ouvrir.focus();
    };
    if(autreNom)autreNom.oninput=()=>choisir(autreNom.value.trim().toUpperCase());
    const recherche=liste.querySelector('.filtrePrises');
    if(recherche)recherche.oninput=()=>{
      for(const o of options)o.hidden=!o.textContent.toLowerCase().includes(recherche.value.trim().toLowerCase());
      liste.querySelector('.sansResultat').hidden=options.some(o=>!o.hidden);
    };
    choisir(valeur);
  }
  function synchroniser(depart){
    if(a.value===b.value){
      const autre=depart==='source'?b:a;
      autre.value=machines.find(e=>e.id!=a.value).id;
      actualiser(depart==='source'?'cible':'source');
    }
    actualiser(depart);
  }
  a.onchange=()=>synchroniser('source');b.onchange=()=>synchroniser('cible');
  actualiser('source',position);actualiser('cible');
}
