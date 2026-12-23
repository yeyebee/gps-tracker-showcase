\set ON_ERROR_STOP on
\pset pager off
-- Run in a disposable UTF-8 database. All objects and values are rolled back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
SET LOCAL search_path = pg_catalog, public, pg_temp;

-- An ephemeral key table makes this lab self-contained. A real deployment
-- supplies the key separately. Do not put production keys in this script.
CREATE TEMP TABLE lab_secret AS SELECT encode(gen_random_bytes(32), 'hex') AS material;

CREATE TEMP TABLE lab_cells (
  slot text PRIMARY KEY,
  clear_value text CHECK (clear_value IS NULL),
  envelope jsonb NOT NULL
);

CREATE FUNCTION pg_temp.pack_sample() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  secret text;
  packet bytea;
BEGIN
  IF NEW.clear_value IS NULL THEN
    RAISE EXCEPTION 'a synthetic value is required';
  END IF;
  SELECT material INTO STRICT secret FROM pg_temp.lab_secret;
  packet := pgp_sym_encrypt(
    jsonb_build_array('sample', NEW.slot, 'lab-key', NEW.clear_value)::text,
    secret,
    'cipher-algo=aes256, sess-key=1, disable-mdc=0, compress-algo=0'
  );
  NEW.envelope := jsonb_build_object(
    'format', 1, 'key_label', 'lab-key',
    'packet', replace(encode(packet, 'base64'), E'\n', '')
  );
  NEW.clear_value := NULL;
  RETURN NEW;
END $$;

CREATE TRIGGER pack_before_write BEFORE INSERT OR UPDATE OF clear_value
ON lab_cells FOR EACH ROW EXECUTE FUNCTION pg_temp.pack_sample();

CREATE FUNCTION pg_temp.unpack_sample(slot text, envelope jsonb) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  secret text;
  contents jsonb;
BEGIN
  IF envelope->>'format' IS DISTINCT FROM '1'
     OR envelope->>'key_label' IS DISTINCT FROM 'lab-key' THEN
    RAISE EXCEPTION 'unknown format or key label' USING ERRCODE = '22023';
  END IF;
  SELECT material INTO STRICT secret FROM pg_temp.lab_secret;
  contents := pgp_sym_decrypt(decode(envelope->>'packet','base64'), secret)::jsonb;
  IF contents->>0 IS DISTINCT FROM 'sample'
     OR contents->>1 IS DISTINCT FROM slot
     OR contents->>2 IS DISTINCT FROM 'lab-key'
     OR contents->>3 IS NULL THEN
    RAISE EXCEPTION 'field context mismatch' USING ERRCODE = '22023';
  END IF;
  RETURN contents->>3;
END $$;

CREATE TEMP VIEW lab_read AS
  SELECT slot, pg_temp.unpack_sample(slot, envelope) AS restored FROM pg_temp.lab_cells;

-- Only the test harness retains the sample input for equality checks.
CREATE TEMP TABLE lab_input (slot text PRIMARY KEY, original text NOT NULL, visible int);
INSERT INTO lab_input VALUES
  ('P01/07/north', '12.345678', 5),
  ('P01/07/east', '-45.678912', 6),
  ('P05/11/label', '가상 정류소 A', 2),
  ('P05/11/place', '가상구 구름길 42', 3),
  ('P08/03/note', '경유지 입력 정정', 3);
INSERT INTO lab_cells(slot, clear_value) SELECT slot, original FROM lab_input;

\echo 'slot | masked input | plaintext column | Base64 excerpt | masked read | equal'
SELECT slot, left(original,visible) || '•••' AS input_mask,
       coalesce(clear_value, 'NULL') AS stored,
       left(envelope->>'packet', 14) || '…' || right(envelope->>'packet', 10) AS excerpt,
       left(restored,visible) || '•••' AS read_mask, original = restored AS equal
FROM lab_input JOIN lab_cells USING (slot) JOIN lab_read USING (slot)
ORDER BY slot;

DO $$
DECLARE
  old_packet jsonb;
  second_packet jsonb;
BEGIN
  IF (SELECT count(*) FROM lab_input JOIN lab_cells USING (slot) JOIN lab_read USING (slot)
      WHERE clear_value IS NULL AND restored = original) <> 5 THEN
    RAISE EXCEPTION 'round trip failed';
  END IF;
  SELECT envelope INTO STRICT old_packet FROM lab_cells WHERE slot = 'P01/07/north';
  UPDATE lab_cells SET clear_value = '12.345678' WHERE slot = 'P01/07/north'
    RETURNING envelope INTO second_packet;
  IF old_packet = second_packet OR
     pg_temp.unpack_sample('P01/07/north', second_packet) IS DISTINCT FROM '12.345678' THEN
    RAISE EXCEPTION 'repeat encryption failed';
  END IF;
  BEGIN
    PERFORM pg_temp.unpack_sample('P01/08/north', old_packet);
    RAISE EXCEPTION 'different row unexpectedly accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  BEGIN
    PERFORM pg_temp.unpack_sample('P01/07/east', old_packet);
    RAISE EXCEPTION 'different column unexpectedly accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
END $$;
\echo 'PASS 5 round trips, NULL plaintext, randomized rewrite, row and column checks'
ROLLBACK;
