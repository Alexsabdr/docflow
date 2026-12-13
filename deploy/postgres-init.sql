-- One server, two databases: documents belong to the backend, notifications to the notifier.
-- Neither service reads the other's tables; they talk through RabbitMQ.
CREATE DATABASE notifier OWNER docflow;
