# Émulateur Minitel 1B

Un émulateur web sans dépendance du célèbre terminal Vidéotex français **Alcatel Minitel 1B**, développé en HTML, CSS et JavaScript pur. Il réunit un décodeur Vidéotex 40×25, un rendu écran cathodique (CRT), une synthèse sonore modem via Web Audio, un portail Télétel 3615 intégré avec des services connectés en direct, ainsi qu'une passerelle WebSocket pour joindre de vrais serveurs Minitel en ligne.

**Démo en ligne :** [https://noeespa.github.io/minitel-emulator/](https://noeespa.github.io/minitel-emulator/)

---

## Fonctionnalités

- **Moteur Vidéotex 40×25 (`videotex.js`)**
  - Codes de contrôle C0 (`FF`, `US`, `ESC`, `SO`/`SI`, `REP`, `CAN`, `CON`/`COFF`, `BEL`, `PRO1/2/3`, `CSI`)
  - Caractères accentués français et symboles spéciaux via les séquences `SS2`
  - Caractères semi-graphiques mosaïques G1 2×3 (modes jointif et disjoint)
  - Double hauteur, double largeur, taille 2×2, clignotement, soulignement et inversion vidéo
  - Bascule instantanée entre le mode **monochrome 8 niveaux de gris (Minitel 1B)** et le mode **8 couleurs Vidéotex**, avec effet scanlines et reflets CRT
- **Audio rétro Web Audio (`app.js`)**
  - Clics de touches, bip système, porteuse modem V.23 (1300/2100 Hz) et mélodie 8-bit au buzzer
- **Passerelle WebSocket**
  - Connexion directe aux vrais serveurs Minitel/Vidéotex via `wss://` (préconfiguré sur `wss://mntl.joher.com:2018`)
- **Zéro dépendance**
  - Fonctionne directement en ouvrant `index.html`, sans serveur local, sans compilation et sans clé API

---

## Services locaux intégrés (Portail 3615)

Tape le code d'un service sur l'écran d'accueil puis appuie sur **Entrée** (`ENVOI`) :

| Code | Service | Description |
| :--- | :--- | :--- |
| `METEO` | **3615 Météo** | Bulletin météo national français en direct + recherche pour n'importe quelle ville dans le monde avec prévisions à 3 jours et icônes semi-graphiques dynamiques |
| `NOEL` | **3615 Hallo Père Noël** | Ligne directe interactive avec compte à rebours, météo réelle de Rovaniemi (Laponie), sapin semi-graphique, certificat officiel des lutins et *Vive le vent* au buzzer |
| `WIKI` | **3615 Wiki** | Recherche Wikipédia FR en direct, formatée et paginée sur 40 colonnes |
| `BOURSE` | **3615 Bourse** | Taux de change BCE en temps réel (EUR) et cours live BTC, ETH, SOL avec variation 24h |
| `JEUX` | **3615 Jeux** | Jeu du Pendu jouable au clavier avec potence ASCII progressive |
| `3699` / `HEURE` | **3699 Horloge Parlante** | Heure exacte en double taille mise à jour chaque seconde, fuseaux horaires et top sonore |
| `3611` | **3611 Annuaire** | Annuaire électronique local filtrable par nom ou par ville |
| `DEMO` | **3615 Démo** | Écran de test complet : palette de couleurs, tailles de texte, clignotement, soulignement et modes mosaïques |

---

## Contrôles et raccourcis clavier

Tu peux cliquer sur les touches de fonction du Minitel ou utiliser directement ton clavier PC :

| Touche PC | Touche Minitel | Action |
| :--- | :--- | :--- |
| `Entrée` | **ENVOI** | Valider la saisie / confirmer |
| `Retour arrière` | **CORRECTION** | Effacer le dernier caractère |
| `Échap` | **SOMMAIRE** | Retourner au portail principal 3615 |
| `Tab` | **SUITE** | Page suivante / retour à la météo nationale |
| `Page préc.` | **RETOUR** | Page précédente |
| *(À l'écran)* | **RÉPÉTITION** | Rafraîchir l'écran / actualiser les données |
| *(À l'écran)* | **ANNULATION** | Vider le champ de saisie en cours |
| *(À l'écran)* | **GUIDE** | Rejouer la mélodie (sur 3615 Père Noël) |
| *(À l'écran)* | **CX / FIN** | Déconnexion / retour à l'accueil |

---

## Structure du projet

```text
minitel-emulator/
├── index.html    # Châssis Minitel, canvas CRT, barre WebSocket et clavier de fonctions
├── style.css     # Boîtier beige rétro, contour CRT, scanlines et voyants LED
├── videotex.js   # Décodeur du protocole Vidéotex 40×25 et moteur de rendu Canvas
└── app.js        # Synthétiseur Web Audio, passerelle WebSocket et services 3615 locaux
```

---

## Lancer en local

```bash
git clone [https://github.com/noeespa/minitel-emulator.git](https://github.com/noeespa/minitel-emulator.git)
cd minitel-emulator
```

Ouvre simplement `index.html` dans n'importe quel navigateur récent — aucun serveur local n'est nécessaire.

---

## APIs externes utilisées

Tous les services en direct s'appuient sur des APIs publiques gratuites et sans authentification :

- **Météo & Géocodage :** [Open-Meteo](https://open-meteo.com/)
- **Encyclopédie :** [API REST & OpenSearch Wikipédia (FR)](https://fr.wikipedia.org/api/rest_v1/)
- **Taux de change :** [Frankfurter (BCE)](https://www.frankfurter.app/)
- **Cours cryptomonnaies :** [API publique CoinGecko](https://www.coingecko.com/en/api)
