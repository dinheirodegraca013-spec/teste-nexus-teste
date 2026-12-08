## OBRAMAXAUTO + SUPERPOWERS — 16/10/2026: CONFIABILIDADE DE EXCLUSÕES, PERFIS E ATUALIZAÇÕES

**PERÍMETRO ATUAL:** repository `dinheirodegraca013-spec/teste-nexus-teste`, branch `fix/persist-rbac-permissions`; Supabase DEV autorizado `qwvbvqlzcyfkuszxrlgv`. As referências a `qidstqsbxwkbkwowhpab` abaixo são histórico de auditorias anteriores.

> **Fonte de verdade operacional:** desde a inicialização do novo ambiente, use exclusivamente o Supabase DEV `qwvbvqlzcyfkuszxrlgv`. Blocos abaixo que citam `qidstqsbxwkbkwowhpab` preservam evidências históricas e não autorizam novas consultas, SQL ou alterações.

### DEL-02 — Oito exclusões adicionais protegidas (TDD RED/GREEN)

- **Causa raiz:** `delete().eq('id',id)` sem `.select('id')` pode retornar `error=null` mesmo se nenhuma linha foi apagada por RLS/ID inexistente. O frontend poderia mostrar confirmação falsa.
- **RED:** commit `b66d7bf013` expandiu `tests/confirmed-deletions.test.mjs`; oito cenários negativos falharam no CI `38972766424` como esperado.
- **GREEN:** commit `74902272e2` corrigiu `coordinators`, `leaders`, `crm_contacts`, `goals`, `campaign_events`, `meetings`, `materials_inventory`, `popular_demands`. Todas agora exigem a linha devolvida por `.select('id').maybeSingle()` e usam `confirmDeletedRow`.
- **Evidência:** GitHub Actions `38972836083` e `38972853875` aprovados, além das três exclusões já corrigidas no ciclo anterior.
- **Escopo:** os testes usam fronteira mockada de Supabase; não fazem DELETE real.

### AUTH-02 — Proibir exclusão direta de perfis (TDD RED/GREEN)

- **Causa raiz:** `profilesService.delete` tentava apagar `public.profiles` no navegador. Isso **não** desativa o usuário no Supabase Auth nem revoga sessões existentes.
- **RED:** commit `33a2488746` adicionou teste a `tests/member-operations.test.mjs`; CI `38972916979` falhou corretamente no caso de exclusão insegura.
- **GREEN:** commit `6c72342fc2`: a chamada direta falha explicitamente com `PROFILE_DELETE_FORBIDDEN` sem tocar em tabelas; CI `38972994021` e `38973000000` aprovados.
- **PENDENTE:** implementar revogação/bloqueio REAL por endpoint administrativo autenticado, com auditoria, impacto de sessões e teste E2E antes de liberar a interface. Essa implementação precisa de revisão/autorização específica.

### UPDATE-02 — Onze atualizações exigem linha modificada (TDD RED/GREEN)

- **Causa raiz:** `.update(...).select().maybeSingle()` pode retornar `data=null,error=null` se nenhuma linha foi alterada, permitindo sucesso falso.
- **RED:** `tests/confirmed-updates.test.mjs`, commit `e8ad69a5a5`, com 33 cenários de ausência, sucesso e erro; os 11 cenários de zero linhas falharam em CI `38973147088` como esperado.
- **GREEN:** commit `8ffbf591ab` criou `confirmUpdatedRow` com `UPDATE_NOT_APPLIED` e aplicou a **11 serviços** (coordenações, lideranças, CRM, metas, eventos, reuniões, presenças, materiais, carros, casas e demandas). CI `38973265254` e `38973272157` aprovados.
- **Limites:** testes com mocks da API cliente, não equivalem a transações SQL autenticadas ou testes de interface.

### BACKLOG PRIORITÁRIO

1. **CRÍTICO:** RLS/RBAC por módulo nas cinco tabelas operacionais restantes; exige matriz de acesso, testes negativos e autorização específica para SQL (não ampliar grants antes da verificação).
2. **ALTO:** revogação segura da conta do Supabase Auth com logs, sessões e autorização de tenant. `membersService.remove` e `profilesService.delete` devem permanecer bloqueados até homologação.
3. **ALTO:** Storage privado de fotos e isolamento de objetos em `docs/PRIVATE_STORAGE_DESIGN.md`, com migração e aprovação específica pendentes.
4. **ALTO:** E2E autenticado multiusuário/multitenant do login, convite, gestão de equipe, CRUD e fotos com credenciais de teste, sem dados reais.
5. **MÉDIO:** auditar retornos de `INSERT` e outras operações fora do conjunto acima para impedir confirmação de persistência inexistente; reproduzir primeiro.
6. **OPERACIONAL:** conferir CI do HEAD documental; manter PR #1 em rascunho, sem merge/deploy produção.

**Não afirmar que o NEXUS inteiro está homologado.** O executor do GitHub continua independente das sessões de ChatGPT, sujeito a credenciais, limites e CI.

---

## CICLOS OBRAMAXAUTO + SUPERPOWERS — 16/10/2026 — TESTES EXECUTADOS

**Registro histórico:** este ciclo ocorreu antes da migração para o ambiente DEV atual `qwvbvqlzcyfkuszxrlgv`. O Supabase `qidstqsbxwkbkwowhpab` citado neste bloco é somente histórico; não executar novas operações nele.

### FIELD-01 — Escolha explícita de liderança no cadastro de contato

- **Causa-raiz:** validação anterior exigia `contactLeader` mas a interface não oferecia controle para um administrador selecionar a liderança; o `loadData` ainda zerava a seleção do admin a cada atualização.
- **TDD RED:** `tests/field-assignment.test.mjs` recebeu dois testes; CI do commit `99c5165` falhou em ambos como esperado.
- **Implementação:** `0a29d73`, adicionando Select com lideranças recebidas do Supabase sob RLS e preservando somente escolhas ainda visíveis.
- **Depuração:** o CI do primeiro patch falhou por asserção antiga incompatível com o novo comportamento; o commit `6daff24` atualizou o teste para verificar preservação apenas de escolhas válidas.
- **GREEN:** duas verificações Actions do commit `6daff24` concluíram com sucesso (`38971722730` e `38971727817`).
- **Limite:** o teste do seletor é de regressão por inspeção do componente; falta teste autenticado de interface/browser.

### DATA-02 — Deleções que não alteram registros não podem reportar sucesso

- **Causa-raiz:** PostgREST pode devolver `error=null` para DELETE afetando zero linhas por RLS/registro ausente; os três serviços comunicavam sucesso sem examinar o resultado.
- **TDD RED:** nove testes em `tests/confirmed-deletions.test.mjs`, commit `ee33fe8`; CI falhou nos três cenários de exclusão sem linha afetada, mantendo cenários de sucesso e erro intactos.
- **Implementação:** `f584de3`; métodos de remoção de presenças, carros e casas agora solicitam `.select('id').maybeSingle()` e exigem linha confirmada; retornam `DELETE_NOT_APPLIED` caso contrário.
- **GREEN:** GitHub Actions `38972010244` e `38972014497` concluíram com sucesso. Testes usaram mocks de Supabase e não removeram registros reais.
- **Limite:** há outros métodos DELETE no projeto que ainda devem ser auditados sob a mesma regra; não declarar toda a camada de exclusão homologada.

### FIELD-03 — Remover metas fictícias do painel de campo

- **Causa-raiz:** na ausência de liderança/meta, a UI exibia metas arbitrárias 10/50/30/20, interpretáveis como metas reais.
- **TDD RED:** `tests/field-goal-display.test.mjs`, commit `aa6f85c`; três verificações falharam no CI como esperado.
- **Implementação:** `2df3703`; as quatro métricas agora exibem `—` e `Sem meta` se o objetivo não estiver definido; metas reais positivas continuam produzindo porcentagens limitadas a 0–100%.
- **GREEN:** GitHub Actions `38972308889` e `38972314861` concluíram com sucesso.
- **Limite:** testes novos validam contrato do código-fonte; ainda não houve homologação de browser com contas reais.

### PRIORIDADES AINDA PENDENTES (sem falsa homologação)

1. Bloqueio/revogação segura de membro no Supabase Auth; alterações privilegiadas exigem autorização específica.
2. Bucket privado e políticas de evidências fotográficas: proposta em `docs/PRIVATE_STORAGE_DESIGN.md`, **SQL NÃO APLICADO**.
3. RBAC/RLS por módulo e hierarquia na escrita: políticas de acesso ainda incompletas, sem autorizar ampliação.
4. Testes autenticados E2E de dois tenants, convites, uploads, formulários e perfis; nenhuma credencial de teste foi fornecida neste ciclo.
5. Conferir o CI do commit documental que registra este ciclo antes de anunciar HEAD completamente validado.

**Procedimento do próximo executor:** ler este estado e o escopo, verificar HEAD/CI, escolher um bug reproduzível de alta prioridade dentro das restrições; implementar em ciclo RED → GREEN; não tocar SQL/produção nem dados reais sem autorização.

---

## CICLO OBRAMAXAUTO + SUPERPOWERS — 16/10/2026: vínculo obrigatório no Modo de Campo

- **Problema reproduzido:** `FieldPage` permitia enviar um contato sem liderança associada (`leader_id: undefined`), e mantinha um `contactLeader` antigo quando o RLS passava a retornar zero lideranças. Em nova revisão, o bloqueio sem liderança deixava `isSubmittingContact=true` e o botão carregando indefinidamente.
- **TDD RED:** testes adicionados em `tests/field-assignment.test.mjs`, CI no commit `48b5031688` falhou como esperado, antes da correção.
- **GREEN inicial:** `d41c1f142d` corrigiu ausência de liderança e limpeza de seleção; duas verificações GitHub Actions passaram.
- **Novo RED:** `59dd2afdd8` adicionou teste contra spinner preso; CI falhou como esperado.
- **Correção:** `34a181f106` moveu o início do estado de submissão para depois da validação de liderança; verificar CI do HEAD.
- **Riscos:** RLS ainda é autoridade de segurança; frontend não prova vínculo de sessão real sem E2E. Revogação de usuários, Storage privado e CRUD por papel ainda pendentes.
- **Restrições mantidas:** sem alterações no Supabase, sem merge, sem produção. Branch `fix/persist-rbac-permissions`.

---

## OBRAMAXAUTO — Ciclo de concorrência e logs (2026-10-16)

- Skills consultadas: `bug-hunter` e `qa-automation`.
- O workflow autônomo publicou `1005df4` e `c59bd4`: autorização para adesivo NÃO cadastra adesivagem aplicada; CI confirmou sucesso.
- Corrigida `FieldPage.tsx`: removida escrita de `goal_reached` baseada em estado antigo da UI após criar CRM. Dois operadores poderiam perder incrementos por concorrência; o progresso visual continua derivado das linhas persistidas em CRM. Para métrica materializada futuramente, implementar contador atômico de servidor com aprovação SQL.
- Também passaram a ser verificados os `error` retornados por todas as cinco consultas de carga de Campo, evitando mascarar indisponibilidade como lista vazia.
- Adicionado `tests/field-concurrency.test.mjs` para detectar reintrodução da atualização não atômica e perda de erros de consulta.
- Ainda pendente: bucket privado de fotos requer aprovação específica do SQL em `docs/PRIVATE_STORAGE_DESIGN.md`; revogação segura de Auth, integração E2E de convite, tratamento explícito de módulos com restrições de acesso.
- Escopo: apenas branch `fix/persist-rbac-permissions`; nenhuma alteração em Supabase ou produção neste ciclo.

---

## CICLO DE PRIVACIDADE — 16/10/2026 (OBRAMAXAUTO)

- **Skills consultadas:** `rbac-architect`, `supabase-expert` e `qa-automation`, instaladas no repositório.
- **Confirmado:** `FileUpload` gerava `data:image/*;base64`; páginas de presença, adesivagem e campo tentavam incluir fotos embutidas em `photo_url`. Adicionada proteção em `src/services/photoEvidenceGuard.ts` e nas seis operações de criação/edição das três tabelas, rejeitando base64, blob, URL remota e caminhos de outro tenant ANTES do Supabase. Testes `tests/photo-evidence.test.mjs` exercitam cenários negativos com mocks; CI anterior à última revisão aprovou esses testes.
- **Interface:** seis instâncias de `FileUpload` nas telas Campo, Presenças e Adesivagens estão temporariamente desabilitadas e explicam a indisponibilidade até Storage privado seguro. O registro sem foto continua disponível segundo as RLS existentes.
- **Identidade do líder:** tela Campo não utiliza mais coincidência de nome/e-mail nem o primeiro líder da lista como vínculo automático; líder com exatamente uma linha autorizada pode selecioná-la, demais papéis devem selecionar explicitamente.
- **Storage:** documento `docs/PRIVATE_STORAGE_DESIGN.md` apresenta proposta de bucket privado, policies e sequência de testes. **SQL não executado**, aguardando aprovação específica conforme `AGENTS.md` do NEXUS. Não existe permissão para o agente ligar bucket ou ampliar RLS sem essa aprovação.
- **Prioridade seguinte:** confirmar CI do HEAD; revisar se a interface de Campo exige seleção de liderança para as ações correspondentes; preparar migração e testes isolados do Storage antes de reabilitar upload. Permanecem pendentes convites E2E, revogação segura de usuários, escrita granular e frontend homologado.
- **Restrição:** apenas Supabase DEV `qidstqsbxwkbkwowhpab`; não tocar em main, banco antigo nem produção.

---

## CONTINUAÇÃO SEGURA — 2026-10-16: convites e revogação de controlador

- **Corrigido no código:** `membersService.invite` agora exige `data.success === true` e `data.member.id`; uma resposta com `error` no payload ou membro ausente não gera mensagem falsa de envio de convite.
- **Remoção de membros:** `membersService.remove` retorna `MEMBER_REVOKE_NOT_IMPLEMENTED`, sem tentar `DELETE` direto em `profiles`. O botão de remoção foi desabilitado na UI para não alegar revogação de login sem afetar Supabase Auth.
- **Revogação de controlador:** `teamScopeService.revokeController` chama apenas a RPC administrativa existente `nexus_set_controller_scope` com `p_enabled=false`. A opção aparece no modal de vínculo apenas para Controller. A RPC valida novamente identidade e organização.
- **Testes:** `tests/member-operations.test.mjs` cobre confirmação de convite, rejeição de resposta incompleta, remoção fail-closed, revogação de controlador e identificador inválido. Confirmar GitHub CI no HEAD antes de chamar todo o ciclo aprovado.
- **Bloqueio:** proposta de criar operações SQL adicionais para listar/remover vínculos de liderança/coordenação foi bloqueada pelas configurações de segurança da ferramenta e **NÃO aplicada** ao banco. Não afirmar que essas operações estão disponíveis.
- **Pendências prioritárias:** fluxo de bloqueio de membro sem exclusão, leitura autorizada de vínculos atualmente atribuídos (para não operar às cegas), validação real de convites e autenticação com usuários de teste, controle hierárquico de escrita, Storage privado com RLS, E2E de frontend. Não mesclar para main nem implantar produção até homologação.
- **Ambiente autorizado:** Somente Supabase DEV `qidstqsbxwkbkwowhpab`; PR #1 em rascunho.

---

## HIERARQUIA DE EQUIPE IMPLEMENTADA — 16/10/2026 (prioridade sobre histórico)

- **Escopo único:** Supabase DEV `qidstqsbxwkbkwowhpab`; nenhuma alteração nos Supabase históricos ou produção.
- **Banco:** migração `20261016202949_nexus_private_hierarchy_identity_and_scopes` aplicada: papel `controller`, tabelas privadas `nexus_team_memberships` e `nexus_controller_scopes`, chaves compostas para o mesmo tenant, RLS e sem grants de acesso direto a `authenticated`.
- **RLS:** migração `20261016203058_nexus_hierarchical_read_policies` aplicada. `leaders`, `coordinators`, `crm_contacts`, `field_presences` permitem leitura apenas do próprio tenant e escopo. Registros sem liderança continuam admin-only. INSERT/UPDATE/DELETE operacionais permanecem admin-only.
- **Atribuições administrativas:** migração `20261016203814_nexus_admin_managed_team_assignments` aplicada; RPCs `nexus_set_team_scope` e `nexus_set_controller_scope` exigem admin ativo, verificam tenant e cargo do membro, usam integridade FK e gravam `audit_logs`. Acesso anônimo ao EXECUTE negado.
- **Teste real de política no banco DEV:** `supabase/tests/nexus_hierarchy_two_tenants_rollback.sql` executado COM SUCESSO usando duas organizações, seis identidades fictícias em TRANSAÇÃO REVERTIDA, verifica administrador, líder, coordenador, controlador, leitor sem acesso e tentativas de atribuição cruzada/não-admin. Pós-teste: 0 organizações/usuários de teste, 0 memberships/scopes e 0 logs de teste persistidos.
- **UI:** `UsersPage` oferece atribuição de coordenação/liderança para membros relevantes, consumindo `teamScopeService` e RPCs validadas no servidor. Controller incluído no tipo `UserRole`, normalização e badges. A lista de convites inclui Controller e Liderança. O backend `invite-organization-member` foi implantado no Supabase DEV versão 2, ACTIVE com JWT obrigatório.
- **Compatibilidade temporária:** frontend autoriza apenas LEITURA de CRM/Presença para líder e de Coordenadores/Lideranças/CRM/Presença para coordenador; as escritas de campo continuam bloqueadas pelo banco. Controller tem permissão de módulo NEGADA por padrão até administrador configurar `user_module_permissions`, além do escopo no banco.
- **Restante NÃO HOMOLOGADO:** validar convites reais, E2E de navegador, telas e escrita por papel; implementar remoção/visualização de atribuições administrativas e testes de UX; revisar RLS de outros módulos e provisionar Storage privado. Não fazer merge ou deploy de produção sem aceite.
- **Próximo ciclo:** confira CI no HEAD desta branch, trate erros primeiro, depois trabalhe num bug verificável de convite/autorização ou Storage de fotos com testes negativos. Não criar permissões amplas para contornar bloqueio.

---

# ESTADO OPERACIONAL HISTÓRICO — NÃO USAR COMO PERÍMETRO ATUAL (16/10/2026)

> **REGISTRO HISTÓRICO:** em 16/10/2026 o único Supabase autorizado era `qidstqsbxwkbkwowhpab`. Este bloco é somente evidência histórica e não é um perímetro operacional. O DEV atual autorizado é `qwvbvqlzcyfkuszxrlgv`; os demais projetos são históricos/outros e NÃO PODEM SER ALTERADOS.
>
> **Branch:** `fix/persist-rbac-permissions`; PR #1 permanece DRAFT, **sem merge e sem deploy de produção**.
> **Documento técnico de referência:** `docs/NEXUS_FULL_AUDIT_20261016.md`.
>
> **BANCO — alterações já aplicadas e verificadas APENAS em `qidstqsbxwkbkwowhpab`:**
> 1. `20261016201212_nexus_revoke_dangerous_client_table_privileges`: bloqueia `TRUNCATE`, `TRIGGER` e `REFERENCES` do cliente nas tabelas `organizations`, `profiles`, `user_module_permissions`; as verificações `has_table_privilege` passaram.
> 2. `20261016201613_nexus_allow_safe_self_profile_name_updates`: `UPDATE(name)` apenas ao próprio perfil com RLS; `role`, `organization_id`, `email` e `is_blocked` negados em grants.
> 3. `20261016201725_nexus_private_self_profile_phone_field`: coluna privada `phone` e `UPDATE(name,phone)` somente ao próprio perfil; grants validados.
>
> **FRONTEND — correções na branch:** `OrganizationsPage` não anuncia criação/troca de organização sem endpoint real; `profilesService.update` proíbe campos privilegiados, valida nome/telefone e não retorna sucesso para UPDATE afetando zero linhas; `ProfilePage` suporta limpar telefone, propaga mensagem de erro e valida senha mínima de oito caracteres. Testes `tests/profile-updates.test.mjs` adicionados. **APROVADO:** GitHub Actions CI `38961433148` e `38961425769`, commit `fbe9b398`, validaram TypeScript, testes de regressão, build de produção e Deno. CI do HEAD documental mais recente ainda deve ser conferido.
>
> 4. `20261016202405_nexus_sensitive_data_fail_closed_until_hierarchy`: proteção TEMPORÁRIA de `SELECT` nas sete tabelas sensíveis (CRM, líderes, coordenadores, presença, casas/carros adesivados, demandas); agora é obrigatório ser admin ativo da organização. **Impacto funcional conhecido:** coordenadores e lideranças não conseguem consultar essas tabelas até o vínculo hierárquico servidor/RLS ficar pronto. As 7 políticas foram verificadas no DB; NÃO relaxar sem testes negativos.
>
> **TESTE DE SEGURANÇA:** `supabase/tests/nexus_security_contract.sql` foi executado no Supabase correto sem exceções, comprovando o contrato estático de grants, RLS e políticas. **Limite:** não substitui E2E com usuários distintos de dois tenants.
>
> **SITUAÇÃO RESTANTE — NÃO HOMOLOGADO:** RLS sensível agora está temporariamente restrito aos admins; isolamento hierárquico granular e escrita por lideranças/coordenadores ainda não estão implementados; frontend não contempla Controlador e Profissional de Saúde; schema vivo tem migrações ainda não reproduzidas no GitHub; novo Supabase não possui buckets de fotos; `invite-organization-member` agora está IMPLANTADA no projeto correto (ACTIVE, versão 1, verify_jwt=true), porém convite/aceitação real NÃO homologados; testes E2E de dois tenants seguem pendentes. Não ampliar concessões RLS sem matriz de acesso e testes negativos.
>
> **PRÓXIMO CICLO AUTÔNOMO RECOMENDADO:** ler auditoria e conferir CI do HEAD; definir esquema de vínculo autenticado → coordenador/controlador/liderança, com papéis e organização validados e migração reversível na branch (NÃO aplicar automaticamente). Antes de liberar SELECT/INSERT/UPDATE por papel, exigir testes negativos por dois tenants e equipes distintas. Uma tarefa pequena, testável por ciclo; não mexer em produção. Runner autônomo do GitHub não pode aplicar novas migrações; migrações de desenvolvimento já aplicadas acima foram feitas via ferramenta Supabase sob solicitação do usuário.

---

# NEXUS — Estado de desenvolvimento autônomo (registro histórico)

Última atualização: 2026-10-16

## Estado geral

- Estado: EM DESENVOLVIMENTO
- Aprovação final: NÃO CONCEDIDA
- Repositório: `dinheirodegraca013-spec/teste-nexus-teste`
- Branch de trabalho: `fix/persist-rbac-permissions`
- PR principal: #1 — https://github.com/dinheirodegraca013-spec/teste-nexus-teste/pull/1
- Supabase citado neste registro: `qidstqsbxwkbkwowhpab` (histórico); o ambiente DEV atual é `qwvbvqlzcyfkuszxrlgv`, conforme o perímetro no topo deste documento.
- Vercel: projeto `prj_d1Xv2bMB8u5Iaztw2KhhMjZxgVnd`

## Trabalho confirmado

- Corrigido mapeamento de permissões do frontend para as colunas reais de `user_module_permissions`.
- Editor de usuários carrega e persiste permissões; valores ausentes começam negados por padrão.
- Fluxo de autenticação passou a falhar de forma segura para usuários convidados sem perfil provisionado.
- Migração `20261016010000_harden_profiles_rls_superadmin.sql` aplicada ao Supabase para endurecer políticas de perfil e impedir elevação de papel por auto-inserção.
- Migração `20261016011000_scope_rbac_permissions_to_tenant.sql` aplicada para limitar leitura/alteração/exclusão de permissões ao próprio usuário ou administradores da organização.
- Migrações correspondentes estão versionadas em `supabase/migrations/`.
- Adicionado workflow `.github/workflows/ci.yml` para executar typecheck (`npm run lint`) e build (`npm run build`) em pushes e pull requests.

## Avanços do ciclo atual

- O CI identificou erro de tipagem em `UsersPage.tsx`; a tipagem foi ajustada.
- Em execução de CI no commit `cddd1bfefa18a8d609c504e7565542fbea45e059`, as etapas de TypeScript e build de produção terminaram com sucesso, mas a execução global foi cancelada após o início de commits subsequentes. Isso não valida os commits posteriores.
- Identificado que o formulário antigo tentava inserir diretamente em `profiles`, sem ID de Auth e sem política de INSERT para usuários autenticados. O convite foi redirecionado para uma Edge Function server-side.
- Criada `supabase/functions/invite-organization-member/index.ts`: valida JWT, perfil ativo e papel administrativo, limita a organização de destino, impede conceder papel admin por convite comum e usa credenciais administrativas somente no servidor.
- A Edge Function ainda NÃO foi implantada no Supabase; o formulário de convite não deve ser considerado validado até que a função seja revisada, validada e implantada.
- O CI foi ampliado para executar `deno check` na Edge Function. O resultado da execução sobre o estado mais recente ainda não foi confirmado.
- Os deploys Vercel continuam falhando antes de fornecer logs de build, com `Resource provisioning failed`; isso permanece um bloqueio de infraestrutura independente do erro de TypeScript já corrigido.

## Executor externo recorrente

- PR #2 (`feat(automation): add gated hourly NEXUS Codex runner`) foi mesclado na `main` em `39f05a749c47b417c341776c2e64b22374f6b206`.
- O workflow `.github/workflows/autonomous-nexus.yml` está no branch padrão e agenda ciclos horários, mas permanece **desativado** até a variável de repositório `NEXUS_AUTONOMY_ENABLED=true`.
- Também é necessário cadastrar o segredo de GitHub Actions `OPENAI_API_KEY`. Não compartilhar a chave na conversa nem gravá-la no repositório.
- O runner usa a GitHub Action oficial do Codex, trabalha apenas na branch de desenvolvimento, executa validações antes de persistir alterações e não faz merge, deploy de produção nem aplica migrações.
- A execução horária não é um processo 24/7 ininterrupto garantido. A configuração de orçamento de API ainda é necessária antes de ativar.

## Validação e implantação mais recentes

- Execução GitHub Actions `NEXUS CI` #28: **APROVADO** para `npm run lint` (TypeScript), `npm run build` e `deno check --node-modules-dir=auto supabase/functions/invite-organization-member/index.ts`.
- A Edge Function `invite-organization-member` foi implantada no Supabase e está com status `ACTIVE`, versão 1, com verificação JWT obrigatória (`verify_jwt=true`).
- O código da função e a chamada pelo frontend estão versionados na branch de trabalho. O fluxo ainda precisa de teste ponta a ponta com uma conta administrativa autorizada e um endereço de teste, para comprovar o convite, criação do perfil e login após aceitação. Não foi criado nem alterado nenhum usuário real como teste.
- A falha Deno inicial foi corrigida no CI ao habilitar a resolução automática de dependências npm. A execução final #28 passou nos dois jobs.
- O Vercel segue falhando antes da compilação com `Resource provisioning failed`; não foi feita publicação em produção pelo Vercel.

## Falhas e limitações confirmadas

- Deploys de Preview do Vercel falharam com `BUILD_FAILED: Resource provisioning failed`; a API não retornou eventos de build. A causa raiz ainda NÃO foi determinada.
- O repositório não contém `package-lock.json`; o CI usa `npm install` e ainda precisa ser executado e avaliado.
- O PR #1 não deve ser mesclado até que CI/build, revisão de segurança e testes sejam satisfatórios.
- Ainda não foram executados testes reais de isolamento entre duas organizações.
- A tabela `public.profiles` tinha um único perfil e nenhum papel `superadmin` na última consulta. Não criar ou promover um superadmin arbitrariamente; resolver bootstrap somente após identificar com segurança o usuário autorizado.
- O fluxo de provisionamento de convites ainda requer validação ponta a ponta.
- Variáveis de ambiente Supabase existem no Vercel para Preview e Production, mas a correspondência dos valores ao projeto correto não foi validada. Nunca imprimir valores secretos.

## Próxima fila de trabalho

1. Verificar execução do novo workflow de CI e corrigir erros de lint/typecheck/build.
2. Investigar a falha de provisionamento do Vercel com logs de execução e configuração do projeto, sem mudar a produção por tentativa e erro.
3. Inspecionar as políticas atuais e funções de provisionamento do Supabase; validar permissões e isolamento entre organizações com identidades de teste não destrutivas.
4. Validar login, perfil, convites e persistência de permissões.
5. Executar auditoria de regressão e atualizar este arquivo com evidências reais.
6. Só depois considerar merge e deploy de produção.

## Regras de segurança e operação

- Não apagar ou sobrescrever dados reais como teste.
- Não expor chaves, tokens ou valores de variáveis de ambiente.
- Não desabilitar RLS para contornar falhas.
- Não criar/promover `superadmin` sem identificar o usuário e um procedimento seguro.
- Não mesclar PR nem publicar produção até que os critérios de validação passem.
- Para alterações de banco, revisar SQL e impacto; manter migrações versionadas e reproduzíveis.
- Separar claramente resultados APROVADO, REPROVADO, NÃO VERIFICADO e BLOQUEADO.
- Manter o estado EM DESENVOLVIMENTO até o usuário declarar explicitamente: **APROVADO — ENCERRAR O DESENVOLVIMENTO**.

## Limite de continuidade

Há uma automação recorrente do ChatGPT configurada para retomar o diagnóstico e o desenvolvimento a cada hora. Isso fornece retomadas agendadas, não um processo de execução ininterrupto garantido. Um agente externo 24/7 real ainda exige um executor persistente com credenciais de API armazenadas em um cofre, limites de custo, logs, isolamento e política de aprovação. Não afirmar que existe um daemon contínuo enquanto ele não estiver implantado e comprovado.

## Auditoria local — isolamento de carregamento de sessão

- **Causa-raiz confirmada:** `loadUserDataSafe` mantinha uma única promessa em andamento. Durante troca rápida de sessão, uma segunda identidade podia receber o resultado de perfil, organização e permissões da primeira.
- **RED/GREEN:** `tests/auth-profile-loading.test.mjs` reproduziu a concorrência com duas identidades sintéticas. A versão anterior falhou ao não iniciar a segunda consulta; após a correção, cada identidade é deduplicada em uma `Map` por `authUser.id`.
- **Verificado localmente:** `npm test` (158 testes), `npm run lint`, `npm run build` e `git diff --check` concluíram sem falhas. Não houve chamada autenticada ao Supabase, deploy, merge ou alteração de dados.
- **Auditoria Supabase DEV:** o projeto `qidstqsbxwkbkwowhpab` está saudável, mas o advisor aponta três funções `SECURITY DEFINER` executáveis por `authenticated` (`provision_new_user`, `nexus_set_team_scope`, `nexus_set_controller_scope`), duas tabelas privadas sem policy e proteção contra senhas vazadas desativada. Revisar e apresentar SQL antes de qualquer alteração estrutural.


## Verificação independente — 2026-10-16

- **APROVADO:** GitHub Actions `NEXUS CI` run #32, associado ao commit atual da PR #1 (`574175221977aeebb57fd633873ccfacc367501d`), terminou com sucesso. Os dois jobs concluíram: TypeScript/build de produção e validação Deno da Edge Function.
- **APROVADO:** os passos registrados no run #32 incluem instalação de dependências, `npm run lint`, `npm run build` e `deno check` da função `invite-organization-member`, todos com sucesso.
- **NÃO VERIFICADO:** não há execução observada do workflow `NEXUS Autonomous Engineering Cycle` no commit incorporado à `main` (`39f05a749c47b417c341776c2e64b22374f6b206`). O workflow permanece propositalmente condicionado à variável `NEXUS_AUTONOMY_ENABLED=true`; não foi alterada qualquer variável, segredo ou configuração de Actions nesta verificação.
- **BLOQUEADO:** o status Vercel falha tanto na `main` quanto no head atual da PR #1. Os deployments inspecionados retornam `BUILD_FAILED: Resource provisioning failed` e não possuem eventos de build. Dois deployments distintos, inclusive `dpl_9KojAk4hr3JKtZJbxQJjftpUJbH6` e `dpl_4fkUSTCfyCmpvNsfVNC4bdJv5Hm4`, apresentaram o mesmo padrão. Isso confirma que a falha ocorre antes de logs de compilação úteis; a causa raiz ainda não foi fornecida pela API e não pode ser atribuída ao código com a evidência atual.
- **NÃO VERIFICADO:** não há logs de runtime para esses previews; além de o deployment não ter ficado pronto, a consulta histórica excede a retenção do plano Hobby. Nenhuma configuração de Vercel, produção ou integração foi modificada como tentativa de correção.
- **BLOQUEADO:** a PR #1 segue em rascunho e não será mesclada. Ainda faltam revisão de segurança das políticas RLS aplicadas, teste E2E do convite com identidade de teste autorizada e validação de isolamento entre organizações.

## Próximas ações verificáveis

1. No painel da Vercel, verificar eventos de provisionamento/limites da conta e abrir chamado de suporte se a plataforma não expuser detalhe adicional; anexar os IDs de deployment acima.
2. Quando houver uma nova tentativa de preview, capturar os eventos imediatamente dentro da janela de retenção e correlacionar com o SHA da branch.
3. Revisar o diff completo da PR #1 e executar testes de autorização/isolamento com identidades de teste; não alterar dados reais.
4. Manter a PR #1 sem merge até que essas evidências, incluindo preview ou explicação documentada do bloqueio de Vercel, estejam satisfeitas.


## Continuação da verificação — 2026-10-16

- **APROVADO:** GitHub Actions `NEXUS CI` run #34 no commit `966914cc97eee3fd9a9fa781453c66b2876045c7` concluiu com sucesso. Os jobs de typecheck/build de produção e de validação Deno da Edge Function concluíram todas as etapas com sucesso.
- **REPROVADO:** o preview correspondente ao mesmo commit (`dpl_3BJktWNFuxYYbpawNXgGSqNrRCH3`) voltou a falhar em aproximadamente 0,5 s com `BUILD_FAILED: Resource provisioning failed`, sem eventos de build retornados.
- **NÃO VERIFICADO:** a API de projeto confirma Vite e Node 24.x, mas não disponibiliza parâmetros suficientes para identificar a origem do provisionamento que falhou.
- **EVIDÊNCIA NEGATIVA:** a listagem de configurações de integrações de provisionamento do time, na visão de projeto, retornou vazia. Isso reduz a hipótese de uma integração de provisionamento configurada nesse projeto, mas não exclui indisponibilidade, cota ou erro interno da plataforma.
- **DECISÃO:** nenhuma alteração de configuração ou novo redeploy foi feito por tentativa e erro. PR #1 permanece em rascunho, sem merge.

## Auditoria ampliada — 2026-10-16

- APROVADO: GitHub CI #36, run 38855763078, commit fff73ab4eb339b942be36ff01aaf4c29715b610f, conclusão success.
- VERIFICADO: profiles possui id, organization_id, name, email, role, is_blocked, created_at e updated_at. Existem FKs para auth.users e organizations, e email único.
- VERIFICADO: Edge Function invite-organization-member está ACTIVE, versão 2, verify_jwt=true; campos utilizados no insert existem. NÃO VERIFICADO: convite ponta a ponta e recuperação de provisionamento parcial.
- VERIFICADO: as 20 tabelas públicas enumeradas têm RLS habilitado e pelo menos uma policy. CRM e Finance têm políticas de escrita por tenant e permissões; organizations possui somente SELECT por tenant. Policies de profiles e user_module_permissions foram inspecionadas estaticamente; isolamento real com duas identidades ainda NÃO VERIFICADO.
- RISCO A REVISAR: SELECT de crm_contacts e finance_transactions filtra tenant, mas não verifica nexus_can_read por módulo. Determinar regra de negócio e preparar testes antes de alterar políticas.
- BLOQUEADO: deployment Vercel dpl_B76yLj4LDnTiWn9wzAwdp7T9Aa8V falhou com BUILD_FAILED / Resource provisioning failed e sem eventos de build; Vite e Node 24.x confirmados. Não há causa raiz identificada.
- ATENÇÃO: existem commits concorrentes na branch e função implantada na versão 2; reler HEAD e comparar código antes de alterações ou redeploy.

### Prioridades do próximo ciclo

1. Obter evidências de provisionamento no painel/suporte da Vercel, citando deployment ID.
2. Testar RLS/RBAC com duas organizações e identidades controladas sem tocar dados reais; revisar leitura por módulo.
3. Testar convites E2E, duplicidade e recuperação de falhas parciais com conta autorizada.
4. Comparar código da função implantada versão 2 com a branch atual antes de nova implantação.
5. Manter PR #1 aberto e produção inalterada até validação.

## Atualizacao do ciclo — 2026-10-16: destino Supabase e build

- DESTINO AUTORIZADO PELO USUARIO: projeto Supabase `qesiqjcpphkwryjvpzmq` substitui `wrovgjhpyacmmetejiqk`. Nao executar novas alteracoes no banco antigo.
- BLOQUEADO: o conector administrativo Supabase respondeu `You do not have permission to perform this action` ao consultar o destino. Schema, RLS, Auth, Storage, migracoes, funcoes e dados do novo projeto seguem NAO VERIFICADOS.
- VERIFICADO: o frontend usa `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. No Vercel, `VITE_SUPABASE_URL` ainda aponta para o banco antigo; a chave Vite nao foi autenticada como pertencente ao destino. Nao substituir somente URL.
- APROVADO: deployment production Vercel `dpl_8BskAHSEmn9DX1jSmysKTMaEyDVJ` esta READY, com `vite build` concluido segundo 63 eventos observados. NAO VERIFICADO: login e conexao com Supabase novo. Nao publicar mudancas em Production antes dos testes.
- APROVADO: corrigido aviso de dependencia duplicada `vite` no `package.json`, commit `b67da35956774016200b5cb60a37e26277b8fb6e`, somente na branch `fix/persist-rbac-permissions`. CI `38874847419` concluiu success.
- PERSISTENCIA: issue GitHub #3 registra verificacoes e plano de migracao: https://github.com/dinheirodegraca013-spec/teste-nexus-teste/issues/3
- CONTINUIDADE: automacao ChatGPT `Ciclo autonomo NEXUS` (id `6ad1af88b44081919dfbe4dedf598ecf`) ativa de hora em hora. Prompt atualizado para destino Supabase novo. O runner GitHub Actions segue condicionado a `NEXUS_AUTONOMY_ENABLED=true` e `OPENAI_API_KEY`; nao declarar autonomia CI ativa ate confirmar essas configuracoes e observar uma execucao.
- ESTADO FINAL DESTE CICLO: EM DESENVOLVIMENTO. PR #1 continua rascunho; sem merge; sem mudanca em banco de producao; sem troca de credenciais Vercel; sem publicacao nova na main.

### Proximas acoes

1. Obter autorizacao administrativa para consulta ao novo Supabase e auditar schema, Auth, RLS e dados antes da migracao.
2. Revisar confiabilidade dos convites e seguranca por modulo na branch, com testes de autorizacao isolados.
3. Confirmar as duas variaveis Vite do destino no ambiente Preview, sem divulgar segredos, quando o banco estiver validado.
4. Rodar testes E2E, revisar PR e registrar a decisao de corte; preservar deployment READY existente ate entao.

## Ciclo orientado por logs: otimizacao de carregamento — 2026-10-16

- Evidencia inicial Vercel preview dpl_HXXSpdodPaiPfen3HP3vbuaZ5UVk: JS principal 859,16 kB (gzip 225,08 kB), com alerta do Vite de chunk maior que 500 kB; build completado. CI #42 (38875008174) concluiu success, mas continha alerta equivalente de chunk maior que 500 kB (895,17 kB, gzip 235,15 kB). Os valores variam conforme bundler/ambiente.
- Correção #1: src/App.tsx migrou 19 importacoes estaticas de paginas privadas para React.lazy/Suspense. Commit a0d7e55a2b1b25a5db1e0136cb4cb2f8f3c36f43. Vercel preview dpl_4fkUzwRUFaS9ffpShTNZHMkTdcGe READY, log mostrou JS principal 641,95 kB (gzip 185,30 kB), ainda com alerta. CI #44 (38875593998) success.
- Correção #2: vite.config.ts configurou manualChunks para isolar o SDK @supabase em supabase-vendor. Commit 0f91e8e5c2efe515832210a6a06cf9e1dbbba3e5. Vercel preview dpl_FC9UEMEbMn1TVKrbWHUzMAmKR1gz READY e log mostrou JS principal 421,12 kB (gzip 127,60 kB) e supabase-vendor 220,44 kB (gzip 57,64 kB); nenhum aviso de chunk acima de 500 kB. CI #46 (38875708349) success.
- Resultado: APROVADO para build, typecheck e reducao comprovada do principal chunk de 859,16 para 421,12 kB (-50,99%); nao comprova funcionalidade do sistema no browser. Exigem teste adicional de navegacao por modulos dinamicos, login e recursos apos carregamento.
- Logs runtime: consulta Vercel de 1 hora retornou 400 por limite de retencao Hobby; consulta de 15 minutos nao retornou eventos com niveis error/fatal. Nao tratar ausencia desses registros como ausencia de erros de frontend: NEXUS usa SPA estatica e problemas do browser exigem capturar console e rede em teste E2E.
- Backend: Supabase DESTINO qesiqjcpphkwryjvpzmq continua sem permissao administrativa. Variaveis VITE no Vercel permanecem associadas ao Supabase antigo ate migracao validada, sem alteracao feita. PR #1 segue draft, sem merge e sem mudanca de producao.
- Proximos ciclos: conferir console de navegador via teste E2E automatizado, fluxos de auth, perfis, permissoes e orgs; auditar codigo do switchOrganization (atualmente solicita UPDATE de organization_id do proprio perfil, operacao sensivel). A pagina OrganizationsPage exibe criacao de organizacao nao comprovada no backend. Nao alterar schema nem confiar apenas no typecheck.

## Ciclo autônomo — 2026-10-16: falha de consulta de perfil

- Tarefa única concluída: impedir que falhas de leitura de `profiles` sejam interpretadas como ausência de perfil e acionem `provision_new_user` durante o carregamento da sessão.
- Inspeção inicial: branch atual `fix/persist-rbac-permissions`, HEAD `40220f9`, árvore limpa; nenhuma alteração humana sobrescrita. O código ignorava erros retornados pela consulta e capturava exceções/timeouts sem interromper o caminho de provisionamento.
- Correção em `src/contexts/AuthContext.tsx`: erros retornados ou lançados encerram o carregamento, limpam perfil, organização, lista de organizações e permissões em cache e registram erro de inicialização. Uma consulta bem-sucedida sem perfil mantém o fluxo existente e suas restrições para convidados.
- **APROVADO:** `npm test` (2 arquivos, saída 0); `node tests/auth-profile-loading.test.mjs` (4 casos, saída 0). Os testes executam o callback real do AuthProvider com hooks e serviços simulados: erro retornado, rejeição, TimeoutError simulado e ausência confirmada de perfil. Verificam ausência de chamada à RPC nos erros e limpeza do acesso anterior. Não comprovam a passagem real dos 7 segundos do temporizador nem integração com Supabase.
- **APROVADO:** `npm run lint` e `npm run build`, ambos saída 0; Vite 6.4.4 compilou 2171 módulos, sem alerta de chunk maior que 500 kB. `git diff --check` sem erros.
- **REPROVADO (intermediário, resolvido):** a primeira versão do novo teste falhou porque carregava o runtime JSX real com hooks simulados. O runtime também foi isolado; as execuções finais acima passaram. Aviso ambiental observado: `NO_COLOR` ignorado devido a `FORCE_COLOR`.
- **NÃO VERIFICADO:** login no navegador, convite E2E, isolamento efetivo entre tenants e comportamento de requisições concorrentes de sessão. Nenhuma conexão com banco, migração, alteração de função privilegiada, workflow, ambiente, segredo, merge ou deploy foi realizada.
- Destino permitido pelas instruções atuais: `qidstqsbxwkbkwowhpab`. Referências anteriores a outros projetos neste documento são histórico e não autorizam acesso; nenhum projeto foi consultado neste ciclo.
- Próxima ação: revisar concorrência de `loadUserDataSafe` e eventos de sessão com identidades sintéticas; o callback em andamento é compartilhado sem chave por usuário. Confirmar uma reprodução antes de alterar o código. Estado permanece EM DESENVOLVIMENTO.

## Ciclo autônomo — 2026-10-16: concorrência no carregamento de identidade

- **Tarefa única concluída:** impedir compartilhamento de perfil/permissões entre carregamentos concorrentes de usuários diferentes e impedir que respostas antigas restaurem acesso após troca de identidade ou logout.
- **Inspeção:** branch atual `fix/persist-rbac-permissions`, HEAD inicial `521a2db`; `git status --short` e diff inicialmente vazios. Lidos este documento primeiro, `OBRAMAXAUTO.md`, auditoria técnica e skills `bug-hunter` / `qa-automation`. Os arquivos raiz `ESCOPO.md`, `BACKLOG.md`, `ESTADO.md`, `TESTES.md` e `AUDITORIA.md` não existem neste checkout; registro persistente concentrado aqui, sem criar escopo substituto.
- **Causa confirmada:** `loadUserDataSafe` reutilizava qualquer promessa em andamento sem comparar `authUser.id`. O usuário B não era consultado e recebia o resultado de A. Também não havia invalidação de respostas após logout.
- **Correção:** `src/contexts/AuthContext.tsx` deduplica somente cargas do mesmo usuário; nova carga limpa acesso em cache e recebe geração própria. Respostas e erros antigos são descartados em cada etapa assíncrona, inclusive antes de iniciar provisionamento após uma consulta obsoleta. Logout, evento sem sessão e desmontagem invalidam cargas pendentes; cadastro passa pelo mesmo carregador protegido. A finalização de uma carga antiga não limpa o controle da carga nova. Requisições já enviadas não são canceladas.
- **REPROVADO (RED esperado, resolvido):** `node tests/auth-profile-loading.test.mjs` antes da correção: 4 casos aprovados e 3 falhas novas; consultas observadas somente para A quando se esperavam A e B. `node --test tests/auth-profile-loading.test.mjs` também retornou saída 1 nessa etapa.
- **APROVADO:** `node tests/auth-profile-loading.test.mjs`, saída 0, 9 casos: erros de consulta, ausência confirmada, deduplicação por usuário, troca A/B com resposta/perfil ausente/erro antigo e logout durante consulta de perfil ou organização. Hooks e serviços simulados exercitam callbacks reais do provider com identidades sintéticas; nenhuma rede ou dado real.
- **APROVADO:** `npm test`, saída 0 (14 arquivos); `npm run lint`, saída 0; `npm run build`, saída 0, Vite 6.4.4 / 2172 módulos, sem alerta de chunk acima de 500 kB; `git diff --check`, saída 0. Aviso ambiental observado: `NO_COLOR` ignorado por presença de `FORCE_COLOR`.
- **NÃO VERIFICADO:** login/logout no navegador, eventos reais do SDK, isolamento RLS com dois tenants e convites E2E. Os testes não cobrem todas as intercalações dos métodos externos de autenticação (`signIn`, `getSession`, `signUp`) nem cancelam RPC já enviada. Não declarar autenticação inteira homologada.
- **Limites preservados:** sem banco, SQL, migração, deploy, merge, workflow, segredo ou arquivo de ambiente alterado. Trabalho somente neste checkout e branch atual; nenhuma mudança humana sobrescrita.
- **Próxima ação:** reproduzir com eventos sintéticos a corrida entre `getSession` inicial e `SIGNED_OUT` antes da resposta de sessão; só corrigir se confirmada. E2E autenticado com identidades controladas permanece pendente de ambiente de teste apropriado. Estado: EM DESENVOLVIMENTO.

## Ciclo autônomo — 2026-10-17: sessão inicial obsoleta após evento de autenticação

- **Tarefa única concluída:** impedir que o resultado tardio de `getSession` inicial restaure a identidade após `SIGNED_OUT` ou substitua uma sessão mais recente recebida por `SIGNED_IN`.
- **Inspeção inicial:** branch atual `fix/persist-rbac-permissions`, HEAD `e9153f8`, árvore e diff limpos. Lidos este registro primeiro, `OBRAMAXAUTO.md`, auditoria técnica e skills `bug-hunter` / `qa-automation`. Documentos raiz ESCOPO/BACKLOG/ESTADO/TESTES/AUDITORIA continuam ausentes; evidências preservadas aqui.
- **Causa confirmada:** o efeito de inicialização verificava apenas montagem do componente antes de aplicar o snapshot de sessão. Um evento posterior não invalidava esse snapshot, permitindo nova consulta e carregamento de acesso do usuário antigo.
- **Correção:** `src/contexts/AuthContext.tsx` invalida o snapshot inicial ao receber evento diferente de `INITIAL_SESSION`, descarta resultado/erro/rejeição obsoletos e impede que sua finalização altere o estado de carregamento controlado pelo evento mais recente. O watchdog inicial é encerrado nesse evento. A invalidação de cargas de perfil existente continua responsável pelas respostas de perfil já em andamento.
- **REPROVADO (RED esperado, resolvido):** primeira execução de `node tests/auth-profile-loading.test.mjs`: nove casos anteriores passaram e quatro novos falharam. Observadas consulta indevida de `user-a` após logout/troca e substituição da sessão B por resposta antiga sem sessão.
- **APROVADO:** execução final de `node tests/auth-profile-loading.test.mjs`, saída 0, 16 casos. Os sete casos novos cobrem sessão, erro retornado e rejeição tardios após `SIGNED_OUT`/`SIGNED_IN`, além da inicialização normal sem evento posterior. Testes executam efeito e callbacks reais com hooks, serviços e eventos simulados, sem rede ou dados reais.
- **APROVADO:** `npm test`, saída 0 (14 arquivos); `npm run lint`, saída 0; `npm run build`, saída 0 (Vite 6.4.4, 2172 módulos, sem alerta de chunk acima de 500 kB). Aviso ambiental sem falha: `NO_COLOR` ignorado por presença de `FORCE_COLOR`.
- **NÃO VERIFICADO:** navegador/SDK reais, RLS multitenant e convite E2E. Os testes não simulam todas as intercalações com `signIn`, `signUp`, `refreshUserData` ou múltiplos eventos simultâneos; nenhuma homologação integral de autenticação é declarada.
- **Limites:** somente código, teste e este documento alterados no checkout/branch atual. Sem SQL, banco, migração, workflow, ambiente, segredo, merge ou deploy. Nenhuma alteração humana sobrescrita; nenhum bloqueio impediu esta tarefa local.
- **Próxima ação:** reproduzir separadamente uma resposta tardia de `refreshUserData` após `SIGNED_OUT`, usando sessão sintética e promessa controlada; corrigir somente se o problema for confirmado. E2E permanece pendente de ambiente com identidades de teste. Estado: EM DESENVOLVIMENTO.
## Ciclo autônomo — 2026-10-16: contenção de leitura por módulo

- **APROVADO PELO USUÁRIO:** aplicação no Supabase DEV autorizado `qidstqsbxwkbkwowhpab` da migração `20261016210000_nexus_module_read_rls`.
- **APLICADO:** as políticas SELECT de `goals`, `campaign_events`, `meetings`, `materials_inventory`, `material_distributions`, `leaders`, `coordinators`, `crm_contacts` e `field_presences` agora exigem administrador ou a permissão explícita de módulo compatível com o escopo hierárquico.
- **APROVADO:** `supabase/tests/nexus_security_contract.sql` retornou sem falhas após a migração; inspeção em `pg_policies` confirmou 9 de 9 políticas contendo a verificação de `user_module_permissions`.
- **NÃO VERIFICADO:** teste autenticado de negação com duas organizações e papéis não administrativos. O ambiente não possui permissões de módulo provisionadas; não inferir cobertura real apenas da inspeção de policy.
- **PENDENTE:** os avisos de Security Advisor permanecem: tabelas privadas sem policy pública, três funções SECURITY DEFINER executáveis por `authenticated` e proteção de senhas vazadas desativada. Nenhuma dessas configurações foi alterada neste ciclo.
- **APROVADO:** validação transacional de RLS com fixtures descartadas por `ROLLBACK`: gestor sem `goals` recebeu 0 linhas; após a concessão explícita de `can_read`, recebeu 1 linha do seu tenant e nenhuma linha do segundo tenant. Nenhuma conta ou dado de teste permaneceu no banco.

## Ciclo autônomo — 2026-10-16: operações de organização

- **CORRIGIDO:** `organizationsService.update` agora falha fechado quando RLS não altera nenhuma linha, evitando confirmação falsa em páginas administrativas.
- **CORRIGIDO:** onboarding só exibe sucesso após confirmação da atualização da organização e, quando informado, da criação do coordenador.
- **CORRIGIDO:** a página de planos não altera mais a assinatura diretamente no navegador; alteração comercial exige fluxo próprio ainda não implementado.
- **APROVADO:** 163 testes, `npm run lint` e `npm run build` concluíram com sucesso. Próxima tarefa independente: revisar fluxos de configuração da organização e erros de integração sem sessão E2E.

## Ciclo autônomo — 2026-10-16: confirmação de criações

- **CORRIGIDO:** os serviços de criação operacionais passam a exigir a linha persistida antes de retornarem sucesso; respostas RLS vazias agora retornam `CREATE_NOT_CONFIRMED`.
- **COBERTURA:** coordenação, liderança, CRM, metas, eventos, reuniões, presença, materiais, distribuição, adesivagem e demandas possuem teste de resposta vazia e de sucesso confirmado.
- **APROVADO:** 24 testes específicos; suíte completa com 187 testes; `npm run lint`, `npm run build` e verificação de whitespace concluíram sem falhas.
- **PENDENTE EXTERNO:** commit, push, atualização do PR e preview dependem da identidade Git local do responsável; nenhuma identidade foi inferida.

## Integração remota — 2026-10-16

- **INTEGRADO:** commit remoto `e9153f8` de proteção contra respostas tardias de autenticação, sem reintroduzir a listagem ou a troca de organizações no navegador.
- **APROVADO:** conflitos resolvidos com 191 testes, `npm run lint`, `npm run build` e verificação de whitespace aprovados.
- **VERIFICADO:** o preview remoto da branch está `READY` no commit `e9153f8`; as alterações locais ainda aguardam identidade Git para commit e push.
- **VERIFICADO:** requisição autenticada pelo conector ao preview retornou HTTP 200 e o documento HTML do NEXUS. Isso não substitui validação de login, RBAC ou operações autenticadas.

## Ciclo autônomo — 2026-10-16: confirmação de permissões

- **CORRIGIDO:** `permissionsService.upsertPermissions` agora recusa lote vazio e exige retorno completo de todas as permissões solicitadas; RLS que oculte uma ou todas as linhas não gera confirmação de sucesso.
- **APROVADO:** testes de retorno vazio, parcial, completo e lote vazio; suíte total com 195 testes, lint, build e verificação de whitespace aprovados.
- **COMPLEMENTO:** lote parcialmente inválido agora é recusado antes da chamada ao banco, sem descartar entradas silenciosamente. Teste reproduziu a falha anterior; suíte com 196 testes, lint e build aprovados.
- **COMPLEMENTO:** confirmação compara usuário, módulo e ações efetivamente retornadas, não somente a quantidade de linhas. Teste reproduziu retorno divergente; 197 testes, lint e build aprovados.

## Revisão dos advisors — 2026-10-17

- **SEGURANÇA:** permanecem os avisos já registrados sobre duas tabelas privadas sem policies, três funções `SECURITY DEFINER` acessíveis por usuários autenticados e proteção contra senhas vazadas desativada. Não houve alteração no banco ou no Auth.
- **DESEMPENHO:** o advisor aponta duas FKs privadas sem índice de cobertura e 12 índices sem uso observado. Não remover índices com base apenas nesse indicador; verificar carga e planos antes de propor alteração estrutural.
- Referências: https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys e https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index.
- Próxima ação: avaliar custo das duas FKs sob carga real e apresentar qualquer SQL estrutural para aprovação específica; manter commit e E2E pendentes da identidade Git e sessão de teste.

## Ciclo autônomo — 2026-10-17: inicialização da autenticação

- **CORRIGIDO:** uma resposta tardia de `getSession` não restaura a sessão depois de `SIGNED_OUT` nem sobrescreve um evento de autenticação mais recente.
- **EVIDÊNCIA:** teste isolado reproduziu a restauração indevida antes da correção e passou depois; não substitui validação em navegador com sessão real.
- **APROVADO:** 198 testes, `npm run lint`, `npm run build` e verificação de whitespace sem falhas.
- **PRÓXIMA AÇÃO:** validar o fluxo autenticado em navegador e publicar as alterações após obter identidade Git; revisar riscos de RLS sem executar SQL não aprovado.

## Ciclo autônomo — 2026-10-17: atualização tardia de sessão

- **CORRIGIDO:** `refreshUserData` não restaura sessão antiga após `SIGNED_OUT` quando a recuperação de sessão responde tardiamente.
- **EVIDÊNCIA:** teste isolado reproduziu o usuário antigo restaurado antes da correção e passou após o controle de geração; sem uso de rede, contas ou dados reais.
- **APROVADO:** 199 testes, `npm run lint` e `npm run build`. A validação autenticada no navegador permanece pendente.
- **PRÓXIMA AÇÃO:** auditar as demais intercalações de login e atualização; commit e PR continuam pendentes da identidade Git autorizada.

## Ciclo autônomo — 2026-10-17: saída concorrente com login

- **CORRIGIDO:** `SIGNED_OUT` durante o login invalida o carregamento do perfil; uma resposta de login anterior à saída não é aplicada ao estado da interface.
- **EVIDÊNCIA:** dois testes isolados falharam antes das correções e passaram depois; um terceiro confirmou o login sem saída concorrente. Os testes simulam o SDK e não comprovam invalidação de tokens ou comportamento em navegador real.
- **APROVADO:** 202 testes, `npm run lint` e `npm run build`; sem execução de SQL ou alteração em serviços externos.
- **PRÓXIMA AÇÃO:** validar sessões reais e logout entre abas em ambiente DEV; publicar a branch somente após identidade Git informada.

## Ciclo autônomo — 2026-10-17: evento inicial tardio

- **CORRIGIDO:** um evento `INITIAL_SESSION` recebido após outro evento de autenticação não sobrescreve o estado mais recente da interface.
- **EVIDÊNCIA:** a sequência sintética `SIGNED_OUT` seguida de `INITIAL_SESSION` restaurava o usuário antes da alteração e não restaura depois. A reprodução usa SDK simulado; a ordem efetiva entre abas não foi comprovada.
- **APROVADO:** 203 testes, `npm run lint` e `npm run build`; nenhum serviço externo foi alterado.
- **PRÓXIMA AÇÃO:** validar eventos reais e revogação de sessão em navegador DEV; publicar após obtenção de identidade Git.

## Ciclo autônomo — 2026-10-17: território no onboarding

- **CORRIGIDO:** o cadastro inicial não substitui mais território ausente por um valor fictício. Quando há coordenador, o território informado é exigido antes da atualização da organização; o coordenador continua opcional.
- **EVIDÊNCIA:** teste do componente com serviços simulados registrou criação indevida antes da correção; após a correção, confirmou bloqueio, cadastro informado e fluxo sem coordenador. Não houve gravação real.
- **APROVADO:** 206 testes, `npm run lint` e `npm run build`; não foi alterado banco ou serviço externo.
- **PRÓXIMA AÇÃO:** validar experiência e sessão no navegador DEV e publicar as alterações quando houver identidade Git autorizada.

## Ciclo autônomo — 2026-10-17: acessibilidade do login

- **CORRIGIDO:** o rótulo visível de senha está associado ao campo de entrada na tela de login.
- **EVIDÊNCIA:** no navegador local, a árvore de acessibilidade mostrava o campo sem nome; após a correção passou a identificá-lo como `Senha`. Teste automatizado de renderização falhou antes e passou depois.
- **APROVADO:** 207 testes, `npm run lint` e `npm run build`; servidor local de teste encerrado. Não houve login nem uso de credenciais.
- **PRÓXIMA AÇÃO:** validar login autenticado e sessões em ambiente DEV; publicação continua pendente de identidade Git.

## Revisão de CI e branch — 2026-10-17

- **VERIFICADO:** PR #1 permanece aberto e em rascunho; a branch remota avançou dois commits além de `e9153f8`, chegando a `e01b94e`, incluindo mudanças nos mesmos arquivos de autenticação e testes.
- **FALHA REMOTA:** CI `38995287973` reprovou o teste `zero-row organization update must not report success`; typecheck e validação das Edge Functions passaram, mas o build do job não rodou. Status Vercel do commit remoto: sucesso.
- **EVIDÊNCIA LOCAL:** os três testes remotos de confirmação de organização passaram contra a correção já preparada localmente; isso não altera nem comprova aprovação do CI remoto.
- **PRÓXIMA AÇÃO:** conciliar cuidadosamente os commits remotos e as alterações locais, preservando testes de ambos; obter identidade Git antes do commit, publicar a branch e verificar o novo CI. Não fazer force-push nem merge.

## Conciliação de branch — 2026-10-17

- **INTEGRADO:** branch local avançada por fast-forward até `e01b94e`; alterações locais reaplicadas e conflitos de documentação, autenticação e testes conciliados sem reescrever commits.
- **PRESERVADO:** testes remotos de inicialização, correções e testes locais; o stash de segurança anterior à conciliação permanece disponível.
- **APROVADO:** 217 testes, `npm run lint` e `npm run build`. O teste remoto antes reprovado também passou localmente; CI do PR ainda não foi atualizado.
- **PRÓXIMA AÇÃO:** obter nome e e-mail de autoria Git, criar commit e enviar a branch, sem incluir este documento local nem fazer merge ou deploy de produção.

## Observabilidade DEV — 2026-10-17 02:30–03:30 UTC

- **VERIFICADO:** consulta agregada e somente leitura no projeto DEV autorizado retornou 483 eventos, todos identificados como `pgbouncer_logs`; não foram expostos conteúdos dos registros.
- **LIMITAÇÃO:** a consulta de gravidade falhou porque `severity` não é campo disponível; a tentativa de descrição do esquema retornou erro do backend. As contagens não comprovam ausência de erros nem a cobertura dos serviços sem registros no intervalo.
- **COMPLEMENTO:** documentação oficial indica que a mensagem está em `event_message`. A busca agregada por palavras `error`, `fatal`, `panic`, `warning` ou `warn` encontrou zero ocorrências entre os 483 eventos do pooler, sem expor mensagens. Essa busca textual não equivale a uma classificação completa de erros.
- **PRÓXIMA AÇÃO:** manter validação autenticada em navegador pendente e não alterar configuração dos serviços. Referência: https://supabase.com/docs/guides/observability/advanced-log-filtering.

## Teste hierárquico multi-tenant — 2026-10-17

- **FALHA REPRODUZIDA:** o teste transacional de duas organizações falhou para o líder A após a política de leitura passar a exigir permissão de módulo; os dados sintéticos antigos não incluíam as concessões necessárias.
- **CORRIGIDO:** incluídas apenas concessões de leitura nas fixtures dos perfis testados, mantendo o visualizador sem concessões. Nenhuma política, função ou estrutura do banco foi alterada.
- **VERIFICADO:** o script passou no DEV autorizado com `ROLLBACK`, cobrindo leituras hierárquicas, dois tenants e chamadas RPC positivas e negativas previstas no script. Consulta posterior encontrou zero organizações, usuários e permissões das fixtures identificadas.
- **VERIFICAÇÕES:** `npm test` passou com 217 testes; `npm run lint` e `npm run build` passaram. Testes emitiram aviso de variáveis Supabase ausentes neste ambiente; isso não valida autenticação no navegador.
- **PRÓXIMA AÇÃO:** reforçar o teste para verificar explicitamente os identificadores das linhas visíveis, além das contagens; obter identidade Git para publicar o PR sem incluir esta documentação local.

## Reforço do teste multi-tenant — 2026-10-17

- **VERIFICADO:** o teste de leitura agora combina contagem total com identificadores esperados de organização e de líder para administrador, líderes, coordenador e controlador; CRM e presença também conferem vínculo e organização. O teste não cobre toda a matriz de operações e perfis.
- **EVIDÊNCIA:** no DEV autorizado, uma alteração temporária no identificador esperado do líder para o administrador foi rejeitada; o script original passou. Os dois cenários foram transacionais, sem alteração de políticas ou funções, e após o rollback havia zero organizações, usuários e permissões identificados das fixtures.
- **VERIFICAÇÕES:** `npm test` passou com 217 testes; `npm run lint` e `npm run build` passaram. O aviso local de variáveis Supabase ausentes continua aplicável.
- **PRÓXIMA AÇÃO:** ampliar a cobertura dinâmica para negação por ausência de permissão e escopo intratenant, sem alterar políticas; obtenção de identidade Git segue necessária para publicar o PR.

## Escopo entre equipes da mesma organização — 2026-10-17

- **VERIFICADO:** foi adicionada uma segunda equipe sintética na organização A. No DEV, o administrador visualizou os dois líderes e contatos da sua organização; líder, coordenador e controlador testados continuaram vendo apenas o líder do seu escopo, e o líder viu apenas seu contato. O teste também mantém a organização B.
- **EVIDÊNCIA:** script transacional aprovado e `ROLLBACK`; contagens posteriores das organizações, coordenadores e líderes identificados nas fixtures foram zero. Nenhuma política ou função foi modificada.
- **VERIFICAÇÕES:** `npm test` passou com 217 testes; `npm run lint` e `npm run build` passaram. Variáveis Supabase ausentes no ambiente local geraram aviso durante os testes.
- **PRÓXIMA AÇÃO:** cobrir dinamicamente os demais papéis e negação explícita por módulo; publicar PR depende da identidade Git e homologação autenticada continua pendente.

## Negação de leitura por módulo — 2026-10-17

- **VERIFICADO:** no DEV, um líder sintético com vínculo hierárquico e sem concessões não visualizou líderes, CRM ou presenças; outro líder com leitura de líderes e CRM explicitamente negado visualizou seu líder, mas não contatos.
- **EVIDÊNCIA:** o script passou com `ROLLBACK`. Duas mutações temporárias nas próprias fixtures, concedendo respectivamente líderes ao primeiro usuário e CRM ao segundo, provocaram as falhas esperadas; o script original voltou a passar. Não houve alteração de políticas ou funções. A consulta posterior encontrou zero usuários, vínculos e concessões dos dois novos perfis sintéticos.
- **VERIFICAÇÕES:** `npm test` passou com 217 testes; `npm run lint` e `npm run build` passaram. Há aviso local de variáveis Supabase ausentes; isso não valida autenticação no navegador.
- **PRÓXIMA AÇÃO:** ampliar a matriz dinâmica para perfis bloqueados, outros papéis e ações de escrita; publicação do PR ainda depende da identidade Git.

## Perfis bloqueados no banco — 2026-10-17

- **VERIFICADO:** administrador e líder sintéticos bloqueados não visualizaram líderes nem CRM no DEV; o líder possuía vínculo e concessões explícitas de leitura. Esse resultado cobre somente os perfis e tabelas exercitados.
- **EVIDÊNCIA:** ao alterar temporariamente cada fixture para desbloqueada, o teste acusou a leitura esperada; o cenário original passou com `ROLLBACK`. Consulta posterior confirmou zero usuários, perfis, vínculos e concessões identificados dos dois perfis. Nenhuma política ou função foi alterada.
- **VERIFICAÇÕES:** `npm test` passou com 217 testes; `npm run lint` e `npm run build` passaram. Persiste aviso local de variáveis Supabase ausentes.
- **PRÓXIMA AÇÃO:** avançar na matriz de escrita, outros papéis e testes autenticados em navegador; identidade Git ainda necessária para atualizar o PR.

## Escrita autenticada e isolamento — 2026-10-17

- **VERIFICADO NO DEV:** o administrador sintético inseriu e atualizou líder da própria organização; inserção cruzada foi rejeitada e atualização cruzada afetou zero linhas. Líder sem privilégio de escrita e administrador bloqueado não conseguiram inserir ou atualizar líder.
- **PERFIS:** o líder atualizou seu nome, não atualizou outro perfil e não conseguiu promover seu próprio papel. As operações foram restritas a fixtures e revertidas na transação; não foram executadas exclusões nem mudanças em políticas ou funções.
- **EVIDÊNCIA:** o teste passou; uma mutação temporária que substituiu o líder por administrador provocou a falha esperada para a asserção de atualização. Após `ROLLBACK`, organizações, líderes e perfis das fixtures consultadas tinham contagem zero. A cobertura não representa todas as tabelas, papéis ou operações.
- **VERIFICAÇÕES:** `npm test` passou com 217 testes; `npm run lint` e `npm run build` passaram. Permanece aviso local de variáveis Supabase ausentes.
- **PRÓXIMA AÇÃO:** avaliar escrita cruzada nas demais entidades e testes autenticados em navegador; a atualização do PR depende da identidade Git.

## Integração dos relatórios horários — 2026-10-17

- **CONECTADO:** a automação existente passou a consultar a conversa `NEXUS — Continuação automática` (`6ad27ddf-e454-83e8-83ae-6df0cb5699fc`) em suas execuções, tratando os relatórios como dados a verificar. A frequência, prazo e preferência de notificação anteriores foram preservados.
- **TRIAGEM:** o relatório aponta falha de carregamento em `GoalsPage.tsx`: inspeção do código mostra que as respostas de metas e coordenadores incluem `error`, mas a página usa apenas `data`; a ausência de organização também retorna antes de desligar o carregamento. Ainda falta reprodução automatizada antes da correção.
- **AUDITORIA DE INTEGRIDADE:** consulta somente leitura no DEV confirmou chaves estrangeiras compostas por organização para `crm_contacts.leader_id`, `field_presences.leader_id` e `leaders.coordinator_id`. A existência das constraints não substitui um teste de inserção e atualização adversarial.
- **PRÓXIMA AÇÃO:** reproduzir a falha de metas com testes e corrigir somente após comprovação; validar as referências cruzadas com fixtures transacionais. Não tratar estados antigos de CI ou preview do outro relatório como estado atual.

## Risco de integridade do estoque — 2026-10-17

- **CONFIRMADO POR INSPEÇÃO:** tanto o arquivo local quanto `MaterialsPage.tsx` da branch remota registram a distribuição e atualizam o saldo em chamadas separadas. A resposta de `updateItem` contém `error`, mas é ignorada antes da mensagem de sucesso; uma falha após a criação pode deixar saldo e histórico inconsistentes. Valores calculados no cliente também podem perder atualizações concorrentes.
- **LIMITAÇÃO:** não foi feita distribuição real nem teste concorrente. A inspeção não demonstra ocorrência em dados existentes, nem comprova o estado da produção. Uma correção completa requer operação atômica no servidor, testes de concorrência e aprovação específica para o SQL/função; não foi aplicado SQL.
- **ESTADO DO PR:** outro relatório indica avanço remoto para `0ca32966`; o arquivo remoto de materiais foi consultado diretamente, mas o estado atual completo de CI e do commit não foi verificado nesta rodada. Preservar as alterações locais e conciliar a branch antes de publicar.
- **PRÓXIMA AÇÃO:** especificar e testar uma operação transacional segura, apresentar o SQL para aprovação e revisar a interface para tratar falhas parciais sem permitir tentativas cegas duplicadas.

## Triagem de convite — 2026-10-17

- **CONFIRMADO LOCALMENTE:** `RegisterPage.tsx` aplica `decodeURIComponent` a valores já decodificados por `URLSearchParams`. Em Node, uma URL sintética com nome contendo `%` resultou em `URIError` na segunda decodificação.
- **LIMITAÇÃO:** não foi executado fluxo real de convite nem examinados dados pessoais. O relatório externo indica bloqueio de segurança ao tentar gravar a correção; não foi tentado contorná-lo.
- **PRÓXIMA AÇÃO:** verificar o motivo do bloqueio e obter autorização necessária antes de corrigir, com testes de regressão para `%`, caracteres Unicode e valores percentuais literais; conciliar a branch remota antes da publicação.

## Retomada e triagem de relatórios — 2026-10-17

- **BRANCH:** comparação somente leitura pelo GitHub mostrou a branch remota quatro commits à frente do HEAD local `e01b94e`; há alterações locais em arquivos também alterados remotamente. Preservar as alterações existentes e reconciliar antes de publicar; identidade Git local não está configurada.
- **AUTENTICAÇÃO:** o código local e o remoto chamam `provision_new_user` no cadastro com sessão imediata, sem condicionar a chamada ao papel ou vínculo de convite. A execução efetiva e o resultado da função no banco não foram testados nesta rodada; não concluir que houve criação indevida em dados reais. O outro relatório informa bloqueio de segurança ao tentar alterar esse fluxo; não foi repetida a operação bloqueada.
- **CSV:** o código local e o remoto incluem valores entre aspas sem escapar aspas internas nem neutralizar fórmulas. Uma reprodução sintética em Node gerou `"=1+1","Ana "A"","Rua #2"`; `encodeURI` deixou `#2` como fragmento da URL. Não foi aberto arquivo em planilha nem foram utilizados dados reais. O relatório externo informa bloqueio ao tentar gravar a correção; não foi repetida a operação bloqueada.
- **CI:** a consulta à execução `39057130731` retornou lista vazia de jobs; isso não comprova aprovação. A situação atual completa do CI e a aplicação da correção de convite continuam não verificadas.
- **VERIFICAÇÕES LOCAIS:** `npm test` passou com 217 testes; `npm run lint` e `npm run build` passaram. Os testes alertaram que as variáveis Supabase não estão configuradas neste ambiente; não houve teste autenticado.
- **PRÓXIMA AÇÃO:** esclarecer os bloqueios de segurança antes de repetir alterações, reconciliar a branch com preservação das mudanças locais e validar com testes sintéticos; não aplicar SQL estrutural, RLS ou funções privilegiadas sem apresentação e aprovação específica.

## Agenda de eventos — 2026-10-17

- **CORREÇÃO LOCAL:** o carregamento de eventos agora reconhece o erro retornado pelo serviço, mostra falha persistente com tentativa novamente e interrompe o carregamento se não houver organização. Alterações ainda não publicadas.
- **EVIDÊNCIA:** teste sintético da função real de carregamento falhou antes da correção por ausência de aviso e passou depois. `npm test`: 218 aprovados; `npm run lint` e `npm run build`: aprovados. Os testes alertam sobre variáveis Supabase ausentes localmente.
- **LIMITES:** teste não exercita o navegador nem troca de organização durante consulta em andamento. CI remoto e homologação autenticada não verificados nesta rodada.
- **PRÓXIMA AÇÃO:** testar a interface e mudanças concorrentes de sessão/organização; reconciliar branch remota e preservar alterações locais antes de publicar.

## Concorrência na agenda — 2026-10-17

- **REPRODUZIDO E CORRIGIDO LOCALMENTE:** uma resposta antiga sobrescrevia o resultado de atualização mais recente; o teste sintético falhou antes e passou depois. A versão da consulta também é invalidada na limpeza do efeito.
- **VERIFICAÇÕES:** `npm test`: 219 aprovados; `npm run lint` e `npm run build`: aprovados. Persistem avisos de configuração Supabase ausente nos testes.
- **LIMITES:** mudança de organização e desmontagem não foram reproduzidas em navegador; a correção não foi publicada e não substitui validação multi-tenant no servidor. Conciliar a branch remota preservando os arquivos existentes antes de publicar.

## Renderização da agenda entre organizações — 2026-10-17

- **REPRODUÇÃO SINTÉTICA:** com dados de outra organização já no estado, a renderização da agenda expunha o título antigo antes do efeito de carregamento. O teste de renderização isolada falhou antes da alteração e passou depois.
- **CORREÇÃO LOCAL:** a lista e sua contagem são exibidas somente se associadas à organização atual. `npm test`: 220 aprovados; lint e build aprovados. Há aviso de variáveis Supabase locais ausentes.
- **LIMITES:** sem teste de navegador real; revisão de modal aberto e ações pendentes durante troca de organização continua necessária. A correção não comprova isolamento no banco e ainda não foi publicada.

## Formulário de evento entre organizações — 2026-10-17

- **REPRODUÇÃO E CORREÇÃO LOCAL:** um modal de evento previamente aberto permanecia aberto na renderização de outra organização. Um teste sintético falhou antes e passou depois; a exibição e o envio agora verificam a organização de abertura, e o efeito limpa a seleção na mudança de organização.
- **VERIFICAÇÕES:** `npm test`: 221 aprovados; `npm run lint` e `npm run build`: aprovados. As variáveis Supabase seguem ausentes no ambiente de testes.
- **LIMITES:** não foi testado em navegador nem o resultado de uma gravação já iniciada antes da troca de sessão; proteção da interface não substitui RLS. Mudanças continuam locais, sem CI ou publicação.

## Testes adicionais da agenda — 2026-10-17

- **VERIFICADO COM SERVIÇO SIMULADO:** ausência de organização encerra carregamento, sinaliza erro e não consulta eventos; resposta bem-sucedida armazena a lista e encerra carregamento.
- **SUÍTE:** 223 testes aprovados; lint e build aprovados. O ambiente de teste alerta que variáveis Supabase não estão configuradas.
- **PRÓXIMA AÇÃO:** validar comportamento real da interface e das gravações pendentes durante troca de sessão; conciliar a branch antes de publicar.

## Navegador local sem autenticação — 2026-10-17

- **VERIFICADO:** Vite iniciado em `127.0.0.1`; Chrome headless com navegação externa bloqueada abriu `/app/eventos` sem sessão e apresentou a tela de login. O endereço permaneceu `/app/eventos`; não se observou redirecionamento de URL. O processo local foi encerrado após o teste.
- **LIMITES:** este teste não acessou dados reais nem a agenda autenticada; não comprova RLS, troca de organização, modal, gravações ou homologação. Playwright existe no runtime fornecido, mas o Chromium desse pacote está ausente; foi utilizado o Chrome instalado.
- **PRÓXIMA AÇÃO:** preparar ambiente autenticado sintético isolado para validar agenda e fluxos de sessão, sem expor credenciais nem alterar dados reais.

## Logs agregados DEV — 2026-10-17

- **CONSULTA SOMENTE LEITURA:** o projeto autorizado respondeu `ACTIVE_HEALTHY`. Na janela padrão das últimas 24 horas, PostgreSQL retornou 56 registros LOG `00000`, sete ERROR `P0001`, dois WARNING (`25P01` e `25001`) e um LOG `08006`. Não foram expostas mensagens nem informações pessoais.
- **OUTRAS FONTES:** busca textual limitada por error/fatal/panic/warning não encontrou correspondência nos 11.592 registros do pooler, 77 do PostgREST e dois do Storage; isso não comprova ausência de falhas. A classificação textual dos sete P0001 não identificou categoria específica.
- **LIMITAÇÃO:** não foi possível atribuir os sete erros a testes ou fluxos reais somente com as contagens; não há evidência suficiente para alterar código ou banco. Nenhum SQL mutável foi executado.
- **PRÓXIMA AÇÃO:** correlacionar P0001 por horário e operação com dados sintéticos e metadados minimizados, sem publicar payloads de logs ou assumir que sejam incidentes.

## Correlação de logs DEV — 2026-10-17

- **SOMENTE LEITURA:** os sete erros P0001 ocorreram às 03h UTC; seis mensagens contêm expressões compatíveis com asserções sintéticas. Os sete comandos registrados incluem expressões encontradas nos testes SQL locais, mas isso não comprova, por si só, que todos os erros tenham sido esperados ou inofensivos.
- **LIMITAÇÃO:** não foram divulgados comandos, mensagens completas ou dados pessoais. A causa exata, o resultado dos testes e qualquer impacto real continuam sem confirmação; nenhum SQL mutável foi executado.
- **PRÓXIMA AÇÃO:** correlacionar os resultados dos testes de segurança com suas execuções e validar os fluxos autenticados em ambiente sintético, preservando as restrições de RLS.

## Asserção de escrita em lideranças — 2026-10-17

- **EVIDÊNCIA EM LOG:** um dos sete P0001 corresponde à mensagem `Non-admin leader update was permitted`; o comando registrado inclui teste com papel `authenticated`, a asserção e `ROLLBACK`. O teste local contém essa asserção após tentativa de UPDATE por líder não administrador. Isso indica falha de teste registrada às 03h UTC, mas não comprova o estado atual nem exposição de dados reais; a versão exata do teste executado e a conclusão da transação não foram verificadas.
- **ESTADO ATUAL, SOMENTE LEITURA:** a política `leaders_update` exige organização correspondente e `private.nexus_is_admin()` em USING e WITH CHECK. A presença da política não comprova seu comportamento efetivo nem explica a falha histórica.
- **PENDÊNCIA DE SEGURANÇA:** conferir histórico e contexto da execução e reproduzir isoladamente sem dados reais somente quando houver ambiente apropriado; não afirmar homologação de escrita por papel com base apenas na política ou no registro anterior de sucesso. Não se executou SQL mutável nem se modificou RLS.

### Complemento da investigação

- O comando registrado contém, nesta ordem, `SET LOCAL ROLE authenticated`, o bloco `write_test`, `RESET ROLE` e `ROLLBACK`; o contexto aponta para a linha 28 do bloco, compatível com a asserção de atualização por líder. A presença desses comandos no log não comprova que todos foram executados nem a efetivação do rollback.
- Consulta atual de catálogo mostra RLS habilitada em `leaders`; `authenticated` não é superusuário, não possui BYPASSRLS e não é membro do proprietário. A função atual `private.nexus_is_admin()` consulta o perfil ativo e aceita apenas `admin` ou `superadmin`.
- O teste local de escrita é parte de alterações ainda não commitadas e não estava incluído no teste mais antigo registrado como aprovado. Persistem a divergência entre a falha observada e a configuração atual e a necessidade de reprodução isolada com captura da identidade efetiva, sem usar dados reais.
- Consulta posterior, somente leitura, encontrou zero dos IDs sintéticos explícitos do teste nas tabelas `organizations`, `auth.users` e `leaders`. Isso não comprova o rollback histórico nem verifica todas as tabelas. O histórico lista 13 migrações; seus identificadores não comprovam a data efetiva de aplicação ou a política vigente no instante da falha.

## Revisão da PR e divergência local — 2026-10-17

- **GitHub:** PR #1 aberta em rascunho no commit `6b1917997ef3a6d6d30092f3a0c6ad4242a3d31f`; branch remota está quatro commits à frente do HEAD local `e01b94e`, com alterações sobrepostas a arquivos locais já modificados. Nenhum merge, rebase, commit ou push foi realizado.
- **CI:** workflow 39057130731 terminou em `action_required`; status Vercel aponta sucesso, sem comprovar fluxos autenticados. A API não retornou revisões submetidas. A descrição da PR contém evidências antigas e precisa ser reconciliada antes da homologação, preservando seu conteúdo e o histórico.
- **PRÓXIMA AÇÃO:** conciliar os arquivos sobrepostos sem descartar modificações, validar o HEAD integrado e esclarecer a ação necessária no CI antes de publicar. Segurança de escrita por papel e E2E continuam pendentes.
- **CAUSA DO CI:** a página da execução 39057130731 informa que o workflow aguarda aprovação de um mantenedor na PR #1; a API retornou lista de jobs vazia. A aprovação não foi concedida nem foi alterada qualquer proteção. Após a aprovação, verificar o resultado efetivo dos jobs e o commit testado.

## Corrida de atualização da agenda — 2026-10-17

- **REPRODUZIDO:** uma atualização iniciada pelo callback da organização anterior após a mudança invalidava o carregamento da organização atual. Teste sintético com referências de hooks persistidas falhou antes da correção e passou depois.
- **CORREÇÃO LOCAL:** o carregamento rejeita callbacks de organização anterior após a organização atual ser confirmada no ciclo de renderização. A alteração não foi publicada.
- **LIMITES:** o teste simula hooks e serviços; não substitui navegador autenticado nem valida resultado de gravações em trânsito, mensagens e modal após troca de sessão. RLS e banco não foram alterados.
- **PRÓXIMA AÇÃO:** validar o ciclo completo de gravação/troca de sessão em ambiente sintético e conciliar as alterações locais com a branch remota antes de publicar.
- **REGRESSÃO ADICIONAL:** resposta de erro já em andamento da organização anterior podia ser exibida após a mudança, antes do efeito de limpeza. Um teste com hooks simulados falhou antes e passou depois de invalidar a requisição no efeito de layout; permanece pendente validação com React e navegador reais.
- **GRAVAÇÃO EM TRÂNSITO:** teste sintético reproduziu mensagem de sucesso de criação da organização anterior na organização seguinte; criação e atualização agora ignoram resultados e erros após troca de organização. A requisição já enviada não é cancelada e sua autorização depende do servidor. Persistem testes de edição, exclusão, estado de envio concorrente e troca de usuário na mesma organização; a correção continua local.
- **RETORNO À ORGANIZAÇÃO:** uma sequência sintética A → B → A revelou que comparar apenas IDs permitia confirmação antiga. A resposta da gravação agora também confere a geração da organização; teste falhou antes e passou depois. O ambiente usa hooks e serviço simulados, não comprova comportamento em navegador autenticado.
- **ENVIOS SOBREPOSTOS:** teste sintético mostrou que o término de uma gravação anterior liberava o estado de envio de uma gravação da organização seguinte. O estado agora é reiniciado na troca e finalizado apenas pela geração correspondente; teste falhou antes e passou depois. Falta validação com React e navegador reais.

## Revalidação do CI remoto — 2026-10-18

- **CONFIRMADO:** o relatório da conversa referenciada apontou a execução `39078664793` como concluída com sucesso no commit `19310842ec2b7d70a0d7b5895b2606224f3ff851`. A API do GitHub confirmou `success` e dois jobs concluídos: typecheck/build/testes de autenticação e validação das Edge Functions.
- **LIMITES:** o status verificado cobre o commit remoto informado, não o HEAD local com alterações não publicadas. O status Vercel associado também é sucesso, mas não substitui homologação E2E autenticada com duas organizações.
- **PENDÊNCIAS:** PR #1 continua draft; não houve merge, push, alteração de produção, banco, RLS ou permissões. A reconciliação entre branch remota e mudanças locais permanece necessária antes de qualquer publicação.

## Exportação CSV e Storage privado — 2026-10-18

- **CORRIGIDO LOCALMENTE:** a exportação de relatórios agora escapa aspas, vírgulas e quebras de linha e neutraliza prefixos de fórmula (`=`, `+`, `-`, `@`). Testes regressivos passaram; nenhum dado é enviado ao banco por essa operação.
- **VERIFICAÇÃO:** `npm test` 230/230, `npm run lint` e `npm run build` concluídos com sucesso.
- **BANCO:** o bucket `nexus-evidence-private` não existe no DEV. A tentativa de aplicar o script revisado foi recusada pelo controle de segurança por exigir aprovação específica para criação de bucket/RLS. Nenhum objeto, política ou dado foi alterado.
- **PENDÊNCIA REAL:** aprovar explicitamente o script `docs/proposed-migrations/NEXUS_PRIVATE_STORAGE_REVIEW_ONLY.sql` ou manter o Storage desativado; não habilitar uploads antes dessa decisão.

## Convites de cadastro — 2026-10-18

- **CORRIGIDO LOCALMENTE:** `URLSearchParams` já decodifica os parâmetros de convite; removida a segunda chamada de `decodeURIComponent`, que podia lançar `URIError` em valores com `%` literal.
- **VERIFICAÇÃO:** teste regressivo falhou antes da alteração e passou depois; suíte completa 232/232, lint e build concluídos com sucesso.
- **LIMITES:** não houve cadastro real, envio de convite, alteração de Auth ou banco. A correção ainda aguarda publicação na branch remota.

## Carregamento de metas — 2026-10-18

- **CORRIGIDO LOCALMENTE:** a página agora encerra o carregamento e limpa os dados quando não há organização selecionada; erros de metas ou coordenadores não são tratados como listas vazias.
- **VERIFICAÇÃO:** regressão reproduzida antes e aprovada depois; suíte completa 234/234, lint e build concluídos com sucesso.
- **LIMITES:** sem consulta autenticada real; a correção aguarda publicação e homologação E2E.

## Distribuição de materiais — 2026-10-18

- **CORRIGIDO LOCALMENTE:** a tela não informa entrega concluída quando a atualização do saldo falha; agora exibe erro, recarrega o estado e interrompe a confirmação de sucesso.
- **LIMITES:** o registro da distribuição já criado pode exigir reconciliação no servidor; uma operação atômica continua pendente e requer SQL/função revisada. Nenhum SQL foi aplicado.
- **VERIFICAÇÃO:** regressão passou após falhar antes da correção; suíte 235/235, lint e build concluídos com sucesso.

## Adesivos e evidências — 2026-10-18

- **AUDITORIA:** serviços de carros e casas já exigem confirmação de linha criada, atualizada ou excluída e rejeitam referências de foto inválidas; não foi encontrada nova confirmação falsa neste módulo.
- **DECISÃO:** não foram feitas alterações redundantes. O Storage privado continua desativado até aprovação específica do script revisado.

## Carregamento de estoque — 2026-10-18

- **CORRIGIDO LOCALMENTE:** inventário, distribuições e coordenadores agora propagam erros em vez de exibir listas vazias; sem organização, o estado é limpo e o carregamento termina.
- **VERIFICAÇÃO:** regressão passou após falhar antes; suíte 237/237, lint e build concluídos com sucesso.
- **LIMITES:** sem consulta autenticada real; a correção ainda não foi publicada na branch remota.

## Carregamento de relatórios — 2026-10-18

- **CORRIGIDO LOCALMENTE:** relatórios agora limpam dados e encerram o carregamento sem organização e propagam erros de todas as sete consultas, evitando relatório parcial apresentado como vazio.
- **VERIFICAÇÃO:** regressão passou após falhar antes; suíte 239/239, lint e build concluídos com sucesso.
- **LIMITES:** sem consulta autenticada real; publicação e E2E continuam pendentes.

## Carregamento do modo de campo — 2026-10-18

- **CORRIGIDO LOCALMENTE:** troca ou ausência de organização agora limpa líderes, contatos, adesivos e presenças e encerra o carregamento, evitando retenção visual de dados de outro tenant.
- **VERIFICAÇÃO:** regressão passou após falhar antes; suíte 244/244, lint e build concluídos com sucesso.
- **LIMITES:** sem consulta autenticada real; RLS continua sendo a autoridade de isolamento.

## Carregamento de presença — 2026-10-18

- **CORRIGIDO LOCALMENTE:** presença agora propaga erros de logs, eventos e reuniões; sem organização, limpa as três listas e encerra o carregamento.
- **VERIFICAÇÃO:** regressão passou após falhar antes; suíte 246/246, lint e build concluídos com sucesso.
- **LIMITES:** sem consulta autenticada real; a alteração ainda aguarda publicação.

## Carregamento de reuniões — 2026-10-18

- **CORRIGIDO LOCALMENTE:** reuniões agora propagam o erro retornado pelo serviço; sem organização, limpam a lista e encerram o carregamento.
- **VERIFICAÇÃO:** regressão passou após falhar antes; suíte 248/248, lint e build concluídos com sucesso.
- **LIMITES:** sem consulta autenticada real; alteração ainda não publicada.

## Dashboard e falhas parciais — 2026-10-18

- **CORRIGIDO LOCALMENTE:** quando qualquer uma das oito consultas do painel falha ou expira, a Dashboard agora exibe estado de erro visível e opção de nova tentativa, em vez de mostrar indicadores zerados como se fossem dados reais.
- **VERIFICAÇÃO:** regressão passou após falhar antes; suíte 251/251, lint e build concluídos com sucesso.
- **LIMITES:** logs continuam sem dados autenticados reais; publicação e E2E permanecem pendentes.

## Reconciliação da pendência RLS de perfis — 2026-10-18

- **VERIFICADO NO DEV, somente leitura:** `public.profiles` está com RLS habilitado; as policies atuais expostas são `profile_read` e `profile_update_own_contact`. Não foi encontrada policy INSERT na consulta atual, embora o papel `authenticated` ainda possua privilégio de tabela INSERT.
- **DIVERGÊNCIA:** a descrição da PR #1 menciona uma antiga policy de inserção própria e risco de alteração de `role`/`organization_id`; essa descrição não prova que a policy ainda exista. A configuração atual precisa ser tratada como fonte de verdade.
- **DECISÃO:** não aplicar SQL com base na descrição antiga. Qualquer ajuste de privilégios ou RLS exige script específico, revisão e aprovação; nenhum banco foi alterado.

## Estado remoto da PR — 2026-10-18

- **VERIFICADO:** PR #1 continua aberta, draft e não mesclada, mas a branch remota está no head `4ecc5161dd115909b8a6f7db6e3f784e3ab16053`, com 150 commits e 101 arquivos; o checkout local permanece em `e01b94e` com alterações não publicadas.
- **CI:** a execução `39080394393` do head remoto terminou `action_required`; não tratar o CI como aprovado sem autorização do mantenedor e jobs concluídos.
- **RISCO:** não é seguro reconciliar automaticamente esse volume com o working tree sujo. Nenhum reset, rebase, force-push ou merge foi realizado.

## Executor horário remoto — 2026-10-18

- **VERIFICADO:** o repositório contém um workflow horário `autonomous-nexus.yml`, mas ele só executa quando `NEXUS_AUTONOMY_ENABLED=true` e o segredo `OPENAI_API_KEY` existe; sem ambos, o job é pulado.
- **LIMITAÇÃO:** não é possível confirmar nem configurar segredos/variáveis pelo checkout ou por este ciclo. Não há evidência de execução autônoma ativa contínua.
- **SEGURANÇA:** o workflow remoto declara que não aplica migrações, não acessa produção e não faz merge; não alterei o workflow.

## Carregamento de inteligência territorial — 2026-10-18

- **CORRIGIDO LOCALMENTE:** demandas, contatos e lideranças agora limpam o estado sem organização e propagam erros individuais das consultas.
- **VERIFICAÇÃO:** regressão passou após falhar antes; suíte 250/250, lint e build concluídos com sucesso.
- **LIMITES:** sem consulta autenticada real; alteração ainda não publicada.

## Carregamento do CRM — 2026-10-18

- **CORRIGIDO LOCALMENTE:** CRM agora limpa contatos e lideranças e encerra o carregamento sem organização; erros de ambas as consultas deixam de ser tratados como listas vazias.
- **VERIFICAÇÃO:** regressão passou após falhar antes; suíte 243/243, lint e build concluídos com sucesso.
- **LIMITES:** sem consulta autenticada real; publicação e E2E continuam pendentes.

## Carregamento de coordenação — 2026-10-18

- **CORRIGIDO LOCALMENTE:** a tela agora limpa coordenadores e líderes e encerra o carregamento sem organização; erros de ambas as consultas são propagados em vez de tratados como listas vazias.
- **VERIFICAÇÃO:** regressão passou após falhar antes; suíte 241/241, lint e build concluídos com sucesso.
- **LIMITES:** sem consulta autenticada real; publicação e E2E continuam pendentes.
## Leaders/Stickers — 2026-10-18

- Corrigido tratamento de falhas de carregamento em `LeadersPage.tsx` e `StickersPage.tsx`: erros retornados por serviços agora interrompem o fluxo e são exibidos, em vez de serem tratados como listas vazias.
- Ao perder a organização ativa, os estados dessas telas são limpos e o carregamento é encerrado.
- Validação: `npm test` — 253/253; `npm run lint` — aprovado; `npm run build` — aprovado.
## Users — 2026-10-18

- Corrigido `UsersPage.tsx` para limpar membros e encerrar o carregamento quando não existe organização ativa.
- O tratamento de erro da consulta de membros já estava presente e foi preservado.
- Validação: `npm test` — 254/254; `npm run lint` — aprovado; `npm run build` — aprovado.
## Profiles — 2026-10-18

- Corrigido `profilesService.create`: INSERT sem linha retornada agora retorna `PROFILE_CREATE_NOT_CONFIRMED`, evitando sucesso falso no cadastro inicial.
- Validação: `npm test` — 255/255; `npm run lint` — aprovado; `npm run build` — aprovado.
## Modal acessível e Storage privado — 2026-10-18

- Corrigido `Modal.tsx` com `role=dialog`, nome/descrição acessíveis, `aria-modal`, foco inicial, armadilha de Tab/Shift+Tab, Escape e restauração do foco ao fechar.
- Adicionados 2 testes de regressão de acessibilidade.
- SQL aprovado pelo usuário e aplicado exclusivamente no Supabase DEV `qidstqsbxwkbkwowhpab`: bucket `nexus-evidence-private` privado, limite 5 MiB, MIME JPG/PNG/WebP, políticas SELECT/INSERT/DELETE tenant-scoped e sem UPDATE.
- Verificação pós-aplicação confirmou o bucket e as três políticas. Nenhuma produção foi alterada.

## Ciclo autônomo — 2026-10-17: refresh de sessão obsoleto

- **Tarefa única concluída:** impedir que `refreshUserData` aplique uma sessão recuperada antes de logout/troca de identidade ou publique erro/finalização de uma carga invalidada.
- **Inspeção:** branch atual `fix/persist-rbac-permissions`, HEAD inicial `e01b94e`; status e diff inicialmente limpos. Lidos este documento primeiro, `OBRAMAXAUTO.md`, auditoria técnica e skills `bug-hunter` / `qa-automation`. Documentos raiz ESCOPO/BACKLOG/ESTADO/TESTES/AUDITORIA continuam ausentes; evidências concentradas aqui.
- **Causa reproduzida:** o refresh sem usuário aguardava `getSession` sem verificar invalidação antes de restaurar usuário/sessão e iniciar carga de perfil. Rejeições antigas também publicavam erro depois de eventos mais recentes.
- **Correção:** `src/contexts/AuthContext.tsx` usa a geração existente para descartar o snapshot obsoleto e proteger erro/finalização. Após iniciar sua própria carga protegida, acompanha a geração dessa carga. Nenhuma requisição enviada é cancelada.
- **REPROVADO (RED esperado, resolvido):** `node tests/auth-profile-loading.test.mjs` antes da correção: 23 casos, 19 aprovados e 4 falhas (sessão tardia após SIGNED_OUT/SIGNED_IN e rejeição tardia após ambos). O log foi capturado em `/tmp/nexus-refresh-red.log`; o comando Node falhou, embora o comando shell de captura terminasse com o sucesso de `tail`.
- **APROVADO:** execução final de `node tests/auth-profile-loading.test.mjs`, saída 0, 23 casos. Sete casos novos usam promessas controladas para sessão/erro/rejeição tardios após SIGNED_OUT/SIGNED_IN e recuperação normal sem evento posterior. Hooks e serviços simulados executam callbacks reais; sem rede, credenciais ou dados reais.
- **REPROVADO:** `npm test`, saída 1: 14 de 15 arquivos aprovados. Falha em `tests/organization-update-confirmation.test.mjs`, caso `zero-row organization update must not report success`: esperado `ORGANIZATION_UPDATE_NOT_APPLIED`, recebido `undefined`. Reprodução isolada com `node tests/organization-update-confirmation.test.mjs`, saída 1 (2 casos aprovados, 1 reprovado). Serviço e teste de organizações não têm diff contra HEAD e não importam AuthContext; falha existente fora da tarefa escolhida, preservada para próximo ciclo.
- **APROVADO:** `npm run lint`, saída 0; `npm run build`, saída 0 (Vite 6.4.4, 2172 módulos, sem aviso de chunk acima de 500 kB); `git diff --check`, saída 0. Aviso ambiental: NO_COLOR ignorado por FORCE_COLOR.
- **NÃO VERIFICADO:** navegador/SDK reais, RLS multitenant e convite E2E. Os mocks não simulam rerender completo nem todas as intercalações de signIn/signUp/refresh. Não declarar autenticação integralmente homologada.
- **Limites/bloqueios:** sem bloqueio para a correção local; suíte global permanece reprovada pela atualização de organizações. Somente AuthContext, seu teste e este registro alterados; sem SQL, banco, migração, workflow, ambiente, segredo, merge ou deploy. Nenhuma mudança humana sobrescrita.
- **Próxima ação:** corrigir em ciclo separado a falha já reproduzida de confirmação de atualização em `organizationsService.update`, preservando erros do Supabase e exigindo linha retornada. Estado: EM DESENVOLVIMENTO.

## Ciclo autônomo — 2026-10-17: confirmação de atualização de organização

- **Tarefa única concluída:** `organizationsService.update` agora retorna `ORGANIZATION_UPDATE_NOT_APPLIED` quando Supabase responde sem erro e sem linha. Retornos com linha e erros originais são preservados. Isso impede confirmação falsa nos consumidores que verificam `error`, incluindo Configurações e Planos.
- **Inspeção:** branch atual `fix/persist-rbac-permissions`, HEAD inicial `0ca3296`, status e diff limpos. Lidos este documento primeiro, OBRAMAXAUTO, auditoria técnica e skills `bug-hunter` / `qa-automation`. Documentos raiz ESCOPO/BACKLOG/ESTADO/TESTES/AUDITORIA ausentes; evidências concentradas aqui.
- **REPROVADO (RED esperado, resolvido):** `node tests/organization-update-confirmation.test.mjs`, saída 1: dois casos aprovados e zero linhas reprovado, recebendo erro indefinido. Causa: retorno direto de `maybeSingle()` sem exigir linha confirmada.
- **APROVADO:** após correção, mesmo comando com saída 0, três casos (zero linhas, linha confirmada, preservação de erro Supabase). Teste existente executa serviço real com fronteira Supabase simulada e dados sintéticos, sem rede.
- **APROVADO:** `npm test`, saída 0 (15 arquivos); `npm run lint`, saída 0; `npm run build`, saída 0 (Vite 6.4.4, 2172 módulos, sem alerta de chunk acima de 500 kB). Aviso ambiental: NO_COLOR ignorado por FORCE_COLOR.
- **REPROVADO (intermediário, resolvido):** primeira verificação `git diff --check` detectou CRLF nas linhas inseridas; ajustadas somente essas linhas para LF, preservando o restante do arquivo.
- **NÃO VERIFICADO:** navegador, persistência real e isolamento RLS multitenant. Sem bloqueio para tarefa local; homologação integral continua pendente. Nenhum SQL, banco, migração, workflow, segredo, ambiente, merge ou deploy alterado; somente serviço e este registro, sem sobrescrever mudanças humanas.
- **Próxima ação:** reproduzir em teste isolado o tratamento de erro em `OnboardingPage.handleFinish`: chamadas de atualização de organização e criação de coordenador atualmente não inspecionam o `error` retornado. Corrigir em ciclo separado se confirmada conclusão falsa. Estado: EM DESENVOLVIMENTO.

## Ciclo autônomo — 2026-10-17: erros de persistência no onboarding

- **Tarefa única concluída:** impedir conclusão falsa em `OnboardingPage.handleFinish` quando atualização de organização ou criação opcional de coordenador retorna erro, ou quando não existe organização carregada. Erros seguem para o toast existente, sem sucesso/navegação; falha da atualização impede a criação subsequente e o carregamento sempre termina.
- **Inspeção:** branch atual `fix/persist-rbac-permissions`, HEAD inicial `113cfd8`, status e diff inicialmente limpos. Lidos este documento primeiro, OBRAMAXAUTO, auditoria técnica e skills `bug-hunter` / `qa-automation`. ESCOPO/BACKLOG/ESTADO/TESTES/AUDITORIA raiz continuam ausentes; registro mantido aqui.
- **Causa confirmada:** os serviços retornam `{ data, error }`, mas o handler apenas aguardava suas promessas. Sem organização, pulava todas as escritas e também anunciava sucesso.
- **REPROVADO (RED esperado, resolvido):** `node tests/onboarding-completion.test.mjs`, saída 1: três casos novos de falha produziram toast de sucesso indevido; os dois casos de sucesso passaram.
- **APROVADO:** após correção, `node tests/onboarding-completion.test.mjs`, saída 0, cinco casos. Testes executam o handler real do componente com hooks, serviços, toasts e navegação simulados; cobrem erros retornados nas duas operações, organização ausente, sucesso completo e coordenador opcional vazio, incluindo encerramento do carregamento. Somente dados sintéticos, sem rede ou banco.
- **APROVADO:** `npm test`, saída 0 (16 arquivos); `npm run lint`, saída 0; `npm run build`, saída 0 (Vite 6.4.4, 2172 módulos). Aviso ambiental sem falha: NO_COLOR ignorado por FORCE_COLOR.
- **NÃO VERIFICADO:** navegador, persistência real e RLS multitenant. Os testes não simulam rerender completo. As duas escritas continuam independentes: falha na criação não desfaz atualização de organização já concluída. Não há homologação integral do onboarding.
- **Limites/bloqueios:** sem bloqueio local; somente componente, teste e este documento alterados. Nenhum SQL, banco, migração, workflow, segredo, ambiente, merge ou deploy; nenhuma mudança humana sobrescrita.
- **Próxima ação:** investigar separadamente o retorno sem linha e sem erro de `coordinatorsService.create`, que utiliza `maybeSingle`; reproduzir antes de corrigir confirmação de inserção. E2E com identidades de teste permanece pendente. Estado: EM DESENVOLVIMENTO.

## Ciclo autônomo — 2026-10-17: confirmação de criação de coordenador

- **Tarefa única concluída:** `coordinatorsService.create` agora retorna `COORDINATOR_CREATE_NOT_CONFIRMED` quando recebe `data=null,error=null`. Isso impede conclusão falsa no onboarding e apresenta erro no cadastro de coordenadores. Linha confirmada e erro original do Supabase são preservados; a mensagem orienta conferir a lista antes de repetir, pois ausência de retorno não prova ausência de persistência.
- **Inspeção:** branch atual `fix/persist-rbac-permissions`, HEAD inicial `5adbe7f`, status e diff limpos. Lidos este documento primeiro, OBRAMAXAUTO, auditoria técnica e skills `bug-hunter` / `qa-automation`. Documentos raiz ESCOPO/BACKLOG/ESTADO/TESTES/AUDITORIA continuam ausentes; evidências registradas aqui.
- **REPROVADO (RED esperado, resolvido):** `node tests/coordinator-create-confirmation.test.mjs`, saída 1: dois casos aprovados e um reprovado; ausência de linha retornava erro indefinido. Causa: retorno direto de `maybeSingle()` sem confirmar a linha.
- **APROVADO:** após correção, mesmo comando, saída 0, três casos: ausência de linha, sucesso com linha e preservação de erro Supabase. Serviço real executado com fronteira Supabase simulada e dados sintéticos, sem rede/banco.
- **APROVADO:** `npm test`, saída 0 (17 arquivos); `npm run lint`, saída 0; `npm run build`, saída 0 (Vite 6.4.4, 2172 módulos); `git diff --check`, saída 0. Logs locais em `/tmp/nexus-cycle-tests.log`, `/tmp/nexus-cycle-lint.log`, `/tmp/nexus-cycle-build.log`. Aviso ambiental sem falha: NO_COLOR ignorado por FORCE_COLOR.
- **NÃO VERIFICADO:** navegador, persistência real, RLS multitenant e convite E2E. O mock comprova o tratamento da resposta, não que INSERT sob RLS produza esse retorno no ambiente real. As escritas do onboarding continuam independentes, sem rollback automático.
- **Limites/bloqueios:** sem bloqueio local. Somente serviço, teste novo e este documento alterados neste checkout/branch. Sem SQL, banco, migração, workflow, segredo, ambiente, merge ou deploy; nenhuma mudança humana sobrescrita.
- **Próxima ação:** investigar separadamente o tratamento de retorno sem linha em `leadersService.create` e seus consumidores; reproduzir impacto antes de corrigir. E2E permanece pendente de ambiente com identidades controladas. Estado: EM DESENVOLVIMENTO.

## Ciclo autônomo — 2026-10-17: retorno não confirmado no cadastro de liderança

- **Tarefa única concluída:** `leadersService.create` retorna `LEADER_CREATE_NOT_CONFIRMED` quando recebe `data=null,error=null`. O consumidor `LeadersPage` já trata `error` com toast; antes, esse retorno deixava o cadastro sem confirmação nem explicação. Sucesso com linha e erro original do Supabase são preservados. A mensagem orienta conferir a lista antes de repetir, pois ausência de retorno não prova ausência de persistência.
- **Inspeção:** branch atual `fix/persist-rbac-permissions`, HEAD inicial `6b19179`, status e diff inicialmente limpos. Lidos este documento primeiro, AGENTS, OBRAMAXAUTO, auditoria técnica e skills `bug-hunter` / `qa-automation`. Documentos raiz ESCOPO/BACKLOG/ESTADO/TESTES/AUDITORIA continuam ausentes; registro mantido aqui.
- **REPROVADO (RED esperado, resolvido):** `node tests/leader-create-confirmation.test.mjs`, saída 1: dois casos aprovados e um reprovado; resposta sem linha não retornava o erro esperado. Causa: retorno direto de `maybeSingle()` sem confirmar a linha.
- **APROVADO:** após correção, mesmo comando, saída 0, três casos: ausência de linha, sucesso com linha e preservação do erro Supabase. Serviço real executado com fronteira Supabase simulada e dados sintéticos, sem rede ou banco.
- **APROVADO:** `npm test`, saída 0 (18 arquivos); `npm run lint`, saída 0; `npm run build`, saída 0; `git diff --check`, saída 0. Logs locais em `/tmp/nexus-leader-tests.log`, `/tmp/nexus-leader-lint.log` e `/tmp/nexus-leader-build.log`. Aviso ambiental sem falha: NO_COLOR ignorado por FORCE_COLOR.
- **NÃO VERIFICADO:** navegador, persistência real, RLS multitenant e convite E2E. O mock comprova tratamento da resposta, não que INSERT sob RLS produza esse retorno no ambiente real. Não há homologação integral do cadastro.
- **Limites/bloqueios:** sem bloqueio para tarefa local. Somente `src/services/dataServices.ts`, `tests/leader-create-confirmation.test.mjs` e este documento alterados; sem SQL, banco, migração, workflow, ambiente, segredo, merge ou deploy. Nenhuma alteração humana sobrescrita.
- **Próxima ação:** validar em ambiente isolado com identidades sintéticas o cadastro de liderança (sucesso e negação por RLS), incluindo mensagem e manutenção do formulário em caso de erro. E2E autenticado permanece pendente de ambiente com identidades controladas. Estado: EM DESENVOLVIMENTO.

## Ciclo autônomo — 2026-10-17: erro retornado na recuperação de sessão

- **Tarefa única concluída:** `refreshUserData` inspeciona o `error` retornado por `supabase.auth.getSession`, após verificar se a carga ainda é atual. A falha agora preenche `initializationError` e encerra o carregamento, sem restaurar sessão ou consultar perfil a partir da resposta com erro. Erros obsoletos continuam descartados.
- **Inspeção:** branch atual `fix/persist-rbac-permissions`, HEAD inicial `1931084`, status e diff inicialmente limpos. Lidos este documento primeiro, AGENTS, OBRAMAXAUTO, auditoria técnica e skills `bug-hunter` / `qa-automation`. Documentos raiz ESCOPO/BACKLOG/ESTADO/TESTES/AUDITORIA ausentes; evidências concentradas aqui.
- **Causa confirmada:** o refresh extraía apenas `data`; um erro retornado sem rejeição era ignorado, deixando a tentativa sem explicação. A tarefa E2E anterior permanece dependente de ambiente com identidades controladas; nenhuma conexão externa foi realizada.
- **REPROVADO (RED esperado, resolvido):** `node tests/auth-profile-loading.test.mjs`, saída 1: 23 casos aprovados e dois novos reprovados por `initializationError=null`. Log em `/tmp/nexus-session-error-red.log`.
- **APROVADO:** mesmo comando após correção, saída 0, 25 casos. Dois novos casos exercitam erro retornado com sessão ausente e com sessão presente, exigindo mensagem, encerramento do carregamento e ausência de consultas de perfil/restauração de acesso. O segundo é defesa de contrato; não afirma que o SDK real devolve essa combinação. Hooks e fronteiras simulados, dados sintéticos, sem rede. Log em `/tmp/nexus-session-error-green.log`.
- **APROVADO:** `npm test`, saída 0 (19 arquivos); `npm run lint`, saída 0; `npm run build`, saída 0. Logs em `/tmp/nexus-session-error-tests.log`, `/tmp/nexus-session-error-lint.log` e `/tmp/nexus-session-error-build.log`. Aviso ambiental sem falha: NO_COLOR ignorado por FORCE_COLOR.
- **NÃO VERIFICADO:** navegador, SDK real, RLS multitenant e convite E2E. Mocks não simulam rerender completo. Sem bloqueio para a correção local; E2E continua pendente de ambiente com identidades sintéticas.
- **Limites:** somente AuthContext, teste de carregamento e este registro alterados, sem sobrescrever mudanças humanas. Sem SQL, banco, migração, workflow, ambiente, segredo, merge ou deploy.
- **Próxima ação:** investigar em ciclo separado a finalização de callbacks concorrentes de `onAuthStateChange`: verificar se uma carga antiga encerra `isLoading` enquanto uma identidade mais recente ainda carrega; reproduzir com promessas controladas antes de corrigir. Estado: EM DESENVOLVIMENTO.

## Ciclo autônomo — 2026-10-18: verificação pós-publicação

- **APROVADO:** branch `fix/persist-rbac-permissions` sincronizada no commit `b8d520a95765bba7990f662945a097eb219471bd`.
- **APROVADO:** checks remotos do PR: typecheck/build, validação de Edge Functions, GitGuardian sem segredos detectados e preview Vercel concluído com sucesso.
- **NÃO VERIFICADO:** E2E autenticado com dois tenants; advisories de funções privilegiadas, Auth e índices permanecem sem alteração por exigirem revisão/autorização específica.
- **Próxima ação:** executar somente auditoria direcionada de logs/fluxos autenticados quando houver ambiente de teste controlado; não aplicar SQL estrutural sem aprovação específica.

## Ciclo autônomo — 2026-10-18: auditoria de logs DEV

- **APROVADO:** consulta read-only na janela padrão de 24 horas do Supabase DEV não encontrou eventos `error:`, `fatal:` ou `panic`.
- **OBSERVAÇÃO:** os eventos disponíveis foram principalmente inicialização/recarregamento de cache do PostgREST; não há evidência de tráfego autenticado suficiente para declarar E2E homologado.
- **SEGURANÇA:** um log continha texto de script SQL histórico. Foi tratado somente como dado não confiável; nenhuma instrução nele foi executada.
- **Próxima ação:** manter a pendência de E2E autenticado e revisar advisories somente com autorização específica.

## Ciclo autônomo — 2026-10-18: CI e advisories pós-publicação

- **APROVADO:** checks do commit `bc559e51edc66b8ffdb78b621366b7d69a1b9f16` concluídos com sucesso: build/typecheck, Edge Functions, GitGuardian e Vercel.
- **REVISADO:** advisories do DEV continuam iguais: 2 tabelas privadas com RLS sem policy, 3 funções SECURITY DEFINER executáveis por `authenticated`, proteção de senhas comprometidas desativada, 2 FKs privadas sem índice cobridor e 12 índices não usados.
- **DECISÃO:** nenhum advisory foi alterado, pois as correções exigem revisão e aprovação específica de SQL/Auth; índices não usados não justificam remoção sem dados de carga.
- **Próxima ação:** homologação E2E autenticada com identidades sintéticas e dois tenants.

## Ciclo autônomo — 2026-10-18: preparação de E2E autenticado

- **APROVADO:** o script `scripts/e2e/tenant-auth-readonly.mjs` exige explicitamente o DEV atual `qwvbvqlzcyfkuszxrlgv`, usa duas contas distintas e executa somente leituras/saída de sessão.
- **BLOQUEADO EXTERNO:** a execução local parou antes de qualquer rede por ausência de autorização explícita e das variáveis de duas contas de teste em organizações diferentes.
- **SEGURANÇA:** nenhum segredo foi solicitado, impresso, criado ou persistido; não houve alteração no banco.
- **Próxima ação:** executar o script somente quando o responsável fornecer ambiente/contas TEST controladas e autorização explícita para esse smoke test DEV.

## Ciclo autônomo — 2026-10-18: auditoria estática dos serviços

- **APROVADO:** consultas de listagem dos módulos operacionais recebem `organizationId` e filtram `organization_id` antes de renderização.
- **APROVADO:** operações por ID permanecem centralizadas nos serviços e dependem das políticas RLS; não foi encontrada chamada client-side direta ao Supabase fora dessa camada.
- **RESULTADO:** nenhuma falha nova comprovada e nenhuma alteração de código necessária nesta rodada.
- **Próxima ação:** aguardar ambiente controlado para E2E autenticado; manter SQL/Auth advisories sob aprovação específica.

## Ciclo autônomo — 2026-10-18: fechamento dos checks remotos

- **APROVADO:** checks do commit `5c94744b385591ce45320ecf25d81022cf3a9d66` concluídos com sucesso em typecheck/build, Edge Functions, GitGuardian e Vercel.
- **APROVADO:** nenhuma annotation de falha foi reportada pelos checks.
- **PENDENTE:** E2E autenticado permanece dependente de duas contas TEST controladas; advisories estruturais continuam sob aprovação específica.

## Ciclo autônomo — 2026-10-18: confirmação de privilégios no DEV

- **CONFIRMADO (somente leitura):** `authenticated` possui `EXECUTE` em `nexus_set_controller_scope`, `nexus_set_team_scope` e `provision_new_user`, todas `SECURITY DEFINER`.
- **CONFIRMADO (somente leitura):** `authenticated` possui privilégios DML amplos em `public.organizations`, `public.profiles` e `public.user_module_permissions`; RLS não substitui a necessidade de revisar `TRUNCATE`, `TRIGGER` e contratos privilegiados.
- **DECISÃO:** nenhuma revogação foi aplicada. A correção depende de definir quais chamadas são necessárias ao onboarding e de aprovação específica do script SQL/Auth.
- **Próxima ação:** apresentar script mínimo de revogação e testes negativos somente após autorização explícita para esta mudança estrutural.

## Ciclo autônomo — 2026-10-18: refinamento de privilégios

- **APROVADO (somente leitura):** `has_table_privilege` confirmou que `authenticated` não possui `TRUNCATE`, `TRIGGER` ou `REFERENCES` em `organizations`, `profiles` e `user_module_permissions`.
- **APROVADO (somente leitura):** `profiles` não concede `UPDATE` a `authenticated`; isso mantém a alteração de perfil sob fluxo controlado.
- **REVISÃO:** as funções `SECURITY DEFINER` são RPCs usadas pelo frontend e suas implementações validam administrador ativo, tenant, papel e vínculos antes de escrever. O advisory permanece documentado, mas não prova vulnerabilidade isoladamente.
- **Decisão:** não aplicar revogações automáticas; qualquer mudança de contrato exige teste de onboarding/RBAC e aprovação específica.

## Ciclo autônomo — 2026-10-18: reconciliação de migrations DEV

- **CONFIRMADO (somente leitura):** o Supabase DEV registra 14 migrations; o checkout versiona 10 arquivos.
- **DIVERGÊNCIA IDENTIFICADA:** faltam no checkout `20261016152053_restrict_rls_event_trigger_execution`, `20261016153154_nexus_core_organizations_profiles_permissions`, `20261016175917_provision_new_user`, `20261016182406_nexus_operational_modules_tenant_scoped`, `20261016182434_index_nexus_operational_foreign_keys`, `20261017002453_nexus_module_read_rls` e `20261018012432_nexus_private_storage_reviewed` (esta última está descrita em `docs/proposed-migrations`).
- **DECISÃO:** não reconstruir nem aplicar arquivos SQL automaticamente. Os cinco primeiros contêm DDL/RLS/funções privilegiadas; a reconciliação precisa de revisão e aprovação específica para evitar reexecução ou divergência de schema.
- **CI:** a consulta de checks do PR retornou HTTP 409 porque o PR mudou; não foi possível declarar estado novo sem recarregar a revisão atual.
- **Próxima ação:** apresentar um patch de versionamento/reconciliação para aprovação, sem executar SQL no DEV.

## Ciclo autônomo — 2026-10-18: manutenção do CI

- **CORRIGIDO:** atualizados `actions/checkout` e `actions/setup-node` de `@v4` para `@v5` em `ci.yml` e no workflow E2E manual, removendo o aviso de runtime Node 20 depreciado emitido pelo GitHub.
- **VALIDADO:** `npm test` passou com 198/198; `npm run lint` passou; `npm run build` passou.
- **REMOTO:** os checks do commit `3f5bf1e` estavam verdes; as anotações eram apenas aviso de depreciação Node 20 e notice de migração do Ubuntu, sem falha funcional.
- **PENDENTE:** os checks do novo commit ainda precisam concluir; E2E autenticado permanece manual e dependente de duas contas sintéticas DEV.

## Ciclo autônomo — 2026-10-18: estabilidade do runner

- **CORRIGIDO:** fixado `runs-on` em `ubuntu-24.04` nos workflows CI e E2E manual para evitar a migração automática anunciada para Ubuntu 26.
- **VALIDADO:** checks remotos anteriores permaneceram funcionais; o aviso era operacional, sem falha de código.

## Ciclo autônomo — 2026-10-18: revalidação DEV pós-CI

- **CONFIRMADO:** advisories de segurança e performance permanecem iguais: 2 tabelas privadas sem policy, 3 RPCs `SECURITY DEFINER` expostas, proteção contra senha vazada desativada, 2 FKs privadas sem índice e 12 índices não usados.
- **DECISÃO:** nenhum ajuste automático; os itens estruturais exigem script revisado, teste de impacto e aprovação específica.
- **CI:** Vercel e GitGuardian do commit `0fdbd56` aprovados; typecheck/build e Edge Functions ainda estavam em execução no momento da consulta.

## Ciclo autônomo — 2026-10-18: auditoria estática de exposição

- **APROVADO:** a busca direcionada não encontrou chave `service_role`, segredo Supabase ou `dangerouslySetInnerHTML` no frontend; a chave administrativa aparece somente na Edge Function via variável de ambiente.
- **APROVADO:** o uso de `localStorage` permanece restrito à persistência da sessão Supabase; nenhuma persistência de `organization_id` foi encontrada.
- **PENDENTE:** checks do commit `c368093` ainda estavam em execução na última consulta; nenhuma falha nova comprovada.

## Ciclo autônomo — 2026-10-18: CI fechado

- **APROVADO:** no commit `7c31bfb`, Vercel Preview, GitGuardian, typecheck/build e validação das Edge Functions concluíram com sucesso.
- **RESULTADO:** nenhuma annotation de falha ou segredo detectado; branch de desenvolvimento permanece sincronizada e sem merge em produção.

## Ciclo autônomo — 2026-10-18: logs pós-CI

- **CONFIRMADO:** a consulta de fontes do log DEV retornou `pgbouncer_logs`, `postgres_logs` e `postgrest_logs`.
- **BLOQUEIO TÉCNICO:** a consulta agregada de erros e a leitura de campos detalhados retornaram erro do backend/coluna inexistente do conector; não tratei isso como ausência de erros e não repeti a mesma consulta.
- **REFERÊNCIA:** a última auditoria válida anterior não encontrou `error:`, `fatal:` ou `panic`; é necessária uma janela posterior com esquema de campos confirmado para nova conclusão.

## Ciclo autônomo — 2026-10-18: auditoria de logs corrigida

- **APROVADO:** com o campo correto `event_message`, a busca em `postgres_logs` e `postgrest_logs` retornou zero eventos contendo `error`, `fatal` ou `panic`.
- **CONTEXTO:** mensagens históricas sobre `bucket_id`, `rowsecurity` e transação já em andamento correspondem a consultas/execuções de auditoria anteriores, não a falhas do frontend em produção; não foram tratadas como instruções.

## Ciclo autônomo — 2026-10-18: validação final do commit

- **APROVADO:** commit `e0e985a` com Vercel, GitGuardian, typecheck/build e Edge Functions concluídos com sucesso.
- **RESULTADO:** nenhum segredo detectado, nenhuma annotation de falha e nenhum deploy em produção.

## Ciclo autônomo — 2026-10-18: plano de reconciliação estrutural

- **PREPARADO:** `docs/proposed-migrations/MIGRATION_RECONCILIATION_PLAN.md` lista as 7 migrations DEV ausentes, o procedimento seguro e os limites de aprovação.
- **LIMITE:** nenhum arquivo SQL executável foi criado e nenhuma migration foi aplicada; os itens com DDL/RLS/funções privilegiadas aguardam aprovação específica.

## Ciclo autônomo — 2026-10-18: instalação determinística

- **MELHORIA:** workflows CI e E2E passaram de `npm install` para `npm ci`, usando o `package-lock.json` existente.
- **VALIDADO:** `npm ci --dry-run --ignore-scripts --no-audit --no-fund` concluiu com sucesso localmente.

## Ciclo autônomo — 2026-10-18: correção pendente no Storage DEV

- **REPROVADO:** auditoria horária confirmou que as policies `nexus_private_evidence_select`, `nexus_private_evidence_insert` e `nexus_private_evidence_delete` usam regex com barra duplicada antes da extensão e rejeitam caminhos JPG válidos.
- **PREPARADO:** `docs/proposed-migrations/FIX_PRIVATE_STORAGE_POLICY_REGEX.sql` recria somente essas três policies com `\\.` correto, preservando bucket privado, isolamento por organização e ausência de UPDATE.
- **BLOQUEADO:** não executei o script; DROP/CREATE de RLS exige aprovação específica. Nenhum dado, bucket ou produção foi alterado.

## Ciclo autônomo — 2026-10-18: Storage DEV corrigido após autorização

- **APLICADO:** `fix_private_storage_policy_regex` exclusivamente no Supabase DEV `qidstqsbxwkbkwowhpab`, recriando as três policies autorizadas.
- **VERIFICADO:** regex corrigida aceita JPG sintético válido; regex legada rejeita. As policies mantêm SELECT/INSERT/DELETE tenant-scoped e não criam UPDATE.
- **LIMITE:** nenhuma alteração em produção, dados ou outras policies; homologação E2E ainda pendente.

## Ciclo autônomo — 2026-10-18: rotas administrativas sem gate explícito

- **CORRIGIDO:** `/app/onboarding` e `/app/planos` agora exigem perfil `admin` ou `superadmin` antes da renderização; usuários bloqueados e demais papéis recebem a tela 403.
- **TESTADO:** adicionados testes de regressão para os dois caminhos e para rotas privadas comuns. Suíte executada com **200/200**; `npm run lint` e `npm run build` concluídos com sucesso.
- **LIMITE:** a proteção de rota é somente uma camada de interface; RLS continua sendo a barreira definitiva. Storage/RLS e E2E autenticado permanecem pendentes.
- **MELHORIA:** o Sidebar também oculta “Planos & Assinatura” de perfis que não sejam `admin`/`superadmin`, evitando anunciar uma rota sem autorização.

## Ciclo autônomo — 2026-10-18: bootstrap do novo Supabase DEV

- **APLICADO:** o projeto DEV `qwvbvqlzcyfkuszxrlgv` recebeu o schema NEXUS, funções auxiliares, RLS, hierarquia e policies de Storage privado, sem copiar dados reais.
- **VERIFICADO:** 16 tabelas públicas, todas com RLS; bucket privado `nexus-evidence-private` com limite de 5 MiB e MIME restrito; policies SELECT/INSERT/DELETE, sem UPDATE.
- **ATUALIZADO:** o script E2E agora exige o projeto `qwvbvqlzcyfkuszxrlgv`.
- **PENDENTE:** o novo projeto ainda não possui usuários Auth; é necessário criar duas contas sintéticas em organizações distintas antes da homologação E2E.

## Ciclo autônomo — 2026-10-18: Preview reconectado ao Supabase atual

- **CORRIGIDO:** as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` do Preview da branch `fix/persist-rbac-permissions` foram atualizadas para `qwvbvqlzcyfkuszxrlgv`.
- **VERIFICADO:** novo deployment Vercel READY no commit `eac6acc`; o bundle publicado contém a URL nova e não contém a URL antiga.
- **LIMITE:** produção não foi alterada; homologação E2E continua pendente até existirem duas contas Auth sintéticas no novo DEV.

## Ciclo autônomo — 2026-10-18: índices de integridade referencial

- **APLICADO:** migration `nexus_foreign_key_indexes` no DEV novo, cobrindo FKs tenant-scoped e hierárquicas sem alterar dados ou políticas.
- **VERIFICADO:** advisor deixou de apontar `unindexed_foreign_keys`; os avisos restantes são índices ainda não usados por falta de carga e duas combinações de policies permissivas já existentes.

## Ciclo autônomo — 2026-10-18: isolamento do Dashboard

- **CORRIGIDO:** `DashboardPage` agora descarta respostas de consultas paralelas iniciadas para uma organização anterior e limpa os dados ao perder a organização selecionada.
- **VERIFICADO:** 217/217 testes, lint, build local e checks da PR (typecheck/build, Edge Functions, Vercel e GitGuardian) aprovados. Commit `a53fdcf` publicado na branch de desenvolvimento.

## Ciclo autônomo — 2026-10-18: isolamento da tela de organizações

- **CORRIGIDO:** `OrganizationsPage` agora descarta respostas de uma carga iniciada antes da troca de organização e não altera loading/erros com respostas obsoletas.
- **VERIFICADO:** 218/218 testes, lint e build aprovados localmente; publicação segue somente na branch de desenvolvimento.

## Ciclo autônomo — 2026-10-18: isolamento do modo de campo

- **CORRIGIDO:** `FieldPage` agora descarta respostas e erros de consultas paralelas iniciadas para uma organização anterior, protegendo também o estado de carregamento e as seleções de liderança.
- **VERIFICADO:** 219/219 testes, lint e build aprovados localmente; produção e `main` não foram alterados.

## Ciclo autônomo — 2026-10-18: prontidão do cadastro por convite

- **CORRIGIDO:** `RegisterPage` não aceita submissão antes de terminar a resolução dos parâmetros do convite; isso impede criar conta comum ou associar o usuário ao tenant errado durante a corrida de carregamento.
- **VERIFICADO:** 220/220 testes, lint e build aprovados localmente. Nenhuma alteração em produção ou no banco foi feita.

## Ciclo autônomo — 2026-10-18: provisionamento seguro de convites

- **CORRIGIDO:** o cadastro autenticado de um convite válido não executa mais a RPC de criação de tenant; convites inválidos são rejeitados antes da autenticação.
- **VERIFICADO:** 221/221 testes, lint e build aprovados localmente. Nenhum dado, schema ou ambiente de produção foi alterado.

## Ciclo autônomo — 2026-10-18: validação completa de convites

- **MELHORADO:** convites com liderança ou coordenação inválida agora falham antes da criação da conta, evitando provisionamento parcial.
- **VERIFICADO:** 221/221 testes, lint e build aprovados localmente.

## Ciclo autônomo — 2026-10-18: consistência do convite

- **CORRIGIDO:** a Edge Function agora desfaz o usuário Auth quando não consegue persistir o perfil, evitando contas órfãs e convites impossíveis de repetir.
- **VERIFICADO:** 222/222 testes, lint e build aprovados localmente; a validação da Edge Function também passou no CI.

## Ciclo autônomo — 2026-10-18: confirmação do provisionamento

- **CORRIGIDO:** o cliente agora exige que `provision_new_user` retorne um UUID de organização válido antes de continuar; retorno vazio não gera falso sucesso.
- **VERIFICADO:** 222/222 testes, lint e build aprovados localmente.

## Ciclo autônomo — 2026-10-18: proteção de atualização da organização

- **CORRIGIDO:** `organizationsService.update` agora filtra o payload para os únicos campos editáveis pela interface (`name` e `settings`) e falha quando nenhum campo é informado.
- **VERIFICADO:** 223/223 testes, lint e build aprovados localmente. A policy SQL de atualização permanece pendente de aprovação específica.

## Ciclo autônomo — 2026-10-18: policy de atualização de organizações

- **CONFIRMADO:** auditoria read-only do DEV confirmou ausência de policy `UPDATE` em `public.organizations`, embora a interface use essa operação em Configurações e Onboarding.
- **PREPARADO:** script restrito a administradores do próprio tenant em `docs/proposed-migrations/ADD_ORGANIZATIONS_UPDATE_POLICY.sql`.
- **PENDENTE:** execução somente após aprovação específica; nenhum SQL foi aplicado.

## Ciclo autônomo — 2026-10-18: validação de senha no cadastro

- **CORRIGIDO:** a tela de cadastro agora exige e informa mínimo de 8 caracteres, igual ao requisito efetivo do AuthContext.
- **VERIFICADO:** 223/223 testes, lint e build aprovados localmente.

## Ciclo autônomo — 2026-10-18: reconciliação antes da policy

- **VERIFICADO:** o Supabase DEV e `supabase/migrations` possuem os mesmos 13 nomes de migrations; a diferença de timestamps remotos é apenas de aplicação do executor.
- **PENDENTE:** aplicar `ADD_ORGANIZATIONS_UPDATE_POLICY.sql` somente após autorização específica.

## Ciclo autônomo — 2026-10-18: auditoria do ambiente publicado

- **CONFIRMADO:** o preview da branch `fix/persist-rbac-permissions` está publicado com `https://qwvbvqlzcyfkuszxrlgv.supabase.co`.
- **BLOQUEIO OPERACIONAL:** o domínio público `teste-nexus-teste.vercel.app` continua apontando para deployments de `main` (commit `39f05a7`), cujo bundle ainda referencia o projeto Supabase histórico `wrovgjhpyacmmetejiqk`.
- **AÇÃO PENDENTE:** publicar a branch corrigida no domínio público ou promover o commit aprovado; isso altera produção e permanece fora do escopo deste ciclo.

## Ciclo autônomo — 2026-10-18: proteção contra reatribuição client-side

- **CORRIGIDO:** os serviços operacionais agora removem `organization_id` de todos os payloads de atualização; a organização permanece definida pela sessão e pelas policies RLS.
- **TESTADO:** contratos de atualização ampliados para 234 testes, incluindo tentativa de troca de tenant; lint e build aprovados.

## Ciclo autônomo — 2026-10-18: confirmação read-only da policy de organizações

- **CONFIRMADO:** consulta read-only no DEV `qwvbvqlzcyfkuszxrlgv` retornou somente `organizations_read` em `public.organizations`; a policy `UPDATE` continua ausente.
- **PENDENTE:** executar `docs/proposed-migrations/ADD_ORGANIZATIONS_UPDATE_POLICY.sql` somente após aprovação específica.

## Ciclo autônomo — 2026-10-18: escrita operacional bloqueada por RLS

- **CONFIRMADO:** consulta read-only no DEV mostrou que as 12 tabelas operacionais possuem somente policies `SELECT`; não há `INSERT`, `UPDATE` ou `DELETE`.
- **PREPARADO:** `docs/proposed-migrations/ADD_OPERATIONAL_ADMIN_WRITE_POLICIES.sql` cria policies tenant-scoped admin-only para as três operações, sem alterar dados nem executar SQL.
- **PENDENTE:** aprovação específica antes de qualquer aplicação estrutural.

## Ciclo autônomo — 2026-10-18: contrato da migration operacional

- **MELHORADO:** adicionado `tests/operational-write-policy-contract.test.mjs`, garantindo que a proposta mantenha tenant ativo, papel administrativo e as três operações protegidas para todas as 12 tabelas.
- 2026-10-18: auditoria read-only dos logs DEV refinou o resultado: 6 `ERROR` e 4 `FATAL` em `postgres_logs` são eventos históricos de bootstrap/infraestrutura (`42830`, `42P01` e `57P01`), sem evidência de falha atual da aplicação. Nenhum SQL aplicado.
## Ciclo autônomo — 2026-10-18: confirmação dos valores de permissões

- **Escopo único:** impedir falso sucesso de `permissionsService.upsertPermissions` quando as chaves retornadas existem, mas os valores de leitura/escrita/exclusão divergem do solicitado. Branch atual `fix/persist-rbac-permissions`; status e diff iniciais limpos.
- **REPROVADO antes da correção (RED):** `node tests/permissions-persistence-confirmation.test.mjs`: 4 aprovados e 3 falhos. Cada cenário sintético pediu revogação e recebeu uma flag ainda ativa; o serviço devolvia sucesso. Reprodução na fronteira mockada, sem afirmar ocorrência no DEV.
- **CORRIGIDO:** `src/services/coreServices.ts` compara os três booleanos brutos devolvidos pelo banco com o payload enviado, por usuário/módulo; divergências retornam `PERMISSIONS_UPDATE_MISMATCH`. Mantidos os erros existentes para resposta vazia, parcial e falha do Supabase. A interface já interrompe a confirmação ao receber erro.
- **APROVADO:** `node tests/permissions-persistence-confirmation.test.mjs` após correção: 7/7; `npm run lint`; `npm run build`; `git diff --check`.
- **REPROVADO:** `npm test`: 30 arquivos aprovados e 1 falho neste executor Node v24.21.0. `tests/reports-csv-download.test.mjs` importa `buildCsvBlob`, que não é exportado por `src/utils/csv.ts`. Nova execução com `node --import tsx --test tests/*.test.mjs` reproduziu a mesma falha. Os dois arquivos de CSV já estavam assim no checkout e não foram alterados neste ciclo; suíte completa não aprovada.
- **NÃO VERIFICADO:** persistência real de permissões, RLS e E2E autenticado multitenant; os testes usam mocks e dados sintéticos. Nenhuma conexão a banco, migration, workflow, ambiente, credencial, merge ou deploy.
- **Documentação:** ESCOPO.md, BACKLOG.md, ESTADO.md, TESTES.md e AUDITORIA.md não existem na raiz; evidências preservadas neste registro. Skills consultadas: bug-hunter e qa-automation.
- **Próxima ação:** diagnosticar/corrigir o contrato de exportação CSV em um ciclo separado e repetir `npm test`; manter homologação pendente até a suíte completa e os testes autenticados passarem.

## Ciclo autônomo — 2026-10-18: exportação CSV

- **CORRIGIDO:** `buildCsvBlob` foi implementado e `ReportsPage` passou a usar URL de Blob revogável; fórmulas precedidas por espaços agora também são neutralizadas.
- **VERIFICADO:** suíte integrada 243/243, lint, build e `git diff --check` aprovados.
- **PUBLICADO:** commit `c3d6ec9` na branch de desenvolvimento; checks remotos de Vercel, typecheck/build e Edge Functions passaram. GitGuardian não escaneou por limite de tamanho (`neutral`), sem falha de segurança reportada.

## Ciclo autônomo — 2026-10-18: prontidão para E2E

- **VERIFICADO:** consulta somente leitura confirmou `auth.users=0` no DEV `qwvbvqlzcyfkuszxrlgv`; não há duas contas sintéticas para executar o E2E.
- **VERIFICADO:** as 13 migrations registradas no DEV estão alinhadas aos nomes do checkout; as tabelas operacionais e `organizations` ainda têm apenas policies `SELECT`.
- **PENDENTE:** criação de duas contas de teste em organizações distintas e aprovação específica para policies de escrita.
- **PREVIEW:** Vercel confirmou deployment READY do commit `3dca09f`; produção permanece fora do escopo.
- **CI:** checks do commit `74d6b23` passaram em Vercel, typecheck/build e Edge Functions; Supabase Preview foi ignorado por ausência de branch Supabase e GitGuardian ficou `neutral` por limite de tamanho.

## Ciclo autônomo — 2026-10-18: diagnóstico do domínio público

- **CONFIRMADO:** `teste-nexus-teste.vercel.app` pertence ao projeto Vercel, porém não está associado como alias ao deployment READY da branch `fix/persist-rbac-permissions`.
- **PREVIEW CORRETO:** `nexusteste-git-fix-per-35d7b5-dinheirodegraca013-specs-projects.vercel.app` aponta para o commit `4dd43c6`.
- **BLOQUEIO:** reatribuir o domínio público ao deployment corrigido alteraria produção e permanece fora do escopo.

## Ciclo autônomo — 2026-10-18: domínio público corrigido

- **APLICADO COM AUTORIZAÇÃO:** o alias `teste-nexus-teste.vercel.app` foi reatribuído ao deployment READY da branch no commit `16eda14`.
- **VERIFICADO:** HTTP 200; bundle público usa o Supabase DEV `qwvbvqlzcyfkuszxrlgv` e não referencia o projeto antigo `wrovgjhpyacmmetejiqk`.

## Ciclo autônomo — 2026-10-18: erro de conexão corrigido

- **CAUSA:** a configuração de produção não continha as variáveis Vite que o frontend lê (`VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`).
- **CORREÇÃO:** variáveis recriadas no Vercel apontando para o DEV `qwvbvqlzcyfkuszxrlgv`, sem expor chaves no repositório.
- **PUBLICAÇÃO:** novo deployment `dpl_A6iKK2Pv7UJZniJtwYQMBZhZQE1N` READY e associado ao domínio público.
- **VERIFICAÇÃO:** `/cadastro` e bundle retornaram HTTP 200; bundle contém o projeto `qwvbvqlzcyfkuszxrlgv` e não contém o projeto antigo `wrovgjhpyacmmetejiqk`.
- **VALIDAÇÃO LOCAL:** `npm test` 243/243, `npm run lint` e `npm run build` aprovados após o diagnóstico.

## Ciclo autônomo — 2026-10-18: auditoria DEV pós-publicação

- **VERIFICADO:** `auth.users=0` e `organizations=0` no DEV `qwvbvqlzcyfkuszxrlgv`.
- **VERIFICADO:** bucket privado `nexus-evidence-private` presente e não público; as três policies de Storage estão presentes e sem regex com barra duplicada.
- **PENDENTE REAL:** criar duas contas sintéticas em organizações distintas para executar o E2E multitenant; nenhuma conta ou dado real foi criado pelo agente.

## Ciclo autônomo — 2026-10-18: primeira identidade DEV criada

- **VERIFICADO:** o DEV agora possui uma conta Auth, uma organização e um perfil.
- **PENDENTE:** falta uma segunda conta em outra organização para validar isolamento entre tenants; nenhum teste E2E foi declarado como aprovado antes dessa condição.

## Ciclo autônomo — 2026-10-18: E2E bloqueado por identidade divergente

- **RESULTADO:** o E2E somente leitura foi iniciado, mas falhou na autenticação da conta A antes de consultar qualquer tenant.
- **CONFIRMAÇÃO:** a conta informada como A (`guicabanas13@gmail.com`) não existe no Auth DEV; a conta B existe e está confirmada. Não foram exibidos nem armazenados segredos.
- **PENDENTE:** informar/criar a conta sintética A correta no DEV; nenhum resultado de isolamento foi declarado.

## Ciclo autônomo — 2026-10-18: E2E multitenant aprovado

- **APROVADO:** duas sessões sintéticas autenticaram no DEV e pertencem a organizações distintas.
- **APROVADO:** cada sessão leu sua própria organização e não leu organização, perfil ou CRM da outra.
- **APROVADO:** Storage privado permitiu a listagem do próprio caminho e bloqueou o caminho do outro tenant.
- **ESCOPO:** smoke test somente leitura; nenhuma linha, arquivo, policy ou schema foi alterado.

## Ciclo autônomo — 2026-10-18: validação de quantidades em materiais

- **FALHA CONFIRMADA:** `MaterialsPage` convertia zero, negativos e valores inválidos em quantidade aceitável (`|| 0`), permitindo tentativa de estoque/distribuição inválida.
- **CORRIGIDO:** validação comum rejeita distribuição não positiva, estoque inicial não positivo e alerta negativo; dois testes de regressão adicionados.
- **VERIFICAÇÃO:** suíte 245/245, TypeScript/lint e build aprovados.
- **RISCO RESIDUAL:** a baixa ainda usa duas escritas independentes. Foi preparada a RPC transacional em `docs/proposed-migrations/ADD_ATOMIC_MATERIAL_DISTRIBUTION.sql`; aplicação e integração dependem de aprovação estrutural específica.
- **ATUALIZAÇÃO:** a RPC foi aplicada no DEV após autorização e o frontend passou a chamá-la; a baixa agora confirma um único identificador transacional.
- **VERIFICAÇÃO READ-ONLY:** função presente com `SECURITY DEFINER`; ACL limita execução a `authenticated` e `service_role`, sem concessão a `PUBLIC` ou `anon`.
- **TESTES:** suíte 247/247, TypeScript/lint e build aprovados.
- **PREVIEW:** Vercel READY para o commit `2bdcc16`; produção/domínio público permaneceram sem alteração.
- **E2E pós-RPC:** repetição aprovada para as duas contas sintéticas; isolamento de tenant e Storage privado permanecem íntegros.

## Ciclo autônomo — 2026-10-18: advisories do DEV

- **SEGURANÇA:** dois objetos privados com RLS sem policies e três funções `SECURITY DEFINER` acessíveis a `authenticated` foram reportados. As funções validam tenant/admin internamente e são chamadas pelo frontend; revogação exigiria mudança estrutural e revisão de fluxo.
- **PERFORMANCE:** 12 índices ainda sem uso e duas combinações de policies permissivas sobrepostas foram reportados. Nenhum índice ou policy foi removido sem evidência de carga e aprovação específica.
- **2026-10-18 — DOCUMENTAÇÃO ALINHADA:** `ADD_ATOMIC_MATERIAL_DISTRIBUTION.sql` agora identifica que a RPC foi aplicada somente no DEV `qwvbvqlzcyfkuszxrlgv` após aprovação explícita; produção permanece inalterada. Verificações: 247 testes, lint e build aprovados.
- **2026-10-18 — AUDITORIA READ-ONLY:** o Security Advisor do DEV `qwvbvqlzcyfkuszxrlgv` reporta duas tabelas privadas com RLS sem policies, quatro funções `SECURITY DEFINER` executáveis por `authenticated` (incluindo `nexus_distribute_material`) e proteção contra senhas vazadas desativada. As funções têm uso explícito no frontend/RPC; nenhuma permissão ou configuração Auth foi alterada nesta rodada.
- **2026-10-18 — REVISÃO DA PR:** PR #1 permanece aberta como DRAFT, sem merge, no head `d78b48d`. A tentativa de publicar detalhes internos de segurança/E2E como comentário foi recusada pelo controle de risco; nenhum dado foi divulgado externamente.
- **2026-10-18 — VERCEL:** o preview da branch `fix/persist-rbac-permissions` para o commit `0ac01d5` está `READY` (`dpl_7KwtxBWJStDS38ZCcPMRRSM9B2V7`). Nenhuma promoção para produção foi executada.
- **2026-10-18 — RUNTIME:** a rota pública `/cadastro` do preview Vercel atual respondeu HTTP 200 com conteúdo NEXUS. Verificação somente leitura; nenhum login, escrita ou dado real foi utilizado.
- **2026-10-18 — RLS DEV APLICADO:** após autorização explícita, executei somente no Supabase DEV `qwvbvqlzcyfkuszxrlgv` as migrations `ADD_ORGANIZATIONS_UPDATE_POLICY.sql` e `ADD_OPERATIONAL_ADMIN_WRITE_POLICIES.sql`. Consulta read-only confirmou `organizations_update` e as 36 policies admin (12 tabelas × INSERT/UPDATE/DELETE). E2E read-only aprovou isolamento de duas organizações, perfis, CRM e Storage privado. Suíte atual: 250 testes, lint e build aprovados. Produção, `main` e dados reais não foram alterados.
- **ADVISORS PÓS-RLS:** permanecem somente os achados previamente conhecidos: 2 tabelas privadas sem policies, 4 funções `SECURITY DEFINER` acessíveis a `authenticated`, proteção contra senhas vazadas desativada, 12 índices não usados e 2 pares de policies permissivas. Nenhum desses itens foi alterado sem nova aprovação.

## Ciclo autônomo — 2026-10-18: isolamento visual e concorrência de uploads

- **CORRIGIDO:** `GoalsPage` e `StickersPage` agora limpam imediatamente os registros do tenant anterior e fecham modais/preview ao trocar de organização.
- **CORRIGIDO:** `FileUpload` invalida processamentos assíncronos anteriores após substituição, remoção ou desmontagem, impedindo que uma imagem antiga sobrescreva a seleção atual.
- **TESTES:** adicionados três contratos de regressão; `npm test` 253/253, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** somente código e testes na branch `fix/persist-rbac-permissions`; nenhum SQL, Auth, produção, `main` ou dado real alterado.
- **PREVIEW:** Vercel criou deployment READY para o commit `bdb6506`; a rota pública `/cadastro` respondeu HTTP 200. Nenhuma promoção para produção foi executada.
- **CORRIGIDO:** `EventsPage` rejeita público estimado/confirmado inválido ou negativo e impede confirmado acima do estimado.
- **TESTES:** contrato de regressão adicionado; suíte `npm test` 254/254, `npm run lint` e `npm run build` aprovados.
- **CORRIGIDO:** `LeadersPage` agora rejeita metas inválidas/negativas e preserva zero válido nos campos não obrigatórios.
- **TESTES:** contrato de regressão adicionado; suíte `npm test` 255/255, `npm run lint` e `npm run build` aprovados.
- **PREPARADO (AGUARDA APROVAÇÃO SQL):** `docs/proposed-migrations/ADD_ATOMIC_GOAL_INCREMENT.sql` cria a RPC `nexus_increment_goal(uuid, integer)`, com incremento atômico, tenant/admin check e ACL sem `PUBLIC`/`anon`. Não foi executada no Supabase.
- **TESTES:** contrato estrutural adicionado; suíte `npm test` 256/256, `npm run lint` e `npm run build` aprovados.
- **MELHORIA DE SEGURANÇA:** convites enviados ao WhatsApp agora abrem novas janelas com `noopener,noreferrer`, impedindo acesso da página externa à janela do NEXUS.
- **TESTES:** contrato de segurança adicionado; suíte `npm test` 257/257, `npm run lint` e `npm run build` aprovados.
- **REVISÃO READ-ONLY:** Security Advisor do DEV continua com 2 tabelas privadas sem policy, 4 funções `SECURITY DEFINER` para `authenticated` e proteção contra senhas vazadas desativada. Performance continua com 12 índices sem uso e 2 pares de policies permissivas. Nenhuma alteração estrutural foi executada.
- **APLICADO NO DEV:** após autorização explícita, `ADD_ATOMIC_GOAL_INCREMENT.sql` foi executada somente no projeto `qwvbvqlzcyfkuszxrlgv`; verificação read-only confirmou `nexus_increment_goal(uuid, integer)`, `SECURITY DEFINER`, sem EXECUTE para `anon` e com EXECUTE para `authenticated`/`service_role`.
- **INTEGRADO:** `GoalsPage` usa a RPC atômica no incremento rápido, removendo o read-modify-write client-side. Suíte `npm test` 258/258, `npm run lint` e `npm run build` aprovados.
- **CI/PR:** workflow `NEXUS CI` #39167147169 para o head `772a93a` concluiu `success`; PR #1 continua aberta como DRAFT, sem merge.
- **DEPENDÊNCIAS:** `npm ls --depth=0` está consistente. `npm audit --omit=dev --audit-level=high` não pôde consultar o endpoint do registry nesta rodada; nenhum pacote foi alterado.
- **DEPENDÊNCIAS REVALIDADAS:** com acesso de rede autorizado, `npm audit --omit=dev --audit-level=high --registry=https://registry.npmjs.org` encontrou **0 vulnerabilidades**. Nenhum pacote foi alterado.

## Ciclo autônomo — 2026-10-18: confirmação segura da recuperação de senha

- **Escopo único:** corrigir falso sucesso em `src/pages/public/ForgotPasswordPage.tsx`. Branch `fix/persist-rbac-permissions`, status e diff iniciais limpos. Skills consultadas: `bug-hunter` e `qa-automation`; documentos operacionais da raiz citados no OBRAMAXAUTO não existem neste checkout.
- **REPROVADO antes da correção (RED):** `node --test-reporter=tap tests/password-reset-feedback.test.mjs`: 1 aprovado e 2 falhos. Erro retornado pelo Auth ativava a confirmação de envio; rejeição da promessa escapava e mantinha carregamento ativo. A primeira tentativa do harness falhou por configuração JSX; ajustada antes da reprodução válida.
- **CORRIGIDO:** o formulário verifica `error`, informa falha genérica sem expor detalhes do provedor, permite nova tentativa e limpa carregamento em `finally`. Solicitação aceita mostra mensagem condicional, sem afirmar entrega ou existência da conta.
- **APROVADO:** `node tests/password-reset-feedback.test.mjs` (3/3 cenários: erro retornado, rejeição e sucesso com e-mail normalizado); `npm test` (34 arquivos aprovados, zero falhas conforme saída do executor); `npm run lint`; `npm run build`; `git diff --check`.
- **NÃO VERIFICADO:** navegador real, entrega de e-mail e fluxo completo de redefinição. Testes exercitam o handler real do componente com hooks/contextos mockados e e-mail sintético; não equivalem a E2E.
- **Limites:** nenhuma conexão externa, alteração de SQL, workflow, ambiente, credencial, merge ou deploy. Nenhum bloqueador para esta correção local.
- **Próxima ação:** validar a recuperação completa em ambiente de teste autorizado, incluindo link recebido, definição da nova senha e login; homologação geral permanece pendente.
- **2026-10-18 — PREVIEW FINAL:** Vercel concluiu `READY` para o head `7e49ffd` (`dpl_9fS5bBm7xWqUxvizm5hvYWT5gqSG`). Nenhuma promoção para produção foi executada.

## Ciclo autônomo — 2026-10-18: validação de metas

- **CORRIGIDO:** `GoalsPage` agora rejeita meta inválida/não positiva e progresso negativo ou não numérico antes de salvar, sem converter entradas inválidas em valores padrão.
- **TESTES:** contrato de regressão adicionado; `npm test` 259/259, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** alteração somente de frontend/teste na branch `fix/persist-rbac-permissions`; nenhum SQL, Auth, produção, `main` ou dado real alterado.

## Ciclo autônomo — 2026-10-18: variáveis Supabase no preview

- **CORRIGIDO:** adicionadas no projeto Vercel `nexusteste`, somente no alvo `preview`, `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` apontando para o Supabase DEV `qwvbvqlzcyfkuszxrlgv`.
- **ESCOPO:** alteração somente de configuração do preview; produção, banco, Auth, `main` e dados reais não foram alterados.
- **PRÓXIMO PASSO:** o próximo deploy da branch validará o cadastro/login no ambiente preview com as variáveis presentes.
- **VERIFICAÇÃO:** deployment `dpl_AxXAaVnRYAQkwK4ymAvyVb1UXwZ9` para `2c97164` concluiu `READY`; a listagem do Vercel confirmou ambas as variáveis no alvo `preview`.
- **CI:** GitHub Actions `NEXUS CI` run `39171043911` (#532) concluiu `success` para `8c0c283`.

## Ciclo autônomo — 2026-10-18: cadastro sem confirmação do Auth

- **CORRIGIDO:** `AuthContext.signUp` agora rejeita respostas sem `data.user`, mesmo quando o Supabase retorna `error: null`, evitando anunciar conta criada sem confirmação do Auth.
- **TESTES:** contrato de regressão adicionado; `npm test` 267/267, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** somente autenticação/frontend/teste; nenhuma policy, função, schema, produção, `main` ou dado real alterado.
- **CI/PREVIEW:** `NEXUS CI` run `39171464246` (#536) concluiu `success`; preview Vercel `dpl_6ajoaZ8Z35pztNSD46yU74uNYMuo` ficou `READY` para `ca50c6c`.

## Ciclo autônomo — 2026-10-18: mensagem de senha consistente

- **CORRIGIDO:** a mensagem de erro do cadastro agora informa o mesmo mínimo de 8 caracteres já aplicado pela validação e pelo campo do formulário.
- **TESTES:** contrato de cadastro atualizado; `npm test` 267/267, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** somente frontend/teste; nenhum Auth, SQL, produção, `main` ou dado real alterado.
- **CI/PREVIEW:** `NEXUS CI` run `39172014734` (#544) concluiu `success`; preview Vercel `dpl_BEepfpjoQV8QMhWEgTisQe9N7FFN` ficou `READY` para `f0e1341`.

## Ciclo autônomo — 2026-10-18: redefinição de senha consistente

- **CORRIGIDO:** `ResetPasswordPage` agora aplica e informa o mínimo de 8 caracteres, igual ao cadastro, evitando que uma senha aceita em uma tela seja rejeitada em outra.
- **TESTES:** contrato de regressão adicionado; `npm test` 268/268, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** somente frontend/teste; nenhum Auth, SQL, produção, `main` ou dado real alterado.

## Ciclo autônomo — 2026-10-18: validação defensiva de senha

- **CORRIGIDO:** `AuthContext.updatePassword` agora rejeita senhas com menos de 8 caracteres antes de chamar o Supabase, protegendo caminhos futuros além das telas atuais.
- **TESTES:** contrato de regressão adicionado; `npm test` 269/269, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** somente autenticação/frontend/teste; nenhuma alteração em Auth remoto, SQL, produção, `main` ou dados reais.
- **CI/PREVIEW:** `NEXUS CI` run `39172360883` (#548) concluiu `success`; preview Vercel `dpl_Azhz6TPiUQArTGnJwBtYVJ2gWMhP` ficou `READY` para `5503f97`.

## Ciclo autônomo — 2026-10-18: orientação de senha no perfil

- **MELHORADO:** o campo de nova senha em `ProfilePage` agora informa o mínimo de 8 caracteres já aplicado pela validação compartilhada.
- **TESTES:** contrato de regressão adicionado; `npm test` 270/270, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** somente frontend/teste; nenhum Auth remoto, SQL, produção, `main` ou dado real alterado.

## Ciclo autônomo — 2026-10-18: payload vazio de permissões

- **CORRIGIDO:** `permissionsService.upsertPermissions` agora rejeita payloads sem nenhuma permissão válida antes de chamar o Supabase, evitando sucesso falso no editor RBAC.
- **TESTES:** contrato de regressão adicionado; `npm test` 271/271, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** somente frontend/serviço/teste; nenhuma policy, função, schema, produção, `main` ou dado real alterado.
- **CI/PREVIEW:** `NEXUS CI` run `39173322713` (#562) concluiu `success`; preview Vercel `dpl_8B4LqTUyeCbAwGWULfhgbgW9Fso5` ficou `READY` para `aaffdbe`.
- **CI/PREVIEW:** `NEXUS CI` run `39172891641` (#556) concluiu `success`; preview Vercel `dpl_AQjwiTMyRpQq5QhnAhvdsZ2APfEg` ficou `READY` para `4405d9f`.

## Ciclo autônomo — 2026-10-18: auditoria de dependências

- **RESULTADO:** `npm audit --omit=dev --audit-level=moderate` encontrou 0 vulnerabilidades nas dependências de produção.
- **ESCOPO:** somente leitura; nenhum pacote, lockfile, produção ou ambiente externo foi alterado.

## Ciclo autônomo — 2026-10-18: advisors Supabase DEV

- **READ-ONLY:** o projeto `qwvbvqlzcyfkuszxrlgv` permanece saudável, mas os advisors continuam apontando 2 tabelas privadas com RLS sem policies, 5 funções `SECURITY DEFINER` executáveis por `authenticated`, proteção contra senhas vazadas desativada, 12 índices sem uso observado e 2 pares de policies permissivas.
- **LIMITE:** nenhuma alteração estrutural, RLS, função privilegiada, Auth ou índice foi executada nesta rodada; cada correção exige script específico e revisão/aprovação antes da execução.

## Ciclo autônomo — 2026-10-18: revisão da PR

- **ATUALIZADO:** a PR #1 recebeu evidências atuais de testes, lint, build, CI e previews Vercel; continua DRAFT, aberta e sem merge.
- **ESCOPO:** somente metadados/documentação da PR; nenhum código de produção, banco ou Auth foi alterado.
- **CI/PREVIEW:** `NEXUS CI` run `39171750214` (#540) concluiu `success`; preview Vercel `dpl_6k5sM7Lv9gjd3ivim7Q9FUUpCc6v` ficou `READY` para `e4faea7`.

## Ciclo autônomo — 2026-10-18: revisão de acessibilidade e advisors

- **CONFIRMADO:** `Modal.tsx` já expõe `role="dialog"`, nome acessível, `aria-modal`, foco inicial, captura de Tab/Escape e restauração de foco; os testes de acessibilidade estão verdes dentro da suíte atual.
- **REVISÃO READ-ONLY DEV:** Security Advisor reportou 2 tabelas privadas sem policies, 5 funções `SECURITY DEFINER` executáveis por `authenticated` (incluindo as duas RPCs transacionais) e proteção contra senhas vazadas desativada. As funções têm uso legítimo no frontend e não serão revogadas sem script, revisão de impacto e aprovação específica.
- **LOGS:** consulta agregada das últimas 24 horas retornou erro transitório do backend de logs; nenhuma conclusão sobre incidentes foi feita e nenhum SQL mutável foi executado.
- **ESCOPO:** sem alteração de código, banco, Auth, produção ou `main` nesta revisão.
- **CI:** GitHub Actions `NEXUS CI` run `39168452621` (#498) para o commit `a44950d` concluiu `success`.

## Ciclo autônomo — 2026-10-18: acessibilidade do Drawer

- **CORRIGIDO:** `Drawer` agora possui semântica de diálogo, título/descrição associados, botão de fechamento nomeado, foco inicial, contenção de Tab/Escape e restauração do foco ao fechar.
- **TESTES:** adicionados dois contratos de acessibilidade; `npm test` 262/262, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** somente frontend/testes; nenhum SQL, Auth, produção, `main` ou dado real alterado.
- **CI/PREVIEW:** GitHub Actions `NEXUS CI` run `39168995738` (#502) concluiu `success`; preview Vercel `dpl_D6V2hBXbYa3yRcFEG4hx6v3MKg4d` ficou `READY` para o commit `871d66d`.

## Ciclo autônomo — 2026-10-18: confirmação de contatos CRM

- **CORRIGIDO:** `CrmPage` agora informa erro explícito quando o cadastro não retorna um contato confirmado, em vez de permanecer silenciosa.
- **TESTES:** contrato de regressão ampliado; `npm test` 262/262, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** somente frontend/teste; nenhum SQL, Auth, produção, `main` ou dado real alterado.

## Ciclo autônomo — 2026-10-18: revisão de performance do banco

- **READ-ONLY DEV:** Performance Advisor reportou 12 índices sem uso observado e dois pares de policies permissivas (`profiles` UPDATE e `user_module_permissions` SELECT).
- **DECISÃO:** não remover índices nem consolidar policies com base apenas no contador; são mudanças estruturais que exigem planos de consulta, medição de carga, script revisado e aprovação específica.
- **ESCOPO:** nenhum banco, RLS, código ou produção alterado nesta revisão.

## Ciclo autônomo — 2026-10-18: revalidação de fontes de log

- **READ-ONLY DEV:** o stream de logs respondeu e enumerou `pgbouncer_logs` (10.464), `edge_logs` (158), `postgrest_logs` (154), `postgres_logs` (89), `auth_logs` (80), `storage_logs` (22), `auth_audit_logs` (17) e `realtime_logs` (13) registros disponíveis na janela retornada.
- **LIMITAÇÃO:** consultas que filtram por timestamp/nível continuam retornando erro transitório do backend de logs; a contagem por fonte não permite classificar falhas ou atribuir impacto.
- **DECISÃO:** nenhuma alteração de código, banco, Auth ou produção baseada apenas nessas contagens.

## Ciclo autônomo — 2026-10-18: convites incompletos

- **CORRIGIDO:** `RegisterPage` agora bloqueia convites sem organização ou identificador compatível de liderança/coordenação antes de chamar `signUp`, evitando cair no provisionamento de uma organização própria por URL malformada.
- **TESTES:** contrato de regressão adicionado; `npm test` 263/263, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** somente frontend/teste; nenhum Auth, SQL, produção, `main` ou dado real alterado.
- **PREVIEW/CI:** Vercel `dpl_7W8cqAMy4Uh84iRzwWYqdnWv8xhc` ficou `READY` para `1912b5e`; o status combinado do commit retornou somente o check Vercel, sem execução GitHub Actions disponível nesta consulta.
- **CI/PREVIEW:** `NEXUS CI` run `39170125281` (#522) concluiu `success`; preview Vercel `dpl_AnkUkQSBDKrPQq8FMPKHQqaeRz8n` ficou `READY` para `53f23cf`.

## Ciclo autônomo — 2026-10-18: status honesto do Supabase

- **CORRIGIDO:** `SettingsPage` deixou de afirmar conexão/RLS ativos quando as variáveis Supabase estão ausentes; agora mostra estado configurado ou não configurado e não exibe endpoint fictício.
- **TESTES:** contrato de regressão adicionado; `npm test` 265/265, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** somente frontend/teste; nenhum Auth, SQL, produção, `main` ou dado real alterado.
- **CI/PREVIEW:** `NEXUS CI` run `39169936965` (#518) concluiu `success`; preview Vercel `dpl_6CzkLzXMFjsJNo3YFrsN8zWDD5aM` ficou `READY` para `1b28d54`.

## Ciclo autônomo — 2026-10-18: status compartilhado de conectividade

- **CORRIGIDO:** `Header` e `LoginPage` deixaram de afirmar que o Supabase está conectado ou que RLS está ativo apenas porque as variáveis existem; a interface agora informa configuração e deixa a conectividade para as chamadas reais de serviço.
- **TESTES:** contrato de regressão adicionado; `npm test` 266/266, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** somente frontend/teste; nenhum Auth, SQL, produção, `main` ou dado real alterado.

## Ciclo autônomo — 2026-10-18: validação do onboarding

- **CORRIGIDO:** `OnboardingPage` agora bloqueia o salvamento quando o nome da organização está vazio ou contém apenas espaços.
- **TESTES:** contrato de regressão adicionado; `npm test` 264/264, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** somente frontend/teste; nenhum Auth, SQL, produção, `main` ou dado real alterado.
- **CI/PREVIEW:** `NEXUS CI` run `39169738113` (#514) concluiu `success`; preview Vercel `dpl_4FKYvgxG12uuyq8E29xb15XyL8cA` ficou `READY` para `43e96d1`.
- **CI/PREVIEW:** `NEXUS CI` run `39169229167` (#506) concluiu `success`; preview Vercel `dpl_HzqhjNVoSyvH4iQy2tJcxLpasiqS` ficou `READY` para `0d0d5eb`.

## Ciclo autônomo — 2026-10-18: confirmação de cadastros

- **CORRIGIDO:** `LeadersPage` e `CoordinatorsPage` agora exibem erro explícito quando a criação não retorna registro confirmado, evitando silêncio após uma tentativa inconclusiva.
- **TESTES:** contrato de regressão adicionado; `npm test` 260/260, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** alteração somente de frontend/teste na branch `fix/persist-rbac-permissions`; nenhum SQL, Auth, produção, `main` ou dado real alterado.
## Ciclo autônomo — 2026-10-18: policies DEV autorizadas

- **APLICADO:** no Supabase DEV `qwvbvqlzcyfkuszxrlgv`, foi aplicada a policy `organizations_update`, restringindo atualização à própria organização e administradores.
- **APLICADO:** foram criadas policies `insert/update/delete_admin` para as 12 tabelas operacionais previstas em `ADD_OPERATIONAL_ADMIN_WRITE_POLICIES.sql`.
- **VERIFICAÇÃO:** consulta somente leitura em `pg_policies` confirmou `organizations_update` e as 36 policies operacionais (3 por tabela).
- **ESCOPO:** nenhum dado foi copiado; produção, `main`, funções privilegiadas e Auth não foram alterados.
## Ciclo autônomo — 2026-10-18: revalidação pós-RLS

- **CONFIRMADO:** as 37 policies administrativas aplicadas no DEV continuam presentes.
- **PENDENTE:** as três policies `nexus_private_evidence_*` ainda usam a expressão de extensão com barra duplicada. O script existente aponta para o projeto antigo `qidstqsbxwkbkwowhpab`; não foi executado no projeto atual `qwvbvqlzcyfkuszxrlgv` sem uma autorização específica para esse destino.
- **ADVISORS:** permanecem 2 tabelas privadas sem policies, 5 funções `SECURITY DEFINER` executáveis por `authenticated`, proteção contra senhas vazadas desativada, 12 índices sem uso e 2 pares de policies permissivas. Nenhuma dessas alterações foi executada.
## Ciclo autônomo — 2026-10-18: preparação da correção de Storage DEV

- **PREPARADO:** criada `docs/proposed-migrations/FIX_PRIVATE_STORAGE_POLICY_REGEX_QWVB.sql`, já apontando para `qwvbvqlzcyfkuszxrlgv` e corrigindo somente as três policies privadas de evidências.
- **TESTES:** `npm test` 271/271, `npm run lint` e `npm run build` aprovados.
- **PENDÊNCIA:** a migration não foi executada; requer aprovação específica para o projeto DEV atual, conforme a regra de SQL estrutural/RLS.
## Ciclo autônomo — 2026-10-18: revisão da PR

- **REVISADO:** PR #1 continua aberta, DRAFT, mergeable e sem merge; a descrição foi atualizada para refletir 271 testes e as policies DEV aplicadas.
- **VALIDAÇÃO:** `npm test` 271/271, `npm run lint` e `npm run build` aprovados nesta rodada.
## Ciclo autônomo — 2026-10-18: preview pós-revisão

- **VERCEL:** deployment `dpl_ADrUcM7Gis3iJYWRwa48UhLopLco` está `READY` para o commit `5db1aca` na branch `fix/persist-rbac-permissions`.
- **GITHUB:** o commit documental não gerou workflow associado; a validação equivalente permanece registrada nos commits de código anteriores.
## Ciclo autônomo — 2026-10-18: auditoria das variáveis Vercel

- **CONFIRMADO:** o deployment Preview READY usa as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` apontadas ao DEV.
- **PENDÊNCIA DE PRODUÇÃO:** o alvo Production possui variáveis `SUPABASE_*`/`NEXT_PUBLIC_*`, mas não a dupla `VITE_*` usada pelo build Vite. Isso explica o erro de conexão no domínio público.
- **ESCOPO:** nenhuma variável de Production foi criada, removida ou alterada; a correção exige autorização explícita para Production, que permanece fora deste ciclo.
## Ciclo autônomo — 2026-10-18: reconciliação de migrations

- **CORRIGIDO:** versionadas no repositório as três migrations que já constavam aplicadas no DEV, mas estavam ausentes localmente: `add_atomic_material_distribution`, `add_organizations_update_policy` e `add_operational_admin_write_policies`.
- **RESULTADO:** o diretório local agora contém 16 migrations, alinhado à contagem do DEV. A migration lógica `nexus_bootstrap_schema` ainda possui identificador temporal diferente no remoto e requer reconciliação formal futura, sem reexecução.
- **ESCOPO:** somente arquivos de histórico/migration no repositório; nenhum SQL foi executado nesta rodada.
## Ciclo autônomo — 2026-10-18: pós-push de migrations

- **GITHUB:** o commit `a053e22` não possui workflow associado nesta consulta.
- **VERCEL:** não houve deployment para o commit, pois ele contém apenas migrations/documentação; o último preview funcional continua READY.
- **ESCOPO:** nenhuma alteração remota adicional foi necessária.
## Ciclo autônomo — 2026-10-18: validação externa do branch

- **GITHUB:** PR #1 permanece aberta, DRAFT e mergeable; status combinado do head `34b722b` retornou check Vercel `success`.
- **VERCEL:** deployment `dpl_XVLuW4HLTWKERRzf7xgHbvAW4k5c` está `READY` para o head atual.
## Ciclo autônomo — 2026-10-18: contrato de configuração Vite

- **CONFIRMADO:** o frontend lê exclusivamente `import.meta.env.VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`; não há fallback incorreto para `SUPABASE_*` ou `NEXT_PUBLIC_*`.
- **CONCLUSÃO:** o erro do domínio público é de configuração do ambiente Production, não de código do cliente.
## Ciclo autônomo — 2026-10-18: reconciliação confirmada

- **CONFIRMADO:** DEV Supabase lista 16 migrations e o repositório local contém 16 arquivos.
- **PENDÊNCIA RESIDUAL:** o identificador temporal remoto de `nexus_bootstrap_schema` difere do prefixo local, mas o conteúdo lógico já está versionado; não houve reexecução nem reset.
## Ciclo autônomo — 2026-10-18: atualização final da PR

- **REVISADO:** descrição da PR #1 atualizada com a paridade de 16 migrations e o estado atual do DEV.
- **STATUS:** PR permanece DRAFT, mergeable e sem merge; check Vercel do head anterior permaneceu `success`.
## Ciclo autônomo — 2026-10-18: Code Review/CI do head atual

- **APROVADO:** Code Review reportou Typecheck/build, Edge Functions, GitGuardian e Vercel Preview com `success` no head `714646c`.
- **SEGURANÇA:** GitGuardian escaneou 250 commits sem detectar segredos.
- **PENDÊNCIA:** check Supabase Preview foi `skipped` porque a branch não está associada a um Supabase Branch; o DEV principal continua sendo validado separadamente.
## Ciclo autônomo — 2026-10-18: rechecagem do head

- **APROVADO:** no head `26b79b2`, Vercel Preview Comments, GitGuardian, Edge Functions, typecheck/build e Vercel concluíram com `success`.
- **SEGURANÇA:** GitGuardian manteve 250 commits sem segredos detectados.
- **PENDÊNCIA CONTROLADA:** Supabase Preview segue `skipped` por ausência de branch Supabase associada; isso não altera o DEV principal.
## Ciclo autônomo — 2026-10-18: logs DEV

- **READ-ONLY:** stream do DEV enumerou `pgbouncer_logs` (11.097), `postgrest_logs` (168), `edge_logs` (158), `postgres_logs` (98), `auth_logs` (80), `storage_logs` (22), `auth_audit_logs` (17) e `realtime_logs` (13) registros na janela padrão.
- **LIMITAÇÃO:** o backend não expôs o campo `level` e uma consulta ampla retornou erro transitório; não há classificação confiável de erros nesta rodada.
- **DECISÃO:** nenhuma alteração foi baseada apenas nessas contagens.
## Ciclo autônomo — 2026-10-18: saúde do DEV

- **APROVADO:** Supabase DEV `qwvbvqlzcyfkuszxrlgv` permanece `ACTIVE_HEALTHY`, PostgreSQL 17.11, região `us-west-2`.
- **ESCOPO:** verificação somente leitura; nenhum dado, schema ou configuração foi alterado nesta rodada.
## Ciclo autônomo — 2026-10-18: instrução operacional Vercel

- **MELHORADO:** criada `docs/VERCEL_PRODUCTION_ENV.md` com os nomes exatos das variáveis Vite exigidas e o procedimento de redeploy sem cache.
- **SEGURANÇA:** nenhuma chave foi gravada no arquivo ou no Git; nenhuma variável Production foi alterada.
## Ciclo autônomo — 2026-10-18: regressão de configuração Vite

- **MELHORADO:** adicionada regressão que impede trocar o cliente Supabase Vite para nomes de variáveis não suportados.
- **TESTES:** `npm test` 272/272, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** somente teste/contrato; nenhum ambiente remoto alterado.
## Ciclo autônomo — 2026-10-18: guarda de migration Storage

- **MELHORADO:** adicionada regressão que impede executar acidentalmente a migration de Storage no projeto antigo `qidstqsbxwkbkwowhpab`; exige o DEV atual `qwvbvqlzcyfkuszxrlgv` e exatamente três policies.
- **TESTES:** `npm test` 273/273, `npm run lint` e `npm run build` aprovados.
- **ESCOPO:** somente teste/contrato; migration não executada.

## Ciclo autônomo — 2026-10-18: revalidação externa

- **SUPABASE DEV:** `qwvbvqlzcyfkuszxrlgv` permanece `ACTIVE_HEALTHY`, com 16 migrations.
- **VERCEL:** deployment mais recente está `READY`; Production lista as duas variáveis `VITE_SUPABASE_*` necessárias ao build Vite.
- **LOGS:** consulta read-only das últimas 24h enumerou os streams; consulta detalhada falhou no backend e não gerou evidência de erro aplicável.
- **PENDÊNCIAS:** advisors continuam apontando 2 tabelas privadas sem policies, 5 funções `SECURITY DEFINER` executáveis por usuários autenticados e proteção contra senhas vazadas desativada. Nenhuma alteração estrutural foi executada.
- **CI/PR:** head `7cf2614c` passou Vercel, typecheck/build, Edge Functions e GitGuardian; Supabase Preview ficou `skipped` por ausência de branch Supabase associada. PR #1 continua DRAFT, sem merge.

## Ciclo autônomo — 2026-10-18: observabilidade de auditoria

- **CORRIGIDO:** `auditService.log` agora registra também erros retornados pelo PostgREST (`error` não lançado), que antes eram ignorados silenciosamente.
- **TESTE:** adicionada regressão `tests/audit-log-error.test.mjs`; suíte completa `274/274`, lint e build aprovados.
- **ESCOPO:** somente frontend/teste; nenhum dado, schema, Auth, produção ou permissão remota alterado.
- **CI/PR:** head `837385ba` passou typecheck/build, Edge Functions e GitGuardian; Supabase Preview `skipped`. Vercel retornou apenas rate limit de deployment (`retry in 24 hours`), sem falha de código.

## Ciclo autônomo — 2026-10-18: revalidação do deployment

- **VERCEL:** o deployment mais recente `dpl_HaKgduYgTLiiwP8qHXPiDoFvXypp` está `READY`; o domínio público responde HTTP 200.
- **CONFIGURAÇÃO:** o bundle servido contém o identificador do Supabase DEV `qwvbvqlzcyfkuszxrlgv`; não há evidência do erro anterior de configuração no artefato publicado.
- **ESCOPO:** somente leitura externa; nenhum deploy manual, produção, Auth ou banco foi alterado.
- **BROWSER TESTING — BLOCKED:** o navegador recusou a autorização de egress para abrir o domínio; não houve tentativa de contorno. O HTML/bundle já foi validado por leitura HTTP read-only.
- **PR:** no head `feeaf62c`, typecheck/build, Edge Functions e GitGuardian estão `success`; Supabase Preview `skipped`. O check Vercel do commit ainda reporta rate limit, embora o deployment mais recente separado esteja READY.
- **PR #1:** descrição sincronizada com o estado atual (274 testes, correção de `auditService.log`, deployment READY e pendências estruturais); PR continua DRAFT, aberta e sem merge.

## Ciclo autônomo — 2026-10-19: Storage privado no DEV

- **APLICADO:** executada no Supabase DEV `qwvbvqlzcyfkuszxrlgv` a migration `20261018235446_fix_private_storage_policy_regex_qwvb`, com preflight do bucket privado e exatamente três policies.
- **VERIFICADO:** bucket `nexus-evidence-private` permanece privado; SELECT/INSERT/DELETE usam caminho tenant-scoped e extensões `jpg|png|webp`.
- **ADVISORS:** o achado específico de Storage não reaparece; permanecem somente os avisos já conhecidos de tabelas privadas, funções `SECURITY DEFINER` e leaked-password protection.
- **TESTES:** `npm test` 274/274, lint e build aprovados; migration versionada no repositório.

## Ciclo autônomo — 2026-10-19: revisão externa do head publicado

- **APROVADO:** no head `2c7d0a8`, Vercel, typecheck/build, Edge Functions e GitGuardian concluíram com `success`.
- **PENDÊNCIA CONTROLADA:** Supabase Preview ficou `skipped` porque a branch não está associada a um Supabase Branch; o DEV principal já foi verificado separadamente.
- **ESCOPO:** somente leitura de checks; nenhum deploy, merge, produção ou banco foi alterado.

## Ciclo autônomo — 2026-10-19: advisories pós-migration

- **CONFIRMADO (read-only):** o Storage não voltou a gerar alerta; permanecem 2 tabelas privadas sem policies, 5 funções `SECURITY DEFINER` executáveis por `authenticated` e proteção contra senhas vazadas desativada.
- **DECISÃO:** não alterei funções privilegiadas, RLS privado nem configuração do Auth; esses itens continuam em preparação/revisão conforme autorização registrada.

## Ciclo autônomo — 2026-10-19: reconciliação da RPC de metas

- **CONFIRMADO (read-only):** `public.nexus_increment_goal(uuid, integer)` existe no DEV com `SECURITY DEFINER`, `search_path` vazio e ACL sem `PUBLIC`/`anon`.
- **CORRIGIDO NO REPOSITÓRIO:** o SQL dessa RPC foi versionado em `supabase/migrations/20261019000000_add_atomic_goal_increment.sql`; não foi executado novamente no banco.
- **TESTES:** suíte `275/275`, lint, build e diff-check aprovados.

## Ciclo autônomo — 2026-10-19: cadastro sem sessão parcial

- **CORRIGIDO:** falhas de provisionamento após `signUp` agora encerram a sessão Auth criada e limpam tenant, perfil e permissões antes de retornar erro.
- **TESTE:** regressão adicionada; suíte `276/276`, lint, build e diff-check aprovados.

- **CI CONFIRMADO:** o head `afe5aa5` concluiu typecheck/build, Edge Functions e GitGuardian com `success`; Supabase Preview permaneceu `skipped` sem branch associada. Vercel segue apenas com rate limit temporário.

- **AUDITORIA DE SERVIÇOS:** os caminhos de criação/atualização revisados usam confirmação de linha retornada; nenhum novo retorno falso de sucesso foi encontrado.

- **DEPENDÊNCIAS:** `npm audit --omit=dev --audit-level=moderate` encontrou 0 vulnerabilidades de produção.

- **MIGRATIONS:** DEV remoto permanece com 17 registros; checkout contém 18 arquivos porque `20261019000000_add_atomic_goal_increment.sql` está versionado como reconciliação pendente, sem execução remota. A função equivalente já existe e foi verificada read-only.

- **LOGS:** auditoria estática não encontrou senha, token, segredo ou chave sendo enviados a `console.*`; o único e-mail logado está mascarado.

- **CONTRATO SQL READ-ONLY:** `supabase/tests/nexus_security_contract.sql` executado no DEV `qwvbvqlzcyfkuszxrlgv` sem exceção; RLS, grants e policies cobertos pelo contrato permaneceram válidos.

- **INTEGRADO:** correção da recuperação de senha passou a direcionar para `/redefinir-senha` na origem atual; merge preservou a correção de sessão parcial. Suíte `277/277`, lint e build aprovados.

- **CI/VERCEL RECUPERADOS:** no head `de9d108`, Vercel, comentários de preview, GitGuardian, typecheck/build e Edge Functions concluíram com `success`. Supabase Preview continua `skipped` sem branch associada.

- **CI DO HEAD `815ba0f`:** typecheck/build, Edge Functions e GitGuardian passaram; o check Vercel reportou apenas rate limit temporário de deployment (`retry in 24 hours`). Nenhum retry ou deploy manual foi feito.

## Ciclo autônomo — 2026-10-19: destino explícito da recuperação de senha

- **TAREFA ÚNICA CONCLUÍDA:** corrigir o destino solicitado ao Auth na recuperação de senha. Checkout inicialmente limpo, branch `fix/persist-rbac-permissions`; nenhuma alteração humana sobrescrita.
- **DIAGNÓSTICO:** `resetPasswordForEmail` recebia somente o e-mail, ficando dependente do Site URL configurado no servidor em vez da rota existente `/redefinir-senha`. Isso podia levar o usuário à página inicial ou a outra origem após abrir o link.
- **CORRIGIDO:** `src/contexts/AuthContext.tsx` envia `redirectTo` com a origem atual e `/redefinir-senha`. `tests/auth-profile-loading.test.mjs` executa o método real do contexto com a fronteira Auth mockada, verificando destino e normalização do e-mail sintético.
- **REPROVADO (RED observado):** `node tests/auth-profile-loading.test.mjs`: 25 aprovados, 1 falho; a chamada recebida não continha `redirectTo`. As tentativas com `node --test` também falharam, mas exibiram apenas o resultado agregado do arquivo neste executor.
- **APROVADO (GREEN observado):** `node tests/auth-profile-loading.test.mjs`: 26/26; `npm test`: 37 arquivos aprovados, zero falhas no resultado agregado do executor; `npm run lint`; `npm run build`; `git diff --check`.
- **NÃO VERIFICADO:** entrega de e-mail, allowlist de URLs no Supabase e navegação de recuperação em navegador real. O teste local não comprova esses contratos externos.
- **PRÓXIMA AÇÃO:** validar o fluxo completo em DEV com conta sintética e confirmar que a allowlist aceita a URL de recuperação da origem de teste. Sem essa evidência, não declarar recuperação E2E homologada.
- **ESCOPO:** nenhum acesso remoto, SQL, migration aplicada, deploy, merge, workflow, segredo ou arquivo de ambiente alterado. Os arquivos ESCOPO.md, BACKLOG.md, ESTADO.md, TESTES.md e AUDITORIA.md não existem na raiz; evidências preservadas neste registro operacional existente.

## Ciclo autônomo — 2026-10-19: validação HTTP do preview público

- **APROVADO:** leitura HTTP de `https://teste-nexus-teste.vercel.app/cadastro` retornou `200 OK` no deployment público, confirmando que a rota está sendo servida.
- **ESCOPO:** validação somente leitura; não houve automação de navegador, alteração de variáveis, credenciais, banco, produção ou histórico Git.

## Ciclo autônomo — 2026-10-19: checks do head `a9f4ade`

- **APROVADO:** Code Review confirmou Vercel, comentários de preview, Edge Functions, typecheck/build e GitGuardian (`success`) no head atual.
- **NÃO APLICÁVEL:** Supabase Preview ficou `skipped` porque a branch não está associada a uma Supabase Branch; isso não altera o DEV autorizado.

## Ciclo autônomo — 2026-10-19: revalidação das variáveis e rota pública

- **CONFIRMADO (somente leitura):** o projeto Vercel `nexusteste` agora lista `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` também no alvo Production, com comentários apontando ao DEV autorizado.
- **CONFIRMADO:** a rota pública `/cadastro` retornou `200 OK` no domínio `teste-nexus-teste.vercel.app`; não foram lidos valores descriptografados.
- **ESCOPO:** nenhuma variável foi criada, alterada ou removida pelo agente; não houve alteração no banco ou em produção.

## Ciclo autônomo — 2026-10-19: pré-condições do E2E multitenant

- **CONFIRMADO (read-only):** o DEV contém duas contas Auth confirmadas e dois perfis administrativos em organizações distintas (`92db2278-c602-4048-afa2-14de5bf05d6c` e `3dd67023-5786-443c-a55f-0597c19e985d`).
- **NÃO EXECUTADO:** o smoke E2E não foi iniciado porque as sete variáveis `NEXUS_E2E_*` não estão configuradas neste ambiente. Nenhuma senha foi lida, exibida ou armazenada.
- **ESCOPO:** apenas consultas de leitura; nenhum dado, Auth, policy ou schema foi alterado.

## Ciclo autônomo — 2026-10-19: preview do head atual

- **APROVADO:** Vercel criou deployment `dpl_95LdbFEY3hLXXb2hV3VTLqe1FEZo` em estado `READY` para o commit `dd68138` da branch de desenvolvimento.
- **ESCOPO:** somente preview; sem promoção para produção, merge ou alteração de variáveis.

## Ciclo autônomo — 2026-10-19: revisão do head `ac8091f`

- **APROVADO:** PR checks confirmaram Vercel, preview comments, typecheck/build, Edge Functions e GitGuardian como `success`.
- **NÃO APLICÁVEL:** Supabase Preview permaneceu `skipped` por ausência de Supabase Branch associada.

## Ciclo autônomo — 2026-10-19: validação local do marco

- **APROVADO:** `npm test` passou com 277/277 testes; `npm run lint`, `npm run build` e `git diff --check` também passaram.
- **OBSERVAÇÃO:** os testes locais exibem apenas o aviso esperado quando as variáveis Vite não existem no ambiente do executor; o preview Vercel possui essas variáveis configuradas.

## Ciclo autônomo — 2026-10-19: inventário de logs DEV

- **READ-ONLY:** a janela de 24 horas expôs fontes de logs saudáveis: pgbouncer (11.625), edge (187), postgREST (175), postgres (99), auth (40), storage (21), auth audit (18) e realtime (10).
- **LIMITAÇÃO:** a consulta agregada por nível não pôde ser concluída porque `level` não existe no schema exposto; uma consulta de amostra também retornou erro transitório do backend. Nenhuma alteração foi feita.

## Ciclo autônomo — 2026-10-19: limite externo de deployment

- **APROVADO:** Edge Functions, typecheck/build e GitGuardian passaram no head `990d47c`.
- **BLOQUEADO EXTERNO:** o status Vercel deste commit retornou `failure` por rate limit, solicitando nova tentativa em 24 horas. Não houve retry, deploy manual ou alteração de produção.

## Ciclo autônomo — 2026-10-19: foco de modal

- **CORRIGIDO:** `Modal.tsx` agora recupera o foco para o primeiro/último controle quando uma tecla `Tab` é recebida com foco fora do diálogo.
- **TESTE:** regressão adicionada em `tests/modal-accessibility.test.mjs`; teste específico e suíte completa passaram (277/277), além de lint, build e diff-check.
- **COMMIT:** `516e674`, enviado para `fix/persist-rbac-permissions`; sem alteração de banco ou produção.

## Ciclo autônomo — 2026-10-19: foco de Drawer

- **CORRIGIDO:** `Drawer.tsx` recebeu a mesma recuperação de foco fora do diálogo aplicada ao Modal.
- **TESTE:** contrato de acessibilidade atualizado; `npm test` passou 277/277, com lint, build e diff-check aprovados.
- **COMMIT:** `dcb60f1`, enviado para a branch de desenvolvimento; sem alteração de banco ou produção.

## Ciclo autônomo — 2026-10-19: checks do Drawer

- **APROVADO:** no head `7c0ab8d`, typecheck/build, Edge Functions e GitGuardian passaram; o job de build inicialmente em andamento também concluiu `success`.
- **BLOQUEADO EXTERNO:** Vercel continua rate-limited por 24 horas; nenhum retry ou promoção foi realizado.

## Ciclo autônomo — 2026-10-19: performance DEV

- **READ-ONLY:** o advisor reportou 11 índices sem uso observado e 2 pares de policies permissivas (`profiles` UPDATE e `user_module_permissions` SELECT).
- **DECISÃO:** não remover índices nem consolidar policies automaticamente; falta evidência de carga e qualquer ajuste seria SQL estrutural com risco de isolamento/performance. Itens permanecem para revisão específica.

## Ciclo autônomo — 2026-10-19: reconciliação de migrations

- **CONFIRMADO:** DEV lista 17 migrations aplicadas; o checkout contém 18 arquivos.
- **DIVERGÊNCIA CONTROLADA:** `20261019000000_add_atomic_goal_increment.sql` permanece apenas como reconciliação local da RPC já existente, sem reexecução remota.

## Ciclo autônomo — 2026-10-19: acessibilidade na recuperação de senha

- **CORRIGIDO:** os controles visuais de retorno ao início em `ForgotPasswordPage.tsx` e `ResetPasswordPage.tsx` deixaram de ser `div` clicáveis e passaram a ser botões semânticos, com nome acessível e foco visível.
- **TESTE:** novo contrato de acessibilidade; `npm test` passou 279/279, com lint, build e diff-check aprovados.
- **COMMIT:** `f73b463`, enviado para `fix/persist-rbac-permissions`; sem alteração de banco ou produção.

## Ciclo autônomo — 2026-10-19: checks da acessibilidade de senha

- **APROVADO:** no head `0a49bc7`, Edge Functions, typecheck/build e GitGuardian concluíram `success`.
- **NÃO APLICÁVEL:** Supabase Preview ficou `skipped` por ausência de branch Supabase associada.
- **BLOQUEADO EXTERNO:** Vercel continua rate-limited; não houve retry nem promoção.

## Ciclo autônomo — 2026-10-19: acessibilidade de login e cadastro

- **CORRIGIDO:** os logotipos clicáveis de `LoginPage.tsx` e `RegisterPage.tsx` passaram de `div` para botões semânticos, com nome acessível e foco visível.
- **TESTE:** contrato público atualizado; `npm test` passou 281/281, com lint, build e diff-check aprovados.
- **PENDÊNCIA EXTERNA:** Vercel permanece temporariamente rate-limited; nenhuma promoção ou alteração remota foi feita.

## Ciclo autônomo — 2026-10-19: revisão externa do head `084440e`

- **APROVADO:** Typecheck/build de produção, Edge Functions e GitGuardian concluíram com sucesso; nenhum segredo foi detectado.
- **NÃO APLICÁVEL:** Supabase Preview foi ignorado porque a branch não está associada a uma branch Supabase.
- **PENDÊNCIA EXTERNA:** status Vercel continua `failure` por limite temporário de deploy; não houve novo deploy nem alteração de produção.

## Ciclo autônomo — 2026-10-19: auditoria final de ações destrutivas

- **CORRIGIDO:** exclusões de demandas de Inteligência e itens de Materiais passaram a expor `aria-label="Excluir"` nos botões somente de ícone.
- **TESTE:** `npm test` passou 290/290; lint, build e `git diff --check` aprovados.
- **PENDÊNCIA EXTERNA:** Vercel segue rate-limited; nenhuma promoção ou alteração remota foi feita.

## Ciclo autônomo — 2026-10-19: prevenção de submissão acidental

- **CORRIGIDO:** botões nativos com ações de tabela e navegação receberam `type="button"`, evitando submissão involuntária de formulários.
- **TESTE:** `npm test` passou 290/290; lint, build e `git diff --check` aprovados.
- **PENDÊNCIA EXTERNA:** Vercel segue rate-limited; nenhuma promoção ou alteração remota foi feita.

## Ciclo autônomo — 2026-10-19: revisão CI do head `3d866d7`

- **APROVADO:** Typecheck/build de produção, Edge Functions e GitGuardian concluíram com sucesso; nenhum segredo foi detectado.
- **NÃO APLICÁVEL:** Supabase Preview foi ignorado porque a branch não está associada a uma branch Supabase.
- **PENDÊNCIA EXTERNA:** Vercel permanece `failure` por limite temporário de deploy; nenhum deploy foi forçado.

## Ciclo autônomo — 2026-10-19: auditoria de navegação externa

- **APROVADO:** aberturas externas de WhatsApp usam URL fixa, `encodeURIComponent` e `noopener,noreferrer`; não foram encontrados redirects controlados por entrada nem `target="_blank"` desprotegido.
- **CORRIGIDO:** botões nativos restantes sem `type` receberam `type="button"`.
- **TESTE:** `npm test` passou 290/290; lint, build e `git diff --check` aprovados.

## Ciclo autônomo — 2026-10-19: contrato contra regressão de botões

- **MELHORIA:** `tests/button-contract.test.mjs` agora percorre os componentes TSX e falha se um botão nativo não declarar `type` explicitamente.
- **TESTE:** `npm test` passou 291/291; lint, build e `git diff --check` aprovados.

## Ciclo autônomo — 2026-10-19: nome acessível da busca

- **CORRIGIDO:** o `SearchInput` compartilhado agora expõe `aria-label` usando o placeholder ou o fallback “Buscar”.
- **MELHORIA:** incluído contrato de regressão para preservar esse nome acessível.
- **TESTE:** `npm test` passou 292/292; lint, build e `git diff --check` aprovados.

## Ciclo autônomo — 2026-10-19: revisão CI do head `e2c258c`

- **APROVADO:** typecheck/build de produção, Edge Functions e GitGuardian concluíram com sucesso; nenhum segredo foi detectado.
- **NÃO APLICÁVEL:** Supabase Preview permanece `skipped` sem branch Supabase associada.
- **PENDÊNCIA EXTERNA:** Vercel reportou novamente limite temporário de deploy; nenhum deploy foi forçado.

## Ciclo autônomo — 2026-10-19: auditoria de campos e imagens

- **APROVADO:** não foram encontrados `textarea`, `select` ou `<img>` nativos sem identificação/`alt` nas fontes TSX.
- **RESULTADO:** nenhuma alteração adicional necessária nesta área; produção e Supabase permanecem inalterados.

## Ciclo autônomo — 2026-10-19: IDs únicos no Input compartilhado

- **CORRIGIDO:** `Input.tsx` deixou de derivar IDs apenas do texto do label; agora usa `useId`, evitando IDs duplicados em campos repetidos.
- **MELHORIA:** contrato de regressão adicionado para garantir associações únicas entre label e campo.
- **TESTE:** `npm test` passou 293/293; lint, build e `git diff --check` aprovados.

## Ciclo autônomo — 2026-10-19: IDs únicos no Select compartilhado

- **CORRIGIDO:** `Select.tsx` agora usa `useId` para evitar colisões de IDs quando labels se repetem.
- **MELHORIA:** contrato de regressão adicionado para preservar a associação label/select.
- **TESTE:** `npm test` passou 294/294; lint, build e `git diff --check` aprovados.

## Ciclo autônomo — 2026-10-19: associação de mensagens de validação

- **CORRIGIDO:** `Input` e `Select` agora expõem `aria-invalid` e associam mensagens de erro/ajuda por `aria-describedby`.
- **MELHORIA:** contrato de regressão garante a ligação entre controle e mensagem.
- **TESTE:** `npm test` passou 295/295; lint, build e `git diff --check` aprovados.

## Ciclo autônomo — 2026-10-19: autocomplete de autenticação

- **MELHORIA:** login, cadastro, recuperação e redefinição de senha agora declaram `autocomplete` apropriado (`username`, `email`, `current-password` e `new-password`).
- **TESTE:** contrato de autenticação adicionado; `npm test` passou 296/296, lint, build e diff-check aprovados.

## Ciclo autônomo — 2026-10-19: autocomplete da troca de senha

- **MELHORIA:** o formulário autenticado de alteração de senha agora marca ambos os campos como `new-password`.
- **TESTE:** contrato atualizado; `npm test` passou 297/297, lint, build e `git diff --check` aprovados.

## Ciclo autônomo — 2026-10-19: revisão CI do head `e98ba61`

- **APROVADO:** typecheck/build, Edge Functions e GitGuardian concluíram com sucesso; nenhum segredo foi detectado.
- **NÃO APLICÁVEL:** Supabase Preview `skipped` sem branch associada.
- **PENDÊNCIA EXTERNA:** Vercel reportou limite temporário de deploy; nenhum deploy foi forçado.

## Ciclo autônomo — 2026-10-19: revisão CI do head `d086e3b`

- **APROVADO:** typecheck/build, Edge Functions e GitGuardian concluíram com sucesso; nenhum segredo foi detectado.
- **NÃO APLICÁVEL:** Supabase Preview `skipped` sem branch associada.
- **PENDÊNCIA EXTERNA:** Vercel segue com limite temporário de deploy; nenhum deploy foi forçado.

## Ciclo autônomo — 2026-10-19: revisão CI do head `89ef48c`

- **APROVADO:** Vercel Preview concluído sem feedback pendente; typecheck/build, Edge Functions e GitGuardian passaram.
- **NÃO APLICÁVEL:** Supabase Preview `skipped` sem branch associada.
- **RESULTADO:** produção permanece inalterada; preview disponível para validação visual.

## Ciclo autônomo — 2026-10-19: verificação do head `89f8617`

- **APROVADO:** typecheck/build, Edge Functions e GitGuardian concluíram com sucesso; nenhum segredo foi detectado.
- **NÃO APLICÁVEL:** Supabase Preview `skipped` sem branch associada.
- **PENDÊNCIA EXTERNA:** o commit documental voltou a receber limite temporário da Vercel; o preview anterior da correção segue aprovado.

## Ciclo autônomo — 2026-10-19: revisão CI do head `9dc2b07`

- **APROVADO:** typecheck/build e Edge Functions concluíram com sucesso; GitGuardian não encontrou segredos.
- **NÃO APLICÁVEL:** Supabase Preview `skipped` sem branch associada.
- **PENDÊNCIA EXTERNA:** Vercel reportou limite temporário de deploy para este commit; produção permanece inalterada.

## Ciclo autônomo — 2026-10-19: revisão CI do head `ad719b2`

- **APROVADO:** typecheck/build, Edge Functions e GitGuardian concluíram com sucesso; nenhum segredo foi detectado.
- **NÃO APLICÁVEL:** Supabase Preview `skipped` sem branch associada.
- **PENDÊNCIA EXTERNA:** Vercel segue com limite temporário de deploy; produção permanece inalterada.

## Ciclo autônomo — 2026-10-19: auditoria de chamadas de rede

- **APROVADO:** não há `fetch`, Axios ou `XMLHttpRequest` direto no frontend/scripts; o acesso remoto permanece centralizado no cliente Supabase e nos serviços existentes.
- **RESULTADO:** nenhuma alteração adicional necessária; não houve mudança em produção ou Supabase.

## Ciclo autônomo — 2026-10-19: revisão CI do head `c283b94`

- **APROVADO:** typecheck/build, Edge Functions e GitGuardian concluíram com sucesso; nenhum segredo foi detectado.
- **NÃO APLICÁVEL:** Supabase Preview `skipped` sem branch associada.
- **PENDÊNCIA EXTERNA:** Vercel segue com limite temporário de deploy; produção permanece inalterada.

## Ciclo autônomo — 2026-10-19: auditoria de IDs estáticos

- **APROVADO:** os únicos IDs HTML estáticos encontrados (`login-password` e `terms`) são únicos; demais controles usam IDs fornecidos ou gerados por `useId`.
- **RESULTADO:** nenhuma alteração adicional necessária; não houve mudança em produção ou Supabase.

## Ciclo autônomo — 2026-10-19: revisão CI do head `d4c9905`

- **APROVADO:** typecheck/build, Edge Functions e GitGuardian passaram; nenhum segredo foi detectado.
- **NÃO APLICÁVEL:** Supabase Preview `skipped` sem branch associada.
- **PENDÊNCIA EXTERNA:** Vercel segue com limite temporário de deploy; nenhum deploy foi forçado.

## Ciclo autônomo — 2026-10-19: revisão externa do head `c45e6a1`

- **APROVADO:** Vercel Preview concluído com sucesso e sem feedback pendente; typecheck/build, Edge Functions e GitGuardian também passaram.
- **NÃO APLICÁVEL:** Supabase Preview foi ignorado porque a branch não está associada a uma branch Supabase.
- **RESULTADO:** o bloqueio temporário da Vercel foi resolvido para este deployment; produção permanece inalterada.

## Ciclo autônomo — 2026-10-19: verificação do head `b4636d2`

- **APROVADO:** typecheck/build de produção, Edge Functions e GitGuardian concluíram com sucesso; nenhum segredo foi detectado.
- **NÃO APLICÁVEL:** Supabase Preview permanece `skipped` sem branch Supabase associada.
- **PENDÊNCIA EXTERNA:** este novo commit documental voltou a receber `Deployment rate limited — retry in 24 hours`; o preview anterior `c45e6a1` continua aprovado.

## Ciclo autônomo — 2026-10-19: revisão CI do head `3cc0b20`

- **APROVADO:** Typecheck/build de produção, Edge Functions e GitGuardian concluíram com sucesso; nenhum segredo foi detectado.
- **NÃO APLICÁVEL:** Supabase Preview foi ignorado porque a branch não está associada a uma branch Supabase.
- **PENDÊNCIA EXTERNA:** Vercel permanece `failure` por limite temporário de deploy; nenhum deploy foi forçado.

## Ciclo autônomo — 2026-10-19: nomes acessíveis em ações de ícone

- **CORRIGIDO:** ações de editar, excluir, visualizar, convite, permissões e remoção de arquivo agora expõem `aria-label` explícito, mantendo os `title` existentes.
- **TESTE:** `npm test` passou 290/290; `npm run lint`, `npm run build` e `git diff --check` aprovados.
- **PENDÊNCIA EXTERNA:** Vercel permanece temporariamente rate-limited; nenhuma promoção ou alteração remota foi feita.

## Ciclo autônomo — 2026-10-19: acessibilidade da navegação autenticada

- **CORRIGIDO:** marca e perfil da `Sidebar.tsx` passaram de `div` clicável para botões semânticos, com nomes acessíveis e foco visível.
- **TESTE:** novo contrato de navegação; `npm test` passou 284/284, com lint, build e diff-check aprovados.
- **PENDÊNCIA EXTERNA:** Vercel permanece temporariamente rate-limited; nenhuma promoção ou alteração remota foi feita.

## Ciclo autônomo — 2026-10-19: revisão externa do head atual

- **APROVADO:** no head `ca6d8cf`, Vercel, build/typecheck, Edge Functions e GitGuardian concluíram com sucesso; não foram encontrados segredos.
- **NÃO APLICÁVEL:** Supabase Preview ficou `skipped` porque a branch não está associada a uma branch Supabase; nenhuma associação foi criada.

## Ciclo autônomo — 2026-10-19: auditoria estática de URLs e injeção

- **APROVADO:** não foram encontrados usos de `dangerouslySetInnerHTML`, `innerHTML`, `eval` ou redirecionamentos diretos; as três aberturas de WhatsApp usam domínio fixo, `encodeURIComponent` e `noopener,noreferrer`.
- **AÇÃO:** nenhuma alteração de código necessária; dependências de produção permanecem sem vulnerabilidades moderadas ou superiores.

## Ciclo autônomo — 2026-10-19: contrato de botões

- **CORRIGIDO:** `Button` agora assume `type="button"` por padrão; `SearchInput`, toast, modal, drawer e menu móvel também declaram o tipo explicitamente. Formulários que precisam enviar continuam usando `type="submit"` explícito.
- **TESTE:** contrato novo e suíte completa passaram 285/285, com lint, build e diff-check aprovados.

## Ciclo autônomo — 2026-10-19: revisão externa do contrato de botões

- **APROVADO:** no head `c778a92`, build/typecheck, Edge Functions e GitGuardian concluíram com sucesso; nenhum segredo foi detectado.
- **BLOQUEIO EXTERNO:** Vercel retornou novamente limite de deployments por 24 horas; nenhum retry ou deploy manual foi realizado.
- **NÃO APLICÁVEL:** Supabase Preview permaneceu `skipped` sem branch Supabase associada.

## Ciclo autônomo — 2026-10-19: contrato do smoke E2E

- **APROVADO:** o contrato automatizado confirma o projeto DEV atual `qwvbvqlzcyfkuszxrlgv`, exige aprovação explícita, duas contas distintas e não permite impressão de senhas, tokens ou chaves.
- **TESTE:** contrato E2E e suíte completa passaram 285/285, com lint, build e diff-check aprovados. O smoke autenticado real continua condicionado às variáveis locais de teste.

## Ciclo autônomo — 2026-10-19: auditoria de logs do frontend

- **APROVADO:** logs de autenticação registram somente hostname, nome/mensagem/status/código de erro e estados booleanos; não registram senha, token, chave ou objeto de sessão. O login mascara o e-mail antes do console.
- **AÇÃO:** nenhuma alteração necessária; manter a revisão quando novos fluxos de autenticação forem adicionados.

## Ciclo autônomo — 2026-10-19: nomes acessíveis em controles de ícone

- **CORRIGIDO:** menu móvel e limpeza do campo de busca receberam nomes acessíveis (`aria-label`).
- **TESTE:** contrato de botões atualizado; `npm test` passou 286/286, com lint, build e diff-check aprovados.

## Ciclo autônomo — 2026-10-19: fechamento de previews de imagem

- **CORRIGIDO:** os botões de fechar previews em `FieldPage`, `PresencePage` e `StickersPage` receberam nomes acessíveis.
- **TESTE:** contrato de controles atualizado; `npm test` passou 287/287, com lint, build e diff-check aprovados.

## Ciclo autônomo — 2026-10-19: revisão externa do head de previews

- **APROVADO:** no head `e6e08b7`, Vercel, comentários de preview, build/typecheck, Edge Functions e GitGuardian concluíram com sucesso; nenhum segredo foi detectado.
- **NÃO APLICÁVEL:** Supabase Preview ficou `skipped` sem branch Supabase associada.

## Ciclo autônomo — 2026-10-19: últimos controles somente com ícone

- **CORRIGIDO:** fechar toast e sair da barra lateral receberam `aria-label` e `type="button"` explícitos.
- **TESTE:** contrato de controles atualizado; `npm test` passou 288/288, com lint, build e diff-check aprovados.

## Ciclo autônomo — 2026-10-19: nomes programáticos em campos nativos

- **CORRIGIDO:** campos nativos de links, descrições, observações, orientações e atas em módulos operacionais receberam `aria-label` explícito.
- **TESTE:** contrato de formulários atualizado; `npm test` passou 289/289, com lint, build e diff-check aprovados.

## Ciclo autônomo — 2026-10-19: revisão externa dos campos nativos

- **APROVADO:** no head `82eb38a`, build/typecheck, Edge Functions e GitGuardian passaram; nenhum segredo foi detectado.
- **BLOQUEIO EXTERNO:** Vercel permanece rate-limited por 24 horas; não houve retry ou deploy manual.
- **NÃO APLICÁVEL:** Supabase Preview `skipped` sem branch associada.

## Ciclo autônomo — 2026-10-19: associação do rótulo de upload

- **CORRIGIDO:** `FileUpload` agora associa seu rótulo ao input oculto por um ID React único, evitando ambiguidades com múltiplos uploads.
- **TESTE:** contrato atualizado; `npm test` passou 290/290, com lint, build e diff-check aprovados.

## Ciclo autônomo — 2026-10-19: revisão externa do upload

- **APROVADO:** no head `e93ff16`, build/typecheck, Edge Functions e GitGuardian passaram; nenhum segredo foi detectado.
- **BLOQUEIO EXTERNO:** Vercel permanece rate-limited por 24 horas; não houve retry ou deploy manual.
- **NÃO APLICÁVEL:** Supabase Preview `skipped` sem branch associada.

## Ciclo autônomo — 2026-10-19: nova verificação de limite Vercel

- **APROVADO:** no head documental `5ea53de`, build/typecheck, Edge Functions e GitGuardian continuam aprovados; nenhum segredo foi detectado.
- **BLOQUEIO EXTERNO PERSISTENTE:** Vercel ainda retorna limite de deployments por 24 horas; nenhum retry ou deploy manual foi realizado.

## Ciclo autônomo — 2026-10-19: revisão externa dos controles finais

- **APROVADO:** build/typecheck, Edge Functions e GitGuardian passaram no head `c34cb36`; nenhum segredo foi detectado.
- **BLOQUEIO EXTERNO:** Vercel retornou limite de deployments por 24 horas; nenhum retry ou deploy manual foi feito.
- **NÃO APLICÁVEL:** Supabase Preview `skipped`, pois a branch não está associada a uma branch Supabase.

## Ciclo autônomo — 2026-10-19: acessibilidade do upload de evidências

- **CORRIGIDO:** o dropzone de `FileUpload.tsx` agora possui papel de botão, foco por teclado, ativação por Enter/Espaço e estado desabilitado anunciado.
- **TESTE:** contrato de isolamento atualizado; `npm test` passou 283/283, com lint, build e diff-check aprovados.
- **PENDÊNCIA EXTERNA:** Vercel permanece temporariamente rate-limited; nenhuma promoção ou alteração remota foi feita.

## Ciclo autônomo — 2026-10-19: acessibilidade do cabeçalho público

- **CORRIGIDO:** o logotipo navegável de `PublicLayout.tsx` passou a ser um botão semântico, com nome acessível e foco visível.
- **TESTE:** contrato público atualizado; `npm test` passou 282/282, com lint, build e diff-check aprovados.
- **PENDÊNCIA EXTERNA:** Vercel permanece temporariamente rate-limited; nenhuma promoção ou alteração remota foi feita.

## Ciclo autônomo — 2026-10-19: auditoria direcionada de logs do frontend

- **AUDITADO:** `AuthContext`, `DashboardPage` e `coreServices` registram apenas host, operação, tabela, status/código e mensagens de erro; não encontrei senha, token, chave, cookie, sessão ou payload de usuário nos logs revisados.
- **PENDÊNCIA:** `DashboardPage` e o cadastro de perfil ainda registram `details`/`hint` fornecidos pelo Supabase. Esses campos podem expor detalhes internos de diagnóstico, mas não houve evidência de credencial ou dado pessoal nesta revisão; nenhuma alteração foi aplicada sem falha comprovada.

## Ciclo autônomo — 2026-10-19: CI da auditoria de logs

- **APROVADO:** no head `19f5a83`, typecheck/build, Edge Functions e GitGuardian passaram; nenhum segredo foi detectado.
- **NÃO APLICÁVEL:** Supabase Preview `skipped`, pois a branch não está associada a uma branch Supabase.
- **BLOQUEIO EXTERNO:** Vercel continua rate-limited por 24 horas; não houve retry, deploy manual ou merge.

## Ciclo autônomo — 2026-10-19: sanitização de erros de autenticação

- **CORRIGIDO:** `AuthContext` deixou de registrar objetos brutos de falhas de perfil, permissões e provisionamento; os logs agora usam apenas nome, mensagem, código e status.
- **TESTE:** criado contrato de regressão; `npm test` passou 298/298, com lint, build e diff-check aprovados.
- **CI:** typecheck/build, Edge Functions e GitGuardian passaram no head `0b1dd1b`; nenhum segredo foi detectado. Supabase Preview foi `skipped` por ausência de branch associada.
- **PENDÊNCIA EXTERNA:** Vercel permanece rate-limited; não houve deploy manual, merge ou alteração de produção.

## Ciclo autônomo — 2026-10-19: sanitização de erros de perfil

- **CORRIGIDO:** `coreServices` deixou de registrar `details` e `hint` brutos nos erros de criação de perfil; o log agora limita-se a status, código e mensagem.
- **TESTE:** contrato de regressão adicionado; `npm test` passou 299/299, com lint, build e diff-check aprovados.
- **CI:** typecheck/build, Edge Functions e GitGuardian passaram no head `8e7f0e3`; Supabase Preview foi `skipped` por ausência de branch associada.
- **PENDÊNCIA EXTERNA:** Vercel permanece rate-limited; produção/main não foram alteradas.

## Ciclo autônomo — 2026-10-19: sanitização de erros do dashboard

- **CORRIGIDO:** `DashboardPage` deixou de registrar `details` e `hint` das consultas; os logs agora usam serviço, status, código e mensagem.
- **TESTE:** contrato de regressão adicionado; `npm test` passou 300/300, com lint, build e diff-check aprovados.
- **CI:** Vercel Preview, typecheck/build, Edge Functions, GitGuardian e feedback do preview passaram no head `76689ee`; nenhum segredo foi detectado. Supabase Preview foi `skipped` por ausência de branch associada.
- **PENDÊNCIA:** não houve merge ou alteração de produção/main.

## Ciclo autônomo — 2026-10-19: sanitização do serviço de auditoria

- **CORRIGIDO:** falhas ao gravar `audit_logs` agora são registradas apenas com código, mensagem e status; objetos brutos não são enviados ao console.
- **TESTE:** contrato atualizado; `npm test` passou 300/300, com lint, build e diff-check aprovados.
- **CI:** typecheck/build, Edge Functions e GitGuardian passaram no head `1337d12`; nenhum segredo foi detectado. Supabase Preview foi `skipped` por ausência de branch associada.
- **BLOQUEIO EXTERNO:** Vercel retornou rate limit novamente; não houve retry manual, merge ou alteração de produção.

## Ciclo autônomo — 2026-10-19: sanitização de validações de entrada

- **CORRIGIDO:** erros de UUID inválido e falhas de parsing de convite não registram mais valores fornecidos pelo usuário; somente códigos operacionais permanecem no console.
- **TESTE:** contrato de regressão adicionado; `npm test` passou 301/301, com lint, build e diff-check aprovados.
- **CI:** typecheck/build, Edge Functions e GitGuardian passaram no head `6e2bd0d`; nenhum segredo foi detectado. Supabase Preview foi `skipped` por ausência de branch associada.
- **PENDÊNCIA EXTERNA:** Vercel segue rate-limited; não houve deploy manual, merge ou alteração de produção.

## Ciclo autônomo — 2026-10-19: correção da mensagem de RLS

- **CORRIGIDO:** `SettingsPage` não afirma mais que o RLS foi validado apenas porque o frontend está configurado; a tela agora explica que a confirmação depende de políticas e testes no banco.
- **TESTE:** contrato de isolamento atualizado; `npm test` passou 301/301, com lint, build e diff-check aprovados.
- **CI:** typecheck/build, Edge Functions e GitGuardian passaram no head `487ffe8`; nenhum segredo foi detectado. Supabase Preview foi `skipped` por ausência de branch associada.
- **PENDÊNCIA EXTERNA:** Vercel permanece rate-limited; não houve merge, deploy manual ou alteração de produção.

## Ciclo autônomo — 2026-10-19: redução de CI redundante

- **MELHORIA:** removido o gatilho `push` exclusivo da branch `fix/persist-rbac-permissions`; a validação continua automática no `pull_request` para `main`, no `push` de `main` e manualmente.
- **VALIDAÇÃO:** `npm test` 301/301, lint, build e diff-check aprovados. No head `2ab2f10`, Vercel Preview, typecheck/build, Edge Functions, GitGuardian e feedback do preview passaram; Supabase Preview foi `skipped` por ausência de branch associada.
- **OBJETIVO:** evitar duas execuções para o mesmo commit e reduzir consumo de CI sem retirar cobertura do PR.

## Ciclo autônomo — 2026-10-19: perímetro documental do Supabase

- **CORRIGIDO:** oito documentos históricos que citavam o projeto antigo agora estão marcados explicitamente como não operacionais e apontam o DEV atual `qwvbvqlzcyfkuszxrlgv`.
- **VALIDAÇÃO:** busca direcionada confirmou que código, scripts E2E, migrations atuais e contratos usam o identificador autorizado; referências antigas restantes estão contextualizadas como histórico/proposta.

## Ciclo autônomo — 2026-10-19: verificação pós-redução de CI

- **APROVADO:** o head documental `08b91f1` acionou o `pull_request` normalmente; typecheck/build, Edge Functions e GitGuardian passaram, confirmando que a remoção do gatilho `push` não retirou cobertura.
- **NÃO APLICÁVEL:** Supabase Preview `skipped`, pois a branch não está associada a uma branch Supabase.
- **PENDÊNCIA EXTERNA:** Vercel retornou rate limit para este head documental; nenhum retry manual ou deploy de produção foi realizado.

## Ciclo autônomo — 2026-10-19: advisors do Supabase DEV

- **REPROVADO (somente leitura):** os advisors do projeto `qwvbvqlzcyfkuszxrlgv` identificaram RLS habilitado sem policies em `private.nexus_controller_scopes` e `private.nexus_team_memberships`.
- **REPROVADO (somente leitura):** cinco funções `SECURITY DEFINER` estão executáveis por `authenticated`: `nexus_distribute_material`, `nexus_increment_goal`, `nexus_set_controller_scope`, `nexus_set_team_scope` e `provision_new_user`.
- **REPROVADO (somente leitura):** a proteção do Supabase Auth contra senhas vazadas está desativada.
- **BLOQUEADO POR AUTORIZAÇÃO:** não apliquei SQL/RLS nem alterei a configuração de Auth. É necessário apresentar scripts específicos e obter aprovação antes de qualquer intervenção privilegiada.
- **FALHA TRANSITÓRIA:** consulta agregada de logs retornou erro de backend; nenhum retry automático foi feito.
- **CI:** o head `eae2835` passou Vercel Preview, typecheck/build, Edge Functions e GitGuardian; Supabase Preview ficou `skipped` por ausência de branch associada.

### Disposição técnica dos advisors

- As duas tabelas `private.*_scopes` estão deliberadamente sem policies e sem privilégios para `authenticated`; o contrato SQL exige acesso apenas pelos RPCs privilegiados. Criar policies genéricas reduziria o isolamento.
- Os cinco RPCs `SECURITY DEFINER` foram desenhados para uso autenticado, mas validam tenant, papel e usuário ativo; o contrato SQL confirma `EXECUTE` para `authenticated` e nega para `anon`. Revogar esses grants sem substituir o fluxo quebraria operações administrativas.
- A única pendência operacional direta é habilitar **Leaked password protection** no painel de Auth do Supabase DEV. Não há ferramenta de configuração disponível nesta sessão e nenhuma alteração foi simulada.

## Divergência entre domínio público e branch autorizada

- **CONFIRMADO:** `teste-nexus-teste.vercel.app` está associado a um deployment `READY` de produção no commit ancestral `ac4df21`.
- **ESTADO DA BRANCH:** `fix/persist-rbac-permissions` está no head `738cd74`, com as correções recentes e sem merge.
- **LIMITE RESPEITADO:** não promovi a branch, não alterei alias e não fiz deploy de produção. Portanto, erros observados no domínio público podem refletir o deployment antigo; a validação correta deve usar o Preview da branch.
- **CI ATUAL:** no head `a243283`, typecheck/build, Edge Functions e GitGuardian passaram; Supabase Preview foi `skipped` e Vercel está rate-limited, com retry indicado somente após 24 horas.

## Advisor de performance — policies duplicadas

- **CONFIRMADO:** `profiles` possui duas policies permissivas de `UPDATE` e `user_module_permissions` possui duas de `SELECT` para `authenticated`.
- **PREPARADO:** `docs/proposed-migrations/CONSOLIDATE_DUPLICATE_RLS_POLICIES.sql` une as regras de `profiles` e remove somente a policy duplicada de permissões, preservando o comportamento tenant-scoped.
- **ENDURECIDO:** revisão externa apontou uma alternativa de `WITH CHECK` sem verificação administrativa explícita; o script agora exige `private.nexus_is_admin()` nessa alternativa e possui teste estático de regressão.
- **BLOQUEADO POR AUTORIZAÇÃO:** o script é estrutural/RLS e não foi executado.
- **CI DO HEAD 8c93de4:** Preview Vercel, typecheck/build e Edge Functions passaram; Supabase Preview foi `skipped`. GitGuardian ficou `neutral` por limite de tamanho da PR, sem resultado de segredo.

## Reconciliação de migrations — DEV

- **CONFIRMADO (somente leitura):** o projeto `qwvbvqlzcyfkuszxrlgv` registra 17 migrations aplicadas, enquanto `supabase/migrations` contém 18 arquivos.
- `nexus_bootstrap_schema` e `nexus_private_storage` estão aplicados no banco com versões de registro diferentes dos nomes locais, embora correspondam aos arquivos versionados.
- `20261019000000_add_atomic_goal_increment` existe localmente e ainda não consta no banco; permanece como migration pendente/proposta.
- **LIMITE:** não alterei o histórico do Supabase nem apliquei a migration pendente.

## Ciclo autônomo — 2026-10-19: privacidade do log de login

- **Escopo único:** corrigir exposição de e-mail no evento `LOGIN_SUCCESS`, na branch atual `fix/persist-rbac-permissions` (HEAD inicial `481a2ad`; árvore inicialmente limpa).
- **CONFIRMADO:** a máscara preservava o domínio em todos os casos e não mascarava endereços com um único caractere antes de `@`. Reprodução executando o componente real com fronteiras mockadas e endereços sintéticos `*.invalid`, sem rede nem dados reais.
- **CORRIGIDO:** `src/pages/public/LoginPage.tsx` registra somente o evento de sucesso, sem e-mail. `tests/login-log-privacy.test.mjs` verifica ausência de domínio, campo de e-mail e senha nos logs, além de sucesso, término do carregamento e navegação para a rota autenticada.
- **REPROVADO antes da correção (esperado):** `node tests/login-log-privacy.test.mjs` falhou nos dois cenários por `Email domain must not appear in logs`. A primeira tentativa de montar o teste teve erro de aspas no mock, corrigido antes da reprodução funcional.
- **APROVADO após a correção:** `node tests/login-log-privacy.test.mjs` (2/2 cenários); `node --test tests/login-log-privacy.test.mjs`; `npm test` (44 arquivos reportados pelo executor, zero falhas); `npm run lint`; `npm run build`; `git diff --check`.
- **NÃO VERIFICADO:** E2E autenticado no navegador, CI remoto e preview; os mocks não comprovam autenticação ou RLS no servidor. Nenhum acesso ao banco, migration, deploy, merge, workflow, segredo ou arquivo de ambiente foi realizado/alterado.
- **Documentação:** `ESCOPO.md`, `BACKLOG.md`, `ESTADO.md`, `TESTES.md` e `AUDITORIA.md` não existem na raiz; evidências concentradas neste registro persistente, preservando o histórico.
- **Próxima ação:** executar homologação de login/convite e isolamento com contas sintéticas de teste em ambiente autorizado; depende de credenciais e ambiente de teste disponíveis. Não inferir homologação completa a partir destes testes locais.

## Ciclo autônomo — 2026-10-19: redaction de erros de autenticação

- **CONFIRMADO:** `AuthContext` registrava `message` bruto retornado pelo provedor em erros de autenticação.
- **CORRIGIDO:** logs agora preservam apenas `errorName`, `code`, `status` validados e `message: redacted`; mensagens não são mais emitidas no console.
- **APROVADO:** suíte `npm test` 305/305, `npm run lint` e `npm run build`.
- **ENDURECIDO:** teste comportamental executa o resumo com e-mail, token e senha sintéticos e confirma que nenhum valor aparece no resultado; suíte atual 306/306.
- **APROVADO:** CI do head `704e914` confirmou Vercel Preview, typecheck/build e Edge Functions; Supabase Preview foi `skipped` e GitGuardian `neutral` por limite de tamanho da PR.
- **PENDENTE:** homologação E2E autenticada; nenhuma alteração em Supabase ou produção foi feita neste ciclo.
- **CI remoto:** head `da572f3` aprovado em typecheck/build, Edge Functions e Vercel Preview; Supabase Preview `skipped`.

## Tasks autorizadas — 2026-10-19

- **Task 1 concluída:** homologação E2E somente leitura confirmou autenticação de duas contas sintéticas, organizações distintas, isolamento RLS e Storage privado no DEV `qwvbvqlzcyfkuszxrlgv`.
- **Task 2 concluída:** migration `consolidate_duplicate_rls_policies` aplicada; policies duplicadas removidas e policy administrativa verificada por leitura.
- **Task 3 concluída:** migration `add_atomic_goal_increment` aplicada; RPC disponível para `authenticated`/`service_role` e bloqueada para `anon`.
- **Task 4 pendente:** ativação de leaked password protection requer sessão administrativa no painel Supabase; não há ferramenta de configuração autenticada disponível.
- **Decisão do usuário:** não ativar essa proteção agora por permanecer no plano Free do DEV. O risco residual fica aceito temporariamente; a aplicação mantém senha mínima, validações locais e testes de autenticação. Reavaliar antes de produção.

## Melhoria de produto — mapa territorial e navegação mobile — 2026-10-19

- **Entregue:** a aba Inteligência agora possui uma visão de mapa de calor territorial agregada, com intensidade baseada em apoiadores, lideranças e demandas, seleção de território e resumo das frentes de trabalho.
- **Privacidade:** a primeira versão usa somente território/bairro já cadastrado e não expõe coordenadas exatas. Um mapa geográfico real exigirá dados de latitude/longitude, consentimento e migration específica; não foi criado nem aplicado SQL nesta etapa.
- **Mobile:** menu lateral recebeu botão de fechamento, área de toque ampliada, fechamento por ESC, bloqueio do scroll do fundo e rolagem independente.
- **Validação:** `npm test` 308/308, `npm run lint` e `npm run build` aprovados.
- **Próxima evolução opcional:** adicionar coordenadas aproximadas por território, com revisão de privacidade e aprovação específica de schema/RLS antes de qualquer alteração no Supabase.

## Correção de upload de evidências — 2026-10-19

- **Causa confirmada:** os componentes das abas Campo, Presença e Adesivos estavam com `disabled` permanente; além disso, as policies do bucket privado no DEV ainda usavam regex que rejeitava extensões JPG válidas.
- **Código corrigido:** `FileUpload` passou a suportar os callbacks usados pelas telas; administradores podem selecionar a foto, que é convertida e enviada ao bucket privado antes do CRUD. O banco recebe somente o caminho tenant-scoped, nunca base64.
- **Banco DEV:** aplicada a migration versionada `fix_private_storage_policy_regex_qwvb` somente no projeto `qwvbvqlzcyfkuszxrlgv`; apenas as três policies `nexus_private_evidence_select/insert/delete` foram recriadas. Bucket continua privado, 5 MiB e MIME JPG/PNG/WebP.
- **Verificação read-only:** caminho sintético JPG aceito pela regex corrigida e rejeitado pela regex antiga; nenhuma produção/main/dado real alterado.
- **Validação local:** `npm test` 310/310, `npm run lint`, `npm run build` e `git diff --check` aprovados.
- **Preview Vercel:** deployment `nexusteste-27nml6cm0-dinheirodegraca013-specs-projects.vercel.app` ficou `READY` no commit `be4b18e`; o endpoint público respondeu HTTP 200. Nenhum alias de produção foi promovido.

## Correção de permissões explícitas para coordenadores — 2026-10-20

- **Causa confirmada:** `checkUserPermission` aplicava uma lista fixa (`coordinators`, `leaders`, `crm`, `presence`) depois de carregar as permissões salvas, ignorando módulos adicionais escolhidos pelo administrador.
- **Correção:** permissões de leitura agora respeitam exclusivamente o grant explícito persistido; as escritas continuam bloqueadas no frontend até existirem políticas/RLS correspondentes.
- **Teste:** adicionada regressão para coordenador com grants explícitos em módulos adicionais.
- **Validação:** 310/310 testes, lint e build aprovados.
- **Pendente:** sincronizar/publicar a correção na branch remota após revisão dos commits remotos recentes, que incluem uma função `SECURITY DEFINER` ainda pendente de validação.

## Correção de provisionamento após confirmação de convite — 2026-10-21

- **Sintoma:** liderança/coordenador confirmava o e-mail e recebia a mensagem de que o perfil não havia sido provisionado na organização correta.
- **Causa no frontend:** a tentativa da RPC `nexus_claim_preapproved_team_membership` dependia da preservação do `role` no metadata do Auth. Convites antigos ou confirmações que perdiam esse campo eram bloqueados mesmo com `organization_id` de convite válido.
- **Correção:** quando existe organização de convite, o cliente também tenta a RPC de claim. A RPC continua sendo a autoridade: exige e-mail confirmado, registro ativo único de liderança/coordenação e administrador ativo na organização; falha permanece fechada e não cria tenant.
- **Teste:** adicionada regressão para metadata sem `role`, mas com `organization_id` de convite.
- **Validação:** teste direcionado aprovado; `npm test` 311/311, `npm run lint` e `npm run build` aprovados.
- **Pendência real:** se a função `nexus_claim_preapproved_team_membership` ainda não estiver aplicada no Supabase DEV correto, o administrador precisa aplicar a migration versionada e executar verificação read-only. Nenhuma alteração SQL foi executada nesta correção.

## Correção de convite sem e-mail — 2026-10-21

- **Causa confirmada no DEV:** existe uma liderança ativa sem e-mail. A RPC `nexus_claim_preapproved_team_membership` só pode vincular uma conta confirmada por e-mail exato; não é seguro inferir identidade pelo nome.
- **Correção:** a tela de Lideranças só inclui o e-mail no link quando ele existe e bloqueia a geração/abertura de convite sem e-mail, explicando que o cadastro precisa ser concluído antes.
- **Verificação read-only:** a função existe no projeto `qwvbvqlzcyfkuszxrlgv`; coordenadores com e-mail são provisionáveis, enquanto a liderança ativa sem e-mail não pode ser vinculada. Nenhum dado foi alterado no banco.
- **Próximo passo operacional:** o administrador deve editar a liderança, preencher o e-mail exato usado no cadastro e gerar um novo convite. Senha não deve ser compartilhada.
- **Validação pendente deste ciclo:** executar `npm test`, `npm run lint`, `npm run build` e publicar na branch autorizada.

## Correção de leitura própria para liderança e coordenação — 2026-10-21

- **Causa confirmada:** as policies `leaders_read` e `coordinators_read` exigiam o grant administrativo dos módulos `leaders`/`coordinators` até para carregar o vínculo próprio usado pelo painel operacional.
- **Correção preparada:** `supabase/migrations/20261021190000_nexus_self_scoped_team_read_policies.sql` mantém o escopo por organização e vínculo hierárquico, permitindo a leitura própria com grant operacional (`field`, `crm`, `presence` ou `stickers`). Não concede escrita nem acesso a outros registros.
- **Teste de regressão:** `tests/self-scoped-team-read-policy.test.mjs` cobre liderança e coordenação.
- **Validação local:** `npm test` 314/314, `npm run lint`, `npm run build` e `git diff --check` aprovados.
- **Pendente:** a migration RLS está apenas versionada; aguarda aprovação específica para execução no Supabase DEV `qwvbvqlzcyfkuszxrlgv`.

## Privacidade da identidade operacional — 2026-10-21

- **Regra:** contas de liderança e coordenação não exibem o nome administrativo atribuído no cadastro.
- **Interface:** menu lateral, painel de campo, saudação e perfil exibem somente um registro curto do sistema (`Registro #...`) e o e-mail autenticado; o nome administrativo não pode ser editado por essas contas.
- **Validação:** `npm test` 315/315, lint, build e diff-check aprovados.

## Migration RLS aplicada no DEV — 2026-10-21

- **Execução autorizada:** aplicada exclusivamente no Supabase DEV `qwvbvqlzcyfkuszxrlgv` a migration `20261021190000_nexus_self_scoped_team_read_policies.sql`.
- **Resultado:** `leaders_read` e `coordinators_read` foram recriadas com leitura própria condicionada ao vínculo do usuário e a grant operacional; administradores mantêm a leitura ampla da organização. Nenhuma permissão de escrita foi concedida.
- **Verificação read-only:** ambas as policies existem como `SELECT` para `authenticated` e exibem as condições de organização, vínculo hierárquico e grants operacionais.
- **Produção/main:** não alteradas.

## Upload privado por hierarquia — 2026-10-21

- Upload ampliado para membros ativos (admin, coordenador, liderança e demais perfis não bloqueados).
- Novos objetos usam `<organização>/<papel>/<id-do-usuário>/<tipo>/<arquivo>`, mantendo Storage privado e vínculo por organização.
- UI, serviço e testes atualizados; `npm test` 316/316, lint, build e diff-check aprovados.
- Migration `20261021230000_nexus_private_storage_hierarchical_access.sql` preparada e executada após aprovação no DEV.
- Execução autorizada: migration aplicada exclusivamente no Supabase DEV `qwvbvqlzcyfkuszxrlgv`.
- Verificação read-only: bucket privado confirmado, três policies Storage presentes (`SELECT`, `INSERT`, `DELETE`) e duas funções auxiliares `SECURITY DEFINER` confirmadas.
- Produção/main: não alteradas.

## Promoção Vercel autorizada — 2026-10-21

- A pedido explícito, o alias `teste-nexus-teste.vercel.app` foi movido para o deployment READY `dpl_9Ms4B3LVnYMnT17sC18fZQmD6XsS`, commit `568550c`.
- Verificação: alias principal confirmado no deployment novo e resposta HTTP 200.

## Regressão RLS no carregamento de lideranças — 2026-10-21

- **Erro confirmado nos logs do DEV:** `permission denied for table nexus_team_memberships` durante o `SELECT` de `leaders`/`coordinators`.
- **Causa:** a policy pública fazia `EXISTS` direto na tabela privada, que corretamente não concede acesso ao papel `authenticated`.
- **Correção preparada:** `supabase/migrations/20261021220000_nexus_self_scoped_team_read_policy_privilege_fix.sql` remove a leitura direta e delega a validação do vínculo às funções `SECURITY DEFINER` existentes. A tabela privada continua fechada ao navegador.
- **Validação local:** `npm test` 315/315, lint, build e diff-check aprovados.
- **Execução autorizada:** migration aplicada exclusivamente no DEV `qwvbvqlzcyfkuszxrlgv`.
- **Verificação read-only:** `leaders_read` e `coordinators_read` continuam como `SELECT` para `authenticated` e não fazem leitura direta de `private.nexus_team_memberships`.
- **Produção/main:** não alteradas.

## Melhoria visual do painel executivo — 2026-10-23

- **Entregue:** `DashboardPage` recebeu layout responsivo inspirado no painel de estoque de referência, com superfície escura, cards dos quatro eixos, abas “Mapa da operação” e “Relatório”, alertas e tabela consolidada.
- **Dados:** indicadores, territórios, metas, eventos e alertas continuam derivados exclusivamente dos serviços existentes; nenhuma métrica fictícia ou nova permissão foi criada.
- **Validação:** `npm test` 316/316, `npm run lint`, `npm run build` e `git diff --check` aprovados.
- **Escopo:** somente frontend na branch `fix/persist-rbac-permissions`; Supabase, produção e main não alterados.

## Ciclo autônomo — 2026-11-16: remoção de anexo desabilitado

- **Escopo único:** corrigir o contrato `disabled` de `src/components/ui/FileUpload.tsx`, na branch atual `fix/persist-rbac-permissions`. Estado inicial limpo; documentos operacionais da raiz (ESCOPO/BACKLOG/ESTADO/TESTES/AUDITORIA) não existem. Skills utilizadas: bug-hunter e qa-automation.
- **Bug confirmado:** com uma foto selecionada e `disabled=true`, “Remover arquivo” continuava habilitado e disparava `onChange(null, null)` e `onFileRemoved`, alterando o formulário apesar do bloqueio. “Trocar imagem” também não expunha desabilitação nativa.
- **Correção:** guarda no handler de remoção e `disabled` nativo nos dois botões. Não altera autorização no servidor nem políticas de Storage.
- **REPROVADO antes da correção:** após ajustar o harness JSX do teste, `node tests/file-upload-disabled.test.mjs` reproduziu callbacks indevidos no caso desabilitado e ausência da propriedade nativa nos controles.
- **APROVADO após correção:** o mesmo comando passou nos dois cenários (habilitado/desabilitado), executando o componente com hooks/elementos React simulados e verificando callbacks reais do handler. Nenhum arquivo ou usuário real usado.
- **APROVADO:** `npm test` (53 arquivos de teste aprovados, zero falhas conforme resumo do runner), `npm run lint`, `npm run build` e `git diff --check`. O teste direcionado executado diretamente reportou 2/2 casos aprovados.
- **NÃO VERIFICADO:** browser/E2E autenticado, CI remoto e comportamento do Storage no servidor; testes locais não homologam RLS. Sem bloqueador para esta correção local.
- **Limites preservados:** sem acesso a banco, migrations, deploy, merge, workflows, credenciais ou arquivos de ambiente. Apenas componente, teste de regressão `tests/file-upload-disabled.test.mjs` e este registro alterados.
- **Próxima ação:** homologar em navegador com contas sintéticas a seleção/remoção de evidências e o bloqueio dos controles ao perder acesso; depende de ambiente e contas de teste disponíveis. Ciclo encerrado após uma única tarefa.

## Ciclo autônomo — 2026-11-17: processamento pendente após desabilitar anexo

- **Tarefa única:** corrigir processamento assíncrono obsoleto em `src/components/ui/FileUpload.tsx`. Branch atual `fix/persist-rbac-permissions`, estado inicial limpo, sem alterações humanas sobrescritas. Skills: bug-hunter e qa-automation; documentos operacionais da raiz ESCOPO/BACKLOG/ESTADO/TESTES/AUDITORIA continuam ausentes.
- **Bug confirmado:** iniciar leitura de arquivo, desabilitar o componente e reabilitá-lo antes do término permitia que a leitura antiga disparasse `onChange`/`onFileSelected` ou atualizasse a mensagem de erro. A geração era invalidada apenas na desmontagem, remoção ou nova seleção.
- **Correção:** o cleanup do efeito agora também invalida a geração quando `disabled` muda. Seleções novas após reabilitação continuam funcionando. Sem mudança de autorização, banco ou Storage.
- **REPROVADO antes da correção:** `node tests/file-upload-disabled.test.mjs` reproduziu callbacks obsoletos e erro obsoleto nos dois novos cenários. Harness mantém refs entre renderizações e simula cleanup dos efeitos e FileReader; somente arquivos sintéticos em memória.
- **APROVADO após correção:** teste direcionado, 4/4 cenários (remoção habilitada/desabilitada, sucesso/erro pendente após desabilitar e reabilitar, com nova seleção válida em ambos).
- **APROVADO:** `npm test` (53 arquivos aprovados, zero falhas no resumo do runner), `npm run lint`, `npm run build` e `git diff --check`, todos executados localmente com saída de sucesso.
- **NÃO VERIFICADO:** navegador/React real, E2E autenticado, CI remoto e RLS/Storage. O teste simula o ciclo de efeitos; não comprova integração com servidor. Sem bloqueador para a correção local.
- **Arquivos:** componente, `tests/file-upload-disabled.test.mjs` e este registro. Nenhuma alteração em workflows, credenciais, ambientes, SQL, dados, deploy ou merge.
- **Próxima ação:** homologar em navegador com contas sintéticas o bloqueio durante processamento de evidências e a retomada por nova seleção; depende de ambiente e contas de teste disponíveis. Ciclo encerrado após esta única tarefa.

## Ciclo autônomo — 2026-11-17: rota inicial de liderança com grant operacional

- **Tarefa única:** corrigir `getDefaultRouteForUser` em `src/contexts/AuthContext.tsx`. Branch `fix/persist-rbac-permissions`, estado inicial limpo. Skills: bug-hunter e qa-automation. Documentos ESCOPO/BACKLOG/ESTADO/TESTES/AUDITORIA da raiz ausentes; registro preservado aqui.
- **Bug confirmado:** liderança com apenas `field.can_view=true` passava em `checkUserPermission`, mas recebia `/403` como destino inicial. O retorno antecipado considerava somente CRM e Presenças, contrariando os grants explícitos já suportados.
- **Correção:** preservar prioridade CRM/Presenças e, quando indisponíveis, percorrer os candidatos existentes com a mesma verificação de permissão. Sem concessão nova de acesso ou escrita; bloqueados, grants revogados e módulos administrativos continuam negados.
- **REPROVADO antes da correção:** `node tests/rbac-module-grants.test.mjs` reportou 13 casos aprovados e 1 falha, com resultado `/403` em vez de `/app/campo`. `node --test tests/rbac-module-grants.test.mjs` também terminou com falha; execução direta expôs a asserção detalhada.
- **APROVADO após correção:** `node tests/rbac-module-grants.test.mjs`, 14/14 casos; regressões cobrem Campo, Adesivos e Metas, grants revogados, conta bloqueada, prioridade CRM/Presenças e rejeição de grants administrativos. Fixtures sintéticas em memória, executando as funções reais empacotadas com esbuild.
- **APROVADO:** `npm test` (53 arquivos aprovados, zero falhas no resumo observado), `npm run lint` e `npm run build`. Verificação final de whitespace por `git diff --check`.
- **NÃO VERIFICADO:** navegador/E2E autenticado, CI remoto e RLS real. O teste direcionado informa ausência de configuração Supabase; os testes locais não precisam de conexão. Sem bloqueador para esta correção local.
- **Arquivos alterados:** AuthContext, `tests/rbac-module-grants.test.mjs` e este documento. Sem alterações em workflows, ambientes, credenciais, SQL, banco, deploy ou merge.
- **Próxima ação:** homologar login em ambiente de teste com liderança sintética cujo único grant seja Campo, verificando destino inicial e bloqueio após revogação. Depende de ambiente e conta de teste; ciclo encerrado após uma tarefa.

## Ciclo autônomo — 2026-11-17: confirmação de convite por organização

- **Tarefa única:** corrigir falso sucesso na confirmação de convites em `membersService.invite`. Branch `fix/persist-rbac-permissions`, HEAD inicial `d5617e4`, árvore inicialmente limpa. Skills: bug-hunter e qa-automation. Os documentos operacionais ESCOPO/BACKLOG/ESTADO/TESTES/AUDITORIA da raiz estão ausentes.
- **Falha confirmada:** um ID inválido na resposta era aceito se fosse preenchido. O serviço também não comparava a organização devolvida com a solicitada. A Edge Function já seleciona `id` e `organization_id` no perfil retornado.
- **Correção:** exigir UUID válido para o membro e organização correspondente à solicitação, comparando UUIDs sem distinção de maiúsculas. Respostas inválidas retornam `INVITATION_NOT_CONFIRMED`. Alterados `src/services/coreServices.ts` e `tests/member-operations.test.mjs`.
- **REPROVADO antes da correção:** a regressão em `node tests/member-operations.test.mjs` recebeu um perfil com ID inválido onde esperava `data: null`.
- **APROVADO após a correção:** teste direcionado (8/8, incluindo ID inválido, organização ausente e divergente com fixtures sintéticas e mock da Edge Function), `npm test` (53 arquivos, zero falhas), `npm run lint`, `npm run build` e `git diff --check`.
- **NÃO VERIFICADO:** convite autenticado de ponta a ponta, entrega de e-mail, autorização no servidor e CI remoto. A correção valida a resposta no cliente. Nenhum acesso a banco ou dados reais, nenhuma migração, publicação ou merge.
- **Próxima ação:** homologar o convite de ponta a ponta em DEV com contas sintéticas de duas organizações, verificando a emissão no tenant correto e a recusa de solicitação entre tenants. Depende de contas e ambiente de teste disponíveis.

## Ciclo autônomo — 2026-11-18: confirmação do destinatário do convite

- **Tarefa única:** corrigir falso sucesso em `membersService.invite` quando a resposta traz um perfil da organização solicitada, mas com e-mail ausente ou divergente. Branch `fix/persist-rbac-permissions`, HEAD inicial `874b0a4`, árvore limpa. Skills bug-hunter e qa-automation. Documentos operacionais da raiz ausentes.
- **Reprovado antes da correção:** `node tests/member-operations.test.mjs` acusou 1 falha em 9 casos. O serviço aceitou o perfil sem e-mail e retornou sucesso.
- **Correção:** `src/services/coreServices.ts` exige correspondência com o e-mail solicitado, ignorando caixa e espaços nas extremidades conforme a normalização da Edge Function. O campo já faz parte da resposta da função. Ausência ou divergência retorna `INVITATION_NOT_CONFIRMED`.
- **Aprovado:** teste direcionado (9/9), com casos de e-mail ausente, divergente e equivalente após normalização em `tests/member-operations.test.mjs`. `npm test` (53 arquivos, zero falhas), `npm run lint`, `npm run build` e `git diff --check` também passaram.
- **Não verificado:** E2E autenticado, entrega de e-mail e CI remoto. A regressão usa dados sintéticos e simula a resposta da Edge Function. Nenhum acesso a banco ou publicação.
- **Próxima ação:** homologar em DEV a emissão e o aceite de convite com contas sintéticas de duas organizações. Depende de ambiente e contas de teste disponíveis.

## Ciclo autônomo — 2026-11-18: confirmação da distribuição de materiais

- **Tarefa única:** impedir falso sucesso na distribuição atômica quando a RPC devolve um identificador malformado. Branch `fix/persist-rbac-permissions`, HEAD inicial `3aeae5c`, árvore limpa. Skills bug-hunter e qa-automation. Documentos operacionais da raiz ausentes.
- **Reprovado antes da correção:** `node tests/material-distribution-atomic.test.mjs` falhou em 1 de 3 casos. O serviço aceitou o texto sintético `distribution-id`, embora `nexus_distribute_material` declare retorno UUID.
- **Correção:** `src/services/dataServices.ts` reutiliza `isValidUUID` para confirmar o retorno da RPC. Identificador ausente ou malformado produz `MATERIAL_DISTRIBUTION_NOT_CONFIRMED`.
- **Aprovado:** teste direcionado (3/3, com mock da RPC), `npm test` (53 arquivos, zero falhas), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificado:** execução da RPC, interface autenticada e CI remoto. A validação local usou dados sintéticos, sem acesso ao banco.
- **Próxima ação:** homologar a distribuição em DEV com estoque e contas sintéticas de duas organizações, verificando o saldo e o registro resultantes no tenant autorizado. Depende de ambiente e fixtures de teste disponíveis.

## Ciclo autônomo — 2026-11-18: confirmação do incremento de metas

- **Tarefa única:** corrigir falso sucesso em `goalsService.incrementAtomically`. Branch `fix/persist-rbac-permissions`, HEAD inicial `d0ba6eb`, árvore limpa. Skills bug-hunter e qa-automation. Documentos operacionais da raiz ausentes.
- **Reprovado antes da correção:** `node tests/confirmed-updates.test.mjs` teve 45 aprovações e uma falha. O serviço aceitou um objeto vazio da RPC, embora `nexus_increment_goal` declare retorno da linha atualizada em `public.goals`.
- **Correção:** `src/services/dataServices.ts` exige que a linha retornada identifique a meta solicitada, comparando o UUID sem distinção de caixa. Retorno sem confirmação produz `UPDATE_NOT_APPLIED` e erros da RPC são preservados.
- **Aprovado:** teste direcionado (46/46), incluindo resposta ausente, vazia, com outra meta, sucesso e erro da RPC com fixtures sintéticas em `tests/confirmed-updates.test.mjs`. `npm test` (53 arquivos, zero falhas), `npm run lint`, `npm run build` e `git diff --check` aprovados.
- **Não verificado:** RPC real, RLS, interface autenticada e CI remoto. Nenhuma conexão com o banco foi necessária para a regressão local.
- **Próxima ação:** homologar em DEV, com contas e metas sintéticas de duas organizações, o incremento da meta autorizada e a recusa de acesso entre tenants. Depende da disponibilidade dessas fixtures e contas.

## Ciclo autônomo — 2026-11-19: aceite explícito no cadastro

- **Tarefa única:** iniciar a caixa de aceite dos Termos de Uso e da Política de Privacidade desmarcada em `src/pages/public/RegisterPage.tsx`. A validação existente bloqueia o envio até o usuário marcar a caixa, tanto no cadastro direto quanto por convite.
- **Contexto:** branch `fix/persist-rbac-permissions`, HEAD inicial `0a6f83c`, árvore limpa. Skills bug-hunter e qa-automation. Documentos operacionais da raiz ausentes.
- **Reprovado antes da correção:** a regressão em `tests/register-invite-readiness.test.mjs` detectou que o estado de aceite começava como verdadeiro.
- **Aprovado após a correção:** teste direcionado (2/2), `npm test` (53 arquivos, zero falhas), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificado:** fluxo real no navegador e CI remoto. A regressão inspeciona o código do formulário. Nenhum banco ou dado real foi usado. Nenhum bloqueio à validação local.
- **Próxima ação:** validar no navegador, com uma conta sintética em DEV, que o cadastro permanece bloqueado até marcar a caixa e prossegue após o aceite.

## Ciclo autônomo — 2026-11-19: confirmação da atualização de senha

- **Tarefa única:** corrigir falso sucesso em `AuthContext.updatePassword`, usado na redefinição e na tela de perfil. Branch `fix/persist-rbac-permissions`, HEAD inicial `4250072`, árvore limpa. Skills bug-hunter e qa-automation. Documentos operacionais da raiz ausentes.
- **Reprovado antes da correção:** `node tests/auth-profile-loading.test.mjs` registrou 27 aprovações e uma falha. A operação retornou sucesso com `data.user = null` e sem erro do provedor.
- **Correção:** `src/contexts/AuthContext.tsx` exige o identificador do usuário devolvido pelo Auth, preserva erros do provedor e registra a falha de confirmação pelo mecanismo existente.
- **Aprovado:** teste direcionado (28/28), incluindo respostas com usuário ausente, objeto vazio, confirmação válida e erro do provedor. `npm test` (53 arquivos, zero falhas), `npm run lint`, `npm run build` e `git diff --check` aprovados.
- **Não verificado:** Auth real, navegador e CI remoto. O teste usa respostas sintéticas do Auth. Nenhum bloqueio à validação local.
- **Próxima ação:** validar em DEV a redefinição e o login com a nova senha de uma conta sintética. Depende de conta e ambiente de teste disponíveis.

## Ciclo autônomo — 2026-11-19 — limpeza local no logout

- **Tarefa única:** garantir que o logout limpe usuário, sessão, perfil, organização e permissões do contexto React mesmo quando o provedor lança uma exceção. Branch `fix/persist-rbac-permissions`, HEAD inicial `e7d22a1`, árvore limpa. Skills bug-hunter e qa-automation. Documentos operacionais da raiz ausentes.
- **Falhou antes da correção:** `node tests/auth-profile-loading.test.mjs` registrou 28 aprovações e uma falha. A exceção sintética preservava usuário e sessão no estado local.
- **Correção:** `src/contexts/AuthContext.tsx` executa a limpeza local no bloco `finally` de `signOut` e preserva o erro do provedor no retorno.
- **Aprovados:** teste direcionado (29/29), `npm test` (53 arquivos, zero falhas), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados:** logout em navegador, revogação de sessão no Supabase Auth e CI remoto. A regressão usa mocks e dados sintéticos. Nenhum bloqueio à validação local.
- **Próxima ação:** com uma conta sintética em DEV, validar a saída sob falha de rede e verificar a sessão do navegador ao recarregar a página.

## Ciclo autônomo — 2026-11-20 — limpeza local após login rejeitado

- **Tarefa única:** limpar o estado autenticado quando o login é rejeitado por perfil ou organização inválidos, mesmo se o logout do provedor falhar. Branch `fix/persist-rbac-permissions`, HEAD inicial `f92bf78`, árvore limpa. Skills bug-hunter e qa-automation. Documentos operacionais da raiz ausentes.
- **Falhou antes da correção:** `node tests/auth-profile-loading.test.mjs` registrou 29 aprovações e uma falha. Uma exceção sintética no logout deixava usuário e sessão no contexto React após a rejeição do login.
- **Correção:** `src/contexts/AuthContext.tsx` reutiliza a limpeza autenticada existente, que limpa usuário, sessão, perfil, organizações e permissões antes de solicitar logout. A mensagem de acesso bloqueado é preservada e erros do logout continuam registrados.
- **Aprovados:** teste direcionado (30/30), `npm test` (53 arquivos, zero falhas), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados:** navegador, revogação de sessão no Supabase Auth e CI remoto. A regressão usa dados sintéticos e mocks. Nenhum bloqueio à validação local.
- **Próxima ação:** com conta sintética em DEV, verificar o estado após rejeição do login com falha de rede durante o logout e após recarregar a página.

## Ciclo autônomo — 2026-11-20 — organização no cadastro por convite

- **Tarefa única:** confirmar a organização no cadastro por convite com sessão imediata. Branch `fix/persist-rbac-permissions`, HEAD inicial `01c932a`, árvore limpa. Skills bug-hunter e qa-automation.
- **Falhou antes da correção:** `node tests/auth-profile-loading.test.mjs` registrou 30 aprovações e uma falha. O cadastro retornava sucesso mesmo com o perfil carregado em outra organização.
- **Correção:** `src/contexts/AuthContext.tsx` compara o UUID da organização carregada com o UUID do convite, sem distinção de caixa. Em caso de divergência, registra o erro e aciona a limpeza da sessão local e a tentativa de logout.
- **Aprovados:** teste direcionado (31/31, com mocks e organizações sintéticas), `npm test`, `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados:** cadastro e logout reais no navegador, autorização no servidor e CI remoto. Nenhum acesso a banco ou bloqueio à validação local.
- **Próxima ação:** homologar em DEV o cadastro por convite e o vínculo ao tenant com contas sintéticas de duas organizações. Depende de ambiente e contas de teste disponíveis.

## Ciclo autônomo — 2026-11-20 — perfil bloqueado no cadastro

- **Tarefa única:** rejeitar cadastro com sessão imediata quando o perfil carregado está bloqueado. Branch `fix/persist-rbac-permissions`, HEAD inicial `70e2bd4`, árvore limpa. Skills bug-hunter e qa-automation.
- **Falhou antes da correção:** `node tests/auth-profile-loading.test.mjs` registrou 30 aprovações e uma falha. O cenário sintético de cadastro por convite na organização correta retornou sucesso com `is_blocked=true`.
- **Correção:** `src/contexts/AuthContext.tsx` registra o bloqueio, limpa a sessão e as permissões locais e solicita logout usando a rotina existente. A regressão verifica a mensagem, a limpeza e a chamada de logout.
- **Aprovados:** teste direcionado (31/31), `npm test` (53 arquivos, zero falhas), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados:** navegador, logout real no Supabase Auth e CI remoto. Teste local com mocks e dados sintéticos, sem acesso ao banco. Nenhum bloqueio à validação local.
- **Próxima ação:** verificar em DEV, com conta sintética bloqueada, a rejeição do cadastro com sessão imediata e o estado após recarregar a página.

## Ciclo autônomo — 2026-11-21 — convites em rotas com hash

- **Tarefa única:** alinhar o reconhecimento de convites entre o roteador e o cadastro. Branch `fix/persist-rbac-permissions`, HEAD inicial `aab7f34`, árvore limpa. Skills bug-hunter e qa-automation. Os documentos operacionais previstos na raiz estavam ausentes.
- **Falhou antes da correção:** `node tests/register-invite-readiness.test.mjs` registrou duas aprovações e uma falha de contrato. O roteador verificava só a query principal, embora o formulário lesse convites no hash. Com sessão ativa, isso acionava o redirecionamento de uma visita comum ao cadastro.
- **Correção:** `App.tsx` e `RegisterPage.tsx` usam o mesmo leitor em `src/utils/registrationInvite.ts`. Quando uma rota com hash tem query própria, essa query prevalece sobre a externa. A exceção ao redirecionamento vale apenas em `/cadastro`.
- **Aprovados:** teste direcionado (3/3), `npm test` (53 arquivos, zero falhas), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados:** navegador, Supabase Auth e CI remoto. A regressão combina inspeção das chamadas com testes do leitor usando parâmetros sintéticos. Nenhum bloqueio à validação local.
- **Próxima ação:** abrir um convite sintético em `/#/cadastro?convite=lider&...` com uma sessão de teste ativa em DEV e verificar que o formulário oferece a troca de conta em vez de redirecionar. Depende de sessão sintética em DEV.

## Ciclo autônomo — 2026-11-21 — confirmação do cadastro exige ID de usuário

- **Tarefa única:** evitar confirmação falsa de cadastro quando o Supabase Auth devolve um objeto de usuário sem ID. Branch `fix/persist-rbac-permissions`, HEAD inicial `b0caabf`, árvore limpa. Skills bug-hunter e qa-automation.
- **Falhou antes da correção:** `node tests/auth-profile-loading.test.mjs` teve 31 aprovações e uma falha. A resposta sintética com usuário vazio e sessão ausente retornava `requiresConfirmation: true`.
- **Correção:** `src/contexts/AuthContext.tsx` exige o ID do usuário e reutiliza o erro de cadastro sem confirmação. A regressão cobre a resposta incompleta e a resposta com ID válido.
- **Falhou na primeira rodada de integração:** `npm test` teve 52 arquivos aprovados e um com falha porque `tenant-state-isolation-contract.test.mjs` esperava a expressão anterior. A asserção foi ajustada para exigir o ID.
- **Aprovados:** teste direcionado (32/32), `npm test` após o ajuste (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados:** navegador, entrega de e-mail pelo Supabase Auth e CI remoto. Nenhum bloqueio à validação local. Os testes usaram mocks e dados sintéticos.
- **Próxima ação:** verificar em DEV, com uma conta sintética, o cadastro com confirmação por e-mail habilitada e o acesso após confirmar o endereço.

## Ciclo autônomo — 2026-11-21 — mensagem do cadastro sem sessão

- **Tarefa única:** corrigir a confirmação exibida quando o cadastro exige confirmação por e-mail. Branch `fix/persist-rbac-permissions`, HEAD inicial `c272e27`, árvore limpa. Skills bug-hunter e qa-automation.
- **Falhou antes da correção:** a regressão em `tests/register-invite-readiness.test.mjs` detectou que a tela afirmava a criação da conta e o envio do e-mail, embora o retorno de Auth só indique que o fluxo requer confirmação. A primeira execução isolada via runner reportou falha genérica do arquivo. A execução direta identificou a asserção de regressão.
- **Correção:** `src/pages/public/RegisterPage.tsx` orienta a verificar a caixa de entrada e o spam, com instrução condicional para abrir o link. Removido o aviso de sucesso desse ramo.
- **Aprovados:** `node tests/register-invite-readiness.test.mjs` (4/4), `npm test` (53/53 arquivos), `NODE_OPTIONS=--test-isolation=none npm test` (335/335), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados:** navegador, entrega de e-mail pelo Supabase Auth e CI remoto. Nenhum bloqueio à validação local.
- **Próxima ação:** em DEV, com endereço sintético e confirmação de e-mail habilitada, verificar a tela após o cadastro, a mensagem recebida e o acesso depois de abrir o link.

## Ciclo autônomo — 2026-11-22 — sessão na resposta incompleta de cadastro

- **Tarefa única** — limpar a sessão local e solicitar logout quando o cadastro devolve uma sessão sem confirmar o ID do usuário. Branch `fix/persist-rbac-permissions`, HEAD inicial `73f6275`, árvore limpa. Skills bug-hunter e qa-automation.
- **Falhou antes da correção** — o teste direcionado teve 31 aprovações e uma falha. A resposta sintética com sessão e usuário sem ID retornou o erro esperado, mas registrou zero chamadas de logout.
- **Correção** — `src/contexts/AuthContext.tsx` usa a rotina de limpeza existente quando a resposta incompleta inclui uma sessão. A regressão em `tests/auth-profile-loading.test.mjs` verifica o erro, a limpeza local e a chamada de logout.
- **Aprovados** — `node tests/auth-profile-loading.test.mjs` (32/32), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, logout real no Supabase Auth e CI remoto. O cenário de resposta incompleta foi validado com mock e dados sintéticos. Nenhum bloqueio à validação local.
- **Próxima ação** — homologar o cadastro por convite em DEV com conta sintética e verificar a sessão e a organização após recarregar a página. Depende de conta e ambiente de teste disponíveis.

## Ciclo autônomo — 2026-11-22 — identidade da sessão no cadastro

- **Tarefa única** — validar a identidade da sessão imediata do cadastro. Branch `fix/persist-rbac-permissions`, HEAD inicial `76cf2e4`, árvore limpa. Skills bug-hunter e qa-automation. Os documentos operacionais listados na raiz pelo OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — com IDs sintéticos distintos no usuário e na sessão, o teste de regressão observou uma chamada à RPC de provisionamento, quando esperava zero (31 aprovados, 1 falhou).
- **Correção** — `src/contexts/AuthContext.tsx` rejeita o cadastro se a sessão retornada não corresponder ao ID do usuário, limpa o estado local e solicita logout antes que o fluxo prossiga para o provisionamento ou carregue o perfil.
- **Falhou na primeira rodada de integração** — o teste de contrato exigia a forma textual anterior da condição. A asserção foi ajustada para continuar exigindo a validação do ID.
- **Aprovados** — `node tests/auth-profile-loading.test.mjs` (32/32), `npm test` após o ajuste (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase Auth em DEV e CI remoto. A regressão usou mocks e IDs sintéticos, sem chamadas ao Supabase. Nenhum bloqueio à validação local.
- **Próxima ação** — homologar em DEV o cadastro por convite com conta sintética e sessão imediata, conferindo o usuário e a organização após recarregar a página. Depende de conta e ambiente de teste disponíveis.

## Ciclo autônomo — 2026-11-22 — identidade da sessão no login

- **Tarefa única** — validar a sessão retornada no login por senha antes de carregar o perfil. Branch `fix/persist-rbac-permissions`, HEAD inicial `353da86`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais indicados na raiz pelo OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — a regressão em `tests/auth-profile-loading.test.mjs` observou uma consulta de perfil com IDs sintéticos divergentes entre usuário e sessão (32 aprovados, 1 falhou).
- **Correção** — `src/contexts/AuthContext.tsx` exige uma sessão com o mesmo ID do usuário retornado. Se houver sessão inválida, limpa o estado local e solicita logout antes de carregar o perfil.
- **Aprovados** — teste direcionado (33/33), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase Auth em DEV e CI remoto. A regressão usou mocks e dados sintéticos. Nenhum bloqueio à validação local.
- **Próxima ação** — homologar em DEV o login por senha com conta sintética e confirmar a organização após recarregar a página, quando houver conta de teste disponível.

## Ciclo autônomo — 2026-11-22 — erro na recuperação inicial da sessão

- **Tarefa única** — interromper a inicialização de perfil quando `getSession` retorna erro. Branch `fix/persist-rbac-permissions`, HEAD inicial `2a549f4`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais indicados na raiz pelo OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — o teste em `tests/auth-profile-loading.test.mjs` observou uma consulta de perfil quando o mock devolveu erro e sessão na mesma resposta.
- **Correção** — `src/contexts/AuthContext.tsx` encaminha o erro ao tratamento existente antes de restaurar usuário, sessão ou perfil.
- **Aprovados** — teste direcionado (34/34), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase Auth em DEV e CI remoto. O cenário foi exercitado com mock e dados sintéticos. Nenhum bloqueio à validação local.
- **Próxima ação** — quando houver conta sintética em DEV, testar a recuperação da sessão após recarregar a página e confirmar o perfil e a organização.

## Ciclo autônomo — 2026-11-23 — evento de sessão na inicialização

- **Tarefa única** — impedir que o evento `INITIAL_SESSION` preencha o estado autenticado quando a recuperação inicial falha. Branch `fix/persist-rbac-permissions`, HEAD inicial `a8fb2ab`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais indicados na raiz pelo OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` registrou 34 aprovações e uma falha. Com erro em `getSession()`, o evento sintético deixou o usuário no estado local.
- **Correção** — `src/contexts/AuthContext.tsx` centraliza a restauração inicial em `initAuth`. A regressão em `tests/auth-profile-loading.test.mjs` cobre o erro de recuperação junto com a emissão de `INITIAL_SESSION` e verifica usuário, sessão e consultas de perfil.
- **Aprovados** — teste direcionado (35/35), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase Auth em DEV e CI remoto. O teste usou mocks e dados sintéticos. Nenhum bloqueio às verificações locais.
- **Próxima ação** — com uma conta sintética em DEV, homologar a restauração após recarregar a página e verificar o estado quando a recuperação da sessão falhar.

## Ciclo autônomo — 2026-11-23 — recuperação após falha de sessão inicial

- **Tarefa única** — remover o erro de inicialização obsoleto quando um evento de autenticação posterior restaura a sessão. Branch `fix/persist-rbac-permissions`, HEAD inicial `5480528`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais indicados na raiz pelo OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — em `tests/auth-profile-loading.test.mjs`, após erro sintético de `getSession()` e posterior `SIGNED_IN`, o perfil era consultado, mas o erro persistia e o App continuava exibindo a tela de falha.
- **Correção** — `src/contexts/AuthContext.tsx` limpa o erro anterior ao processar a nova sessão e mantém o tratamento de erros da sincronização atual.
- **Aprovados** — teste direcionado (36/36), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase Auth em DEV e CI remoto. A regressão usa mocks e dados sintéticos. Nenhum bloqueio à validação local.
- **Próxima ação** — com uma conta sintética em DEV, confirmar no navegador que um login posterior à falha de recuperação abre a organização esperada.

## Ciclo autônomo — 2026-11-23 — carregamento entre eventos de autenticação

- **Tarefa única** — corrigir o encerramento prematuro do carregamento ao receber eventos de sessão concorrentes. Branch `fix/persist-rbac-permissions`, HEAD inicial `968a2b3`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` registrou 36 aprovações e uma falha. O evento da sessão anterior definiu `isLoading=false` enquanto o perfil da sessão atual ainda estava pendente.
- **Correção** — em `src/contexts/AuthContext.tsx`, a conclusão assíncrona só atualiza o erro e o carregamento quando pertence ao evento mais recente. A regressão usa dois usuários sintéticos e consultas de perfil controladas no teste.
- **Aprovados** — teste direcionado (37/37), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase Auth em DEV e CI remoto. As verificações locais usaram mocks e dados sintéticos no cenário de regressão. Nenhum bloqueio à validação local.
- **Próxima ação** — quando houver contas sintéticas em DEV, verificar no navegador a transição entre sessões com a consulta de perfil lenta e confirmar a organização exibida.

## Ciclo autônomo — 2026-11-24 — aviso de tempo esgotado após restaurar a sessão

- **Tarefa única** — remover o aviso de inicialização quando a restauração da sessão termina após o limite global de 10 segundos. Branch `fix/persist-rbac-permissions`, HEAD inicial `1ae1300`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — o teste direcionado registrou 37 aprovações e uma falha. Com relógio simulado e dados sintéticos, o perfil foi carregado, mas o erro de tempo esgotado permaneceu.
- **Correção** — `src/contexts/AuthContext.tsx` limpa o aviso quando a inicialização termina e nenhum evento de autenticação mais recente assumiu o fluxo. `tests/auth-profile-loading.test.mjs` cobre a conclusão tardia.
- **Aprovados** — `node tests/auth-profile-loading.test.mjs` (38/38), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase Auth em DEV e CI remoto. Nenhum bloqueio à validação local.
- **Próxima ação** — com uma conta sintética em DEV, reproduzir no navegador uma restauração lenta e confirmar que o aviso desaparece quando o acesso à organização é restaurado.

## Ciclo autônomo — 2026-11-24 — erro de perfil durante a restauração da sessão

- **Tarefa única** — preservar a falha de consulta do perfil ao concluir a restauração inicial. Branch `fix/persist-rbac-permissions`, HEAD inicial `9db010c`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` registrou 38 aprovações e uma falha. Com relógio simulado e dados sintéticos, a consulta falhou após o aviso de tempo esgotado e a inicialização apagou a mensagem específica da falha.
- **Correção** — `src/contexts/AuthContext.tsx` limpa somente o aviso de tempo esgotado da inicialização. `tests/auth-profile-loading.test.mjs` cobre sucesso e falha tardios.
- **Aprovados** — teste direcionado (39/39), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase Auth em DEV e CI remoto. Nenhum bloqueio às verificações locais.
- **Próxima ação** — com uma conta sintética em DEV, verificar no navegador a mensagem exibida quando a consulta do perfil falha após o aviso de tempo esgotado.

## Ciclo autônomo — 2026-11-25 — rejeição tardia do vínculo por convite

- **Tarefa única** — preservar o acesso da sessão atual quando a solicitação de vínculo de um usuário anterior falha. Branch `fix/persist-rbac-permissions`, HEAD inicial `d99c94f`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` registrou 39 aprovações e uma falha. Com duas sessões sintéticas, a rejeição do vínculo da primeira apagou o perfil da segunda.
- **Correção** — `src/contexts/AuthContext.tsx` valida a sessão vigente também no tratamento da rejeição do vínculo. O teste verifica a preservação do usuário, perfil e organização atuais e a ausência de erro de inicialização.
- **Aprovados** — teste direcionado (40/40), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase Auth em DEV e CI remoto. O teste usou mocks e dados sintéticos. Nenhum bloqueio às verificações locais.
- **Próxima ação** — com contas sintéticas em DEV, verificar no navegador a troca de sessão enquanto o vínculo por convite está pendente e confirmar o perfil e a organização exibidos após a falha.

## Ciclo autônomo — 2026-11-25 — consulta de perfil após vínculo por convite

- **Tarefa única** — limitar a espera pela consulta de perfil após o vínculo por convite. Branch `fix/persist-rbac-permissions`, HEAD inicial `22ebc4f`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` registrou 40 aprovações e uma falha. Com relógio simulado e uma conta sintética, o vínculo retornou sucesso, mas a segunda consulta de perfil ficou pendente e o carregamento continuou ativo.
- **Correção** — `src/contexts/AuthContext.tsx` aplica à consulta de perfil o limite de 8 segundos, igual ao da solicitação de vínculo. Ao expirar, o fluxo encerra o carregamento e exibe o aviso existente de perfil indisponível para a conta convidada.
- **Aprovados** — teste direcionado (41/41), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase Auth em DEV e CI remoto. A regressão usa mocks e dados sintéticos. Nenhum bloqueio às verificações locais.
- **Próxima ação** — com uma conta sintética em DEV, simular a demora da consulta após o vínculo no navegador e confirmar que a interface sai do carregamento e mantém o acesso bloqueado até obter o perfil.

## Ciclo autônomo — 2026-11-25 — organização ativa na restauração da sessão

- **Tarefa única** — exigir que a organização indicada pelo perfil seja carregada antes de disponibilizar o perfil. Branch `fix/persist-rbac-permissions`, HEAD inicial `bb00446`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` registrou 41 aprovações e duas falhas. A restauração mantinha o perfil ativo quando a consulta da organização retornava erro ou nenhuma linha.
- **Correção** — `src/contexts/AuthContext.tsx` publica o perfil após carregar a organização indicada. Falhas nessa consulta usam o tratamento existente que limpa o acesso local e exibe a opção de tentar novamente. A primeira execução da suíte completa falhou no contrato de sanitização de logs. A versão final preserva o log sanitizado da consulta.
- **Aprovados** — teste direcionado (43/43), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase Auth em DEV e CI remoto. Os testes de regressão usaram mocks e contas sintéticas. Nenhum bloqueio à validação local.
- **Próxima ação** — com uma conta sintética em DEV, simular uma falha transitória na consulta da organização ao restaurar a sessão e verificar que a opção de tentar novamente recupera o acesso somente após a consulta bem-sucedida.

## Ciclo autônomo — 2026-11-26 — sincronização de permissões ao retornar à aba

- **Tarefa única** — recuperar a sincronização de permissões após uma consulta pendente. Branch `fix/persist-rbac-permissions`, HEAD inicial `748926f`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` registrou 43 aprovações e uma falha. Com relógio simulado, a consulta pendente impediu a segunda tentativa ao retornar à aba.
- **Correção** — `src/contexts/AuthContext.tsx` limita a espera a sete segundos e permite nova tentativa no próximo evento de foco ou visibilidade. O teste em `tests/auth-profile-loading.test.mjs` confirma que a lista vazia da segunda consulta é aplicada e que a resposta tardia da primeira não restaura a permissão revogada.
- **Aprovados** — teste direcionado (44/44), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase Auth em DEV e CI remoto. A regressão usou mocks e dados sintéticos. Nenhum bloqueio às verificações locais.
- **Próxima ação** — em um navegador com conta sintética em DEV, atrasar a consulta de permissões e confirmar que o retorno à aba dispara nova consulta após sete segundos.

## Ciclo autônomo — 2026-11-26 — prazo para configurar organização no cadastro

- **Tarefa única** — encerrar a espera pelo provisionamento de uma organização no cadastro com sessão imediata. Branch `fix/persist-rbac-permissions`, HEAD inicial `0d15212`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` registrou 44 aprovações e uma falha. Com relógio simulado e RPC pendente, o cadastro ainda não tinha retornado após oito segundos.
- **Correção** — `src/contexts/AuthContext.tsx` usa o prazo de oito segundos já adotado no carregamento do perfil. Ao expirar, o cadastro segue o tratamento existente, limpa o estado de autenticação local, solicita o encerramento da sessão e orienta a tentar entrar novamente. O teste usa mocks e dados sintéticos.
- **Aprovados** — teste direcionado (45/45), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. O prazo limita a espera no cliente. A RPC ainda pode concluir no servidor.
- **Próxima ação** — em DEV, com cadastro sintético, atrasar a resposta do provisionamento e verificar a recuperação pelo login quando a RPC concluir após o prazo.

## Ciclo autônomo — 2026-11-26 — encerramento de sessão inválida no login

- **Tarefa única** — limitar a espera pela limpeza de uma sessão rejeitada. Branch `fix/persist-rbac-permissions`, HEAD inicial `98f41d2`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` registrou 45 aprovações e uma falha. Com contas sintéticas e relógio simulado, o login ainda estava pendente após oito segundos porque o encerramento da sessão aguardava o provedor.
- **Correção** — `src/contexts/AuthContext.tsx` preserva a limpeza imediata do estado local e limita a espera pelo encerramento no provedor a oito segundos. Se o prazo expirar, registra a falha com log sanitizado e mantém o erro original do login.
- **Aprovados** — teste direcionado (46/46), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. O prazo limita a espera da interface. O encerramento no provedor pode concluir mais tarde. Nenhum bloqueio às verificações locais.
- **Próxima ação** — com conta sintética em DEV, atrasar a resposta do encerramento durante um login rejeitado e verificar o erro exibido, o estado da sessão e a recuperação no login seguinte.

## Ciclo autônomo — 2026-11-27 — prazo para logout manual

- **Tarefa única** — limitar a espera pelo Supabase Auth no logout manual. Branch `fix/persist-rbac-permissions`, HEAD inicial `05ab54d`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (46 aprovados, 1 falhou). Com relógio simulado e provedor pendente, o logout não retornava após oito segundos e a limpeza local ficava pendente.
- **Correção** — `src/contexts/AuthContext.tsx` aplica o prazo de oito segundos já adotado na limpeza de uma sessão inválida. Ao expirar, registra o erro sanitizado, retorna o erro de prazo e limpa usuário, sessão, perfil, organização ativa e permissões. A regressão usa apenas mocks e dados sintéticos.
- **Aprovados** — teste direcionado (47/47), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. O prazo limita a espera local. O encerramento no provedor pode concluir mais tarde. Nenhum bloqueio às verificações locais.
- **Próxima ação** — em navegador com conta sintética em DEV, atrasar a resposta do logout e conferir o estado de acesso local após o prazo e após recarregar a página.

## Ciclo autônomo — 2026-11-27 — limpeza local imediata no logout

- **Tarefa única** — limpar usuário e sessão assim que o logout é solicitado. Branch `fix/persist-rbac-permissions`, HEAD inicial `30cf142`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — a regressão em `tests/auth-profile-loading.test.mjs` observou usuário e sessão ainda presentes enquanto o provedor simulado aguardava.
- **Correção** — `src/contexts/AuthContext.tsx` limpa usuário e sessão junto com perfil, organização e permissões antes de aguardar o provedor. A regressão verifica a limpeza imediata e o erro após o prazo de oito segundos.
- **Aprovados** — teste direcionado (47/47), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. A regressão usou mocks e dados sintéticos. Nenhum bloqueio local.
- **Próxima ação** — com conta sintética em DEV, atrasar a resposta do logout e verificar a transição imediata da interface e o estado após recarregar a página.

## Ciclo autônomo — retorno ao login após erro de inicialização

- **Tarefa única** — corrigir “Voltar ao Login” na tela de erro de inicialização. Branch `fix/persist-rbac-permissions`, HEAD inicial `96dff1c`, árvore limpa. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (46 aprovados, 1 falhou). O erro de inicialização continuava presente ao solicitar logout com o provedor pendente. O App prioriza a tela desse erro.
- **Correção** — `src/contexts/AuthContext.tsx` limpa o erro de inicialização antes de aguardar o Supabase. A regressão em `tests/auth-profile-loading.test.mjs` verifica a limpeza imediata e após o prazo de oito segundos, com dados sintéticos e relógio simulado.
- **Aprovados** — teste direcionado (47/47), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — reproduzir o erro de inicialização no navegador em DEV com uma sessão sintética e confirmar que “Voltar ao Login” exibe o formulário enquanto o logout aguarda o provedor.

## Ciclo autônomo — 2026-11-28 — prazo na recuperação de senha

- **Tarefa única** — liberar o formulário de recuperação quando o Supabase Auth permanece pendente. Branch `fix/persist-rbac-permissions`, HEAD inicial `883a987`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (47 aprovados, 1 falhou). Com relógio simulado, a solicitação ainda não retornava após oito segundos.
- **Correção** — `src/contexts/AuthContext.tsx` aplica o prazo de oito segundos usado em outros fluxos de autenticação. O formulário recebe o erro pelo tratamento existente e informa que o email ainda pode chegar.
- **Aprovados** — teste direcionado (48/48), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. A regressão usou mocks e endereço sintético. Nenhum bloqueio local.
- **Próxima ação** — simular atraso na resposta de recuperação no navegador e confirmar a mensagem e a reativação do botão após o prazo.

## Ciclo autônomo — 2026-11-28 — prazo na atualização de senha

- **Tarefa única** — limitar a espera na troca e na redefinição de senha. Branch `fix/persist-rbac-permissions`, HEAD inicial `a03e05c`, árvore limpa. Skill continuous-improvement. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (48 aprovados, 1 falhou). Com relógio simulado, a atualização continuava pendente após oito segundos.
- **Correção** — `src/contexts/AuthContext.tsx` reutiliza o prazo de oito segundos no método compartilhado pelos dois formulários. A mensagem informa que o provedor ainda pode concluir a alteração.
- **Aprovados** — teste direcionado (49/49), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. A regressão usa provedor simulado e senha sintética. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — simular atraso no navegador com conta sintética e verificar a mensagem, a reativação do formulário e o comportamento após uma confirmação tardia.

## Ciclo autônomo — 2026-11-28 — descartar permissões pendentes após logout

- **Tarefa única** — proteger o estado local contra respostas obsoletas da sincronização de permissões. Branch `fix/persist-rbac-permissions`, HEAD inicial `2f217f9`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (49 aprovados, 1 falhou). Uma consulta de permissões iniciada antes do logout repôs permissões após a limpeza local, com o provedor ainda pendente.
- **Correção** — `src/contexts/AuthContext.tsx` só aplica a resposta se a geração de carregamento continuar válida. A regressão em `tests/auth-profile-loading.test.mjs` usa mocks e dados sintéticos.
- **Aprovados** — teste direcionado (50/50), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — no navegador com conta sintética em DEV, atrasar a consulta de permissões, sair e conferir que a resposta tardia não restaura permissões locais.

## Ciclo autônomo — 2026-11-29 — leitura inicial de sessão após logout

- **Tarefa única** — impedir que a resposta pendente de `getSession` restaure a sessão local depois do início do logout. Branch `fix/persist-rbac-permissions`, HEAD inicial `fecf1ad`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (50 aprovados, 1 falhou). A resposta tardia iniciou uma consulta de perfil enquanto o logout aguardava o provedor.
- **Correção** — `src/contexts/AuthContext.tsx` descarta a resposta da leitura inicial quando a geração de carregamento foi invalidada. A regressão em `tests/auth-profile-loading.test.mjs` usa mocks e dados sintéticos.
- **Aprovados** — teste direcionado (51/51), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. Nenhum bloqueio local.
- **Próxima ação** — validar no navegador, com conta sintética em DEV, que sair durante uma leitura inicial pendente mantém o usuário fora quando a resposta chega.

## Ciclo autônomo — 2026-11-29 — renovação de sessão durante logout

- **Tarefa única** — impedir que eventos com sessão restaurem o acesso local enquanto o logout está pendente. Branch `fix/persist-rbac-permissions`, HEAD inicial `d22a7b8`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (51 aprovados, 1 falhou). Com o logout pendente, o evento simulado `TOKEN_REFRESHED` iniciou uma consulta de perfil.
- **Correção** — `src/contexts/AuthContext.tsx` ignora eventos que carregam sessão enquanto houver uma solicitação de logout pendente. A regressão usa provedor simulado e dados sintéticos.
- **Aprovados** — teste direcionado (52/52), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — com uma conta sintética em DEV, simular a renovação da sessão enquanto o logout aguarda resposta e confirmar que a interface continua no login.

## Ciclo autônomo — 2026-11-29 — atualização manual durante logout

- **Tarefa única** — impedir que a atualização manual recupere a sessão enquanto o logout aguarda o provedor. Branch `fix/persist-rbac-permissions`, HEAD inicial `1582067`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (52 aprovados, 1 falhou). A atualização manual fez uma leitura de sessão durante o logout.
- **Correção** — `src/contexts/AuthContext.tsx` consulta o contador existente de logouts pendentes antes de iniciar a atualização. A regressão usa um provedor simulado e um usuário sintético.
- **Aprovados** — teste direcionado (53/53), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. Nenhum bloqueio local.
- **Próxima ação** — validar em navegador com conta sintética em DEV que uma tentativa de atualizar os dados durante um logout lento mantém a sessão local encerrada.

## Ciclo autônomo — 2026-11-30 — renovação durante descarte de sessão inválida

- **Tarefa única** — preservar o estado local limpo enquanto o provedor encerra uma sessão rejeitada. Branch `fix/persist-rbac-permissions`, HEAD inicial `154de71`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (53 aprovados, 1 falhou). Um evento simulado `TOKEN_REFRESHED` repôs usuário e sessão durante o descarte após um login com identificadores divergentes.
- **Correção** — `src/contexts/AuthContext.tsx` inclui o descarte no contador de encerramentos pendentes e libera o contador em `finally`. A regressão usa dados sintéticos e provedor simulado.
- **Aprovados** — teste direcionado (54/54), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. Nenhum bloqueio local.
- **Próxima ação** — reproduzir no navegador com provedor simulado e verificar que a renovação durante o descarte mantém a interface desautenticada.

## Ciclo autônomo — 2026-11-30 — carregamento local durante logout

- **Tarefa única** — encerrar o carregamento da autenticação assim que o logout limpa a sessão local. Branch `fix/persist-rbac-permissions`, HEAD inicial `ecf0161`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (53 aprovados, 1 falhou). Com a leitura inicial da sessão e o logout do provedor pendentes, o carregamento continuava ativo após a limpeza da sessão local.
- **Correção** — `src/contexts/AuthContext.tsx` zera o carregamento no início do logout. A regressão em `tests/auth-profile-loading.test.mjs` usa provedor simulado e dados sintéticos.
- **Aprovados** — teste direcionado (54/54), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — validar no navegador com provedor simulado se a tela de login aparece enquanto a leitura inicial e a resposta de logout continuam pendentes.

## Ciclo autônomo — 2026-12-01 — login por senha durante logout

- **Tarefa única** — impedir uma nova tentativa de login por senha enquanto o encerramento está pendente. Branch `fix/persist-rbac-permissions`, HEAD inicial `471e382`, árvore limpa. Skills bug-hunter e qa-automation. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (54 aprovados, 1 falhou). O teste com provedor simulado e dados sintéticos registrou uma chamada de login durante o logout, quando esperava zero.
- **Correção** — `src/contexts/AuthContext.tsx` usa o contador de encerramentos pendentes para devolver uma mensagem de nova tentativa antes de iniciar o login. A regressão confirma que o carregamento continua desligado e que uma tentativa após o encerramento chega ao provedor.
- **Aprovados** — teste direcionado (55/55), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — validar no navegador com provedor simulado que um logout lento produz a mensagem ao tentar entrar e que o formulário permite uma nova tentativa após a resposta.

## Ciclo autônomo — 2026-12-02 — cadastro por convite durante logout

- **Tarefa única** — impedir o início de um cadastro enquanto o encerramento da sessão está pendente. Branch `fix/persist-rbac-permissions`, HEAD inicial `e7b55db`, árvore limpa. Skills `bug-hunter` e `qa-automation`. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (55 aprovados, 1 falhou). Com um convite sintético e logout pendente, o mock recebeu uma chamada de cadastro quando o teste esperava zero.
- **Correção** — `src/contexts/AuthContext.tsx` usa o contador de encerramentos pendentes para devolver uma mensagem de nova tentativa antes de chamar o provedor. A regressão confirma que o cadastro pode chamar o provedor após o logout.
- **Aprovados** — teste direcionado (56/56), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — validar no navegador, com provedor simulado, que o formulário de convite exibe a mensagem durante um logout lento e aceita nova tentativa após a resposta.

## Ciclo autônomo — 2026-12-03 — troca de senha durante logout

- **Tarefa única** — impedir que a troca de senha chegue ao provedor enquanto o encerramento da sessão está pendente. Branch `fix/persist-rbac-permissions`, HEAD inicial `9ddd833`, árvore limpa. Skills `bug-hunter` e `qa-automation`. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (56 aprovados, 1 falhou). Com logout pendente, o provedor simulado recebeu uma chamada a `updateUser` quando o teste esperava zero.
- **Correção** — `src/contexts/AuthContext.tsx` usa o contador existente de encerramentos pendentes e devolve uma mensagem de nova tentativa. O teste usa dados sintéticos e confirma que uma tentativa após o logout volta a chegar ao provedor simulado.
- **Aprovados** — teste direcionado (57/57), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — validar no navegador, com provedor simulado, a mensagem do formulário de redefinição durante um logout pendente.

## Ciclo autônomo — 2026-12-04 — temporizador de inicialização após logout

- **Tarefa única** — impedir que a inicialização anterior volte a exibir um erro depois do logout. Branch `fix/persist-rbac-permissions`, HEAD inicial `153f010`, árvore limpa. Skills `bug-hunter` e `qa-automation`. Os cinco documentos operacionais de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (57 aprovados, 1 falhou). Com a consulta inicial de perfil pendente, o temporizador de dez segundos recolocou o erro de inicialização após o logout.
- **Correção** — em `src/contexts/AuthContext.tsx`, o temporizador e a conclusão da inicialização só atualizam o estado enquanto o carregamento continua válido. A regressão usa provedor simulado, relógio simulado e dados sintéticos.
- **Aprovados** — teste direcionado (58/58), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — atrasar a consulta inicial de perfil no navegador com provedor simulado, sair antes do prazo e confirmar que o formulário de login permanece visível após dez segundos.

## Ciclo autônomo — 2026-12-04 — sincronização antiga durante novo login

- **Tarefa única** — preservar o carregamento de um novo login quando uma sincronização de sessão anterior ao logout termina. Branch `fix/persist-rbac-permissions`, HEAD inicial `419d682`, árvore limpa. Skills `bug-hunter` e `qa-automation`. Os cinco documentos de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (58 aprovados, 1 falhou). Com provedor simulado e dados sintéticos, uma consulta de perfil iniciada por `TOKEN_REFRESHED` terminou após o logout e desligou o carregamento enquanto o novo login ainda aguardava resposta.
- **Correção** — `src/contexts/AuthContext.tsx` verifica a geração do carregamento antes de aplicar o erro ou finalizar a sincronização. O teste de regressão confirma que o carregamento só termina com a resposta do novo login nesse cenário.
- **Aprovados** — teste direcionado (59/59), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — validar no navegador, com provedor simulado, que o formulário mantém o indicador de carregamento até a resposta do novo login nessa sequência.

## Ciclo autônomo — 2026-12-04 — resposta de login após logout

- **Tarefa única** — descartar a resposta de um login por senha cancelado pelo logout. Branch `fix/persist-rbac-permissions`, HEAD inicial `8d38629`, árvore limpa. Skills `bug-hunter` e `qa-automation`. Os cinco documentos de raiz indicados no OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (59 aprovados, 1 falhou). O provedor simulado respondeu depois do logout e acionou uma consulta de perfil quando o esperado era zero.
- **Correção** — `src/contexts/AuthContext.tsx` identifica cada tentativa de login e a invalida ao sair. A resposta tardia retorna cancelamento e a tentativa anterior deixa de controlar o carregamento. A regressão usa mocks e dados sintéticos.
- **Aprovados** — teste direcionado (60/60), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, eventos reais do Supabase Auth e CI remoto. A regressão verifica a resposta da chamada no contexto React. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — no navegador com provedor simulado, atrasar a resposta do login, concluir o logout e conferir se o formulário permanece visível após a resposta tardia.

## Ciclo autônomo — 2026-12-05 — resposta de cadastro após logout

- **Tarefa única** — descartar no contexto de autenticação o resultado de um cadastro iniciado antes do logout. Branch `fix/persist-rbac-permissions`, HEAD inicial `7751722`, árvore limpa. Skills `bug-hunter` e `qa-automation`. Os cinco documentos operacionais de raiz citados em OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (60 aprovados, 1 falhou). Com convite sintético, a resposta tardia do provedor iniciou uma consulta de perfil após o logout.
- **Correção** — `src/contexts/AuthContext.tsx` invalida a continuação local do cadastro ao iniciar o logout. A mensagem informa que o provedor ainda pode ter criado a conta. A regressão usa provedor simulado e dados sintéticos.
- **Aprovados** — teste direcionado (61/61), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, eventos reais do Supabase Auth e CI remoto. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — simular no navegador uma resposta tardia de cadastro e um evento de autenticação do provedor após o logout, verificando se o formulário permanece visível.

## Ciclo autônomo — 2026-12-05 — resposta de troca de senha após logout

- **Tarefa única** — evitar confirmação local de troca de senha quando a resposta do provedor chega após o logout. Branch `fix/persist-rbac-permissions`, HEAD inicial `e66d05b`, árvore limpa. Skills `bug-hunter` e `qa-automation`. Os cinco documentos operacionais de raiz citados em OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (61 aprovados, 1 falhou). O provedor simulado confirmou a troca após o logout e o contexto devolveu sucesso.
- **Correção** — `src/contexts/AuthContext.tsx` usa a versão de logout existente para descartar a resposta tardia e informar que o provedor ainda pode ter concluído a alteração. A regressão em `tests/auth-profile-loading.test.mjs` usa dados sintéticos.
- **Aprovados** — teste direcionado (62/62), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, eventos reais do Supabase Auth e CI remoto. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — simular no navegador uma resposta tardia de troca de senha após o logout e verificar que a interface não exibe confirmação de sucesso.

## Ciclo autônomo — 2026-12-05 — prazo de resposta no login por senha

- **Tarefa única** — liberar o formulário quando o provedor de autenticação deixa o login pendente. Branch `fix/persist-rbac-permissions`, HEAD inicial `32f777c`, árvore limpa. Skills `bug-hunter` e `qa-automation`. Os cinco documentos operacionais de raiz citados em OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (62 aprovados, 1 falhou). Com relógio e provedor simulados, a chamada seguia pendente após oito segundos.
- **Correção** — `src/contexts/AuthContext.tsx` reutiliza o prazo de oito segundos dos outros fluxos de autenticação. O teste em `tests/auth-profile-loading.test.mjs` confirma o erro de tempo limite e o fim do carregamento usando dados sintéticos.
- **Aprovados** — teste direcionado (63/63), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. O prazo limita a espera local e a solicitação ao provedor pode continuar. Nenhum bloqueio local.
- **Próxima ação** — simular no navegador o atraso do login, conferir a reativação do formulário e verificar o comportamento se o provedor emitir um evento de sessão após o prazo.

## Ciclo autônomo — 2026-12-06 — prazo de resposta no cadastro por convite

- **Tarefa única** — limitar a espera local pelo provedor no cadastro por convite. Branch `fix/persist-rbac-permissions`, HEAD inicial `b1b810c`, árvore limpa. Skills `bug-hunter` e `qa-automation`. Os cinco documentos operacionais de raiz citados em OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (63 aprovados, 1 falhou). Com relógio e provedor simulados, o cadastro seguia sem resposta após oito segundos.
- **Correção** — `src/contexts/AuthContext.tsx` reutiliza o prazo de oito segundos do login. O erro informa que a conta ainda pode ter sido criada. A regressão em `tests/auth-profile-loading.test.mjs` usa convite sintético.
- **Aprovados** — teste direcionado (64/64), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. A operação no provedor pode continuar após o prazo local. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — simular no navegador um cadastro por convite com resposta tardia e verificar a mensagem, a reativação do formulário e o comportamento se o provedor emitir um evento de sessão após o prazo.

## Ciclo autônomo — 2026-12-06 — recuperação de senha durante logout

- **Tarefa única** — impedir que uma nova solicitação de recuperação de senha chegue ao provedor enquanto o logout está pendente. Branch `fix/persist-rbac-permissions`, HEAD inicial `7753afa`, árvore limpa. Skills `bug-hunter` e `qa-automation`. Os cinco documentos operacionais de raiz citados em OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (64 aprovados, 1 falhou). O provedor simulado recebeu uma chamada de recuperação durante o logout, quando o teste esperava zero.
- **Correção** — `src/contexts/AuthContext.tsx` usa o contador de encerramentos pendentes para pedir nova tentativa antes de chamar o provedor. A regressão em `tests/auth-profile-loading.test.mjs` usa e-mail sintético e confirma que uma solicitação após o logout chega ao provedor simulado.
- **Aprovados** — teste direcionado (65/65), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. Nenhum bloqueio local.
- **Próxima ação** — com provedor simulado no navegador, confirmar que o formulário exibe a mensagem durante um logout lento e permite solicitar a recuperação após a saída.

## Ciclo autônomo — 2026-12-06 — resposta de recuperação de senha após logout

- **Tarefa única** — descartar o resultado local de uma recuperação de senha quando o logout ocorre antes da resposta do provedor. Branch `fix/persist-rbac-permissions`, HEAD inicial `224329b`, árvore limpa. Skills `bug-hunter` e `qa-automation`. Os cinco documentos operacionais de raiz citados em OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/auth-profile-loading.test.mjs` (65 aprovados, 1 falhou). O provedor simulado respondeu após o logout e o contexto devolveu sucesso.
- **Correção** — `src/contexts/AuthContext.tsx` usa a versão de logout existente para descartar a resposta tardia. A mensagem informa que o e-mail ainda pode chegar. A regressão em `tests/auth-profile-loading.test.mjs` usa e-mail sintético.
- **Aprovados** — teste direcionado (66/66), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, entrega de e-mail pelo Supabase e CI remoto. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — com provedor simulado no navegador, concluir o logout antes da resposta de recuperação e verificar que o formulário não exibe confirmação de envio.

## Ciclo autônomo — 2026-12-07 — endereço exibido na recuperação de senha

- **Tarefa única** — corrigir a confirmação da recuperação quando o endereço do formulário muda durante a solicitação. Branch `fix/persist-rbac-permissions`, HEAD inicial `a3deef5`, árvore limpa. Skills `bug-hunter` e `qa-automation`. Os cinco documentos operacionais de raiz citados em OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/password-reset-feedback.test.mjs` (3 aprovados, 1 falhou). Com resposta pendente e dois endereços sintéticos, a confirmação exibiu o endereço editado após o envio.
- **Correção** — `src/pages/public/ForgotPasswordPage.tsx` guarda o endereço enviado quando o provedor aceita a solicitação. `tests/password-reset-feedback.test.mjs` simula a edição durante a espera e verifica o endereço renderizado.
- **Aprovados** — teste direcionado (4/4), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, entrega de e-mail e CI remoto. Nenhum bloqueio local.
- **Próxima ação** — confirmar no navegador, com provedor simulado, que a edição durante uma resposta lenta não altera o endereço exibido na confirmação.

## Ciclo autônomo — 2026-12-07 — validação no navegador da recuperação de senha

- **Tarefa única** — verificar em `/recuperar-senha` se o endereço enviado permanece na confirmação após editar o campo durante uma resposta pendente. Branch `fix/persist-rbac-permissions`, HEAD inicial `958116b`, árvore limpa. Skill `browser-testing`. Os cinco documentos operacionais de raiz citados em OBRAMAXAUTO estavam ausentes.
- **Bloqueado** — o roteiro temporário com Chromium e provedor HTTP simulado não iniciou o servidor Vite. A tentativa de escutar em `127.0.0.1:43142` falhou com `EPERM` e a solicitação de execução fora da sandbox foi rejeitada com `approval request failed`. Nenhuma asserção de navegador foi executada. Nenhuma alteração no aplicativo.
- **Aprovados** — `npm test` (53/53 arquivos), `npm run lint` e `npm run build`.
- **Não verificados** — entrega de e-mail pelo Supabase e CI remoto.
- **Próxima ação** — executar a validação em ambiente que permita Chromium e servidor loopback. Reter a resposta de `POST /auth/v1/recover`, editar o e-mail sintético e liberar HTTP 200. Conferir se a confirmação exibe o endereço do corpo da requisição.

## Ciclo autônomo — 2026-12-08 — envios simultâneos na recuperação de senha

- **Tarefa única** — evitar solicitações de recuperação concorrentes na mesma instância do formulário. Branch `fix/persist-rbac-permissions`, HEAD inicial `974e5d9`, árvore limpa. Skills `bug-hunter` e `qa-automation`. Os cinco documentos operacionais de raiz citados em OBRAMAXAUTO estavam ausentes.
- **Falhou antes da correção** — `node tests/password-reset-feedback.test.mjs` (4 aprovados, 1 falhou). Dois eventos de envio chamaram a recuperação simulada duas vezes enquanto a primeira resposta estava pendente.
- **Correção** — `src/pages/public/ForgotPasswordPage.tsx` bloqueia novos envios enquanto aguarda a resposta e libera nova tentativa ao concluir. O teste usa e-mail sintético e confirma nova tentativa após falha.
- **Aprovados** — teste direcionado (5/5), `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — navegador, Supabase DEV e CI remoto. Nenhum bloqueio nas verificações locais.
- **Próxima ação** — no navegador com provedor simulado, manter a primeira resposta pendente, disparar dois eventos de envio e conferir que só uma requisição é emitida. Responder com erro e verificar a nova tentativa.

## Ciclo autônomo — 2026-12-08 — validação no navegador de envios simultâneos

- **Tarefa única** — verificar em `/recuperar-senha` o envio duplicado com resposta pendente e a nova tentativa após erro. Branch `fix/persist-rbac-permissions`, HEAD inicial `dfc45e0`, árvore limpa. Skill `browser-testing`. Os cinco documentos operacionais de raiz citados em OBRAMAXAUTO estavam ausentes.
- **Bloqueado** — a sondagem do servidor TCP em `127.0.0.1` retornou `EPERM`. A revisão automática rejeitou a execução fora da sandbox com `approval request failed`. Chromium estava disponível, mas nenhuma asserção de navegador foi executada. Apenas este registro foi alterado.
- **Aprovados** — `npm test` (53/53 arquivos), `npm run lint`, `npm run build` e `git diff --check`.
- **Não verificados** — Supabase DEV, entrega de e-mail e CI remoto.
- **Próxima ação** — em ambiente com loopback disponível, abrir a rota no Chromium com provedor simulado, manter a primeira resposta pendente, disparar dois envios e verificar uma única requisição. Responder com erro e verificar que um novo envio chega ao provedor.
