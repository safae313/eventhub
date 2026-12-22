# Booking Service

Microservice EventHub responsable des réservations de billets.

## Prérequis

- Node.js 20+
- PostgreSQL
- RabbitMQ

## Installation

```bash
npm install
```

## Configuration

Copiez `.env.example` vers `.env` et renseignez les variables de connexion.
Les principales variables sont `BOOKING_DB_URL`, `RABBITMQ_URL`, `PAYMENT_URL`, `CATALOG_URL` et `PORT`.

## Tests

```bash
npm test
```

Les tests de domaine ne nécessitent ni base de données ni réseau.

## Démarrage

```bash
npm start
```

## Architecture

- `src/domain` : entités et règles métier
- `src/application/ports` : contrats entrants et sortants
- `src/application/usecases` : orchestration des cas d’utilisation
- `src/adapters` : REST, PostgreSQL, RabbitMQ et passerelles HTTP
