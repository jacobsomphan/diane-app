# Diane

Diane est un logiciel de surveillance d'examen. Ce dépôt ne contient que son serveur, qui gère les comptes, les classes, les examens, les sessions d'examen et les journaux d'activité des étudiants.

Une page de test permet d'essayer le serveur Diane sans ce client.

## Aperçu de Diane

Les images ci-dessous montrent la page de test avec les données de démonstration.

### Connexion

![Écran de connexion avec les onglets Étudiant et Enseignant](server/docs/images/connexion.png)

### Examen en cours (étudiant)

![Examen de démonstration en cours, avec le compte à rebours](server/docs/images/session.png)

### Rapport d'examen (enseignant)

![Rapport d'examen avec le détail des événements d'un étudiant](server/docs/images/rapport.png)

### Gestion des classes et des examens (enseignant)

![Formulaires de gestion des classes, des étudiants et des examens](server/docs/images/gestion.png)

## Fonctionnalités de Diane

- Connexion avec un jeton JWT et rôles étudiant et enseignant
- Consultation des classes, des examens disponibles et de leur configuration (sites bloqués, applications autorisées)
- Sessions d'examen : démarrage, signal de présence, fin et reprise après une interruption
- Fermeture automatique à la fin du temps, avec un avis envoyé au client Diane par Socket.io
- Réception des journaux d'événements et suppression automatique des anciens journaux
- Rapport d'examen et détail des événements pour l'enseignant
- Gestion des étudiants, des classes, des inscriptions, des examens et de leur configuration

## Technologies

| Technologie | Utilisation |
|---|---|
| [NestJS 12](https://docs.nestjs.com/) | Cadre du serveur Diane (Node.js et TypeScript) |
| [PostgreSQL](https://www.postgresql.org/docs/) | Base de données |
| [Prisma 7](https://www.prisma.io/docs) | Accès à la base de données et migrations, avec l'adaptateur `pg` |
| [Passport](https://docs.nestjs.com/recipes/passport) et [JWT](https://docs.nestjs.com/security/authentication) | Authentification |
| [bcrypt](https://github.com/kelektiv/node.bcrypt.js) | Hachage des mots de passe |
| [class-validator](https://github.com/typestack/class-validator) | Validation des requêtes |
| [Socket.io](https://socket.io/docs/v4/) | Avis envoyés par le serveur Diane au client Diane |
| [@nestjs/schedule](https://docs.nestjs.com/techniques/task-scheduling) | Tâches périodiques |
| [Jest](https://jestjs.io/docs/getting-started) et [Supertest](https://github.com/forwardemail/supertest) | Tests |

## Installation de Diane

### Prérequis

- Node.js 24.9 ou plus récent (testé avec la version 24.13)
- PostgreSQL, démarré (testé avec la version 18)
- Git

### Étapes

1. Cloner le dépôt et ouvrir son dossier dans un terminal.

2. Installer les dépendances :

   ```bash
   npm ci
   ```


3. Copier le fichier `.env.example` sous le nom `.env`, puis adapter les valeurs :

   | Variable | Rôle |
   |---|---|
   | `DATABASE_URL` | Adresse de la base de données PostgreSQL, avec l'utilisateur et le mot de passe. Créer d'abord une base de données vide. |
   | `JWT_SECRET` | Longue chaîne aléatoire qui signe les jetons. Le serveur Diane ne démarre pas sans elle. |
   | `LOG_RETENTION_DAYS` | Nombre de jours de conservation des journaux (90 par défaut). |

4. Générer le client Prisma (dans `src/generated/prisma`) :

   ```bash
   npx prisma generate
   ```

5. Créer les tables :

   ```bash
   npx prisma migrate deploy
   ```

6. Ajouter les données de démonstration :

   ```bash
   npx prisma db seed
   ```

   > **Attention :** cette commande efface toutes les données de la base avant d'ajouter les données de démonstration. On peut donc relancer la commande afin de réinitialiser notre BD.

7. Démarrer le serveur Diane :

   ```bash
   npm run start:dev
   ```

   Le serveur Diane répond à l'adresse `http://localhost:3000`.

## Comptes de démonstration de Diane

Tous les comptes ont le mot de passe `password123`.

| Rôle | Courriel |
|---|---|
| Enseignant | `prof.dupont@example.edu`, `prof.tremblay@example.edu` |
| Étudiant | `student0@example.edu` à `student39@example.edu` |

L'« Examen de démonstration » dure 2 minutes et permet 10 tentatives par étudiant.

## Essayer Diane

### Page de test de Diane

Ouvrir `http://localhost:3000/test.html`. Cette page a été générée avec l'aide de l'IA pour permettre des essais visuels rapides. Elle n'est pas offerte lorsque `NODE_ENV` vaut `production`.

Scénario de démonstration :

1. Se connecter comme étudiant et choisir l'examen de démonstration.
2. Commencer l'examen, puis simuler de l'activité avec les boutons.
3. Attendre la fin du temps : le serveur Diane ferme la session.
4. Se connecter comme enseignant et consulter le rapport du même examen.

### Fichier `api.http`

Le fichier `api.http` contient des requêtes et le code attendu pour chacune. Il s'utilise avec l'extension [REST Client](https://marketplace.visualstudio.com/items?itemName=humao.rest-client) de Visual Studio Code. Les requêtes doivent être envoyées dans l'ordre, car certaines utilisent la réponse d'une requête précédente.

### Pour visualiser le contenu de la base de données

```bash
npx prisma studio
```

## API de Diane

Toutes les routes, sauf `GET /` et `POST /auth/login`, exigent l'en-tête `Authorization: Bearer <jeton>`.

| Méthode et route | Accès | Description |
|---|---|---|
| `POST /auth/login` | Public | Connexion, retourne un jeton |
| `GET /auth/profile` | Connecté | Profil de l'utilisateur |
| `GET /classes` | Connecté | Ses classes |
| `GET /classes/:classId/exams` | Membre de la classe | Examens (seulement ceux en cours pour un étudiant) |
| `GET /exams/:examId/config` | Membre de la classe | Configuration d'un examen |
| `POST /exams/:examId/sessions` | Membre de la classe | Démarre ou reprend une session |
| `GET /sessions/current` | Connecté | Session en cours |
| `POST /sessions/:sessionId/heartbeat` | Propriétaire de la session | Signal de présence |
| `POST /sessions/:sessionId/logs` | Propriétaire de la session | Envoi d'un lot d'événements |
| `POST /sessions/:sessionId/end` | Propriétaire de la session | Termine la session |
| `GET /exams/:examId/report` | Enseignant de la classe | Rapport de l'examen |
| `GET /sessions/:sessionId/logs` | Enseignant de la classe | Détail des événements |
| `GET /students`, `GET /students/:id` | Enseignant | Consultation des étudiants |
| `POST /students` | Enseignant | Ajout d'un étudiant |
| `DELETE /students/:id` | Enseignant concerné | Suppression d'un étudiant |
| `POST /classes` | Enseignant | Création d'une classe |
| `POST /classes/:classId/students` | Enseignant de la classe | Inscription d'un étudiant (par courriel) |
| `DELETE /classes/:classId/students/:studentId` | Enseignant de la classe | Retrait d'un étudiant |
| `POST /exams` | Enseignant de la classe | Création d'un examen |
| `PUT /exams/:examId/config` | Enseignant de la classe | Configuration d'un examen |

## Règles principales

- Le serveur Diane revérifie les droits à chaque demande : inscription, période de l'examen et tentatives restantes.
- Un étudiant ne peut avoir qu'un examen en cours à la fois.
- Une session se termine après la durée de l'examen ou à la date de fin de l'examen, selon la première échéance.
- Un étudiant dont le poste s'arrête reprend la même session, sans temps ni tentative supplémentaire.
- Un enseignant peut essayer les examens de ses classes en tout temps. Ces essais n'apparaissent pas dans les rapports.
- Un enseignant ne peut pas supprimer un étudiant qui suit des cours, ou a un historique, avec un autre enseignant.

## Pour le développement du client Diane

Les routes d'une session exigent, en plus du jeton JWT, l'en-tête `X-Session-Token` avec la valeur `sessionToken` reçue au démarrage. Elles sont `heartbeat`, `end` et l'envoi des journaux.

**Signal de présence:** la spécification ne fixe pas d'intervalle. Il reste à le définir dans le client Diane. L'intervalle de 10 secondes de la page de test sert uniquement aux essais.

**Fin du temps:** le client Diane se connecte à Socket.io avec `auth: { token: <jeton JWT> }` et reçoit l'événement `session:expired` (`sessionId`, `end_time`). Le serveur Diane vérifie les sessions expirées toutes les 5 secondes.

**Événements:** `POST /sessions/:sessionId/logs` accepte de 1 à 100 événements, jusqu'à une minute après la fin de la session.

```json
{
  "events": [
    {
      "type": "app_focus",
      "timestamp": "2026-11-18T14:00:00.000Z",
      "detail": { "processName": "vscode.exe", "durationSeconds": 45 }
    }
  ]
}
```

| Type | Champs de `detail` |
|---|---|
| `app_focus` | `processName`, `durationSeconds` |
| `app_launch` | `processName` |
| `blocked_site_attempt` | `url`, `browser` |

**Note:**Une application est considérée comme suspecte si son nom de processus ne correspond à aucune application autorisée (sans tenir compte des majuscules, des espaces et de l'extension).

## Vie privée

La Loi 25 du Québec encadre la collecte et la conservation des renseignements personnels. Voici ce que fait le serveur Diane actuellement.

| Question | Réponse |
|---|---|
| Données recueillies | Nom et courriel, mot de passe (haché), heures des sessions et journaux d'activité (applications utilisées, sites bloqués visités) |
| Accès aux journaux et aux rapports | Seulement les enseignants de la classe de l'examen. Un étudiant ne peut pas les consulter. |
| Accès à la liste des étudiants | Tous les enseignants voient le nom, le courriel et les classes de chaque étudiant. |
| Conservation des journaux | Supprimés automatiquement 90 jours après la fin de la session (`LOG_RETENTION_DAYS`) |
| Conservation des comptes et des sessions | Jusqu'à la suppression du compte, qui efface aussi ses sessions et ses journaux |

La durée de 90 jours est provisoire et reste à confirmer. Cette section décrit le fonctionnement du serveur Diane et ne constitue pas une vérification de conformité à la loi.

## Tests

```bash
npm test          # tests unitaires
npm run test:e2e  # tests de bout en bout
```

- Les tests unitaires (`*.spec.ts`, à côté du code) n'utilisent pas de base de données.
- Les tests de bout en bout (`test/*.e2e-spec.ts`) envoient des requêtes au serveur Diane avec une fausse base de données. Seul `app.e2e-spec.ts` se connecte à la vraie base.
- Utiliser ces commandes plutôt que `npx jest` : NestJS 12 utilise les modules ES, ce qui exige l'option `--experimental-vm-modules`.

## Particularités techniques

- Prisma 7 est configuré dans `prisma7.config.ts`. Le client Prisma généré n'est pas versionné : il faut exécuter `npx prisma generate` après un clonage et après chaque modification du schéma.
- Prisma 7 se connecte à PostgreSQL par un adaptateur (`@prisma/adapter-pg`).
- L'authentification, les rôles et la validation sont appliqués à toutes les routes par des gardes et un tube (pipe) globaux. Les décorateurs `@Public()` et `@Roles()` ajustent l'accès.

## Limites connues et travail restant

- Le nombre de tentatives de connexion n'est pas limité.
- Le nom réel d'un processus peut différer du nom de l'application (VS Code s'exécute sous `Code.exe`). Le client Diane et le serveur Diane devront convenir des noms.
- La durée de conservation des journaux (Loi 25) reste à confirmer.
- La liste des étudiants et les rapports sont retournés au complet, sans pagination.
- Le serveur Diane n'a pas été testé sous une forte charge.
- Une classe et un examen ne peuvent pas être modifiés ou supprimés par l'API (seule la configuration d'un examen se modifie).

## Rédaction

Ce README, qui résume le projet, a été rédigé avec l'aide de l'IA.
