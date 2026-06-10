<!--
Sync Impact Report
Version change: unversioned template -> 1.0.0
Modified principles: placeholders replaced with Contract-First REST; Sequelize-Managed
Persistence; MQTT Boundary Isolation; Testable Service Layers; Security,
Observability, and Versioned Change Control
Added sections: Architecture & Data Constraints; Delivery Workflow & Quality Gates
Removed sections: none
Templates reviewed: plan-template.md ✅ reviewed; spec-template.md ✅ reviewed;
tasks-template.md ✅ reviewed; command templates ⚠ none present in this repo
Deferred items: none
-->

# MONART Constitution

## Core Principles

### I. Contract-First REST
The API MUST define every business capability through explicit REST endpoints
with stable request and response schemas. Controllers MUST stay thin, translate
HTTP semantics only, and never contain domain rules. Every route MUST return
predictable status codes and machine-readable error bodies so EMQX webhooks and
client integrations can rely on the contract.

### II. Sequelize-Managed Persistence
PostgreSQL is the system of record. All schema changes MUST be expressed through
Sequelize models and migrations, and domain data MUST be validated before it
reaches persistence. Direct ad hoc database changes are forbidden outside the
migration path, because the schema is part of the API contract and needs
repeatable evolution.

### III. MQTT Boundary Isolation
EMQX is the only MQTT bridge for device traffic. The API MUST receive sensor
and actuator notifications through HTTP webhooks from EMQX and MUST publish
outbound commands through a dedicated service boundary. MQTT-specific details
MUST stay out of controllers, and publishes or webhook handlers MUST be
idempotent or traceable so repeated deliveries do not corrupt state.

### IV. Testable Service Layers
Business rules MUST live in services and pure domain helpers, not in routes or
database glue. Each feature MUST have tests at the lowest useful layer, with
integration tests covering the webhook ingestion path and the outbound command
path whenever the change crosses process boundaries. A change is not complete
until the behavior can be exercised independently.

### V. Security, Observability, and Versioned Change Control
Secrets and environment-specific settings MUST come from environment variables
or secret storage, never from committed code. Authentication, authorization,
and input validation MUST guard every public surface. The API MUST emit
structured logs with enough context to trace sensor readings and actuator
commands, and any breaking change MUST be versioned, documented, and
accompanied by a migration plan.

## Architecture & Data Constraints

- The runtime stack for MONART is Node.js, Express, PostgreSQL, Sequelize, and
	EMQX-backed MQTT integration.
- The domain vocabulary MUST remain explicit and finite: sensors are limited to
	temperature, humidity, light, and UV; actuators are limited to minisplit,
	dehumidifier, humidifier, blind, and dimmer.
- Sensor readings and actuator state changes MUST be timestamped, attributable,
	and persisted with enough metadata to audit the path from EMQX to the API and
	back.
- API routes for telemetry ingestion and actuation MUST be separated from
	admin/auth concerns so each concern can evolve without coupling.

## Delivery Workflow & Quality Gates

- New work MUST start from a clear REST contract, model change, or webhook
	behavior change before implementation begins.
- Database changes MUST include migrations, model updates, and rollback
	considerations in the same change set.
- Inbound webhook handling MUST be validated with representative payloads before
	release.
- Outbound actuator commands MUST be verified against the publish contract and
	their persistence side effects.
- Reviewers MUST reject changes that bypass the service layer, bypass
	migrations, or introduce undocumented MQTT semantics.

## Governance

This constitution supersedes any conflicting project habit, prompt, or informal
practice. Amendments require a documented rationale, a semantic version bump,
and an explicit migration note when the change affects contracts, persistence,
or MQTT behavior. Reviews MUST verify that new work complies with the current
version of this constitution before merge.

**Version**: 1.0.0 | **Ratified**: 2026-05-17 | **Last Amended**: 2026-05-17
