'use strict';
// Trames synthétiques hors ligne. Exécuter avec node tests/test_paquets.cjs.
const assert=require('node:assert/strict');
const simulation=require('../public/paquets.js');
const cli=require('../public/commandes.js');
const {exemple,cables,trajet,construire}=simulation;
const chemin=trajet(exemple,cables,{},1,3);
assert.deepEqual(chemin.noeuds.map(n=>n.code),['PC-01','SW-01','SRV-01']);
assert.deepEqual(trajet(exemple,cables,{},3,1).liens.map(l=>l.depart),['ETH0','P1']);
const ping=construire(chemin,'ping');
assert.deepEqual(ping.map(t=>t.proto),['ARP','ARP','ICMP','ICMP']);
assert.equal(ping[0].macDst,'ff:ff:ff:ff:ff:ff');
assert.equal(ping[1].macSrc,ping[2].macDst);
assert.deepEqual(construire(chemin,'arp').map(t=>t.retour),[false,true]);
assert.deepEqual(construire(chemin,'dhcp').map(t=>t.info.split(' ')[0]),['Discover','Offer','Request','ACK']);
const ports=vlan=>({2:[{position_port:'P1',vlan:10},{position_port:'P2',vlan}]});
assert.equal(trajet(exemple,cables,ports(10),1,3).vlan,10);
for(const etats of [ports(20),{2:[{position_port:'P2',etat:'desactive'}]}])
  assert.throws(()=>trajet(exemple,cables,etats,1,3),/Ethernet/);
assert.throws(()=>trajet(exemple,[],{},1,3),/Ethernet/);
assert.throws(()=>trajet([exemple[0],{...exemple[1],type:'routeur'},exemple[2]],cables,{},1,3),/Ethernet/);
assert.throws(()=>trajet(exemple,cables,{},1,1),/distincts/);
for(const ip of ['192.168.3.1','192.168.10.255','192.168.10.25','2001:db8::1','']){
  const route={noeuds:[exemple[0],{...exemple[2],ip}]};
  assert.throws(()=>construire(route,'arp'));
}
console.log('Trajet Ethernet, VLAN, ARP, ICMP et DHCP validés.');

const exempleDHCP=cli.exemple('dhcp');
const produire=options=>cli.creer('dhcp',{...exempleDHCP,...options}).configuration;
const commandes=produire({});
for(const ligne of ['ip dhcp excluded-address 192.168.10.1 192.168.10.19','ip dhcp excluded-address 192.168.10.201 192.168.10.254','ip dhcp pool LAN_ETUDIANTS','network 192.168.10.0 255.255.255.0','default-router 192.168.10.1','dns-server 192.168.10.2','lease 1'])assert(commandes.includes(ligne));
const petit=produire({masque:'/30',dns:'',debut:'192.168.10.2',fin:'192.168.10.2'});
assert.match(petit,/ip dhcp excluded-address 192\.168\.10\.1\n/);
assert.doesNotMatch(petit,/dns-server/);
for(const option of [{passerelle:'192.168.10.20'},{debut:'192.168.10.201'},{fin:'192.168.11.8'},{bail:'0'},{bail:'366'},{masque:'/31'},{dns:'192.168.10.40'},{pool:'nom invalide'}])
  assert.throws(()=>produire(option));
console.log('Plages DHCP, exclusions, DNS et baux validés.');

const second={...exempleDHCP,pool:'SALLE_B',passerelle:'192.168.20.1',debut:'192.168.20.20',fin:'192.168.20.200',dns:''};
const groupe=cli.regrouperDHCP([exempleDHCP,second]).configuration;
assert.equal(groupe.match(/^configure terminal$/gm).length,1);
assert.equal(groupe.match(/^end$/gm).length,1);
assert.equal(groupe.match(/^ip dhcp pool /gm).length,2);
assert.equal(groupe.match(/^ exit$/gm).length,2);
assert.match(groupe,/ip dhcp pool SALLE_B/);
assert.throws(()=>cli.regrouperDHCP([]));
console.log('Génération groupée des pools DHCP validée.');
