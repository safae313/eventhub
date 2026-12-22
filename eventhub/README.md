# EventHub

Architecture evenementielle de demonstration composee de plusieurs services specialises.

## Structure

- `shared/events/` : contrats d'evenements partages
- `services/` : microservices metier
- `docs/` : documentation technique et decisions d'architecture
- `report/` : rapport LaTeX

## Demarrage

1. Copiez `.env.example` vers `.env` et changez `JWT_SECRET`, `ADMIN_EMAIL` et `ADMIN_PASSWORD`.
2. Tout avec Docker : `docker compose up --build`, puis ouvrez http://localhost:5173.

Sans Docker pour les applications (bases et RabbitMQ seulement) :

```bash
docker compose up -d postgres-auth postgres-booking postgres-catalog postgres-payment postgres-ticketing postgres-notification postgres-analytics rabbitmq
npm run start:local
```

## Roles

- Participant : reserver, payer, annuler, billets QR, notifications.
- Organisateur : creer des evenements, dashboard de ses ventes, check-in de ses billets.
- Admin (cree au demarrage depuis `.env`) : approuver, suspendre, supprimer.

## Verification de bout en bout

Application demarree : `npm run verify`.
