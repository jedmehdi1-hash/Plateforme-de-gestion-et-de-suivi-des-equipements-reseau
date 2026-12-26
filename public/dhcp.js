'use strict';
// Les paramètres validés sont enregistrés dans le compte. La CLI reste un aperçu local.
function gestionDHCP({op,machine,form,generer,afficher,effacer,erreur}){
  const panneau=$('mesPools'),actions=$('actionsDHCP'),enregistrer=$('enregistrerDHCP'),
    ajouter=$('ajouterDHCP'),liste=$('listeDHCP'),tous=$('genererDHCP'),titre=$('cibleDHCP');
  const champs=CommandesReseau.taches.dhcp[2];
  let plan=null,edition=null,cycle=0,occupe=false;
  const chemin=(id='')=>'pools-dhcp'+(id?'/'+id:'')+'?equipement_id='+(machine.value||0);
  const champ=k=>form.querySelector('[data-champ="'+k+'"]');
  const present=n=>n===cycle&&form.isConnected&&op.value==='dhcp';
  const compatible=()=>!machine.value||['routeur','switch_l3'].includes(actifs().find(e=>e.id==machine.value)?.type);
  function regler(){
    enregistrer.disabled=!plan||occupe;
    enregistrer.textContent=edition?'Enregistrer les modifications':'Enregistrer le pool';
    $('annulerDHCP').hidden=!edition;
    tous.disabled=!plan?.pools.length||occupe;
    for(const b of liste.querySelectorAll('button'))b.disabled=occupe;
    for(const x of form.querySelectorAll('input,select,[data-protocole]'))x.disabled=occupe;
    ajouter.disabled=occupe;
    $('outilCLI').querySelector('[data-act=exempleCLI]').disabled=occupe;
  }
  function vider(){
    edition=null;effacer();
    for(const k of champs)champ(k).value=k==='bail'?'1':'';
    const e=actifs().find(e=>e.id==machine.value);
    if(e?.ip&&!e.ip.includes(':')){
      champ('passerelle').value=e.ip;champ('masque').value=e.masque||'';
    }
    regler();champ('pool').focus();
  }
  function ouvrir(p,modifier){
    edition=p.id;
    for(const k of champs)champ(k).value=p[k];
    regler();generer();
    if(modifier)champ('pool').focus();
    else $('resultatCLI').scrollIntoView({block:'nearest'});
  }
  function montrer(){
    const entrees=plan.pools;
    $('nombreDHCP').textContent=entrees.length;
    liste.innerHTML=entrees.length?entrees.map(p=>{
      const bloc=IPv4.calcul(p.passerelle,p.masque);
      const nb=IPv4.nombre(p.fin)-IPv4.nombre(p.debut)+1;
      return `<div class="poolEnregistre">
        <div><strong>${esc(p.pool)}</strong> ${code(bloc.cidr)}
        <small>${esc(p.debut)} → ${esc(p.fin)} · ${nb.toLocaleString('fr-FR')} adresse${nb>1?'s':''}</small></div>
        <div class="gestionPool">
        <button type="button" class="btn small" data-voir="${p.id}" aria-label="Voir les commandes de ${esc(p.pool)}">Voir</button>
        <button type="button" class="btn small square" data-modifier="${p.id}" aria-label="Modifier ${esc(p.pool)}" title="Modifier">${icon('edit')}</button>
        <button type="button" class="btn small square danger" data-retirer="${p.id}" aria-label="Supprimer ${esc(p.pool)}" title="Supprimer">${icon('supprimer')}</button></div>
      </div>`;
    }).join(''):'<p>Aucun pool enregistré. Renseignez les paramètres, puis cliquez sur « Enregistrer le pool ».</p>';
    regler();
  }
  async function charger(){
    const n=++cycle;
    plan=null;edition=null;occupe=false;
    actions.hidden=panneau.hidden=op.value!=='dhcp';
    if(panneau.hidden)return;
    titre.textContent=machine.value?machine.selectedOptions[0].textContent:'Saisie manuelle · Mon compte';
    $('nombreDHCP').textContent='';liste.textContent='Chargement…';regler();
    if(!compatible()){
      liste.textContent='Choisissez la saisie manuelle, un routeur ou un commutateur L3.';
      return;
    }
    try{
      const r=await api(chemin());
      if(!present(n))return;
      plan=r;montrer();
    }catch(e){if(present(n))liste.textContent=e.message}
  }
  async function ecrire(methode,id,donnees){
    const n=cycle;
    if(!plan||occupe)return;
    occupe=true;regler();
    try{
      const r=await api(chemin(id),methode,{...donnees,revision:plan.revision});
      if(!present(n))return;
      occupe=false;plan=r;
      edition=methode==='POST'?r.pools.at(-1).id:id;
      montrer();
      if(methode==='DELETE'){closePanel();vider()}
      else generer();
      toast(methode==='DELETE'?'Pool supprimé du plan.':methode==='PATCH'?'Pool DHCP mis à jour.':'Pool DHCP enregistré.');
    }catch(e){
      if(!present(n))return;
      if(methode!=='DELETE')effacer();
      if(methode==='DELETE'&&modal.open)modal.querySelector('.error').textContent=e.message;
      else erreur.textContent=e.message;
    }finally{if(present(n)){occupe=false;regler()}}
  }
  enregistrer.onclick=()=>{
    if(!form.reportValidity()||!generer())return;
    const d=donneesFormulaire(form);
    ecrire(edition?'PATCH':'POST',edition,Object.fromEntries(champs.map(k=>[k,d[k].trim()])));
  };
  $('annulerDHCP').onclick=vider;
  liste.onclick=ev=>{
    const b=ev.target.closest('button');if(!b||occupe||!plan)return;
    const p=plan.pools.find(p=>p.id===Number(b.dataset.voir||b.dataset.modifier||b.dataset.retirer));
    if(!p)return;
    if(!b.dataset.retirer){ouvrir(p,!!b.dataset.modifier);return}
    openPanel('Supprimer ce pool DHCP ?',`<p>Retirer ${code(p.pool)} du plan de configuration ? Cette action ne modifie pas le matériel.</p>`,'retraitDHCP',p.id,'Supprimer');
    const confirmation=modal.querySelector('form');
    confirmation.querySelector('.primary').classList.add('suppression');
    confirmation.onsubmit=event=>{
      event.preventDefault();event.stopPropagation();
      if(!occupe)ecrire('DELETE',p.id,{});
    };
  };
  tous.onclick=()=>{
    if(!plan?.pools.length)return;
    effacer();
    try{afficher(CommandesReseau.regrouperDHCP(plan.pools));$('resultatCLI').scrollIntoView({block:'nearest'})}
    catch(e){erreur.textContent=e.message}
  };
  return {charger,vider,compatible};
}
