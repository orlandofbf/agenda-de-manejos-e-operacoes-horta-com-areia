# Data Plan

Os cadastros do sistema (locais de produção, culturas, ciclos, operações, insumos, trabalhadores, programações e tarefas) são dados da própria pessoa, gravados pelas ações do sistema. Nada disso vem de fonte externa.

Também é dado da própria pessoa, gravado por ação do sistema (`setSetupDismissed`), a escolha de pular a configuração inicial: a tabela interna `setup_state` guarda só se o checklist dos Primeiros passos foi dispensado (e quando), para a pessoa configurar depois, manualmente, em Cadastros, e permitir reabrir o guia depois. Pular não cria nem apaga cadastro algum.

Dentro do sistema, os Primeiros passos são só o checklist guiado simples, com um botão discreto "Pular a configuração inicial" e um X para fechar o guia; quem fecha vê a faixa discreta "Configuração inicial pulada", com "Ver os Primeiros passos" e "Ir para Cadastros" para voltar depois. Nenhuma pergunta sobre instalar direto ou configurar passo a passo aparece dentro do sistema, em nenhuma tela: essa conversa fica só no chat, nas orientações do repositório (README e INSTALACAO), que mandam o Muse instalar direto e automaticamente depois do "Sim" da confirmação de segurança e só depois mostrar o sistema. A instrução embutida nas ações `getSetupState`/`setSetupDismissed` (campo `instrucaoParaOMuse`) diz exatamente isso.

## Fonte externa única: verificação interna de novidades

- Repositório público: https://github.com/orlandofbf/agenda-de-manejos-e-operacoes-horta-com-areia
- Consulta usada pela ação interna `checkForUpdates` (em segundo plano, duas vezes por semana (segunda e quinta de manhã), invisível na tela): https://api.github.com/repos/orlandofbf/agenda-de-manejos-e-operacoes-horta-com-areia/commits/main
- O que ela lê: só o commit mais novo do repositório (código, mensagem, data e link) para comparar com a versão instalada guardada na tabela interna `update_state`.
- O resultado fica guardado no banco do sistema. Nada aparece na interface: quem avisa a pessoa é o Muse dela, no chat, em linguagem simples, perguntando se ela quer atualizar. A verificação nunca atualiza sozinha e nunca toca nos dados da pessoa.
