-- Datos iniciales de demostración (ficticios).
-- ATENCIÓN: vacía las tablas users y jugadores y reinicia los identificadores.
--
-- Credenciales de demostración (contraseñas hasheadas con bcrypt, coste 10):
--   usuario@racing.test  /  Racing2026!   (rol user)
--   admin@racing.test    /  Admin2026!    (rol admin)

TRUNCATE TABLE jugadores, users RESTART IDENTITY CASCADE;

INSERT INTO users (email, password_hash, role) VALUES
  ('admin@racing.test',   '$2b$10$zcW2AYJRoKhDbEMXr/RvZuJq8EgXkuXST5JIwFJPiTNAQ7WhPpJ96', 'admin'),
  ('usuario@racing.test', '$2b$10$pJcyIhfCw4xZAd66xKAhMOWNn6W8NzxMIG.MQStddmcac.ay4BR2W', 'user');

-- 26 jugadores: 13 del administrador y 13 del usuario
INSERT INTO jugadores (user_id, nombre, goles, titular, posicion)
SELECT u.id, j.nombre, j.goles, j.titular, j.posicion
FROM (VALUES
  ('admin@racing.test',   'Íñigo Valdés',      0, true,  'portero'),
  ('admin@racing.test',   'Mario Cabrero',     0, false, 'portero'),
  ('admin@racing.test',   'Hugo Pedraja',      1, true,  'defensa'),
  ('admin@racing.test',   'Sergio Liaño',      2, true,  'defensa'),
  ('admin@racing.test',   'Pablo Ruiloba',     0, false, 'defensa'),
  ('admin@racing.test',   'Álvaro Bezana',     3, true,  'defensa'),
  ('admin@racing.test',   'Jon Aldasoro',      4, true,  'centrocampista'),
  ('admin@racing.test',   'Daniel Obregón',    6, true,  'centrocampista'),
  ('admin@racing.test',   'Rubén Escalante',   2, false, 'centrocampista'),
  ('admin@racing.test',   'Adrián Revilla',    1, false, 'centrocampista'),
  ('admin@racing.test',   'Iker Setién',      11, true,  'delantero'),
  ('admin@racing.test',   'Carlos Cuétara',    7, true,  'delantero'),
  ('admin@racing.test',   'Néstor Ibarra',     3, false, 'delantero'),
  ('usuario@racing.test', 'Javier Bustamante', 0, true,  'portero'),
  ('usuario@racing.test', 'Unai Cianca',       2, true,  'defensa'),
  ('usuario@racing.test', 'Marcos Gándara',    1, true,  'defensa'),
  ('usuario@racing.test', 'Diego Zorrilla',    0, false, 'defensa'),
  ('usuario@racing.test', 'Raúl Pomar',        1, false, 'defensa'),
  ('usuario@racing.test', 'Aitor Mazarrasa',   5, true,  'centrocampista'),
  ('usuario@racing.test', 'Luis Peñacastillo', 3, true,  'centrocampista'),
  ('usuario@racing.test', 'Gonzalo Venero',    0, false, 'centrocampista'),
  ('usuario@racing.test', 'Óscar Camus',       8, true,  'centrocampista'),
  ('usuario@racing.test', 'Fernando Herrera',  9, true,  'delantero'),
  ('usuario@racing.test', 'Alejandro Quintana',5, true,  'delantero'),
  ('usuario@racing.test', 'Borja Mazo',        2, false, 'delantero'),
  ('usuario@racing.test', 'Tomás Villegas',    0, false, 'delantero')
) AS j (email, nombre, goles, titular, posicion)
JOIN users u ON u.email = j.email;
