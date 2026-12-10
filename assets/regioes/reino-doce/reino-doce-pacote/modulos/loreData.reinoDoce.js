/**
 * Lore do Reino Doce (Bloco 404): história, facções, rivalidades, segredos, pessoas e lugares + falas por situação.
 * Dados puros (sem lógica): edite à vontade. entries[id] = [categoria, título, texto, pré-requisitos?]
 * Um segredo só é liberado depois que os pré-requisitos já foram descobertos (peças que se encaixam).
 * Falas: [quando, texto, entradaDoCódice?, exige?]  quando: any | day | night | dawn | dusk | rain | storm | snow | mist | blackout | fog | alarm | boom | slime | rainbow | festa | zombie
 */
const loreData = {
  cats: ['História', 'Facções', 'Rivalidades', 'Segredos', 'Pessoas', 'Lugares'],
  entries: {
    cratera: [0, 'A Cratera Doce', 'Antes do reino, uma estrela de caramelo caiu aqui e cristalizou o vale inteiro em açúcar. O Núcleo, um coração de açúcar vivo, ainda pulsa sob o castelo.'],
    guardioes: [0, 'Os Guardiões de Goma', 'Gigantes de goma que já estavam no vale quando os primeiros habitantes chegaram. Ninguém sabe quem os fez. Dormem de madrugada e acordam quando o reino corre perigo.'],
    gumbald: [0, 'O Rei Gumbald', 'Primeiro soberano, amado e ambicioso. Prometeu aos súditos vida eterna em forma de doce. A promessa quase custou o reino.'],
    pegajosidade: [0, 'A Grande Pegajosidade', 'O “Chiclete Eterno” de Gumbald escapou e prendeu bairros inteiros em goma por semanas. Os que ficaram presos até hoje são chamados de Esticados.', ['gumbald']],
    regencia: [0, 'A Regência da Princesa Jujuba', 'Depois de Gumbald, a jovem cientista assumiu a coroa. Trouxe o laboratório, a luz elétrica, o trem e o Caminho das Tortas. Também trouxe segredos.'],
    estrela: [0, 'A Festa da Estrela', 'Todo ano, no aniversário da queda da estrela, o reino acende fogos, solta balões e faz o Concurso do Bolo Real.'],
    bloco404: [0, 'O Bloco 404', 'Quando ninguém olha, o reino adormece dobrado dentro de um bloco de açúcar: o Bloco 404. Os habitantes chamam isso de “o Erro Doce” e juram que sonham com visitantes.'],
    guilda: [1, 'Guilda dos Confeiteiros', 'Padeiros e confeiteiros tradicionalistas. Guardam as receitas antigas e desconfiam das máquinas do laboratório, que fazem doce sem pedir licença.'],
    azedos: [1, 'Liga dos Azedos', 'Habitantes de sabor azedo, afastados do castelo desde a Pegajosidade e confinados ao Beco Azedo. Exigem uma cadeira no Conselho.'],
    hortela: [1, 'Ordem de Hortelã', 'Confraria discreta que cuida do cemitério. Acredita que todo açúcar deve voltar à terra. Seus encontros são à meia-noite.'],
    exercito: [1, 'Os Soldados-Banana', 'O exército do reino. Atrapalhados, orgulhosos e leais. Controlam o quartel e o calabouço.'],
    delegacia: [1, 'A Delegacia', 'Guardas civis que cuidam das ruas. Disputam jurisdição com o exército há décadas.'],
    conselho: [1, 'O Conselho Doce', 'Reúne a Princesa, a Guilda e o Exército. Os Azedos e a Ordem não têm assento, e sabem disso.', ['guilda']],
    bolo_real: [2, 'Padaria x Rosquinhas', 'Dona Marzipã e Seu Glacê disputam o Bolo Real há onze anos. Já houve sabotagem de fermento, sumiço de granulado e uma briga de confeitos na praça.'],
    jurisdicao: [2, 'Exército x Delegacia', 'Quem prende quem? Quem cuida do calabouço? Ninguém concorda, e os ladrões agradecem.'],
    etica: [2, 'Hospital x Laboratório', 'A Dra. Anis acusa o laboratório de testar poções sem avisar. O laboratório diz que são “ajustes de bem-estar”.'],
    tarifa: [2, 'O trem e o Duque', 'O Duque das Nozes cobra taxa por cada vagão que passa pelo seu ducado. A Princesa chama isso de “extorsão crocante”.'],
    exp47: [3, 'Experimento nº 47', 'A Princesa tentou “deixar tudo ainda mais doce”. O resultado fez metade do reino brilhar por três dias. Os registros foram queimados.', ['regencia']],
    cela13: [3, 'A Cela 13', 'Não consta em nenhum registro. Há quem jure ouvir alguém mascando goma lá dentro, de madrugada.', ['gumbald', 'exercito']],
    fonte: [3, 'Sob a fonte', 'Os Esticados não foram libertados, foram guardados. Uma câmara sob a fonte da praça mantém o que sobrou de Gumbald.', ['pegajosidade']],
    ala_doce: [3, 'A Ala Doce do Hospital', 'Selada há anos. Lá ficam pacientes em estase, esperando uma cura que o laboratório prometeu e nunca entregou.', ['etica']],
    nucleo: [3, 'O Núcleo pulsa', 'Cada explosão no laboratório faz o Núcleo pulsar mais forte. É dele que vem o Açúcar Cru que vira zumbi de bala.', ['cratera']],
    rito: [3, 'O rito da meia-noite', 'A Ordem de Hortelã não cultua os mortos. Ela alimenta o chão com açúcar para que o Núcleo não acorde de vez.', ['hortela', 'nucleo']],
    torta0: [3, 'A Torta nº 0', 'Receita sem nome da Tartorium. Quem comeu virou pedra por um dia. A torta vermelha é só um aviso.'],
    lago: [3, 'O Lago Butterscotch', 'Quem mergulha lembra de coisas que nunca viveu. O pescador Tio Pudim sumiu há três meses; o barco foi achado com uma carta.'],
    carta_azeda: [3, 'A carta azeda', 'Dona Tamarina guarda uma carta de Gumbald prometendo terras aos Azedos. A Guilda diz que é falsa. A Princesa nunca a leu.', ['azedos', 'gumbald']],
    pacto: [3, 'O pacto do Duque', 'O Duque das Nozes paga em segredo ao Exército para fingir que o trem é só trem.', ['tarifa', 'exercito']],
    marzipa: [4, 'Dona Marzipã', 'Padeira-chefe e orgulho da Guilda. Acorda às quatro, xinga o forno e nunca perdeu uma receita.'],
    glace: [4, 'Seu Glacê', 'Confeiteiro das Rosquinhas. Sonha em vencer o Bolo Real e treina a cobertura às escondidas.'],
    caramelo: [4, 'Mestre Caramelo', 'Dono da Taverna Doce. Vende rumores como quem vende refri de raiz: um por um.'],
    banana_ferro: [4, 'Sargento Banana-de-Ferro', 'Sargento do Exército. Nunca tropeçou em público (diz ele).'],
    pitanga: [4, 'Cabo Pitanga', 'Soldado desastrado de bom coração. Já prendeu o próprio chapéu duas vezes.'],
    menta: [4, 'Delegada Menta', 'Chefe da Delegacia. Fria, metódica e cansada de dividir calçada com o Exército.'],
    anis: [4, 'Dra. Anis', 'Médica-chefe do Hospital. Guarda as chaves da Ala Doce no bolso do jaleco.'],
    fermento: [4, 'Dr. Fermento', 'Assistente do laboratório. Vive nervoso desde que apertou o botão errado.'],
    tamarina: [4, 'Dona Tamarina', 'Líder da Liga dos Azedos. Voz rouca, memória longa e uma carta que ninguém quer ler.'],
    pudim: [4, 'Tio Pudim', 'Pescador do lago. Desapareceu. Seus anzóis ainda balançam no cais.'],
    alcacuz: [4, 'Frei Alcaçuz', 'Coveiro e membro da Ordem de Hortelã. Fala baixo, planta bem.'],
    pirueta: [4, 'Professora Pirueta', 'Ensina a Pré-escola a contar de balinha em balinha. Já ouviu coisas que crianças não deviam ouvir.'],
    bala_azeda: [4, 'Curador Bala-Azeda', 'Guarda o museu e as histórias que o reino prefere esquecer.'],
    cacau: [4, 'Madame Cacau', 'Chocolatier. Jura que o chocolate fala, e que às vezes mente.'],
    vapor: [4, 'Maquinista Vapor', 'Conduz o trem. Conhece todas as paradas e todos os vagões “sem nota”.'],
    pipoca: [4, 'Aprendiz Pipoca', 'Criança curiosa que anda onde não deve e sabe mais que adulto.'],
    pavio: [4, 'Zelador Pavio', 'Acende e apaga os lampiões. Já viu coisas à meia-noite que não conta nem pra lanterna.'],
    praca: [5, 'A Praça do Mercado', 'Centro da vida do reino. Sob a fonte, dizem, há mais do que canos.'],
    castelo: [5, 'O Castelo', 'Sede da Regência. A torre do relógio nunca atrasou, o que preocupa os relojoeiros.'],
    calabouco: [5, 'O Calabouço', 'Prisão do exército. A fila de celas termina em uma porta que não aparece nos mapas.'],
    cemiterio: [5, 'O Cemitério', 'Lápides de glacê e lanternas à noite. A Ordem de Hortelã cuida de cada uma.'],
    taverna: [5, 'A Taverna Doce', 'Onde soldados, azedos e confeiteiros bebem na mesma noite e nunca na mesma mesa.'],
    museu: [5, 'O Museu de História Natural', 'Guarda ossos de bengala, retratos de reis e um livro trancado por um cadeado de pirulito.'],
    tartorium: [5, 'O Tartorium Real', 'Fábrica das tortas reais. O tubo de vidro leva as encomendas para fora do vale.']
  },
  boards: {
    praca: { title: 'Mural da Praça', pages: [
      { x: 'CONCURSO DO BOLO REAL: inscrições abertas! Padaria e Rosquinhas, comportem-se. A Prefeitura não paga fiança.', u: ['bolo_real', 'estrela'] },
      { x: 'PROCURA-SE: Tio Pudim, pescador. Visto pela última vez no cais do Lago Butterscotch. Recompensa em balas.', u: ['lago', 'pudim'] },
      { x: 'LIGA DOS AZEDOS convoca assembleia no Beco Azedo. Pauta: uma cadeira no Conselho. Traga limão.', u: ['azedos', 'conselho'] },
      { x: 'AVISO DA REGÊNCIA: o laboratório fará “testes de rotina”. Em caso de cheiro estranho, ignore.', u: ['regencia'] }] },
    quartel: { title: 'Avisos do Quartel', pages: [
      { x: 'ESCALA: pelotão do dia sai às 6h, pelotão da noite às 18h. Quem tropeçar na saída lava as lanças.', u: ['exercito'] },
      { x: 'O CALABOUÇO É JURISDIÇÃO DO EXÉRCITO. Delegacia, não insistam. — Sgt. Banana-de-Ferro', u: ['jurisdicao', 'delegacia'] },
      { x: 'PROIBIDO comentar a Cela 13. Quem perguntar vai limpar as latrinas por um mês.', u: ['cela13'] }] },
    castelo: { title: 'Decreto Real', pages: [
      { x: 'Por ordem da Regente: o Conselho Doce reúne-se às 9h. Faltas serão registradas em caramelo.', u: ['conselho', 'regencia'] },
      { x: 'Fica proibido tocar o Núcleo sem autorização. (Parágrafo apagado a pedido da Regente.)', u: ['cratera'] }] },
    cemiterio: { title: 'Placa de pedra', pages: [
      { x: 'Aqui o açúcar retorna à terra. Visitas só de dia. Perguntas, só ao coveiro.', u: ['hortela', 'cemiterio'] },
      { x: 'Gravado a fundo: “Ele ainda dorme. Não o acordem com doçura demais.”', u: ['rito'] }] },
    estacao: { title: 'Tabela de Trens', pages: [
      { x: 'Trem do Ducado: 7h, 9h, 11h... Taxa de passagem: 12 nozes por vagão. (Reclamar com o Duque.)', u: ['tarifa'] },
      { x: 'Vagões sem nota fiscal devem ser deixados na plataforma 3. Ninguém sabe qual é a plataforma 3.', u: ['pacto'] }] }
  },
  notables: {
    marzipa: { name: 'Dona Marzipã', role: 'padeira', faction: 'guilda', match: { job: 'Padaria' }, lines: [
      ['any', 'Aqui o pão levedou antes de o reino ter nome. A Guilda não esquece receita, querido.', 'guilda'],
      ['day', 'O forno está bravo hoje. O Seu Glacê deve ter rogado praga lá das Rosquinhas.', 'bolo_real'],
      ['rain', 'Chuva é bom pro fermento e péssimo pra clientela.', ''],
      ['night', 'Acordo às quatro. Quem dorme demais perde o melhor pão de mel.', 'marzipa'],
      ['blackout', 'Sem luz o forno esfria! Se o laboratório estragou meu bolo, eu mesma vou lá.', 'etica'],
      ['festa', 'Esse Bolo Real é meu este ano. Sem sabotagem, Glacê!', 'bolo_real']] },
    glace: { name: 'Seu Glacê', role: 'confeiteiro', faction: 'guilda', match: { job: 'Rosquinhas' }, lines: [
      ['any', 'Treino cobertura no escuro. A Marzipã não pode ver minha técnica.', 'bolo_real'],
      ['day', 'Onze anos de Bolo Real. Este é o ano. Eu sinto no glacê.', 'glace'],
      ['alarm', 'De novo o laboratório! Meu glacê vai derreter com esse barulho!', ''],
      ['rain', 'Rosquinha e chuva se dão bem. Calda extra hoje!', '']] },
    caramelo: { name: 'Mestre Caramelo', role: 'taverneiro', faction: 'civis', match: { idx: 11 }, lines: [
      ['any', 'Um rumor por uma balinha. Dois, se for com recheio.', 'taverna'],
      ['night', 'À noite a taverna fala. Soldado, azedo, confeiteiro... cada um paga com um segredo.', 'caramelo'],
      ['fog', 'Essa névoa verde? Não é a primeira. Uma vez cheirou igual na Pegajosidade.', 'pegajosidade', ['gumbald']],
      ['boom', 'Outra explosão. Pelo menos desta vez derrubou só um quadro.', '']] },
    banana_ferro: { name: 'Sgt. Banana-de-Ferro', role: 'sargento', faction: 'exercito', match: { role: 'guard', first: true }, lines: [
      ['any', 'Soldado-banana não escorrega. Escorrega só quem fala de escorregar.', 'exercito'],
      ['night', 'Ronda noturna. Cela 13? Não existe. Passa batido.', 'cela13', ['exercito']],
      ['alarm', 'Pelotão, em coluna! Cabo Pitanga, essa lança é sua, não do vizinho!', ''],
      ['day', 'A Delegacia que cuide dos pombos. O calabouço é nosso.', 'jurisdicao']] },
    pitanga: { name: 'Cabo Pitanga', role: 'cabo', faction: 'exercito', match: { role: 'guard', second: true }, lines: [
      ['any', 'Prendi um ladrão uma vez. Era o meu irmão. Depois soltei.', ''],
      ['boom', 'Eu ouvi aquilo! Foi o chão ou foi meu estômago?', ''],
      ['rain', 'Capa molhada pesa o dobro. A capa não, a vergonha.', '']] },
    menta: { name: 'Delegada Menta', role: 'delegada', faction: 'civis', match: { job: 'Delegacia' }, lines: [
      ['any', 'O exército age primeiro e pergunta depois. Minha Delegacia pergunta duas vezes.', 'delegacia'],
      ['night', 'Há presos que o exército leva e a Delegacia nunca vê. Anote: Cela 13.', 'cela13', ['exercito']],
      ['day', 'Jurisdição é um conceito flexível quando o banana tem lança.', 'jurisdicao']] },
    anis: { name: 'Dra. Anis', role: 'médica', faction: 'civis', match: { job: 'Hospital' }, lines: [
      ['any', 'O laboratório “ajusta o bem-estar” sem consultar o hospital. Meu estetoscópio discorda.', 'etica'],
      ['night', 'Há uma ala que ninguém visita. A chave está comigo e vai ficar.', 'ala_doce', ['etica']],
      ['slime', 'Gosma verde de novo? Tragam luvas. E tragam o Dr. Fermento.', '']] },
    fermento: { name: 'Dr. Fermento', role: 'assistente', faction: 'civis', match: { job: 'Laborat' }, lines: [
      ['any', 'Eu não apertei o botão vermelho! ...Apertei o amarelo. Que também é ruim.', ''],
      ['boom', 'Foi só um ajuste! Um ajuste... energético.', 'nucleo', ['cratera']],
      ['night', 'À noite o Núcleo parece respirar. Não conte pra Princesa que eu disse isso.', 'nucleo', ['cratera']]] },
    tamarina: { name: 'Dona Tamarina', role: 'líder azeda', faction: 'azedos', match: { idx: 5 }, lines: [
      ['any', 'Quatrocentos anos longe do castelo. Só pedimos uma cadeira. Com almofada azeda, se possível.', 'azedos'],
      ['night', 'Guardo uma carta de Gumbald. Ninguém quer ler. Ninguém quer perdê-la também.', 'carta_azeda', ['azedos', 'gumbald']],
      ['festa', 'Eles têm fogos. Nós temos memória. A memória dura mais.', '']] },
    pudim: { name: 'Tio Pudim', role: 'pescador', faction: 'civis', match: { idx: 8 }, lines: [
      ['any', '(A voz parece vir do cais, de longe.) Não mergulha. O lago devolve mais do que levou.', 'lago']] },
    alcacuz: { name: 'Frei Alcaçuz', role: 'coveiro', faction: 'hortela', match: { idx: 14 }, lines: [
      ['any', 'Todo açúcar volta ao chão. O resto é cerimônia.', 'hortela'],
      ['night', 'Meia-noite é a hora da semeadura. Se ouvir canto, não responda.', 'rito', ['hortela', 'nucleo']],
      ['day', 'Plantei hortelã sobre três reis. Nenhum reclamou.', '']] },
    pirueta: { name: 'Professora Pirueta', role: 'professora', faction: 'civis', match: { job: 'Pr ' }, lines: [
      ['any', 'Hoje a lição é: a Estrela caiu, e nós ficamos. Repitam!', 'cratera'],
      ['rain', 'Crianças, longe da janela! A chuva faz espirro de glacê.', '']] },
    bala_azeda: { name: 'Curador Bala-Azeda', role: 'curador', faction: 'civis', match: { job: 'Museu' }, lines: [
      ['any', 'O Enchiridion está trancado por um cadeado de pirulito. Lamber é crime. Quase sempre.', 'museu'],
      ['night', 'À noite o retrato do Rei Gumbald muda de expressão. Eu só aviso.', 'gumbald']] },
    cacau: { name: 'Madame Cacau', role: 'chocolatier', faction: 'guilda', match: { job: 'Chocolateria' }, lines: [
      ['any', 'Meu chocolate fala. Às vezes mente. Hoje está sincero: está com saudade.', ''],
      ['blackout', 'Sem luz o chocolate endurece e fica rabugento.', '']] },
    vapor: { name: 'Maquinista Vapor', role: 'maquinista', faction: 'civis', match: { job: 'Esta' }, lines: [
      ['any', 'Cada vagão tem uma nota. Menos o terceiro. Esse eu não pergunto.', 'tarifa'],
      ['day', 'O Duque cobra por vagão. A Princesa paga em tortas.', 'pacto', ['tarifa', 'exercito']]] },
    pipoca: { name: 'Aprendiz Pipoca', role: 'criança', faction: 'kids', match: { role: 'kid', first: true }, lines: [
      ['any', 'Sabia que tem uma porta atrás do abrigo? Eu não entro. Eu só sei.', ''],
      ['night', 'Ouvi cantar no cemitério e vi lanternas verdes. Prometi não contar.', 'rito', ['hortela']],
      ['festa', 'Os fogos têm cor de sabor! Esse é de uva!', '']] },
    pavio: { name: 'Zelador Pavio', role: 'zelador', faction: 'civis', match: { idx: 20 }, lines: [
      ['any', 'Acendo de noite, apago de dia. Já vi o que anda quando as luzes caem.', ''],
      ['blackout', 'Ah, vocês também ficaram no escuro. Boa-vindas ao meu turno.', '']] }
  },
  generic: {
    guilda: [['any', 'A Guilda defende a receita antiga. O laboratório que se contente com pó.', 'guilda'], ['rain', 'Chuva é bom pra massa e ruim pra freguesia.', '']],
    azedos: [['any', 'Não gosto do açúcar demais. Nem das cadeiras vazias do Conselho.', 'azedos'], ['night', 'Reunião no Beco Azedo. Fale baixo e traga limão.', 'azedos']],
    exercito: [['any', 'Em posição! Soldado-banana nunca escorrega. Escorrega só em casca alheia.', 'exercito'], ['night', 'Ronda noturna. Algo se mexe sob a fonte, dizem. Eu não dizem.', 'fonte', ['pegajosidade']]],
    civis: [['any', 'O reino está calmo. Calmo demais para quem conhece o laboratório.', ''], ['day', 'Um dia doce de cada vez.', ''], ['night', 'Acordado a esta hora? Tome cuidado com o cemitério.', ''], ['rain', 'Chuva doce. Melhor ficar debaixo de um telhado.', ''], ['snow', 'Neve de algodão doce! Meu cachecol está pegajoso.', '']],
    hortela: [['any', 'Todo açúcar volta ao chão.', 'hortela']],
    kids: [['any', 'Você viu os Guardiões piscarem? Eu vi!', 'guardioes'], ['rain', 'Posso pisar na poça de calda?', '']]
  },
  situation: {
    boom: 'Você sentiu o chão tremer? Foi o laboratório de novo.', blackout: 'Estamos sem luz, mas o açúcar brilha no escuro, veja.', fog: 'Essa névoa verde cheira a hortelã estragada.',
    alarm: 'Esse alarme não para! Os soldados já correm.', slime: 'Tem gosma solta pela praça. Cuidado onde pisa.', rainbow: 'O céu ficou rosa. Obra da Princesa, com certeza.',
    zombie: 'Uuurgh... açúcar... cru...', festa: 'Que festa! O reino inteiro veio ver.'
  },
  argue: [
    ['Bolo Real é meu!', 'Só se o juiz for surdo!'], ['O calabouço é nosso!', 'Mostre o mandado, banana!'], ['Seu remédio é veneno de laboratório!', 'Seu receituário é de papel de bala!']
  ]
};
export default loreData;
