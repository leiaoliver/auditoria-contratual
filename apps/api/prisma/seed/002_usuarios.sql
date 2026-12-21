-- Usuários de teste (core.users). Senha de todos: senha123.
-- Um por papel e regional, para conferir o isolamento entre regionais.
-- Depende da migração do schema core (pnpm api db:migrate).

INSERT INTO core.users (id, email, name, password_hash, role, regional)
SELECT gen_random_uuid(), email, name, password_hash, role::core."Role", regional
FROM (VALUES
  ('auditora.sul@auditoria.local', 'Auditora Sul', 'scrypt$689a8ec844bb49d879b33afc60ef3e04$08e5e7840517303ffd0e7eaa798df51d807e02723fd02fed883ffe556fe98af0', 'AUDITOR', 'SUL'),
  ('leitor.sul@auditoria.local', 'Leitor Sul', 'scrypt$2426832630e852314ea398b0a9bc752e$a98923dc157561d3100c298add025429e3a836fc064f45d52eb36efa17911a1c', 'VIEWER', 'SUL'),
  ('auditor.nordeste@auditoria.local', 'Auditor Nordeste', 'scrypt$1d91ab1364a45b42e1276bc296f1b467$e8621d9e08ae15186ee200710ccd9032e6823c88491e409cc5580dd00faec5db', 'AUDITOR', 'NORDESTE')
) AS u(email, name, password_hash, role, regional)
ON CONFLICT (email) DO UPDATE
  SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash,
      role = EXCLUDED.role, regional = EXCLUDED.regional;
