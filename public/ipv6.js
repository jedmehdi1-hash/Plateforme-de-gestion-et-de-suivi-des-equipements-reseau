'use strict';
// Tous les calculs d’adresses et d’indices se font sur des entiers de 128 bits ou plus.
const IPv6=(()=>{
  function nombre(ip){
    let s=String(ip).trim().toLowerCase();
    const invalide=()=>{throw Error('Adresse IPv6 invalide. Essayez 2001:db8:10::25.')};
    if(!s||s.length>45||!s.includes(':')||/[^a-f0-9.:]/.test(s))invalide();
    if(s.includes('.')){
      const i=s.lastIndexOf(':')+1,octets=s.slice(i).split('.');
      if(octets.length!==4||octets.some(x=>!/^(0|[1-9]\d{0,2})$/.test(x)||+x>255))invalide();
      const paire=i=>(256*Number(octets[i])+Number(octets[i+1])).toString(16);
      s=s.slice(0,i)+paire(0)+':'+paire(2);
    }
    const parties=s.split('::');
    if(parties.length>2)invalide();
    const groupes=bloc=>bloc?bloc.split(':'):[];
    const gauche=groupes(parties[0]),droite=groupes(parties[1]);
    const manquants=8-gauche.length-droite.length;
    if(parties.length===1?manquants!==0:manquants<1)invalide();
    const mots=[...gauche,...Array(manquants).fill('0'),...droite];
    if(mots.some(v=>!/^[0-9a-f]{1,4}$/.test(v)))invalide();
    return BigInt('0x'+mots.map(v=>v.padStart(4,'0')).join(''));
  }
  function texte(n,complet=false){
    if(typeof n!=='bigint'||n<0n||n>=1n<<128n)throw Error('Valeur hors de l’espace IPv6.');
    const blocs=n.toString(16).padStart(32,'0').match(/.{4}/g);
    if(complet)return blocs.join(':');
    const mots=blocs.map(x=>parseInt(x,16).toString(16));
    let debut=-1,max=1;
    for(let i=0;i<8;){
      if(mots[i]!=='0'){i++;continue}
      const j=i;while(mots[i]==='0')i++;
      if(i-j>max){debut=j;max=i-j}
    }
    return debut<0?mots.join(':'):mots.slice(0,debut).join(':')+'::'+mots.slice(debut+max).join(':');
  }
  function prefixe(val){
    const s=String(val).trim();
    if(!/^\/?(0|[1-9]\d{0,2})$/.test(s)||Number(s.replace('/',''))>128)
      throw Error('Utilisez un préfixe IPv6 de /0 à /128.');
    return Number(s.replace('/',''));
  }
  function calcul(ip,prefix){
    const a=nombre(ip),p=prefixe(prefix),taille=1n<<BigInt(128-p);
    const base=a-(a%taille),fin=base+taille-1n;
    return {a,p,base,fin,taille,cidr:texte(base)+'/'+p,masque:texte((1n<<128n)-taille),
      premier:texte(base),dernier:texte(fin),court:texte(a),long:texte(a,true)};
  }
  // Générer une page bornée permet de naviguer même de /0 vers /128.
  function decouper(b,prefix,rang='1'){
    const p=prefixe(prefix);
    if(p<b.p)throw Error('Le préfixe cible doit être supérieur ou égal à /'+b.p+'.');
    const total=1n<<BigInt(p-b.p),taille=1n<<BigInt(128-p);
    if(!/^[1-9]\d{0,38}$/.test(String(rang))||BigInt(rang)>total)
      throw Error('Indiquez un numéro de sous-réseau de 1 à '+total.toLocaleString('fr-FR')+'.');
    const debut=BigInt(rang),lignes=[];
    for(let i=debut;i<=total&&i<debut+8n;i++){
      const x=b.base+(i-1n)*taille;
      lignes.push([i.toString(),texte(x)+'/'+p,texte(x),texte(x+taille-1n)]);
    }
    return {total,taille,debut,lignes};
  }
  return {nombre,texte,prefixe,calcul,decouper};
})();

function choisirFamille(view){
  const choix=view.querySelector('.choixIP'),quatre=$('outilIP'),six=$('outilIPv6');
  const exemple=view.querySelector('[data-act=exempleIP]'),exemple4=exemple.onclick;
  let exemple6;
  function changer(ipv6){
    quatre.hidden=ipv6;six.hidden=!ipv6;
    for(const b of choix.children)b.setAttribute('aria-pressed',String((b.value==='6')===ipv6));
    if(ipv6&&!exemple6)exemple6=afficherIPv6(six);
    exemple.onclick=ipv6?exemple6:exemple4;
  }
  choix.onclick=e=>{if(e.target.tagName==='BUTTON')changer(e.target.value==='6')};
}

function afficherIPv6(zone){
  zone.innerHTML=`<section><div class="bar"><h2>Réseau de départ</h2><small>IPv6 · 128 bits</small></div>
    <form id="bloc6" class="adresseOutil" autocomplete="off">
      ${field('adresse6','Adresse IPv6','2001:db8:42:3::25',49,true)}
      ${field('prefixe6','Préfixe','/48',4,true)}
      <button class="btn primary" type="submit">Calculer</button>
    </form>
    <div id="resultat6" aria-live="polite"></div></section>
    <section><div class="bar"><h2>Découpage IPv6</h2>${btn('copier6','Copier la page','copier','small')}</div>
    <form id="plan6" class="adresseOutil" autocomplete="off">
      ${field('cible6','Préfixe des sous-réseaux','/64',4,true)}
      ${field('rang6','Commencer au n°','1',39,true)}
      <button class="btn primary" type="submit">Découper</button>
    </form><div id="table6" aria-live="polite"></div></section>`;
  const entree=$('bloc6'),form=$('plan6'),bilan=$('resultat6'),sortie=$('table6');
  const champ=k=>zone.querySelector('[data-champ='+k+']');
  const copie=zone.querySelector('[data-act=copier6]');
  const fmt=n=>n.toLocaleString('fr-FR');
  const erreur=(zone,e)=>{zone.innerHTML='<p class="erreurOutil" role="alert">'+esc(e.message)+'</p>'};
  function vider(){sortie.replaceChildren();copie.disabled=true;copie.onclick=null}
  function lireCIDR(){
    const s=champ('adresse6').value.trim().split('/');
    if(s.length===2&&/^\d{1,3}$/.test(s[1])){
      champ('adresse6').value=s[0];champ('prefixe6').value='/'+s[1];
    }
  }
  function calculer(){
    vider();bilan.replaceChildren();lireCIDR();
    try{
      const b=IPv6.calcul(champ('adresse6').value,champ('prefixe6').value);
      const donnees=[['Préfixe réseau',b.cidr],['Masque IPv6',b.masque],
        ['Première adresse',b.premier],['Dernière adresse',b.dernier],
        ['Forme abrégée',b.court],['Forme complète',b.long],
        ['Adresses dans le bloc',fmt(b.taille)],['Bits hors préfixe',128-b.p]];
      bilan.innerHTML=`<dl class="bilanIP bilan6">${donnees.map(([k,v])=>`<div><dt>${k}</dt><dd>${code(v)}</dd></div>`).join('')}</dl>
        <p class="aideIP">IPv6 ne possède pas d’adresse de diffusion. Les deux bornes sont incluses dans le total.</p>`;
      return b;
    }catch(e){erreur(bilan,e)}
  }
  function repartir(){
    const b=calculer();if(!b)return;
    try{
      const p=IPv6.prefixe(champ('cible6').value);
      const {total,taille,debut,lignes}=IPv6.decouper(b,p,champ('rang6').value.trim());
      const fin=debut+BigInt(lignes.length)-1n;
      const entetes=['N°','Sous-réseau','Première adresse','Dernière adresse'];
      sortie.innerHTML=`<div class="resumeVLSM info6"><div><h2>${fmt(total)} sous-réseau${total===1n?'':'x'} en /${p}</h2>
        <small>${fmt(taille)} adresse${taille===1n?'':'s'} par bloc</small></div></div>`+
        table(entetes,lignes.map(d=>'<tr>'+d.map(x=>'<td>'+code(x)+'</td>').join('')+'</tr>').join(''))+
        `<div class="navigation6"><button type="button" class="btn small" id="precedents6" ${debut===1n?'disabled':''}>Précédent</button>
        <small>${fmt(debut)} – ${fmt(fin)} sur ${fmt(total)}</small>
        <button type="button" class="btn small" id="suivants6" ${fin===total?'disabled':''}>Suivant</button></div>`;
      function ouvrir(i){champ('rang6').value=String(i);repartir()}
      $('precedents6').onclick=()=>ouvrir(debut>8n?debut-8n:1n);
      $('suivants6').onclick=()=>ouvrir(fin+1n);
      copie.disabled=false;
      copie.onclick=async()=>{
        try{await navigator.clipboard.writeText([entetes,...lignes].map(d=>d.join('\t')).join('\n'));toast('Page copiée.')}
        catch{toast('Sélectionnez les lignes à copier.')}
      };
    }catch(e){erreur(sortie,e)}
  }
  function exemple(){entree.reset();form.reset();repartir()}
  entree.oninput=()=>{bilan.replaceChildren();champ('rang6').value='1';vider()};
  champ('adresse6').onchange=lireCIDR;
  form.oninput=vider;
  champ('cible6').oninput=()=>{champ('rang6').value='1'};
  entree.onsubmit=ev=>{ev.preventDefault();ev.stopPropagation();calculer()};
  form.onsubmit=ev=>{ev.preventDefault();ev.stopPropagation();repartir()};
  exemple();return exemple;
}
if(typeof module!=='undefined')module.exports=IPv6;
