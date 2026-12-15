# AGENTS.md — CV web statique d'Olivier Dutoit

Instructions pour tout agent (Claude Code, Copilot…) qui travaille sur ce dépôt.

## Objectif

Publier un **CV en ligne sur une seule page HTML statique**, sémantique, responsive, accessible, bien référencée et rapide. Le projet suit le sujet [fabrice1618/cv_html_statique](https://github.com/fabrice1618/cv_html_statique). Il est noté selon la grille de [`grille_evaluation.md`](grille_evaluation.md) (copie de `prompt.md` du dépôt du sujet) : contenu, HTML sémantique, responsive, accessibilité, SEO, performance, validation, publication, auto-évaluation, confidentialité et qualité du dépôt. **Relire cette grille avant chaque étape importante** et viser le niveau 4 de chaque critère.

## Source du contenu

- `cv_base.md` est la **source de vérité** du contenu. Le site en est une mise en forme, jamais une réécriture.
- Ne rien inventer (dates, chiffres, intitulés). Si une info manque, demander.
- Le CV web est une lecture rapide : garder 3–4 expériences/projets mis en avant, formulés par résultats concrets.

## Confidentialité (non négociable)

`cv_base.md` contient des données personnelles qui **ne doivent jamais apparaître sur le site** ni dans le HTML, les commentaires ou les métadonnées :

- pas de numéro de téléphone ;
- pas d'adresse e-mail ;
- pas d'adresse postale (la ville/région suffit au maximum) ;
- pas d'âge ni de date de naissance.

Contact : **lien vers le profil GitHub uniquement** (texte explicite, ex. « Voir mon profil GitHub »). LinkedIn et le portfolio peuvent être liés.

## Stack et environnement

- **Site 100 % statique** : aucun backend, aucune étape de build, aucun Node/npm, **aucune dépendance externe** (pas de CDN, pas de webfont, pas d'image à télécharger pour la scène). On sert le dossier et ça marche.
- **HTML5** écrit à la main, **CSS local** dans `css/style.css` (variables de thème dans `:root`). Pas de framework JS ni CSS.
- **JavaScript** dans `js/rack3d.js` puis `js/app.js`, chargés avec `defer`, en **amélioration progressive** : sans JS, la page est un CV complet qui défile ; le lien PDF fonctionne. Le contenu ne dépend jamais du script. Seule exception, un petit script en ligne dans le `<head>` pose `html.js` (et `html.classic` si demandé) **avant le premier rendu** : la mise en page finale est là dès le départ, rien ne saute (CLS ≈ 0).
  - `js/app.js` dessine les façades de la **baie réseau** en SVG, définit câbles, couches et caméra, et pilote tout au **scroll** (boucle `requestAnimationFrame`) : caméra, câbles qui se branchent, paquets, tiroir console, révélations de texte, compteurs ;
  - `js/rack3d.js` est un **moteur WebGL2 écrit à la main** (aucune bibliothèque) qui affiche l'allée de datacenter dans un `canvas` décoratif (`aria-hidden`) ;
  - gère la bascule « CV classique » (`html.classic`, mémorisée dans `localStorage`, forcée par `?classique`, imposée à l'impression) et ouvre alors tous les projets (`details`).
- **Export PDF** : `cv-olivier-dutoit.pdf` est généré depuis la vue classique (voir « Régénérer le PDF »). Il doit tenir sur **une page A4** (impression sur deux colonnes) avec le **QR code** vers le site (`.print-qr`, SVG en ligne, visible seulement à l'impression). Le régénérer et le commiter à chaque modification du contenu.

### Organisation du CSS

- `css/style.css` est le seul fichier de style, dans cet ordre : variables `:root`, base, en-tête, mise en page, blocs et composants par section, scène datacenter (`canvas`, image de repli, étiquettes de la vue éclatée), points de rupture, couche JS (`.js`), vue classique (`html.classic`), préférences (`prefers-reduced-motion`, `forced-colors`), impression.
- Toute couleur de composant passe par une variable. Exceptions assumées : les matériels dessinés (métal, LED, câbles) et le fond de la scène.
- La vue classique et `@media print` doivent rester fonctionnelles : CV sur une colonne, sans décor.

### Arborescence

```
.
├─ index.html            # la page (seule page du site)
├─ css/style.css         # thème, composants, scène, vue classique, impression
├─ js/rack3d.js          # moteur WebGL2 de la scène (textures, caméra, câbles, LED)
├─ js/app.js             # façades SVG, scroll, câbles, vue classique (amélioration progressive)
├─ cv-olivier-dutoit.pdf # export PDF généré depuis la vue classique
├─ cv_base.md            # contenu source
├─ grille_evaluation.md  # grille de notation du sujet
├─ robots.txt
├─ sitemap.xml
├─ AGENTS.md
├─ CLAUDE.md             # charge AGENTS.md
└─ README.md             # consignes + section « Auto-évaluation »
```

### Tester en local

Servir le dossier (`python -m http.server 8000`) puis ouvrir http://localhost:8000. Aucune commande de build.

### Régénérer le PDF

Serveur local lancé, depuis la racine du dépôt (PowerShell) :

```powershell
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless=new --disable-gpu --no-pdf-header-footer --virtual-time-budget=3000 --print-to-pdf="$PWD\cv-olivier-dutoit.pdf" "http://localhost:8000/?classique"
```

Vérifier ensuite que le PDF ne contient ni e-mail, ni téléphone, ni adresse.

## Règles HTML

- `<html lang="fr">`, `<meta charset="utf-8">`, `<meta name="viewport" content="width=device-width, initial-scale=1">`.
- `<title>` descriptif (ex. « Olivier Dutoit — CV, alternant BTS SIO SISR ») et `<meta name="description">` pertinente.
- Structure : `header` → `main` (une `section` par bloc, chacune avec son titre) → `footer`. `nav` si ancres internes.
- **Un seul `<h1>`** (le nom). Hiérarchie sans saut : `h2` pour les sections, `h3` pour les entrées (poste, projet, diplôme).
- Balises adaptées : `ul/li` pour les listes, `time datetime="2025-09"` pour les dates, `article` pour une expérience ou un projet, `address` n'est **pas** utilisé (pas de coordonnées).
- Images : `alt` descriptif (ou `alt=""` si décorative), `width`/`height` renseignés, `loading="lazy"` hors premier écran.
- Liens : textes explicites (jamais « cliquez ici »), `rel="noopener noreferrer"` sur les `target="_blank"`.
- Indentation 2 espaces, attributs entre guillemets doubles, HTML valide W3C.

## Direction artistique : une baie réseau dans une allée de datacenter

Le CV d'un futur administrateur réseaux et systèmes est **câblé dans une baie**. Sur grand écran, une allée de datacenter occupe toute la fenêtre derrière le CV ; la baie du CV est au premier plan, à droite. Chaque section branche ses câbles au scroll et la caméra se place sur l'équipement concerné. Le décor est réaliste mais reste un décor : le texte du CV est toujours du HTML lisible, au-dessus.

Inspiration d'animation : les sites « scrollytelling » (objet 3D épinglé qui se transforme avec le défilement, grosse typographie avec un mot en italique coloré, textes qui apparaissent, compteurs). Rien n'est copié : formes, textes et code sont originaux.

### Palette (dans `:root` de `css/style.css`)

| Token | Valeur | Rôle |
|---|---|---|
| `--bg`, `--bg-2` | `#0b0f14`, `#0f151c` | fond (salle de nuit) |
| `--panel`, `--panel-2`, `--line` | `#151d27`, `#1b2530`, `#2a3542` | cartes, bordures |
| `--ink`, `--ink-muted` | `#e6edf3`, `#a3b3c2` | texte (muted ≥ 7:1 sur `--panel`) |
| `--accent` | `#6cb6ff` | liens, focus, mot en italique du titre |
| `--ok`, `--warn` | `#3fd27a`, `#ffb547` | LED et états (`[ OK ]`, `[ EN COURS ]`) |
| `--btn` | `#1f6feb` | bouton principal (texte blanc ≥ 4,5:1) |
| `--c-blue` … `--c-grey`, `--c-fiber` | couleurs de câbles | une couleur par famille de compétences, fibre cyan |

La vue classique force un thème clair.

### La baie (`js/app.js` + `js/rack3d.js`)

- **Baie 42U, 600 mm** : coordonnées SVG `x` de -40 à 520 (montants du châssis 40 de chaque côté, zone 19 pouces de 0 à 480), 1U = 44. Profondeur 1,78 × largeur (armoire 600 × 1070 mm). Unités du monde 3D = unités SVG (y vers le haut, z vers l'allée). Façades dessinées en SVG avec un catalogue de fonctions (`firewall`, `patchPanel`, `switchUnit`, `server`, `storage`, `kvm`, `ups`, `pdu`, `blank`, `brush`, `cableEntry`) : vis, oreilles, poignées, baies de disques, grilles hexagonales, étiquettes d'inventaire.
- **Matières sans fichier** : un grain de métal brossé est généré une fois dans un `canvas` (motif `pBrush`) ; dégradés, reflets et grilles font le reste. Sol, chemin de câbles et tôles sont procéduraux dans le shader.
- **Textures** : les SVG (cadre, équipements, goulottes, baies voisines) sont rastérisés **un par un** en textures (4096 px de haut au plus, mipmaps) pour ne jamais figer la page au chargement.
- **Couches** (`LAYERS`) : la texture des équipements est découpée en tranches qui avancent séparément (vue éclatée, tiroir console). Chaque équipement a un **châssis en volume** derrière sa façade (`boxes` : profondeur propre, serveurs profonds, panneaux fins), visible quand il sort.
- **Câbles** (`defineCables`) : un câble appartient à une section et se branche pendant qu'elle arrive (tracé qui s'allonge, prise qui s'enclenche, LED du port qui s'allume) :
  - Compétences : 6 cordons, un par famille (même couleur que la carte), du panneau de brassage au switch ;
  - Expériences : fibre montante switch → pare-feu, sur laquelle court le paquet ;
  - Projets : les **10 serveurs** (un par projet, `srv-01` à `srv-10`) et le NAS rejoignent le switch par le passe-câbles de droite ;
  - Formation : alimentation, onduleur → PDU → machines ;
  - Contact : fibre WAN qui monte par l'entrée de câbles vers le chemin de câbles, des paquets partent en continu.
- **Baie propre** (`route`, `ductsSVG`) : les câbles suivent des trajets droits à coins arrondis, passent dans les guide-câbles horizontaux (U4, U6) et dans les **goulottes à doigts** de chaque côté (dessinées devant les câbles, derrière la porte) ; aucun câble ne traverse le cadre. Les câbles sont des rubans en vrai 3D échantillonnés sur les tracés SVG ; une prise est dessinée aux deux bouts (`start`). La fibre WAN entre dans le passe-câbles à brosse (U1) et ressort par l'arrière du toit (presse-étoupe à brosse, collerette) jusqu'à la goulotte jaune du chemin de câbles, posé au-dessus de l'arrière de la rangée ; chaque baie voisine a la même remontée.
- **Doit marcher sur tous les PC** (à préserver) : pas de WebGL2 ou rendu logiciel sans GPU (`failIfMajorPerformanceCaveat`) → image plate de la baie câblée ; résolution adaptative (densité de pixels ≤ 1,5, baissée si les images arrivent à moins de ~22 i/s, puis repli sur l'image) ; au repos, seules les LED clignotent, redessinées 4 fois par seconde ; un seul `backdrop-filter`, limité à la pilule de l'en-tête (petite zone). Pendant la préparation des textures, un **loader** (spinner + pourcentage, `.rack-loader`) remplace la scène, qui apparaît en fondu une fois tout chargé ; le CV reste lisible pendant ce temps.
- **Profondeur** : un vrai tampon de profondeur ; la façade, les câbles (+5), les goulottes (+9) et la porte (+14) sont séparés en z, jamais coplanaires. La porte perforée est mélangée (alpha), pas découpée, et s'efface en fondu.
- **Caméra** (`CAM`) : une position par section (`x` sur l'écran, hauteur visée `fy`, zoom `s`, angles), interpolée en fin de section, plus une légère parallaxe à la souris.
- **Accueil épinglé** (`.hero-pin`, 300vh) : la porte perforée s'ouvre, puis **vue éclatée** des couches avec leurs étiquettes et la légende « Chaque U compte. », puis la baie se remonte et la visite commence. La porte s'efface ensuite.
- **Tiroir console** (Profil) : le tiroir KVM sort entièrement de la baie sur ses glissières (l'écran se relève devant, jamais à travers les serveurs), le profil s'y tape au fil du scroll, puis l'écran se rabat et le tiroir rentre avant la fin de la section.
- **Allée** : sol technique (dalles perforées de l'allée froide), chemin de câbles, et cinq **baies voisines qui ont chacune leur configuration** (`NEIGHBOURS` : stockage, à moitié vide, un seul serveur, calcul, réseau). Leurs LED sont fixes, certaines éteintes. Portes perforées : on voit le matériel au travers.
- **Accessibilité** : la scène est `aria-hidden` ; un clic sur un équipement mène à sa section (lancer de rayon sur la façade, `sectionOfU` ; souris seulement, la nav suffit au clavier).

### Typographie

Police système sans-serif ; grand titre d'accroche en graisse 800 avec un mot en italique serif (`Georgia`) couleur `--accent` ; libellés techniques en monospace système. Texte courant ≥ 16 px.

### Accessibilité propre au style

- Aucune couleur de câble ou de LED ne porte seule une information : chaque état a aussi un texte.
- Focus : contour `--accent` 2 px.
- `prefers-reduced-motion` : caméra fixe, câbles branchés d'un coup, pas de vue éclatée ni de tiroir, textes affichés sans animation.
- `forced-colors` : scène masquée.

### Responsive

Mobile-first, aucun scroll horizontal. Le bouton « CV classique » a toujours un libellé visible (court sous 1360 px).

- < 900 px : en-tête en une capsule compacte et sections dans une **barre d'onglets flottante en bas**, à portée du pouce (style iOS).
- **Téléphones et tablettes en portrait** : l'allée en WebGL occupe tout l'écran derrière le CV. Chaque section commence par une ouverture (`--gap`, 54 vh) où la caméra cadre l'équipement (baie centrée dans le haut de l'écran : décalage optique vertical, zoom adapté à la largeur), puis son texte défile par-dessus sur un fond sombre. Porte et vue éclatée se jouent pendant le premier écran de défilement ; câbles, paquets et tiroir console comme sur ordinateur. Sans WebGL2 : image fixe de la baie en haut de l'écran.
- Téléphones à l'horizontale (≤ 559 px de haut) : CV à gauche, baie en WebGL dans une colonne fixe à droite (40 vw), onglets sur une ligne.
- **Allée plein écran** : ≥ 1100 px, ou ≥ 900 px à l'horizontale et ≥ 560 px de haut (tablettes) : allée en WebGL derrière le CV (colonne de 600 px, 54 vw sur tablette, assombrie pour la lisibilité), en-tête flottant en pilule de verre dépoli (une ligne, centrée). Sous 860 px de haut, l'accueil épinglé est compacté pour tenir dans la fenêtre.

## Validation avant livraison

1. W3C : https://validator.w3.org/ — 0 erreur.
2. Outiref : https://www.outiref.fr/ — H1 unique, hiérarchie correcte.
3. PageSpeed (mobile) : https://pagespeed.web.dev/?hl=fr — viser ≥ 90 partout.
4. Test clavier (Tab) et rendu à 375 px de large.

Reporter résultats et corrections (V1 → finale) dans la section « Auto-évaluation » du `README.md`.

## Commits

Format [Conventional Commits](https://www.conventionalcommits.org/), **en anglais**, courts et à l'impératif :

```
<type>: <what was done>
```

- Une seule ligne de 72 caractères max, minuscule après le préfixe, sans point final.
- Un corps (après une ligne vide) seulement si le « pourquoi » n'est pas évident.
- Un commit = un changement cohérent.

| Type | Usage |
|---|---|
| `feat` | nouvelle section ou fonctionnalité visible |
| `fix` | correction (bug, erreur W3C, contraste, lien cassé) |
| `style` | mise en forme / design sans changer le contenu |
| `content` | modification du texte du CV |
| `perf` | optimisation (images, CSS, chargement) |
| `a11y` | amélioration d'accessibilité |
| `refactor` | restructuration du code sans changement visible |
| `docs` | README, AGENTS.md, auto-évaluation |
| `chore` | outillage, dépendances, config, `.gitignore` |

Exemples :

```
feat: add projects section with infrastructure highlights
fix: correct heading hierarchy in experience section
perf: convert profile picture to webp
chore: set up tailwind cli build scripts
docs: add pagespeed results to self-assessment
```

### Code écrit par un agent IA

Si un agent IA a écrit ou modifié tout ou partie du contenu du commit, l'indiquer **obligatoirement** en dernière ligne du message avec un trailer `Co-Authored-By` qui nomme l'agent **et** le modèle exact :

```
Co-Authored-By: <Agent> (<modèle>) <adresse noreply>
```

```
feat: add skills section with tailwind grid layout

Co-Authored-By: Claude Code (Claude Opus 5) <noreply@anthropic.com>
```

- Utiliser le nom réel de l'agent et du modèle en cours d'exécution, jamais un nom deviné ou recopié d'un ancien commit.
- Plusieurs agents/modèles → une ligne `Co-Authored-By` par agent.
- Commit entièrement écrit à la main → pas de trailer.

Ne jamais commiter ni pousser sans que l'utilisateur le demande.
