# Database Schema

Defined via SQLAlchemy 2.0 ORM in [backend/app/models/db_models.py](backend/app/models/db_models.py) (SQLite default for local dev, PostgreSQL for production), with idempotent upgrade helpers in [backend/app/database/session.py](backend/app/database/session.py).

| Table | Purpose | Key Columns |
|---|---|---|
| `users` | Registered accounts & RBAC role | `id`, `email` (unique), `username`, `password_hash` (Argon2id), `role` (`user`/`admin`), `created_at` |
| `revoked_tokens` | Invalidated JWT IDs after logout | `id`, `jti` (unique), `expires_at` |
| `vehicles` | Supported motorcycles, cars & catalog records | `id` (PK), `category`, `sub_category`, `make`, `model`, `year`, `variant`, `fuel_type`, `accuracy`, `model_available`, `is_published`, `specs_json` |
| `vehicle_variants` | Model-year/trim variants per vehicle | `id`, `vehicle_id` (FK), `variant_name`, `year`, `fuel_type`, `transmission`, `is_default` |
| `vehicle_specifications` | Normalized 6-section specification rows | `id`, `vehicle_id` (FK), `section`, `spec_key`, `label`, `value`, `unit`, `accuracy`, `reference_id` (FK) |
| `assemblies` | Hierarchical assembly groups per vehicle | `id`, `vehicle_id` (FK), `assembly_key`, `name`, `parent_assembly_key`, `sort_order`, `description` |
| `components` | Vehicle component catalog | `id`, `vehicle_id` (FK), `assembly_id` (FK), `part_key`, `name`, `mesh_names_json`, `working_principle`, `physical_position`, `maintenance_info`, `common_failures`, `safety_precautions`, `explode_offset_json` |
| `component_specifications` | Normalized component-level specs | `id`, `component_id` (FK), `label`, `value`, `unit`, `verified`, `reference_id` (FK) |
| `component_relationships` | Directed connections between parts | `id`, `vehicle_id` (FK), `source_part_key`, `target_part_key`, `relationship_type` |
| `vehicle_assets` | 3D models, images & manuals per vehicle | `id`, `vehicle_id` (FK), `asset_type`, `file_format`, `file_url`, `validation_status` |
| `component_assets` | Mesh-node bindings per component | `id`, `component_id` (FK), `mesh_node_id`, `asset_url` |
| `references` | Source URLs & citation metadata | `id`, `vehicle_id` (FK), `title`, `url`, `section`, `publisher`, `source_type`, `verified` |
| `documents` | Technical reference sources for RAG | `id` (PK), `vehicle_id` (FK), `title`, `section`, `source_type`, `verified` |
| `document_chunks` | Grounded RAG text passages | `id`, `document_id` (FK), `vehicle_id`, `part_key`, `page`, `content` |
| `assembly_steps` | Guided assembly sequence steps | `id`, `vehicle_id` (FK), `step_number`, `part_key`, `title`, `description`, `verified` |
| `inspection_sessions` | User-saved 3D workspace snapshots | `id`, `user_id` (FK), `title`, `vehicle_id`, `selected_part_id`, `visual_mode`, `exploded` |
| `upload_records` | Audit trail for uploaded files | `id`, `user_id` (FK), `vehicle_id`, `asset_type`, `filename`, `status`, `created_at` |
| `ai_conversations` | Non-sensitive Q&A audit trail | `id`, `user_id` (FK nullable), `vehicle_id`, `part_key`, `question`, `answer`, `confidence` |
