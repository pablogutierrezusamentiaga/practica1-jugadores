-- 002: tabla de jugadores (recurso principal, con propietario)
CREATE TABLE jugadores (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    INTEGER      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  nombre     VARCHAR(60)  NOT NULL,
  goles      INTEGER      NOT NULL DEFAULT 0,
  titular    BOOLEAN      NOT NULL DEFAULT false,
  posicion   VARCHAR(20)  NOT NULL,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT jugadores_nombre_check   CHECK (char_length(btrim(nombre)) >= 1),
  CONSTRAINT jugadores_goles_check    CHECK (goles BETWEEN 0 AND 100),
  CONSTRAINT jugadores_posicion_check CHECK (posicion IN ('portero', 'defensa', 'centrocampista', 'delantero'))
);

-- La consulta por propietario es una de las más frecuentes
CREATE INDEX jugadores_user_id_idx ON jugadores (user_id);
