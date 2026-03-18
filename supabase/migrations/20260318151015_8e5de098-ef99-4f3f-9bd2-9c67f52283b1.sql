UPDATE imaging_exams SET modality = CASE
  WHEN id = 'b1484431-bd4e-4f0c-bb4d-99bc427485d0' THEN 'Teste Ergométrico'
  WHEN id = '11cde3ab-66cf-495e-98f8-bd175c07b749' THEN 'Teste Ergométrico'
  WHEN id = 'a3ac9104-cc67-415d-93f2-a492c518cb38' THEN 'MAPA'
  WHEN id = '84af8955-0fa2-494c-8a10-3caaea118f1e' THEN 'Refração'
  WHEN id = '8757bcd8-96f3-45dc-9c77-a84327954b9f' THEN 'Campimetria'
  WHEN id = '333f7d69-cd17-4c80-b4d1-0753a127b0f2' THEN 'Campimetria'
  WHEN id = '455500ab-ff45-441a-8dad-defd7ffeb54b' THEN 'Fundoscopia'
  WHEN id = 'f2c61c3f-8ae8-43df-b5a2-d80076023e5e' THEN 'Espirometria'
  WHEN id = '55ec78c9-51f5-44df-9a23-db8137c61b4f' THEN 'Eletroneuromiografia'
  ELSE modality
END
WHERE id IN (
  'b1484431-bd4e-4f0c-bb4d-99bc427485d0',
  '11cde3ab-66cf-495e-98f8-bd175c07b749',
  'a3ac9104-cc67-415d-93f2-a492c518cb38',
  '84af8955-0fa2-494c-8a10-3caaea118f1e',
  '8757bcd8-96f3-45dc-9c77-a84327954b9f',
  '333f7d69-cd17-4c80-b4d1-0753a127b0f2',
  '455500ab-ff45-441a-8dad-defd7ffeb54b',
  'f2c61c3f-8ae8-43df-b5a2-d80076023e5e',
  '55ec78c9-51f5-44df-9a23-db8137c61b4f'
);