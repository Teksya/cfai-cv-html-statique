# CV web statique Olivier Dutoit

En ligne : https://cv.olivier-dutoit.fr — [PageSpeed Insights (mobile)](https://pagespeed.web.dev/analysis/https-cv-olivier-dutoit-fr/ba67vr7dkt?hl=fr&form_factor=mobile)

CV en ligne sur une seule page HTML, présenté comme un parcours de **chambres de test** façon jeu de puzzle à portails (hommage à Portal 2) qui se termine **sur la Lune**. Réalisé dans le cadre du sujet [cv_html_statique](https://github.com/fabrice1618/cv_html_statique).

## Stack

- HTML5 sémantique, écrit à la main
- CSS local uniquement (`css/style.css`) : aucune dépendance externe, aucun build, aucun backend, aucune webfont
- JavaScript vanilla en amélioration progressive (`js/app.js`), et un moteur de rendu **WebGL2 écrit à la main** (`js/scene3d.js`, ≈ 25 ko, aucune bibliothèque)

## Concept

- **On joue le CV niveau par niveau, sans scroll** : chaque section est une chambre de test (00 accueil → 06 contact) qui occupe l'écran. En bas, une vraie énigme à mécaniques de jeu de portails : poser deux portails reliés pour faire passer le cube par-dessus une vitre, rediriger un pont de lumière à travers des portails, viser un récepteur avec un laser, doser une plaque de propulsion, combiner gel orange (vitesse) et gel bleu (rebond). On prépare, on déclenche (bouton ou **E**) ; un échec donne un indice et on recommence. **Les informations du CV sont la récompense** : tant que l'énigme n'est pas résolue, elle occupe toute la salle et les panneaux restent dans le mur ; résolue, ils en sortent et la porte s'ouvre. Un lien discret « Passer l'énigme » (et le bouton « CV classique ») garde le CV lisible sans jouer.
- **Rendu 3D réaliste en WebGL** : éclairage par les néons du plafond, ombres portées, sol brillant qui reflète les lumières, lumière colorée des portails sur les murs, et de **vrais portails** à travers lesquels on voit la salle depuis l'autre portail. Le moteur habille le DOM au pixel près : les éléments restent cliquables, utilisables au clavier et lisibles par un lecteur d'écran. Sans WebGL2, la version CSS 3D ci-dessous prend le relais.
- **Salles en 3D CSS (repli, sans bibliothèque)** : murs, sol et plafond en perspective ; la caméra suit la souris ou l'inclinaison du téléphone ; les plaques du CV sont des panneaux muraux qui sortent du mur sur des bras articulés et bougent toutes seules, des dalles du mur avancent et reculent ; les portails sont montés sur les murs ; le cube posé au sol s'attrape et se fait tourner ; on avance dans la salle à chaque changement de niveau.
- Navigation libre : menu des niveaux, flèches ← →, PageUp/PageDown, bouton Précédent du navigateur.
- Décor réaliste en CSS/SVG, sans image : panneaux muraux biseautés, champs d'énergie, grilles de sol, portails au bord en flamme (filtre SVG) qui laissent voir l'autre côté.
- Final : le plafond de la dernière chambre est éventré, on sort sur la Lune avec la Terre dans le ciel.
- Chaque changement de niveau passe par un portail orange qui s'ouvre là où l'on a cliqué.
- Un narrateur commente chaque chambre (textes originaux).
- Bouton fixe en haut à gauche **« Afficher le CV classique »** : même contenu en mise en page sobre sur une colonne (mémorisé dans le navigateur, ou via `?classique`).
- **« Exporter en PDF »** : télécharge `cv-olivier-dutoit.pdf`, généré depuis la vue classique. L'impression du navigateur bascule aussi en vue classique.
- Sans JavaScript (et en vue classique), le CV est une page normale qui défile : tout le contenu reste affiché et lisible.
- Accessibilité : lien d'évitement, navigation clavier, `aria-current` sur la chambre courante, contrastes AA, `prefers-reduced-motion` (animations et flamme SVG coupées), `forced-colors`.
- Thème clair / sombre selon `prefers-color-scheme`.

Aucun logo, nom ni élément graphique du jeu n'est repris : projet personnel non affilié. Les matières (béton, métal, usure du sol) sont des textures libres CC0 d'[ambientCG](https://ambientcg.com) : Concrete034, MetalPlates006 et Tiles015, converties en WebP (≈ 360 ko, chargées seulement en mode jeu).

## Lancer en local

```powershell
python -m http.server 8000
```

Puis ouvrir http://localhost:8000. La commande pour régénérer le PDF est dans [AGENTS.md](AGENTS.md#régénérer-le-pdf).

## Structure

```
index.html            page unique
css/style.css         thème, composants, vue classique, impression
js/app.js             jeu : niveaux, énigmes, caméra, vue classique
js/scene3d.js         moteur de rendu WebGL2 fait main
img/                  textures WebP du rendu (CC0, ambientCG)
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
  - V1 (thème « rue en papier découpé ») : un seul fichier `index.html` de 309 ko avec police embarquée en base64 → refonte en HTML/CSS/JS séparés, sans webfont (≈ 65 ko au total, 16 ko compressés).
  - Données structurées `Person` (JSON-LD), `sitemap.xml`, `theme-color` clair/sombre.
  - Contrastes vérifiés par calcul : tous les couples texte/fond ≥ 5,7:1 (AA).
  - Animations SVG des portails mises en pause hors écran (CPU mobile).
  - …
