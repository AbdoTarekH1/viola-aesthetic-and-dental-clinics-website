-- Prevent two active appointments for the same doctor from overlapping in time.
-- Prisma cannot express exclusion constraints, so it is added here deliberately.
-- btree_gist supplies the equality operator class for the uuid doctor_id column.

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "appointments"
  ADD CONSTRAINT "appointments_no_overlap"
  EXCLUDE USING gist (
    "doctor_id" WITH =,
    tstzrange("starts_at", "ends_at", '[)') WITH &&
  )
  WHERE ("status" IN ('PENDING', 'CONFIRMED'));
