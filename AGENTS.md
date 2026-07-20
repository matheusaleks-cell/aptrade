<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Documentação obrigatória do sistema

Este projeto mantém um documento único e completo da plataforma em `CONTEXTO_PROJETO.md` (stack, modelo de dados, todas as rotas/telas, todas as server actions, regras de negócio, fluxos ponta-a-ponta e débito técnico conhecido).

**Regra imutável:** toda vez que uma nova função, tela, server action, modelo Prisma ou regra de negócio for adicionada, alterada de forma significativa ou removida, `CONTEXTO_PROJETO.md` DEVE ser atualizado na mesma tarefa/commit. Edite a seção relevante em vez de duplicar conteúdo — o documento deve permanecer uma fonte única e coesa, não um changelog.
