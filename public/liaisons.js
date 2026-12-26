'use strict';
const actifs=()=>fleet().filter(e=>!e.archive_le);
const conflitsFiche=e=>e?.conflits?.map(c=>c==='ip'?'IP en double':'Série en double').join(' · ')||'';
function signalerDoublons(id){
  const liste=actifs().filter(e=>e.conflits.length&&(!id||id===e.id));
  if(!liste.length)return '';
  const liens=liste.map(e=>'<a href="#device/'+e.id+'">'+esc(e.code)+'</a>').join(', ');
  return `<div class="alerteParc">${icon('alerte')}<div><strong>${id?conflitsFiche(liste[0]):'Conflit dans le parc'}</strong>
  <div>${id?'Modifiez la fiche pour attribuer une adresse ou un numéro de série unique.':'Vérifiez les adresses IP et les numéros de série de '+liens+'.'}</div></div></div>`;
}

function demanderSuppression(id){
  const e=fleet().find(m=>m.id==id);
  if(!e)return;
  openPanel('Supprimer un équipement',`<p>Supprimer définitivement ${code(e.code)} et ses ports, pools DHCP, liaisons, contrôles, incidents et interventions ? Les autres machines seront conservées.</p>
    ${field('confirmation','Recopiez le code '+esc(e.code),'',40,true)}
    <small>Pour conserver son historique, choisissez plutôt « Archiver ».</small>`,'suppression',e.id,'Supprimer définitivement');
  modal.querySelector('.primary').classList.add('suppression');
}

function panneauLiaisons(e=null){
  const liste=dash.liaisons.filter(l=>!e||l.source_id===e.id||l.cible_id===e.id);
  const ajouter=btn('relier:'+(e?.id||''),'Relier deux machines','liaisons',e?'small':'primary');
  function borne(l,cote){
    const machine=fleet().find(m=>m.id===l[cote+'_id']);
    if(!machine)return '';
    return `<a class="borne" href="#device/${machine.id}">
      <span>${icon(({wifi:'wifi',routeur:'route',pc:'pc',serveur:'serveur'})[machine.type]||'rack')}</span>
      <div>${code(machine.code)}<small>${esc(machine.ip||types[machine.type])}</small></div>
      <b>${esc(nomInterface(l['port_'+cote]))}</b></a>`;
  }
  const lignes=liste.map(l=>`<div class="cable">
      <div class="trajet">${borne(l,'source')}<div class="fil" aria-label="Relié à"></div>${borne(l,'cible')}</div>
      ${btn('separer:'+l.id,'Déconnecter','','small danger')}
    </div>`).join('');
  const entete=e?`<div class="bar"><h2>Liaisons (${liste.length})</h2>${e.archive_le?'':ajouter}</div>`:
    `<div class="bar"><h2>Plan de câblage (${liste.length})</h2><small>${new Set(liste.flatMap(l=>[l.source_id,l.cible_id])).size} sur ${actifs().length} machines reliées</small></div>`;
  return (e?'':title('Liaisons','<a class="btn" href="#paquets'+(liste.length?'/parc':'')+'">'+icon('paquets')+'Voir les paquets</a>'+ajouter)+'<p class="introOutil">Documentez les câbles de votre parc. Chaque liaison réserve une interface sur les deux machines.</p>')+
    '<section class="plan">'+entete+(lignes||empty(actifs().length<2?'Ajoutez au moins deux équipements actifs pour créer une liaison.':'Aucune liaison enregistrée.','liaisons'))+'</section>';
}

function demanderDeconnexion(id){
  const l=dash.liaisons.find(v=>v.id==id);
  if(!l)return;
  openPanel('Déconnecter les machines',`<p>Retirer la liaison entre ${code(l.source+' · '+l.port_source)} et ${code(l.cible+' · '+l.port_cible)} ?</p>
    <small>Les deux interfaces seront libérées et leurs affectations VLAN et PoE seront effacées.</small>`,'deconnexionLien',id,'Déconnecter');
}

