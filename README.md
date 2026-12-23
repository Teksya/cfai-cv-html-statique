# CV web statique Olivier Dutoit

En ligne : https://teksya.github.io/cfai-cv-html-statique/ — [PageSpeed Insights (mobile)](https://pagespeed.web.dev/report?url=https%3A%2F%2Fteksya.github.io%2Fcfai-cv-html-statique%2F&hl=fr&form_factor=mobile)

CV en ligne sur une seule page HTML, **sans CSS ni JavaScript** : un seul fichier `index.html`, affiché avec le rendu par défaut du navigateur. Réalisé dans le cadre du sujet [cv_html_statique](https://github.com/fabrice1618/cv_html_statique).

## Stack

- HTML5 sémantique écrit à la main, dans un seul fichier `index.html`
- Aucune feuille de style, aucun script, aucune image, aucune dépendance externe, aucun build

## Contenu

- En-tête : nom (`h1`), poste visé, navigation par ancres vers chaque section et lien vers le PDF.
- Sections `Compétences`, `Expériences`, `Projets`, `Formation`, `Profil`, `Me contacter`, chacune avec son `h2`.
- Contact par les profils GitHub et LinkedIn et le portfolio uniquement.
- Le PDF `cv-olivier-dutoit.pdf` est l'impression de la page par le navigateur.

## Lancer en local

```powershell
python -m http.server 8000
```

Puis ouvrir http://localhost:8000. La commande pour régénérer le PDF est dans [AGENTS.md](AGENTS.md#régénérer-le-pdf).

## Structure

```
index.html            page unique (HTML seul)
cv-olivier-dutoit.pdf export PDF du CV
robots.txt, sitemap.xml référencement
cv_base.md            contenu source du CV
grille_evaluation.md  grille de notation du sujet
AGENTS.md             consignes pour les agents IA
```

## Auto-évaluation

Site testé : https://teksya.github.io/cfai-cv-html-statique/ (PageSpeed relevé le 14 décembre 2026). Les cases « à relever » sont à compléter avec les captures des outils en ligne.

### Résultats des validateurs

| Outil | Avant corrections | Version finale |
|---|---|---|
| [W3C Nu HTML Checker](https://validator.w3.org/nu/?doc=https%3A%2F%2Fteksya.github.io%2Fcfai-cv-html-statique%2F) | 1 erreur : espaces non encodés dans l'URL de la favicon | 0 erreur, 0 avertissement |
| [Outiref](https://www.outiref.fr/) | — | à relever (un seul `h1`, hiérarchie `h1` → `h2` → `h3` sans saut, vérifiée dans le code) |
| [PageSpeed mobile](https://pagespeed.web.dev/report?url=https%3A%2F%2Fteksya.github.io%2Fcfai-cv-html-statique%2F&hl=fr&form_factor=mobile) | Performance 77, Accessibilité 100, Bonnes pratiques 100, SEO 100 (CLS 0,616 ; FCP 0,9 s ; LCP 1,0 s ; TBT 30 ms) | Performance 100, Accessibilité 100, Bonnes pratiques 100, SEO 100, Navigation agentique 2/2 (CLS 0 ; FCP 1,0 s ; LCP 1,1 s ; TBT 20 ms) |
| [PageSpeed ordinateur](https://pagespeed.web.dev/report?url=https%3A%2F%2Fteksya.github.io%2Fcfai-cv-html-statique%2F&hl=fr&form_factor=desktop) | Performance 100, Accessibilité 96, Bonnes pratiques 100, SEO 100, Navigation agentique 1/2 (CLS 0,031 ; FCP 0,3 s ; LCP 0,3 s ; TBT 0 ms) | Performance 100, Accessibilité 100, Bonnes pratiques 100, SEO 100, Navigation agentique 2/2 (CLS 0,032 ; FCP 0,2 s ; LCP 0,3 s ; TBT 0 ms) |

### Journal des corrections (V1 → finale)

| Problème constaté | Cause | Correction | Impact mesuré |
|---|---|---|---|
| V1 (thème « rue en papier découpé ») trop lourde | un seul `index.html` de 309 ko, police embarquée en base64 | HTML, CSS et JS séparés, polices système, aucune image téléchargée | 309 ko → 97 ko (26 ko compressés) ; version finale avec le moteur 3D : 131 ko (39 ko compressés) |
| Scène 3D en CSS qui scintille et saccade | plans superposés à la même profondeur, scène recalculée à chaque image | moteur WebGL2 écrit à la main avec tampon de profondeur ; redessin seulement quand la vue change ; résolution adaptative ; image fixe sans GPU ou sur PC lent | plus de scintillement ; au repos, 4 rendus par seconde (LED) au lieu de 60 |
| Décalage de mise en page (CLS 0,616 sur PageSpeed mobile) | `app.js`, chargé en différé, ajoutait l'image de la baie après le premier affichage : le CV descendait d'environ 500 px | un petit script dans le `<head>` pose les classes de mise en page avant le premier rendu | le titre `h1` passait de y = 286 px à y = 785 px ; il est maintenant à 785 px dès le départ (décalage résiduel mesuré en local : 0,003) ; PageSpeed mobile : CLS 0,616 → 0, Performance 77 → 100 |
| Lien du nom sans nom accessible sur ordinateur (Accessibilité 96, Navigation agentique 1/2) | entre 900 et 1499 px, le nom du lien de l'en-tête était masqué par `display: none`, donc retiré de l'arbre d'accessibilité | texte masqué visuellement seulement (technique `.vh`), toujours lu par les lecteurs d'écran | lien nommé « Olivier Dutoit baie SISR · Saint-Étienne » à 1350 px ; PageSpeed ordinateur : Accessibilité 96 → 100, Navigation agentique 1/2 → 2/2 |
| Erreur W3C sur la favicon | espaces dans l'URL `data:` du SVG | espaces encodés en `%20` | 1 erreur → 0 |
| Fichiers inutiles publiés | restes de l'ancienne scène 3D (`js/scene3d.js`, 5 textures `img/*.webp`) | fichiers supprimés | 416 ko de moins dans le dépôt et sur le site |
| Barre de défilement horizontale et en-tête coupé (« Contact ») sur grand écran | la capsule était limitée à 1440 px alors que son contenu en fait 1500 avec le nom, affiché dès 1500 px de large | capsule à la largeur de son contenu, nom affiché à partir de 1600 px, onglets qui défilent dans la capsule si le navigateur est zoomé | aucun débordement de 375 à 2400 px |
| Vue classique qui défile mal sur grand écran, accueil figé par-dessus le CV | l'accueil gardait sa hauteur de 300vh et son bloc épinglé (`sticky`) de la vue baie | accueil remis à sa hauteur naturelle et non épinglé en vue classique ; au changement de vue, la page reste sur la section lue | accueil : 2580 px → 628 px, page : 6125 px → 4173 px à 1530 px de large |
| Écrans atypiques : boutons de l'accueil coupés sur portable 1366 × 768, aucun contenu au premier écran sur téléphone à l'horizontale, en-tête sur deux lignes en 1024 px | accueil épinglé dimensionné pour des écrans hauts ; image de la baie et barre d'onglets trop hautes pour 390 px ; onglets trop larges entre 900 et 1099 px | accueil compacté quand l'écran fait moins de 860 px de haut ; sur téléphone à l'horizontale, image de la baie masquée et onglets sur une ligne ; ports masqués dans les onglets entre 900 et 1099 px | testé de 667 × 375 à 2560 × 1080 : boutons visibles dès le premier écran, nom visible à 214 px sur 390 à l'horizontale, aucun débordement |
| 3D perdue sur téléphone et tablette, bouton CV classique réduit à une icône | sous 1100 px de large, la scène WebGL était remplacée par une image ; libellé du bouton masqué sous 1360 px | allée 3D plein écran sur tous les formats : derrière le CV dès 900 px à l'horizontale, en fond avec une ouverture par section sur téléphone et tablette en portrait, en colonne sur téléphone à l'horizontale ; caméra recadrée (décalage optique vertical, zoom selon la largeur) ; libellé court « CV classique » toujours visible | 3D active de 360 × 740 à 2560 × 1080 ; en-tête et onglets entiers, aucun débordement ; image fixe gardée sans WebGL2 |
| Sur téléphone, coupure nette entre le texte et la scène, ouvertures qui montrent le sol | fond du texte arrêté net en bas de section ; caméra visant toujours le haut de l'écran, et passant sous le sol en contre-plongée une fois reculée | fond qui s'estompe en bas de chaque section ; caméra visant l'ouverture la plus visible (l'équipement suit la page) et jamais en contre-plongée sur petit écran | chaque ouverture montre son équipement (brassage, fibre, serveurs, onduleur, console, WAN) à 390 × 844 |
| Site peu intuitif : on ne comprend pas tout de suite qu'il faut faire défiler | l'accueil épinglé bouge à peine la page, et l'indication était une ligne de texte discrète, masquée sur les écrans peu hauts | indication fixe « Faites défiler pour ouvrir la baie » avec une flèche animée, cliquable (avance d'un écran), qui rebondit vers le bas après 4 s sans défilement et disparaît à la fin de l'accueil | visible dès le premier écran de 390 × 844 à 1920 × 1080 ; trois clics suffisent pour traverser l'accueil sur ordinateur |
| La scène 3D se bloque quand on fait défiler très vite | les sauts de défilement provoquent des images ponctuellement lentes (50 ms) ; le moteur les comptait comme une machine trop lente, baissait la qualité puis remplaçait la 3D par l'image fixe ; la caméra sautait d'une position à l'autre | qualité jugée sur la moyenne des images sur environ 2,5 s (les à-coups brefs ne comptent plus) ; la caméra glisse vers sa position au lieu d'y sauter | six allers-retours de la page à 500 px par image : 3D toujours affichée, pleine résolution, aucune erreur |
| PDF de 3 pages, sans lien vers le site | mise en page d'impression sur une colonne, avec toutes les descriptions en grand | impression sur deux colonnes en A4, titres resserrés, contact remplacé par un QR code vers le site et le lien GitHub en en-tête | 3 pages → 1 page A4 (export et Ctrl+P depuis la vue baie) ; toujours ni e-mail, ni téléphone, ni adresse |
| Consigne du TP : tout dans un fichier HTML, sans CSS ni JavaScript | la version « baie réseau 3D » reposait sur `css/style.css`, `js/app.js` et `js/rack3d.js` (147 ko) | page réécrite en HTML seul ; `css/` et `js/` supprimés ; décor (baie, LED, ports, QR code) retiré, contenu du CV inchangé | 4 fichiers → 1 ; PDF imprimé avec le rendu par défaut : 1 page → 5 pages |
| En-tête trop chargé sur mobile | navigation en haut, sur plusieurs lignes | capsule compacte en haut, barre d'onglets flottante en bas | aucun défilement horizontal à 375 px et 768 px |
| Contrastes à vérifier | texte secondaire gris sur fond sombre | couleurs recalculées | texte secondaire ≥ 7:1 sur les cartes (AA) |
| Référencement | données de base seulement | `sitemap.xml` et URL canonique (les données structurées JSON-LD et `theme-color` ont été retirés avec le passage au HTML seul) | SEO 100 sur PageSpeed |

### Tests manuels

- Clavier : à relever (lien d'évitement, navigation, focus visible par défaut du navigateur).
- Largeur 375 px : texte qui se replie, aucun défilement horizontal (balise `viewport`).
- Confidentialité : ni e-mail, ni téléphone, ni adresse, ni âge dans le HTML et dans le PDF ; contact par le profil GitHub.

### Limites connues

- Sans CSS, la mise en page est celle du navigateur : pas de colonnes, pas de thème, et le PDF fait 5 pages au lieu d'une.
- Les scores PageSpeed et W3C ci-dessus concernent la version précédente : à relever de nouveau.
- GitHub Pages impose un cache de 10 minutes sur tous les fichiers : non modifiable.
- `robots.txt` n'est lu qu'à la racine d'un domaine : sur une page de projet GitHub, il est ignoré (sans conséquence).
