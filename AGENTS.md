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

- **Consigne du TP : tout dans un seul fichier HTML, sans CSS ni JavaScript.**
- **HTML5** écrit à la main dans `index.html`, affiché avec le rendu par défaut du navigateur : aucune balise `<style>`, aucun attribut `style`, aucune feuille de style, aucune balise `<script>`, aucune image, aucune dépendance externe, aucun build.
- Pas d'élément purement décoratif : sans CSS, tout ce qui est dans le HTML s'affiche.
- **Export PDF** : `cv-olivier-dutoit.pdf` est l'impression de la page par le navigateur (voir « Régénérer le PDF »). Le régénérer et le commiter à chaque modification du contenu.

### Arborescence

```
.
├─ index.html            # la page (seule page du site)
├─ cv-olivier-dutoit.pdf # export PDF de la page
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
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless=new --disable-gpu --no-pdf-header-footer --user-data-dir="$env:TEMP\edge-pdf" --print-to-pdf="$PWD\cv-olivier-dutoit.pdf" "http://localhost:8000/"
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

## Accessibilité et responsive sans CSS

- La balise `viewport` suffit pour qu'aucun défilement horizontal n'apparaisse à 375 px : pas de tableau ni de ligne trop longue.
- Lien d'évitement « Aller au contenu » en premier, navigation par ancres, focus par défaut du navigateur.
- Les liens qui ouvrent un nouvel onglet l'indiquent dans leur texte (« (nouvel onglet) »).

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
