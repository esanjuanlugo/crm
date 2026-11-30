-- ============================================================
-- 046_list_contacts.sql — lista de contactos con orden en el servidor
--
-- Por que
--
--   La lista de Contactos se puede ordenar por columnas que no viven
--   en la tabla `contacts`: oportunidades abiertas (cuantas y monto),
--   ultima actividad (ultimo mensaje) y campos personalizados. Ordenar
--   eso en el cliente solo ordenaba la pagina visible. Esta funcion
--   filtra (busqueda + etiquetas), ordena, cuenta el total y pagina en
--   una sola consulta, asi el orden aplica a todos los contactos.
--
--   Reemplaza en la app a la consulta directa de `contacts` y a
--   filter_contacts_by_tags (025), que se conserva para no romper
--   versiones anteriores.
--
-- Parametros
--
--   p_tag_ids          contactos con CUALQUIERA de estas etiquetas (OR);
--                      NULL o vacio = sin filtro.
--   p_search           mismo filtro que la lista: nombre, telefono o
--                      correo (ILIKE).
--   p_sort             name | phone | email | company | created_at |
--                      last_activity | deals_count | deals_value | custom
--   p_desc             descendente.
--   p_custom_field_id  campo a ordenar cuando p_sort = 'custom'.
--
--   Los vacios van siempre al final. Empates: mas recientes primero.
--
-- Seguridad
--
--   SECURITY INVOKER (por defecto): corre como quien llama, asi que el
--   RLS de contacts, contact_tags, deals, conversations y
--   contact_custom_values (membresia de cuenta, 017) limita el
--   resultado a su cuenta. Sin privilegios extra.
--
-- Idempotente — se puede correr varias veces.
-- ============================================================

-- Acelera el conteo/monto de oportunidades por contacto.
CREATE INDEX IF NOT EXISTS idx_deals_contact_id ON deals(contact_id);

CREATE OR REPLACE FUNCTION public.list_contacts(
  p_tag_ids UUID[] DEFAULT NULL,
  p_search TEXT DEFAULT NULL,
  p_sort TEXT DEFAULT 'created_at',
  p_desc BOOLEAN DEFAULT TRUE,
  p_custom_field_id UUID DEFAULT NULL,
  p_limit INT DEFAULT 25,
  p_offset INT DEFAULT 0
)
RETURNS TABLE (contact contacts, total_count BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH base AS (
    SELECT
      c.id,
      c.created_at,
      -- Llave de texto (sin distinguir mayusculas).
      CASE p_sort
        WHEN 'name' THEN NULLIF(lower(btrim(c.name)), '')
        WHEN 'phone' THEN NULLIF(btrim(c.phone), '')
        WHEN 'email' THEN NULLIF(lower(btrim(c.email)), '')
        WHEN 'company' THEN NULLIF(lower(btrim(c.company)), '')
        WHEN 'custom' THEN NULLIF(lower(btrim(cv.value)), '')
      END AS k_txt,
      -- Llave numerica.
      CASE p_sort
        WHEN 'created_at' THEN extract(epoch FROM c.created_at)::numeric
        WHEN 'last_activity' THEN (
          SELECT extract(epoch FROM max(conv.last_message_at))::numeric
          FROM conversations conv
          WHERE conv.contact_id = c.id
        )
        WHEN 'deals_count' THEN (
          SELECT NULLIF(count(*), 0)::numeric
          FROM deals d
          WHERE d.contact_id = c.id AND COALESCE(d.status, 'open') = 'open'
        )
        WHEN 'deals_value' THEN (
          SELECT NULLIF(COALESCE(sum(d.value), 0), 0)::numeric
          FROM deals d
          WHERE d.contact_id = c.id AND COALESCE(d.status, 'open') = 'open'
        )
        -- Campo personalizado numerico: orden por numero, no por texto.
        WHEN 'custom' THEN CASE
          WHEN btrim(cv.value) ~ '^-?[0-9]+(\.[0-9]+)?$' THEN btrim(cv.value)::numeric
        END
      END AS k_num
    FROM contacts c
    LEFT JOIN contact_custom_values cv
      ON p_sort = 'custom'
     AND cv.contact_id = c.id
     AND cv.custom_field_id = p_custom_field_id
    WHERE (
        p_tag_ids IS NULL
        OR cardinality(p_tag_ids) = 0
        OR EXISTS (
          SELECT 1 FROM contact_tags ct
          WHERE ct.contact_id = c.id AND ct.tag_id = ANY(p_tag_ids)
        )
      )
      AND (
        p_search IS NULL
        OR c.name ILIKE '%' || p_search || '%'
        OR c.phone ILIKE '%' || p_search || '%'
        OR c.email ILIKE '%' || p_search || '%'
      )
  ),
  sorted AS (
    -- count(*) OVER() se calcula antes de paginar: es el total real.
    SELECT
      id,
      count(*) OVER () AS total_count,
      row_number() OVER (
        ORDER BY
          CASE WHEN NOT p_desc THEN k_num END ASC NULLS LAST,
          CASE WHEN p_desc THEN k_num END DESC NULLS LAST,
          CASE WHEN NOT p_desc THEN k_txt END ASC NULLS LAST,
          CASE WHEN p_desc THEN k_txt END DESC NULLS LAST,
          created_at DESC,
          id
      ) AS ord
    FROM base
  )
  SELECT c AS contact, sorted.total_count
  FROM sorted
  JOIN contacts c ON c.id = sorted.id
  WHERE sorted.ord > p_offset AND sorted.ord <= p_offset + p_limit
  ORDER BY sorted.ord;
$$;

ALTER FUNCTION public.list_contacts(UUID[], TEXT, TEXT, BOOLEAN, UUID, INT, INT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.list_contacts(UUID[], TEXT, TEXT, BOOLEAN, UUID, INT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_contacts(UUID[], TEXT, TEXT, BOOLEAN, UUID, INT, INT) TO authenticated;
