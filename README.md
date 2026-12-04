# CV web statique Olivier Dutoit

En ligne : https://teksya.github.io/cfai-cv-html-statique/ — [PageSpeed Insights (mobile)](https://pagespeed.web.dev/report?url=https%3A%2F%2Fteksya.github.io%2Fcfai-cv-html-statique%2F&hl=fr&form_factor=mobile)

CV en ligne sur une seule page HTML : le CV d'un futur administrateur réseaux et systèmes, **câblé dans une baie réseau en 3D** au fil du défilement. Réalisé dans le cadre du sujet [cv_html_statique](https://github.com/fabrice1618/cv_html_statique).

## Stack

- HTML5 sémantique, écrit à la main
- CSS local uniquement (`css/style.css`) : aucune dépendance externe, aucun build, aucun backend, aucune webfont, aucune image
- JavaScript vanilla en amélioration progressive : la baie est dessinée en SVG (`js/app.js`) et affichée par un moteur WebGL2 écrit à la main (`js/rack3d.js`, sans bibliothèque) ; sans WebGL2 ou sur un PC trop lent, une image de la baie câblée prend le relais

## Concept

- Sur grand écran, une **allée de datacenter** occupe la fenêtre derrière le CV : sol technique, chemin de câbles, baies voisines qui ont chacune leur configuration, vues à travers leurs portes perforées.
- **Accueil épinglé** : en défilant, la porte de la baie s'ouvre, puis vue éclatée de ses équipements couche par couche (« Chaque U compte. »).
- **Chaque section branche ses câbles** et la caméra se place sur l'équipement concerné :
  - Compétences : six cordons de brassage, un par famille, de la même couleur que la carte ;
  - Expériences : un `traceroute` ; un paquet descend le câble à côté des expériences et remonte la fibre dans la baie ;
  - Projets : chaque projet est un serveur physique de la baie (`srv-01` à `srv-10`) qui se branche au switch ; dans la page, on ouvre chaque serveur pour lire le projet ;
  - Formation : l'alimentation (onduleur, PDU), présentée comme un journal de démarrage ;
  - Profil : le tiroir de la console KVM sort, l'écran se relève et le profil s'y tape ;
  - Contact : la fibre WAN monte vers Internet, des paquets partent en continu ; terminal avec les liens.
- Grand titre avec mot en italique, compteurs, textes qui apparaissent, en-tête flottant.
- Bouton **« Afficher le CV classique »** : même contenu en page sobre (mémorisé, ou `?classique`). **« Exporter en PDF »** : `cv-olivier-dutoit.pdf`, généré depuis la vue classique.
- Sans JavaScript, ou en vue classique, le CV est une page normale qui défile. Sur mobile, la baie est une image câblée en haut de page.
- Accessibilité : lien d'évitement, navigation clavier, `aria-current` sur la section courante, contrastes AA, `prefers-reduced-motion` (caméra fixe, câbles déjà branchés), `forced-colors`.

## Lancer en local

```powershell
python -m http.server 8000
```

Puis ouvrir http://localhost:8000. La commande pour régénérer le PDF est dans [AGENTS.md](AGENTS.md#régénérer-le-pdf).

## Structure

```
index.html            page unique
css/style.css         thème, composants, vue classique, impression
js/rack3d.js          moteur WebGL2 de la scène
js/app.js             façades SVG, scroll, câbles, vue classique
cv-olivier-dutoit.pdf export PDF du CV
robots.txt, sitemap.xml référencement
cv_base.md            contenu source du CV
grille_evaluation.md  grille de notation du sujet
AGENTS.md             consignes pour les agents IA
```

## Auto-évaluation

_À compléter._

- W3C : …
- Outiref : …
- PageSpeed (mobile) : Performance …, Accessibilité …, Bonnes pratiques …, SEO …
- Améliorations V1 → finale :
  - V1 (thème « rue en papier découpé ») : un seul fichier `index.html` de 309 ko avec police embarquée en base64 → refonte en HTML/CSS/JS séparés, sans webfont ni image (≈ 97 ko au total, 26 ko compressés).
  - Données structurées `Person` (JSON-LD), `sitemap.xml`, `theme-color`.
  - Contrastes vérifiés par calcul : texte secondaire ≥ 7:1 sur les cartes (AA).
  - La scène 3D n'est construite qu'en mode baie (jamais en vue classique ni à l'impression) ; le grain de métal est généré dans un `canvas` au lieu d'être téléchargé.
  - …
