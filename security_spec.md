# Security Specification — Roma Produções e Eventos

## 1. Modelo de Controle de Acesso (RBAC)
1. **Conta principal (Admin única)**: Apenas `djromaalcantara@gmail.com` com `request.auth.token.email_verified == true` possui acesso administrativo total (criar/editar/excluir restaurantes, acessar o Banco de Artistas e chaves PIX, gerenciar todas as agendas e conceder/revogar acessos).
2. **Contas convidadas por restaurante (`accessGrants/{emailKey}`)**: Qualquer outra conta Google só entra se o seu e-mail exato (verificado e em minúsculas) estiver ativo em `accessGrants`.
   - `viewer` (Somente visualizar): pode ler e exportar apenas os restaurantes listados em `restaurantIds` e os respectivos `bookings`.
   - `editor` (Editar agenda): além de ler e exportar, pode criar, editar e remover `bookings` exclusivamente dos restaurantes listados em `restaurantIds`, mantendo sempre o `ownerId` original da casa.
3. **Bloqueio de estranhos**: Contas Google que não forem a conta principal e não tiverem um `accessGrant` ativo não conseguem ler nem gravar nenhum documento em `restaurants`, `artists` ou `bookings`.
4. **Isolamento de PII**: A coleção `artists` (telefones, Instagram e chaves PIX) é restrita exclusivamente à conta principal (`isAdmin()`). Contas convidadas não possuem acesso a esses dados.
5. **Revogação instantânea**: Ao desativar (`active: false`), remover um restaurante de `restaurantIds` ou excluir um documento em `accessGrants`, a perda de acesso ocorre imediatamente no próximo pedido ao Firestore.

## 2. Proteções Principais
- Default-deny catch-all no topo de `firestore.rules`.
- Verificação estrita de `email_verified == true` em todas as leituras/escritas autenticadas e no helper `isAdmin()`.
- `isValid[Entity]` obrigatório em todos os blocos `create` e `update`, com limites de tamanho, regex de formato e `hasAll` / `hasOnly`.
- Campos imutáveis (`email`, `ownerId`, `restaurantId`, `date`, `monthKey`, `year`, `isExtraDate`, `createdAt`) e timestamps de servidor (`request.time`).
- `allow list` de `bookings` sempre avalia `resource.data.restaurantId in get(grantPath()).data.restaurantIds` (para convidados) ou `resource.data.ownerId == request.auth.uid` (para a conta principal).
