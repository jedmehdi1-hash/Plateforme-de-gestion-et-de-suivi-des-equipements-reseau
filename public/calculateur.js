'use strict';
// Les entiers IPv4 restent positifs, y compris dans la moitié supérieure de l’espace IPv4.
const IPv4=(()=>{
  function nombre(s){
    const octets=String(s).trim().split('.');
    if(octets.length!==4||octets.some(v=>!/^(0|[1-9]\d{0,2})$/.test(v)||Number(v)>255))
      throw Error('Adresse IPv4 invalide. Essayez 192.168.1.10.');
    return octets.reduce((n,v)=>n*256+Number(v),0);
  }
  function texte(n){return [24,16,8,0].map(b=>Math.floor(n/2**b)%256).join('.')}
  function prefixe(s){
    s=String(s).trim();
    if(/^\/?(0|[1-9]\d?)$/.test(s)&&Number(s.replace('/',''))<=32)return Number(s.replace('/',''));
    if(s.includes('.')){
      let bits='';
      try{bits=nombre(s).toString(2).padStart(32,'0')}catch{}
      if(/^1*0*$/.test(bits)&&bits.length===32)return bits.replace(/0/g,'').length;
    }
    throw Error('Indiquez un masque continu ou un préfixe de /0 à /32.');
  }
  function calcul(ip,masque){
    const a=nombre(ip),p=prefixe(masque),taille=2**(32-p);
    const base=Math.floor(a/taille)*taille,fin=base+taille-1;
    const reserve=p<31?1:0;
    return {base,taille,p,cidr:texte(base)+'/'+p,reseau:texte(base),masque:texte(2**32-taille),inverse:texte(taille-1),
      premier:texte(base+reserve),dernier:texte(fin-reserve),diffusion:reserve?texte(fin):'—',utiles:taille-2*reserve};
  }
  function repartir(bloc,demandes){
    if(!demandes.length)throw Error('Ajoutez au moins un sous-réseau.');
    const noms=new Set();
    const besoins=demandes.map(({nom,hotes},i)=>{
      nom=nom.trim()||'Réseau '+(i+1);
      const cle=nom.toLocaleLowerCase('fr');
      if(noms.has(cle))throw Error('Choisissez un nom distinct pour chaque sous-réseau.');
      noms.add(cle);
      const n=Number(hotes);
      if(!/^[1-9][0-9]{0,9}$/.test(String(hotes))||n>4294967294)throw Error('Le nombre d’hôtes doit être un entier positif valide.');
      const puissance=Math.ceil(Math.log2(n+2));
      return {nom,hotes:n,puissance};
    }).sort((a,b)=>b.hotes-a.hotes);
    let debut=bloc.base;
    const lignes=besoins.map(b=>{
      if(debut+2**b.puissance>bloc.base+bloc.taille)throw Error('Bloc insuffisant pour « '+b.nom+' ». Agrandissez le réseau de départ ou réduisez les besoins.');
      const ligne=calcul(texte(debut),32-b.puissance);
      debut+=ligne.taille;
      return {...b,...ligne};
    });
    return {lignes,reste:bloc.base+bloc.taille-debut};
  }
  return {nombre,texte,prefixe,calcul,repartir};
})();

function afficherCalculateur(view){
  view.innerHTML=title('Calcul IP et VLSM',btn('exempleIP','Exemple','refresh'))+
   `<div class="choixIP" role="group" aria-label="Version du protocole IP">
      <button type="button" value="4" aria-pressed="true">IPv4</button>
      <button type="button" value="6" aria-pressed="false">IPv6</button>
    </div>
    <div id="outilIPv6" class="outil" hidden></div>
    <div id="outilIP" class="outil">
      <section><div class="bar"><h2>Réseau de départ</h2><small>IPv4</small></div>
        <form id="blocIP" class="adresseOutil" autocomplete="off">
          ${field('adresse','Adresse IP','192.168.1.10',15,true)}
          ${field('prefixe','Masque ou préfixe','/24',15,true)}
          <button class="btn primary" type="submit">Calculer</button>
        </form>
        <div id="resultatIP" aria-live="polite"></div>
      </section>
      <section><div class="bar"><h2>Découpage VLSM</h2>${btn('ligneIP','Ajouter un sous-réseau','plus','small')}</div>
        <form id="besoinsIP" autocomplete="off">
          <div class="ligneBesoin enteteBesoin"><b>Nom du réseau</b><b>Hôtes requis</b></div>
          <div id="lignesIP"></div>
          <div class="actionsIP"><small>Deux adresses réservées par bloc pour le réseau et la diffusion.</small>
            <button class="btn primary" type="submit">Répartir les adresses</button></div>
        </form>
        <div id="resultatVLSM" aria-live="polite"></div>
      </section>
    </div>`;
  const conteneur=$('lignesIP'),simple=$('resultatIP'),sortie=$('resultatVLSM');
  const bloc=$('blocIP'),form=$('besoinsIP');
  function ligne(nom='',n=''){
    if(conteneur.children.length>=64)return toast('Maximum de 64 sous-réseaux.');
    const div=document.createElement('div');div.className='ligneBesoin';
    div.innerHTML=`<input ${saisiePrivee('reseau')} aria-label="Nom du réseau" maxlength="45" value="${esc(nom)}" placeholder="Ex. Administration">
       <input ${saisiePrivee('hotes')} aria-label="Hôtes requis" type="number" min="1" step="1" max="4294967294" required value="${esc(n)}">
       ${btn('enleverIP','Retirer ce sous-réseau','supprimer','square quiet retirer')}`;
    conteneur.append(div);sortie.replaceChildren();
    div.querySelector('button').onclick=()=>{div.remove();sortie.replaceChildren()};
  }
  function calculer(){
    simple.replaceChildren();sortie.replaceChildren();
    const d=donneesFormulaire(bloc);
    try{
      const b=IPv4.calcul(d.adresse,d.prefixe);
      const valeurs=[['Réseau',b.cidr],['Masque',b.masque],['Masque inverse',b.inverse],['Diffusion',b.diffusion],['Première adresse',b.premier],['Dernière adresse',b.dernier],['Hôtes utilisables',b.utiles.toLocaleString('fr-FR')],['Adresses totales',b.taille.toLocaleString('fr-FR')]];
      simple.innerHTML=`<dl class="bilanIP">${valeurs.map(([k,v])=>`<div><dt>${k}</dt><dd>${code(v)}</dd></div>`).join('')}</dl>`+
        (b.p>=31?'<p class="aideIP">'+(b.p===31?'Lien point à point, deux extrémités utilisables.':'Adresse d’hôte unique.')+'</p>':'');
      return b;
    }catch(e){simple.innerHTML='<p class="erreurOutil" role="alert">'+esc(e.message)+'</p>'}
  }
  function repartir(){
    const b=calculer();if(!b)return;
    try{
      const demandes=[...conteneur.children].map(el=>({nom:el.children[0].value,hotes:el.children[1].value}));
      const {lignes,reste}=IPv4.repartir(b,demandes);
      const entetes=['Nom','Hôtes','Capacité','Réseau','Masque','Première IP','Dernière IP','Diffusion'];
      const donnees=lignes.map(r=>[r.nom,r.hotes,r.utiles,r.cidr,r.masque,r.premier,r.dernier,r.diffusion]);
      sortie.innerHTML=`<div class="resumeVLSM"><div><h2>${b.cidr}</h2><small>${b.taille-reste} adresses attribuées · ${reste} restantes</small></div>${btn('copierIP','Copier le tableau','copier','small')}</div>
        <div class="bandesIP" aria-hidden="true"></div>`+
        table(entetes,donnees.map((d,i)=>'<tr>'+d.map((v,j)=>'<td>'+(j===0?`<i class="pointIP teinte${i%5}"></i>`+safe(v):code(v))+'</td>').join('')+'</tr>').join(''));
      const bar=sortie.querySelector('.bandesIP');
      for(const [i,r] of [...lignes,{nom:'Disponible',taille:reste}].entries()){
        if(!r.taille)continue;
        const segment=document.createElement('span');segment.className=i===lignes.length?'libreIP':'teinte'+i%5;
        segment.title=r.nom+' · '+r.taille+' adresses';segment.style.flexGrow=String(r.taille);bar.append(segment);
      }
      sortie.querySelector('[data-act=copierIP]').onclick=async()=>{
        const t=[entetes,...donnees].map(d=>d.map(x=>String(x).replace(/^[=+@-]/,"'$&")).join('\t')).join('\n');
        try{await navigator.clipboard.writeText(t);toast('Tableau copié.')}catch{toast('Sélectionnez le tableau pour le copier.')}
      };
    }catch(e){sortie.innerHTML='<p class="erreurOutil" role="alert">'+esc(e.message)+'</p>'}
  }
  function exemple(){
    bloc.reset();conteneur.replaceChildren();
    ligne('Administration',60);ligne('Laboratoire',30);ligne('Invités',12);repartir();
  }
  bloc.onsubmit=ev=>{ev.preventDefault();ev.stopPropagation();calculer()};
  form.onsubmit=ev=>{ev.preventDefault();ev.stopPropagation();repartir()};
  bloc.oninput=()=>{simple.replaceChildren();sortie.replaceChildren()};
  form.oninput=()=>sortie.replaceChildren();
  view.querySelector('[data-act=ligneIP]').onclick=()=>ligne();
  view.querySelector('[data-act=exempleIP]').onclick=exemple;
  exemple();choisirFamille(view);
}
if(typeof module!=='undefined')module.exports=IPv4;
