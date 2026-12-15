# Habitat — app de obras (PWA)

Gestão das obras de reforma no celular: orçamento PEA (informado pelo usuário), planejado × realizado,
fotos pela câmera com data, GPS e endereço carimbados e anotação, notas e faturas escaneadas (QR NFC-e + leitura do texto)
abatendo do orçamento, e envio de um .zip com as fotos e a planilha (encontro de contas, obras, notas, itens das notas,
gastos por grupo, fotos e anotações) por WhatsApp ou e-mail.

- Sem servidor: os dados ficam no aparelho (IndexedDB). Backup em arquivo `.habitat`.
- Funciona offline (service worker). O endereço consulta o OpenStreetMap (recebe só latitude/longitude).
- Este repositório não contém dados reais: o usuário cadastra as obras ou importa seu backup.
