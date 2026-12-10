# Data Plan

Os cadastros do sistema (locais de produção, culturas, ciclos, operações, insumos, trabalhadores, tarefas rotineiras e tarefas) são dados da própria pessoa, gravados pelas ações do sistema. Nada disso vem de fonte externa.

Também é dado da própria pessoa, gravado por ação do sistema (`setSetupDismissed`), a escolha de pular a configuração inicial: a tabela interna `setup_state` guarda só se o checklist dos Primeiros passos foi dispensado (e quando), para a pessoa configurar depois, manualmente, em Cadastros, e permitir reabrir o guia depois. Pular não cria nem apaga cadastro algum.

Exceção pedida pelo dono: os 5 tipos de operação modelo — Aplicação de defensivo, Aplicação foliar, Sanitização e desinfecção, Irrigação e Colheita — já nascem cadastrados, sem a pessoa precisar cadastrar um por um (vale também para quem instala do zero pelo GitHub, pois a semeadura está no código da ação `getCatalog`, não nos dados). A semeadura acontece uma única vez, marcada na tabela interna `operation_type_seed_state`: cria só os que faltam, comparando por nome sem acento/maiúscula, preserva os tipos que a pessoa já cadastrou (não duplica nem sobrescreve) e, depois de semeada, deletar ou desativar qualquer um deles em Cadastros é definitivo — ele não volta sozinho. Nenhum outro cadastro é criado automaticamente.

Dentro do sistema, os Primeiros passos são só o checklist guiado simples, com um botão discreto "Pular a configuração inicial" e um X para fechar o guia; quem fecha vê a faixa discreta "Configuração inicial pulada", com "Ver os Primeiros passos" e "Ir para Cadastros" para voltar depois. Nenhuma pergunta sobre instalar direto ou configurar passo a passo aparece dentro do sistema, em nenhuma tela: essa conversa fica só no chat, nas orientações do repositório (README e INSTALACAO), que mandam o Muse instalar direto e automaticamente depois do "Sim" da confirmação de segurança e só depois mostrar o sistema. A instrução embutida nas ações `getSetupState`/`setSetupDismissed` (campo `instrucaoParaOMuse`) diz exatamente isso.

## Previsão do tempo: Open-Meteo, com a localização da própria pessoa

- Serviço: Open-Meteo (https://open-meteo.com), gratuito, sem login nem chave.
- Geocodificação da cidade: https://geocoding-api.open-meteo.com/v1/search (a ação `getWeather` busca a cidade que a pessoa preencheu, prefere resultado no Brasil e casa o estado/UF com o `admin1` retornado).
- Previsão: https://api.open-meteo.com/v1/forecast (temperatura atual/mínima/máxima, umidade do ar, vento e chuva de hoje e amanhã, nas coordenadas resolvidas).
- A localização NÃO é fixa no código nem vem preenchida: são os campos `city`/`state` do cadastro do Local de produção (em Cadastros), vazios por padrão, preenchidos por quem usa o sistema depois de instalar. As coordenadas resolvidas ficam guardadas no próprio cadastro (`latitude`/`longitude`/`resolved_location`) e são limpas quando a cidade ou o estado muda.
- Sem cidade preenchida, nenhuma busca é feita: o Painel do dia mostra só o aviso "Configure a localização do local de produção em Cadastros para ver a previsão do tempo", sem erro e sem nenhum dado inventado.

## Fonte externa: verificação interna de novidades

- Repositório público: https://github.com/orlandofbf/agenda-de-manejos-e-operacoes-horta-com-areia
- Consulta usada pela ação interna `checkForUpdates` (em segundo plano, duas vezes por semana (segunda e quinta de manhã), invisível na tela): https://api.github.com/repos/orlandofbf/agenda-de-manejos-e-operacoes-horta-com-areia/commits/main
- O que ela lê: só o commit mais novo do repositório (código, mensagem, data e link) para comparar com a versão instalada guardada na tabela interna `update_state`.
- O resultado fica guardado no banco do sistema. Nada aparece na interface: quem avisa a pessoa é o Muse dela, no chat, em linguagem simples, perguntando se ela quer atualizar. A verificação nunca atualiza sozinha e nunca toca nos dados da pessoa.
