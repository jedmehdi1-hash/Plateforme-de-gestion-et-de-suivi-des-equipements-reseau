<?php
declare(strict_types=1);

// Rendu A4 avec les polices standard du format PDF. Les coordonnées partent du haut.
// Les chaînes sont codées en hexadécimal pour isoler le texte des opérateurs PDF.
final class DocumentReseau {
    public const BLEU='112F3C', VERT='006D63', GRIS='506774', LIGNE='DCE7E7';
    private array $pages=[];
    private string $flux='';
    private float $y=0;
    private const LARGEURS=[
        'F1'=>[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,
            556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,
            1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,
            667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,
            333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,
            556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,
            556,761,222,556,333,1000,556,556,333,1000,667,333,1000,761,611,761,
            761,222,222,333,333,350,556,1000,333,1000,500,333,944,761,500,667,
            278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,
            400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,
            667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,
            722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,
            556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,
            556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],
        'F2'=>[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,
            556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,
            975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,
            667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,
            333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,
            611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,
            556,761,278,556,500,1000,556,556,333,1000,667,333,1000,761,611,761,
            761,278,278,500,500,350,556,1000,333,1000,556,333,944,761,500,667,
            278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,
            400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,
            722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,
            722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,
            556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,
            611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]
    ];

    public function __construct(private string $date,private int $compte) {}

    private function couleur(string $hex): string {
        $rgb=array_map(fn($v)=>round(hexdec($v)/255,3),str_split($hex,2));
        return implode(' ',$rgb).' rg ';
    }
    public function rectangle(float $x,float $y,float $l,float $h,string $couleur): void {
        if ($l<=0 || $h<=0) return;
        $this->flux.=$this->couleur($couleur)."$x ".(842-$y-$h)." $l $h re f\n";
    }
    private function texteLatin(string $s): string {
        $s=preg_replace('/[\x00-\x1F\x7F]+/u',' ',$s)??'';
        return mb_convert_encoding($s,'Windows-1252','UTF-8');
    }
    private function largeur(string $texte,float $taille,string $police): float {
        $largeur=0;
        for ($i=0,$n=strlen($texte);$i<$n;$i++) $largeur+=self::LARGEURS[$police][ord($texte[$i])-32]??600;
        return $largeur*$taille/1000;
    }
    private function ligne(float $x,float $y,string $s,float $taille,string $police,string $teinte): void {
        $this->flux.=$this->couleur($teinte)."BT /$police $taille Tf 1 0 0 1 $x ".(842-$y)." Tm <".bin2hex($s)."> Tj ET\n";
    }
    public function texte(float $x,float $y,string $s,float $taille=10,bool $gras=false,string $teinte=self::BLEU,bool $droite=false): void {
        $police=$gras?'F2':'F1';$latin=$this->texteLatin($s);
        if ($droite) $x-=$this->largeur($latin,$taille,$police);
        $this->ligne($x,$y,$latin,$taille,$police,$teinte);
    }
    private function decouper(string $s,float $max,float $taille,string $police): array {
        $lignes=[];$ligne='';
        foreach (explode(' ',$this->texteLatin(trim($s))) as $mot) {
            if ($mot==='') continue;
            $essai=$ligne===''?$mot:$ligne.' '.$mot;
            if ($this->largeur($essai,$taille,$police)<=$max) {$ligne=$essai;continue;}
            if ($ligne!=='') $lignes[]=$ligne;
            $ligne='';
            foreach (str_split($mot) as $lettre) {
                if ($this->largeur($ligne.$lettre,$taille,$police)>$max) {$lignes[]=$ligne;$ligne='';}
                $ligne.=$lettre;
            }
        }
        $lignes[]=$ligne;
        return $lignes;
    }
    public function bloc(float $x,float $y,string $s,float $largeur,float $taille=10,float $pas=14,string $teinte=self::BLEU,bool $gras=false): float {
        $police=$gras?'F2':'F1';
        foreach ($this->decouper($s,$largeur,$taille,$police) as $ligne) {
            $this->ligne($x,$y,$ligne,$taille,$police,$teinte);
            $y+=$pas;
        }
        return $y;
    }
    public function page(string $rubrique): void {
        if ($this->flux!=='') $this->pages[]=$this->flux;
        $this->flux='';
        $this->rectangle(0,0,595,5,self::VERT);
        $this->rectangle(39,27,24,24,self::VERT);
        foreach ([33,40] as $y) {
            $this->rectangle(44,$y,14,5,'FFFFFF');
            $this->rectangle(46,$y+1.5,2,2,self::VERT);
        }
        $this->texte(71,44,'ParcNet',16,true);
        $this->texte(556,43,mb_strtoupper($rubrique),9,true,self::VERT,true);
        $this->rectangle(39,64,517,1,self::LIGNE);
        $this->texte(39,812,($this->compte?'Compte n° '.$this->compte:'Exemple fictif').'   /   '.$this->date.'   ·   Casablanca',8.5,false,self::GRIS);
        $this->rectangle(39,792,517,1,self::LIGNE);
        $this->y=86;
    }

    private function entete(string $nom,string $info,array $titres,array $largeurs): void {
        $this->texte(39,$this->y+7,$nom,15,true);
        $this->y=$this->bloc(39,$this->y+25,$info,517,9.5,13,self::GRIS)+1;
        $this->rectangle(39,$this->y,517,24,self::BLEU);
        $x=47;
        foreach ($titres as $j=>$s) {
            $this->texte($x,$this->y+16,$s,8.8,true,'FFFFFF');
            $x+=$largeurs[$j];
        }
        $this->y+=24;
    }
    public function tableau(string $nom,string $info,array $titres,array $largeurs,array $lignes,bool $priorite=false): void {
        if (!$lignes) return;
        if (array_sum($largeurs)!==517) throw new LogicException('Largeurs de tableau incohérentes');
        $debut=true;
        $plans=[];
        foreach ($lignes as $i=>$ligne) {
            $cellules=[];$hauteur=28;
            foreach ($ligne as $j=>$valeur) {
                $cellules[$j]=$this->decouper((string)$valeur,$largeurs[$j]-16,9.3,$j===0?'F2':'F1');
                $hauteur=max($hauteur,13+count($cellules[$j])*12);
            }
            $plans[]=[$cellules,$hauteur];
        }
        // Garder les petits tableaux sur une même page et éviter un titre sans ses premières lignes.
        $hauteurs=array_column($plans,1);
        $total=array_sum($hauteurs);
        $minimum=$total<=300?$total:array_sum(array_slice($hauteurs,0,2));
        $placeEntete=50+13*count($this->decouper($info,517,9.5,'F1'));
        if ($this->y+$placeEntete+$minimum>779 && $this->y>86) $this->page($priorite?'Diagnostic':'Détail du parc');
        foreach ($plans as $i=>[$cellules,$hauteur]) {
            $ligne=$lignes[$i];
            $reserve=($i===count($plans)-2 && $i>0)?$plans[$i+1][1]:0;
            if ($this->y+($debut?$placeEntete:0)+$hauteur+$reserve>779 && $this->y>86) {
                $this->page($priorite?'Diagnostic':'Détail du parc');
                if (!$debut) $this->entete($nom.' (suite)',$info,$titres,$largeurs);
            }
            if ($debut) {$this->entete($nom,$info,$titres,$largeurs);$debut=false;}
            $this->rectangle(39,$this->y,517,$hauteur,$i%2?'F3F7F8':'FFFFFF');
            $teinte=self::VERT;
            if ($priorite) {
                $teinte=['Prioritaire'=>'A02F2A','À vérifier'=>'925200','À compléter'=>'335885'][$ligne[0]];
                $this->rectangle(39,$this->y,3,$hauteur,$teinte);
            }
            $x=47;
            foreach ($cellules as $j=>$paragraphes) {
                foreach ($paragraphes as $k=>$texte) {
                    $this->ligne($x,$this->y+16+12*$k,$texte,9.3,$j===0?'F2':'F1',$j===0?$teinte:self::BLEU);
                }
                $x+=$largeurs[$j];
            }
            $this->y+=$hauteur;
            $this->rectangle(39,$this->y-.6,517,.6,self::LIGNE);
        }
        $this->y+=25;
    }
    public function generer(): string {
        $pages=[...$this->pages,$this->flux];$n=count($pages);
        $objets=[1=>'<< /Type /Catalog /Pages 2 0 R /Lang (fr-FR) >>',2=>''];
        foreach (['Helvetica','Helvetica-Bold'] as $police)
            $objets[]="<< /Type /Font /Subtype /Type1 /BaseFont /$police /Encoding /WinAnsiEncoding >>";
        $enfants=[];
        foreach ($pages as $i=>$flux) {
            $numero=count($objets)+1;$contenu=$numero+1;
            $enfants[]="$numero 0 R";
            $this->flux=$flux;
            $this->texte(556,812,'Page '.($i+1).' / '.$n,9,true,self::VERT,true);
            $donnees=gzcompress($this->flux);
            $objets[]="<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents $contenu 0 R >>";
            $objets[]='<< /Length '.strlen($donnees)." /Filter /FlateDecode >>\nstream\n".$donnees."\nendstream";
        }
        $objets[2]='<< /Type /Pages /Count '.$n.' /Kids ['.implode(' ',$enfants).'] >>';
        $objets[]='<< /Title (ParcNet - Rapport reseau) /Author (ParcNet) >>';
        $info=count($objets);$taille=$info+1;
        $pdf="%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
        $index="xref\n0 $taille\n0000000000 65535 f \n";
        foreach ($objets as $id=>$objet) {
            $index.=sprintf("%010d 00000 n \n",strlen($pdf));
            $pdf.="$id 0 obj\n$objet\nendobj\n";
        }
        $debut=strlen($pdf);
        return $pdf.$index."trailer\n<< /Size $taille /Root 1 0 R /Info $info 0 R >>\nstartxref\n$debut\n%%EOF\n";
    }
}
