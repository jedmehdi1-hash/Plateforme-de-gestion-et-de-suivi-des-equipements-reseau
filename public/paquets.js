'use strict';
const Simulation=(()=>{
  const ip=typeof module==='undefined'?IPv4:require('./calculateur.js');
  const exemple=[
    {id:1,code:'PC-01',type:'pc',ip:'192.168.10.25',masque:'/24'},
    {id:2,code:'SW-01',type:'switch'},
    {id:3,code:'SRV-01',type:'serveur',ip:'192.168.10.2',masque:'/24'}
  ];
  const cables=[{source_id:1,cible_id:2,port_source:'ETH0',port_cible:'P1'},{source_id:2,cible_id:3,port_source:'P2',port_cible:'ETH0'}];
  const mac=id=>'02:50:'+Number(id).toString(16).padStart(8,'0').match(/../g).join(':');
  const physique=(type,port)=>type==='routeur'&&/^(SE|SERIAL)\d/.test(port);
  function trajet(machines,liens,ports,source,cible){
    const index=new Map(machines.map(e=>[e.id,e])),adj=new Map(machines.map(e=>[e.id,[]]));
    const position=(id,p)=>ports?.[id]?.find(x=>x.position_port===p);
    for(const l of liens){
      const a=l.source_id,b=l.cible_id,x=l.port_source,y=l.port_cible;
      if(!index.has(a)||!index.has(b)||physique(index.get(a).type,x)||physique(index.get(b).type,y))continue;
      const pa=position(a,x),pb=position(b,y);
      if(pa?.etat==='desactive'||pb?.etat==='desactive')continue;
      if(pa?.vlan&&pb?.vlan&&pa.vlan!==pb.vlan)continue;
      const vlan=pa?.vlan||pb?.vlan||null;
      adj.get(a).push({id:b,depart:x,arrivee:y,vlan});
      adj.get(b).push({id:a,depart:y,arrivee:x,vlan});
    }
    if(!index.has(source)||!index.has(cible)||source===cible)throw Error('Sélectionnez deux équipements distincts.');
    const file=[{id:source,noeuds:[index.get(source)],liens:[],vlan:null}];
    const visites=new Set();
    for(let i=0;i<file.length;i++){
      const u=file[i];
      if(u.id===cible)return u;
      if(u.id!==source&&!['switch','switch_l3'].includes(index.get(u.id).type))continue;
      for(const v of adj.get(u.id)){
        if(u.vlan&&v.vlan&&u.vlan!==v.vlan||u.noeuds.some(n=>n.id===v.id))continue;
        const vlan=u.vlan||v.vlan,cle=v.id+'-'+vlan;
        if(visites.has(cle))continue;visites.add(cle);
        file.push({id:v.id,noeuds:[...u.noeuds,index.get(v.id)],liens:[...u.liens,v],vlan});
      }
    }
    throw Error('Aucun chemin Ethernet compatible. Reliez les machines directement ou via des commutateurs du même VLAN. Le laboratoire ne traverse pas les routeurs.');
  }
  function construire(route,scenario){
    const a=route.noeuds[0],b=route.noeuds.at(-1);
    const x=a.ip,y=b.ip,ma=mac(a.id),mb=mac(b.id),diffusion='ff:ff:ff:ff:ff:ff';
    const lignes=[];
    const ajouter=(proto,info,retour=false,diff=false,source=null,cible=null)=>{
      lignes.push({numero:lignes.length+1,proto,info,retour,source:source??(retour?y:x),cible:cible??(retour?x:y),
        macSrc:retour?mb:ma,macDst:diff?diffusion:retour?ma:mb,vlan:route.vlan});
    };
    if(scenario==='dhcp'){
      if(!y||y.includes(':'))throw Error('Choisissez une destination avec une adresse IPv4 pour jouer le rôle du serveur DHCP.');
      ajouter('DHCP','Discover · Le client cherche un serveur (UDP 68 → 67).',false,true,'0.0.0.0','255.255.255.255');
      ajouter('DHCP','Offer · Le serveur propose un bail (UDP 67 → 68).',true,true,y,'255.255.255.255');
      ajouter('DHCP','Request · Le client demande le bail proposé (UDP 68 → 67).',false,true,'0.0.0.0','255.255.255.255');
      ajouter('DHCP','ACK · Le serveur confirme le bail (UDP 67 → 68).',true,true,y,'255.255.255.255');
      return lignes;
    }
    if(!x||!y||x.includes(':')||y.includes(':')||ip.nombre(x)===ip.nombre(y))
      throw Error('Pour ARP, choisissez deux machines avec des adresses IPv4 distinctes. IPv6 utilise NDP.');
    for(const e of [a,b]){
      if(!e.masque)continue;
      const bloc=ip.calcul(e.ip,e.masque);
      if([x,y].some(v=>ip.calcul(v,e.masque).base!==bloc.base))
        throw Error('Les adresses ne sont pas dans le même sous-réseau. ARP viserait la passerelle pour un envoi distant.');
      if(bloc.p<31&&[x,y].some(v=>v===bloc.reseau||v===bloc.diffusion))throw Error('Utilisez deux adresses d’hôte.');
    }
    ajouter('ARP','Requête · Qui possède '+y+' ? Répondre à '+x+'.',false,true);
    ajouter('ARP','Réponse · '+y+' correspond à '+mb+'.',true);
    if(scenario==='ping'){
      ajouter('ICMP','Requête écho · Le client utilise la MAC obtenue par ARP.');
      ajouter('ICMP','Réponse écho · La destination répond au client.',true);
    }
    return lignes;
  }
  return {trajet,construire,exemple,cables};
})();
let horlogeFlux=null;
function arreterLecture(){clearInterval(horlogeFlux);horlogeFlux=null}

function afficherPaquets(view){
  const cle=JSON.stringify([actifs().map(e=>[e.id,e.code,e.type,e.ip,e.masque]),dash.liaisons,dash.etats_ports]);
  if($('outilFlux')){
    $('outilFlux').actualiser(cle);
    return;
  }
  view.innerHTML=title('Paquets et ARP','<a href="#liaisons" class="btn">'+icon('liaisons')+'Liaisons</a>')+
    `<div id="outilFlux">
      <section id="jeuFlux">
       <div class="bar"><h2>Trajet des trames</h2><span class="badgeSim">Simulation locale</span></div>
       <div class="paramFlux">
        <label>Topologie<select id="topologieFlux"><option value="exemple">Exemple · 3 machines</option><option value="parc">Mon parc</option></select></label>
        <label>Source<select id="departFlux"></select></label><label>Destination<select id="arriveeFlux"></select></label>
        <label>Échange<select id="scenarioFlux"><option value="ping">ARP puis ping</option><option value="arp">ARP uniquement</option><option value="dhcp">DHCP · 4 étapes</option></select></label>
       </div>
       <div id="trajetFlux"></div>
       <div class="actionsTrafic"><button type="button" class="btn primary" id="lectureFlux">${icon('play')}Lire</button>
        <button type="button" class="btn" id="pasFlux">Étape suivante</button>
        <button type="button" class="btn quiet" id="resetFlux">${icon('refresh')}Recommencer</button><small id="positionFlux"></small></div>
       <div id="noteFlux"></div>
      </section>
      <section id="journalFlux">
       <div class="bar"><h2>Journal des paquets</h2><small id="bilanFlux" aria-live="polite"></small></div>
       <div class="filtresFlux" id="filtresFlux"></div>
       <div id="lignesFlux"></div>
       <div id="detailsFlux" aria-live="polite"></div>
      </section>
    </div>`;
  const outil=$('outilFlux'),topo=$('topologieFlux'),depart=$('departFlux'),arrivee=$('arriveeFlux'),scenario=$('scenarioFlux');
  const lire=$('lectureFlux'),pas=$('pasFlux'),reset=$('resetFlux'),zone=$('trajetFlux');
  let journal=[],liste=[],route=null,instant=0,filtre='',actuel=0,version=cle;
  function pause(){arreterLecture();lire.innerHTML=icon('play')+(instant===liste.length&&instant?'Rejouer':'Lire')}
  function details(){
    const t=journal.find(x=>x.numero===actuel),d=$('detailsFlux');
    if(!t){d.replaceChildren();return}
    const champs=[['MAC source',t.macSrc],['MAC destination',t.macDst],['VLAN',t.vlan||'Non précisé']];
    d.innerHTML=`<div class="detailsTrame"><strong>N° ${t.numero} · ${esc(t.proto)}</strong><p>${esc(t.info)}</p>
      <dl>${champs.map(([k,v])=>`<div><dt>${k}</dt><dd>${code(v)}</dd></div>`).join('')}</dl></div>`;
  }
  function dessinerJournal(){
    const protocoles=[...new Set(liste.map(x=>x.proto))];
    const f=$('filtresFlux');
    if(!protocoles.includes(filtre))filtre='';
    f.innerHTML=['',...protocoles].map(k=>`<button type="button" class="btn small" data-filtre="${esc(k)}" aria-pressed="${k===filtre}">${esc(k||'Tous')} · ${journal.filter(t=>!k||t.proto===k).length}</button>`).join('');
    for(const b of f.children)b.onclick=()=>{filtre=b.dataset.filtre;actuel=0;dessinerJournal()};
    const lignes=journal.filter(t=>!filtre||t.proto===filtre);
    if(!lignes.some(x=>x.numero===actuel))actuel=lignes.at(-1)?.numero||0;
    $('bilanFlux').textContent=journal.length+' trame'+(journal.length===1?'':'s')+' · simulation';
    const corps=$('lignesFlux');
    corps.innerHTML=lignes.length?table(['N°','Protocole','Source','Destination','Information'],lignes.map(t=>
      `<tr class="click" data-num="${t.numero}" aria-selected="${t.numero===actuel}"><td><button type="button" class="numTrame" aria-label="Détails de la trame ${t.numero}">${t.numero}</button></td>
       <td><span class="tagFlux ${esc(t.proto)}">${esc(t.proto)}</span></td><td class="srcFlux">${code(t.source)}</td><td class="dstFlux">${code(t.cible)}</td><td>${esc(t.info)}</td></tr>`).join('')):
      empty(filtre?'Aucun paquet de ce protocole à cette étape.':'Aucun paquet à afficher.','paquets');
    for(const tr of corps.querySelectorAll('[data-num]'))tr.onclick=()=>{
      actuel=Number(tr.dataset.num);
      for(const ligne of corps.querySelectorAll('[data-num]'))ligne.setAttribute('aria-selected',String(ligne===tr));
      details();
    };
    details();
  }
  function montrer(){
    journal=liste.slice(0,instant);actuel=instant;
    const t=journal.at(-1);
    pas.disabled=instant===liste.length;
    $('positionFlux').textContent='Étape '+instant+' sur '+liste.length;
    zone.innerHTML=`<div class="schemaFlux ${t?.retour?'retourFlux':''} ${t?'envoiFlux':''}">
      ${route.noeuds.map((m,i)=>(i?`<div class="segmentFlux"><small>${esc(nomInterface(route.liens[i-1].depart))} · ${esc(nomInterface(route.liens[i-1].arrivee))}</small><i><span></span></i><b>${t?.retour?'←':'→'}</b></div>`:'')+
       `<div class="noeudFlux">${icon(({routeur:'route',pc:'pc',serveur:'serveur'})[m.type]||'rack')}<strong>${esc(m.code)}</strong><small>${esc(m.ip||types[m.type])}</small></div>`).join('')}
      </div><div class="infoFlux">${t?`<b>${t.proto}</b> ${esc(t.info)}`:'Le trajet est prêt.'}</div>`;
    if(t&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const segments=[...zone.querySelectorAll('.segmentFlux i')];
      if(t.retour)segments.reverse();
      const duree=1250/segments.length;
      for(const [k,segment] of segments.entries()){
        const gauche={left:'0px',opacity:1},droite={left:'calc(100% - 14px)',opacity:1};
        segment.firstElementChild.animate(t.retour?[droite,gauche]:[gauche,droite],{
          delay:k*duree,duration:duree,easing:'ease-in-out',fill:k===segments.length-1?'forwards':'none'
        });
      }
    }
    if(pas.disabled)pause();
    dessinerJournal();
  }
  function selection(){
    filtre='';liste=[];instant=0;pause();
    const test=topo.value==='exemple';
    lire.disabled=pas.disabled=reset.disabled=true;
    $('positionFlux').textContent='';$('noteFlux').textContent='';
    try{
      if(!test&&!dash.liaisons.length)throw Error('Reliez deux machines dans Liaisons ou choisissez la topologie d’exemple.');
      route=Simulation.trajet(test?Simulation.exemple:actifs(),test?Simulation.cables:dash.liaisons,test?{}:dash.etats_ports,Number(depart.value),Number(arrivee.value));
      liste=Simulation.construire(route,scenario.value);
      $('noteFlux').textContent='Simulation sans envoi réseau. Les MAC sont fictives. Seul le trajet sélectionné est représenté.'+
        (scenario.value==='dhcp'?' La destination joue le rôle du serveur. Les réponses sont simulées en diffusion.':' Les ports sans VLAN déclaré sont supposés compatibles. Les masques absents supposent un réseau commun.');
      lire.disabled=reset.disabled=false;instant=1;montrer();
    }catch(e){
      zone.innerHTML='<p class="erreurOutil" role="alert">'+esc(e.message)+'</p>';journal=[];dessinerJournal();
    }
  }
  function options(garder=false){
    const test=topo.value==='exemple',machines=test?Simulation.exemple:actifs();
    const ids=new Set(machines.map(m=>m.id));
    const premier=dash.liaisons.find(l=>ids.has(l.source_id)&&ids.has(l.cible_id));
    // Privilégier un client et un serveur déjà reliés sur le même segment.
    let paire=null;
    if(!garder&&!test&&premier){
      const index=new Map(machines.map(m=>[m.id,m])),voisins=new Map();
      for(const l of dash.liaisons){
        for(const [x,y] of [[l.source_id,l.cible_id],[l.cible_id,l.source_id]]){
          const m=index.get(y);
          if(!m?.ip||m.ip.includes(':'))continue;
          if(!voisins.has(x))voisins.set(x,{});
          const v=voisins.get(x);
          if(m.type==='pc')v.pc=y;
          if(m.type==='serveur')v.serveur=y;
          if(v.pc&&v.serveur&&estSwitch(index.get(x)?.type)){paire=v;break}
        }
        if(paire)break;
      }
    }
    const a=garder&&ids.has(+depart.value)?+depart.value:test?1:paire?.pc||premier?.source_id||machines[0]?.id;
    const b=garder&&ids.has(+arrivee.value)?+arrivee.value:test?3:paire?.serveur||premier?.cible_id||machines.find(m=>m.id!==a)?.id;
    const choix=Object.fromEntries(machines.map(m=>[m.id,m.code]));
    depart.innerHTML=opts(choix,a);arrivee.innerHTML=opts(choix,b);selection();
  }
  function avancer(){if(instant<liste.length){instant++;montrer()}}
  lire.onclick=()=>{
    if(horlogeFlux){pause();return}
    if(instant===liste.length){instant=1;montrer()}
    lire.innerHTML=icon('pause')+'Pause';
    horlogeFlux=setInterval(()=>{if(!outil.isConnected){arreterLecture();return}avancer()},1500);
  };
  pas.onclick=()=>{pause();avancer()};
  reset.onclick=()=>{pause();filtre='';instant=1;montrer();pause()};
  topo.onchange=()=>options();depart.onchange=arrivee.onchange=scenario.onchange=selection;
  outil.actualiser=nouvelle=>{if(nouvelle!==version){version=nouvelle;if(topo.value==='parc')options(true)}};
  if(detailId==='parc')topo.value='parc';
  options();
}
if(typeof module!=='undefined')module.exports=Simulation;
