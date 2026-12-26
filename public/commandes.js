'use strict';
// Génération de texte locale. Aucun accès à une console ou à une adresse du parc.
const CommandesReseau=(()=>{
  const ip=typeof module==='undefined'?IPv4:require('./calculateur.js');
  const champs={
    pool:['Nom du pool DHCP','LAN_ETUDIANTS'],debut:['Première IP à distribuer','192.168.10.20'],
    fin:['Dernière IP à distribuer','192.168.10.200'],dns:['Serveur DNS (facultatif)','192.168.10.2'],
    bail:['Durée du bail en jours (1 à 365)','1'],
    racine:['Rôle du commutateur','primary'],protocole:['Mode STP','conserver'],
    reseaux:['Réseaux IPv4 directement connectés','192.168.10.0, 10.0.0.0'],
    voisins:['Interfaces vers les routeurs voisins','GigabitEthernet0/1'],
    processus:['Nom du processus RIPng','PARCNET'],
    acl:['Nom de l’ACL existante','FILTRE_LAN'],source:['IP source à bloquer','192.168.1.50'],
    destination:['IP de destination (facultatif)',''],sequence:['Numéro de séquence libre','5'],
    interface:['Interface','GigabitEthernet0/0'],adresse:['Adresse IPv4','192.168.10.1'],
    masque:['Masque ou préfixe','/24'],vlan:['Numéro du VLAN','10'],nom:['Nom du VLAN','ADMIN'],
    reseau:['Réseau de destination','192.168.20.0'],passerelle:['Prochain saut','192.168.1.1'],
    vlan2:['Second VLAN','20'],adresse2:['Passerelle du second VLAN','192.168.20.1'],
    masque2:['Masque du second VLAN','/24'],machine:['Nom de l’équipement','R-LAB-01']
  };
  const taches={
    filtre:['Bloquer une IP · ACL IOS','Routeur ou commutateur L3 · Cisco IOS / IOS XE',['acl','source','destination','sequence']],
    asa:['Bloquer une IP · Pare-feu ASA','Pare-feu · Cisco ASA',['acl','source','destination']],
    dhcp:['DHCP · Créer un pool IPv4','Routeur ou commutateur L3 compatible · Cisco IOS / IOS XE',['pool','passerelle','masque','debut','fin','dns','bail']],
    stp:['STP · Choisir le pont racine','Commutateur · Cisco IOS / IOS XE',['vlan','racine','protocole']],
    rip:['RIPv2 · Routage IPv4','Routeur · Cisco IOS / IOS XE',['reseaux','voisins']],
    ripng:['RIPng · Routage IPv6','Routeur · Cisco IOS / IOS XE',['processus','voisins']],
    route:['Ajouter une route statique','Routeur ou commutateur L3 · Cisco IOS / IOS XE',['reseau','masque','passerelle']],
    defaut:['Définir une route par défaut','Routeur ou commutateur L3 · Cisco IOS / IOS XE',['passerelle']],
    port:['Créer un VLAN et affecter un port','Commutateur · Cisco IOS / IOS XE',['vlan','nom','interface']],
    inter:['Configurer le routage inter-VLAN','Commutateur L3 · Cisco IOS / IOS XE',['vlan','adresse','masque','vlan2','adresse2','masque2']],
    adresse:['Configurer une interface IPv4','Routeur · Cisco IOS / IOS XE',['interface','adresse','masque']],
    machine:['Renommer un équipement','Routeur ou commutateur · Cisco IOS / IOS XE',['machine']]
  };
  const noms=Object.fromEntries(Object.entries(taches).map(([k,v])=>[k,v[0]]));
  function exemple(t){
    const d=Object.fromEntries(taches[t][2].map(k=>[k,champs[k][1]]));
    if(t==='dhcp')d.passerelle='192.168.10.1';
    if(t==='port')d.interface='GigabitEthernet1/0/1';
    return d;
  }
  function creer(t,d){
    const lire=k=>String(d[k]??'').trim();
    const identifiant=k=>{
      const v=lire(k);
      if(!/^[A-Za-z][A-Za-z0-9_-]{0,30}$/.test(v))throw Error('Utilisez un nom simple de 31 caractères maximum commençant par une lettre.');
      return v;
    };
    function interfaceIOS(v=lire('interface')){
      if(!/^(?:Gi(?:gabitEthernet)?|Fa(?:stEthernet)?|Te(?:nGigabitEthernet)?|Eth(?:ernet)?|Se(?:rial)?)\d{1,3}(?:\/\d{1,3}){0,3}$/i.test(v))throw Error('Interface non reconnue. Essayez GigabitEthernet0/1.');
      return v;
    }
    function entier(k,max){
      const v=lire(k);
      if(!/^[1-9][0-9]{0,9}$/.test(v)||+v>max)throw Error('« '+champs[k][0]+' » doit être compris entre 1 et '+max+'.');
      return +v;
    }
    function vlan(k){
      const n=entier(k,4094);
      if(n>=1002&&n<=1005)throw Error('Choisissez un VLAN autre que les VLAN réservés 1002 à 1005.');
      return n;
    }
    function hote(k){
      const v=lire(k),n=ip.nombre(v);
      if(n<2**24||n>=224*2**24||Math.floor(n/2**24)===127)throw Error('Vérifiez l’adresse de « '+champs[k][0]+' ».');
      return v;
    }
    function adresse(suffixe=''){
      const v=hote('adresse'+suffixe);
      const b=ip.calcul(v,lire('masque'+suffixe));
      if(b.p<31&&(v===b.reseau||v===b.diffusion))throw Error('Une adresse de réseau ou de diffusion ne peut pas servir de passerelle.');
      return {...b,ip:v};
    }
    function liste(k){
      const tab=lire(k).split(',').map(v=>v.trim());
      if(tab.length>16||tab.some(x=>!x))throw Error('Saisissez de 1 à 16 valeurs séparées par des virgules.');
      return tab;
    }
    function voisins(){
      const items=liste('voisins').map(v=>interfaceIOS(v));
      if(new Set(items.map(x=>x.toLowerCase().replace(/^gigabitethernet/,'gi').replace(/^fastethernet/,'fa').replace(/^tengigabitethernet/,'te').replace(/^serial/,'se').replace(/^ethernet/,'eth'))).size!==items.length)throw Error('Chaque interface ne doit figurer qu’une seule fois.');
      return items;
    }
    let lignes=[],avant='',apres='',note='';
    switch(t){
      case 'filtre':
      case 'asa':{
        const nom=identifiant('acl'),source=hote('source');
        const cible=lire('destination')?'host '+hote('destination'):'any';
        const regle='deny ip host '+source+' '+cible;
        if(t==='filtre'){
          const n=entier('sequence',2147483647);
          avant='show ip access-lists '+nom+'\nshow ip interface';
          lignes=['ip access-list extended '+nom,' '+n+' '+regle,' exit'];
          apres='show ip access-lists '+nom;
          note='Utilisez une ACL IPv4 étendue déjà appliquée en entrée. Choisissez une séquence libre avant la première autorisation correspondante.';
        }else{
          avant='show running-config access-group\nshow access-list '+nom;
          lignes=['access-list '+nom+' line 1 extended '+regle];
          apres='show access-list '+nom;
          note='Vérifiez que cette ACL existe et filtre déjà le trafic entrant voulu. La règle prendra la première position dans la liste ASA.';
        }
        note+=' Une destination vide couvre toutes les destinations. Vérifiez aussi votre accès d’administration.';
        break;
      }
      case 'dhcp':{
        const nom=identifiant('pool'),gw=hote('passerelle'),b=ip.calcul(gw,lire('masque'));
        const passerelle=ip.nombre(gw),debut=ip.nombre(hote('debut')),fin=ip.nombre(hote('fin'));
        const dns=lire('dns')?hote('dns'):'',jours=entier('bail',365);
        const premier=b.base+1,dernier=b.base+b.taille-2;
        if(b.p>30||passerelle<premier||passerelle>dernier)throw Error('Choisissez une passerelle utilisable dans un réseau de préfixe /30 ou inférieur.');
        if(debut>fin||debut<premier||fin>dernier)throw Error('La plage doit être croissante et comprise entre '+b.premier+' et '+b.dernier+'.');
        if(passerelle>=debut&&passerelle<=fin)throw Error('La passerelle doit rester en dehors de la plage distribuée.');
        if(dns&&ip.nombre(dns)>=debut&&ip.nombre(dns)<=fin)throw Error('Réservez le serveur DNS en dehors de la plage distribuée.');
        if(dns===b.reseau||dns===b.diffusion)throw Error('L’adresse du serveur DNS ne peut pas être le réseau ou la diffusion de ce pool.');
        const reserver=(a,z)=>{
          if(a<=z)lignes.push('ip dhcp excluded-address '+ip.texte(a)+(a<z?' '+ip.texte(z):''));
        };
        reserver(premier,debut-1);reserver(fin+1,dernier);
        lignes.push('ip dhcp pool '+nom,' network '+b.reseau+' '+b.masque,' default-router '+gw);
        if(dns)lignes.push(' dns-server '+dns);
        lignes.push(' lease '+jours,' exit');
        avant='show ip interface brief\nshow running-config | section dhcp\nshow ip dhcp pool';
        apres='show ip dhcp pool '+nom+'\nshow ip dhcp binding\nshow ip dhcp conflict';
        note=b.cidr+' · '+(fin-debut+1).toLocaleString('fr-FR')+' adresse'+(fin>debut?'s':'')+' dans la plage demandée. Vérifiez le service DHCP, la passerelle et les baux existants. Les exclusions sont globales sur cet équipement. Évitez tout chevauchement avec un autre serveur.';
        break;
      }
      case 'stp':{
        const id=vlan('vlan'),role=lire('racine'),mode=lire('protocole');
        if(!['primary','secondary'].includes(role)||!['conserver','pvst','rapid-pvst'].includes(mode))
          throw Error('Vérifiez le rôle et le mode STP.');
        avant='show spanning-tree summary\nshow spanning-tree vlan '+id;
        if(mode!=='conserver')lignes.push('spanning-tree mode '+mode);
        lignes.push('spanning-tree vlan '+id+' root '+role);
        apres='show spanning-tree vlan '+id;
        note=mode==='conserver'?'Vérifiez que PVST+ ou Rapid PVST+ est déjà actif et que ce VLAN existe.':
          'Le mode choisi modifie tout le commutateur et peut entraîner une reconvergence. Vérifiez les autres VLAN avant de continuer.';
        note+=' Comparez les identifiants Root ID et Bridge ID pour contrôler le rôle '+(role==='primary'?'principal.':'de secours.');
        break;
      }
      case 'rip':{
        const reseaux=new Set();
        for(const s of liste('reseaux')){
          const morceaux=s.split('/');
          if(morceaux.length>2||(morceaux.length===2&&!/^\d{1,2}$/.test(morceaux[1])))throw Error('Utilisez une adresse IPv4 ou un réseau CIDR.');
          const adr=morceaux[0],n=ip.nombre(adr),premier=Math.floor(n/2**24);
          if(!premier||premier===127||premier>223)throw Error('Réseau non pris en charge par RIPv2.');
          const naturel=premier<128?8:premier<192?16:24;
          if(morceaux.length===2&&ip.prefixe(morceaux[1])<naturel)throw Error('Précisez les réseaux connectés sans les regrouper en un préfixe plus court que /'+naturel+'.');
          reseaux.add(ip.calcul(adr,naturel).reseau);
        }
        avant='show ip interface brief\nshow ip protocols';
        lignes=['router rip',' version 2',' no auto-summary',' passive-interface default',
          ...[...reseaux].map(n=>' network '+n),...voisins().map(v=>' no passive-interface '+v),' exit'];
        apres='show ip protocols\nshow ip route rip';
        note='Pour un nouveau processus RIP, les commandes network utilisent les réseaux de classe A, B ou C. Vérifiez les interfaces couvertes. Seules les interfaces vers les voisins doivent envoyer des mises à jour. Le réglage passif affecte tout le processus.';
        break;
      }
      case 'ripng':{
        const nom=identifiant('processus');
        avant='show ipv6 interface brief\nshow ipv6 protocols';
        lignes=['ipv6 unicast-routing','ipv6 router rip '+nom,' exit',
          ...voisins().flatMap(v=>['interface '+v,' ipv6 rip '+nom+' enable',' exit'])];
        apres='show ipv6 rip\nshow ipv6 route rip';
        note='Le routage IPv6 est activé sur tout le routeur. Vérifiez que chaque interface indiquée est déjà adressée en IPv6 et reliée à un voisin RIPng du laboratoire.';
        break;
      }
      case 'route':
      case 'defaut':{
        const b=t==='defaut'?ip.calcul('0.0.0.0',0):ip.calcul(lire('reseau'),lire('masque'));
        if(t==='route'&&b.reseau!==lire('reseau'))throw Error('Pour ce masque, utilisez le réseau '+b.reseau+'.');
        const saut=hote('passerelle');
        avant='show ip route '+saut;
        lignes=['ip route '+b.reseau+' '+b.masque+' '+saut];
        apres='show ip route static';
        note='Vérifiez que le prochain saut est joignable et que la route de retour existe.';
        break;
      }
      case 'port':{
        const id=vlan('vlan'),intf=interfaceIOS();
        avant='show vlan brief\nshow interfaces '+intf+' switchport';
        lignes=['vlan '+id,' name '+identifiant('nom'),' exit','interface '+intf,' switchport mode access',' switchport access vlan '+id,' exit'];
        apres='show vlan brief';
        note='Choisissez un port d’accès dédié à un terminal. Vérifiez qu’il ne transporte pas plusieurs VLAN.';
        break;
      }
      case 'inter':{
        const a=vlan('vlan'),b=vlan('vlan2'),x=adresse(),y=adresse('2');
        if(a===b)throw Error('Choisissez deux VLAN différents.');
        if(x.base<y.base+y.taille&&y.base<x.base+x.taille)throw Error('Les deux réseaux se chevauchent.');
        const svi=(v,r)=>['vlan '+v,' exit','interface Vlan'+v,' ip address '+r.ip+' '+r.masque,' no shutdown',' exit'];
        avant='show vlan brief\nshow ip interface brief';
        lignes=['ip routing',...svi(a,x),...svi(b,y)];
        apres='show ip interface brief\nshow ip route connected';
        note='Vérifiez la prise en charge du routage L3 et la présence d’un port actif dans chaque VLAN. Utilisez les adresses des interfaces VLAN comme passerelles des postes.';
        break;
      }
      case 'adresse':{
        const i=interfaceIOS(),b=adresse();
        avant='show running-config interface '+i;
        lignes=['interface '+i,' ip address '+b.ip+' '+b.masque,' no shutdown',' exit'];
        apres='show ip interface brief';
        note='Cette configuration remplace l’adresse principale de l’interface routée. Vérifiez votre chemin d’administration.';
        break;
      }
      case 'machine':{
        const v=lire('machine');
        if(!/^[A-Za-z](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(v))throw Error('Nom invalide. Commencez par une lettre et terminez par une lettre ou un chiffre.');
        lignes=['hostname '+v];avant=apres='show running-config | include ^hostname';
        note='Vérifiez que ce nom est unique dans le parc.';break;
      }
      default:throw Error('Choisissez une opération.');
    }
    return {avant,apres,note,configuration:['configure terminal',...lignes,'end'].join('\n')};
  }
  function regrouperDHCP(pools){
    if(!pools.length)throw Error('Enregistrez au moins un pool DHCP.');
    const scripts=pools.map(p=>creer('dhcp',p));
    const configuration=['configure terminal',...scripts.flatMap(s=>s.configuration.split('\n').slice(1,-1)),'end'].join('\n');
    return {configuration,avant:scripts[0].avant,apres:'show ip dhcp pool\nshow ip dhcp binding\nshow ip dhcp conflict',
      note:pools.length+' pool'+(pools.length>1?'s enregistrés':' enregistré')+' · Vérifiez les exclusions globales et les baux existants avant utilisation.'};
  }
  return {creer,noms,taches,champs,exemple,regrouperDHCP};
})();

function afficherCommandes(view){
  const cli=CommandesReseau;
  const options=Object.fromEntries(actifs().filter(e=>estSwitch(e.type)||['routeur','pare-feu'].includes(e.type)).map(e=>[e.id,e.code+' · '+types[e.type]]));
  view.innerHTML=title('Assistant CLI','<button class="btn primary" type="button" id="ajouterDHCP">'+icon('plus')+'Ajouter un pool DHCP</button>')+`<p class="introOutil">Préparez des commandes Cisco à partir de vos paramètres. Aucune commande n’est exécutée.</p>
    <div id="outilCLI" class="outil">
     <section><div class="bar"><h2>Paramètres</h2>${btn('exempleCLI','Exemple','refresh','small')}</div>
      <form id="formCLI" autocomplete="off">
       <label>Équipement de référence<select id="machineCLI" name="materiel"><option value="">Saisie manuelle</option>${opts(options)}</select></label>
       <div class="choixProtocoles" role="group" aria-label="Protocoles">
         ${[['stp','STP'],['rip','RIPv2'],['ripng','RIPng'],['dhcp','DHCP']].map(([k,v])=>`<button type="button" data-protocole="${k}">${v}</button>`).join('')}
       </div>
       <label>Opération<select id="operationCLI" name="operation">${opts(cli.noms)}</select></label>
       <div id="optionsCLI"></div>
       <div class="erreurOutil" role="alert" id="erreurCLI"></div>
       <button type="submit" class="btn primary">Générer les commandes</button>
       <div id="actionsDHCP" hidden>
        <button id="enregistrerDHCP" type="button" class="btn">Enregistrer le pool</button>
        <button id="annulerDHCP" type="button" class="btn quiet" hidden>Nouveau pool</button>
       </div>
      </form>
     </section>
     <div class="panneauxCLI">
     <section id="mesPools" hidden>
      <div class="bar"><div><h2>Mes pools DHCP <span id="nombreDHCP"></span></h2>
        <small id="cibleDHCP"></small></div>
        <button id="genererDHCP" type="button" class="btn small" disabled>Générer tout</button></div>
      <div id="listeDHCP" aria-live="polite"></div>
     </section>
     <section class="sortieCLI"><div class="bar"><h2>Commandes</h2>${btn('copierCLI','Copier','copier','small')}</div>
      <div id="resultatCLI" aria-live="polite"></div>
     </section>
     </div>
    </div>`;
  const op=$('operationCLI'),form=$('formCLI'),machine=$('machineCLI'),zone=$('resultatCLI'),erreur=$('erreurCLI');
  const copie=view.querySelector('[data-act=copierCLI]');
  let texte='';
  const dhcp=gestionDHCP({op,machine,form,generer,afficher,effacer,erreur});
  function effacer(){
    texte='';copie.disabled=true;erreur.textContent='';
    zone.innerHTML='<p class="attenteCLI">Générez les commandes après avoir vérifié les paramètres.</p>';
  }
  function generer(){
    effacer();
    try{
      const e=actifs().find(v=>v.id==machine.value),d=donneesFormulaire(form);
      if(e&&op.value==='stp'&&!estSwitch(e.type))throw Error('Sélectionnez un commutateur ou la saisie manuelle pour STP.');
      if(e&&['rip','ripng','dhcp'].includes(op.value)&&!['routeur','switch_l3'].includes(e.type))throw Error('Choisissez un routeur ou un commutateur L3 compatible.');
      const r=cli.creer(op.value,d);
      if(e?.machine?.reference&&['rip','ripng','adresse'].includes(op.value)){
        for(const v of (d.voisins||d.interface).split(',')){
          const id=v.trim().toUpperCase().replace(/^GIGABITETHERNET/,'GI').replace(/^SERIAL/,'SE');
          const cable=liaisonInterface(e.id,id);
          if(cable&&op.value!=='adresse'){
            const autre=actifs().find(a=>a.id===(cable.source_id===e.id?cable.cible_id:cable.source_id));
            if(autre&&['pc','serveur','imprimante'].includes(autre.type)){
              r.note='Attention, '+nomInterface(id)+' est reliée à '+autre.code+' dans le plan. Vérifiez que cette machine participe au routage. '+r.note;
            }
          }
          if(!Object.hasOwn(e.machine.interfaces,id))throw Error('Interface absente du modèle sélectionné. Utilisez les boutons sous le champ.');
        }
      }
      afficher(r);return true;
    }catch(e){erreur.textContent=e.message;return false}
  }
  function afficher(r){
      const partie=(libelle,corps)=>`<div class="titreConsole">${libelle}</div><pre>${esc(corps)}</pre>`;
      zone.innerHTML=`<p class="conseilCLI">${esc(r.note)}</p><div class="consoleCLI">${partie('Vérifier avant',r.avant)}${partie('Configuration',r.configuration)}${partie('Contrôler après',r.apres)}</div><small>Mode privilégié requis. Le bouton copie uniquement la configuration.</small>`;
      texte=r.configuration;copie.disabled=false;
  }
  function dessiner(avecExemple=false){
    const t=op.value, exemple=cli.exemple(t);
    const e=actifs().find(v=>v.id==machine.value);
    const valeurs=avecExemple?exemple:{sequence:'5',bail:'1',racine:'primary',protocole:'conserver',processus:'PARCNET'};
    for(const b of view.querySelectorAll('[data-protocole]'))b.setAttribute('aria-pressed',String(b.dataset.protocole===t));
    if(e&&!avecExemple){
      if(e.ip&&!e.ip.includes(':')&&['inter','adresse'].includes(t)){
        valeurs.adresse=e.ip;valeurs.masque=e.masque||'';
      }
      if(t==='machine')valeurs.machine=e.code;
      if(t==='dhcp'&&e.ip&&!e.ip.includes(':')){valeurs.passerelle=e.ip;valeurs.masque=e.masque||''}
      if(t==='rip'&&e.ip&&!e.ip.includes(':')&&e.masque)valeurs.reseaux=IPv4.calcul(e.ip,e.masque).cidr;
      if(t==='adresse'&&e.machine?.reference)valeurs.interface=nomInterface(Object.keys(e.machine.interfaces)[0]);
    }
    $('optionsCLI').innerHTML=`<small>${cli.taches[t][1]}</small>`+
      cli.taches[t][2].map(k=>{
        if(k==='racine')return menuMateriel(k,cli.champs[k][0],{primary:'Racine principale',secondary:'Racine secondaire'},valeurs[k]);
        if(k==='protocole')return menuMateriel(k,cli.champs[k][0],{conserver:'Conserver le mode actuel',pvst:'PVST+', 'rapid-pvst':'Rapid PVST+'},valeurs[k]);
        const multiple=['voisins','reseaux'].includes(k);
        const aide=multiple?'<small>Séparez les valeurs par des virgules.</small>':'';
        const libelle=t==='dhcp'&&k==='passerelle'?'Passerelle du réseau':k==='bail'?'Bail en jours (1 à 365)':cli.champs[k][0];
        return field(k,libelle,valeurs[k]||'',multiple?640:64,!['destination','dns'].includes(k),'text',exemple[k]||'Toutes les destinations')+aide;
      }).join('');
    if(e?.machine?.reference&&['rip','ripng','adresse'].includes(t)){
      const k=t==='adresse'?'interface':'voisins';
      const groupe=document.createElement('div');groupe.className='choixInterfaces';
      const champInterface=form.querySelector('[data-champ='+k+']');
      function surligner(){
        const selection=champInterface.value.toUpperCase().split(',').map(v=>v.trim());
        for(const bouton of groupe.children)bouton.setAttribute('aria-pressed',String(selection.includes(bouton.textContent.toUpperCase())));
      }
      champInterface.addEventListener('input',surligner);
      for(const id of Object.keys(e.machine.interfaces)){
        const b=document.createElement('button');b.type='button';b.textContent=nomInterface(id);
        const cable=liaisonInterface(e.id,id);
        b.title=cable?'Relié à '+(cable.source_id===e.id?cable.cible:cable.source):'Interface libre';
        b.onclick=()=>{
          const champ=form.querySelector('[data-champ='+k+']');
          const liste=new Set(champ.value.split(',').map(s=>nomInterface(s.trim().toUpperCase().replace(/^GIGABITETHERNET/,'GI').replace(/^SERIAL/,'SE'))).filter(Boolean));
          if(liste.has(b.textContent))liste.delete(b.textContent);else liste.add(b.textContent);
          champ.value=k==='interface'?b.textContent:[...liste].join(', ');surligner();effacer();
        };
        groupe.append(b);
      }
      form.querySelector('[data-champ='+k+']').closest('label').after(groupe);surligner();
    }
    effacer();dhcp.charger();if(avecExemple)generer();
  }
  function preparerDHCP(){
    if(!dhcp.compatible())machine.value='';
    op.value='dhcp';dessiner();dhcp.vider();
  }
  $('ajouterDHCP').onclick=preparerDHCP;
  op.onchange=()=>op.value==='dhcp'?preparerDHCP():dessiner();
  for(const b of view.querySelectorAll('[data-protocole]'))b.onclick=()=>{
    if(b.dataset.protocole==='dhcp'&&!dhcp.compatible()){preparerDHCP();return}
    op.value=b.dataset.protocole;dessiner(!machine.value);
  };
  machine.onchange=()=>{
    const e=actifs().find(v=>v.id==machine.value);
    if(op.value==='dhcp'&&dhcp.compatible()){dessiner();return}
    if(e)op.value=({'pare-feu':'asa',switch:'port',switch_l3:'inter',routeur:'adresse'})[e.type]||'machine';
    dessiner();
  };
  form.oninput=effacer;
  form.onsubmit=ev=>{ev.preventDefault();ev.stopPropagation();generer()};
  copie.onclick=async()=>{try{await navigator.clipboard.writeText(texte);toast('Configuration copiée.')}catch{toast('Sélectionnez la configuration pour la copier.')}};
  view.querySelector('[data-act=exempleCLI]').onclick=()=>{machine.value='';dessiner(true)};
  const demande=location.hash.split('/')[2];
  if(detailId==='dhcp'){machine.value='';preparerDHCP()}
  else if(['stp','rip','ripng','dhcp'].includes(demande)&&Object.hasOwn(options,detailId)){
    machine.value=detailId;op.value=demande;dessiner();
  }else{machine.value='';dessiner(true)}
}
function raccourcisProtocoles(e){
  if(e.archive_le||(!estSwitch(e.type)&&e.type!=='routeur'))return '';
  const protocoles={};
  if(estSwitch(e.type))protocoles.stp='STP';
  if(e.type!=='switch')Object.assign(protocoles,{rip:'RIPv2',ripng:'RIPng',dhcp:'DHCP'});
  return `<div class="accesCLI">${icon('cli')}<strong>Assistant CLI</strong>
    ${Object.entries(protocoles).map(([k,v])=>`<a href="#cli/${e.id}/${k}">${v}</a>`).join('')}</div>`;
}
if(typeof module!=='undefined')module.exports=CommandesReseau;
